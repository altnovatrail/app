// The legal texts app shows, from api (the contract): `GetLegalTexts` in the language of
// the screen, by Connect GET with no token — the current version of each text and its next one,
// which app shows before its day —, and the versions a consent names: the current ones alone. A
// text with no current version is absent, and a request names it not; an older api with no
// `LegalService` has none of its texts in force, so its `unimplemented` is the empty list, and one
// that gives no next version has the list of them empty. No DOM.
import type { LegalText, LegalTextRef } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import type { Api } from "../api/client.ts";
import { parseFailure } from "../api/failure.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";

/** The texts `CreateAccount` names: the owner accepts both. */
export const ACCOUNT_TEXTS = ["privacy-policy", "terms-of-use"] as const;

/** The texts of the place `app`: the current version of each, and the next version of some. */
export interface Legal {
  readonly texts: readonly LegalText[];
  readonly next: readonly LegalText[];
}

/** The current and the next versions of the texts of the place `app`, in the screen's language. */
export async function readLegal(api: Api, language: Language): Promise<Legal> {
  try {
    const answer = await api.legal.getLegalTexts({ interfaceLanguage: language });
    return { texts: answer.texts, next: answer.nextTexts };
  } catch (reason) {
    if (parseFailure(reason).kind === "stale") return { texts: [], next: [] };
    throw reason;
  }
}

/** The current version of each text of the place `app`, in the screen's language. */
export async function readTexts(api: Api, language: Language): Promise<readonly LegalText[]> {
  return (await readLegal(api, language)).texts;
}

/** The next version of a text among them: none while it has none. */
export function nextOf(next: readonly LegalText[], id: string): LegalText | undefined {
  return next.find((text) => text.id === id);
}

/** A text's current version and its next one, each none while api gives none. */
export interface Versions {
  readonly current: LegalText | undefined;
  readonly next: LegalText | undefined;
}

/** The versions of one text among those read. */
export function versionsOf(legal: Legal, id: string): Versions {
  return { current: legal.texts.find((text) => text.id === id), next: nextOf(legal.next, id) };
}

/** The text `SetWorkStorage` names when it switches the storage of works on. */
export const STORAGE_TEXT = "storage-consent";

/** The text of a parent's consent, which the owner's mark is given under. */
export const PARENT_TEXT = "parent-consent";

/** The text of a learner's own consent, which they give in their own profile. */
export const TEEN_TEXT = "teen-consent";

/**
 * The texts whose next version the bell tells of to everyone: the account's two and the consent to
 * the storage of works, which every account has. A consent is told to whoever gave it.
 */
const TOLD_TEXTS = [...ACCOUNT_TEXTS, STORAGE_TEXT] as const;

/**
 * The texts that are legal pages of their own: those the bell tells of, a parent's consent, which
 * the way of adding a learner opens whole, and a learner's own, which the step where they agree
 * opens whole.
 */
export const PAGE_TEXTS = [...TOLD_TEXTS, PARENT_TEXT, TEEN_TEXT] as const;

/**
 * The texts written for a learner, a child's and a teen's: a page each, which their own screens open,
 * and not in the list of the legal pages, which is the grown-ups'.
 */
export const NOTICE_TEXTS = ["child-notice", "teen-notice"] as const;

/** The ID of a text written for a learner. */
export type NoticeText = (typeof NOTICE_TEXTS)[number];

/** The ID of a text that has a page. */
export type PageText = (typeof PAGE_TEXTS)[number] | NoticeText;

/** A text that is a legal page, by its ID. */
export type PageLegalText = LegalText & { readonly id: PageText };

/**
 * The next versions of the texts the bell tells of: those everyone hears of, in the order of
 * TOLD_TEXTS, and the consent the learner chosen gave, a parent's at the owner's profile or a
 * learner's own at theirs.
 */
export function pageNext(
  next: readonly LegalText[],
  consent?: typeof PARENT_TEXT | typeof TEEN_TEXT,
): PageLegalText[] {
  return [...TOLD_TEXTS, ...(consent === undefined ? [] : [consent])].flatMap((id) =>
    next.filter((text): text is PageLegalText => text.id === id),
  );
}

/** Whether a part of the hash names a text that is a legal page. */
export function isPageText(id: string): id is PageText {
  return ([...PAGE_TEXTS, ...NOTICE_TEXTS] as readonly string[]).includes(id);
}

/** The texts of the account among them, in the order of ACCOUNT_TEXTS: those in force alone. */
export function accountTexts(texts: readonly LegalText[]): LegalText[] {
  return ACCOUNT_TEXTS.flatMap((id) => texts.filter((text) => text.id === id));
}

/** The versions a consent names: each text by its ID and the number of the version shown. */
export function refsOf(texts: readonly LegalText[]): Pick<LegalTextRef, "id" | "version">[] {
  return texts.map(({ id, version }) => ({ id, version }));
}

/** The day a version applies from, `YYYY-MM-DD`, as the screen's language writes it. */
export function dayText(language: Language, day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  const date = new Date(`${day}T00:00:00Z`);
  // A day the calendar does not have, such as 02-30, which the engine would roll over: as it came.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) return day;
  return dateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(date);
}
