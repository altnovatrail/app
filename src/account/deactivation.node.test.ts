// The deactivation of the account and of a child's profile on connect-es's router, with no network
// (the contract): what is deactivated, its days, and each request's answer and refusal.
import {
  AccountSchema,
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it } from "vitest";
import { routedApi } from "../test/api.ts";
import {
  accountOff,
  agreedSelf,
  deactivateAccount,
  deactivateProfile,
  deleteAccount,
  offDays,
  profileOff,
  reactivateAccount,
  reactivateProfile,
} from "./deactivation.ts";

/** A deactivation of noon on 17 December 2026, deleted a year after. */
const OFF = {
  deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
  deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
};

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

describe("what is deactivated", () => {
  it("reads the account's deactivation, and a child's own, never the owner's", () => {
    expect(accountOff(create(AccountSchema, {}))).toBe(false);
    expect(accountOff(create(AccountSchema, { deactivation: OFF }))).toBe(true);
    expect(profileOff(create(ProfileSchema, { deactivation: OFF }))).toBe(true);
    expect(profileOff(create(ProfileSchema, {}))).toBe(false);
    expect(profileOff(create(ProfileSchema, { owner: true, deactivation: OFF }))).toBe(false);
  });

  it("knows a teen who agreed themselves, deactivated or not, and no one whose consent waits or is a parent's", () => {
    const self = { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE };
    expect(agreedSelf(create(ProfileSchema, { consent: self }))).toBe(true);
    expect(agreedSelf(create(ProfileSchema, { consent: self, deactivation: OFF }))).toBe(true);
    expect(agreedSelf(create(ProfileSchema, { consent: { ...self, need: ConsentNeed.OWN } }))).toBe(
      false,
    );
    expect(
      agreedSelf(create(ProfileSchema, { consent: { ...self, giver: ConsentGiver.PARENT } })),
    ).toBe(false);
    expect(agreedSelf(create(ProfileSchema, { owner: true, consent: self }))).toBe(false);
  });

  it("writes its two days in the screen's language, and none it was not given", () => {
    const off = create(AccountSchema, { deactivation: OFF }).deactivation;
    expect(offDays(off, "en")).toEqual({ since: "December 17, 2026", due: "December 17, 2027" });
    expect(offDays(off, "ru")).toEqual({
      since: "17 декабря 2026\u00a0г.",
      due: "17 декабря 2027\u00a0г.",
    });
    expect(offDays(undefined, "en")).toEqual({ since: "", due: "" });
  });
});

describe("the requests of a deactivation", () => {
  it("gives the profile api deactivated or returned, by its ID", async () => {
    const asked: string[] = [];
    const api = routedApi((router) =>
      router.service(AccountService, {
        deactivateProfile: ({ profileId }) => {
          asked.push(`off ${profileId}`);
          return { profile: { profileId, deactivation: OFF } };
        },
        reactivateProfile: ({ profileId }) => {
          asked.push(`on ${profileId}`);
          return { profile: { profileId } };
        },
      }),
    );
    const off = await deactivateProfile(api, "c1");
    expect(off.kind === "done" && profileOff(off.profile)).toBe(true);
    const on = await reactivateProfile(api, "c1");
    expect(on.kind === "done" && profileOff(on.profile)).toBe(false);
    expect(asked).toEqual(["off c1", "on c1"]);
  });

  it("tells what failed, and an answer with no profile or account as invalid", async () => {
    const api = routedApi((router) =>
      router.service(AccountService, {
        deactivateProfile: () => {
          throw refused(Code.FailedPrecondition, Cause.DEACTIVATED);
        },
        reactivateProfile: () => ({}),
        deactivateAccount: () => {
          throw refused(Code.Unauthenticated, Cause.FRESH_SIGN_IN_NEEDED);
        },
        reactivateAccount: () => ({}),
      }),
    );
    expect(await deactivateProfile(api, "c1")).toMatchObject({
      kind: "failed",
      failure: { kind: "refused", cause: Cause.DEACTIVATED },
    });
    expect(await reactivateProfile(api, "c1")).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
    expect(await deactivateAccount(api)).toMatchObject({
      kind: "failed",
      failure: { kind: "fresh-sign-in" },
    });
    expect(await reactivateAccount(api)).toEqual({
      kind: "failed",
      failure: { kind: "invalid" },
    });
  });

  it("gives the account api deactivated or returned", async () => {
    const api = routedApi((router) =>
      router.service(AccountService, {
        deactivateAccount: () => ({ account: { accountId: "a1", deactivation: OFF } }),
        reactivateAccount: () => ({ account: { accountId: "a1" } }),
      }),
    );
    const off = await deactivateAccount(api);
    expect(off.kind === "done" && accountOff(off.account)).toBe(true);
    const on = await reactivateAccount(api);
    expect(on.kind === "done" && accountOff(on.account)).toBe(false);
  });

  it("takes the account gone as deleted, and tells a sign-in too old", async () => {
    let answer: () => object = () => ({});
    const api = routedApi((router) =>
      router.service(AccountService, { deleteAccount: () => answer() }),
    );
    expect(await deleteAccount(api)).toBeUndefined();
    answer = () => {
      throw refused(Code.Unauthenticated, Cause.ACCOUNT_GONE);
    };
    expect(await deleteAccount(api)).toBeUndefined();
    answer = () => {
      throw refused(Code.Unauthenticated, Cause.FRESH_SIGN_IN_NEEDED);
    };
    expect(await deleteAccount(api)).toMatchObject({ kind: "fresh-sign-in" });
  });
});
