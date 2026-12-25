// How a task began, in Node: the goal's area a choice names, the words of its sign, the same
// whatever the goal is since, none for an older goal's skill, and the tab's note of each attempt's
// beginning.
import {
  EngineChoiceSchema,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { areaItem } from "../cognitive/goal.ts";
import { WORDS } from "../i18n/words.ts";
import { attemptGoalOf, goalSign, noteOrigin, onwardOf, originOf } from "./origin.ts";

const SKILL = "example/olympiad/skill/truth-and-lies";

describe("the goal a choice names", () => {
  it("is an area by its code, and none for a choice of none or of a skill", () => {
    expect(attemptGoalOf(areaItem("logic"))).toEqual({ kind: "area", value: "logic" });
    expect(attemptGoalOf(undefined)).toBeUndefined();
    expect(attemptGoalOf(areaItem(""))).toBeUndefined();
    expect(
      attemptGoalOf(create(GoalItemSchema, { item: { case: "skill", value: SKILL } })),
    ).toBeUndefined();
  });
});

describe("how the next task begins", () => {
  it("goes on from where the task before began, toward the goal its own choice names", () => {
    const toLogic = create(EngineChoiceSchema, { goalItem: areaItem("logic") });
    const goal = { kind: "area", value: "logic" };
    expect(
      onwardOf({ map: true, across: true, goal: { kind: "area", value: "number" } }, toLogic),
    ).toEqual({ map: true, across: true, goal });
    expect(onwardOf(undefined, toLogic)).toEqual({ goal });
    expect(onwardOf({ map: true }, create(EngineChoiceSchema, {}))).toEqual({ map: true });
  });
});

describe("the words of the sign", () => {
  it("lead to the goal's area, with no number, in the screen's language", () => {
    const logic = { kind: "area", value: "logic" } as const;
    expect(goalSign(logic, WORDS.en, "en")).toBe("To the goal · Logic and reasoning");
    expect(goalSign(logic, WORDS.ru, "ru")).toBe("К цели · Логика и рассуждение");
  });

  it("are none for a task the goal did not choose, or one an older goal's skill did", () => {
    expect(goalSign(undefined, WORDS.en, "en")).toBeUndefined();
    expect(goalSign({ kind: "skill", value: SKILL }, WORDS.en, "en")).toBeUndefined();
  });
});

describe("the tab's note of a beginning", () => {
  it("is kept by the attempt's ID, and none for another", () => {
    noteOrigin("a-note", { map: true, across: true });
    expect(originOf("a-note")).toEqual({ map: true, across: true });
    expect(originOf("a-other")).toBeUndefined();
  });
});
