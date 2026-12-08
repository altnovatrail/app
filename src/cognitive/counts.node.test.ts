// One profile, three reads: the skills mastered of all that the line of Skills counts from
// GetAbilityProfile, the map's line on Progress and Portrait from GetCognitiveMap, and Portrait's
// tile from GetIndicators are one pair of numbers, an area with no task yet counted too. No DOM.
import {
  GetCognitiveMapResponseSchema,
  GetIndicatorsResponseSchema,
  type ModuleAbility,
  ModuleAbilitySchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { type MosaicModule, mosaicCounts } from "@altnovatrail/skill-map/mosaic-counts";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import { profileOf } from "./abilities.ts";
import { portraitTiles } from "./indicators.ts";

const A = "example/a";
const B = "example/b";
const NOW = new Date("2026-12-03T12:00:00Z");

/**
 * Two modules of five skills with a verdict in four areas, and one with a rubric, which no count
 * takes.
 */
const MODULES = [
  {
    manifest: { id: A, title: "Module A", subject: "mathematics" },
    graph: {
      skills: {
        deduction: { title: "Deduction", assessability: "verdict" },
        sums: { title: "Sums", assessability: "verdict" },
        plans: { title: "Plans", assessability: "verdict" },
        story: { title: "Story", assessability: "rubric" },
      },
    },
    tiers: { deduction: 1, sums: 1, plans: 2, story: 1 },
    areas: { deduction: "logic", sums: "numbers", plans: "strategy", story: "language" },
  },
  {
    manifest: { id: B, title: "Module B", subject: "mathematics" },
    graph: {
      skills: {
        sorting: { title: "Sorting", assessability: "verdict" },
        shapes: { title: "Shapes", assessability: "verdict" },
      },
    },
    tiers: { sorting: 1, shapes: 1 },
    areas: { sorting: "logic", shapes: "space" },
  },
] as unknown as MosaicModule[];

/**
 * Deduction and Plans mastered, Sums in progress; Sorting mastered and due for review, Shapes not
 * begun.
 */
const MAP = create(GetCognitiveMapResponseSchema, {
  modules: [
    {
      moduleId: A,
      skills: [
        { skill: "deduction", evidenceCount: 9, masteryBand: "b1" },
        { skill: "sums", evidenceCount: 4 },
        { skill: "plans", evidenceCount: 2, masteryBand: "b1" },
      ],
    },
    {
      moduleId: B,
      skills: [{ skill: "sorting", evidenceCount: 7, masteryBand: "b1", reviewDue: true }],
    },
  ],
});

/**
 * The tasks api counts in each area of each module: none in Strategy, whose skill's evidence is of
 * an attempt no count takes, and none in Space.
 */
const TASKS: Readonly<Record<string, number>> = {
  [`logic ${A}`]: 30,
  [`numbers ${A}`]: 12,
  [`logic ${B}`]: 20,
};

/**
 * The pairs of GetAbilityProfile for the map, as the contract counts them: one for each area a
 * module gives a skill with a verdict, practised or not, its skills and those of them mastered.
 */
function pairs(): ModuleAbility[] {
  return MODULES.flatMap((module) => {
    const states = MAP.modules.find((each) => each.moduleId === module.manifest.id)?.skills ?? [];
    const verdict = Object.keys(module.graph.skills).filter(
      (id) => module.graph.skills[id]?.assessability === "verdict",
    );
    return [...new Set(verdict.map((id) => module.areas[id] ?? ""))].map((area) => {
      const skills = verdict.filter((id) => module.areas[id] === area);
      const tasks = TASKS[`${area} ${module.manifest.id}`] ?? 0;
      return create(ModuleAbilitySchema, {
        area,
        moduleId: module.manifest.id,
        taskCount: tasks,
        ...(tasks === 0 ? {} : { level: 60 }),
        skillCount: skills.length,
        masteredSkills: skills.filter((id) =>
          states.some((state) => state.skill === id && state.masteryBand !== ""),
        ).length,
      });
    });
  });
}

/** The skills of the map mastered at the request, as GetIndicators counts them. */
const INDICATORS = {
  answer: create(GetIndicatorsResponseSchema, { windowDays: 28, current: { mastered: 3 } }),
  zone: "UTC",
  at: NOW,
};

describe("one profile's skills mastered of all", () => {
  it("are one pair of numbers on Skills, on the map's line and on Portrait's tile", () => {
    const map = mosaicCounts(MODULES, MAP, NOW);
    expect([map.mastered, map.graded]).toEqual([3, 5]);

    const profile = profileOf(pairs(), null, null);
    // Strategy and Space have no task and no row, and their skills are still the map's.
    expect(profile.rows.map((row) => row.area)).not.toContain("strategy");
    expect([profile.mastered, profile.skills]).toEqual([map.mastered, map.graded]);

    const [tile] = portraitTiles(INDICATORS, map.graded, WORDS.en);
    expect([tile?.kind, tile?.value, tile?.unit]).toEqual([
      "mastered",
      String(profile.mastered),
      WORDS.en.text("cognitive.ind-of", { graded: profile.skills }),
    ]);
  });

  it("are, with a filter on, those of the modules chosen alone, as the map of them counts", () => {
    for (const moduleId of [A, B]) {
      const profile = profileOf(pairs(), [moduleId], null);
      const map = mosaicCounts(
        MODULES,
        { ...MAP, modules: MAP.modules.filter((each) => each.moduleId === moduleId) },
        NOW,
      );
      expect([moduleId, profile.mastered, profile.skills]).toEqual([
        moduleId,
        map.mastered,
        map.graded,
      ]);
    }
  });
});
