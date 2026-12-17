// The deactivation of the account and of a child's profile (the contract), with no DOM: what is
// deactivated, by the account `GetAccount` gives — its data kept, no learning and no tutor, deleted
// on its `deletion_due` unless returned —, its two days in the screen's language, and the requests
// that deactivate, return and delete. The account's own deactivation and return, and its
// deletion, ask a fresh sign-in, checked last by api; a child's profile stands behind the grown-ups'
// PIN, a barrier of the interface alone. A profile of a deactivated account keeps the deactivation
// it had of its own, so that the account's return leaves it deactivated.
import {
  type Account,
  ConsentGiver,
  ConsentNeed,
  type Deactivation,
  type Profile,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { ApiError, type Failure, parseFailure } from "../api/failure.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";

/** Whether the account is deactivated, with every profile in it. */
export function accountOff(account: Account): boolean {
  return account.deactivation !== undefined;
}

/** Whether a child's profile is deactivated on its own: the owner's never is but with the account. */
export function profileOff(profile: Profile): boolean {
  return !profile.owner && profile.deactivation !== undefined;
}

/**
 * Whether the learner gave the profile's consent themselves and it stands: deactivated, they may
 * still withdraw it, with no PIN, as in their own profile.
 */
export function agreedSelf(profile: Profile): boolean {
  return (
    !profile.owner &&
    profile.consent?.giver === ConsentGiver.LEARNER &&
    profile.consent.need === ConsentNeed.NONE
  );
}

/** The two days of a deactivation, in the screen's language: since when, and when api deletes it. */
export interface OffDays {
  readonly since: string;
  readonly due: string;
}

/**
 * The days of a deactivation by the device's calendar, its long form: "December 17, 2026". api gives
 * both, by the contract; a day it did not give is empty.
 */
export function offDays(deactivation: Deactivation | undefined, language: Language): OffDays {
  const format = dateTimeFormat(language, { dateStyle: "long" });
  const day = (moment: Deactivation["deactivatedAt"]) =>
    moment === undefined ? "" : format.format(timestampDate(moment));
  return { since: day(deactivation?.deactivatedAt), due: day(deactivation?.deletionDue) };
}

/** What came of a request on a profile: the profile as api gave it, or what failed. */
export type ProfileResult =
  | { readonly kind: "done"; readonly profile: Profile }
  | { readonly kind: "failed"; readonly failure: Failure };

/** What came of a request on the account: the account as api gave it, or what failed. */
export type AccountResult =
  | { readonly kind: "done"; readonly account: Account }
  | { readonly kind: "failed"; readonly failure: Failure };

async function onProfile(ask: () => Promise<{ profile?: Profile }>): Promise<ProfileResult> {
  try {
    const { profile } = await ask();
    if (profile === undefined) throw new ApiError({ kind: "invalid" });
    return { kind: "done", profile };
  } catch (reason) {
    return { kind: "failed", failure: parseFailure(reason) };
  }
}

async function onAccount(ask: () => Promise<{ account?: Account }>): Promise<AccountResult> {
  try {
    const { account } = await ask();
    if (account === undefined) throw new ApiError({ kind: "invalid" });
    return { kind: "done", account };
  } catch (reason) {
    return { kind: "failed", failure: parseFailure(reason) };
  }
}

/** `DeactivateProfile`, past the PIN: a repeat is the profile as it is, its day unchanged. */
export function deactivateProfile(api: Api, profileId: string): Promise<ProfileResult> {
  return onProfile(() => api.account.deactivateProfile({ profileId }));
}

/** `ReactivateProfile`, past the PIN: a profile not deactivated is the answer as it is. */
export function reactivateProfile(api: Api, profileId: string): Promise<ProfileResult> {
  return onProfile(() => api.account.reactivateProfile({ profileId }));
}

/** `DeactivateAccount`, by a fresh sign-in: the account, with every profile in it. */
export function deactivateAccount(api: Api): Promise<AccountResult> {
  return onAccount(() => api.account.deactivateAccount({}));
}

/** `ReactivateAccount`, by a fresh sign-in: a child's profile deactivated on its own stays so. */
export function reactivateAccount(api: Api): Promise<AccountResult> {
  return onAccount(() => api.account.reactivateAccount({}));
}

/**
 * `DeleteAccount`, by a fresh sign-in: none once deleted — a repeat's `CAUSE_ACCOUNT_GONE` among
 * them, which the client meets by erasing the account already —, else what failed.
 */
export async function deleteAccount(api: Api): Promise<Failure | undefined> {
  try {
    await api.account.deleteAccount({});
    return undefined;
  } catch (reason) {
    const failure = parseFailure(reason);
    return failure.kind === "account-gone" ? undefined : failure;
  }
}
