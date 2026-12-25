// The legal texts asked anew, with no DOM (the contract): a later version that says what is new asks
// who accepted one before it — the owner accepts the policy and the terms again, a parent answers for
// each child, and a learner who consents themselves answers in their own profile. Whether anything is
// asked, and what of the learner's a profile goes without until a yes, api alone decides: `app` reads
// `Account.texts_to_accept` and the consent of each profile. An older api names none of them, and
// then nothing is asked and nothing is closed.
import {
  type Account,
  ConsentGiver,
  ConsentScope,
  type Profile,
  RenewalAnswer,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { LegalNews, LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import { ACCOUNT_TEXTS, PARENT_TEXT, TEEN_TEXT } from "../legal/texts.ts";
import { type OwnResult, ownGiven } from "./children.ts";
import { profileOff } from "./deactivation.ts";
import { settingsSent } from "./settingsQueue.ts";

/** Whether the owner is asked to accept the policy and the terms anew. */
export function asksTerms(account: Account): boolean {
  return account.textsToAccept.length > 0;
}

/** Whether the parent is asked their consent for this child anew, refused before or not. */
function asksParent(profile: Profile): boolean {
  return profile.consent?.giver === ConsentGiver.PARENT && profile.consent.renewalDue;
}

/**
 * Whether the parent's no paused this profile: only a yes to the consent asked anew returns it, so
 * the way back opens that question.
 */
export function pausedByNo(profile: Profile): boolean {
  return asksParent(profile) && profile.consent?.renewalRefused === true && profileOff(profile);
}

/**
 * Whether the parent has a question open at this child: asked anew, with no answer yet, the profile
 * going on. One deactivated is asked about as it returns.
 */
export function awaitsParent(profile: Profile): boolean {
  return asksParent(profile) && !profileOff(profile);
}

/** The children whose consent the parent is asked anew, in the order api lists them. */
export function childrenAsked(account: Account): Profile[] {
  return account.profiles.filter(awaitsParent);
}

/** Whether the owner has anything to read and answer: the card of their profile says so. */
export function ownerAsked(account: Account): boolean {
  return asksTerms(account) || childrenAsked(account).length > 0;
}

/** Whether a learner who consents themselves is asked anew. */
export function asksOwn(profile: Profile): boolean {
  return ownGiven(profile) && profile.consent?.renewalDue === true;
}

/**
 * Who opens what the profile's consent does not name: a grown-up, or the learner themselves, each by
 * an answer they may give now, `asked`, or later, once the day of the new version comes. None where
 * the consent names it.
 */
export interface Closed {
  readonly by: "grown-up" | "own";
  readonly asked: boolean;
}

/** What the profile goes without until a yes: photos of pages, or questions in the learner's words. */
export function closedOf(
  profile: Profile | undefined,
  what: "photos" | "questions",
): Closed | undefined {
  const scope = what === "photos" ? ConsentScope.PAGE_PHOTOS : ConsentScope.OWN_QUESTIONS;
  const consent = profile?.consent;
  if (consent === undefined || !consent.closed.includes(scope)) return undefined;
  return {
    by: consent.giver === ConsentGiver.LEARNER ? "own" : "grown-up",
    asked: consent.renewalDue,
  };
}

/** The question's text or texts, by whom it asks. */
export type RenewKind = "terms" | "parent" | "own";

/** The IDs of the texts a question names, the terms first, as its answer does. */
export function textsAsked(kind: RenewKind): readonly string[] {
  if (kind === "terms") return ACCOUNT_TEXTS;
  return [kind === "parent" ? PARENT_TEXT : TEEN_TEXT];
}

/**
 * What is new in these texts since the versions accepted, each once: two texts may bring the same
 * news, and whoever skipped a version reads its news too.
 */
export function newsSince(
  texts: readonly LegalText[],
  accepted: ReadonlyMap<string, number>,
): LegalNews[] {
  const seen = new Set<string>();
  return texts.flatMap((text) =>
    text.news.filter((each) => {
      if (each.version <= (accepted.get(text.id) ?? 0) || seen.has(each.title)) return false;
      seen.add(each.title);
      return true;
    }),
  );
}

/** What came of the owner's acceptance. */
export type TermsResult =
  | { readonly kind: "given"; readonly account: Account }
  | { readonly kind: "text-not-current" }
  | { readonly kind: "failed"; readonly failure: Failure };

/** `AcceptTexts`: the versions shown of the policy and the terms. A repeat is the same answer. */
export async function acceptTexts(
  api: Api,
  texts: readonly Pick<LegalText, "id" | "version">[],
): Promise<TermsResult> {
  try {
    const { account } = await api.account.acceptTexts({
      acceptedTexts: texts.map(({ id, version }) => ({ id, version })),
    });
    if (account === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    return { kind: "given", account };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return { kind: "text-not-current" };
    return { kind: "failed", failure };
  }
}

/**
 * `RenewChildConsent`: a yes gives the consent to the version shown, a no pauses the profile. A no
 * that comes after a yes of another device is a failure, `already-exists`, which leaves the yes.
 */
export async function renewChild(
  api: Api,
  profileId: string,
  yes: boolean,
  text: Pick<LegalText, "id" | "version">,
): Promise<OwnResult> {
  await settingsSent(api, profileId);
  try {
    const { profile } = await api.account.renewChildConsent({
      profileId,
      answer: yes ? RenewalAnswer.CONSENTED : RenewalAnswer.REFUSED,
      text: { id: text.id, version: text.version },
    });
    if (profile === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    return { kind: "given", profile };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return { kind: "text-not-current" };
    return { kind: "failed", failure };
  }
}
