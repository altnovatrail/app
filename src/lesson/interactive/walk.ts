// The way through an interactive lesson: its stops — each step of a segment `interactive` and
// each task segment, the stage of practice —, its stages in the order they first come, and how a
// step that waits on a state of the widget or on a pick of a fork is judged, on the device and at
// once, by the lesson's data alone: the widget's state compared as JSON with the one the step
// expects, a fork's option by its `right`. A step's marks the element of canvas judges
// (`checkMarks`); and the box of techniques at the lesson's end. Nothing here leaves the device. No
// DOM.
import type { ModuleLesson } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { passedOf } from "../passed.ts";

/** A stage of the lesson: the steps' own, and the task segments as the stage of practice. */
export type StageKey = "riddle" | "key" | "fork" | "practice" | "recognize" | "box";

/** One place of the way: a step of an interactive segment, or a task segment. */
export type Stop =
  | {
      readonly kind: "step";
      /** The segment, by its place from 1. */
      readonly segment: number;
      /** The step, by its place in the segment's walkthrough from 0, as the protocol's `view` names it. */
      readonly step: number;
      readonly stage: StageKey;
    }
  | {
      readonly kind: "task";
      readonly segment: number;
      readonly stage: "practice";
      /** Which task of its stage it is, from 1, and how many the stage has. */
      readonly index: number;
      readonly count: number;
    };

/** A stage of the way: its key and the stops it holds, by their places in the way. */
export interface Stage {
  readonly key: StageKey;
  readonly first: number;
  readonly last: number;
}

/**
 * Whether the lesson goes by stages: it holds a segment `interactive`, and each of its segments is
 * one or a task. A lesson with an explanation or a worked example goes by its segments.
 */
export function walks(lesson: open.Lesson): boolean {
  return (
    lesson.segments.some((segment) => segment.interactive !== undefined) &&
    lesson.segments.every(
      (segment) => segment.interactive !== undefined || segment.task !== undefined,
    )
  );
}

/** The stops of a lesson that walks, in its order. */
export function stopsOf(lesson: open.Lesson): readonly Stop[] {
  const tasks = lesson.segments.filter((segment) => segment.task !== undefined).length;
  const stops: Stop[] = [];
  let task = 0;
  lesson.segments.forEach((segment, at) => {
    if (segment.interactive !== undefined) {
      segment.interactive.walkthrough.steps.forEach((step, i) => {
        stops.push({ kind: "step", segment: at + 1, step: i, stage: step.stage });
      });
    } else if (segment.task !== undefined) {
      task += 1;
      stops.push({ kind: "task", segment: at + 1, stage: "practice", index: task, count: tasks });
    }
  });
  return stops;
}

/** The stages of the stops, each from its first stop to its last, in the order they first come. */
export function stagesOf(stops: readonly Stop[]): readonly Stage[] {
  const stages: { key: StageKey; first: number; last: number }[] = [];
  stops.forEach((stop, at) => {
    const known = stages.find((stage) => stage.key === stop.stage);
    if (known === undefined) stages.push({ key: stop.stage, first: at, last: at });
    else known.last = at;
  });
  return stages;
}

/** The stage a stop stands in, by its place among the stages. */
export function stageAt(stages: readonly Stage[], stop: number): number {
  const found = stages.findIndex((stage) => stop >= stage.first && stop <= stage.last);
  return found === -1 ? 0 : found;
}

/** The step of a stop, if it is one. */
export function stepOf(
  lesson: open.Lesson,
  stop: Stop | undefined,
): open.WalkthroughStep | undefined {
  if (stop?.kind !== "step") return undefined;
  return lesson.segments[stop.segment - 1]?.interactive?.walkthrough.steps[stop.step];
}

/** Whether two JSON values are equal as JSON: an object's members in any order. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((value, i) => sameJson(value, b[i]));
  }
  const left = Object.entries(a);
  const right = b as Record<string, unknown>;
  return (
    left.length === Object.keys(right).length &&
    left.every(([key, value]) => Object.hasOwn(right, key) && sameJson(value, right[key]))
  );
}

/** What a step came to: right, with the words of its praise; or not yet, with its words. */
export type StepVerdict =
  | { readonly verdict: "right" }
  | { readonly verdict: "not_yet"; readonly text: string; readonly trap: boolean };

/**
 * A step that waits on a state, judged on the state the widget reported: right when it is the
 * step's as JSON; otherwise the words of the first wrong state equal to it, or `otherwise`.
 */
export function stateVerdict(check: open.ExpectedState, state: unknown): StepVerdict {
  if (sameJson(state, check.state)) return { verdict: "right" };
  const wrong = check.wrong?.find((entry) => sameJson(entry.state, state));
  return { verdict: "not_yet", text: wrong?.text ?? check.otherwise, trap: false };
}

/**
 * A pick of a fork's option, with the options picked before it: whether the option is right and
 * whether the step is now right — on a right option where one is picked, once every right option
 * is picked where all are.
 */
export function forkPick(
  fork: open.Fork,
  before: readonly number[],
  option: number,
): { readonly right: boolean; readonly done: boolean; readonly picked: readonly number[] } {
  const right = fork.options[option]?.right === true;
  const picked = before.includes(option) ? before : [...before, option];
  if (fork.pick !== "all") return { right, done: right, picked };
  const all = fork.options.flatMap((each, i) => (each.right === true ? [i] : []));
  return { right, done: all.every((i) => picked.includes(i)), picked };
}

/**
 * A segment `interactive` as the widget lays it, by the protocol: its scenes by their names, and
 * the view of each step, in order, with the moves of its fork's options that are moves. No text of
 * the lesson goes to the widget.
 */
export function segmentOf(interactive: open.Interactive): {
  readonly scenes: { readonly [name: string]: unknown };
  readonly steps: readonly unknown[];
} {
  const scenes = Object.fromEntries(
    Object.entries(interactive.scenes).map(([name, each]) => [name, each.scene]),
  );
  const steps = interactive.walkthrough.steps.map((step) => {
    const fork = (step.fork?.options ?? []).flatMap((option, i) =>
      option.move === undefined ? [] : [{ option: i, move: option.move }],
    );
    return { ...step.view, ...(fork.length === 0 ? {} : { fork }) };
  });
  return { scenes, steps };
}

/**
 * The seed of a lesson's widget, which the host draws outside an attempt: a whole number from 0
 * to 2^64 − 1 from the device's source of randomness, in decimal digits.
 */
export function lessonSeed(
  random: (words: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer> = (words) =>
    crypto.getRandomValues(words),
): string {
  const [high = 0, low = 0] = random(new Uint32Array(2));
  return ((BigInt(high) << 32n) | BigInt(low)).toString();
}

/**
 * A seed that a text always gives, by FNV-1a of its UTF-16 units, in decimal digits: the widget of
 * an attempt api drew no seed for lays the same scene at each reading of the attempt.
 */
export function seedOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString();
}

/**
 * The IDs the widget's state says are chosen, if it says so: `chosen`, a list of IDs, as cards
 * report the cards chosen, or one ID, as line reports the thing of Pip's box chosen, null when none.
 */
export function chosenOf(state: unknown): readonly string[] {
  if (typeof state !== "object" || state === null || !("chosen" in state)) return [];
  const chosen = (state as { chosen: unknown }).chosen;
  if (typeof chosen === "string") return [chosen];
  return Array.isArray(chosen) ? chosen.filter((id): id is string => typeof id === "string") : [];
}

/** The colours of each stage's chip on the paper, its background and its text, as the mockup's. */
export const CHIPS: Readonly<Record<StageKey, readonly [string, string]>> = {
  riddle: ["#FFF0E0", "#A14700"],
  key: ["#E5F0FF", "#0058B8"],
  fork: ["#E5F0FF", "#0058B8"],
  practice: ["#E3F5E8", "#1F7A35"],
  recognize: ["#E3F5E8", "#1F7A35"],
  box: ["#F1EBFD", "#5B2FB0"],
};

/** About how many minutes each stage takes, as the stages' pop-over says. */
export const MINUTES: Readonly<Record<StageKey, number>> = {
  riddle: 2,
  key: 4,
  fork: 2,
  practice: 5,
  recognize: 1,
  box: 1,
};

/**
 * The stop a lesson opens at: the latest of the one the device kept, the task whose attempt is
 * open, and the one after the last task that ended; the first where none is. A step the device
 * kept that checks marks, after an earlier step of its stage that did, opens at its stage's first
 * step: the marks of the stage's earlier steps live only on the page, and the step expects them
 * again, so it could not be passed without them. `marked` says whether a stop's step checks marks.
 */
export function openingStop(
  stops: readonly Stop[],
  kept: number | undefined,
  ended: readonly number[],
  open: number | undefined,
  marked: (stop: number) => boolean,
): number {
  const last = stops.length - 1;
  const atTask = (segment: number | undefined) =>
    stops.findIndex((stop) => stop.kind === "task" && stop.segment === segment);
  const after = Math.max(-1, ...ended.map(atTask)) + 1;
  const held = open === undefined ? -1 : atTask(open);
  const stageStart = (at: number): number => {
    const stop = stops[at];
    if (stop?.kind !== "step" || !marked(at)) return at;
    let first = at;
    let before = false;
    while (
      first > 0 &&
      stops[first - 1]?.kind === "step" &&
      stops[first - 1]?.stage === stop.stage
    ) {
      first -= 1;
      before ||= marked(first);
    }
    return before ? first : at;
  };
  const keptAt =
    kept === undefined ? 0 : stageStart(Math.min(Math.max(kept, 0), Math.max(last, 0)));
  const from = Math.max(keptAt, after, held, 0);
  return Math.min(from, Math.max(last, 0));
}

/**
 * Whether a step waits on the widget: on a state, or, as a guess with no score, on any tap —
 * every pointer over the panel is then the widget's.
 */
export function widgetWaits(step: open.WalkthroughStep): boolean {
  return step.state !== undefined || (step.marks === undefined && step.fork === undefined);
}

/**
 * Whether a step's marks name the words of its statement alone, so that canvas reads them without
 * the widget: a step with none, or one on a part of the widget, does not.
 */
export function marksOnWords(step: open.WalkthroughStep): boolean {
  if (step.marks === undefined) return false;
  const words = new Set(
    (step.statement ?? []).flatMap((piece) => (piece.word === undefined ? [] : [piece.word])),
  );
  const { places } = step.marks;
  return places.length > 0 && places.every(({ place }) => words.has(place));
}

/**
 * Whether a step is a single choice, `pick: one` of its marks: canvas moves its one ring at each
 * tap, and the step is judged at the tap, with no Check.
 */
export function picksAtTap(step: open.WalkthroughStep | undefined): boolean {
  return step?.marks?.pick === "one";
}

/**
 * The words a step expects marked, which stay under the marker as the step moves on: those its
 * marks give the mark of a word. A word marked that the step does not expect goes with its stroke.
 */
export function wordsKept(step: open.WalkthroughStep): string[] {
  return (step.marks?.places ?? []).flatMap((mark) => (mark.mark === "mark" ? [mark.place] : []));
}

/** A technique of the box of techniques: the catalog's entry, the lesson it came from, and whether this lesson gave it. */
export interface BoxEntry {
  readonly id: string;
  readonly technique: open.Technique;
  /** The title of the lesson it came from. */
  readonly from: string;
  readonly fresh: boolean;
}

/**
 * The box of techniques at the end of `lesson`: its own technique first, marked as given now, then
 * the technique of each other lesson `ListLessons` names passed, in its order, each once. A
 * technique a lesson passed before gave is no new one: it stands at that lesson's place. A
 * technique the package's catalog does not hold has no card, and is left out. A lesson passed that
 * the module's current version no longer lists, or that no longer suits the learner, is not in
 * `listed`, and its technique is not in the box.
 */
export function boxOf(
  lesson: open.Lesson,
  id: string | undefined,
  listed: readonly ModuleLesson[],
  catalog: open.Techniques | undefined,
): BoxEntry[] {
  const box: BoxEntry[] = [];
  const add = (technique: string, from: string, fresh: boolean) => {
    const entry = catalog?.techniques[technique];
    if (entry === undefined || box.some((each) => each.id === technique)) return;
    box.push({ id: technique, technique: entry, from, fresh });
  };
  const passed = listed.filter(
    (each) => passedOf(each) && each.lesson !== id && each.technique !== "",
  );
  const own = lesson.technique;
  if (own !== undefined && !passed.some((each) => each.technique === own)) {
    add(own, lesson.title, true);
  }
  for (const each of passed) add(each.technique, each.title, false);
  return box;
}
