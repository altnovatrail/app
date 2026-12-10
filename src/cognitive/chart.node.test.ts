// What the chart of Progress draws, without the DOM: each week's counts by skill-map's rule, the
// scale of the counts, the week a moment falls in, the week the goal was set in, what the goal did
// when it is an area, and the weeks the axis names.
import {
  type GetMapHistoryResponse,
  GetMapHistoryResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MosaicModule } from "@altnovatrail/skill-map/mosaic-counts";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { describe, expect, it } from "vitest";
import {
  axisWeeks,
  type ChartWeek,
  chartWeeks,
  goalEffect,
  goalWeek,
  scale,
  weekOf,
} from "./chart.ts";

const M = "example/m";
const NOW = new Date("2026-12-03T12:00:00Z");

const MODULES = [
  {
    manifest: { id: M, title: "Module", subject: "maths" },
    graph: {
      skills: {
        a: { title: "Counting", assessability: "verdict" },
        b: { title: "Thirds", assessability: "verdict", prerequisites: ["a"] },
        c: { title: "Halves", assessability: "verdict" },
        h: { title: "Story", assessability: "none" },
      },
    },
    tiers: { a: 1, b: 2, c: 1, h: 1 },
    areas: { a: "logic", b: "logic", c: "numbers", h: "language" },
  },
] as unknown as MosaicModule[];

/** Monday the `day` of November 2026, at midnight in UTC. */
const monday = (day: number) => new Date(Date.UTC(2026, 10, day));

/** A history of four weeks from 9 November, the skills mastered at each week's end. */
function history(
  mastered: readonly (readonly string[])[],
  goalItems: MessageInitShape<typeof GetMapHistoryResponseSchema>["goalItems"] = [],
) {
  return create(GetMapHistoryResponseSchema, {
    weeks: mastered.map((skills, at) => ({
      beginsAt: timestampFromDate(monday(9 + 7 * at)),
      modules: [
        {
          moduleId: M,
          skills: skills.map((skill) => ({ skill, evidenceCount: 6, masteryBand: "b1" })),
        },
      ],
    })),
    goalItems,
  });
}

const FOUR = history([[], ["a"], ["a"], ["a", "b", "c"]]);

/** Counts of weeks by the whole map's and an area's skills mastered, three with a verdict. */
const counts = (all: readonly number[], logic: readonly number[]): ChartWeek[] =>
  all.map((mastered, at) => ({ mastered, graded: 3, areas: new Map([["logic", logic[at] ?? 0]]) }));

const area = (value: string, setAt?: Date) => ({
  item: { item: { case: "area" as const, value } },
  ...(setAt === undefined ? {} : { setAt: timestampFromDate(setAt) }),
});
const skill = (value: string, setAt: Date) => ({
  item: { item: { case: "skill" as const, value } },
  setAt: timestampFromDate(setAt),
});

describe("the chart's weeks", () => {
  it("count each week's skills mastered, the whole map's and each area's, by skill-map's rule", () => {
    const weeks = chartWeeks(MODULES, FOUR.weeks, null, NOW);
    expect(weeks.map((week) => week.mastered)).toEqual([0, 1, 1, 3]);
    // The skill not assessed has no verdict, and is not of those counted.
    expect(weeks.map((week) => week.graded)).toEqual([3, 3, 3, 3]);
    expect(weeks.map((week) => week.areas.get("logic"))).toEqual([0, 1, 1, 2]);
    expect(weeks.map((week) => week.areas.get("numbers"))).toEqual([0, 0, 0, 1]);
    expect([...(weeks[0]?.areas.keys() ?? [])]).toEqual(["logic", "numbers", "language"]);
  });
});

describe("the scale", () => {
  it("steps by 1, 2, 5, 10, 20, 25, 50 and on, five gaps at most, from 0 to the next line", () => {
    const of = (most: number) => scale(counts([0, most], []));
    expect(of(0)).toEqual({ top: 1, step: 1 });
    expect(of(3)).toEqual({ top: 3, step: 1 });
    expect(of(7)).toEqual({ top: 8, step: 2 });
    expect(of(23)).toEqual({ top: 25, step: 5 });
    expect(of(26)).toEqual({ top: 30, step: 10 });
    expect(of(110)).toEqual({ top: 125, step: 25 });
    expect(of(240)).toEqual({ top: 250, step: 50 });
    expect(of(1200)).toEqual({ top: 1250, step: 250 });
  });
});

describe("the week of a moment", () => {
  it("is the last week begun by then, -1 before the first, and the current with no moment", () => {
    expect(weekOf(FOUR.weeks, timestampFromDate(monday(18)))).toBe(1);
    expect(weekOf(FOUR.weeks, timestampFromDate(monday(23)))).toBe(2);
    expect(weekOf(FOUR.weeks, timestampFromDate(new Date(Date.UTC(2026, 11, 3))))).toBe(3);
    expect(weekOf(FOUR.weeks, timestampFromDate(monday(8)))).toBe(-1);
    expect(weekOf(FOUR.weeks, undefined)).toBe(3);
  });
});

describe("the goal's mark", () => {
  const items = (...given: NonNullable<Parameters<typeof history>[1]>) =>
    history([[], [], [], []], given).goalItems;

  it("stands at the week its area was set in", () => {
    expect(goalWeek(FOUR.weeks, items(area("logic", monday(25))))).toBe(2);
    expect(goalWeek(FOUR.weeks, items(area("logic", monday(11))))).toBe(0);
  });

  it("is none for a goal set before the history, with no goal, or of a skill", () => {
    expect(goalWeek(FOUR.weeks, items(area("space", monday(2))))).toBeNull();
    expect(goalWeek(FOUR.weeks, items())).toBeNull();
    expect(goalWeek(FOUR.weeks, items(skill(`${M}/skill/a`, monday(25))))).toBeNull();
  });
});

describe("what the goal did", () => {
  const weeks = FOUR.weeks;
  const logic = counts([0, 1, 1, 3], [0, 1, 1, 2]);
  const did = (setAt?: Date) =>
    goalEffect(logic, weeks, history([], [area("logic", setAt)]).goalItems);

  it("counts the area's skills since the week it was set, and in the weeks before but the first", () => {
    expect(did(monday(24))).toEqual({
      kind: "since",
      area: "logic",
      week: 2,
      gained: 1,
      before: 1,
      weeksBefore: 1,
    });
    expect(did(monday(17))).toEqual({
      kind: "since",
      area: "logic",
      week: 1,
      gained: 2,
      before: 0,
      weeksBefore: 0,
    });
  });

  it("is too soon to say in the current week", () => {
    expect(did(monday(30))).toEqual({ kind: "now", area: "logic" });
    expect(did()).toEqual({ kind: "now", area: "logic" });
  });

  it("counts what the history tells after its first week, for an item set in it or before it", () => {
    expect(did(monday(10))).toEqual({
      kind: "long",
      area: "logic",
      at: monday(9),
      gained: 2,
      weeks: 3,
    });
    expect(did(new Date(Date.UTC(2026, 4, 5)))).toEqual({
      kind: "long",
      area: "logic",
      at: new Date(Date.UTC(2026, 4, 5)),
      gained: 2,
      weeks: 3,
    });
  });

  it("says nothing of a skill first, an area not on the map, or no goal", () => {
    const of = (items: GetMapHistoryResponse["goalItems"]) => goalEffect(logic, weeks, items);
    expect(
      of(history([], [skill(`${M}/skill/a`, monday(17)), area("logic")]).goalItems),
    ).toBeNull();
    expect(of(history([], [area("space", monday(17))]).goalItems)).toBeNull();
    expect(of([])).toBeNull();
  });
});

describe("the axis", () => {
  it("names the first week, every third of them or so, and the last", () => {
    const named = (count: number) => axisWeeks(count).map((week) => week + 1);
    expect(named(12)).toEqual([1, 4, 8, 12]);
    expect(named(10)).toEqual([1, 4, 8, 10]);
    expect(named(7)).toEqual([1, 3, 7]);
    expect(named(3)).toEqual([1, 2, 3]);
    expect(named(2)).toEqual([1, 2]);
  });
});
