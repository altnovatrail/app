// How a task began, in Node: the item a choice names, with a skill's title where it is known, the
// words of its sign by its number in the goal now or alone once the goal holds it no more, and the
// tab's note of each attempt's beginning.
import { describe, expect, it } from "vitest";
import { areaItem, skillItem } from "../cognitive/goal.ts";
import { WORDS } from "../i18n/words.ts";
import { attemptGoalOf, goalSign, noteOrigin, originOf } from "./origin.ts";

const SKILL = "example/olympiad/skill/truth-and-lies";

describe("the item a choice names", () => {
  it("is an area by its code, a skill by its full ID with its title where known, or none", () => {
    expect(attemptGoalOf(areaItem("logic"))).toEqual({ kind: "area", value: "logic" });
    expect(attemptGoalOf(skillItem(SKILL), () => "Truth and lies")).toEqual({
      kind: "skill",
      value: SKILL,
      title: "Truth and lies",
    });
    expect(attemptGoalOf(skillItem(SKILL), () => undefined)).toEqual({
      kind: "skill",
      value: SKILL,
    });
    expect(attemptGoalOf(skillItem(SKILL), () => "")).toEqual({ kind: "skill", value: SKILL });
    expect(attemptGoalOf(undefined)).toBeUndefined();
    expect(attemptGoalOf(skillItem(""))).toBeUndefined();
  });
});

describe("the words of the sign", () => {
  const logic = { kind: "area", value: "logic" } as const;

  it("number the item as the goal holds it now, its area in the screen's language", () => {
    const goal = [skillItem(SKILL), areaItem("logic")];
    expect(goalSign(logic, goal, WORDS.en, "en")).toBe("Goal 2 · Logic and reasoning");
    expect(goalSign(logic, goal, WORDS.ru, "ru")).toBe("Цель 2 · Логика и рассуждение");
  });

  it("name the item alone once the goal holds it no more", () => {
    expect(goalSign(logic, [areaItem("numbers")], WORDS.en, "en")).toBe("Logic and reasoning");
    expect(goalSign(logic, [], WORDS.en, "en")).toBe("Logic and reasoning");
  });

  it("name a skill by its title, else by the last part of its ID", () => {
    const goal = [skillItem(SKILL)];
    expect(
      goalSign({ kind: "skill", value: SKILL, title: "Truth and lies" }, goal, WORDS.en, "en"),
    ).toBe("Goal 1 · Truth and lies");
    expect(goalSign({ kind: "skill", value: SKILL }, goal, WORDS.en, "en")).toBe(
      "Goal 1 · truth-and-lies",
    );
  });

  it("are none for a task the goal did not choose", () => {
    expect(goalSign(undefined, [areaItem("logic")], WORDS.en, "en")).toBeUndefined();
  });
});

describe("the tab's note of a beginning", () => {
  it("is kept by the attempt's ID, and none for another", () => {
    noteOrigin("a-note", { map: true, across: true });
    expect(originOf("a-note")).toEqual({ map: true, across: true });
    expect(originOf("a-other")).toBeUndefined();
  });
});
