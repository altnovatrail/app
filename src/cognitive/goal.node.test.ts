// The goal's rules without the DOM: area titles and initials, the items' views and why an item
// leads to no skill now, the skills a goal may take with their steps, the examples and the search.
import { GetCognitiveMapResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import {
  areaItem,
  areaTitle,
  examples,
  goalViews,
  initials,
  longestDue,
  mapSkills,
  offers,
  sameGoal,
  search,
  skillItem,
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
const OFFERS = offers(READ, SKILL_MAP, NOW);
const titles = (list: readonly { readonly skill: { readonly title: string } }[]) =>
  list.map((offer) => offer.skill.title);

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

describe("the goal's items", () => {
  it("are the same goal only with the same items in the same order", () => {
    expect(sameGoal([areaItem("logic")], [areaItem("logic")])).toBe(true);
    expect(
      sameGoal([areaItem("logic"), areaItem("space")], [areaItem("space"), areaItem("logic")]),
    ).toBe(false);
    expect(sameGoal([areaItem("logic")], [skillItem("logic")])).toBe(false);
  });

  it("say how far each is, or why it leads to no skill now", () => {
    const views = goalViews(
      READ,
      [areaItem("logic"), skillItem(full("g")), areaItem("numbers")],
      SKILL_MAP,
      NOW,
    );
    expect(views).toMatchObject([
      { kind: "area", code: "logic", mastered: 1, graded: 2, none: null },
      { kind: "skill", skill: full("g"), steps: 3, none: null },
      { kind: "area", code: "numbers", none: "needs-tutor" },
    ]);
    const more = goalViews(
      READ,
      [skillItem(full("a")), areaItem("strategy"), skillItem(full("d"))],
      SKILL_MAP,
      NOW,
    );
    expect(more.map((view) => view.none)).toEqual(["mastered", "all-mastered", "needs-tutor"]);
    const away = goalViews(READ, [areaItem("creativity"), skillItem(full("gone"))], SKILL_MAP, NOW);
    expect(away.map((view) => view.none)).toEqual(["out-of-reach", "out-of-reach"]);
  });
});

describe("the skills a goal may take", () => {
  it("are those not mastered with tasks and a verdict, with the steps of their paths", () => {
    expect(OFFERS.map((offer) => [offer.skill.title, offer.steps])).toEqual([
      ["Thirds", 1],
      ["Shapes", 1],
      ["Mirrors", 2],
      ["Tilings", 3],
    ]);
  });

  it("give as examples those two steps away or more, none of the draft or its areas", () => {
    expect(titles(examples(OFFERS, []))).toEqual(["Mirrors", "Tilings"]);
    expect(titles(examples(OFFERS, [skillItem(full("f"))]))).toEqual(["Tilings"]);
    expect(examples(OFFERS, [areaItem("space")])).toEqual([]);
  });

  it("are found by their titles, case aside, the nearest first", () => {
    const found = search("I", OFFERS, SKILL_MAP, []);
    expect(found.found).toBe("found");
    expect(titles(found.offers)).toEqual(["Thirds", "Mirrors", "Tilings"]);
  });

  it("say why a skill found is not offered", () => {
    const why = (query: string, draft = [skillItem(full("f"))]) =>
      search(query, OFFERS, SKILL_MAP, draft).found;
    expect(why("mirrors")).toBe("in-goal");
    expect(why("counting")).toBe("mastered");
    expect(why("weighing")).toBe("needs-tutor");
    expect(why("story")).toBe("by-criteria");
    expect(why("zebra")).toBe("nothing");
  });
});
