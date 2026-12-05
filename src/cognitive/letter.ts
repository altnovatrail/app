// The tutor's letter of the tab Portrait as the screen reads, writes and words it, for its adult
// reader alone: `GetPortraitLetter` by the learner's action — the reader of a profile of the
// category `adult` is its own learner — in the device's zone with the map's fallback to "UTC",
// and `WritePortraitLetter` in the zone that answered, the month's when the reading says it is
// due and "Refresh" when nothing shuts it. A writing of one profile waits for any other tab's
// writing of it, so that two tabs opened in a new month call AI once: the second gets the month's
// letter, which api gives with no AI. What a writing came to folds into what stands: a letter
// written is the profile's last, with no task after it; an outcome that closes AI shuts "Refresh"
// as the reading would, the last letter standing; any other failure is said under the letter with
// Try again, which repeats the request with its key where api may have had it, and asks anew
// where api answered. No DOM.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type GetPortraitLetterResponse,
  LetterOccasion,
  type LetterPiece,
  type PortraitLetter,
  type WritePortraitLetterResponse,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure } from "../api/failure.ts";
import { idempotencyKey } from "../api/keys.ts";
import { outcomeOf, type ReadOutcome } from "../api/outcome.ts";
import { type DayPhrases, dayText, failureText, outcomeText } from "../api/words.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Key, PlacesOf, Words } from "../i18n/words.ts";
import type { KeyHolder } from "../ownkey/holder.ts";
import type { SkillStatus } from "../subjects/states.ts";
import { deviceZone, inZone } from "./read.ts";

export { LetterOccasion };

/** A key of the dictionaries whose string has no places. */
type Plain = { [K in Key]: [PlacesOf<K>] extends [never] ? K : never }[Key];

/** The letter read: the answer, and the zone that answered it, by which its month and days are told. */
export interface LetterRead {
  readonly answer: GetPortraitLetterResponse;
  readonly zone: string;
}

/** The letter of a profile, for its own adult learner, in the zone given. */
export async function readLetter(
  api: Api,
  holder: KeyHolder,
  profileId: string,
  zone: string = deviceZone(),
): Promise<LetterRead> {
  const { answer, zone: answered } = await inZone(zone, (timeZone) =>
    api.progress.getPortraitLetter({
      profileId,
      action: Action.LEARNING,
      timeZone,
      ...holder.routeFields(profileId),
    }),
  );
  return { answer, zone: answered };
}

/** A writing asked: its occasion, and the key it is sent with, again on its repeat. */
export interface Writing {
  readonly occasion: LetterOccasion;
  readonly key: string;
}

/** A new writing of the occasion: a new action, its own key. */
export function newWriting(occasion: LetterOccasion): Writing {
  return { occasion, key: idempotencyKey() };
}

/** What a writing came to: api's answer, or the call's failure. */
export type Written =
  | { readonly answer: WritePortraitLetterResponse }
  | { readonly failure: Failure };

/** Runs `ask` while no other tab of the device writes this profile's letter, where the browser can tell. */
function alone<T>(profileId: string, ask: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (locks === undefined) return ask();
  return locks.request(`novatrail-portrait-letter:${profileId}`, ask);
}

/** Writes the letter of a profile, in the zone of its reading and the screen's language. */
export async function writeLetter(
  api: Api,
  holder: KeyHolder,
  profileId: string,
  zone: string,
  language: string,
  writing: Writing,
): Promise<Written> {
  const sent = holder.aiFields(profileId);
  try {
    const answer = await alone(profileId, () =>
      api.progress.writePortraitLetter({
        profileId,
        action: Action.LEARNING,
        timeZone: zone,
        idempotencyKey: writing.key,
        occasion: writing.occasion,
        language,
        ...sent,
      }),
    );
    holder.noteOutcome(profileId, outcomeOf(answer.outcome), sent);
    return { answer };
  } catch (reason) {
    return { failure: parseFailure(reason) };
  }
}

/** A writing that failed, said under the letter or in its place. */
export interface WriteFailure {
  readonly occasion: LetterOccasion;
  /** What it came to: api's outcome, or the call's failure. */
  readonly outcome?: ReadOutcome;
  readonly failure?: Failure;
  /** Try again: the writing to send, the same key where api may have had it; none where it would not help. */
  readonly retry?: Writing;
}

/** What stands of the letter: the last one, whether the month's is due, why none may be written. */
export interface LetterState {
  readonly letter?: PortraitLetter;
  readonly due: boolean;
  /** Why no letter may be written now; `Cause.UNSPECIFIED` while one may. */
  readonly closed: Cause;
  /** Beside `Cause.QUOTA`: when the next family day begins. */
  readonly nextFamilyDay?: Date;
  readonly failed?: WriteFailure;
}

/** What the reading says stands. */
export function stateOf(answer: GetPortraitLetterResponse): LetterState {
  return {
    ...(answer.letter === undefined ? {} : { letter: answer.letter }),
    due: answer.due,
    closed: answer.closed,
    ...(answer.nextFamilyDay === undefined
      ? {}
      : { nextFamilyDay: timestampDate(answer.nextFamilyDay) }),
  };
}

/** The causes of AI closed to the profile, which shut "Refresh" with the last letter standing. */
export const AI_SHUT: ReadonlySet<Cause> = new Set([
  Cause.QUOTA,
  Cause.PLATFORM_LIMIT,
  Cause.NOT_ADMITTED,
]);

/** The refusals of a writing that are a cause of `closed`: "Refresh" shuts by them, as the reading would. */
const SHUTS: ReadonlySet<Cause> = new Set([
  Cause.NO_PORTRAIT,
  Cause.NO_NEW_TASKS,
  Cause.LETTER_TODAY,
  Cause.NO_CONSENT,
  Cause.AGE_NEEDED,
]);

/** The failures of the own key, said with its words and not tried again: the adult acts beside the key. */
const KEY_FAILURES: ReadonlySet<Cause> = new Set([Cause.LIMIT_REACHED, Cause.KEY_REFUSED]);

/** What stands once a writing came to `written`. */
export function afterWriting(was: LetterState, writing: Writing, written: Written): LetterState {
  const { failed: _, ...state } = was;
  if ("failure" in written) {
    const { failure } = written;
    if (failure.kind === "refused" && SHUTS.has(failure.cause)) {
      return { ...state, due: false, closed: failure.cause };
    }
    // Lost on the way, api may have it: the same request again, by its key.
    const repeat = failure.kind === "offline" || failure.kind === "unknown";
    return {
      ...state,
      failed: {
        occasion: writing.occasion,
        failure,
        retry: repeat ? writing : newWriting(writing.occasion),
      },
    };
  }
  const { answer } = written;
  const letter = answer.letter ?? state.letter;
  const kept = { ...state, ...(letter === undefined ? {} : { letter }) };
  const outcome = outcomeOf(answer.outcome);
  // A letter written, or the month's there already: the profile's last, with no task after it.
  if (outcome === undefined) {
    if (answer.letter === undefined) {
      // Neither a letter nor why: one standing stays; none standing is a failure to try again.
      if (kept.letter !== undefined) return kept;
      return {
        ...kept,
        failed: { occasion: writing.occasion, retry: newWriting(writing.occasion) },
      };
    }
    const { nextFamilyDay: __, ...rest } = kept;
    return { ...rest, due: false, closed: Cause.NO_NEW_TASKS };
  }
  if (AI_SHUT.has(outcome.cause)) {
    const { nextFamilyDay: __, ...rest } = kept;
    return {
      ...rest,
      due: false,
      closed: outcome.cause,
      ...(outcome.nextFamilyDay === undefined ? {} : { nextFamilyDay: outcome.nextFamilyDay }),
    };
  }
  return {
    ...kept,
    failed: {
      occasion: writing.occasion,
      outcome,
      // The repeat of a key api answered would give the same outcome: a new writing.
      ...(KEY_FAILURES.has(outcome.cause) ? {} : { retry: newWriting(writing.occasion) }),
    },
  };
}

/** Whether "Refresh" may write now: a letter that is not due and that nothing shuts. */
export function refreshOpen(state: LetterState): boolean {
  return state.letter !== undefined && !state.due && state.closed === Cause.UNSPECIFIED;
}

/** The words of a failed writing: the outcome's, or the call's. */
export function failedText(failed: WriteFailure, words: Words, now?: Date): string {
  if (failed.outcome !== undefined) return outcomeText(failed.outcome, words, now);
  if (failed.failure !== undefined) return failureText(failed.failure, words, now);
  return words.text("api.ai-failure");
}

/** "Refresh" shut by the quota, and when it opens. */
const QUOTA_SHUT = {
  today: "cognitive.letter-shut-quota-today",
  tomorrow: "cognitive.letter-shut-quota-tomorrow",
  later: "cognitive.letter-shut-quota",
} as const satisfies DayPhrases;

/** No letter yet and the quota spent: when it is written. */
const QUOTA_NO_AI = {
  today: "cognitive.letter-no-ai-quota-today",
  tomorrow: "cognitive.letter-no-ai-quota-tomorrow",
  later: "cognitive.letter-no-ai-quota",
} as const satisfies DayPhrases;

/** Why "Refresh" is shut under a letter, by the cause of `closed`. */
const SHUT_KEYS: Readonly<Partial<Record<Cause, Plain>>> = {
  [Cause.NO_PORTRAIT]: "cognitive.letter-shut-portrait",
  [Cause.QUOTA]: "cognitive.letter-shut-quota-undated",
  [Cause.PLATFORM_LIMIT]: "cognitive.letter-shut-limit",
  [Cause.NOT_ADMITTED]: "cognitive.letter-shut-admit",
  [Cause.NO_NEW_TASKS]: "cognitive.letter-shut-tasks",
  [Cause.LETTER_TODAY]: "cognitive.letter-shut-today",
  [Cause.NO_CONSENT]: "api.no-consent",
  [Cause.AGE_NEEDED]: "api.age-needed",
};

/** Why no letter is written while none was, by the cause of AI closed. */
const NO_AI_KEYS: Readonly<Partial<Record<Cause, Plain>>> = {
  [Cause.QUOTA]: "cognitive.letter-no-ai-quota-undated",
  [Cause.PLATFORM_LIMIT]: "cognitive.letter-no-ai-limit",
  [Cause.NOT_ADMITTED]: "cognitive.letter-no-ai-admit",
  [Cause.NO_CONSENT]: "api.no-consent",
  [Cause.AGE_NEEDED]: "api.age-needed",
};

/** Why "Refresh" is shut, in words; none for a cause the build does not know, nor while it is open. */
export function shutText(state: LetterState, words: Words, now?: Date): string | undefined {
  if (state.closed === Cause.QUOTA && state.nextFamilyDay !== undefined) {
    return dayText(QUOTA_SHUT, state.nextFamilyDay, words, now);
  }
  const key = SHUT_KEYS[state.closed];
  return key === undefined ? undefined : words.text(key);
}

/** Why no letter comes while none was written and AI is closed, after what the letter is. */
export function noAiText(state: LetterState, words: Words, now?: Date): string {
  const what = words.text("cognitive.letter-no-ai-what");
  if (state.closed === Cause.QUOTA && state.nextFamilyDay !== undefined) {
    return `${what} ${dayText(QUOTA_NO_AI, state.nextFamilyDay, words, now)}`;
  }
  const key = NO_AI_KEYS[state.closed];
  return key === undefined ? what : `${what} ${words.text(key)}`;
}

/** The month a moment falls in, by the zone, in the screen's language: "December", «декабрь». */
export function monthText(at: Date, zone: string, words: Words): string {
  return dateTimeFormat(words.language, { month: "long", timeZone: zone }).format(at);
}

/** The line under the letter: when AI wrote it and from what, before "something is wrong here". */
export function byLine(letter: PortraitLetter, zone: string, words: Words): string {
  const at = letter.writtenAt === undefined ? undefined : timestampDate(letter.writtenAt);
  const date =
    at === undefined
      ? ""
      : dateTimeFormat(words.language, { day: "numeric", month: "long", timeZone: zone }).format(
          at,
        );
  const tasks = words.text("cognitive.letter-tasks", { count: letter.taskCount });
  if (letter.essayCount <= 0) return words.text("cognitive.letter-by-tasks", { date, tasks });
  const essays = words.text("cognitive.letter-essays", { count: letter.essayCount });
  return words.text("cognitive.letter-by", { date, tasks, essays });
}

/** The most books the card shows. */
export const BOOKS_SHOWN = 3;

/** The most a report of the letter's words holds, in Unicode code points, by the contract. */
export const LETTER_WORDS_LIMIT = 8000;

/**
 * The letter's words as the card shows them, for a report of it: its paragraphs, each piece's words
 * as they stand, a chip's too; then each book shown, its title, author and why; each in lines of
 * its own, and cut to the contract's most. The screen's own words, as "Read together", are none of
 * the letter's, whose language they may not be.
 */
export function letterWords(letter: PortraitLetter): string {
  const paragraphs = letter.paragraphs.map((paragraph) =>
    paragraph.pieces.map((piece) => piece.text).join(""),
  );
  const books = letter.books
    .slice(0, BOOKS_SHOWN)
    .map((book) => `${book.title} — ${book.author}\n${book.why}`);
  const all = [...paragraphs, ...books].join("\n\n");
  return [...all].slice(0, LETTER_WORDS_LIMIT).join("");
}

/**
 * The letters reported in this tab, by profile and when each was written: the map drawn again still
 * says the report is sent, and a new letter may be reported again. Nothing of it is kept.
 */
const reported = new Set<string>();

/** A letter of a profile: by when it was written, or by its words where it says not. */
function reportedKey(profileId: string, letter: PortraitLetter): string {
  const at = letter.writtenAt;
  return at === undefined
    ? `${profileId}\n${letterWords(letter)}`
    : `${profileId}\n${at.seconds}.${at.nanos}`;
}

/** Whether this letter of the profile was reported in this tab. */
export function wasReported(profileId: string, letter: PortraitLetter): boolean {
  return reported.has(reportedKey(profileId, letter));
}

/** The letter of the profile is reported. */
export function noteReported(profileId: string, letter: PortraitLetter): void {
  reported.add(reportedKey(profileId, letter));
}

/** How a chip of the letter is drawn: an area, a skill mastered, the hardest place, any other skill. */
export type Tone = "area" | "ok" | "hard" | "plain";

/** A piece of a paragraph: words, or a chip that names a skill or an area. */
export type Part =
  | { readonly kind: "words"; readonly text: string }
  | { readonly kind: "skill"; readonly text: string; readonly skill: string; readonly tone: Tone }
  | { readonly kind: "area"; readonly text: string; readonly area: string; readonly tone: Tone };

/** The pieces of a paragraph, each chip its tone by the map's state of its skill. */
export function partsOf(
  pieces: readonly LetterPiece[],
  hardSkill: string,
  statusOf: (skill: string) => SkillStatus | undefined,
): Part[] {
  return pieces.map((piece): Part => {
    const { text } = piece;
    if (piece.name.case === "area") {
      return { kind: "area", text, area: piece.name.value, tone: "area" };
    }
    if (piece.name.case === "skill") {
      const skill = piece.name.value;
      const status = statusOf(skill);
      const tone: Tone =
        skill === hardSkill
          ? "hard"
          : status === "mastered" || status === "time-to-review"
            ? "ok"
            : "plain";
      return { kind: "skill", text, skill, tone };
    }
    return { kind: "words", text };
  });
}
