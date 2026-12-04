// The cognitive map of the mockup's brief for app's screen: the same six areas and their skills,
// synthetic, each skill a skill of its first module of the five — Olympiad maths, Chess, Spanish
// A1, Short essays and Drawing —, its tier by the depth of what it builds on, as the mockup lays
// its cells, and its state as the brief has it: mastered, mastered and due for review, begun, or
// with a rubric; the rest the mosaic finds ready or locked by what they build on. Built from the
// brief's own table, so that the areas hold the mockup's cells. Its history, Progress's, replays the
// same map over twelve weeks as the mockup does, and a profile younger than a week has the first;
// its indicators, Portrait's, are counted from it as the mockup counts them.
// No DOM.
import {
  type GoalItem,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  GetCognitiveMapResponseSchema,
  GetIndicatorsResponseSchema,
  GetMapHistoryResponseSchema,
  LetterPieceSchema,
  PortraitLetterSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";

/** Each area: its code, and its skills as name:state:modules[:A]:prerequisites, as the brief. */
const RAW: readonly (readonly [string, string])[] = [
  [
    "logic",
    "Ordering:M:om|Patterns:M:om|Odd one out:M:om|Grouping:R:om|If — then:M:om::Ordering;Grouping|Euler circles:O:om::Grouping|Truth and lies:P:om::Odd one out;If — then|Trying every case:O:om ch::If — then;Patterns|Working backwards:O:om::If — then|Parity:L:om::Truth and lies;Even and odd|Invariants:L:om::Parity|Weighings:L:om::Trying every case;Division with remainder|Pigeonhole principle:L:om::Trying every case;Division with remainder",
  ],
  [
    "numbers",
    "Counting to 1000:M:om|Place value:M:om::Counting to 1000|Addition:M:om::Counting to 1000|Even and odd:M:om::Counting to 1000|Subtraction:M:om::Addition|Times tables:R:om:A:Addition|Rounding:O:om::Place value|Mental arithmetic:R:om::Addition|Division:P:om::Times tables|Two-step problems:P:om::Subtraction;Times tables|Parts of a whole:O:om::Times tables|Fractions:O:om:A:Times tables;Place value|Negative numbers:L:om::Subtraction;Rounding|Division with remainder:P:om:A:Division|Order of operations:L:om::Two-step problems|Divisors:L:om::Division with remainder",
  ],
  [
    "space",
    "Shapes:M:om art|Symmetry:M:om art::Shapes|Grids and coordinates:P:om ch::Shapes|Mirror images:R:art::Symmetry|Perimeter:P:om::Shapes;Addition|Angles:L:om::Grids and coordinates|Area of a shape:O:om::Times tables;Shapes|Cube nets:L:om::Area of a shape|Scale:L:art::Times tables;Proportions;Fractions",
  ],
  [
    "language",
    "Full sentences:M:ess:A|New words:M:es|Main idea:M:ess::Full sentences|Questions in Spanish:P:es::New words|Listening:O:es::New words|Describing a picture:O:es::New words;Full sentences|Spelling:R:ess::Main idea|Linking words:P:ess::Main idea|Beginning, middle, end:C:ess::Main idea|Ser and estar:L:es::Questions in Spanish|Opinion essay:C:ess::Linking words|Past tense:L:es::Ser and estar",
  ],
  [
    "strategy",
    "One move ahead:M:ch|Routes:M:ch om|Captures:P:ch::One move ahead|Forks:P:ch::One move ahead|Two moves ahead:O:ch::One move ahead;Routes|The game of Nim:O:om::Even and odd|Exchanges:L:ch::Captures|Pins:L:ch::Forks|Endgame:L:ch::Exchanges;Two moves ahead",
  ],
  [
    "creativity",
    "Mixing colours:P:art|Shapes into objects:M:art::Shapes|Proportions:M:art::Shapes|Vivid details:C:ess::Main idea|Light and shade:O:art::Shapes into objects|Hatching:O:art::Shapes into objects|Perspective:L:art::Light and shade;Fractions",
  ],
];

/** The brief's modules: their codes, IDs and titles, each with a digest of its own. */
const MODULES = {
  om: { id: "example/olympiad-maths", title: "Olympiad maths" },
  ch: { id: "example/chess", title: "Chess" },
  es: { id: "example/spanish-a1", title: "Spanish A1" },
  ess: { id: "example/short-essays", title: "Short essays" },
  art: { id: "example/drawing", title: "Drawing" },
} as const;

type Code = keyof typeof MODULES;

/** The skills the brief has mastered by the start of the month: all but four of them. */
const NEW_THIS_MONTH = new Set(["Odd one out", "Grouping", "Patterns", "If — then"]);

interface Skill {
  readonly name: string;
  readonly id: string;
  readonly state: string;
  readonly module: Code;
  readonly area: string;
  readonly prerequisites: readonly string[];
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const SKILLS: readonly Skill[] = RAW.flatMap(([area, list]) =>
  list.split("|").map((entry) => {
    const [name = "", state = "", modules = "", , prerequisites = ""] = entry.split(":");
    return {
      name,
      id: slug(name),
      state,
      module: (modules.split(" ")[0] ?? "om") as Code,
      area,
      prerequisites: prerequisites === "" ? [] : prerequisites.split(";"),
    };
  }),
);

const BY_NAME = new Map(SKILLS.map((skill) => [skill.name, skill]));

/** A skill's tier: 1 with nothing to build on, else one past the deepest it builds on. */
function tierOf(skill: Skill, seen = new Set<string>()): number {
  if (seen.has(skill.name)) return 1;
  seen.add(skill.name);
  let deepest = 0;
  for (const name of skill.prerequisites) {
    const before = BY_NAME.get(name);
    if (before !== undefined) deepest = Math.max(deepest, tierOf(before, seen));
  }
  return deepest + 1;
}

/** The digest of a module's package, by its code. */
export function digestOf(code: Code): string {
  return `sha256:${String(Object.keys(MODULES).indexOf(code) + 1).repeat(64)}`;
}

/** The open views of a module: its manifest, its graph, and the tier and area of each skill. */
export interface BriefModule {
  readonly digest: string;
  readonly manifest: object;
  readonly graph: object;
  readonly tiers: Readonly<Record<string, number>>;
  readonly areas: Readonly<Record<string, string>>;
}

/** The brief's modules, with the views app takes by their digests. */
export const BRIEF_MODULES: readonly BriefModule[] = (Object.keys(MODULES) as Code[]).map(
  (code) => {
    const own = SKILLS.filter((skill) => skill.module === code);
    return {
      digest: digestOf(code),
      manifest: {
        module_format_version: "0.6",
        id: MODULES[code].id,
        version: "1.0.0",
        title: MODULES[code].title,
        languages: { explanation: "en" },
      },
      graph: {
        skills: Object.fromEntries(
          own.map((skill) => [
            skill.id,
            {
              title: skill.name,
              assessability: skill.state === "C" ? "rubric" : "verdict",
              prerequisites: skill.prerequisites
                .map((name) => BY_NAME.get(name))
                .filter((before) => before?.module === code)
                .map((before) => before?.id),
            },
          ]),
        ),
      },
      tiers: Object.fromEntries(own.map((skill) => [skill.id, tierOf(skill)])),
      areas: Object.fromEntries(own.map((skill) => [skill.id, skill.area])),
    };
  },
);

/** The brief's answer of GetCognitiveMap, its modules in the order of their IDs. */
export const BRIEF_MAP: MessageInitShape<typeof GetCognitiveMapResponseSchema> = {
  modules: (Object.keys(MODULES) as Code[])
    .map((code) => ({
      moduleId: MODULES[code].id,
      packageDigest: digestOf(code),
      skills: SKILLS.filter((skill) => skill.module === code && skill.state !== "C").flatMap(
        (skill) =>
          skill.state === "M" || skill.state === "R"
            ? [
                {
                  skill: skill.id,
                  evidenceCount: 6,
                  masteryBand: "b1",
                  reviewDue: skill.state === "R",
                },
              ]
            : skill.state === "P"
              ? [{ skill: skill.id, evidenceCount: 3 }]
              : [],
      ),
    }))
    .sort((a, b) => (a.moduleId < b.moduleId ? -1 : 1)),
  windowStart: {
    masteredSkills: SKILLS.filter(
      (skill) => (skill.state === "M" || skill.state === "R") && !NEW_THIS_MONTH.has(skill.name),
    )
      .map((skill) => `${MODULES[skill.module].id}/skill/${skill.id}`)
      .sort((a, b) => (a < b ? -1 : 1)),
  },
};

/** The brief's goal: the area Logic first, the skill Perspective second. */
export const BRIEF_GOAL: readonly GoalItem[] = [
  create(GoalItemSchema, { item: { case: "area", value: "logic" } }),
  create(GoalItemSchema, {
    item: { case: "skill", value: `${MODULES.art.id}/skill/${slug("Perspective")}` },
  }),
];

/** A skill of the brief by its name: its full ID, in its first module. */
export function briefSkill(name: string): string {
  const skill = BY_NAME.get(name);
  if (skill === undefined) throw new Error(`no skill «${name}» in the brief`);
  return `${MODULES[skill.module].id}/skill/${skill.id}`;
}

/** An item of the goal of the brief: an area by its code, or a skill by its name. */
export function briefItem(kind: "area" | "skill", value: string): GoalItem {
  return create(GoalItemSchema, {
    item: kind === "area" ? { case: "area", value } : { case: "skill", value: briefSkill(value) },
  });
}

/**
 * The history of the brief, as the mockup works it out: twelve weeks from Monday 14 September 2026,
 * the last the current one; the week each skill was mastered in, by the mockup's own table, and a
 * skill in progress begun after what it builds on, from week 8 on. Week 11 masters nothing.
 */
const WEEKS = 12;

/** The week, of twelve, each skill mastered now was mastered in; 1 for the rest. */
const MASTERED_IN: Readonly<Record<string, number>> = {
  "Counting to 1000": 1,
  Shapes: 1,
  "Full sentences": 1,
  "New words": 2,
  "One move ahead": 2,
  Addition: 2,
  "Place value": 3,
  Ordering: 3,
  Symmetry: 3,
  "Even and odd": 4,
  "Main idea": 4,
  Routes: 4,
  Subtraction: 5,
  Spelling: 5,
  "Times tables": 6,
  "Shapes into objects": 6,
  "Mental arithmetic": 7,
  "Mirror images": 7,
  "Odd one out": 8,
  Grouping: 9,
  Proportions: 9,
  Patterns: 10,
  "If — then": 12,
};

const known = (skill: Skill) => skill.state === "M" || skill.state === "R";

/** The week each skill mastered now was mastered in. */
const MASTERED_WEEK = new Map(
  SKILLS.filter(known).map((skill) => [skill.name, MASTERED_IN[skill.name] ?? 1]),
);

/** The week each skill in progress was begun, after what it builds on: the shallower first. */
const BEGUN_WEEK = new Map<string, number>();
for (const skill of SKILLS.map((each, at) => ({ each, at }))
  .filter(({ each }) => each.state === "P")
  .sort((a, b) => tierOf(a.each) - tierOf(b.each))) {
  const before = skill.each.prerequisites.map(
    (name) => MASTERED_WEEK.get(name) ?? BEGUN_WEEK.get(name) ?? 0,
  );
  BEGUN_WEEK.set(
    skill.each.name,
    Math.min(WEEKS, Math.max(1 + Math.max(0, ...before), 8 + (skill.at % 4))),
  );
}

/** A skill's state at the end of week `week`, as the mockup replays it. */
function stateAt(skill: Skill, week: number): string {
  const ready = skill.prerequisites.every((name) => {
    const mastered = MASTERED_WEEK.get(name);
    return mastered !== undefined && week >= mastered;
  });
  const mastered = MASTERED_WEEK.get(skill.name);
  if (mastered !== undefined) {
    if (week >= mastered) {
      return skill.state === "R" && week >= Math.max(11, mastered + 3) ? "R" : "M";
    }
    return !ready ? "L" : week >= mastered - 2 ? "P" : "O";
  }
  if (skill.state === "P") {
    return week >= (BEGUN_WEEK.get(skill.name) ?? WEEKS) ? "P" : ready ? "O" : "L";
  }
  if (skill.state === "O") return ready ? "O" : "L";
  return skill.state;
}

/** The skills of each module at the end of a week, as GetCognitiveMap's modules hold them. */
function modulesAt(week: number) {
  return (Object.keys(MODULES) as Code[])
    .map((code) => ({
      moduleId: MODULES[code].id,
      packageDigest: digestOf(code),
      skills: SKILLS.filter((skill) => skill.module === code && skill.state !== "C").flatMap(
        (skill) => {
          const state = stateAt(skill, week);
          return state === "M" || state === "R"
            ? [{ skill: skill.id, evidenceCount: 6, masteryBand: "b1", reviewDue: state === "R" }]
            : state === "P"
              ? [{ skill: skill.id, evidenceCount: 3 }]
              : [];
        },
      ),
    }))
    .sort((a, b) => (a.moduleId < b.moduleId ? -1 : 1));
}

/** Midnight on the Monday that begins a week of the history, by the device's clock. */
function mondayOf(week: number): Date {
  return new Date(2026, 8, 14 + 7 * (week - 1));
}

/** The brief's answer of GetMapHistory: its twelve weeks, and its goal's items set in weeks 8 and 11. */
export const BRIEF_HISTORY: MessageInitShape<typeof GetMapHistoryResponseSchema> = {
  weeks: Array.from({ length: WEEKS }, (_, at) => ({
    beginsAt: timestampFromDate(mondayOf(at + 1)),
    modules: modulesAt(at + 1),
  })),
  goalItems: BRIEF_GOAL.map((item, at) => ({
    item,
    setAt: timestampFromDate(new Date(mondayOf(at === 0 ? 8 : 11).getTime() + 2 * 86_400_000)),
  })),
};

/**
 * A profile younger than a week, the mockup's `cog-fresh`: its map the brief's at the end of the
 * first week, with no start of a month and no goal, and its history that week alone.
 */
export const FRESH_MAP: MessageInitShape<typeof GetCognitiveMapResponseSchema> = {
  modules: modulesAt(1),
};

export const FRESH_HISTORY: MessageInitShape<typeof GetMapHistoryResponseSchema> = {
  weeks: [{ beginsAt: timestampFromDate(mondayOf(WEEKS)), modules: modulesAt(1) }],
};

/** The skills of the map mastered, and those due for review, at the end of week `week`. */
function countsAt(week: number): { readonly mastered: number; readonly due: number } {
  const states = SKILLS.map((skill) => stateAt(skill, week));
  return {
    mastered: states.filter((state) => state === "M" || state === "R").length,
    due: states.filter((state) => state === "R").length,
  };
}

/** The attempts and practice of each week of the history, as the mockup's sparklines draw them. */
const WEEK_PRACTICE: readonly (readonly [number, number, number, number])[] = [
  // answered, right at the first try, needed a hint, days practised
  [10, 5, 4, 3],
  [12, 6, 4, 4],
  [10, 5, 4, 3],
  [12, 7, 4, 4],
  [11, 7, 3, 4],
  [12, 8, 3, 4],
  [10, 6, 3, 3],
  [12, 8, 3, 4],
  [12, 8, 3, 4],
  [13, 9, 3, 4],
  [12, 9, 2, 4],
  [13, 10, 2, 4],
];

/** Week `week` of the history counted, its skills and its attempts. */
function weekCounts(week: number) {
  const [answered = 0, first = 0, hinted = 0, days = 0] = WEEK_PRACTICE[week - 1] ?? [];
  const { mastered, due } = countsAt(week);
  return {
    mastered,
    dueForReview: due,
    answeredAttempts: answered,
    firstTryAttempts: first,
    hintedAttempts: hinted,
    practiceDays: days,
    practiceMinutes: days * 25,
  };
}

const DAY_MS = 86_400_000;

/**
 * The brief's answer of GetIndicators read at `now`, as the mockup's Portrait: over 28 days, 23 of
 * the map mastered, +4 this month, 74% right at the first try, +8 points, 1 in 5 tasks with a hint,
 * was 1 in 4, 16 days practised and 400 minutes, 5 skills due, the longest for 6 weeks; of a
 * profile of 17 days, the window 17 days, no previous and the history's last three weeks; of a
 * profile younger than a week, 3 days and its one week.
 */
export function briefIndicators(
  profile: "brief" | "young" | "fresh",
  now: Date = new Date(),
): MessageInitShape<typeof GetIndicatorsResponseSchema> {
  const { mastered, due } = countsAt(WEEKS);
  if (profile === "fresh") {
    return {
      windowDays: 3,
      current: {
        mastered: countsAt(1).mastered,
        dueForReview: 0,
        answeredAttempts: 6,
        firstTryAttempts: 4,
        hintedAttempts: 2,
        practiceDays: 3,
        practiceMinutes: 60,
      },
      weeks: [weekCounts(1)],
    };
  }
  if (profile === "young") {
    return {
      windowDays: 17,
      current: {
        mastered,
        dueForReview: due,
        answeredAttempts: 28,
        firstTryAttempts: 20,
        hintedAttempts: 7,
        practiceDays: 8,
        practiceMinutes: 176,
      },
      weeks: [10, 11, 12].map(weekCounts),
      longestDuePracticedAt: timestampFromDate(new Date(now.getTime() - 16 * DAY_MS)),
    };
  }
  return {
    windowDays: 28,
    current: {
      mastered,
      dueForReview: due,
      answeredAttempts: 50,
      firstTryAttempts: 37,
      hintedAttempts: 10,
      practiceDays: 16,
      practiceMinutes: 400,
    },
    previous: {
      mastered: mastered - NEW_THIS_MONTH.size,
      dueForReview: 3,
      answeredAttempts: 50,
      firstTryAttempts: 33,
      hintedAttempts: 12,
      practiceDays: 14,
      practiceMinutes: 330,
    },
    weeks: Array.from({ length: WEEKS }, (_, at) => weekCounts(at + 1)),
    longestDuePracticedAt: timestampFromDate(new Date(now.getTime() - 44 * DAY_MS)),
  };
}

/** The brief's map of a profile of 17 days: created inside the window, it has no start of a month. */
export const YOUNG_MAP: MessageInitShape<typeof GetCognitiveMapResponseSchema> = {
  ...BRIEF_MAP,
  windowStart: undefined,
};

/**
 * The letter of the brief, as the mockup words it: its paragraphs of words, an area by its code and
 * skills by their names — the hardest place, Division with remainder, its `hard_skill` —, the
 * brief's three books from the Olympiad maths' list, or none; written on 1 December, December's
 * from 46 tasks and 3 essays, on 3 December, today's, from 48, or on 2 November, from 41 and 2.
 */
const LETTER_WORDS: readonly (readonly (string | readonly [string, "area" | "skill"])[])[] = [
  [
    ["Logic", "area"],
    " is going best now: three skills mastered this month, and tasks on ",
    ["If — then", "skill"],
    " are solved right at the first try in 9 cases of 10. ",
    ["Symmetry", "skill"],
    " holds well too, and helps in maths and in drawing alike.",
  ],
  [
    "While the goal has the attention, most other areas stand still: “Numbers”, “Space”, “Language” and “Strategy” have no new skill this month. The hardest place is ",
    ["Division with remainder", "skill"],
    ": in 4 tasks of 11 the remainder came out greater than the divisor. It is the same trap each time, and ",
    ["Weighings", "skill"],
    " and ",
    ["Pigeonhole principle", "skill"],
    ", the next steps in logic, rest on this skill.",
  ],
  [
    "A piece of advice: add ",
    ["Division with remainder", "skill"],
    " to the goal, and once a week take a task from “Language and speech”, so that ",
    ["Linking words", "skill"],
    " in essays are not forgotten.",
  ],
];

const LETTER_BOOKS = [
  {
    title: "Figures for Fun",
    author: "Yakov Perelman",
    why: "Puzzles of trying every case and of quick wit — for “Logic”.",
  },
  {
    title: "Chess for the Very Young",
    author: "Igor Sukhin",
    why: "Chess as a fairy tale — a way back to “Strategy”.",
  },
  {
    title: "Mathematical Puzzles and Diversions",
    author: "Martin Gardner",
    why: "Shapes and symmetry — for “Space”.",
  },
];

const LETTERS = {
  dec: { at: new Date(2026, 11, 1, 10), tasks: 46, essays: 3 },
  now: { at: new Date(2026, 11, 3, 10), tasks: 48, essays: 3 },
  nov: { at: new Date(2026, 10, 2, 10), tasks: 41, essays: 2 },
} as const;

export function briefLetter(
  which: keyof typeof LETTERS,
  books = true,
): MessageInitShape<typeof PortraitLetterSchema> {
  const { at, tasks, essays } = LETTERS[which];
  const piece = (
    part: string | readonly [string, "area" | "skill"],
  ): MessageInitShape<typeof LetterPieceSchema> =>
    typeof part === "string"
      ? { text: part }
      : part[1] === "area"
        ? { text: part[0], name: { case: "area", value: part[0].toLowerCase() } }
        : { text: part[0], name: { case: "skill", value: briefSkill(part[0]) } };
  return {
    paragraphs: LETTER_WORDS.map((paragraph) => ({ pieces: paragraph.map(piece) })),
    books: books ? LETTER_BOOKS.map((book) => ({ moduleId: MODULES.om.id, ...book })) : [],
    hardSkill: briefSkill("Division with remainder"),
    writtenAt: timestampFromDate(at),
    taskCount: tasks,
    essayCount: essays,
    language: "en",
  };
}
