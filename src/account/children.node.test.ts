// The children of an account and the two steps of a child's profile on connect-es's router, with
// no network (the contract): the places among the three, the mark offered only under a version
// written for it, every refusal of the steps, the PIN set and checked, and a learner's own
// consent given and withdrawn.
import {
  AccountSchema,
  AccountService,
  ConsentGiver,
  ConsentNeed,
  type CreateChildProfileRequest,
  type GiveOwnConsentRequest,
  ProfileSchema,
  type RequestChildConsentRequest,
  type RestateAgeRequest,
  type SetWorkStorageRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalTextSchema } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";
import { createApi } from "../api/client.ts";
import {
  ageShut,
  asksStorage,
  type ChildDraft,
  childrenFull,
  childrenOf,
  confirmsParent,
  giveOwn,
  keepsOwn,
  learnerDecides,
  makeChild,
  markOffered,
  ownGiven,
  resetPin,
  restateAge,
  setPin,
  switchOwnStorage,
  takeBack,
  verifyPin,
  waitsForOwn,
  withdrawOwn,
} from "./children.ts";

function refused(code: Code, cause: Cause, data?: unknown): ConnectError {
  return new ConnectError("refused", code, undefined, [
    {
      desc: RefusalSchema,
      value: create(RefusalSchema, {
        cause,
        ...(data === undefined ? {} : { data: data as never }),
      }),
    },
  ]);
}

type Handlers = Parameters<ConnectRouter["service"]>[1];

function apiOf(handlers: Partial<Record<string, (request: never) => unknown>>) {
  return createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(
        (router: ConnectRouter) =>
          router.service(AccountService, handlers as unknown as Handlers as never),
        { transport: { interceptors } },
      ),
  });
}

const DRAFT: ChildDraft = {
  pseudonym: "Comet",
  avatar: "rocket",
  language: "en",
  age: 8,
  country: "US",
};

const MARKED = { age: 8, country: "US", text: { id: "parent-consent", version: 2 }, marked: true };

describe("the places among the three children", () => {
  it("counts the children's profiles, not the owner's nor a consent with no profile", () => {
    const account = create(AccountSchema, {
      profiles: [
        { profileId: "p1", owner: true },
        { profileId: "c1" },
        { profileId: "c2", consent: { need: ConsentNeed.OWN } },
      ],
      childConsents: [{ consentId: "k1" }],
    });
    expect(childrenOf(account).map((each) => each.profileId)).toEqual(["c1", "c2"]);
    // A consent with no profile closes no way to add a child: the steps take it back first.
    expect(childrenFull(account.profiles)).toBe(false);
    expect(childrenFull([...account.profiles, create(ProfileSchema, { profileId: "c3" })])).toBe(
      true,
    );
    expect(waitsForOwn(account.profiles[2] ?? create(ProfileSchema))).toBe(true);
    expect(waitsForOwn(account.profiles[1] ?? create(ProfileSchema))).toBe(false);
  });

  it("offers the owner's mark only under a version of parent-consent written for it", () => {
    expect(markOffered(undefined)).toBe(false);
    expect(markOffered(create(LegalTextSchema, { id: "parent-consent", version: 1 }))).toBe(false);
    expect(markOffered(create(LegalTextSchema, { id: "parent-consent", version: 2 }))).toBe(true);
  });
});

describe("the two steps of a child's profile", () => {
  it("sends the age, the country and the mark under the text, then the profile by its consent", async () => {
    const asked: RequestChildConsentRequest[] = [];
    const made: CreateChildProfileRequest[] = [];
    const consented = vi.fn();
    const api = apiOf({
      requestChildConsent: (request: RequestChildConsentRequest) => {
        asked.push(request);
        return { consent: { consentId: "k1" } };
      },
      createChildProfile: (request: CreateChildProfileRequest) => {
        made.push(request);
        return { profile: { profileId: "c1", pseudonym: "Comet" } };
      },
    });
    const result = await makeChild(api, DRAFT, MARKED, "key-1", consented);
    expect(result).toMatchObject({ kind: "made", profile: { profileId: "c1" } });
    expect(asked[0]).toMatchObject({
      idempotencyKey: "key-1",
      ageYears: 8,
      country: "US",
      parentConsentText: { id: "parent-consent", version: 2 },
      parentStated: true,
    });
    expect(consented).toHaveBeenCalledWith("k1");
    expect(made[0]).toMatchObject({
      consentId: "k1",
      settings: { pseudonym: "Comet", avatar: "rocket", interfaceLanguage: "en" },
    });
  });

  it("sends no text while none is in force, and no avatar left unchosen", async () => {
    const asked: RequestChildConsentRequest[] = [];
    const made: CreateChildProfileRequest[] = [];
    const api = apiOf({
      requestChildConsent: (request: RequestChildConsentRequest) => {
        asked.push(request);
        return { consent: { consentId: "k1" } };
      },
      createChildProfile: (request: CreateChildProfileRequest) => {
        made.push(request);
        return { profile: { profileId: "c1" } };
      },
    });
    const draft = { ...DRAFT, avatar: undefined, age: 15 };
    await makeChild(
      api,
      draft,
      { ...MARKED, age: 15, text: undefined, marked: false },
      "k",
      () => {},
    );
    expect(asked[0]?.parentConsentText).toBeUndefined();
    expect(asked[0]?.parentStated).toBe(false);
    expect(made[0]?.settings?.avatar).toBeUndefined();
  });

  it("tells each refusal of the consent, and a child with no mark as one who needs it", async () => {
    const cases: [ConnectError, boolean, string][] = [
      [refused(Code.ResourceExhausted, Cause.TOO_MANY_CONSENTS), true, "too-many"],
      [refused(Code.FailedPrecondition, Cause.COUNTRY_NOT_ACCEPTED), true, "country-not-accepted"],
      [refused(Code.FailedPrecondition, Cause.TEXT_NOT_CURRENT), true, "text-not-current"],
      [new ConnectError("parent_stated", Code.InvalidArgument), false, "needs-mark"],
      [new ConnectError("age_years", Code.InvalidArgument), true, "failed"],
    ];
    for (const [error, marked, kind] of cases) {
      const consented = vi.fn();
      const api = apiOf({
        requestChildConsent: () => {
          throw error;
        },
      });
      const result = await makeChild(api, DRAFT, { ...MARKED, marked }, "k", consented);
      expect(result.kind).toBe(kind);
      expect(consented).not.toHaveBeenCalled();
    }
  });

  it("keeps the consent of a profile that failed, and takes a profile made already as made", async () => {
    const consented = vi.fn();
    const offline = apiOf({
      requestChildConsent: () => ({ consent: { consentId: "k1" } }),
      createChildProfile: () => {
        throw new ConnectError("down", Code.Internal);
      },
    });
    expect((await makeChild(offline, DRAFT, MARKED, "k", consented)).kind).toBe("failed");
    expect(consented).toHaveBeenCalledWith("k1");
    const repeated = apiOf({
      requestChildConsent: () => ({ consent: { consentId: "k1" } }),
      createChildProfile: () => {
        throw refused(Code.AlreadyExists, Cause.ALREADY_EXISTS);
      },
    });
    expect(await makeChild(repeated, DRAFT, MARKED, "k", () => {})).toEqual({
      kind: "made",
      profile: undefined,
    });
  });

  it("takes an answer with no consent for no answer, and asks for no profile", async () => {
    const consented = vi.fn();
    const created = vi.fn(() => ({}));
    const api = apiOf({ requestChildConsent: () => ({}), createChildProfile: created });
    expect(await makeChild(api, DRAFT, MARKED, "k", consented)).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
    expect(consented).not.toHaveBeenCalled();
    expect(created).not.toHaveBeenCalled();
  });

  it("takes back each consent with no profile, past one taken back already", async () => {
    const taken: string[] = [];
    const api = apiOf({
      cancelChildConsent: (request: { consentId: string }) => {
        taken.push(request.consentId);
        if (request.consentId === "gone") throw refused(Code.NotFound, Cause.NOT_FOUND);
        return {};
      },
    });
    await takeBack(api, ["gone", "k2"]);
    expect(taken).toEqual(["gone", "k2"]);
  });
});

describe("the grown-ups' PIN", () => {
  it("sets the PIN with its key, and tells one set already on another device", async () => {
    const keys: string[] = [];
    const api = apiOf({
      setPin: (request: { pin: string; idempotencyKey: string }) => {
        keys.push(`${request.pin}:${request.idempotencyKey}`);
        if (request.pin === "1111") throw refused(Code.FailedPrecondition, Cause.PIN_ALREADY_SET);
        return {};
      },
    });
    expect(await setPin(api, "2580", "k1")).toEqual({ kind: "right" });
    expect(await setPin(api, "1111", "k2")).toEqual({ kind: "set-already" });
    expect(keys).toEqual(["2580:k1", "1111:k2"]);
  });

  it("checks a PIN: right, wrong with the tries left, and closed until its time", async () => {
    const until = new Date("2026-12-17T10:15:00Z");
    const api = apiOf({
      verifyPin: (request: { pin: string }) => {
        if (request.pin === "2580") return { check: { matches: true } };
        if (request.pin === "0000") return { check: { matches: false, attemptsLeft: 2 } };
        if (request.pin === "9999") {
          return {
            check: { matches: false, attemptsLeft: 0, lockedUntil: timestampFromDate(until) },
          };
        }
        throw refused(Code.ResourceExhausted, Cause.PIN_LOCKED, {
          case: "lockedUntil",
          value: timestampFromDate(until),
        });
      },
    });
    expect(await verifyPin(api, "2580", "k")).toEqual({ kind: "right" });
    expect(await verifyPin(api, "0000", "k")).toEqual({ kind: "wrong", left: 2 });
    expect(await verifyPin(api, "9999", "k")).toEqual({ kind: "locked", until });
    expect(await verifyPin(api, "1234", "k")).toEqual({ kind: "locked", until });
  });

  it("sets a forgotten PIN anew with its key, and tells a sign-in api finds too old", async () => {
    const sent: string[] = [];
    const api = apiOf({
      resetPin: (request: { newPin: string; idempotencyKey: string }) => {
        sent.push(`${request.newPin}:${request.idempotencyKey}`);
        if (request.newPin === "1111") {
          throw refused(Code.Unauthenticated, Cause.FRESH_SIGN_IN_NEEDED, {
            case: "maxAuthAgeSeconds",
            value: 300,
          });
        }
        return {};
      },
    });
    expect(await resetPin(api, "2580", "k1")).toBeUndefined();
    expect(await resetPin(api, "1111", "k2")).toEqual({
      kind: "fresh-sign-in",
      maxAuthAgeSeconds: 300,
    });
    expect(sent).toEqual(["2580:k1", "1111:k2"]);
  });

  it("tells a failure of the PIN set or checked, and a closed input with no time named", async () => {
    const api = apiOf({
      setPin: () => {
        throw new ConnectError("down", Code.Internal);
      },
      verifyPin: (request: { pin: string }) => {
        if (request.pin === "1111") throw refused(Code.ResourceExhausted, Cause.PIN_LOCKED);
        throw new ConnectError("down", Code.Internal);
      },
    });
    expect((await setPin(api, "2580", "k")).kind).toBe("failed");
    expect(await verifyPin(api, "1111", "k")).toEqual({ kind: "locked", until: undefined });
    expect((await verifyPin(api, "2580", "k")).kind).toBe("failed");
  });

  it("takes an answer with no check for no answer, not for a wrong PIN", async () => {
    const api = apiOf({ verifyPin: () => ({}) });
    expect(await verifyPin(api, "2580", "k")).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
  });
});

describe("a learner's own consent", () => {
  it("is theirs to withdraw once they gave it and it stands, not a parent's, one waited for nor a deactivated profile's", () => {
    const of = (giver: ConsentGiver, need: ConsentNeed) =>
      create(ProfileSchema, { profileId: "c3", consent: { giver, need } });
    expect(ownGiven(of(ConsentGiver.LEARNER, ConsentNeed.NONE))).toBe(true);
    expect(ownGiven(of(ConsentGiver.LEARNER, ConsentNeed.OWN))).toBe(false);
    expect(ownGiven(of(ConsentGiver.PARENT, ConsentNeed.NONE))).toBe(false);
    expect(ownGiven(of(ConsentGiver.OWNER, ConsentNeed.NONE))).toBe(false);
    expect(ownGiven(create(ProfileSchema, { profileId: "c3" }))).toBe(false);
    const off = create(ProfileSchema, {
      profileId: "c3",
      consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
      deactivation: {},
    });
    expect(ownGiven(off)).toBe(false);
  });

  it("gives it under the version read, none while the text has none, and takes the profile", async () => {
    const sent: GiveOwnConsentRequest[] = [];
    const api = apiOf({
      giveOwnConsent: (request: GiveOwnConsentRequest) => {
        sent.push(request);
        return {
          profile: {
            profileId: "c3",
            consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
          },
        };
      },
    });
    const given = await giveOwn(api, "c3", { id: "teen-consent", version: 2 });
    expect(given.kind).toBe("given");
    expect(given.kind === "given" && ownGiven(given.profile)).toBe(true);
    await giveOwn(api, "c3", undefined);
    expect(sent.map((each) => [each.profileId, each.text?.id, each.text?.version])).toEqual([
      ["c3", "teen-consent", 2],
      ["c3", undefined, undefined],
    ]);
  });

  it("tells a version no longer current, an answer with no profile and a failure", async () => {
    const text = { id: "teen-consent", version: 1 };
    const changed = apiOf({
      giveOwnConsent: () => {
        throw refused(Code.FailedPrecondition, Cause.TEXT_NOT_CURRENT);
      },
    });
    expect(await giveOwn(changed, "c3", text)).toEqual({ kind: "text-not-current" });
    const empty = apiOf({ giveOwnConsent: () => ({}) });
    expect(await giveOwn(empty, "c3", text)).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
    const adult = apiOf({
      giveOwnConsent: () => {
        throw refused(Code.PermissionDenied, Cause.ADULT_NEEDED);
      },
    });
    const failed = await giveOwn(adult, "c3", text);
    expect(failed.kind).toBe("failed");
  });

  it("withdraws it, a profile gone already being withdrawn too, and tells another failure", async () => {
    const withdrawn: string[] = [];
    const api = apiOf({
      withdrawOwnConsent: (request: { profileId: string }) => {
        withdrawn.push(request.profileId);
        if (request.profileId === "gone") throw refused(Code.NotFound, Cause.NO_PROFILE);
        if (request.profileId === "parent's") {
          throw refused(Code.PermissionDenied, Cause.ADULT_NEEDED);
        }
        return {};
      },
    });
    expect(await withdrawOwn(api, "c3")).toBeUndefined();
    expect(await withdrawOwn(api, "gone")).toBeUndefined();
    expect(await withdrawOwn(api, "parent's")).toMatchObject({ kind: "refused" });
    expect(withdrawn).toEqual(["c3", "gone", "parent's"]);
  });
});

describe("the age given again", () => {
  it("shuts a profile till its age or a parent's consent is given, and tells a teen whose parent's consent stands", () => {
    const of = (giver: ConsentGiver, need: ConsentNeed) =>
      create(ProfileSchema, { profileId: "c1", consent: { giver, need } });
    expect(ageShut(of(ConsentGiver.PARENT, ConsentNeed.AGE))).toBe(true);
    expect(ageShut(of(ConsentGiver.LEARNER, ConsentNeed.AGE))).toBe(true);
    expect(ageShut(of(ConsentGiver.PARENT, ConsentNeed.PARENT))).toBe(true);
    expect(ageShut(of(ConsentGiver.LEARNER, ConsentNeed.OWN))).toBe(false);
    expect(ageShut(of(ConsentGiver.PARENT, ConsentNeed.NONE))).toBe(false);
    // Only due once a year, the profile stays open.
    expect(ageShut(create(ProfileSchema, { profileId: "c1", ageCheckDue: true }))).toBe(false);
    expect(confirmsParent(of(ConsentGiver.PARENT, ConsentNeed.OWN))).toBe(true);
    expect(confirmsParent(of(ConsentGiver.LEARNER, ConsentNeed.OWN))).toBe(false);
    expect(confirmsParent(of(ConsentGiver.PARENT, ConsentNeed.NONE))).toBe(false);
    expect(confirmsParent(create(ProfileSchema, { profileId: "c1" }))).toBe(false);
  });

  it("sends the age, the country, the text and the mark with the press's key, and takes the profile", async () => {
    const sent: RestateAgeRequest[] = [];
    const api = apiOf({
      restateAge: (request: RestateAgeRequest) => {
        sent.push(request);
        return {
          profile: {
            profileId: request.profileId,
            country: request.country,
            consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.NONE },
          },
        };
      },
    });
    const given = await restateAge(api, "c1", { ...MARKED, age: 9, country: "CA" }, "k1");
    expect(given.kind === "restated" && given.profile.country).toBe("CA");
    await restateAge(api, "c1", { age: 14, country: "US", text: undefined, marked: false }, "k2");
    expect(
      sent.map((each) => [
        each.profileId,
        each.idempotencyKey,
        each.ageYears,
        each.country,
        each.parentConsentText?.version,
        each.parentStated,
      ]),
    ).toEqual([
      ["c1", "k1", 9, "CA", 2, true],
      ["c1", "k2", 14, "US", undefined, false],
    ]);
  });

  it("tells a country not taken, a version no longer current, an answer with no profile and a failure", async () => {
    const of = (cause: Cause) =>
      apiOf({
        restateAge: () => {
          throw refused(Code.FailedPrecondition, cause);
        },
      });
    expect(await restateAge(of(Cause.COUNTRY_NOT_ACCEPTED), "c1", MARKED, "k")).toEqual({
      kind: "country-not-accepted",
    });
    expect(await restateAge(of(Cause.TEXT_NOT_CURRENT), "c1", MARKED, "k")).toEqual({
      kind: "text-not-current",
    });
    expect(await restateAge(apiOf({ restateAge: () => ({}) }), "c1", MARKED, "k")).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
    const failed = await restateAge(of(Cause.STILL_GOING), "c1", MARKED, "k");
    expect(failed.kind).toBe("failed");
  });
});

describe("the storage of the works of a learner who decides themselves", () => {
  const teen = (over: object = {}) =>
    create(ProfileSchema, {
      profileId: "c3",
      ageCategory: "from_consent_to_18",
      consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
      workStorage: true,
      ...over,
    });

  it("is asked where an adult switched it on, and nowhere else", () => {
    expect(learnerDecides(teen())).toBe(true);
    expect(learnerDecides(teen({ consent: { giver: ConsentGiver.PARENT } }))).toBe(false);
    expect(asksStorage(teen({ workStorageGiver: ConsentGiver.PARENT }))).toBe(true);
    expect(asksStorage(teen({ workStorageGiver: ConsentGiver.OWNER }))).toBe(true);
    expect(asksStorage(teen({ workStorageGiver: ConsentGiver.LEARNER }))).toBe(false);
    // An api that names nobody: nothing is asked.
    expect(asksStorage(teen())).toBe(false);
    expect(keepsOwn(teen())).toBe(true);
    expect(keepsOwn(teen({ workStorage: false }))).toBe(false);
    expect(asksStorage(teen({ workStorage: false, workStorageGiver: ConsentGiver.PARENT }))).toBe(
      false,
    );
    expect(
      asksStorage(
        teen({
          consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.OWN },
          workStorageGiver: ConsentGiver.PARENT,
        }),
      ),
    ).toBe(false);
  });

  it("switches by the learner's own request, on under the version read, off with none", async () => {
    const sent: SetWorkStorageRequest[] = [];
    const api = apiOf({
      setWorkStorage: (request: SetWorkStorageRequest) => {
        sent.push(request);
        return { profile: { profileId: "c3", workStorage: request.enabled } };
      },
    });
    const on = await switchOwnStorage(api, "c3", { id: "storage-consent", version: 3 });
    expect(on.kind === "given" && on.profile.workStorage).toBe(true);
    const off = await switchOwnStorage(api, "c3", undefined);
    expect(off.kind === "given" && off.profile.workStorage).toBe(false);
    expect(sent.map((each) => [each.action, each.enabled, each.text?.version])).toEqual([
      [Action.LEARNING, true, 3],
      [Action.LEARNING, false, undefined],
    ]);
  });

  it("tells a version no longer current, an answer with no profile and a failure", async () => {
    const of = (cause: Cause) =>
      apiOf({
        setWorkStorage: () => {
          throw refused(Code.FailedPrecondition, cause);
        },
      });
    expect(await switchOwnStorage(of(Cause.TEXT_NOT_CURRENT), "c3", undefined)).toEqual({
      kind: "text-not-current",
    });
    expect(await switchOwnStorage(apiOf({ setWorkStorage: () => ({}) }), "c3", undefined)).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
    expect((await switchOwnStorage(of(Cause.STILL_GOING), "c3", undefined)).kind).toBe("failed");
  });
});
