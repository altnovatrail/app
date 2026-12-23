// The counts of a module's skills on its card: by the function ./states of skill-map, the
// six states with a verdict and the two marks, a status the build does not know left out; and the
// skills the choice of a module's task skill offers; a prerequisite with its tasks passed, or with
// no tasks for the profile, opens the skill built on it, though the model has not mastered it, and
// a skill with no tasks is offered shut, mastered or not, and suggested never.
import {
  GetSkillMapResponseSchema,
  NoTasksReason,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { skillStates } from "@altnovatrail/skill-map/states";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import type { ModuleCard } from "./modules.ts";
import {
  countsOf,
  doneOf,
  dotsOf,
  judged,
  moduleTasksOf,
  noTasksOf,
  picksOf,
  ringShare,
  type SkillStatus,
  skillCounts,
  tasksDoneOf,
  tileTasksOf,
  whyNoTasks,
} from "./states.ts";

describe("the states of a module's skills", () => {
  it("counts each state and mark, and leaves out one the build does not know", () => {
    const counts = countsOf(
      new Map<string, SkillStatus>([
        ["a", "mastered"],
        ["b", "mastered"],
        ["c", "locked"],
        ["d", "not-assessed"],
        ["e", "sleeping" as SkillStatus],
        ["f", "no-tasks"],
        ["g", "needs-tutor"],
      ]),
    );
    expect(counts).toEqual({
      mastered: 2,
      "time-to-review": 0,
      "in-progress": 0,
      "ready-to-start": 0,
      locked: 1,
      "needs-tutor": 1,
      "no-tasks": 1,
      "not-assessed": 1,
    });
    expect(judged(counts)).toBe(5);
  });

  it("takes the state of each skill from skill-map's rule, on the graph and the answer", () => {
    const counts = skillCounts(
      {
        skills: {
          a: { title: "A", assessability: "verdict" },
          b: { title: "B", assessability: "verdict", prerequisites: ["a"] },
          c: { title: "C", assessability: "none" },
        },
      } as Parameters<typeof skillCounts>[0],
      create(GetSkillMapResponseSchema, {
        packageDigest: "d",
        skills: [{ skill: "a" }, { skill: "b" }],
      }),
      new Date("2026-11-17T12:00:00Z"),
    );
    expect(counts["ready-to-start"]).toBe(1);
    expect(counts.locked).toBe(1);
    expect(counts["not-assessed"]).toBe(1);
  });

  describe("a prerequisite the model has not mastered, with its tasks passed or not", () => {
    const graph = {
      skills: {
        "count-objects": { title: "Count objects", assessability: "verdict" },
        "posts-and-gaps": {
          title: "Posts and gaps",
          assessability: "verdict",
          prerequisites: ["count-objects"],
        },
      },
    } as Parameters<typeof skillStates>[0];
    const statuses = (tasksPassed: boolean) =>
      skillStates(
        graph,
        create(GetSkillMapResponseSchema, {
          packageDigest: "d",
          skills: [
            { skill: "count-objects", evidenceCount: 43, tasksPassed },
            { skill: "posts-and-gaps" },
          ],
        }),
        new Date("2026-12-01T12:00:00Z"),
      );

    it("opens the skill built on it once its tasks are passed, the prerequisite still in progress", () => {
      const passed = statuses(true);
      expect(passed.get("posts-and-gaps")).toBe("ready-to-start");
      expect(passed.get("count-objects")).toBe("in-progress");
      const picks = picksOf("m", graph, passed, {});
      expect(picks.suggested.map((pick) => [pick.title, pick.status])).toEqual([
        ["Count objects", "in-progress"],
        ["Posts and gaps", "ready-to-start"],
      ]);
    });

    it("keeps it locked while they are not", () => {
      expect(statuses(false).get("posts-and-gaps")).toBe("locked");
    });
  });

  describe("a skill the deployment gives the profile no task of", () => {
    const graph = {
      skills: {
        "count-objects": { title: "Count objects", assessability: "verdict" },
        "posts-and-gaps": {
          title: "Posts and gaps",
          assessability: "verdict",
          prerequisites: ["count-objects"],
        },
        "taking-turns": {
          title: "Taking turns",
          assessability: "verdict",
          prerequisites: ["posts-and-gaps"],
        },
      },
    } as Parameters<typeof skillStates>[0];
    const skillMap = create(GetSkillMapResponseSchema, {
      packageDigest: "d",
      skills: [
        { skill: "count-objects", masteryBand: "b2", evidenceCount: 20, noTasks: true },
        { skill: "posts-and-gaps", noTasks: true, noTasksReason: NoTasksReason.NONE_FITS },
        { skill: "taking-turns" },
      ],
    });
    const statuses = skillStates(graph, skillMap, new Date("2026-12-01T12:00:00Z"));

    it("says why api named, and takes none named for the tutor's, as an older api meant it", () => {
      expect(whyNoTasks(NoTasksReason.NEEDS_AI)).toBe("needs-tutor");
      expect(whyNoTasks(NoTasksReason.UNSPECIFIED)).toBe("needs-tutor");
      expect(whyNoTasks(NoTasksReason.NONE_FITS)).toBe("no-tasks");
      // One this build does not know promises no tutor.
      expect(whyNoTasks(9 as NoTasksReason)).toBe("no-tasks");
    });

    it("has no tasks, and the skill built on it is ready to start", () => {
      expect([...statuses]).toEqual([
        ["count-objects", "mastered"],
        ["posts-and-gaps", "no-tasks"],
        ["taking-turns", "ready-to-start"],
      ]);
      expect(dotsOf(graph, statuses, {}).flatMap((t) => t.dots.map((dot) => dot.status))).toEqual([
        "mastered",
        "no-tasks",
        "ready-to-start",
      ]);
    });

    it("is taken, as skill-map takes it, of a skill with a verdict by its first record", () => {
      const more = {
        skills: { ...graph.skills, drawing: { title: "Drawing", assessability: "none" } },
      } as Parameters<typeof skillStates>[0];
      const answer = create(GetSkillMapResponseSchema, {
        packageDigest: "d",
        skills: [
          { skill: "taking-turns" },
          { skill: "taking-turns", noTasks: true },
          { skill: "drawing", noTasks: true },
          { skill: "posts-and-gaps", noTasks: true },
        ],
      });
      expect([...noTasksOf(more, answer)]).toEqual([["posts-and-gaps", "needs-tutor"]]);
    });

    it("is offered shut, mastered or not, and never suggested", () => {
      const noTasks = noTasksOf(graph, skillMap);
      expect([...noTasks]).toEqual([
        ["count-objects", "needs-tutor"],
        ["posts-and-gaps", "no-tasks"],
      ]);
      const picks = picksOf(
        "m",
        graph,
        statuses,
        { "count-objects": 1, "posts-and-gaps": 2 },
        noTasks,
      );
      expect(picks.suggested.map((pick) => pick.title)).toEqual(["Taking turns"]);
      expect(picks.tiers.flatMap((tier) => tier.skills)).toEqual([
        {
          skill: "m/skill/count-objects",
          title: "Count objects",
          status: "mastered",
          noTasks: "needs-tutor",
        },
        {
          skill: "m/skill/posts-and-gaps",
          title: "Posts and gaps",
          status: "no-tasks",
          noTasks: "no-tasks",
        },
        { skill: "m/skill/taking-turns", title: "Taking turns", status: "ready-to-start" },
      ]);
    });
  });
});

describe("the skills the choice of a module's task skill offers", () => {
  const graph = {
    tiers: ["Warm-up"],
    skills: {
      a: { title: "A", assessability: "verdict" },
      b: { title: "B", assessability: "verdict" },
      c: { title: "C", assessability: "verdict" },
      d: { title: "D", assessability: "none" },
      e: { title: "E", assessability: "verdict" },
    },
  } as unknown as Parameters<typeof picksOf>[1];
  const statuses = new Map<string, SkillStatus>([
    ["a", "mastered"],
    ["b", "ready-to-start"],
    ["c", "in-progress"],
    ["d", "not-assessed"],
    ["e", "time-to-review"],
  ]);
  const full = (id: string) => `m/skill/${id}`;

  it("suggests three: due for review, then begun, then ready to start", () => {
    const picks = picksOf("m", graph, statuses, { a: 1, b: 1, c: 2, d: 2, e: 3 });
    expect(picks.suggested.map((pick) => pick.skill)).toEqual([full("e"), full("c"), full("b")]);
    expect(picks.suggested[0]).toEqual({ skill: full("e"), title: "E", status: "time-to-review" });
  });

  it("groups every skill by its tier, named where the graph names it, one with none last", () => {
    const picks = picksOf("m", graph, statuses, { a: 1, b: 1, c: 2, e: 2 });
    expect(picks.tiers.map((tier) => [tier.name, tier.skills.map((pick) => pick.title)])).toEqual([
      ["Warm-up", ["A", "B"]],
      [undefined, ["C", "E"]],
      [undefined, ["D"]],
    ]);
  });
});

describe("the skills in the order of their cells", () => {
  it("groups them by tier, named as the graph names its tiers, those without one last", () => {
    const graph = {
      tiers: ["Foundations", "Rules"],
      skills: { a: { title: "A" }, b: { title: "B" }, c: { title: "C" }, d: { title: "D" } },
    } as unknown as Parameters<typeof dotsOf>[0];
    const statuses = new Map<string, SkillStatus>([
      ["a", "locked"],
      ["b", "mastered"],
      ["gone", "not-assessed"],
      ["c", "time-to-review"],
      ["d", "in-progress"],
      ["odd", "unknown" as SkillStatus],
    ]);
    const tiers = { a: 2, b: 1, c: 2, d: 3 };
    expect(dotsOf(graph, statuses, tiers)).toEqual([
      { tier: 1, name: "Foundations", dots: [{ title: "B", status: "mastered" }] },
      {
        tier: 2,
        name: "Rules",
        dots: [
          { title: "A", status: "locked" },
          { title: "C", status: "time-to-review" },
        ],
      },
      // The format names fewer tiers than it numbers: this one goes by its number.
      { tier: 3, dots: [{ title: "D", status: "in-progress" }] },
      { dots: [{ title: "gone", status: "not-assessed" }] },
    ]);
  });

  it("takes a skill's tasks done from its first record: the pool of a task at least, and no more attempts than it holds", () => {
    const answer = create(GetSkillMapResponseSchema, {
      packageDigest: "d",
      skills: [
        { skill: "a", poolTasks: 8, solvedTasks: 3 },
        { skill: "a", poolTasks: 2, solvedTasks: 2 },
        // More attempts than the pool holds, as a pool that has shrunk since, and fewer than none.
        { skill: "b", poolTasks: 4, solvedTasks: 9 },
        { skill: "c", poolTasks: 5, solvedTasks: -1 },
        // An empty pool, and the answer of an api that counts none.
        { skill: "d", noTasks: true },
        { skill: "e" },
      ],
    });
    expect([...tasksDoneOf(answer)]).toEqual([
      ["a", { done: 3, all: 8 }],
      ["b", { done: 4, all: 4 }],
      ["c", { done: 0, all: 5 }],
    ]);
  });

  it("gives a cell its skill's tasks done in a state that counts them, and none to a mark or a skill with no tasks", () => {
    const graph = {
      skills: { a: { title: "A" }, b: { title: "B" }, c: { title: "C" }, d: { title: "D" } },
    } as unknown as Parameters<typeof dotsOf>[0];
    const statuses = new Map<string, SkillStatus>([
      ["a", "in-progress"],
      ["b", "locked"],
      ["c", "not-assessed"],
      ["d", "no-tasks"],
    ]);
    const tasks = new Map(["a", "c", "d"].map((id) => [id, { done: 1, all: 4 }] as const));
    expect(dotsOf(graph, statuses, {}, tasks)).toEqual([
      {
        dots: [
          { title: "A", status: "in-progress", tasks: { done: 1, all: 4 } },
          // No pool named for it: no count.
          { title: "B", status: "locked" },
          { title: "C", status: "not-assessed" },
          { title: "D", status: "no-tasks" },
        ],
      },
    ]);
  });

  it("counts a tier's mastered, those to review among them, of those with a verdict", () => {
    expect(
      doneOf([
        { title: "A", status: "mastered" },
        { title: "B", status: "time-to-review" },
        { title: "C", status: "locked" },
        { title: "D", status: "not-assessed" },
      ]),
    ).toEqual({ done: 2, judged: 3 });
  });
});

describe("the tasks the tile of a module's tasks counts", () => {
  it("takes the module's pool from the answer, each task once, no more done than it holds, none when empty", () => {
    const of = (poolTasks: number, solvedTasks: number) =>
      moduleTasksOf(
        create(GetSkillMapResponseSchema, { packageDigest: "d", poolTasks, solvedTasks }),
      );
    expect(of(186, 14)).toEqual({ done: 14, all: 186 });
    expect(of(8, 9)).toEqual({ done: 8, all: 8 });
    expect(of(8, -1)).toEqual({ done: 0, all: 8 });
    // An empty pool, and the answer of an api that does not count it.
    expect(of(0, 0)).toBeUndefined();
    expect(moduleTasksOf(create(GetSkillMapResponseSchema, {}))).toBeUndefined();
  });

  const M = "example/number-puzzles";
  const CARD: ModuleCard = {
    moduleId: M,
    title: "M",
    tasks: { done: 14, all: 186 },
    skillTasks: new Map([["pairs", { done: 2, all: 8 }]]),
  };

  it("counts the learner's own skill by its pool, and the module's while the tutor chooses", () => {
    expect(tileTasksOf({ ...CARD, taskSkill: `${M}/skill/pairs` })).toEqual({
      tasks: { done: 2, all: 8 },
      scope: "skill",
    });
    expect(tileTasksOf(CARD)).toEqual({ tasks: { done: 14, all: 186 }, scope: "module" });
  });

  it("counts none for an own skill with no pool, a module with none, one on the sheet, or before its map", () => {
    expect(tileTasksOf({ ...CARD, taskSkill: `${M}/skill/unpooled` })).toBeUndefined();
    const { tasks: _, ...empty } = CARD;
    expect(tileTasksOf(empty)).toBeUndefined();
    expect(tileTasksOf({ ...CARD, sheet: true })).toBeUndefined();
    expect(tileTasksOf({ ...CARD, sheet: true, taskSkill: `${M}/skill/pairs` })).toBeUndefined();
    expect(tileTasksOf({ moduleId: M, title: "M", taskSkill: `${M}/skill/pairs` })).toBeUndefined();
  });
});

describe("the share a tile's ring shows", () => {
  it("rounds down to whole percent, at least 1 once any is done and 100 only once all are", () => {
    expect(ringShare(118, 650)).toBe(18);
    expect(ringShare(34, 613)).toBe(5);
    expect(ringShare(1, 613)).toBe(1);
    expect(ringShare(612, 613)).toBe(99);
    expect(ringShare(613, 613)).toBe(100);
    expect(ringShare(1, 1)).toBe(100);
    expect(ringShare(0, 1)).toBe(0);
  });

  it("shows none of an empty pool, and no more than all", () => {
    expect(ringShare(0, 0)).toBe(0);
    expect(ringShare(3, 0)).toBe(0);
    expect(ringShare(9, 8)).toBe(100);
  });
});
