// The counts of a module's skills on its card: by the function ./states of skill-map, the
// six states with a verdict and the two marks, a status the build does not know left out; and the
// skills the choice of a module's task skill offers; a prerequisite with its tasks passed, or with
// no tasks for the profile, opens the skill built on it, though the model has not mastered it, and
// a skill with no tasks is offered shut, mastered or not, and suggested never.
import { GetSkillMapResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { skillStates } from "@altnovatrail/skill-map/states";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import {
  countsOf,
  doneOf,
  dotsOf,
  judged,
  noTasksOf,
  picksOf,
  type SkillStatus,
  skillCounts,
  tasksDoneOf,
} from "./states.ts";

describe("the states of a module's skills", () => {
  it("counts each state and mark, and leaves out one the build does not know", () => {
    const counts = countsOf(
      new Map<string, SkillStatus>([
        ["a", "mastered"],
        ["b", "mastered"],
        ["c", "locked"],
        ["d", "feedback-by-criteria"],
        ["e", "sleeping" as SkillStatus],
        ["f", "no-tasks"],
      ]),
    );
    expect(counts).toEqual({
      mastered: 2,
      "time-to-review": 0,
      "in-progress": 0,
      "ready-to-start": 0,
      locked: 1,
      "no-tasks": 1,
      "feedback-by-criteria": 1,
      "not-assessed": 0,
    });
    expect(judged(counts)).toBe(4);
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
        { skill: "posts-and-gaps", noTasks: true },
        { skill: "taking-turns" },
      ],
    });
    const statuses = skillStates(graph, skillMap, new Date("2026-12-01T12:00:00Z"));

    it("needs the tutor, and the skill built on it is ready to start", () => {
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
        skills: { ...graph.skills, essay: { title: "Essay", assessability: "rubric" } },
      } as Parameters<typeof skillStates>[0];
      const answer = create(GetSkillMapResponseSchema, {
        packageDigest: "d",
        skills: [
          { skill: "taking-turns" },
          { skill: "taking-turns", noTasks: true },
          { skill: "essay", noTasks: true },
          { skill: "posts-and-gaps", noTasks: true },
        ],
      });
      expect([...noTasksOf(more, answer)]).toEqual(["posts-and-gaps"]);
    });

    it("is offered shut, mastered or not, and never suggested", () => {
      const noTasks = noTasksOf(graph, skillMap);
      expect([...noTasks]).toEqual(["count-objects", "posts-and-gaps"]);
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
          noTasks: true,
        },
        {
          skill: "m/skill/posts-and-gaps",
          title: "Posts and gaps",
          status: "no-tasks",
          noTasks: true,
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
      d: { title: "D", assessability: "rubric" },
      e: { title: "E", assessability: "verdict" },
    },
  } as unknown as Parameters<typeof picksOf>[1];
  const statuses = new Map<string, SkillStatus>([
    ["a", "mastered"],
    ["b", "ready-to-start"],
    ["c", "in-progress"],
    ["d", "feedback-by-criteria"],
    ["e", "time-to-review"],
  ]);
  const full = (id: string) => `m/skill/${id}`;

  it("suggests three: due for review, then begun, then ready to start, then with a rubric", () => {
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
        { skill: "a", poolTasks: 8, attemptedTasks: 3 },
        { skill: "a", poolTasks: 2, attemptedTasks: 2 },
        // More attempts than the pool holds, as a pool that has shrunk since, and fewer than none.
        { skill: "b", poolTasks: 4, attemptedTasks: 9 },
        { skill: "c", poolTasks: 5, attemptedTasks: -1 },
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
      ["c", "feedback-by-criteria"],
      ["d", "no-tasks"],
    ]);
    const tasks = new Map(["a", "c", "d"].map((id) => [id, { done: 1, all: 4 }] as const));
    expect(dotsOf(graph, statuses, {}, tasks)).toEqual([
      {
        dots: [
          { title: "A", status: "in-progress", tasks: { done: 1, all: 4 } },
          // No pool named for it: no count.
          { title: "B", status: "locked" },
          { title: "C", status: "feedback-by-criteria" },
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
        { title: "D", status: "feedback-by-criteria" },
      ]),
    ).toEqual({ done: 2, judged: 3 });
  });
});
