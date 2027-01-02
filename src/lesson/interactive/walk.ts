// The way through an interactive lesson: its stops — each step of a segment `interactive` and
// each task segment, the stage of practice —, its stages in the order they first come, and how a
// step that waits on a state of the widget or on a pick of a fork is judged, on the device and at
// once, by the lesson's data alone: the widget's state compared as JSON with each one the step
// takes as right, a fork's option by its `right`. A step's marks the element of canvas judges
// (`checkMarks`); and the box of techniques at the lesson's end. Nothing here leaves the device. No
// DOM.
import type { ModuleLesson } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import type { WidgetResume, WidgetView } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { passedOf } from "../passed.ts";
import type { Over } from "../run.ts";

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

/**
 * The step of a stop as its paper shows it: one with no statement of its own, as the Box's why, keeps the
 * last its stage had — what the choice answers, which a white field in its place would leave unsaid.
 */
export function shownStep(
  lesson: open.Lesson,
  stops: readonly Stop[],
  at: number,
): open.WalkthroughStep | undefined {
  const step = stepOf(lesson, stops[at]);
  if (step === undefined || statementOf(step) !== "") return step;
  for (let i = at - 1; stops[i] !== undefined && stops[i]?.stage === step.stage; i -= 1) {
    const before = stepOf(lesson, stops[i]);
    if (before?.statement !== undefined && statementOf(before) !== "") {
      return { ...step, statement: before.statement };
    }
  }
  return step;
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

/**
 * What a step came to: right, with the words of its praise; not yet, with its words; or empty,
 * nothing of the learner's yet, which counts no mistake, with the lesson's words where it has them.
 */
export type StepVerdict =
  | { readonly verdict: "right" }
  | { readonly verdict: "not_yet"; readonly text: string; readonly trap: boolean }
  | { readonly verdict: "empty"; readonly text?: string };

/**
 * The widget's state at a step, as the player saw it change: `now`, the state it reported last;
 * `opened`, the state the step's view laid, where the player knows it; and `net`, the moves made
 * since then that no undo took back. The protocol reports no state before the first change of a
 * widget, so a step that starts on it learns the state its view laid only from a view laid again, a
 * reset, or the undo of its last move.
 */
export interface Seen {
  readonly now?: unknown;
  readonly opened?: { readonly state: unknown };
  readonly net: number;
}

/**
 * A step's sight of the widget once it reports `state` by `event`: a view laid or a reset lays the
 * step's view again; an undo takes a move back, and with none left the state is the view's; any
 * other change is a move. `before`, the state the widget reported last, is the one the step
 * started on where it has seen no change yet.
 */
export function seenAfter(
  was: Seen | undefined,
  event: { readonly [member: string]: unknown },
  state: unknown,
  before?: { readonly state: unknown },
): Seen {
  if (event.by === "walkthrough" || event.rewind === "reset") {
    return { now: state, opened: { state }, net: 0 };
  }
  const from: Seen = was ?? (before === undefined ? { net: 0 } : { opened: before, net: 0 });
  if (event.rewind === "undo") {
    const net = Math.max(0, from.net - 1);
    return net === 0 ? { now: state, opened: { state }, net } : { ...from, now: state, net };
  }
  return { ...from, now: state, net: from.net + 1 };
}

/**
 * What the widget goes on from where a step is come to again: its state as the learner left it, with
 * its version and the view it stands on; none while no move stands, as the step's view lays the same.
 */
export function resumeOf(sight: Seen, version: number, view: WidgetView): WidgetResume | undefined {
  return sight.net > 0 ? { state: sight.now, version, view } : undefined;
}

/**
 * A step that waits on a state, judged on the state the widget reported: right when it is one of
 * the step's as JSON, its own or one that is right too; else empty while it is the state the step's view laid — nothing reported, no move
 * yet, or each taken back —, with the words of a wrong state equal to it, as a way not yet started
 * says where to begin; otherwise the words of the first wrong state equal to it, or `otherwise`,
 * and whether that entry is the step's trap: an untouched step counts no mistake, so it has none.
 */
export function stateVerdict(check: open.ExpectedState, sight: Seen): StepVerdict {
  if (!("now" in sight)) {
    const laid = sight.opened?.state;
    const wrong = check.wrong?.find((entry) => sameJson(entry.state, laid));
    return wrong === undefined ? { verdict: "empty" } : { verdict: "empty", text: wrong.text };
  }
  const state = sight.now;
  const right = [check.state, ...(check.also_right ?? [])];
  if (right.some((each) => sameJson(state, each))) return { verdict: "right" };
  const wrong = check.wrong?.find((entry) => sameJson(entry.state, state));
  const untouched =
    sight.opened === undefined ? sight.net === 0 : sameJson(state, sight.opened.state);
  if (untouched) {
    return wrong === undefined ? { verdict: "empty" } : { verdict: "empty", text: wrong.text };
  }
  return { verdict: "not_yet", text: wrong?.text ?? check.otherwise, trap: wrong?.trap === true };
}

/**
 * Whether a step that waits on a state is judged at each move of the learner's, with no Check: on
 * Recognize, whose answer is one tap on a card. Any other waits for Check, as the learner may move
 * the widget as often as the step needs.
 */
export function judgedAtMove(
  step: open.WalkthroughStep | undefined,
  stage: StageKey | undefined,
): boolean {
  return step?.state !== undefined && stage === "recognize";
}

/**
 * Whether a phone's plaque, too small for both, says what the tutor answers, a hint's `question`, a
 * verdict or a fork's words, `answered`, in the place of the step's own words. A step not right yet
 * keeps them where its paper has no instruction, which says what to do too, and where a move takes
 * the verdict off: come back then, they would grow the plaque and draw the card back under the finger.
 */
export function wordsGiveWay(
  step: open.WalkthroughStep | undefined,
  stage: StageKey | undefined,
  say: { readonly question: boolean; readonly answered: boolean; readonly right: boolean },
): boolean {
  if (!say.question && !say.answered) return false;
  if (say.right) return true;
  if (step?.instruction === undefined) return false;
  return say.question || step.state === undefined || judgedAtMove(step, stage);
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

/** The most characters an option may have and still stand in a row with the fork's others. */
const SHORT_OPTION = 12;

/** The most characters an option may have and still share a line with one other. */
const HALF_OPTION = 20;

/**
 * Whether a fork's options stand side by side in one row, as short words do — "4 · 5 · 6", "Ema
 * first" —, rather than by lines, which on a phone grow the panel over the widget it asks about. One
 * longer option takes them all out of the row, as words that long would break in it.
 */
export function optionsInRow(fork: open.Fork): boolean {
  return fork.options.every((option) => [...option.text].length <= SHORT_OPTION);
}

/** A fork's options two by two, in their order: a row that does not fit breaks between two pairs. */
export function pairsOf({ options }: open.Fork): readonly (readonly open.ForkOption[])[] {
  return options.flatMap((_, i) => (i % 2 === 0 ? [options.slice(i, i + 2)] : []));
}

/**
 * Whether an option out of the row may still share its line with the one beside it, half the panel each
 * — "by 60 km more" —: a longer one is read on a line of its own, wherever it would fit.
 */
export function optionInHalf(option: { readonly text: string }): boolean {
  return [...option.text].length <= HALF_OPTION;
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
 * report the cards chosen, or one ID, as line reports the thing among the options chosen, null when none —
 * a number by its digits, as expr, sums and balance report a number card of the box chosen; else,
 * where it names none, `option`, the one ID of the option tapped, as cells reports a piece of a
 * task's options.
 */
export function chosenOf(state: unknown): readonly string[] {
  if (typeof state !== "object" || state === null) return [];
  const member = (key: string): unknown =>
    Object.hasOwn(state, key) ? (state as Readonly<Record<string, unknown>>)[key] : undefined;
  const chosen = member("chosen");
  const ids =
    typeof chosen === "string"
      ? [chosen]
      : typeof chosen === "number" && Number.isFinite(chosen)
        ? [String(chosen)]
        : Array.isArray(chosen)
          ? chosen.filter((id): id is string => typeof id === "string")
          : [];
  if (ids.length > 0) return ids;
  const option = member("option");
  return typeof option === "string" ? [option] : [];
}

/** The guess that chooses nothing: "Not sure yet". */
export const UNSURE = "unsure";

/**
 * Whether a scene offers "Not sure yet" as an option of its own, `{ id: "unsure" }`, as a scene of
 * cards may: a pick of it is the same guess as app's button, which is then left out so that nothing
 * is offered twice. An option of balances is a bare ID, a thing's, which this is not.
 */
export function offersUnsure(scene: unknown): boolean {
  const options =
    typeof scene === "object" && scene !== null && Object.hasOwn(scene, "options")
      ? (scene as { readonly options?: unknown }).options
      : undefined;
  return (
    Array.isArray(options) &&
    options.some(
      (each: unknown) =>
        typeof each === "object" && each !== null && (each as { id?: unknown }).id === UNSURE,
    )
  );
}

/**
 * The guess a riddle keeps after a move of the learner: the card chosen, or the number written into
 * the thing a riddle of balance asks, `goal.weight` of one thing, once, as the child may answer either way;
 * where both are there, the one the move made, so the last guess counts. On a line of gears whose
 * goal asks the way of one gear, `goal.gears.way`, the guess is the way marked on that gear, named
 * as the panel of ways names its part, `way-<way>`; a way marked on another gear is no guess. On
 * a square of cells to fill, whose sheet asks one cell, `sheet.asked`, the guess is the thing the
 * state fills that cell with, by its ID, `filled[asked]`; a fill of another cell is the child's
 * own work and no guess. A move of anything else keeps the guess before it while the state still
 * holds it. A move that chooses names its guess, where the state holds it, as cards chosen many at
 * a time are held in their order, not the tap's.
 * "Not sure yet" by app's button is in no state: it holds until a move chooses or writes a guess, a
 * card let go or another move too, as the widget may still show what was chosen before it.
 */
export function guessOf(
  state: unknown,
  move: unknown,
  scene: unknown,
  before: string | undefined,
): string | undefined {
  const member = (of: unknown, key: string): unknown =>
    typeof of === "object" && of !== null && Object.hasOwn(of, key)
      ? (of as Readonly<Record<string, unknown>>)[key]
      : undefined;
  const held = chosenOf(state);
  const [chosen] = held;
  const weight = member(member(scene, "goal"), "weight");
  const count = Array.isArray(weight) ? member(weight[0], "count") : undefined;
  const asked =
    Array.isArray(weight) && weight.length === 1 && (count === undefined || count === 1)
      ? member(weight[0], "thing")
      : undefined;
  const value = typeof asked === "string" ? member(member(state, "values"), asked) : undefined;
  const written = typeof value === "number" && Number.isFinite(value) ? String(value) : undefined;
  const unsure = before === UNSURE && !offersUnsure(scene) ? before : undefined;
  const gear = member(member(member(scene, "goal"), "gears"), "way");
  if (typeof gear === "number") {
    const way = member(member(state, "turns"), String(gear));
    const marked = typeof way === "string" ? `way-${way}` : undefined;
    return member(member(move, "turn"), "at") === gear ? (marked ?? unsure) : (unsure ?? marked);
  }
  const blank = member(member(scene, "sheet"), "asked");
  if (typeof blank === "string" && member(member(scene, "operations"), "fill") !== undefined) {
    const thing = member(member(state, "filled"), blank);
    const put = typeof thing === "string" ? thing : undefined;
    return member(member(move, "fill"), "at") === blank ? (put ?? unsure) : (unsure ?? put);
  }
  if (asked !== undefined && member(member(move, "swap"), "shape") === asked)
    return written ?? unsure ?? chosen;
  const choose = member(move, "choose");
  if (choose !== undefined) {
    const named = typeof choose === "string" || typeof choose === "number" ? String(choose) : "";
    return held.includes(named) ? named : (unsure ?? chosen ?? written);
  }
  if (unsure !== undefined) return unsure;
  return before !== undefined && (before === chosen || before === written)
    ? before
    : (chosen ?? written);
}

const LETTERS = "ABCDEFGHIJ";

/**
 * A word the interface says of a pick: an option of balances that is no thing, "They weigh the
 * same" and "It cannot be told", or a way of a line of gears.
 */
export type PickWord = "same" | "untold" | "clockwise" | "anticlockwise" | "still";

/** The ways of a line of gears, as its panel of ways names a part of each, `way-<way>`. */
const GEAR_WAYS = ["clockwise", "anticlockwise", "still"] as const;

/**
 * The letter a flat panel of cells writes beside an option with no label: its ID in capitals where
 * every option's ID is one letter or digit, as a task writes "a" to "e", else the letter of its
 * place, from A — as the widget draws it, so that the guess reads as the panel does.
 */
function letterOf(options: readonly unknown[], at: number): string {
  const ids = options.map((each) =>
    typeof each === "object" && each !== null ? (each as { id?: unknown }).id : undefined,
  );
  const id = ids[at];
  if (typeof id === "string" && ids.every((each) => typeof each === "string" && each.length === 1))
    return id.toUpperCase();
  return LETTERS[at] ?? String(at + 1);
}

/**
 * An ID that is what the child sees of its option, a letter or a number; any other is the author's
 * own word, in English whatever the lesson's language, which no line shows.
 */
const seenId = (id: string): string | undefined =>
  /^(?:[A-Za-z]|[+-]?\d+)$/.test(id) ? id : undefined;

/**
 * The words of what a guess chose, by its ID, none where the scene has no name for it: the label
 * the scene of the step's view gives the option of that ID, as a scene of cards gives each option
 * that is no card, as "Basket A", else, of an option on a sheet of cells, the letter its panel
 * writes beside it, as "B"; of a thing among the options of solids, what its cell writes — a side's
 * label, else the scene's caption of the side; a card's number; a picture's one-letter ID in
 * capitals —; of a card among the options of a number machine, as the card writes it — its number,
 * or its operation signed, as "+3" or "−3" —; of a thing among the options of a line, a number
 * card's number, dots too, as "12" of "n12", else the words of "It cannot be told", else a
 * picture's name; of a way of the panel under a line of gears, as a riddle of gears keeps its
 * guess, the interface's words of the way, as the widget labels it; of a thing among the options of
 * a code key, a word by its text, as "SUN", and a strip by the letter of its place, from A, as a
 * task writes its options "a" to "e" from the left: the panel writes no letter beside a strip, so
 * an ID's own letter could name another strip than the one the child sees; of an option of
 * balances, what its pill writes — the scene's words of "same" or "untold", as "It cannot be told",
 * else `told`'s, the interface's, as the widget falls back to its own; a thing's name —; of an item
 * among the options of logic, what its cell writes — the scene's words of an option, as "It cannot
 * be told", a child's name, a thing's name, the label of one who speaks or of a sign, as "Emi", the
 * words of a set of them —; of a clock to choose of a dial, its label, as "A", else the time its
 * face shows, as "12:00", as the panel writes nothing beside a clock with no label; of a day of a
 * wheel, its name, as "Sunday", which the scene gives beside the short one its pill writes; of an
 * option of rows of things, the label of its pill, which the scene gives under its rows, as "More
 * cups"; or, of a cell of a sheet of cells, the name the scene gives the thing it holds, as a
 * child's, and so of a thing of the sheet by its own ID, as a riddle of a square to fill keeps the
 * thing on its "?"; else the ID itself where it is a letter or a number, as a card's "C". A thing
 * drawn as its picture alone, as a bead, has no name.
 */
export function pickWords(
  interactive: open.Interactive | undefined,
  step: open.WalkthroughStep,
  id: string,
  told?: (word: PickWord) => string,
): string | undefined {
  const scene = interactive?.scenes[step.view.scene]?.scene;
  if (typeof scene !== "object" || scene === null) return seenId(id);
  const { options, sheet, box, words } = scene as {
    readonly options?: unknown;
    readonly sheet?: unknown;
    readonly box?: unknown;
    readonly words?: unknown;
  };
  const member = (of: unknown, key: string): unknown =>
    typeof of === "object" && of !== null && Object.hasOwn(of, key)
      ? (of as Readonly<Record<string, unknown>>)[key]
      : undefined;
  if (interactive?.kind === "solids" && Array.isArray(box)) {
    const thing = box.find(
      (each: unknown) =>
        typeof each === "object" && each !== null && (each as { id?: unknown }).id === id,
    ) as
      | { readonly side?: unknown; readonly label?: unknown; readonly number?: unknown }
      | undefined;
    if (thing !== undefined) {
      if (typeof thing.side === "string") {
        if (typeof thing.label === "string") return thing.label;
        const caption =
          typeof words === "object" && words !== null && Object.hasOwn(words, thing.side)
            ? (words as Readonly<Record<string, unknown>>)[thing.side]
            : undefined;
        return typeof caption === "string" ? caption : undefined;
      }
      if (typeof thing.number === "number") return String(thing.number);
      if (/^[a-z]$/.test(id)) return id.toUpperCase();
    }
  }
  if (interactive?.kind === "expr" && Array.isArray(box)) {
    // The state names an operation card by its text with a hyphen; the card writes a minus sign.
    if (/^[+-]\d+$/.test(id) && box.includes(id)) return id.replace("-", "\u2212");
    if (box.some((card: unknown) => typeof card === "number" && String(card) === id)) return id;
  }
  if (interactive?.kind === "line") {
    const way = GEAR_WAYS.find((each) => id === `way-${each}`);
    if (way !== undefined && member(member(scene, "line"), "gears") != null && told !== undefined)
      return told(way);
    const thing = member(member(member(scene, "line"), "things"), id);
    const card = member(thing, "card");
    if (typeof card === "number") return String(card);
    const said = member(thing, "words") ?? member(thing, "name");
    if (typeof said === "string") return said;
    if (thing !== undefined) return undefined;
  }
  if (interactive?.kind === "cipher" && Array.isArray(box)) {
    const at = box.findIndex((thing: unknown) => member(thing, "id") === id);
    const text = member(box[at], "text");
    if (typeof text === "string") return text;
    if (Array.isArray(member(box[at], "strip"))) return LETTERS[at] ?? String(at + 1);
  }
  if (interactive?.kind === "balance" && Array.isArray(options) && options.includes(id)) {
    const said = member(words, id) ?? member(member(member(scene, "things"), id), "name");
    if (typeof said === "string") return said;
    if ((id === "same" || id === "untold") && told !== undefined) return told(id);
    return seenId(id);
  }
  if (interactive?.kind === "logic" && Array.isArray(box) && box.includes(id)) {
    const said = member(words, id);
    if (typeof said === "string") return said;
    for (const group of [member(scene, "who"), member(scene, "what")]) {
      if (!Array.isArray(group)) continue;
      const name = member(
        group.find((each: unknown) => member(each, "id") === id),
        "name",
      );
      if (typeof name === "string") return name;
    }
    const truth = member(scene, "truth");
    for (const [group, key] of [
      [member(truth, "tellers"), "label"],
      [member(truth, "sets"), "words"],
    ] as const) {
      if (!Array.isArray(group)) continue;
      const name = member(
        group.find((each: unknown) => member(each, "id") === id),
        key,
      );
      if (typeof name === "string") return name;
    }
    return seenId(id);
  }
  if (interactive?.kind === "cycle") {
    const clocks = member(member(scene, "dial"), "clocks");
    const clock = Array.isArray(clocks)
      ? clocks.find((each: unknown) => member(each, "id") === id)
      : undefined;
    const days = member(member(scene, "wheel"), "days");
    const day = Array.isArray(days)
      ? days.find((each: unknown) => member(each, "id") === id)
      : undefined;
    const said = member(clock, "label") ?? member(clock, "time") ?? member(day, "label");
    if (typeof said === "string") return said;
  }
  if (interactive?.kind === "bars") {
    const pills = member(member(scene, "bars"), "options");
    const pill = Array.isArray(pills)
      ? pills.find((each: unknown) => member(each, "id") === id)
      : undefined;
    const label = member(pill, "label");
    if (typeof label === "string") return label;
  }
  if (Array.isArray(options)) {
    const at = options.findIndex(
      (each: unknown) =>
        typeof each === "object" && each !== null && (each as { id?: unknown }).id === id,
    );
    const label = (options[at] as { label?: unknown } | undefined)?.label;
    if (typeof label === "string") return label;
    if (at >= 0 && interactive?.kind === "cells") return letterOf(options, at);
  }
  const held = member(member(sheet, "holds"), id);
  const thing =
    typeof held === "string"
      ? held
      : interactive?.kind === "cells" && member(member(sheet, "things"), id) !== undefined
        ? id
        : undefined;
  if (thing === undefined) return seenId(id);
  const name = member(member(member(sheet, "things"), thing), "name");
  return typeof name === "string" ? name : undefined;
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
 * open, and the one after the last task that ended; the first where none is; and past the tasks that
 * are stopped, but the last stop, which "lesson done" follows. A step the device
 * kept opens at its stage's first step where it, or a later step of the stage, expects a mark on a
 * place that a step before it marked or laid: those marks live only on the page, so the stage could
 * not be passed without them. `marksOf` gives the marks a stop's step checks.
 */
export function openingStop(
  stops: readonly Stop[],
  kept: number | undefined,
  over: Over,
  open: number | undefined,
  marksOf: (stop: number) => open.WalkthroughStep["marks"],
): number {
  const last = stops.length - 1;
  const atTask = (segment: number | undefined) =>
    stops.findIndex((stop) => stop.kind === "task" && stop.segment === segment);
  const after = Math.max(-1, ...over.ended.map(atTask)) + 1;
  const held = open === undefined ? -1 : atTask(open);
  const stageStart = (at: number): number => {
    const stop = stops[at];
    if (stop?.kind !== "step") return at;
    const inStage = (other: number) =>
      stops[other]?.kind === "step" && stops[other]?.stage === stop.stage;
    const lost = new Set<string>();
    let first = at;
    while (inStage(first - 1)) {
      first -= 1;
      const marks = marksOf(first);
      for (const { place } of [...(marks?.places ?? []), ...(marks?.lays ?? [])]) lost.add(place);
    }
    for (let next = at; inStage(next); next += 1) {
      if (marksOf(next)?.places.some(({ place }) => lost.has(place))) return first;
    }
    return at;
  };
  const keptAt =
    kept === undefined ? 0 : stageStart(Math.min(Math.max(kept, 0), Math.max(last, 0)));
  const from = Math.max(keptAt, after, held, 0);
  return Math.max(Math.min(pastStopped(stops, from, over.stopped), last), 0);
}

/**
 * The stop to go to from `at` on: `at` itself, but for a task whose segment is one of `stopped`, which
 * is gone past; the count of the stops where none is left.
 */
export function pastStopped(
  stops: readonly Stop[],
  at: number,
  stopped: readonly number[],
): number {
  let to = at;
  for (let stop = stops[to]; stop?.kind === "task" && stopped.includes(stop.segment); ) {
    to += 1;
    stop = stops[to];
  }
  return Math.min(to, stops.length);
}

/**
 * Whether a step waits on the widget: on a state, or, as a guess with no score, on any tap —
 * every pointer over the panel is then the widget's.
 */
export function widgetWaits(step: open.WalkthroughStep): boolean {
  return step.state !== undefined || guesses(step);
}

/**
 * Whether a step is a guess with no score, as a riddle's: it expects no marks, state or fork, and
 * goes on once a guess is kept — a tap on the widget, or "Not sure yet".
 */
export function guesses(step: open.WalkthroughStep): boolean {
  return step.marks === undefined && step.state === undefined && step.fork === undefined;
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

/** Whether a step's view begins with moves made: its sheet has work on it before the learner's own. */
export function workLaid(step: open.WalkthroughStep): boolean {
  return step.view.moves.length > 0;
}

/** The words of a step's statement as one line, whatever pieces its places cut it in; "" for none. */
export function statementOf(step: open.WalkthroughStep | undefined): string {
  return (step?.statement ?? [])
    .map((piece) => piece.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Whether a step is a step of words: no tap, and marks on words of its statement alone. canvas dots
 * its places and tells a press off the words, which app answers with its line and the frame.
 */
export function wordStep(step: open.WalkthroughStep | undefined): boolean {
  return step !== undefined && marksOnWords(step) && step.marks?.tap === undefined;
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

/** A technique of a module's box of techniques: the catalog's entry, and the lesson it came from. */
export interface BoxEntry {
  readonly id: string;
  readonly technique: open.Technique;
  /** The title of the lesson it came from. */
  readonly from: string;
}

/**
 * A module's box of techniques: the technique of each lesson `ListLessons` names passed, in its
 * order, each once, at the first lesson that gave it. A technique the package's catalog does not
 * hold has no card, and is left out. A lesson passed that the module's current version no longer
 * lists, or that no longer suits the learner, is not in `listed`, and its technique is not in the box.
 */
export function boxOf(
  listed: readonly ModuleLesson[],
  catalog: open.Techniques | undefined,
): BoxEntry[] {
  const box: BoxEntry[] = [];
  for (const each of listed) {
    if (!passedOf(each) || each.technique === "") continue;
    const entry = catalog?.techniques[each.technique];
    if (entry === undefined || box.some((had) => had.id === each.technique)) continue;
    box.push({ id: each.technique, technique: entry, from: each.title });
  }
  return box;
}
