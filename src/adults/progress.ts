// What the page Tasks and mistakes of a child reads and says (GetProgress of the contract): its
// pages, a page's modules by their names, the attempts by the day they began, how each came out by
// its close reason and its wrong answers, and the words of the reason code of the engine's choice.
// The reason code is the adult's alone: no answer to a learning request carries it, and only this
// module gives it words — a test holds every other file of the app away from it. No DOM.
import { CloseReason, ReasonCode } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  AttemptRecord,
  GetProgressResponse,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { ADULTS, type Route } from "../app/hash.ts";
import { keyFor } from "../i18n/codes.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";
import type { OpenViews } from "../packages/views.ts";
import { cardsOf } from "../subjects/modules.ts";

/** Tasks and mistakes, a page of the profile chosen in the section. */
export const WORK_PAGE: Route = { screen: ADULTS.screen, parts: ["profile", "work"] };

/** A module by its name, in the language its name and its texts came in. */
export interface ModuleName {
  readonly title: string;
  readonly language?: string;
}

/** What is read of a profile: the answer's page, and the modules it and the profile have. */
export interface WorkRead {
  readonly page: GetProgressResponse;
  readonly names: ReadonlyMap<string, ModuleName>;
  /** The profile's modules, those connected and those the page names. */
  readonly modules: ReadonlySet<string>;
}

/** The module of a full ID, `<publisher>/<name>/<kind>/<local>`; none of anything else. */
export function moduleOf(fullId: string): string | undefined {
  const parts = fullId.split("/");
  if (parts.length !== 4 || parts.some((part) => part === "")) return undefined;
  return `${parts[0]}/${parts[1]}`;
}

/**
 * A page of the progress, the first by an empty token, with the names of its modules. The list of
 * the connected ones is a learning request, which a child whose consent waits is refused: a module
 * is then named by the manifest the cache keeps, and one this device knows nothing of has no name.
 */
export async function readWork(
  api: Api,
  views: OpenViews,
  profileId: string,
  pageToken: string,
): Promise<WorkRead> {
  const [page, connected] = await Promise.all([
    api.progress.getProgress({ profileId, pageToken, screenLanguage: views.language }),
    api.module.listConnectedModules({ profileId }).then(
      (answer) => answer.modules,
      () => [],
    ),
  ]);
  const modules = new Set(connected.map((module) => module.moduleId));
  const missing = new Set(
    [...page.attempts.map((each) => each.task), ...page.repeatingTraps.map((each) => each.trap)]
      .map(moduleOf)
      .filter((id) => id !== undefined)
      .filter((id) => !modules.has(id)),
  );
  const cards = await cardsOf(views, [
    ...connected,
    ...[...missing].map((moduleId) => ({ moduleId, packageDigest: "" })),
  ]);
  const names = new Map<string, ModuleName>();
  for (const { moduleId, title, language } of cards) {
    if (title !== moduleId) {
      names.set(moduleId, { title, ...(language === undefined ? {} : { language }) });
    }
  }
  return { page, names, modules: new Set([...modules, ...missing]) };
}

/** The attempts of one day, by the device's calendar, newest first as they came. */
export interface Day {
  readonly key: string;
  readonly at: Date;
  readonly attempts: readonly { readonly record: AttemptRecord; readonly index: number }[];
}

const dayKey = (at: Date) => `${at.getFullYear()}-${at.getMonth()}-${at.getDate()}`;

/** The attempts by the day they began, each with its place among all. */
export function daysOf(attempts: readonly AttemptRecord[]): Day[] {
  const days: { key: string; at: Date; attempts: { record: AttemptRecord; index: number }[] }[] =
    [];
  attempts.forEach((record, index) => {
    const at = record.begunAt === undefined ? new Date(0) : timestampDate(record.begunAt);
    const last = days.at(-1);
    if (last?.key === dayKey(at)) last.attempts.push({ record, index });
    else days.push({ key: dayKey(at), at, attempts: [{ record, index }] });
  });
  return days;
}

/** A day in words, with its year where it is not this one. */
export function dayText(at: Date, language: Language, now: Date): string {
  return dateTimeFormat(language, {
    day: "numeric",
    month: "long",
    ...(at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  }).format(at);
}

/** A day over its attempts: "Today", or its date. */
export function dayTitle(at: Date, words: Words, now: Date): string {
  return dayKey(at) === dayKey(now)
    ? words.text("progress.today")
    : dayText(at, words.language, now);
}

/** How an attempt came out, by its close reason; of a task stopped, `isStopped` says it first. */
const HOW = {
  [CloseReason.UNSPECIFIED]: "progress.how-open",
  [CloseReason.CORRECT]: "progress.how-solved",
  [CloseReason.SOLUTION_SHOWN]: "progress.how-shown",
  [CloseReason.LEFT]: "progress.how-left",
  [CloseReason.ABANDONED]: "progress.how-abandoned",
  [CloseReason.UNCHECKED]: "progress.how-unchecked",
  [CloseReason.NOT_SUITABLE]: "progress.how-not-suitable",
  [CloseReason.ANSWERS_USED_UP]: "progress.how-used-up",
} as const;

/**
 * Whether the attempt does not count since its task was stopped: one open then, and one that ended
 * before where the key was wrong.
 */
export function isStopped(record: AttemptRecord): boolean {
  return record.taskStopped || record.closeReason === CloseReason.TASK_STOPPED;
}

/**
 * How an attempt came out, with its mistakes counted; solved with none is solved at once. Of a task
 * stopped neither is said: its verdicts may be wrong. A close reason this build does not know is an
 * attempt that is over.
 */
export function howText(record: AttemptRecord, words: Words): string {
  if (isStopped(record)) return words.text("progress.how-stopped");
  const count = record.wrongAnswers;
  if (record.closeReason === CloseReason.CORRECT && count === 0) {
    return words.text("progress.how-first");
  }
  const how = words.text(keyFor(HOW, record.closeReason, "progress.how-over"));
  return count === 0 ? how : words.text("progress.how-mistakes", { how, count });
}

/** Whether the learner solved it. */
export function isSolved(record: AttemptRecord): boolean {
  return record.closeReason === CloseReason.CORRECT;
}

/**
 * Why the engine gave an attempt's task or its lesson, by each reason code of the contract. An
 * attempt of a run has the code of the choice that began the run, so `OPEN_RUN` is not met, and has
 * its words all the same.
 */
const WHY = {
  [ReasonCode.CONSOLIDATION]: "progress.why-mistake",
  [ReasonCode.NEW_SKILL]: "progress.why-new",
  [ReasonCode.QUEUE]: "progress.why-queue",
  [ReasonCode.REPETITION]: "progress.why-review",
  [ReasonCode.PROBE]: "progress.why-probe",
  [ReasonCode.SKILL_CHOSEN]: "progress.why-skill",
  [ReasonCode.AUTHOR_ORDER]: "progress.why-order",
  [ReasonCode.OPEN_RUN]: "progress.why-run",
  [ReasonCode.ROTATION]: "progress.why-rotation",
  [ReasonCode.LESSON_CHOSEN]: "progress.why-lesson",
  [ReasonCode.TO_GOAL]: "progress.why-goal",
} as const satisfies Record<Exclude<ReasonCode, ReasonCode.UNSPECIFIED>, string>;

/**
 * Why a task was given, in words; one with no choice of the engine the learner began again. A code
 * this build does not know gets the common words, which name no reason.
 */
export function whyText(record: AttemptRecord, words: Words): string {
  const reason =
    record.chosenAt === undefined ? "progress.why-again" : keyFor(WHY, record.reasonCode);
  return words.text("progress.why", { reason: words.text(reason) });
}
