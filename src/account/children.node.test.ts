// The children of an account and the two steps of a child's profile on connect-es's router, with
// no network (the contract): the places among the three, the mark offered only under a version
// written for it, every refusal of the steps, and the PIN set and checked.
import {
  AccountSchema,
  AccountService,
  ConsentNeed,
  type CreateChildProfileRequest,
  ProfileSchema,
  type RequestChildConsentRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalTextSchema } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";
import { createApi } from "../api/client.ts";
import {
  type ChildDraft,
  childrenFull,
  childrenOf,
  makeChild,
  markOffered,
  setPin,
  takeBack,
  verifyPin,
  waitsForOwn,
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

  it("takes an answer with no check for no answer, not for a wrong PIN", async () => {
    const api = apiOf({ verifyPin: () => ({}) });
    expect(await verifyPin(api, "2580", "k")).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
  });
});
