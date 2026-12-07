// The goal's rules without the DOM: area titles and initials, the skill due the longest, whether an
// area has a skill left to learn, the profile's goal read as one area, the day its month ends, and
// the goal's ends as the bell tells them, a line for each goal.

import {
  GoalEndReason,
  GoalEndSchema,
  GoalItemSchema,
  GoalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { GetCognitiveMapResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import {
  areaItem,
  areaLeft,
  areaTitle,
  goalDay,
  goalEndedAt,
  goalEndGroups,
  goalEndKey,
  goalEndsShown,
  goalEndWords,
  goalItems,
  goalMoment,
  goalOf,
  goalState,
  initials,
  longestDue,
  mapSkills,
} from "./goal.ts";
import type { CognitiveMap } from "./read.ts";

const M = "example/m";
const full = (id: string) => `${M}/skill/${id}`;
const NOW = new Date("2026-12-03T12:00:00Z");

const SKILLS: Record<
  string,
  [title: string, area: string, tier: number, prerequisites?: string[]]
> = {
  a: ["Counting", "logic", 1],
  b: ["Thirds", "logic", 2, ["a"]],
  c: ["Halves", "numbers", 1],
  d: ["Weighing", "numbers", 1],
  e: ["Shapes", "space", 1],
  f: ["Mirrors", "space", 2, ["e"]],
  g: ["Tilings", "space", 3, ["f"]],
  h: ["Story", "language", 1],
  s: ["Endgame", "strategy", 1],
};

const READ = {
  connected: true,
  modules: [
    {
      manifest: { id: M, title: "Module", subject: "maths" },
      graph: {
        skills: Object.fromEntries(
          Object.entries(SKILLS).map(([id, [title, , , prerequisites]]) => [
            id,
            {
              title,
              assessability: id === "h" ? "rubric" : "verdict",
              ...(prerequisites === undefined ? {} : { prerequisites }),
            },
          ]),
        ),
      },
      tiers: Object.fromEntries(Object.entries(SKILLS).map(([id, [, , tier]]) => [id, tier])),
      areas: Object.fromEntries(Object.entries(SKILLS).map(([id, [, area]]) => [id, area])),
    },
  ],
  map: create(GetCognitiveMapResponseSchema, {
    modules: [
      {
        moduleId: M,
        skills: [
          { skill: "a", evidenceCount: 5, masteryBand: "b1" },
          { skill: "c", evidenceCount: 5, masteryBand: "b1" },
          { skill: "d", noTasks: true },
          { skill: "s", evidenceCount: 5, masteryBand: "b1" },
        ],
      },
    ],
  }),
} as unknown as CognitiveMap;

const SKILL_MAP = mapSkills(READ, NOW);

describe("the skill due the longest", () => {
  /** The map with these records of mastered skills, the brief's graph. */
  function dueOn(records: readonly Record<string, unknown>[]) {
    const read = {
      ...READ,
      map: create(GetCognitiveMapResponseSchema, {
        modules: [{ moduleId: M, skills: records.map((r) => ({ masteryBand: "b1", ...r })) }],
      }),
    } as unknown as CognitiveMap;
    return longestDue(read, mapSkills(read, NOW));
  }
  const at = (iso: string) => ({ seconds: BigInt(Date.parse(iso) / 1000), nanos: 0 });

  it("is the one whose review date is the earliest", () => {
    expect(
      dueOn([
        { skill: "c", reviewDate: at("2026-11-20T00:00:00Z") },
        { skill: "e", reviewDate: at("2026-11-02T00:00:00Z") },
        { skill: "a", reviewDate: at("2026-12-31T00:00:00Z") },
      ]),
    ).toBe(full("e"));
  });

  it("is one due with no date first, and of two as long the first on the map", () => {
    expect(
      dueOn([
        { skill: "e", reviewDate: at("2026-11-02T00:00:00Z") },
        { skill: "c", reviewDue: true },
        { skill: "a", reviewDue: true },
      ]),
    ).toBe(full("a"));
  });

  it("is none where no review is due", () => {
    expect(dueOn([{ skill: "a", reviewDate: at("2026-12-31T00:00:00Z") }])).toBeUndefined();
  });
});

describe("an area", () => {
  it("is titled in the screen's language, else by its code", () => {
    expect(areaTitle("logic", "ru")).toBe("Логика и рассуждение");
    expect(areaTitle("logic", "en")).toBe("Logic and reasoning");
    expect(areaTitle("cooking", "en")).toBe("cooking");
  });

  it("bears the shortest initial no other area shares", () => {
    expect(initials(["Logic and reasoning", "Language and speech", "Numbers"])).toEqual([
      "Lo",
      "La",
      "N",
    ]);
  });
});

describe("an area left to learn", () => {
  it("has a skill not mastered with a verdict and tasks, within reach or behind others", () => {
    // Logic: Thirds ready to start; Space: Shapes ready, Mirrors and Tilings locked behind it.
    expect(areaLeft("logic", SKILL_MAP)).toBe(true);
    expect(areaLeft("space", SKILL_MAP)).toBe(true);
  });

  it("has none where all is mastered, needs the tutor, has no verdict or no skill", () => {
    expect(areaLeft("strategy", SKILL_MAP)).toBe(false);
    expect(areaLeft("numbers", SKILL_MAP)).toBe(false);
    expect(areaLeft("language", SKILL_MAP)).toBe(false);
    expect(areaLeft("creativity", SKILL_MAP)).toBe(false);
  });
});

describe("the profile's goal", () => {
  const until = new Date("2027-01-03T12:00:00Z");
  const before = new Date("2026-12-05T12:00:00Z");

  it("is its one area, and the moment its month ends", () => {
    const goal = create(GoalSchema, {
      items: [areaItem("strategy")],
      until: timestampFromDate(until),
    });
    expect(goalOf(goal, before)).toEqual({ area: "strategy", until });
    expect(goalOf(create(GoalSchema, { items: [areaItem("logic")] }), before)).toEqual({
      area: "logic",
      until: null,
    });
  });

  it("is none with no goal, and none of a skill an older goal holds", () => {
    expect(goalOf(undefined, before)).toBeNull();
    expect(goalOf(create(GoalSchema, {}), before)).toBeNull();
    const skill = create(GoalItemSchema, { item: { case: "skill", value: full("a") } });
    expect(goalOf(create(GoalSchema, { items: [skill, areaItem("logic")] }), before)).toBeNull();
    expect(goalOf(create(GoalSchema, { items: [areaItem("")] }), before)).toBeNull();
  });

  it("is none once its month is over, from the moment it ends", () => {
    const goal = create(GoalSchema, {
      items: [areaItem("strategy")],
      until: timestampFromDate(until),
    });
    expect(goalOf(goal, new Date(until.getTime() - 1))).toEqual({ area: "strategy", until });
    expect(goalOf(goal, until)).toBeNull();
    expect(goalOf(goal, new Date("2027-01-05T12:00:00Z"))).toBeNull();
  });

  it("is sent as its area alone, or as none", () => {
    expect(goalItems("logic")).toEqual([areaItem("logic")]);
    expect(goalItems(null)).toEqual([]);
  });
});

describe("the day a goal holds to", () => {
  // Half past noon of 2 January in Auckland is still the night of 1 January in UTC.
  const at = new Date("2027-01-01T23:30:00Z");

  it("is the day of the time zone it is told in", () => {
    expect(goalDay(at, "en", "UTC")).toBe("January 1");
    expect(goalDay(at, "en", "Pacific/Auckland")).toBe("January 2");
    expect(goalDay(at, "ru", "Pacific/Auckland")).toBe("2 января");
  });

  it("is the device's day where no zone is given", () => {
    expect(goalDay(at, "en")).toBe(
      new Intl.DateTimeFormat(["en"], { day: "numeric", month: "long" }).format(at),
    );
  });
});

describe("the goal's ends in the bell", () => {
  const end = (area: string, reason: GoalEndReason, at?: string) =>
    create(GoalEndSchema, {
      area,
      reason,
      ...(at === undefined ? {} : { endedAt: timestampFromDate(new Date(at)) }),
    });

  it("words each reason, and one it does not know as removed, with no month", () => {
    expect(goalEndWords(GoalEndReason.REACHED)).toBe("bell.goal-reached");
    expect(goalEndWords(GoalEndReason.NOTHING_LEFT)).toBe("bell.goal-nothing-left");
    expect(goalEndWords(GoalEndReason.MONTH_OVER)).toBe("bell.goal-month");
    expect(goalEndWords(GoalEndReason.REMOVED)).toBe("bell.goal-removed");
    expect(goalEndWords(GoalEndReason.UNSPECIFIED)).toBe("bell.goal-removed");
    expect(goalEndWords(7 as GoalEndReason)).toBe("bell.goal-removed");
  });

  it("says of a goal with nothing left to do that it was removed and why, never that it was reached", () => {
    const line = (language: "en" | "ru") =>
      WORDS[language].text(goalEndWords(GoalEndReason.NOTHING_LEFT));
    expect(line("en")).toBe("Removed: nothing is left to do");
    expect(line("ru")).toBe("Снята: не осталось занятий");
  });

  it("are a line for each goal by its latest end, the earlier ones under it, the newest line first", () => {
    const numbers = end("numbers", GoalEndReason.REACHED, "2026-11-30T16:05:00Z");
    const creativity = end("creativity", GoalEndReason.NOTHING_LEFT, "2026-11-29T09:12:00Z");
    const numbers3 = end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:42:00Z");
    const numbers2 = end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:40:00Z");
    const logic = end("logic", GoalEndReason.REMOVED, "2026-11-27T18:20:00Z");
    const all = [logic, numbers2, creativity, numbers, numbers3, numbers];
    expect(goalEndGroups(all)).toEqual([
      {
        area: "numbers",
        latest: numbers,
        earlier: [numbers3, numbers2],
        keys: [numbers, numbers3, numbers2].map(goalEndKey),
      },
      { area: "creativity", latest: creativity, earlier: [], keys: [goalEndKey(creativity)] },
      { area: "logic", latest: logic, earlier: [], keys: [goalEndKey(logic)] },
    ]);
    expect(goalEndGroups([])).toEqual([]);
  });

  it("leave out the ends removed, and give a goal removed a line again by an end that came after", () => {
    const numbers = end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:42:00Z");
    const earlier = end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:40:00Z");
    const logic = end("logic", GoalEndReason.REMOVED, "2026-11-27T18:20:00Z");
    const gone = [numbers, earlier].map(goalEndKey);
    expect(goalEndGroups([numbers, earlier, logic], gone).map((goal) => goal.area)).toEqual([
      "logic",
    ]);
    const again = end("numbers", GoalEndReason.REACHED, "2026-12-01T10:00:00Z");
    expect(goalEndGroups([again, numbers, earlier, logic], gone)).toEqual([
      { area: "numbers", latest: again, earlier: [], keys: [goalEndKey(again)] },
      { area: "logic", latest: logic, earlier: [], keys: [goalEndKey(logic)] },
    ]);
  });

  it("are the newest first, each once, none of no area, one with no moment last", () => {
    const space = end("space", GoalEndReason.MONTH_OVER, "2026-11-24T09:00:00Z");
    const numbers = end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z");
    const logic = end("logic", GoalEndReason.REMOVED, "2026-11-27T09:00:00Z");
    const none = end("logic", GoalEndReason.REMOVED);
    expect(
      goalEndsShown([space, none, numbers, logic, end("", GoalEndReason.REACHED), numbers]),
    ).toEqual([numbers, logic, space, none]);
  });

  it("tell, with the goal, whether two readings of a profile hold another goal", () => {
    const goal = create(GoalSchema, {
      items: [{ item: { case: "area", value: "logic" } }],
      until: timestampFromDate(new Date("2027-01-03T12:00:00Z")),
    });
    const removed = end("logic", GoalEndReason.REMOVED, "2026-12-01T09:00:00Z");
    expect(goalState(goal, [])).toBe(goalState(create(GoalSchema, goal), []));
    expect(goalState(goal, [])).not.toBe(goalState(undefined, []));
    expect(goalState(undefined, [removed])).not.toBe(goalState(undefined, []));
    expect(goalState(undefined, [])).toBe(goalState(create(GoalSchema), []));
  });

  it("are named by area, reason and moment, and dated by the device's time zone", () => {
    const late = end("numbers", GoalEndReason.REACHED, "2026-11-30T23:30:00Z");
    expect(goalEndKey(late)).toBe("numbers|1|2026-11-30T23:30:00.000Z");
    expect(goalEndKey(end("numbers", GoalEndReason.REACHED))).toBe("numbers|1|");
    const at = goalEndedAt(late);
    expect(at).not.toBeNull();
    expect(goalDay(at as Date, "en", "UTC")).toBe("November 30");
    expect(goalDay(at as Date, "en", "Asia/Tokyo")).toBe("December 1");
    expect(goalDay(at as Date, "ru", "Asia/Tokyo")).toBe("1 декабря");
    expect(goalMoment(at as Date, "en", "UTC")).toBe("November 30, 11:30 PM");
    expect(goalMoment(at as Date, "ru", "Asia/Tokyo")).toBe("1 декабря, 8:30");
  });
});
