// The cognitive map of the mockup's brief for app's screen: the same six areas and their skills,
// synthetic, each skill a skill of its first module of the five — Olympiad maths, Chess, Spanish
// A1, Short essays and Drawing —, its tier by the depth of what it builds on, as the mockup lays
// its cells, and its state as the brief has it: mastered, mastered and due for review, begun, or
// with a rubric; the rest the mosaic finds ready or locked by what they build on. Built from the
// brief's own table, so that the areas hold the mockup's cells. No DOM.
import {
  type GoalItem,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { GetCognitiveMapResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";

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
