// The database of one learner's profile: attempts with their history of writing and the contexts
// of their submissions, and the state of lessons. History and contexts are kept as the canvas gave them, unchanged;
// the pictures of the work as bytes with their type, not Blobs, which WebKit does not write in an
// ephemeral session, and a Blob that schema version 1 kept before is read as it is. Every
// write says whether it was saved. Each attempt holds the mark of its work on the server: how long a history
// and how many submissions of it the server keeps, and when api kept them. While the storage of works
// is on, an attempt that ended stays, unseen, until the server has its work, and the 30 days take one
// the server never took: of two devices with one attempt neither loses what was written on it. The pages from
// paper are the profile's history, apart from its attempts: neither an attempt's end nor the 30
// days take them; a page kept beyond the MAX_PAGES newest takes the oldest, and the profile's
// erasure takes them all.
import type {
  DemoState,
  HistoryChange,
  HistoryEvent,
  PaperSubmission,
  Submission,
  TracingState,
  WidgetResume,
} from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { AttemptOrigin } from "../next/origin.ts";
import { type Frame, isFrame } from "../paper/frame.ts";
import { type Connection, type Key, type Transaction, within } from "./backend.ts";
import type { Device } from "./device.ts";
import { addDatabase, readRegistry } from "./registry.ts";
import { PROFILE_SCHEMA, profileDatabase } from "./schema.ts";

/** Whether a write reached the database. */
export type Saved = "saved" | "unsaved";

/**
 * How much of a work the server keeps: the length of the history and the number of submissions the
 * last `PutWork` that went through carried. A work the device holds no more of is on the server.
 */
export interface Stored {
  readonly history: number;
  readonly submissions: number;
  /**
   * When api kept the work the mark is of, by `instantOf`: it tells that work from another device's,
   * put later. None in a mark an older build left.
   */
  readonly at?: string;
  /** The server's work goes on from this device's: nothing of this device takes its place. */
  readonly behind?: true;
}

/** The records of the courses' grades, by course ID; one this build does not read is none. */
const gradesOf = (
  entries: readonly { readonly key: unknown; readonly value: unknown }[],
): Map<string, number> =>
  new Map(
    entries.flatMap(({ key, value }) =>
      typeof key === "string" && Number.isInteger(value) ? [[key, value as number]] : [],
    ),
  );

/**
 * Why the server does not have the work as the device holds it: no connection; api did not take it;
 * over 4 MiB; the server keeps the work another device did on the same attempt, which this one does
 * not go on from; or it was erased there, and the learner has written nothing since.
 */
export type Unsent = "offline" | "refused" | "too-large" | "other-work" | "erased";

/** What the learner left on a widget, and the seed its scene was laid by. */
export interface WidgetLeft extends WidgetResume {
  readonly seed: string;
}

/** An attempt: its package and the open view of its task. */
export interface Attempt {
  readonly attemptId: string;
  /** The digest of the attempt's package. */
  readonly digest: string;
  /** The open view of the task or of the instance; gone once its version was withdrawn. */
  readonly task?: open.Task;
  /** How much of its work the server keeps; none before the first `PutWork` that went through. */
  readonly stored?: Stored | undefined;
  /** Why the server does not have it as it is here; none where nothing kept it from going. */
  readonly unsent?: Unsent | undefined;
  /** It ended, and only its work is left here, until the server has it. */
  readonly ended?: true;
  /**
   * The width its module's statement is drawn at, px: the device's as it began, so that the
   * strokes on its paper lie on the same words whenever it opens; none for one begun before it was
   * kept, drawn at the widest.
   */
  readonly statementWidth?: number;
  /** How it began, where this tab began it: Back, Next task and the goal's item on its sign. */
  readonly origin?: AttemptOrigin;
  /**
   * What the learner left on the widget that takes the pointers of its task, as the widget told it
   * last, to go on from as the task opens again; none on any other task.
   */
  readonly widget?: WidgetLeft;
  readonly changedAt: number;
}

/** A picture as the database keeps it: its bytes, and its media type beside them. */
export interface Bytes {
  readonly bytes: ArrayBuffer;
  readonly type: string;
}

/** A submission: its context as the canvas gave it, and the history's length then. */
export interface SubmissionRecord {
  readonly context: Submission;
  readonly historyLength: number;
}

/**
 * An attempt with its history and its submissions, in their order. The submissions are read on
 * their own, after the rest: when the browser cannot give them back, they are `undefined`, and the
 * attempt and its history still come. Two reads are not one snapshot: a write of another tab may
 * come between them, and a reader of the submissions takes a submission's history length as it is.
 */
export interface StoredAttempt {
  readonly attempt: Attempt;
  readonly history: readonly HistoryEvent[];
  readonly submissions: readonly SubmissionRecord[] | undefined;
}

/** A work as the device holds it, for `PutWork`: its history and the submissions it keeps. */
export interface DeviceWork {
  readonly attemptId: string;
  readonly history: readonly HistoryEvent[];
  readonly submissions: readonly {
    readonly context: Submission;
    readonly historyLength: number;
  }[];
  /** The width its statement is drawn at, px; none for one begun before it was kept. */
  readonly statementWidth?: number;
}

/** What the server keeps of an attempt's work, and why not all of it. */
export interface WorkMark {
  readonly stored?: Stored | undefined;
  readonly unsent?: Unsent | undefined;
}

/** A work the device holds, as the list of works names it: without its strokes. */
export interface HeldWork extends WorkMark {
  readonly attemptId: string;
  /** The digest of its package, whose manifest names the module. */
  readonly digest: string;
  readonly changedAt: number;
  /** How many events of writing and how many submissions the device holds of it. */
  readonly history: number;
  readonly submissions: number;
  readonly ended: boolean;
}

/** What a profile keeps on this device, for the page This device. */
export interface Usage {
  /** The attempts kept unfinished, counted. */
  readonly unfinished: number;
  /**
   * About how many bytes its records take — the browser does not tell it of one database —; none
   * when a record of it could not be read.
   */
  readonly bytes: number | undefined;
  /**
   * The server keeps each of its works as the device holds it: the mark of every attempt says as
   * much of it as there is here. False when a record of it could not be read.
   */
  readonly stored: boolean;
}

/** A task frame of a page from paper: its task's key on the screen, the frame, and who drew it. */
export interface KeptFrame {
  readonly id: string;
  readonly frame: Frame;
  /** The frame of the instruction printed above it; none on a frame drawn, or kept by an older build. */
  readonly instruction?: Frame;
  /** The learner drew it round a task the AI missed. */
  readonly drawn: boolean;
}

/**
 * A page from paper of the profile's history: when the photo was taken, and the frames on it
 * in the order of the page. Its photo is a record of its own, so that the list of pages reads none.
 */
export interface KeptPage {
  readonly pageId: string;
  readonly takenAt: number;
  readonly frames: readonly KeptFrame[];
}

/** The photo of a page: its JPEG and its size in px. */
export interface KeptPhoto {
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
}

/** A submission of a task from paper: its context, as the canvas gave it, and the history's length then. */
export interface PaperSent {
  readonly context: PaperSubmission;
  readonly historyLength: number;
}

/**
 * Where canvas laid a new task's tracing paper before it laid it by the window: a task kept with
 * work and no place of its paper had it there, and its sheet's strokes were written beside it.
 * Opaque, as canvas lays a photo's: one left before canvas told its place comes back as it was.
 */
export const TRACING_BEFORE: TracingState = Object.freeze({
  at: Object.freeze([180, 60] as const),
  hidden: false,
  opaque: true,
});

/** The work on a task from paper, which changes as the learner writes. */
export interface PaperWork {
  readonly history: readonly HistoryEvent[];
  /** Where its tracing paper lies; none till the screen knows it. */
  readonly tracing?: TracingState | undefined;
  readonly sent: readonly PaperSent[];
  /** Its attempt is over: solved, or closed by api, so that the page shows it and takes no work. */
  readonly over: boolean;
  /** Its Check came to Correct: the list of the page's tasks marks it, once the verdict is put away. */
  readonly solved?: true;
}

/** A task begun on a page: its attempt, the page's task it began from, its frame, crop and work. */
export interface KeptPaperTask extends PaperWork {
  readonly pageId: string;
  readonly attemptId: string;
  readonly taskId: string;
  readonly frame: Frame;
  readonly drawn: boolean;
  readonly crop: Blob;
  /** The crop of the instruction printed above it, which its Check sends; none as its frame has none. */
  readonly instruction?: Blob;
  /** Its place among the page's attempts, in the order Start began them. */
  readonly n: number;
}

/** A page of the history as its list names it: when it was taken, and how many tasks it began. */
export interface PageSummary {
  readonly pageId: string;
  readonly takenAt: number;
  readonly tasks: number;
}

/** The most pages from paper a profile keeps on the device: a new one past them takes the oldest. */
export const MAX_PAGES = 5;

const PAGES = "pages";
const PHOTOS = "photos";
const PAPER_TASKS = "paperTasks";

/** A page goes: its record, its photo and the tasks begun on it. */
async function erasePage(tx: Transaction, pageId: string): Promise<void> {
  const range = { lower: pageId, upper: pageId };
  for (const key of await tx.keys(PAPER_TASKS, { index: "page", range }))
    await tx.delete(PAPER_TASKS, key);
  await tx.delete(PHOTOS, pageId);
  await tx.delete(PAGES, pageId);
}

/** A page's record as this build writes it; anything else is none. */
function pageOf(kept: unknown): KeptPage | undefined {
  const page = kept as Partial<KeptPage> | null | undefined;
  if (typeof page?.pageId !== "string" || typeof page.takenAt !== "number") return undefined;
  if (!Array.isArray(page.frames)) return undefined;
  const frames = page.frames.flatMap(
    (each: Partial<KeptFrame> | null | undefined): readonly KeptFrame[] => {
      if (typeof each?.id !== "string" || !isFrame(each.frame)) return [];
      if (typeof each.drawn !== "boolean") return [];
      const { id, frame, drawn, instruction } = each;
      return [{ id, frame, ...(isFrame(instruction) ? { instruction } : {}), drawn }];
    },
  );
  return { pageId: page.pageId, takenAt: page.takenAt, frames };
}

/** A photo's record as this build writes it; anything else is none. */
function photoOf(kept: unknown): KeptPhoto | undefined {
  const photo = kept as
    | (Partial<Bytes> & { readonly width?: unknown; readonly height?: unknown })
    | null
    | undefined;
  if (!(photo?.bytes instanceof ArrayBuffer)) return undefined;
  if (typeof photo.width !== "number" || typeof photo.height !== "number") return undefined;
  return { bytes: new Uint8Array(photo.bytes), width: photo.width, height: photo.height };
}

/** A task's record with its crop again as a Blob; one this build cannot read is none. */
function paperTaskOf(kept: unknown): KeptPaperTask | undefined {
  const { crop, instruction, ...task } = (kept ?? {}) as Partial<
    Omit<KeptPaperTask, "crop" | "instruction">
  > & { readonly crop?: unknown; readonly instruction?: unknown };
  const picture = pictureOf(crop);
  const above = pictureOf(instruction);
  if (picture === undefined || typeof task.attemptId !== "string") return undefined;
  if (typeof task.pageId !== "string" || typeof task.taskId !== "string") return undefined;
  if (!isFrame(task.frame) || !Array.isArray(task.history) || !Array.isArray(task.sent))
    return undefined;
  return {
    pageId: task.pageId,
    attemptId: task.attemptId,
    taskId: task.taskId,
    frame: task.frame,
    drawn: task.drawn === true,
    crop: picture,
    ...(above === undefined ? {} : { instruction: above }),
    n: typeof task.n === "number" ? task.n : 0,
    history: task.history,
    ...(task.tracing === undefined ? {} : { tracing: task.tracing }),
    sent: task.sent,
    over: task.over === true,
    ...(task.solved === true ? { solved: true } : {}),
  };
}

async function bytesOf(picture: Blob): Promise<Bytes> {
  return { bytes: await picture.arrayBuffer(), type: picture.type };
}

/** A picture kept: bytes, or a Blob that schema version 1 kept before them; anything else is none. */
function pictureOf(kept: unknown): Blob | undefined {
  if (kept instanceof Blob) return kept;
  const bytes = kept as Partial<Bytes> | null | undefined;
  if (!(bytes?.bytes instanceof ArrayBuffer) || typeof bytes.type !== "string") return undefined;
  return new Blob([bytes.bytes], { type: bytes.type });
}

const encoder = new TextEncoder();

/**
 * About how many bytes a record takes: its strings in UTF-8, eight bytes a number, its pictures by
 * their size, a byte anything else. The browser keeps it in a form of its own: the page says "about".
 */
export function sizeOf(value: unknown): number {
  if (typeof value === "string") return encoder.encode(value).length;
  if (typeof value === "number") return 8;
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (value instanceof Blob) return value.size;
  if (Array.isArray(value)) return value.reduce((sum: number, item) => sum + sizeOf(item), 0);
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).reduce((sum, [key, item]) => sum + sizeOf(key) + sizeOf(item), 0);
  }
  return 1;
}

/** The state of a lesson on one package, in one passage. */
export interface LessonState {
  readonly lessonId: string;
  readonly digest: string;
  readonly passageId: string;
  readonly view: open.Lesson;
  /** The segment the learner has got to, from 1. */
  readonly place: number;
  /** How far each worked example's demo is open, by its segment. */
  readonly demo: Readonly<Record<number, DemoState>>;
  /** Of a lesson that goes by stages: the furthest stop of its way reached, from 0. */
  readonly walk?: { readonly stop: number };
  readonly changedAt: number;
}

const ATTEMPT_STORES = ["attempts", "history", "submissions"];
const OWN_KEY_STORE = "ownKey";
const COURSE_GRADES = "courseGrades";
const CHOICES = "choices";
/** The modules the cognitive map's filter shows, by ID, under `CHOICES`. */
const MAP_MODULES = "mapModules";
/** The goal's ends the bell has shown on this device, each by its key, under `CHOICES`. */
const BELL_GOAL_ENDS = "bellGoalEnds";
/**
 * How long an end shown stays named: api keeps an end 30 days, and a day more spares one whose
 * moment the device's clock, ahead of api's, would drop while api still gives it.
 */
const GOAL_ENDS_KEPT_MS = 31 * 24 * 60 * 60 * 1000;
/**
 * The lines the learner removed from the bell, under `CHOICES`: a goal's end by its key, and a legal
 * text's next version as "<id>@<version>".
 */
const BELL_GONE = "bellGone";
/** The version read last of each text written for the learner, under `CHOICES`: "noticeRead:<id>". */
const NOTICE_READ = "noticeRead:";

/** The strings of a record kept as a list; a record not read, none. */
function strings(kept: unknown): string[] {
  return Array.isArray(kept) ? kept.filter((key): key is string => typeof key === "string") : [];
}

/** Whether a goal's end, by its key, ended at the moment given or after it: one with no moment, never. */
function endedSince(key: string, since: number): boolean {
  return Date.parse(key.slice(key.lastIndexOf("|") + 1)) >= since;
}

/** The keys, but of each legal text, "<id>@<version>", only its newest version. */
function newestTexts(keys: readonly string[]): string[] {
  const text = (key: string) => /^(.+)@(\d+)$/.exec(key);
  const newest = new Map<string, number>();
  for (const key of keys) {
    const [, id, version] = text(key) ?? [];
    if (id !== undefined) newest.set(id, Math.max(newest.get(id) ?? 0, Number(version)));
  }
  return keys.filter((key) => {
    const [, id, version] = text(key) ?? [];
    return id === undefined || newest.get(id) === Number(version);
  });
}
const OWN_KEY = "key";
/** The stores of the learner's work, whose size the page This device tells: not the own key. */
const STORES = Object.keys(PROFILE_SCHEMA.stores).filter((store) => store !== OWN_KEY_STORE);

/** The own key kept on this device: its provider by code and name, the key and its last four. */
export interface KeptKey {
  readonly provider: string;
  readonly name: string;
  readonly key: string;
  readonly last4: string;
}

/** A kept key in the form this build writes; anything else is none. */
function keptKeyOf(kept: unknown): KeptKey | undefined {
  if (typeof kept !== "object" || kept === null) return undefined;
  const { provider, name, key, last4 } = kept as Partial<Record<keyof KeptKey, unknown>>;
  if (typeof provider !== "string" || typeof key !== "string" || key === "") return undefined;
  return {
    provider,
    name: typeof name === "string" ? name : provider,
    key,
    last4: typeof last4 === "string" ? last4 : key.slice(-4),
  };
}

/** An attempt's work goes: its record, its history of writing and its submissions. */
async function eraseAttempt(tx: Transaction, attemptId: string): Promise<void> {
  await tx.delete("attempts", attemptId);
  await tx.delete("history", within(attemptId));
  await tx.delete("submissions", within(attemptId));
}

/** A mark of a work on the server as this build writes it; anything else is none. */
function storedOf(kept: unknown): Stored | undefined {
  const mark = kept as Partial<Record<keyof Stored, unknown>> | null | undefined;
  if (typeof mark?.history !== "number" || typeof mark.submissions !== "number") return undefined;
  return {
    history: mark.history,
    submissions: mark.submissions,
    ...(typeof mark.at === "string" ? { at: mark.at } : {}),
    ...(mark.behind === true ? { behind: true } : {}),
  };
}

/** Whether the mark says the server keeps this much of a work. */
export function covers(
  mark: Stored | undefined,
  held: { readonly history: number; readonly submissions: number },
): boolean {
  return (mark?.history ?? 0) === held.history && (mark?.submissions ?? 0) === held.submissions;
}

/** The work of an attempt, in the transaction. */
async function workIn(tx: Transaction, attemptId: string): Promise<DeviceWork | undefined> {
  const attempt = (await tx.get("attempts", attemptId)) as Attempt | undefined;
  if (attempt === undefined) return undefined;
  const history = await tx.entries("history", { range: within(attemptId) });
  const submissions = await tx.entries("submissions", { range: within(attemptId) });
  return {
    attemptId,
    history: history.map(({ value }) => value as HistoryEvent),
    submissions: submissions.map(({ value }) => {
      const { context, historyLength } = value as SubmissionRecord;
      return { context, historyLength };
    }),
    ...(attempt.statementWidth === undefined ? {} : { statementWidth: attempt.statementWidth }),
  };
}

export class Profile {
  private readonly connection: Connection;
  private readonly now: () => number;

  constructor(connection: Connection, now: () => number) {
    this.connection = connection;
    this.now = now;
  }

  /** A write that tells, rather than throws, that it did not reach the database. */
  private async save<T extends string>(
    stores: readonly string[],
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T | "unsaved"> {
    try {
      return await this.connection.write(stores, work);
    } catch {
      return "unsaved";
    }
  }

  /** A new attempt, with no history and no submission. */
  beginAttempt(attempt: Omit<Attempt, "changedAt">): Promise<Saved> {
    return this.save(ATTEMPT_STORES, async (tx) => {
      await eraseAttempt(tx, attempt.attemptId);
      await tx.put("attempts", attempt.attemptId, { ...attempt, changedAt: this.now() });
      return "saved";
    });
  }

  /** How the attempt began, as it goes on now. */
  keepOrigin(attemptId: string, origin: AttemptOrigin): Promise<Saved> {
    return this.save(["attempts"], async (tx) => {
      await this.touch(tx, attemptId, { origin });
      return "saved";
    });
  }

  /** What the learner left on the attempt's widget now. */
  keepWidget(attemptId: string, widget: WidgetLeft): Promise<Saved> {
    return this.save(["attempts"], async (tx) =>
      (await this.touch(tx, attemptId, { widget })) ? "saved" : "unsaved",
    );
  }

  async readAttempt(attemptId: string): Promise<StoredAttempt | undefined> {
    const found = await this.connection.read(["attempts", "history"], async (tx) => {
      const attempt = (await tx.get("attempts", attemptId)) as Attempt | undefined;
      // One that ended is over for every screen: only its work waits here for the server.
      if (attempt === undefined || attempt.ended === true) return undefined;
      const history = await tx.entries("history", { range: within(attemptId) });
      return { attempt, history: history.map((entry) => entry.value as HistoryEvent) };
    });
    if (found === undefined) return undefined;
    // A read of their own: a record the browser cannot give back takes neither the attempt nor its
    // history with it, and nothing is erased for it.
    const submissions = await this.connection
      .read(["submissions"], (tx) => tx.entries("submissions", { range: within(attemptId) }))
      .then(
        (entries) =>
          entries.map(({ value }): SubmissionRecord => {
            const { context, historyLength } = value as SubmissionRecord;
            return { context, historyLength };
          }),
        () => undefined,
      );
    return { ...found, submissions };
  }

  /**
   * Marks the attempt changed now, in the transaction; false when there is no such attempt, or it
   * ended.
   */
  private async touch(tx: Transaction, attemptId: string, change: Partial<Attempt> = {}) {
    const attempt = (await tx.get("attempts", attemptId)) as Attempt | undefined;
    if (attempt === undefined || attempt.ended === true) return false;
    await tx.put("attempts", attemptId, { ...attempt, ...change, changedAt: this.now() });
    return true;
  }

  /**
   * As `touch`, for writing: a work erased on the server goes there again once the learner has
   * written more.
   */
  private async wrote(tx: Transaction, attemptId: string, change: Partial<Attempt> = {}) {
    if (!(await this.touch(tx, attemptId, change))) return false;
    const attempt = (await tx.get("attempts", attemptId)) as Attempt;
    if (attempt.unsent === "erased") {
      await tx.put("attempts", attemptId, { ...attempt, unsent: undefined });
    }
    return true;
  }

  /**
   * Adds what a `historychange` tells. A history whose length is not `from` has missed events:
   * `"missed"`, and the caller gives the element's whole `history` to `replaceHistory`.
   */
  appendHistory(attemptId: string, change: HistoryChange): Promise<Saved | "missed"> {
    return this.save(["attempts", "history"], async (tx): Promise<Saved | "missed"> => {
      if ((await tx.count("history", { range: within(attemptId) })) !== change.from) {
        return "missed";
      }
      if (!(await this.wrote(tx, attemptId))) return "unsaved";
      for (const [i, event] of change.events.entries()) {
        await tx.put("history", [attemptId, change.from + i], event);
      }
      return "saved";
    });
  }

  /**
   * The whole history in place of what is kept. The mark of the work on the server goes: a history
   * of the same length may be another one.
   */
  replaceHistory(attemptId: string, history: readonly HistoryEvent[]): Promise<Saved> {
    return this.save(["attempts", "history"], async (tx) => {
      // The server's copy is of the history before: only that very one gives way to this.
      const mark = storedOf(((await tx.get("attempts", attemptId)) as Attempt | undefined)?.stored);
      const stored =
        mark?.at === undefined || mark.behind === true
          ? undefined
          : { history: 0, submissions: 0, at: mark.at };
      if (!(await this.wrote(tx, attemptId, { stored }))) return "unsaved";
      await tx.delete("history", within(attemptId));
      for (const [i, event] of history.entries()) await tx.put("history", [attemptId, i], event);
      return "saved";
    });
  }

  /**
   * A submission: its context and the history's length, for the work on the server, without its
   * crop, which nothing on the device reads again.
   */
  addSubmission(attemptId: string, context: Submission, historyLength: number): Promise<Saved> {
    return this.save(["attempts", "submissions"], async (tx) => {
      if (!(await this.wrote(tx, attemptId))) return "unsaved";
      const n = await tx.count("submissions", { range: within(attemptId) });
      await tx.put("submissions", [attemptId, n], { context, historyLength });
      return "saved";
    });
  }

  /** The attempt ended: its history, its submissions and the open view of its task go. */
  async attemptEnded(attemptId: string): Promise<void> {
    await this.connection.write(ATTEMPT_STORES, (tx) => eraseAttempt(tx, attemptId));
  }

  /**
   * The attempt ended while the server is to keep its work: the work stays here as it was at the
   * end, unseen by the task's screens, until `workLeft`; the open view of its task goes. False, and
   * nothing stays, when nothing was written on it.
   */
  async endAttempt(attemptId: string): Promise<boolean> {
    return this.connection.write(ATTEMPT_STORES, async (tx) => {
      const attempt = (await tx.get("attempts", attemptId)) as Attempt | undefined;
      if (attempt === undefined) return false;
      const range = within(attemptId);
      const written =
        (await tx.count("history", { range })) + (await tx.count("submissions", { range }));
      if (written === 0) {
        await eraseAttempt(tx, attemptId);
        return false;
      }
      const { task: _, widget: __, origin: ___, ...kept } = attempt;
      await tx.put("attempts", attemptId, { ...kept, ended: true });
      return true;
    });
  }

  /** The server has the work of an attempt that ended: it leaves the device. */
  async workLeft(attemptId: string): Promise<void> {
    await this.connection.write(ATTEMPT_STORES, async (tx) => {
      const attempt = (await tx.get("attempts", attemptId)) as Attempt | undefined;
      if (attempt?.ended === true) await eraseAttempt(tx, attemptId);
    });
  }

  /**
   * The work another device left on the server, in place of what this one holds of the attempt: only
   * while this device holds just what the caller saw, `held`, so that nothing written here meanwhile
   * is lost; `"newer"` when it holds more. What the learner left on the task's widget here stays.
   */
  takeWork(
    attempt: Omit<Attempt, "changedAt" | "stored" | "unsent" | "ended">,
    work: Pick<DeviceWork, "history" | "submissions"> & { readonly at: string },
    held: { readonly history: number; readonly submissions: number },
  ): Promise<Saved | "newer"> {
    const { attemptId } = attempt;
    return this.save(ATTEMPT_STORES, async (tx): Promise<Saved | "newer"> => {
      const before = (await tx.get("attempts", attemptId)) as Attempt | undefined;
      const range = within(attemptId);
      if (
        before?.ended === true ||
        (await tx.count("history", { range })) !== held.history ||
        (await tx.count("submissions", { range })) !== held.submissions
      ) {
        return "newer";
      }
      await eraseAttempt(tx, attemptId);
      const stored: Stored = {
        history: work.history.length,
        submissions: work.submissions.length,
        at: work.at,
      };
      await tx.put("attempts", attemptId, {
        ...(before?.widget === undefined ? {} : { widget: before.widget }),
        ...attempt,
        stored,
        changedAt: this.now(),
      });
      for (const [i, event] of work.history.entries())
        await tx.put("history", [attemptId, i], event);
      for (const [i, { context, historyLength }] of work.submissions.entries()) {
        await tx.put("submissions", [attemptId, i], { context, historyLength });
      }
      return "saved";
    });
  }

  /**
   * The learner began on a clean sheet, the server's work not come: the first work sent takes the
   * place of the one kept there at `at`, and of no later one.
   */
  async cleanSheet(attemptId: string, at: string): Promise<void> {
    await this.putMark(attemptId, {
      stored: { history: 0, submissions: 0, at },
      unsent: undefined,
    });
  }

  /** At the start: whatever the store `correctWork` holds, which nothing writes or reads. */
  async clearCorrectWork(): Promise<void> {
    await this.connection.write(["correctWork"], (tx) => tx.delete("correctWork", {}));
  }

  /** The state of a lesson; a new passage or another package takes the place of the one kept. */
  saveLesson(state: Omit<LessonState, "changedAt">): Promise<Saved> {
    return this.save(["lessons"], async (tx) => {
      await tx.put("lessons", state.lessonId, { ...state, changedAt: this.now() });
      return "saved";
    });
  }

  /**
   * The state of a lesson on this package and in this passage. One kept on another package or of
   * another passage is over, and goes.
   */
  async readLesson(
    lessonId: string,
    digest: string,
    passageId: string,
  ): Promise<LessonState | undefined> {
    return this.connection.write(["lessons"], async (tx) => {
      const state = (await tx.get("lessons", lessonId)) as LessonState | undefined;
      if (state === undefined) return undefined;
      if (state.digest === digest && state.passageId === passageId) return state;
      await tx.delete("lessons", lessonId);
      return undefined;
    });
  }

  /** The lesson ended — passed, unchecked, not fitting or abandoned: its state goes. */
  async lessonEnded(lessonId: string): Promise<void> {
    await this.connection.write(["lessons"], (tx) => tx.delete("lessons", lessonId));
  }

  /** Versions withdrawn: the open views of their tasks, and the lessons on them, go. */
  async withdraw(digests: readonly string[]): Promise<void> {
    await this.connection.write(["attempts", "lessons"], async (tx) => {
      for (const digest of digests) {
        const range = { lower: digest, upper: digest };
        for (const { key, value } of await tx.entries("attempts", { index: "digest", range })) {
          const { task: _, ...kept } = value as { readonly task?: unknown };
          await tx.put("attempts", key, kept);
        }
        for (const { key } of await tx.entries("lessons", { index: "digest", range })) {
          await tx.delete("lessons", key);
        }
      }
    });
  }

  /** The digests of the packages of the attempts and the lessons this profile keeps. */
  async digests(): Promise<string[]> {
    return this.connection.read(["attempts", "lessons"], async (tx) => {
      const found = new Set<string>();
      // An attempt whose task's view a withdrawal took keeps no view of its package.
      for (const { value } of await tx.entries("attempts")) {
        const kept = value as Pick<Attempt, "digest" | "task">;
        if (kept.task !== undefined) found.add(kept.digest);
      }
      for (const { value } of await tx.entries("lessons")) found.add((value as LessonState).digest);
      return [...found];
    });
  }

  /** How many attempts the profile keeps unfinished: one ended, whose work waits here, is none. */
  async unfinished(): Promise<number> {
    return this.connection.read(["attempts"], async (tx) => {
      const attempts = await tx.entries("attempts");
      return attempts.filter(({ value }) => (value as Attempt).ended !== true).length;
    });
  }

  /**
   * What the profile keeps on this device: its unfinished attempts, and about how much space.
   * `server` is when api kept each work it keeps, by attempt, where it was asked: a mark of another
   * work than that is no mark.
   */
  async usage(server?: ReadonlyMap<string, string>): Promise<Usage> {
    // Counted on its own, so that it comes even when the sizes, which read every record, do not.
    const unfinished = await this.unfinished();
    const bytes = await this.connection
      .read(STORES, async (tx) => {
        let sum = 0;
        for (const store of STORES) {
          for (const { key, value } of await tx.entries(store)) sum += sizeOf(key) + sizeOf(value);
        }
        return sum;
      })
      .catch(() => undefined);
    return { unfinished, bytes, stored: await this.allStored(server) };
  }

  /**
   * The work of an attempt as the device holds it now, for `PutWork`: its history, and its
   * submissions with their contexts. None when the device keeps no such attempt, or a record of it
   * could not be read.
   */
  async work(attemptId: string): Promise<DeviceWork | undefined> {
    return this.connection
      .read(ATTEMPT_STORES, (tx) => workIn(tx, attemptId))
      .catch(() => undefined);
  }

  /** What the server keeps of an attempt's work, as it stands now; none of an attempt not here. */
  async mark(attemptId: string): Promise<WorkMark | undefined> {
    return this.connection.read(["attempts"], async (tx) => {
      const kept = (await tx.get("attempts", attemptId)) as Attempt | undefined;
      return kept === undefined
        ? undefined
        : { stored: storedOf(kept.stored), unsent: kept.unsent };
    });
  }

  /** Every work the device holds but an empty one, the newest first, for the list of works. */
  async heldWorks(): Promise<HeldWork[]> {
    return this.connection.read(ATTEMPT_STORES, async (tx) => {
      const held: HeldWork[] = [];
      for (const { key, value } of await tx.entries("attempts")) {
        const range = within(key);
        const { digest, changedAt, stored, unsent, ended } = value as Attempt;
        const history = await tx.count("history", { range });
        const submissions = await tx.count("submissions", { range });
        if (history === 0 && submissions === 0) continue;
        held.push({
          attemptId: key as string,
          digest,
          changedAt,
          history,
          submissions,
          stored: storedOf(stored),
          unsent,
          ended: ended === true,
        });
      }
      return held.sort((a, b) => b.changedAt - a.changedAt);
    });
  }

  /** The attempts the profile keeps the work of: every work it may put. */
  async works(): Promise<string[]> {
    return this.connection.read(["attempts"], async (tx) =>
      (await tx.keys("attempts")).map((key) => key as string),
    );
  }

  /**
   * What the profile's file of the device holds in an export: the work of every attempt, with what
   * the learner left on its widget, the state of every lesson kept, the grade of each course chosen
   * for Home, and how many pages from paper there are, those this build cannot read among them. A
   * read that fails is thrown: an export is whole, or there is none.
   */
  async exported(): Promise<{
    readonly works: readonly (DeviceWork & { readonly widget?: WidgetLeft })[];
    readonly lessons: readonly LessonState[];
    readonly grades: ReadonlyMap<string, number>;
    readonly pages: number;
  }> {
    const stores = [...ATTEMPT_STORES, "lessons", PAGES, COURSE_GRADES];
    return this.connection.read(stores, async (tx) => {
      const works: (DeviceWork & { readonly widget?: WidgetLeft })[] = [];
      for (const { key, value } of await tx.entries("attempts")) {
        const work = await workIn(tx, key as string);
        const { widget } = value as Attempt;
        if (work !== undefined)
          works.push({ ...work, ...(widget === undefined ? {} : { widget }) });
      }
      const lessons = (await tx.entries("lessons")).map(({ value }) => value as LessonState);
      const grades = gradesOf(await tx.entries(COURSE_GRADES));
      return { works, lessons, grades, pages: (await tx.keys(PAGES)).length };
    });
  }

  /** What the server keeps of the work of an attempt from now on, and why not all of it. */
  private async putMark(attemptId: string, mark: WorkMark): Promise<void> {
    await this.connection.write(["attempts"], async (tx) => {
      const kept = (await tx.get("attempts", attemptId)) as object | undefined;
      if (kept !== undefined) await tx.put("attempts", attemptId, { ...kept, ...mark });
    });
  }

  /** The server keeps the work of the attempt as far as the mark says. */
  markStored(attemptId: string, stored: Stored): Promise<void> {
    return this.putMark(attemptId, { stored: { ...stored }, unsent: undefined });
  }

  /** The work did not go to the server, and why; what the server kept of it before stands. */
  markUnsent(attemptId: string, unsent: Exclude<Unsent, "erased" | "other-work">): Promise<void> {
    return this.putMark(attemptId, { unsent });
  }

  /** The server keeps another device's work of the attempt: nothing of this one is there. */
  markParted(attemptId: string): Promise<void> {
    return this.putMark(attemptId, { stored: undefined, unsent: "other-work" });
  }

  /** The server keeps nothing of the attempt, and what is here may go there. */
  markNone(attemptId: string): Promise<void> {
    return this.putMark(attemptId, { stored: undefined, unsent: undefined });
  }

  /** The server keeps no work of the attempt: erased there. */
  markErased(attemptId: string): Promise<void> {
    return this.putMark(attemptId, { stored: undefined, unsent: "erased" });
  }

  /**
   * The works the server keeps, when api kept each by attempt: a mark of a work it does not name is
   * of one erased.
   */
  async markListed(server: ReadonlyMap<string, string>): Promise<void> {
    await this.connection.write(["attempts"], async (tx) => {
      for (const { key, value } of await tx.entries("attempts")) {
        const kept = value as Attempt;
        const mark = storedOf(kept.stored);
        if (mark === undefined || server.has(key as string)) continue;
        await tx.put("attempts", key, { ...kept, stored: undefined, unsent: "erased" });
      }
    });
  }

  /** The storage switched off: the server erased its copies, and no mark of them holds. */
  async clearStored(): Promise<void> {
    await this.connection.write(["attempts"], async (tx) => {
      for (const { key, value } of await tx.entries("attempts")) {
        const { stored, unsent, ...kept } = value as WorkMark;
        if (stored !== undefined || unsent !== undefined) await tx.put("attempts", key, kept);
      }
    });
  }

  /**
   * Whether the server keeps every work of the profile as far as the device holds it: each
   * attempt's mark names the history's length and the submissions the device has, an attempt with
   * none of either needing none.
   */
  private async allStored(server?: ReadonlyMap<string, string>): Promise<boolean> {
    return this.connection
      .read(ATTEMPT_STORES, async (tx) => {
        for (const { key, value } of await tx.entries("attempts")) {
          const range = within(key);
          const mark = storedOf((value as Attempt).stored);
          const history = await tx.count("history", { range });
          const submissions = await tx.count("submissions", { range });
          if (!covers(mark, { history, submissions })) return false;
          if (history === 0 && submissions === 0) continue;
          if (server !== undefined && server.get(key as string) !== mark?.at) return false;
        }
        return true;
      })
      .catch(() => false);
  }

  /** The own key kept on this device; none when it is not kept, or its record cannot be read. */
  async ownKey(): Promise<KeptKey | undefined> {
    return keptKeyOf(
      await this.connection.read([OWN_KEY_STORE], (tx) => tx.get(OWN_KEY_STORE, OWN_KEY)),
    );
  }

  /** Keeps the own key on this device, in place of the one kept before. */
  keepOwnKey(kept: KeptKey): Promise<Saved> {
    return this.save([OWN_KEY_STORE], async (tx) => {
      await tx.put(OWN_KEY_STORE, OWN_KEY, { ...kept });
      return "saved";
    });
  }

  /** The own key is no more kept on this device. */
  async dropOwnKey(): Promise<void> {
    await this.connection.write([OWN_KEY_STORE], (tx) => tx.delete(OWN_KEY_STORE, OWN_KEY));
  }

  /**
   * The grade of each course Home shows, by course ID, as the learner chose it on this device; a
   * record this build does not read is none.
   */
  async courseGrades(): Promise<ReadonlyMap<string, number>> {
    return gradesOf(await this.connection.read([COURSE_GRADES], (tx) => tx.entries(COURSE_GRADES)));
  }

  /** Keeps the grade of a course the learner chose for Home, in place of the one before. */
  chooseGrade(courseId: string, grade: number): Promise<Saved> {
    return this.save([COURSE_GRADES], async (tx) => {
      await tx.put(COURSE_GRADES, courseId, grade);
      return "saved";
    });
  }

  /**
   * The modules the cognitive map's filter shows, by ID, as the learner chose them on this device;
   * null for all of them, and for a record this build does not read.
   */
  async mapModules(): Promise<readonly string[] | null> {
    const kept = await this.connection.read([CHOICES], (tx) => tx.get(CHOICES, MAP_MODULES));
    return Array.isArray(kept) && kept.length > 0 && kept.every((id) => typeof id === "string")
      ? (kept as string[])
      : null;
  }

  /** Keeps the modules the cognitive map's filter shows, in place of those before; null for all. */
  chooseMapModules(modules: readonly string[] | null): Promise<Saved> {
    return this.save([CHOICES], async (tx) => {
      if (modules === null) await tx.delete(CHOICES, MAP_MODULES);
      else await tx.put(CHOICES, MAP_MODULES, [...modules]);
      return "saved";
    });
  }

  /** The version of a text written for the learner that was read last on this device; none before the first. */
  async noticeRead(id: string): Promise<number | undefined> {
    const kept = await this.connection.read([CHOICES], (tx) => tx.get(CHOICES, NOTICE_READ + id));
    return typeof kept === "number" ? kept : undefined;
  }

  /** Keeps the version of a text written for the learner as read on this device. */
  readNotice(id: string, version: number): Promise<Saved> {
    return this.save([CHOICES], async (tx) => {
      await tx.put(CHOICES, NOTICE_READ + id, version);
      return "saved";
    });
  }

  /** The keys of the goal's ends the bell has shown on this device; a record not read, none. */
  async goalEndsSeen(): Promise<readonly string[]> {
    return strings(await this.connection.read([CHOICES], (tx) => tx.get(CHOICES, BELL_GOAL_ENDS)));
  }

  /**
   * Adds the keys of goal's ends the bell has shown to those kept, and drops a kept one whose moment,
   * after its last "|", is older than api keeps an end, or is none.
   */
  seeGoalEnds(keys: readonly string[]): Promise<Saved> {
    return this.save([CHOICES], async (tx) => {
      const kept = await tx.get(CHOICES, BELL_GOAL_ENDS);
      const since = this.now() - GOAL_ENDS_KEPT_MS;
      const fresh = strings(kept).filter((key) => endedSince(key, since));
      await tx.put(CHOICES, BELL_GOAL_ENDS, [...new Set([...fresh, ...keys])]);
      return "saved";
    });
  }

  /** The keys of the lines the learner removed from the bell; a record not read, none. */
  async bellGone(): Promise<readonly string[]> {
    return strings(await this.connection.read([CHOICES], (tx) => tx.get(CHOICES, BELL_GONE)));
  }

  /**
   * Adds the keys of lines removed from the bell to those kept. As it writes, a goal's end kept goes
   * as `seeGoalEnds` drops one, and of a legal text only its newest version removed stays: an older
   * one is offered no more.
   */
  removeFromBell(keys: readonly string[]): Promise<Saved> {
    return this.keepGone((kept) => [...kept, ...keys]);
  }

  /** Takes the keys of lines removed from the bell back, so that it shows them again. */
  restoreToBell(keys: readonly string[]): Promise<Saved> {
    const back = new Set(keys);
    return this.keepGone((kept) => kept.filter((key) => !back.has(key)));
  }

  private keepGone(change: (kept: readonly string[]) => readonly string[]): Promise<Saved> {
    return this.save([CHOICES], async (tx) => {
      const since = this.now() - GOAL_ENDS_KEPT_MS;
      const kept = strings(await tx.get(CHOICES, BELL_GONE)).filter(
        (key) => !key.includes("|") || endedSince(key, since),
      );
      await tx.put(CHOICES, BELL_GONE, newestTexts([...new Set(change(kept))]));
      return "saved";
    });
  }

  /**
   * Attempts and lessons last changed at a time or before go, with all of an attempt's work, and
   * so does a history whose attempt the device keeps no more, as a store of schema versions 3 and 4
   * left one past its attempt.
   */
  async expire(cutoff: number): Promise<void> {
    const range = { upper: cutoff };
    await this.connection.write([...ATTEMPT_STORES, "lessons"], async (tx) => {
      for (const { key } of await tx.entries("attempts", { index: "changedAt", range })) {
        await eraseAttempt(tx, key as string);
      }
      for (const { key } of await tx.entries("lessons", { index: "changedAt", range })) {
        await tx.delete("lessons", key as Key);
      }
      // The keys of `history` are `[attemptId, n]`: what lies before the first attempt kept,
      // between two of them and after the last belongs to none, and goes with no record read.
      let lower: Key | undefined;
      for (const key of await tx.keys("attempts")) {
        await tx.delete("history", { ...(lower === undefined ? {} : { lower }), upper: [key] });
        lower = within(key).upper;
      }
      await tx.delete("history", lower === undefined ? {} : { lower });
    });
  }

  /**
   * A page from paper and the tasks Start began on it now: the page with its frames as they
   * are, its photo the first time, and each task with its crop, after those begun on it before. A
   * task begun anew, its frame resized, takes the place of its earlier attempt. A new page past
   * MAX_PAGES takes the oldest with its photo and its tasks, never the page kept now.
   */
  async keepPage(
    page: KeptPage,
    photo: KeptPhoto,
    begun: readonly Omit<KeptPaperTask, "pageId" | "n">[],
  ): Promise<Saved> {
    try {
      // Read before the transaction, which awaits nothing else.
      const crops = await Promise.all(begun.map((task) => bytesOf(task.crop)));
      const above = await Promise.all(
        begun.map(({ instruction }) =>
          instruction === undefined ? undefined : bytesOf(instruction),
        ),
      );
      const bytes = photo.bytes.slice().buffer;
      return await this.connection.write(
        [PAGES, PHOTOS, PAPER_TASKS],
        async (tx): Promise<Saved> => {
          const { pageId } = page;
          await tx.put(PAGES, pageId, { pageId, takenAt: page.takenAt, frames: page.frames });
          if ((await tx.get(PHOTOS, pageId)) === undefined) {
            const { width, height } = photo;
            await tx.put(PHOTOS, pageId, { bytes, type: "image/jpeg", width, height });
          }
          const range = { lower: pageId, upper: pageId };
          const before = await tx.entries(PAPER_TASKS, { index: "page", range });
          const anew = new Set(begun.map((task) => task.taskId));
          for (const { key, value } of before) {
            if (anew.has((value as Partial<KeptPaperTask>).taskId ?? ""))
              await tx.delete(PAPER_TASKS, key);
          }
          const n = before.reduce((most, { value }) => {
            const at = (value as Partial<KeptPaperTask>).n;
            return typeof at === "number" ? Math.max(most, at + 1) : most;
          }, 0);
          for (const [i, task] of begun.entries()) {
            await tx.put(PAPER_TASKS, task.attemptId, {
              ...task,
              pageId,
              n: n + i,
              crop: crops[i],
              ...(above[i] === undefined ? {} : { instruction: above[i] }),
            });
          }
          // The oldest first: each past the MAX_PAGES - 1 newest beside this one goes.
          const others = (await tx.keys(PAGES, { index: "takenAt" })).filter(
            (key) => key !== pageId,
          );
          for (const key of others.slice(0, Math.max(0, others.length - (MAX_PAGES - 1))))
            await erasePage(tx, key as string);
          return "saved";
        },
      );
    } catch {
      return "unsaved";
    }
  }

  /** The work on a task from paper as it is now, in place of what is kept; none for a task not kept. */
  keepPaperWork(attemptId: string, work: PaperWork): Promise<Saved> {
    return this.save([PAPER_TASKS], async (tx) => {
      const kept = (await tx.get(PAPER_TASKS, attemptId)) as object | undefined;
      if (kept === undefined) return "unsaved";
      const { history, tracing, sent, over, solved } = work;
      await tx.put(PAPER_TASKS, attemptId, {
        ...kept,
        history,
        ...(tracing === undefined ? {} : { tracing }),
        sent,
        over,
        ...(solved === true ? { solved } : {}),
      });
      return "saved";
    });
  }

  /**
   * A task from paper whose attempt closed, under the new attempt api began of it: its record, its
   * work and its place on the page, open again; none for a task not kept.
   */
  renewPaperTask(was: string, attemptId: string): Promise<Saved> {
    return this.save([PAPER_TASKS], async (tx) => {
      const kept = (await tx.get(PAPER_TASKS, was)) as object | undefined;
      if (kept === undefined) return "unsaved";
      await tx.delete(PAPER_TASKS, was);
      await tx.put(PAPER_TASKS, attemptId, { ...kept, attemptId, over: false });
      return "saved";
    });
  }

  /** The pages of the history, the newest first, with how many tasks each began: no photo is read. */
  async pages(): Promise<PageSummary[]> {
    return this.connection.read([PAGES, PAPER_TASKS], async (tx) => {
      const found: PageSummary[] = [];
      for (const { value } of await tx.entries(PAGES, { index: "takenAt" })) {
        const page = pageOf(value);
        if (page === undefined) continue;
        const range = { lower: page.pageId, upper: page.pageId };
        const tasks = await tx.count(PAPER_TASKS, { index: "page", range });
        found.push({ pageId: page.pageId, takenAt: page.takenAt, tasks });
      }
      return found.reverse();
    });
  }

  /**
   * A page of the history with its photo and its tasks, in the order Start began them; none when it
   * is not kept, or its photo is in a form this build does not read. A task that cannot be read is
   * left out.
   */
  async page(pageId: string): Promise<
    | {
        readonly page: KeptPage;
        readonly photo: KeptPhoto;
        readonly tasks: readonly KeptPaperTask[];
      }
    | undefined
  > {
    return this.connection.read([PAGES, PHOTOS, PAPER_TASKS], async (tx) => {
      const page = pageOf(await tx.get(PAGES, pageId));
      const photo = photoOf(await tx.get(PHOTOS, pageId));
      if (page === undefined || photo === undefined) return undefined;
      const range = { lower: pageId, upper: pageId };
      const tasks = (await tx.entries(PAPER_TASKS, { index: "page", range }))
        .flatMap(({ value }) => {
          const task = paperTaskOf(value);
          return task === undefined ? [] : [task];
        })
        .sort((a, b) => a.n - b.n);
      return { page, photo, tasks };
    });
  }

  /**
   * The photo of a page alone, for its thumbnail in the list of pages, which reads none; none when
   * it is not kept or is in a form this build does not read.
   */
  async photo(pageId: string): Promise<KeptPhoto | undefined> {
    return this.connection.read([PHOTOS], async (tx) => photoOf(await tx.get(PHOTOS, pageId)));
  }
}

/** Names a new profile's database in the registry, then opens it. */
export async function addProfile(device: Device, profileId: string): Promise<Profile | undefined> {
  await addDatabase(device, profileDatabase(profileId), { kind: "profile", profileId });
  return openProfile(device, profileId);
}

/**
 * The database of a profile, only if the registry names it and it is not to be erased: one another
 * tab erased is not made again.
 */
export async function openProfile(device: Device, profileId: string): Promise<Profile | undefined> {
  const name = profileDatabase(profileId);
  if ((await registered(device, name)) !== "live") return undefined;
  const connection = await device.connect(name, PROFILE_SCHEMA, true);
  return connection === undefined ? undefined : new Profile(connection, device.now);
}

/** Whether the registry names a database, and whether it is to be erased. */
async function registered(device: Device, name: string): Promise<"live" | "erasing" | undefined> {
  const entry = (await readRegistry(device))?.databases.get(name);
  if (entry === undefined) return undefined;
  return entry.erase ? "erasing" : "live";
}

/**
 * What a profile keeps on this device, for the page This device: `undefined` when the registry
 * names no database of it, and `"erasing"` while its erasure waits for the browser.
 */
export async function profileUsage(
  device: Device,
  profileId: string,
  server?: ReadonlyMap<string, string>,
): Promise<Usage | "erasing" | undefined> {
  const name = profileDatabase(profileId);
  const found = await registered(device, name);
  if (found !== "live") return found;
  return (await openProfileDatabase(device, name))?.usage(server);
}

/** A profile's database by its name in the registry, for the start and for erasure. */
export async function openProfileDatabase(
  device: Device,
  name: string,
): Promise<Profile | undefined> {
  const connection = await device.connect(name, PROFILE_SCHEMA, false);
  return connection === undefined ? undefined : new Profile(connection, device.now);
}

/** What puts the work of an attempt on the server as it closes, and then takes it off the device. */
export interface Closing {
  /** Whether the server is to keep the works of the profile now. */
  readonly on: () => boolean;
  readonly close: (profile: Profile, attemptId: string) => Promise<unknown>;
}

/**
 * An attempt is over, by whatever way it closed: its work on this device goes, in the
 * database the screen holds or else in the profile's, opened for it. While the server is to keep the
 * profile's works, it goes to the server as it was at the end, and leaves the device once the server
 * has it: no screen shows it meanwhile, and none waits for the network. One the server does not
 * take — another device's work of the attempt is there, or no connection — stays, as a database that
 * does not open or a write that fails leaves it, to the 30 days' term.
 */
export async function attemptOver(
  device: Device,
  profileId: string,
  attemptId: string,
  { held, works }: { readonly held?: Profile; readonly works?: Closing } = {},
): Promise<void> {
  const profile = held ?? (await openProfile(device, profileId).catch(() => undefined));
  if (profile === undefined) return;
  if (works?.on() !== true) return profile.attemptEnded(attemptId).catch(() => {});
  const waits = await profile.endAttempt(attemptId).catch(() => false);
  if (waits) void works.close(profile, attemptId);
}
