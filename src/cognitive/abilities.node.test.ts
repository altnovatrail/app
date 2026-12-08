// The profile of abilities without the DOM: the pairs added up by their tasks and rounded half up,
// the steps at their thresholds and the bar of them, few data, a new ability, the one tag of a row, the rows' order,
// the filter's choice, the skills of an ability's sheet, and what its window offers for the goal.
import {
  AbilityTrapSchema,
  type ModuleAbility,
  ModuleAbilitySchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import {
  barOf,
  chosenOf,
  goalChoice,
  halfUp,
  moduleTasks,
  PROFILE,
  profileOf,
  STEPS,
  skillsOf,
  stepOf,
  toggled,
} from "./abilities.ts";
import type { MapSkill } from "./goal.ts";

const A = "example/a";
const B = "example/b";
const C = "example/c";

function pair(init: MessageInitShape<typeof ModuleAbilitySchema>): ModuleAbility {
  return create(ModuleAbilitySchema, init);
}

/** A pair with a level, its band 5 either way, and a level at the window's start. */
function steady(area: string, moduleId: string, level: number, tasks: number): ModuleAbility {
  return pair({
    area,
    moduleId,
    level,
    levelLow: level - 5,
    levelHigh: level + 5,
    taskCount: tasks,
    windowStartLevel: level - 10,
    windowStartTaskCount: tasks,
  });
}

describe("the numbers", () => {
  it("rounds half up, as api does, on whole numbers", () => {
    expect(halfUp(149, 2)).toBe(75);
    expect(halfUp(150, 4)).toBe(38);
    expect(halfUp(7, 3)).toBe(2);
    expect(halfUp(5, 3)).toBe(2);
  });

  it("steps a level at 80, 65 and 50", () => {
    expect([100, 80, 79, 65, 64, 50, 49, 0].map(stepOf)).toEqual([
      "mastery",
      "mastery",
      "good",
      "good",
      "foundation",
      "foundation",
      "beginning",
      "beginning",
    ]);
    expect(STEPS.map((each) => [each.from, each.to])).toEqual([
      [0, 50],
      [50, 65],
      [65, 80],
      [80, 100],
    ]);
  });
});

describe("barOf", () => {
  /** The segments rounded to a tenth of a percent, and the end. */
  const bar = (level: number, start: number | null) => {
    const { segments, end } = barOf(
      profileOf(
        [
          pair({
            area: "logic",
            moduleId: A,
            level,
            taskCount: 30,
            ...(start === null ? {} : { windowStartLevel: start }),
            windowStartTaskCount: start === null ? 0 : 30,
          }),
        ],
        null,
        null,
      ).rows[0] as Parameters<typeof barOf>[0],
    );
    return {
      segments: segments.map(({ fill, end }) => [
        Math.round(fill * 10) / 10,
        Math.round(end * 10) / 10,
      ]),
      end,
    };
  };

  it("fills each step by its own share, with no end for a new ability", () => {
    expect(bar(33, null)).toEqual({
      segments: [
        [66, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      end: null,
    });
    expect(bar(90, null).segments).toEqual([
      [100, 0],
      [100, 0],
      [100, 0],
      [50, 0],
    ]);
  });

  it("ends green from the level at the window's start to the level, across the steps", () => {
    expect(bar(75, 64)).toEqual({
      segments: [
        [100, 0],
        [93.3, 6.7],
        [0, 66.7],
        [0, 0],
      ],
      end: "up",
    });
  });

  it("ends red from the level to the level at the window's start", () => {
    expect(bar(52, 58)).toEqual({
      segments: [
        [100, 0],
        [13.3, 40],
        [0, 0],
        [0, 0],
      ],
      end: "down",
    });
  });

  it("draws no end for a change below 2", () => {
    expect(bar(60, 59)).toEqual({
      segments: [
        [100, 0],
        [66.7, 0],
        [0, 0],
        [0, 0],
      ],
      end: null,
    });
  });
});

describe("profileOf", () => {
  it("adds up the modules chosen by their tasks: the level, the window's start by its own tasks", () => {
    const pairs = [
      pair({
        area: "logic",
        moduleId: A,
        taskCount: 70,
        level: 74,
        levelLow: 70,
        levelHigh: 78,
        windowStartLevel: 64,
        windowStartTaskCount: 50,
        masteredSkills: 5,
        skillCount: 13,
        firstTryTasks: 55,
        hintedTasks: 8,
      }),
      pair({
        area: "logic",
        moduleId: B,
        taskCount: 18,
        level: 81,
        levelLow: 70,
        levelHigh: 92,
        windowStartTaskCount: 0,
        masteredSkills: 3,
        skillCount: 6,
        firstTryTasks: 15,
        hintedTasks: 2,
      }),
    ];
    const [row] = profileOf(pairs, null, null).rows;
    // (74·70 + 81·18) / 88 = 75.43, Good; 64 at the window's start, Foundation.
    expect(row).toMatchObject({
      area: "logic",
      level: 75,
      start: 64,
      tasks: 88,
      mastered: 8,
      skills: 19,
      firstTry: 80,
      hinted: 11,
      parts: [
        { moduleId: A, tasks: 70, level: 74, pale: false },
        { moduleId: B, tasks: 18, level: 81, pale: false },
      ],
      change: { kind: "up", by: 11, newStep: true },
    });
  });

  it("leaves out a module with no level from the level, and one with no task from the parts", () => {
    const pairs = [
      pair({ area: "space", moduleId: A, taskCount: 14, level: 52, windowStartTaskCount: 0 }),
      pair({ area: "space", moduleId: B, taskCount: 6 }),
      pair({ area: "space", moduleId: C, taskCount: 0 }),
    ];
    const [row] = profileOf(pairs, null, null).rows;
    expect(row?.level).toBe(52);
    expect(row?.tasks).toBe(20);
    expect(row?.parts.map((part) => [part.moduleId, part.level, part.pale])).toEqual([
      [A, 52, true],
      [B, null, true],
    ]);
    expect(row?.start).toBeNull();
    expect(row?.change).toEqual({ kind: "first" });
  });

  it("takes an area with no task, or no level, in the modules chosen off the rows, naming it nowhere", () => {
    const pairs = [
      steady("logic", A, 70, 30),
      pair({ area: "numbers", moduleId: A, taskCount: 0 }),
      pair({ area: "space", moduleId: B, taskCount: 4 }),
      steady("strategy", B, 60, 25),
    ];
    const all = profileOf(pairs, null, null);
    expect(all.rows.map((row) => row.area)).toEqual(["logic", "strategy"]);
    const one = profileOf(pairs, [A], null);
    expect(one.rows.map((row) => row.area)).toEqual(["logic"]);
    expect([one.tasks, one.all, one.chosen]).toEqual([30, false, [A]]);
  });

  it("puts the highest level first, a tie in the answer's order", () => {
    const pairs = [
      steady("logic", A, 60, 30),
      steady("numbers", A, 82, 30),
      steady("space", A, 60, 30),
      steady("strategy", A, 90, 30),
    ];
    expect(profileOf(pairs, null, null).rows.map((row) => row.area)).toEqual([
      "strategy",
      "numbers",
      "logic",
      "space",
    ]);
  });

  it("words few data below 20 tasks, and a new ability with no level at the window's start", () => {
    const pairs = [
      steady("logic", A, 80, 19),
      steady("numbers", A, 70, 20),
      pair({ area: "space", moduleId: A, level: 50, taskCount: 40, windowStartTaskCount: 0 }),
    ];
    const tags = profileOf(pairs, null, null).rows.map((row) => [row.area, row.tag]);
    expect(tags).toEqual([
      ["logic", "few"],
      ["numbers", null],
      ["space", "new"],
    ]);
  });

  it("tags the strength and the room to grow among two rows or more with enough tasks, a tie to the first", () => {
    const pairs = [
      steady("logic", A, 75, 88),
      steady("numbers", A, 82, 97),
      steady("space", A, 64, 54),
      steady("strategy", A, 64, 40),
      steady("creativity", A, 90, 10),
    ];
    expect(profileOf(pairs, null, null).rows.map((row) => [row.area, row.tag])).toEqual([
      ["creativity", "few"],
      ["numbers", "strength"],
      ["logic", null],
      ["space", "room"],
      ["strategy", null],
    ]);
  });

  it("tags neither with one row alone with enough tasks", () => {
    const pairs = [steady("logic", A, 81, 30), steady("numbers", A, 70, 10)];
    expect(profileOf(pairs, null, null).rows.map((row) => row.tag)).toEqual([null, "few"]);
  });

  it("puts the goal's star first of every tag, and counts its row among the rest", () => {
    const pairs = [
      steady("logic", A, 75, 88),
      steady("numbers", A, 82, 97),
      steady("space", A, 64, 54),
      steady("strategy", A, 58, 10),
    ];
    expect(profileOf(pairs, null, "strategy").rows.map((row) => [row.area, row.tag])).toEqual([
      ["numbers", "strength"],
      ["logic", null],
      ["space", "room"],
      ["strategy", "goal"],
    ]);
    expect(profileOf(pairs, null, "numbers").rows[0]?.tag).toBe("goal");
  });

  it("tells a change below 2 as none, a rise to another step as a new step", () => {
    const at = (start: number) =>
      profileOf(
        [
          pair({
            area: "logic",
            moduleId: A,
            level: 60,
            taskCount: 30,
            windowStartLevel: start,
            windowStartTaskCount: 20,
          }),
        ],
        null,
        null,
      ).rows[0]?.change;
    expect(at(59)).toEqual({ kind: "same" });
    expect(at(61)).toEqual({ kind: "same" });
    expect(at(58)).toEqual({ kind: "up", by: 2, newStep: false });
    expect(at(50)).toEqual({ kind: "up", by: 10, newStep: false });
    expect(at(49)).toEqual({ kind: "up", by: 11, newStep: true });
    expect(at(62)).toEqual({ kind: "down", by: 2 });
    expect(at(70)).toEqual({ kind: "down", by: 10 });
  });

  it("picks the strongest by its level and the hardest by its misses over the modules, a tie to the first", () => {
    const trap = create(AbilityTrapSchema, {
      trap: "example/b/trap/x",
      description: "counts one too many",
    });
    const pairs = [
      pair({
        ...steady("logic", A, 70, 30),
        strongestSkill: `${A}/skill/if`,
        strongestLevel: 90,
        hardestSkill: `${A}/skill/truth`,
        hardestMissed: 7,
      }),
      pair({
        ...steady("logic", B, 70, 30),
        strongestSkill: `${B}/skill/and`,
        strongestLevel: 90,
        hardestSkill: `${B}/skill/nested`,
        hardestMissed: 9,
        hardestTrap: trap,
      }),
      pair({ ...steady("logic", C, 70, 30) }),
    ];
    const [row] = profileOf(pairs, null, null).rows;
    expect(row?.strongest).toBe(`${A}/skill/if`);
    expect(row?.hardest).toMatchObject({ skill: `${B}/skill/nested`, trap });
    const [none] = profileOf(pairs, [C], null).rows;
    expect([none?.strongest, none?.hardest]).toEqual([null, null]);
  });
});

describe("the filter", () => {
  const modules = [A, B, C];

  it("keeps the modules kept that are still there, all where none is", () => {
    expect(chosenOf([C, "example/gone"], modules)).toEqual([C]);
    expect(chosenOf(["example/gone"], modules)).toEqual(modules);
    expect(chosenOf(null, modules)).toEqual(modules);
  });

  it("chooses a module alone from all, then adds and takes, the last staying, all of them all", () => {
    const at = (chosen: string[]) => ({ modules, chosen, all: chosen.length === 3 });
    expect(toggled(at(modules), B)).toEqual([B]);
    expect(toggled(at([B]), C)).toEqual([B, C]);
    expect(toggled(at([B, C]), B)).toEqual([C]);
    expect(toggled(at([C]), C)).toEqual([C]);
    expect(toggled(at([B, C]), A)).toBeNull();
  });

  it("counts a module's tasks over every area", () => {
    const pairs = [
      steady("logic", A, 70, 30),
      steady("space", A, 70, 12),
      steady("logic", B, 1, 5),
    ];
    expect(moduleTasks(pairs, A)).toBe(42);
    expect(moduleTasks(pairs, C)).toBe(0);
  });
});

describe("skillsOf", () => {
  const skill = (
    moduleId: string,
    id: string,
    area: string,
    status: MapSkill["status"],
  ): [string, MapSkill] => [
    `${moduleId}/skill/${id}`,
    {
      skill: `${moduleId}/skill/${id}`,
      moduleId,
      moduleTitle: moduleId,
      title: id,
      area,
      status,
      tier: 1,
    },
  ];

  it("lists by module chosen the area's skills with a verdict, with api's counts", () => {
    const skills = new Map([
      skill(A, "if", "logic", "mastered"),
      skill(A, "essay", "logic", "feedback-by-criteria"),
      skill(A, "count", "numbers", "mastered"),
      skill(B, "and", "logic", "in-progress"),
      skill(C, "or", "logic", "locked"),
    ]);
    const pairs = [
      pair({ area: "logic", moduleId: A, masteredSkills: 1, skillCount: 1 }),
      pair({ area: "logic", moduleId: B, masteredSkills: 0, skillCount: 1 }),
    ];
    expect(skillsOf(pairs, [A, C], "logic", skills)).toEqual([
      {
        moduleId: A,
        mastered: 1,
        skills: 1,
        list: [{ skill: `${A}/skill/if`, title: "if", status: "mastered" }],
      },
    ]);
  });
});

describe("the goal's button of an ability's window", () => {
  const left = new Map<string, MapSkill>([
    [
      `${A}/skill/if`,
      {
        skill: `${A}/skill/if`,
        moduleId: A,
        moduleTitle: A,
        title: "if",
        area: "logic",
        status: "locked",
        tier: 1,
      },
    ],
  ]);
  /** The window of Logic over every module, its level and tasks in two modules of one. */
  const of = (level: number, tasks: number, goal: string | null = null, skills = left) =>
    goalChoice(
      "logic",
      goal,
      profileOf([steady("logic", A, level, tasks - 1), steady("logic", B, level, 1)], null, goal),
      skills,
    );

  it("removes the goal on its own ability, and sets it, or in place of another", () => {
    expect(of(90, 40, "logic")).toBe("remove");
    expect(of(60, 40)).toBe("set");
    expect(of(60, 40, "space")).toBe("instead");
  });

  it("has no star from 80 with 20 tasks over every module, the goal ending at once", () => {
    expect(of(80, 20)).toBe("mastery");
    expect(of(79, 20)).toBe("set");
    expect(of(80, 19)).toBe("set");
  });

  it("judges by every module, not by those the filter keeps", () => {
    // Over A alone Logic is 90 on 19 tasks: few data. Over A and B, 20 tasks at 85.
    const pairs = [steady("logic", A, 90, 19), steady("logic", B, 0, 1)];
    expect(profileOf(pairs, [A], null).rows[0]?.tasks).toBe(19);
    expect(goalChoice("logic", null, profileOf(pairs, null, null), left)).toBe("mastery");
  });

  it("has no star where the map has no skill of the ability left to learn", () => {
    expect(of(60, 40, null, new Map())).toBe("none-left");
    expect(of(60, 40, "space", new Map())).toBe("none-left");
  });
});

it("keeps the thresholds the profile steps its levels by", () => {
  expect(PROFILE).toMatchObject({ mastery: 80, good: 65, foundation: 50, fewTasks: 20, change: 2 });
});
