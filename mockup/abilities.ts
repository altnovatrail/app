// The tab Skills of the mockup's brief for app's screen: the profile of abilities over four modules
// of exact sciences — Olympiad maths, Visual geometry, Algorithmics and Mental arithmetic,
// connected
// one by one, stage 1 the first alone, stage 4 all four —, each pair of an area and a module as api
// gives it, from the mockup's own table of them. The olympiad module is the brief's of brief.ts,
// its skills and states RAW's; each other module's skills are the table's list, its tier by its
// place in it, so that the map lists them in the table's order, and a locked skill builds on the
// last one before it not mastered. The IDs sort as the mockup orders the modules, by which each
// takes its colour. No DOM.
import type {
  GetCognitiveMapResponseSchema,
  ModuleAbilitySchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MessageInitShape } from "@bufbuild/protobuf";
import { BRIEF_MAP, BRIEF_MODULES, type BriefModule, briefSkill, FRESH_MAP } from "./brief.ts";

type MapAnswer = MessageInitShape<typeof GetCognitiveMapResponseSchema>;

type Pair = MessageInitShape<typeof ModuleAbilitySchema>;

/** The four modules in the mockup's order, each the stage it is connected at. */
const MODULES = {
  om: { id: "example/number-puzzles", title: "Olympiad maths", stage: 1 },
  geo: { id: "example/plane-geometry", title: "Visual geometry", stage: 2 },
  alg: { id: "example/robot-algorithms", title: "Algorithmics", stage: 3 },
  ma: { id: "example/soroban", title: "Mental arithmetic", stage: 4 },
} as const;

type Code = keyof typeof MODULES;

/** A skill of the table: its name, and its first try's share — the hardest with its trap. */
type Named = readonly [string, number, string?];

/**
 * A pair as the mockup's table has it: the level 0–1, the tasks, the level at the window's start or
 * null, the shares in % right at the first try and with a hint, the strongest and the hardest skill,
 * and but for the olympiad module the skills as name:state.
 */
type Row = readonly [number, number, number | null, number, number, Named, Named, string?];

const ABIL: readonly (readonly [string, Partial<Record<Code, Row>>])[] = [
  [
    "logic",
    {
      om: [
        0.74,
        70,
        0.64,
        78,
        12,
        ["If — then", 90],
        [
          "Truth and lies",
          41,
          "believes the first statement without checking it against the others",
        ],
      ],
      alg: [
        0.81,
        18,
        null,
        83,
        8,
        ["Conditions", 88],
        ["Nested conditions", 50, "checks the inner condition first"],
        "True or false:M|And, or, not:M|Conditions:M|Nested conditions:P|Truth tables:O|Logic puzzles:L",
      ],
    },
  ],
  [
    "numbers",
    {
      om: [
        0.82,
        88,
        0.76,
        84,
        9,
        ["Counting to 1000", 96],
        ["Division with remainder", 38, "the remainder comes out greater than the divisor"],
      ],
      ma: [
        0.85,
        9,
        null,
        89,
        0,
        ["Adding on the abacus", 90],
        ["Complements to 5", 60, "moves the lower beads instead of the upper one"],
        "Adding on the abacus:M|Subtracting on the abacus:M|Complements to 5:P|Complements to 10:O|Two-digit sums:L|Multiplying in the head:L|Speed rounds:L|Flash numbers:L",
      ],
    },
  ],
  [
    "space",
    {
      om: [
        0.52,
        14,
        0.58,
        55,
        25,
        ["Symmetry", 85],
        ["Perimeter", 44, "adds only two of the sides"],
      ],
      geo: [
        0.68,
        40,
        0.58,
        66,
        19,
        ["Mirror lines", 86],
        ["Cutting into parts", 40, "cuts into parts of different areas"],
        "Lines and points:M|Circles:M|Triangles:M|Mirror lines:M|Rotations:M|Tilings:P|Cutting into parts:P|Folding paper:O|Solids:L|Views from three sides:L",
      ],
    },
  ],
  [
    "strategy",
    {
      alg: [
        0.58,
        22,
        null,
        59,
        23,
        ["Sequence of commands", 84],
        ["Loops", 45, "counts the repeats one too many"],
        "Sequence of commands:M|Robot on a grid:M|Loops:P|Planning a route:P|Shortest path:O|Debugging a plan:O|Procedures:O",
      ],
    },
  ],
];

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** A skill of the table's own list, in its module and area. */
interface Listed {
  readonly id: string;
  readonly name: string;
  readonly state: string;
  readonly area: string;
  readonly tier: number;
  readonly prerequisites: readonly string[];
}

/** The skills of a module but the olympiad one, its areas' lists one after another. */
function listed(code: Exclude<Code, "om">): Listed[] {
  const all: Listed[] = [];
  for (const [area, by] of ABIL) {
    const list = by[code]?.[7];
    if (list === undefined) continue;
    let open: string | undefined;
    for (const entry of list.split("|")) {
      const [name = "", state = ""] = entry.split(":");
      const id = slug(name);
      all.push({
        id,
        name,
        state,
        area,
        tier: all.length + 1,
        prerequisites: state === "L" && open !== undefined ? [open] : [],
      });
      if (state !== "M") open = id;
    }
  }
  return all;
}

/** A module's digest, by its code: the brief's own for the olympiad module. */
function digestOf(code: Code): string {
  const own = BRIEF_MODULES.find(
    (module) => (module.manifest as { id: string }).id === MODULES[code].id,
  );
  if (own !== undefined) return own.digest;
  return `sha256:${String(5 + Object.keys(MODULES).indexOf(code)).repeat(64)}`;
}

/** The three modules of the tab the brief does not hold, with their views. */
export const ABILITY_MODULES: readonly BriefModule[] = (["geo", "alg", "ma"] as const).map(
  (code) => {
    const own = listed(code);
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
            { title: skill.name, assessability: "verdict", prerequisites: skill.prerequisites },
          ]),
        ),
      },
      tiers: Object.fromEntries(own.map((skill) => [skill.id, skill.tier])),
      areas: Object.fromEntries(own.map((skill) => [skill.id, skill.area])),
    };
  },
);

/** The modules connected at a stage, in the mockup's order. */
function connected(stage: number): Code[] {
  return (Object.keys(MODULES) as Code[]).filter((code) => MODULES[code].stage <= stage);
}

/**
 * The map of the tab at a stage: the olympiad module as the brief's map has it, the others their
 * lists'.
 */
export function abilityMap(stage = 4): MessageInitShape<typeof GetCognitiveMapResponseSchema> {
  return {
    modules: connected(stage).map((code) => {
      if (code === "om") {
        const om = BRIEF_MAP.modules?.find((module) => module.moduleId === MODULES.om.id);
        if (om === undefined) throw new Error("no olympiad module in the brief");
        return om;
      }
      return {
        moduleId: MODULES[code].id,
        packageDigest: digestOf(code),
        skills: listed(code).flatMap((skill) =>
          skill.state === "M"
            ? [{ skill: skill.id, evidenceCount: 6, masteryBand: "b1" }]
            : skill.state === "P"
              ? [{ skill: skill.id, evidenceCount: 3 }]
              : [],
        ),
      };
    }),
  };
}

/** The modules connected at a stage, as ListConnectedModules gives them. */
export function abilityModules(stage = 4) {
  return connected(stage).map((code) => ({
    moduleId: MODULES[code].id,
    packageDigest: digestOf(code),
  }));
}

/** A skill's full ID by its name, in a module. */
function skillOf(code: Code, name: string): string {
  return code === "om" ? briefSkill(name) : `${MODULES[code].id}/skill/${slug(name)}`;
}

/**
 * Of a module's skills of an area, how many are mastered, of how many, by a map of the olympiad
 * module.
 */
function counted(code: Code, area: string, map: MapAnswer): { mastered: number; skills: number } {
  const skills =
    code === "om"
      ? omSkills(area, map)
      : listed(code)
          .filter((skill) => skill.area === area)
          .map((skill) => skill.state);
  return {
    mastered: skills.filter((state) => state === "M" || state === "R").length,
    skills: skills.filter((state) => state !== "C").length,
  };
}

/** The states of the olympiad module's skills of an area, as a map of the brief has them. */
function omSkills(area: string, map: MapAnswer): string[] {
  const module = BRIEF_MODULES.find(
    (each) => (each.manifest as { id: string }).id === MODULES.om.id,
  );
  if (module === undefined) return [];
  const records = new Map(
    (map.modules?.find((each) => each.moduleId === MODULES.om.id)?.skills ?? []).map((record) => [
      record.skill,
      record,
    ]),
  );
  return Object.entries(module.areas)
    .filter(([, of]) => of === area)
    .map(([id]) => {
      const record = records.get(id);
      if (record?.masteryBand !== undefined && record.masteryBand !== "") {
        return record.reviewDue === true ? "R" : "M";
      }
      return "O";
    });
}

/**
 * The pairs of GetAbilityProfile at a stage, in api's order — the area's code, then the module's
 * ID —: each level in whole points, its band the mockup's, `min(0.2, 0.6 / √tasks)` either way of
 * the area's tasks over every module connected, its shares as counts of its tasks, its strongest skill
 * by its share right at the first try, its hardest by the share it missed. A profile younger than a
 * week has the olympiad module alone, the mockup's few tasks of its own in each area and no level at
 * the window's start, its skills by the brief's map of that week.
 */
export function abilityProfile(stage = 4, fresh = false): Pair[] {
  const on = connected(fresh ? 1 : stage);
  return ABIL.flatMap(([area, by]) => {
    const codes = on.filter((code) => by[code] !== undefined);
    const tasks = codes.reduce((sum, code) => sum + (by[code]?.[1] ?? 0), 0);
    const band = Math.min(0.2, 0.6 / Math.sqrt(Math.max(1, tasks)));
    return codes.map((code): Pair => {
      const [level, count, start, firstTry, hinted] =
        (fresh ? FRESH[area] : undefined) ?? (by[code] as Row);
      const [, , , , , top, hard] = by[code] as Row;
      const { mastered, skills } = counted(code, area, fresh ? FRESH_MAP : BRIEF_MAP);
      return {
        area,
        moduleId: MODULES[code].id,
        packageDigest: digestOf(code),
        taskCount: count,
        level: Math.round(level * 100),
        levelLow: Math.round(Math.max(0, level - band) * 100),
        levelHigh: Math.round(Math.min(1, level + band) * 100),
        ...(start === null ? {} : { windowStartLevel: Math.round(start * 100) }),
        windowStartTaskCount: start === null ? 0 : count,
        masteredSkills: mastered,
        skillCount: skills,
        firstTryTasks: Math.round((firstTry * count) / 100),
        hintedTasks: Math.round((hinted * count) / 100),
        strongestSkill: skillOf(code, top[0]),
        strongestLevel: top[1],
        hardestSkill: skillOf(code, hard[0]),
        hardestMissed: 100 - hard[1],
        ...(hard[2] === undefined
          ? {}
          : {
              hardestTrap: {
                trap: `${MODULES[code].id}/trap/${slug(hard[0])}`,
                description: hard[2],
              },
            }),
      };
    });
  });
}

/** The pairs of a new profile with no task solved, the mockup's `cog-unsolved`: no task, no level. */
export function unsolvedProfile(): Pair[] {
  return abilityProfile(1, true).map(({ area, moduleId, packageDigest, skillCount }) => ({
    area,
    moduleId,
    packageDigest,
    skillCount,
  }));
}

/**
 * A new profile's own pairs of the olympiad module: the level, the tasks, none at the window's
 * start, the shares.
 */
const FRESH: Readonly<Record<string, readonly [number, number, null, number, number]>> = {
  logic: [0.6, 6, null, 67, 17],
  numbers: [0.66, 9, null, 67, 11],
  space: [0.5, 3, null, 33, 33],
};
