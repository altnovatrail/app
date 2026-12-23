// The children of an account and the way a child's profile is made (the contract), with no DOM:
// the children among the three — api counts the consents with no profile too, which the steps of
// adding a learner take back, so that only three children's profiles leave no way to add one;
// the grown-ups' PIN, set at the first child and checked by api, whose counter is api's alone; and
// the two steps of a child's profile — the consent with the owner's mark under `parent-consent`,
// then the profile by it —, which only api decides the category of. The mark is offered only under
// a version of the text written for it: an earlier one asks for a signed form, and a consent by the
// mark under it would stand on terms never met; a teen's own consent needs no mark at all, and the
// teen gives it, or withdraws it, in their own profile.
import {
  type Account,
  ConsentGiver,
  ConsentNeed,
  type Profile,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure, refusedWith } from "../api/failure.ts";

/** The children an account holds at most: their profiles and the consents with no profile. */
export const CHILDREN_MAX = 3;

/** The first version of `parent-consent` written for the owner's mark, as api's own bound. */
export const MARKED_FROM = 2;

/** The digits of the grown-ups' PIN that the screens take. */
export const PIN_LENGTH = 4;

/** The children's profiles of an account, in the order api lists them. */
export function childrenOf(account: Account): Profile[] {
  return account.profiles.filter((profile) => !profile.owner);
}

/**
 * Whether the account has three children's profiles. A consent with no profile holds a place on
 * api too, but the steps of adding a learner take it back first: it closes no way to add one.
 */
export function childrenFull(profiles: readonly Profile[]): boolean {
  return profiles.filter((profile) => !profile.owner).length >= CHILDREN_MAX;
}

/**
 * Whether a child's profile is shut until an adult gives its age again: its country raised its age
 * of digital consent, or a new category asked for a parent's consent the owner's mark did not give.
 * Either is given by `RestateAge`, past the grown-ups' PIN.
 */
export function ageShut(profile: Profile): boolean {
  const need = profile.consent?.need;
  return need === ConsentNeed.AGE || need === ConsentNeed.PARENT;
}

/**
 * Whether a parent's consent stands and the learner, who reached the age of digital consent of their
 * country, is asked for their own: they confirm it, or withdraw it, which deletes the profile.
 */
export function confirmsParent(profile: Profile): boolean {
  return profile.consent?.giver === ConsentGiver.PARENT && profile.consent.need === ConsentNeed.OWN;
}

/** Whether a learner's profile waits for their own consent before their first work. */
export function waitsForOwn(profile: Profile): boolean {
  return profile.consent?.need === ConsentNeed.OWN;
}

/**
 * Whether the learner gave the profile's consent themselves and it stands, the profile not deactivated:
 * they may withdraw it, in their own profile, with no PIN.
 */
export function ownGiven(profile: Profile): boolean {
  return (
    profile.consent?.giver === ConsentGiver.LEARNER &&
    profile.consent.need === ConsentNeed.NONE &&
    profile.deactivation === undefined
  );
}

/** Whether the learner decides on the storage of the profile's works, not an adult: api refuses an adult there. */
export function learnerDecides(profile: Profile): boolean {
  return profile.consent?.giver === ConsentGiver.LEARNER;
}

/** Whether the works are kept on the server by the learner's own word. */
export function keepsOwn(profile: Profile): boolean {
  return learnerDecides(profile) && profile.workStorage;
}

/**
 * Whether the storage of the works is on by an adult's word at the profile of a learner who gave their
 * own consent since: they are asked whether to keep it, and no work goes until they answer. An older
 * api names nobody, and then nothing asks.
 */
export function asksStorage(profile: Profile): boolean {
  const giver = profile.workStorageGiver;
  return (
    ownGiven(profile) &&
    profile.workStorage &&
    (giver === ConsentGiver.OWNER || giver === ConsentGiver.PARENT)
  );
}

/** Whether the current version of `parent-consent` takes the owner's mark: none, or an older, does not. */
export function markOffered(text: LegalText | undefined): boolean {
  return text !== undefined && text.version >= MARKED_FROM;
}

/** What came of a PIN set or checked. */
export type PinResult =
  /** Set, or the PIN matches. */
  | { readonly kind: "right" }
  /** A wrong PIN: how many are left before the input closes. */
  | { readonly kind: "wrong"; readonly left: number }
  /** The input is closed, until this time when api names one. */
  | { readonly kind: "locked"; readonly until: Date | undefined }
  /** `SetPin` found a PIN set already, on another device: it is checked instead. */
  | { readonly kind: "set-already" }
  /** The account has no PIN to check. */
  | { readonly kind: "none" }
  | { readonly kind: "failed"; readonly failure: Failure };

/** `SetPin`, at the first child. */
export async function setPin(api: Api, pin: string, key: string): Promise<PinResult> {
  try {
    await api.account.setPin({ pin, idempotencyKey: key });
    return { kind: "right" };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.PIN_ALREADY_SET)) return { kind: "set-already" };
    return { kind: "failed", failure };
  }
}

/** `VerifyPin`: a wrong PIN counts on api, and its answer says how many are left. */
export async function verifyPin(api: Api, pin: string, key: string): Promise<PinResult> {
  try {
    const { check } = await api.account.verifyPin({ pin, idempotencyKey: key });
    if (check === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    if (check.matches) return { kind: "right" };
    if (check.attemptsLeft <= 0) {
      return { kind: "locked", until: check.lockedUntil && timestampDate(check.lockedUntil) };
    }
    return { kind: "wrong", left: check.attemptsLeft };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.NO_PIN)) return { kind: "none" };
    if (refusedWith(failure, Cause.PIN_LOCKED)) {
      const data = failure.kind === "refused" ? failure.data : undefined;
      return {
        kind: "locked",
        until: data?.case === "lockedUntil" ? timestampDate(data.value) : undefined,
      };
    }
    return { kind: "failed", failure };
  }
}

/**
 * `ResetPin`, a forgotten PIN changed by a fresh sign-in: none once set — the input opens again
 * if it was closed —, else what failed, a sign-in api finds too old among them.
 */
export async function resetPin(api: Api, pin: string, key: string): Promise<Failure | undefined> {
  try {
    await api.account.resetPin({ newPin: pin, idempotencyKey: key });
    return undefined;
  } catch (reason) {
    return parseFailure(reason);
  }
}

/** What the owner gave of a new child, step by step. */
export interface ChildDraft {
  readonly pseudonym: string;
  readonly avatar: string | undefined;
  readonly language: string;
  readonly age: number | undefined;
  readonly country: string;
}

/** What is sent with the consent: the age, the country, and the mark under a version of the text. */
export interface ConsentAsked {
  readonly age: number;
  readonly country: string;
  /** The current version of `parent-consent`, sent whenever it has one. */
  readonly text: Pick<LegalText, "id" | "version"> | undefined;
  readonly marked: boolean;
}

/** What came of the two steps of a child's profile. */
export type ChildResult =
  /** Made: the profile, or none when a repeat found it made already. */
  | { readonly kind: "made"; readonly profile: Profile | undefined }
  /** The account has its three children already. */
  | { readonly kind: "too-many" }
  | { readonly kind: "country-not-accepted" }
  /** The version of the text shown is no longer current, or takes no mark. */
  | { readonly kind: "text-not-current" }
  /** The child needs a parent's consent, which no mark gave: none is in force to give it by. */
  | { readonly kind: "needs-mark" }
  | { readonly kind: "failed"; readonly failure: Failure };

/**
 * `RequestChildConsent`, then `CreateChildProfile` right after it. The key is the press's: a press
 * again with the same draft repeats it, and api gives the same consent. `consented` hears of the
 * consent once it is recorded, so that a flow closed before its profile takes it back.
 */
export async function makeChild(
  api: Api,
  draft: ChildDraft,
  asked: ConsentAsked,
  key: string,
  consented: (consentId: string) => void,
): Promise<ChildResult> {
  let consentId: string;
  try {
    const { consent } = await api.account.requestChildConsent({
      idempotencyKey: key,
      ageYears: asked.age,
      country: asked.country,
      ...(asked.text === undefined
        ? {}
        : { parentConsentText: { id: asked.text.id, version: asked.text.version } }),
      parentStated: asked.marked,
    });
    if (consent === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    consentId = consent.consentId;
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.TOO_MANY_CONSENTS)) return { kind: "too-many" };
    if (refusedWith(failure, Cause.COUNTRY_NOT_ACCEPTED)) return { kind: "country-not-accepted" };
    if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return { kind: "text-not-current" };
    // With no mark the request is malformed only where the category needs a parent's consent.
    if (failure.kind === "invalid" && !asked.marked) return { kind: "needs-mark" };
    return { kind: "failed", failure };
  }
  consented(consentId);
  try {
    // An avatar left unchosen is no field: the profile shows the set's own.
    const { profile } = await api.account.createChildProfile({
      consentId,
      settings: {
        pseudonym: draft.pseudonym,
        interfaceLanguage: draft.language,
        ...(draft.avatar === undefined ? {} : { avatar: draft.avatar }),
      },
    });
    return { kind: "made", profile };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.ALREADY_EXISTS)) return { kind: "made", profile: undefined };
    return { kind: "failed", failure };
  }
}

/**
 * `CancelChildConsent` of each consent with no profile: a flow that failed between the two steps,
 * or was closed, frees its place. One taken back already is so; a failure leaves it, and the
 * count shows it.
 */
export async function takeBack(api: Api, consentIds: readonly string[]): Promise<void> {
  for (const consentId of consentIds) {
    await api.account.cancelChildConsent({ consentId }).catch(() => {});
  }
}

/** What came of the age given again. */
export type RestateResult =
  /** Given: the profile of its new category, and what its consent now waits for. */
  | { readonly kind: "restated"; readonly profile: Profile }
  | { readonly kind: "country-not-accepted" }
  /** The version of the text shown is no longer current, or takes no mark. */
  | { readonly kind: "text-not-current" }
  | { readonly kind: "failed"; readonly failure: Failure };

/**
 * `RestateAge` of a child's profile: the age in years, which api keeps nowhere, the country, and the
 * owner's mark under the version of `parent-consent` shown, as at a new child. The key is the
 * press's, so that a press again with the same data gets the same profile. Without the mark a new
 * category that asks for a parent's consent leaves the profile waiting for it, which api says.
 */
export async function restateAge(
  api: Api,
  profileId: string,
  asked: ConsentAsked,
  key: string,
): Promise<RestateResult> {
  try {
    const { profile } = await api.account.restateAge({
      profileId,
      idempotencyKey: key,
      ageYears: asked.age,
      country: asked.country,
      ...(asked.text === undefined
        ? {}
        : { parentConsentText: { id: asked.text.id, version: asked.text.version } }),
      parentStated: asked.marked,
    });
    if (profile === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    return { kind: "restated", profile };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.COUNTRY_NOT_ACCEPTED)) return { kind: "country-not-accepted" };
    if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return { kind: "text-not-current" };
    return { kind: "failed", failure };
  }
}

/** What came of the learner's own consent, or of their switch of the storage of their works. */
export type OwnResult =
  /** Given: the profile as api gives it now, its consent the learner's. */
  | { readonly kind: "given"; readonly profile: Profile }
  /** The version of the text shown is no longer current: it is read again and shown. */
  | { readonly kind: "text-not-current" }
  | { readonly kind: "failed"; readonly failure: Failure };

/**
 * `GiveOwnConsent` under the version of `teen-consent` the learner read, none while the text has no
 * current version. It repeats by the profile's state, so a press again needs no key.
 */
export async function giveOwn(
  api: Api,
  profileId: string,
  text: Pick<LegalText, "id" | "version"> | undefined,
): Promise<OwnResult> {
  try {
    const { profile } = await api.account.giveOwnConsent({
      profileId,
      ...(text === undefined ? {} : { text: { id: text.id, version: text.version } }),
    });
    if (profile === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    return { kind: "given", profile };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return { kind: "text-not-current" };
    return { kind: "failed", failure };
  }
}

/**
 * `WithdrawOwnConsent`, which deletes the profile and everything of it: none when it is gone — a
 * profile api no longer has is gone too, as a repeat finds it —, else what failed.
 */
export async function withdrawOwn(api: Api, profileId: string): Promise<Failure | undefined> {
  try {
    await api.account.withdrawOwnConsent({ profileId });
    return undefined;
  } catch (reason) {
    const failure = parseFailure(reason);
    return refusedWith(failure, Cause.NO_PROFILE) ? undefined : failure;
  }
}

/**
 * `SetWorkStorage` by the learner themselves: on under the version of `storage-consent` they read, and
 * with no text, off. Repeats by the profile's state, as `giveOwn` does.
 */
export async function switchOwnStorage(
  api: Api,
  profileId: string,
  text: Pick<LegalText, "id" | "version"> | undefined,
): Promise<OwnResult> {
  try {
    const { profile } = await api.account.setWorkStorage({
      profileId,
      action: Action.LEARNING,
      enabled: text !== undefined,
      ...(text === undefined ? {} : { text: { id: text.id, version: text.version } }),
    });
    if (profile === undefined) return { kind: "failed", failure: { kind: "invalid" } };
    return { kind: "given", profile };
  } catch (reason) {
    const failure = parseFailure(reason);
    if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return { kind: "text-not-current" };
    return { kind: "failed", failure };
  }
}
