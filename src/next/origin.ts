// Where a task outside a lesson began, which its screen needs and api does not keep: whether the
// cognitive map began it, so that Back leads there; whether the engine chose it across all the
// modules, so that Next task chooses so again; and the goal's area the choice led to
// (`EngineChoice.goal_item`), the one reason the learner is shown. The tab keeps it from the
// beginning of the attempt till its screen opens, and the device's attempt from then on. No DOM.
import type { EngineChoice, GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { areaTitle } from "../cognitive/goal.ts";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";

/**
 * The item of the goal a choice led to: an area by its code. An attempt the device kept from a goal
 * of skills holds a skill's full ID, which no sign shows.
 */
export interface AttemptGoal {
  readonly kind: "area" | "skill";
  readonly value: string;
}

/** How a task outside a lesson began. */
export interface AttemptOrigin {
  /** Begun from the cognitive map: Back leads there. */
  readonly map?: true;
  /** Chosen across all the modules: Next task asks so again, unless a task skill was chosen. */
  readonly across?: true;
  readonly goal?: AttemptGoal;
}

/** The goal's area a choice names; none for a choice of none, or of a skill. */
export function attemptGoalOf(item: GoalItem | undefined): AttemptGoal | undefined {
  const named = item?.item;
  return named?.case === "area" && named.value !== ""
    ? { kind: "area", value: named.value }
    : undefined;
}

/**
 * How the task a choice gives begins after another: from where that one did, across the modules
 * while that one went so, and toward the goal's area the choice names.
 */
export function onwardOf(began: AttemptOrigin | undefined, given: EngineChoice): AttemptOrigin {
  const goal = attemptGoalOf(given.goalItem);
  return {
    ...(began?.map === true ? { map: true } : {}),
    ...(began?.across === true ? { across: true } : {}),
    ...(goal === undefined ? {} : { goal }),
  };
}

/**
 * The words of the sign over a task toward the goal: "To the goal · Logic and reasoning", its area
 * in the screen's language — why the task was chosen, whatever the goal is since; none for a task
 * the goal did not choose, or one an older goal of skills did.
 */
export function goalSign(
  held: AttemptGoal | undefined,
  words: Words,
  language: Language,
): string | undefined {
  if (held?.kind !== "area") return undefined;
  return words.text("task.goal-sign", { area: areaTitle(held.value, language) });
}

/** What this tab learnt of each attempt's beginning, until its screen keeps it on the device. */
const begun = new Map<string, AttemptOrigin>();

/** An attempt begun so. */
export function noteOrigin(attemptId: string, origin: AttemptOrigin): void {
  begun.set(attemptId, origin);
}

/** How an attempt began, as this tab learnt it; none for one it did not begin. */
export function originOf(attemptId: string): AttemptOrigin | undefined {
  return begun.get(attemptId);
}
