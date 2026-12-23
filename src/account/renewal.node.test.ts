// What api says of the legal texts asked anew, as the screens read it: who is asked, which profile a
// no paused, what is closed and by whom it opens, what is new since the versions accepted, and what
// comes of the answers sent.
import {
  AccountSchema,
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ConsentScope,
  ProfileSchema,
  RenewalAnswer,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalTextSchema } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it } from "vitest";
import { routedApi } from "../test/api.ts";
import {
  acceptTexts,
  asksOwn,
  asksTerms,
  awaitsParent,
  childrenAsked,
  closedOf,
  newsSince,
  ownerAsked,
  pausedByNo,
  renewChild,
  textsAsked,
} from "./renewal.ts";

type Consent = MessageInitShape<typeof ProfileSchema>["consent"];
const BOTH = [ConsentScope.PAGE_PHOTOS, ConsentScope.OWN_QUESTIONS];

function child(consent: Consent, off = false) {
  return create(ProfileSchema, {
    profileId: "c1",
    pseudonym: "Comet",
    ...(consent === undefined ? {} : { consent }),
    ...(off ? { deactivation: {} } : {}),
  });
}
const parents = (more: object = {}) => ({
  giver: ConsentGiver.PARENT,
  need: ConsentNeed.NONE,
  renewalDue: true,
  closed: BOTH,
  ...more,
});

describe("the texts asked anew", () => {
  it("asks the owner for the terms, and for each child whose profile goes on", () => {
    const owner = create(ProfileSchema, { profileId: "p1", owner: true });
    const asked = create(AccountSchema, { profiles: [owner, child(parents())] });
    expect(asksTerms(asked)).toBe(false);
    expect(childrenAsked(asked).map((each) => each.profileId)).toEqual(["c1"]);
    expect(ownerAsked(asked)).toBe(true);
    expect(
      ownerAsked(
        create(AccountSchema, { profiles: [owner, child(parents({ renewalDue: false }))] }),
      ),
    ).toBe(false);
    expect(
      ownerAsked(
        create(AccountSchema, {
          profiles: [owner],
          textsToAccept: [{ id: "terms-of-use", version: 3 }],
        }),
      ),
    ).toBe(true);
    // An account of an older api names nothing of it.
    expect(ownerAsked(create(AccountSchema, { profiles: [owner, child(undefined)] }))).toBe(false);
  });

  it("knows a profile the parent's no paused from one the owner deactivated", () => {
    expect(pausedByNo(child(parents({ renewalRefused: true }), true))).toBe(true);
    expect(pausedByNo(child(parents(), true))).toBe(false);
    expect(awaitsParent(child(parents({ renewalRefused: true }), true))).toBe(false);
    expect(awaitsParent(child(parents()))).toBe(true);
  });

  it("asks a learner who consents themselves, once their consent stands", () => {
    const own = { giver: ConsentGiver.LEARNER, renewalDue: true };
    expect(asksOwn(child({ ...own, need: ConsentNeed.NONE }))).toBe(true);
    expect(asksOwn(child({ ...own, need: ConsentNeed.OWN }))).toBe(false);
    expect(asksOwn(child(parents()))).toBe(false);
  });

  it("says what is closed, who opens it, and whether it can be answered yet", () => {
    expect(closedOf(child(parents()), "photos")).toEqual({ by: "grown-up", asked: true });
    expect(closedOf(child(parents({ renewalDue: false })), "questions")).toEqual({
      by: "grown-up",
      asked: false,
    });
    expect(
      closedOf(child({ giver: ConsentGiver.LEARNER, renewalDue: true, closed: BOTH }), "photos"),
    ).toEqual({ by: "own", asked: true });
    expect(
      closedOf(child(parents({ closed: [ConsentScope.PAGE_PHOTOS] })), "questions"),
    ).toBeUndefined();
    expect(closedOf(child(undefined), "photos")).toBeUndefined();
    expect(closedOf(undefined, "photos")).toBeUndefined();
  });

  it("gives what is new since the versions accepted, each thing once", () => {
    const text = (id: string, news: [number, string][]) =>
      create(LegalTextSchema, {
        id,
        version: 7,
        news: news.map(([version, title]) => ({ version, title, text: `${title} of ${id}` })),
      });
    const texts = [
      text("privacy-policy", [
        [5, "Old"],
        [7, "Photos"],
      ]),
      text("terms-of-use", [
        [3, "Photos"],
        [3, "Paper"],
      ]),
    ];
    const since = newsSince(
      texts,
      new Map([
        ["privacy-policy", 6],
        ["terms-of-use", 2],
      ]),
    );
    expect(since.map((each) => each.text)).toEqual([
      "Photos of privacy-policy",
      "Paper of terms-of-use",
    ]);
    expect(newsSince(texts, new Map()).map((each) => each.title)).toEqual([
      "Old",
      "Photos",
      "Paper",
    ]);
    expect(textsAsked("terms")).toEqual(["privacy-policy", "terms-of-use"]);
    expect([textsAsked("parent"), textsAsked("own")]).toEqual([
      ["parent-consent"],
      ["teen-consent"],
    ]);
  });

  it("sends the answers, and tells a version replaced from a failure", async () => {
    const sent: unknown[] = [];
    let refuse: ConnectError | undefined;
    const api = routedApi((router) => {
      router.service(AccountService, {
        acceptTexts: ({ acceptedTexts }) => {
          if (refuse !== undefined) throw refuse;
          sent.push(acceptedTexts.map(({ id, version }) => `${id} ${version}`));
          return { account: { accountId: "a" } };
        },
        renewChildConsent: ({ profileId, answer, text }) => {
          if (refuse !== undefined) throw refuse;
          sent.push([profileId, answer, text?.version]);
          return { profile: { profileId } };
        },
      });
    });
    const text = { id: "parent-consent", version: 3 };
    expect(await acceptTexts(api, [{ id: "terms-of-use", version: 3 }])).toMatchObject({
      kind: "given",
    });
    expect(await renewChild(api, "c1", true, text)).toMatchObject({ kind: "given" });
    expect(await renewChild(api, "c1", false, text)).toMatchObject({ kind: "given" });
    expect(sent).toEqual([
      ["terms-of-use 3"],
      ["c1", RenewalAnswer.CONSENTED, 3],
      ["c1", RenewalAnswer.REFUSED, 3],
    ]);
    refuse = new ConnectError("refused", Code.FailedPrecondition, undefined, [
      { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.TEXT_NOT_CURRENT }) },
    ]);
    expect(await acceptTexts(api, [text])).toEqual({ kind: "text-not-current" });
    expect(await renewChild(api, "c1", true, text)).toEqual({ kind: "text-not-current" });
    refuse = new ConnectError("down", Code.Internal);
    expect(await acceptTexts(api, [text])).toMatchObject({ kind: "failed" });
    expect(await renewChild(api, "c1", true, text)).toMatchObject({ kind: "failed" });
  });
});
