// Where a task outside a lesson began, which its screen needs and api does not keep: whether the
// cognitive map began it, so that Back leads there; whether the engine chose it across all the
// modules, so that Next task chooses so again; and the item of the goal for the tutor the choice
// led to (`EngineChoice.goal_item`), the one reason the learner is shown. The tab keeps it from the
// beginning of the attempt till its screen opens, and the device's attempt from then on. No DOM.
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { areaTitle } from "../cognitive/goal.ts";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";

/** The item of the goal a choice led to, as the goal held it then. */
export interface AttemptGoal {
  readonly kind: "area" | "skill";
  /** An area's code of the closed list, or a skill's full ID. */
  readonly value: string;
  /** A skill's title as the screen that chose knew it; an area's comes in the screen's language. */
  readonly title?: string;
}

/** How a task outside a lesson began. */
export interface AttemptOrigin {
  /** Begun from the cognitive map: Back leads there. */
  readonly map?: true;
  /** Chosen across all the modules: Next task asks so again, unless a task skill was chosen. */
  readonly across?: true;
  readonly goal?: AttemptGoal;
}

/** The item a choice names, with a skill's title where it is known; none for a choice of none. */
export function attemptGoalOf(
  item: GoalItem | undefined,
  title?: (skill: string) => string | undefined,
): AttemptGoal | undefined {
  const value = item?.item.value;
  const kind = item?.item.case;
  if (kind === undefined || value === undefined || value === "") return undefined;
  if (kind === "area") return { kind, value };
  const known = title?.(value);
  return known === undefined || known === "" ? { kind, value } : { kind, value, title: known };
}

/** A skill's title where none was known: the last part of its full ID. */
function lastPart(skill: string): string {
  return skill.slice(skill.lastIndexOf("/") + 1);
}

/**
 * The words of the sign over a task toward the goal: "Goal 1 · Logic and reasoning", the item by
 * its number in the goal as the profile has it now, or the item alone once the goal holds it no
 * more; none for a task the goal did not choose.
 */
export function goalSign(
  held: AttemptGoal | undefined,
  goal: readonly GoalItem[],
  words: Words,
  language: Language,
): string | undefined {
  if (held === undefined) return undefined;
  const name =
    held.kind === "area" ? areaTitle(held.value, language) : (held.title ?? lastPart(held.value));
  const at = goal.findIndex(
    (item) => item.item.case === held.kind && item.item.value === held.value,
  );
  return at < 0 ? name : words.text("task.goal-sign", { n: at + 1, item: name });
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
