// A learner's own text — `child-notice` under 13, `teen-notice` from 13 to 17 (the contract) —, with
// no DOM: which of the two is a profile's, whether it is shown as the profile opens on this device,
// and its gist as the sentences the screen shows and the voicing says.

import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import type { NoticeText } from "../legal/texts.ts";
import type { Phrase } from "../voice/texts.ts";

/** The learner's own text of a profile, by its age category: none for an adult. */
export function noticeOf(profile: Pick<Profile, "ageCategory">): NoticeText | undefined {
  if (profile.ageCategory === "adult") return undefined;
  return profile.ageCategory === "under_13" ? "child-notice" : "teen-notice";
}

/**
 * What the opening of a profile does with its text, of the version read last on this device, none
 * before the first: `show` it, `keep` it as read — a teen who has just `agreed` has read their own
 * consent, which says the same —, or nothing.
 */
export function atOpening(
  agreed: boolean,
  read: number | undefined,
  current: Pick<LegalText, "version"> | undefined,
): "show" | "keep" | undefined {
  if (current === undefined) return undefined;
  if (read === undefined) return agreed ? "keep" : "show";
  return current.version > read ? "show" : undefined;
}

/** The sentences of a gist, each a line of its own on the learner's screen. */
export function sentences(summary: string): string[] {
  return summary
    .replace(/([.!?])\s+/g, "$1\n")
    .split("\n")
    .filter((line) => line !== "");
}

/** The gist as the voicing says it: its sentences, in the language of the summary. */
export function gistPhrases(text: Pick<LegalText, "summary" | "summaryLanguage">): Phrase[] {
  const language = text.summaryLanguage === "" ? "en" : text.summaryLanguage;
  return sentences(text.summary).map((line) => ({ text: line, language }));
}
