// The sweep over the steps of lessons, `just sweep`: what a step's card hides on a phone and on
// iPads, and how often it moves at Next. This is its logic, with no browser: a module's lessons read
// from its folder or its package, what a learner does at each step, what is hidden by the boxes the
// page measured, how many times the card changed between two steps, and the list of what is known to be
// left, so that a run fails on what is new alone. walk/sweep/ builds the page, serves it and plays the
// lessons in Chromium.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { parse } from "yaml";
import type { Act, Moment, Shown, Stand, Tagged } from "../walk/sweep/stand.ts";

/** What a window's size ends in where the learner has written on the sheet of each stage at its opening. */
const WRITTEN = "/written";

/**
 * The languages a lesson is swept in, and the windows, CSS px: a phone's and two iPads', of 10.9 and
 * 11 inches, a phone's and an iPad's once more with a sheet the learner has written on, which app
 * lays no more but holds where the strokes are.
 */
export const LANGUAGES = ["en", "ru"] as const;
export const SIZES = [
  "390x844",
  "1180x820",
  "1194x834",
  `390x844${WRITTEN}`,
  `1180x820${WRITTEN}`,
] as const;

export type Language = (typeof LANGUAGES)[number];

/** One step of one lesson in one language and window, as it was played. */
export interface Played {
  readonly lesson: string;
  readonly language: string;
  readonly size: string;
  /** The step, by its stage and its place there, as `key-2`. */
  readonly step: string;
  /** It has a statement, whose first line may be hidden. */
  readonly worded: boolean;
  readonly stands: {
    readonly at: Moment;
    readonly stand: Stand;
    /** At Hint, the tags by the parts it shows; none where no widget lays one. */
    readonly tagged?: Tagged;
  }[];
  /** What the screen showed from Next on till the next step was still; none before a task or the end. */
  next?: readonly Shown[];
  /** Why the step could not be played. */
  error?: string;
}

/** A finding as the list of what is known keeps it: a line of its own. */
export interface Finding {
  readonly key: string;
  readonly amount: number;
}

// --- The lessons ---

/** A translation laid over the text it translates, member by member and item by item. */
export function translated(base: unknown, over: unknown): unknown {
  if (over === undefined || over === null) return base;
  if (Array.isArray(base) && Array.isArray(over)) {
    return base.map((each, i) => translated(each, over[i]));
  }
  if (isObject(base) && isObject(over)) {
    const keys = new Set([...Object.keys(base), ...Object.keys(over)]);
    return Object.fromEntries([...keys].map((key) => [key, translated(base[key], over[key])]));
  }
  return over;
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A module as the sweep reads it. */
export interface Module {
  /** Its name, the last part of its ID, by which the list of what is known names its lessons. */
  readonly name: string;
  readonly topics: readonly string[];
  readonly lesson: (topic: string, language: string) => open.Lesson;
  readonly classes: (language: string) => open.Classes | undefined;
  /** The folder of its widgets' bundles, with the two files beside each. */
  readonly widgets: string;
}

/** The parts of a package's server.json the sweep reads. */
interface ServerPart {
  readonly manifest: { readonly id: string };
  readonly lessons?: Readonly<Record<string, unknown>>;
  readonly classes?: unknown;
  readonly translations?: Readonly<
    Record<
      string,
      { readonly lessons?: Readonly<Record<string, unknown>>; readonly classes?: unknown }
    >
  >;
}

const yamlOf = (path: string): unknown =>
  existsSync(path) ? parse(readFileSync(path, "utf8")) : undefined;

/** The order of code units, the same on every machine: a locale's would differ. */
function byUnits(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** A module from its package, as `module-kit build` writes it, or from its own folder. */
export function moduleAt(folder: string): Module {
  const lessonOf = (topic: string, base: unknown, over: unknown): open.Lesson => {
    if (!isObject(base)) throw new Error(`${folder} has no lesson ${topic}`);
    return translated(base, over) as open.Lesson;
  };
  const classesOf = (base: unknown, over: unknown) =>
    base === undefined ? undefined : (translated(base, over) as open.Classes);
  const server = join(folder, "server.json");
  if (existsSync(server)) {
    const part = JSON.parse(readFileSync(server, "utf8")) as ServerPart;
    const into = (language: string) => part.translations?.[language];
    return {
      name: basename(part.manifest.id),
      topics: Object.keys(part.lessons ?? {}).sort(byUnits),
      lesson: (topic, language) =>
        lessonOf(topic, part.lessons?.[topic], into(language)?.lessons?.[topic]),
      classes: (language) => classesOf(part.classes, into(language)?.classes),
      widgets: join(folder, "device", "widgets"),
    };
  }
  const manifest = yamlOf(join(folder, "manifest.yaml"));
  if (!isObject(manifest) || typeof manifest.id !== "string") {
    throw new Error(`${folder} is no module and no package of one`);
  }
  const into = (language: string) => join(folder, "translations", language);
  const lessons = join(folder, "lessons");
  return {
    name: basename(manifest.id),
    topics: existsSync(lessons)
      ? readdirSync(lessons)
          .filter((file) => file.endsWith(".yaml"))
          .map((file) => basename(file, ".yaml"))
          .sort(byUnits)
      : [],
    lesson: (topic, language) =>
      lessonOf(
        topic,
        yamlOf(join(lessons, `${topic}.yaml`)),
        yamlOf(join(into(language), "lessons", `${topic}.yaml`)),
      ),
    classes: (language) =>
      classesOf(yamlOf(join(folder, "classes.yaml")), yamlOf(join(into(language), "classes.yaml"))),
    widgets: join(folder, "widgets"),
  };
}

/** The modules of a folder: itself, or, where it is a worktree of modules, each one with lessons. */
export function modulesAt(folder: string): readonly Module[] {
  const inside = join(folder, "modules");
  if (!existsSync(inside)) return [moduleAt(folder)];
  return readdirSync(inside)
    .sort(byUnits)
    .filter((name) => existsSync(join(inside, name, "lessons")))
    .map((name) => moduleAt(join(inside, name)));
}

// --- What a learner does ---

/** A stop of a lesson: a step, by its name, or a task, by its segment from 1, which the sweep goes past. */
export interface Stop {
  readonly name: string;
  readonly step?: open.WalkthroughStep;
  /** The step's place in its segment, from 0, by which the page says that it stands where it should. */
  readonly place?: number;
  readonly task?: number;
}

/** The stops of a lesson in the order app plays them. */
export function stopsOf(lesson: open.Lesson): readonly Stop[] {
  const counts: Record<string, number> = {};
  return lesson.segments.flatMap((segment, i): Stop[] => {
    if (segment.interactive === undefined) {
      return segment.task === undefined ? [] : [{ name: "task", task: i + 1 }];
    }
    return segment.interactive.walkthrough.steps.map((step, place) => {
      const n = (counts[step.stage] ?? 0) + 1;
      counts[step.stage] = n;
      return { name: `${step.stage}-${n}`, step, place };
    });
  });
}

/** The kinds of widget a lesson stands on. */
export function kindsOf(lesson: open.Lesson): readonly string[] {
  return [
    ...new Set(
      lesson.segments.flatMap(({ interactive }) => (interactive ? [interactive.kind] : [])),
    ),
  ];
}

const HINT: Act = { do: "hint", to: "hint" };

/** A state no step expects and no words name: the step answers it by its `otherwise`. */
const UNLIKE = { sweep: "unlike" } as const;

/** The entry of the longest text, which grows the plaque the most; the first of equals. */
function longest<T extends { readonly text: string }>(first: T, ...rest: readonly T[]): T {
  let found = first;
  for (const each of rest) if (each.text.length > found.text.length) found = each;
  return found;
}

/**
 * What a learner does at a step, one after another: every wrong option, or the wrong answer of the
 * longest words, then Hint, then what is right. The marks and the states are told and not tapped, so
 * that a step is played the same each time: what stands on the widget is not the answer's, and its
 * panel is as tall as the step's own view lays it.
 */
export function actsOf(step: open.WalkthroughStep): readonly Act[] {
  if (step.fork !== undefined) {
    const { options, pick } = step.fork;
    const press = (right: boolean) =>
      options.flatMap((each, option): Act[] =>
        (each.right === true) === right
          ? [{ do: "choose", option, to: right ? "right" : "wrong" }]
          : [],
      );
    return [...press(false), HINT, ...press(true).slice(0, pick === "all" ? undefined : 1)];
  }
  if (step.state !== undefined) {
    const check = step.stage !== "recognize";
    const { state, otherwise, wrong = [] } = step.state;
    const worst = longest({ state: UNLIKE as unknown, text: otherwise }, ...wrong);
    return [
      { do: "tell", state: worst.state, check, to: "wrong" },
      HINT,
      { do: "tell", state, check, to: "right" },
    ];
  }
  if (step.marks !== undefined) {
    const check = step.marks.pick !== "one";
    const { otherwise, wrong = [] } = step.marks;
    const words: { readonly text: string; readonly trap?: boolean } = { text: otherwise };
    const { text, trap } = longest(words, ...wrong);
    return [
      {
        do: "judge",
        judgement: { verdict: "not_yet", text, trap: trap === true },
        check,
        to: "wrong",
      },
      HINT,
      { do: "judge", judgement: { verdict: "right" }, check, to: "right" },
    ];
  }
  return [HINT, { do: "unsure", to: "right" }];
}

// --- What is hidden, and what moves ---

/** Less than this of the statement's first line, or of the picture, is a gap and not a loss, px. */
const LINE_LEAST = 4;
const PICTURE_LEAST = 6;
/** A choice with less than this over the fold says nothing of itself, px. */
const CHOICE_LEAST = 4;

/** Whether two spans have more than an edge in common. */
const meet = (a: readonly [number, number], b: readonly [number, number]) =>
  a[0] < b[1] && b[0] < a[1];

/** How much of a card is out of sight, px: from the statement's first line up, and of its picture. */
export interface Hidden {
  readonly statement: number;
  readonly picture: number;
}

/**
 * What a card hides in a window `height` tall. Its top goes under the pills it stands under, else past
 * the window's edge; its foot under a plaque in the middle, else past the window's.
 */
export function hiddenOf(stand: Stand, worded: boolean, height: number): Hidden {
  const { paper, panel, pills, plaque, over, line } = stand;
  const under = (left: number, right: number) =>
    Math.max(
      0,
      ...pills.filter((pill) => meet([left, right], [pill[0], pill[2]])).map((pill) => pill[3]),
    );
  const above = worded && paper !== null ? under(line[0], paper[2]) - line[1] : 0;
  let picture = 0;
  if (panel !== null) {
    const [left, top, right, bottom] = panel;
    const foot =
      over && plaque !== null && meet([left, right], [plaque[0], plaque[2]]) ? plaque[1] : height;
    const cut = Math.max(0, under(left, right) - top) + Math.max(0, bottom - foot);
    picture = Math.min(cut, bottom - top);
  }
  return {
    statement: above > LINE_LEAST ? Math.round(above) : 0,
    picture: picture > PICTURE_LEAST ? Math.round(picture) : 0,
  };
}

/** How many choices over the plaque's row are wholly out of sight, under its fold. */
export const unseenOf = (stand: Stand): number =>
  stand.choices.filter(([seen]) => seen < CHOICE_LEAST).length;

/** The stages whose choices are all to be in sight, if by an edge, as their step opens. */
const CHOSEN = /^(?:key|fork)-/;

/**
 * How many times the card changed its place or its size from one step to the next. A part out of
 * sight for a while moves only if it comes back to another place.
 */
export function movesOf(shown: readonly Shown[]): number {
  const last = ["", ""];
  let moves = 0;
  for (const parts of shown) {
    let moved = false;
    for (const [i, box] of parts.entries()) {
      if (box === "") continue;
      if (last[i] !== "" && last[i] !== box) moved = true;
      last[i] = box;
    }
    if (moved) moves += 1;
  }
  return moves;
}

/** The most the card may move at Next with no word of it: one more or less is the machine's load. */
export const MOVES = 3;

/** One play: a lesson in a language and a window, as each finding of it begins. */
export const playOf = (each: Pick<Played, "lesson" | "language" | "size">) =>
  [each.lesson, each.language, each.size].join(" ");

const stepOf = (each: Played) => `${playOf(each)} ${each.step}`;
/** The play and the step a finding begins with. */
const playIn = (key: string) => key.split(" ").slice(0, 3).join(" ");
const stepIn = (key: string) => key.split(" ").slice(0, 4).join(" ");

/**
 * What of the steps is worth a line: what each moment hides, the worst of its kind, the choices of a step
 * that opens, and the moves.
 */
export function findingsOf(played: readonly Played[]): readonly Finding[] {
  const found = new Map<string, number>();
  const add = (key: string, amount: number) => {
    if (amount > (found.get(key) ?? 0)) found.set(key, amount);
  };
  for (const each of played) {
    const key = stepOf(each);
    const height = heightOf(each.size);
    for (const { at, stand, tagged } of each.stands) {
      const hidden = hiddenOf(stand, each.worded, height);
      add(`${key} ${at} statement`, hidden.statement);
      add(`${key} ${at} picture`, hidden.picture);
      add(`${key} ${at} words`, tagged?.words.length ?? 0);
      if (at === "opening" && CHOSEN.test(each.step)) add(`${key} ${at} options`, unseenOf(stand));
      add(`${key} ${at} tags`, Math.max(0, (tagged?.tags ?? 0) - 1));
    }
    const moves = movesOf(each.next ?? []);
    if (moves > MOVES) add(`${key} next moves`, moves);
  }
  return [...found].map(([key, amount]) => ({ key, amount })).sort(byKey);
}

const byKey = (a: Finding, b: Finding) => byUnits(a.key, b.key);

/** Whether a size is one with a sheet the learner has written on, as `390x844/written`. */
export const isWritten = (size: string): boolean => size.endsWith(WRITTEN);

/** The width and the height a size names, as `390x844`. */
export function sizeOf(size: string): readonly [width: number, height: number] {
  const window = isWritten(size) ? size.slice(0, -WRITTEN.length) : size;
  const [, width, height] = /^([1-9]\d{2,3})x([1-9]\d{2,3})$/.exec(window) ?? [];
  if (width === undefined || height === undefined) throw new Error(`no size of a window: ${size}`);
  return [Number(width), Number(height)];
}

const heightOf = (size: string) => sizeOf(size)[1];

// --- What is known ---

/**
 * How much worse than its line a finding may be, as much as differs from run to run: px, and moves;
 * the choices, the tags and the words under one do not differ.
 */
const SLACK = 8;
const SLACK_OF: Readonly<Record<string, number>> = { moves: 1, options: 0, words: 0, tags: 0 };
const slackOf = (key: string): number => SLACK_OF[key.slice(key.lastIndexOf(" ") + 1)] ?? SLACK;

/** The lines of the list, `#` beginning a word for people. */
export function knownOf(text: string): ReadonlyMap<string, number> {
  const known = new Map<string, number>();
  for (const line of text.split("\n")) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    const at = line.lastIndexOf(" ");
    const amount = Number(line.slice(at + 1));
    if (at < 0 || !Number.isInteger(amount))
      throw new Error(`not a line of what is known: ${line}`);
    known.set(line.slice(0, at), amount);
  }
  return known;
}

/** A finding, or one that is no more, as its line. */
export const lineOf = ({ key, amount }: Finding) => `${key} ${amount}`;

/** What the plays of a run came to, those played twice as one. */
export interface Outcome {
  /** What was found; at a step played twice what both plays found, the lesser of the two. */
  readonly findings: readonly Finding[];
  /** What either play found. */
  readonly seen: ReadonlySet<string>;
  readonly played: readonly Played[];
  /** The steps neither play could play. */
  readonly failed: readonly Played[];
}

/**
 * The plays of a run and the second ones of some of them as one outcome: a card is laid by the order
 * its parts tell their sizes in, so that one play alone may find what is not there the next time. A
 * step one of them could not play is as the other has it.
 */
export function outcomeOf(first: readonly Played[], again: readonly Played[] = []): Outcome {
  const second = new Map(again.map((each) => [stepOf(each), each]));
  const played: Played[] = [];
  const failed: Played[] = [];
  const findings: Finding[] = [];
  const seen = new Set<string>();
  for (const one of first) {
    const other = second.get(stepOf(one));
    const fine = [one, ...(other === undefined ? [] : [other])].filter(
      ({ error }) => error === undefined,
    );
    const [found = [], twice] = fine.map((each) => findingsOf([each]));
    played.push(fine[0] ?? one);
    if (fine.length === 0) failed.push(other ?? one);
    for (const { key } of [...found, ...(twice ?? [])]) seen.add(key);
    const amounts = new Map((twice ?? found).map(({ key, amount }) => [key, amount]));
    for (const { key, amount } of found) {
      const least = amounts.get(key);
      if (least !== undefined) findings.push({ key, amount: Math.min(amount, least) });
    }
  }
  return { findings: findings.sort(byKey), seen, played, failed };
}

/** What a run came to beside the list: what is new or worse, and what is known and found no more. */
export interface Told {
  readonly fresh: readonly Finding[];
  readonly gone: readonly Finding[];
}

/**
 * An outcome held to what is known. Gone are lines of the lessons that were played alone — a run of
 * one lesson says nothing of another, nor one of a phone of an iPad —: of a step played with nothing
 * of the kind seen, and of a step the lesson has no more.
 */
export function against(known: ReadonlyMap<string, number>, outcome: Outcome): Told {
  const { findings, seen, played } = outcome;
  const plays = new Set(played.map(playOf));
  const steps = new Map(played.map((each) => [stepOf(each), each.error === undefined]));
  return {
    fresh: findings.filter(({ key, amount }) => {
      const was = known.get(key);
      return was === undefined || amount > was + slackOf(key);
    }),
    gone: [...known]
      .filter(
        ([key]) => plays.has(playIn(key)) && !seen.has(key) && steps.get(stepIn(key)) !== false,
      )
      .map(([key, amount]) => ({ key, amount }))
      .sort(byKey),
  };
}

/** The plays that are not as the list has them, or failed: they are played once more. */
export function playsToRepeat(
  known: ReadonlyMap<string, number>,
  played: readonly Played[],
): ReadonlySet<string> {
  const outcome = outcomeOf(played);
  const { fresh, gone } = against(known, outcome);
  return new Set([
    ...[...fresh, ...gone].map(({ key }) => playIn(key)),
    ...outcome.failed.map(playOf),
  ]);
}

/**
 * The list written anew by a run: what it found, the lines of what it did not play, and those only one
 * of two plays found again.
 */
export function rewritten(text: string, outcome: Outcome): string {
  const known = new Map(knownOf(text));
  for (const { key } of against(known, outcome).gone) known.delete(key);
  for (const { key, amount } of outcome.findings) known.set(key, amount);
  const words = text.split("\n").filter((line) => line.startsWith("#"));
  const lines = [...known].map(([key, amount]) => ({ key, amount })).sort(byKey);
  return `${[...words, ...lines.map(lineOf)].join("\n")}\n`;
}

/** The figures of a run, a line for each window. */
export function summaryOf(played: readonly Played[]): readonly string[] {
  const sizes = [...new Set(played.map(({ size }) => size))];
  return sizes.map((size) => {
    const steps = played.filter((each) => each.size === size);
    const height = heightOf(size);
    let [moments, line, picture, letters] = [0, 0, 0, Number.POSITIVE_INFINITY];
    for (const { stands, worded } of steps) {
      for (const { stand } of stands) {
        const hidden = hiddenOf(stand, worded, height);
        moments += 1;
        if (hidden.statement > 0) line += 1;
        if (hidden.picture > 0) picture += 1;
        if (worded) letters = Math.min(letters, stand.letters);
      }
    }
    const moves = steps.flatMap(({ next }) => (next === undefined ? [] : [movesOf(next)]));
    let sum = 0;
    for (const each of moves) sum += each;
    const mean = moves.length === 0 ? "none" : (sum / moves.length).toFixed(2);
    return (
      `${size}: ${steps.length} steps, ${moments} moments; hidden: the statement's first line at ` +
      `${line}, the picture at ${picture}; the least letters ${Number.isFinite(letters) ? letters : "none"} px; ` +
      `at Next the card moves ${mean} times, ${Math.max(0, ...moves)} at most`
    );
  });
}
