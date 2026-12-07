// The profile of abilities of the cognitive map's tab Skills, from `GetAbilityProfile`: each pair
// of an area and a module as api counts it, added up here over the modules the filter chose, each
// weighed by its tasks — the level, its band and the level at the start of the window, the shares
// right at the first try and with a hint —, so that the filter asks api for nothing. Then a row per
// area with tasks in them, the highest level first, its one tag, its change over the month, its
// parts by module; and the filter's own rule of what a tap on a module chooses. No DOM.
import type {
  AbilityTrap,
  ModuleAbility,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { SkillStatus } from "@altnovatrail/skill-map/states";
import { areaLeft, type MapSkill } from "./goal.ts";

/**
 * The numbers of the profile: a level's words from 80, 65 and 50 up; "few data" below 20 tasks; a
 * module's part pale below 15; a change over the month told as such from 2 points, green from 5.
 * api's rules and the screen's mockup hold the same, so that a goal ends where its row says so.
 */
export const PROFILE = {
  confident: 80,
  good: 65,
  developing: 50,
  fewTasks: 20,
  paleTasks: 15,
  change: 2,
  gain: 5,
} as const;

/** A level's word. */
export type LevelWord = "confident" | "good" | "developing" | "shaping";

export function levelWord(level: number): LevelWord {
  if (level >= PROFILE.confident) return "confident";
  if (level >= PROFILE.good) return "good";
  if (level >= PROFILE.developing) return "developing";
  return "shaping";
}

/** `sum ÷ weight` to the nearest whole number, half up, as api rounds: exact on whole numbers. */
export function halfUp(sum: number, weight: number): number {
  return Math.floor((2 * sum + weight) / (2 * weight));
}

/** A mean of values weighed by their weights, half up; null where no weight is above 0. */
function weighed(pairs: readonly (readonly [number | undefined, number])[]): number | null {
  let sum = 0;
  let weight = 0;
  for (const [value, by] of pairs) {
    if (value === undefined || by <= 0) continue;
    sum += value * by;
    weight += by;
  }
  return weight === 0 ? null : halfUp(sum, weight);
}

/** A module's part of an ability: its tasks, its own level, and whether it is drawn pale. */
export interface Part {
  readonly moduleId: string;
  readonly tasks: number;
  readonly level: number | null;
  readonly pale: boolean;
}

/** The one tag of a row, the first that fits. */
export type Tag = "goal" | "few" | "new" | "strength" | "room";

/** The change of a level over the month. */
export type Change =
  | { readonly kind: "first" }
  | { readonly kind: "same" }
  | { readonly kind: "moved"; readonly by: number; readonly gain: boolean };

/** An area's ability over the modules chosen. */
export interface Ability {
  readonly area: string;
  readonly level: number;
  readonly low: number;
  readonly high: number;
  /** The level at the start of the window; null for a new ability. */
  readonly start: number | null;
  readonly tasks: number;
  readonly mastered: number;
  readonly skills: number;
  /** Of its tasks, in whole percent: right at the first try, and with a hint. */
  readonly firstTry: number;
  readonly hinted: number;
  /**
   * The strongest skill by its full ID, and the hardest with its trap; none where none qualifies.
   */
  readonly strongest: string | null;
  readonly hardest: { readonly skill: string; readonly trap: AbilityTrap | undefined } | null;
  /** Each module chosen that gives it tasks, in the modules' order. */
  readonly parts: readonly Part[];
  readonly tag: Tag | null;
  readonly change: Change;
}

/** The profile over the modules chosen. */
export interface Profile {
  /** Every module of the answer, by ID: the filter's list, whose place gives each its colour. */
  readonly modules: readonly string[];
  /** The modules chosen, in that order: all of them where the filter shows all. */
  readonly chosen: readonly string[];
  readonly all: boolean;
  /** A row per area with tasks in them, the highest level first, a tie in the answer's order. */
  readonly rows: readonly Ability[];
  /** The areas with no task in them, in the answer's order. */
  readonly gone: readonly string[];
  readonly tasks: number;
  /**
   * `mastered` of `skills`: the skills with a verdict of the modules chosen, those of an area
   * with no row too, so that over all the modules they are the two numbers of the map's own line
   * on Progress and Portrait.
   */
  readonly mastered: number;
  readonly skills: number;
}

/** The first of the pairs by the highest of a number, among those that have a skill. */
function topOf(
  pairs: readonly ModuleAbility[],
  skill: (pair: ModuleAbility) => string,
  by: (pair: ModuleAbility) => number,
): ModuleAbility | undefined {
  let found: ModuleAbility | undefined;
  for (const pair of pairs) {
    if (skill(pair) !== "" && (found === undefined || by(pair) > by(found))) found = pair;
  }
  return found;
}

/** An area's ability over its pairs in the modules chosen; none with no task or no level there. */
function abilityOf(area: string, pairs: readonly ModuleAbility[]): Omit<Ability, "tag"> | null {
  const tasks = pairs.reduce((sum, pair) => sum + pair.taskCount, 0);
  const level = weighed(pairs.map((pair) => [pair.level, pair.taskCount]));
  if (tasks === 0 || level === null) return null;
  const start = weighed(pairs.map((pair) => [pair.windowStartLevel, pair.windowStartTaskCount]));
  const strongest = topOf(
    pairs,
    (pair) => pair.strongestSkill,
    (pair) => pair.strongestLevel,
  );
  const hardest = topOf(
    pairs,
    (pair) => pair.hardestSkill,
    (pair) => pair.hardestMissed,
  );
  const moved = start === null ? 0 : level - start;
  return {
    area,
    level,
    low: weighed(pairs.map((pair) => [pair.levelLow, pair.taskCount])) ?? level,
    high: weighed(pairs.map((pair) => [pair.levelHigh, pair.taskCount])) ?? level,
    start,
    tasks,
    mastered: pairs.reduce((sum, pair) => sum + pair.masteredSkills, 0),
    skills: pairs.reduce((sum, pair) => sum + pair.skillCount, 0),
    firstTry: halfUp(100 * pairs.reduce((sum, pair) => sum + pair.firstTryTasks, 0), tasks),
    hinted: halfUp(100 * pairs.reduce((sum, pair) => sum + pair.hintedTasks, 0), tasks),
    strongest: strongest?.strongestSkill ?? null,
    hardest:
      hardest === undefined ? null : { skill: hardest.hardestSkill, trap: hardest.hardestTrap },
    parts: pairs
      .filter((pair) => pair.taskCount > 0)
      .map((pair) => ({
        moduleId: pair.moduleId,
        tasks: pair.taskCount,
        level: pair.level ?? null,
        pale: pair.taskCount < PROFILE.paleTasks,
      })),
    change:
      start === null
        ? { kind: "first" }
        : Math.abs(moved) < PROFILE.change
          ? { kind: "same" }
          : { kind: "moved", by: moved, gain: moved >= PROFILE.gain },
  };
}

/**
 * The tag of each row, the first that fits: the goal's area; few data; a new ability; then the
 * strength and the room to grow, the highest and the lowest of the rows with enough tasks and a
 * level at the window's start, two of them at least, a tie to the first in the rows' order.
 */
function tagsOf(
  rows: readonly Omit<Ability, "tag">[],
  goal: string | null,
): ReadonlyMap<string, Tag> {
  const enough = rows.filter((row) => row.tasks >= PROFILE.fewTasks && row.start !== null);
  const high = enough.length >= 2 ? enough[0] : undefined;
  let low = enough[1];
  for (const row of enough.slice(2)) if (low !== undefined && row.level < low.level) low = row;
  const tags = new Map<string, Tag>();
  for (const row of rows) {
    if (row.area === goal) tags.set(row.area, "goal");
    else if (row.tasks < PROFILE.fewTasks) tags.set(row.area, "few");
    else if (row.start === null) tags.set(row.area, "new");
    else if (row === high) tags.set(row.area, "strength");
    else if (high !== undefined && row === low) tags.set(row.area, "room");
  }
  return tags;
}

/**
 * The modules a kept choice stands for: those of it still in the answer, in its order; all of
 * them where none is left, or where it holds them all.
 */
export function chosenOf(kept: readonly string[] | null, modules: readonly string[]): string[] {
  const left = modules.filter((id) => kept?.includes(id) === true);
  return left.length === 0 ? [...modules] : left;
}

/**
 * The profile of the answer's pairs over the modules chosen — none for all —, the goal's area
 * tagged where its row stands.
 */
export function profileOf(
  pairs: readonly ModuleAbility[],
  kept: readonly string[] | null,
  goal: string | null,
): Profile {
  // By ID, as api orders its modules: the filter's list and each module's colour keep their place.
  const modules = [...new Set(pairs.map((pair) => pair.moduleId))].sort(
    (a, b) => Number(a > b) - Number(a < b),
  );
  const chosen = chosenOf(kept, modules);
  const areas = [...new Set(pairs.map((pair) => pair.area))];
  const counted = pairs.filter((pair) => chosen.includes(pair.moduleId));
  const order = (id: string) => modules.indexOf(id);
  const built = areas.map((area) =>
    abilityOf(
      area,
      pairs
        .filter((pair) => pair.area === area && chosen.includes(pair.moduleId))
        .sort((a, b) => order(a.moduleId) - order(b.moduleId)),
    ),
  );
  const rows = built
    .flatMap((row) => (row === null ? [] : [row]))
    .map((row, at) => ({ row, at }))
    .sort((a, b) => b.row.level - a.row.level || a.at - b.at)
    .map(({ row }) => row);
  const tags = tagsOf(rows, goal);
  return {
    modules,
    chosen,
    all: chosen.length === modules.length,
    rows: rows.map((row) => ({ ...row, tag: tags.get(row.area) ?? null })),
    gone: areas.filter((_, at) => built[at] === null),
    tasks: rows.reduce((sum, row) => sum + row.tasks, 0),
    mastered: counted.reduce((sum, pair) => sum + pair.masteredSkills, 0),
    skills: counted.reduce((sum, pair) => sum + pair.skillCount, 0),
  };
}

/**
 * What an ability's window offers for the goal: Remove the goal on the goal's own ability; else
 * the star, setting the goal or replacing it; and none where the goal would end at once, as api
 * ends it — the ability confident already with enough tasks over every module (`whole`, the profile
 * over all of them), or with no skill left to learn on the map.
 */
export type GoalChoice = "remove" | "set" | "instead" | "confident" | "none-left";

export function goalChoice(
  area: string,
  goal: string | null,
  whole: Pick<Profile, "rows">,
  skills: ReadonlyMap<string, MapSkill>,
): GoalChoice {
  if (area === goal) return "remove";
  const row = whole.rows.find((each) => each.area === area);
  if (row !== undefined && row.level >= PROFILE.confident && row.tasks >= PROFILE.fewTasks) {
    return "confident";
  }
  if (!areaLeft(area, skills)) return "none-left";
  return goal === null ? "set" : "instead";
}

/** A module's tasks over every area: its count in the filter's list. */
export function moduleTasks(pairs: readonly ModuleAbility[], moduleId: string): number {
  return pairs.reduce((sum, pair) => sum + (pair.moduleId === moduleId ? pair.taskCount : 0), 0);
}

/**
 * What a tap on a module of the filter chooses — null for all of them: while all are shown, that
 * module alone; then it is added or taken, the last one chosen staying, and all of them chosen is
 * all.
 */
export function toggled(
  profile: Pick<Profile, "modules" | "chosen" | "all">,
  moduleId: string,
): string[] | null {
  if (profile.all) return [moduleId];
  const on = profile.chosen.includes(moduleId);
  if (on && profile.chosen.length === 1) return [moduleId];
  const next = profile.modules.filter((id) =>
    id === moduleId ? !on : profile.chosen.includes(id),
  );
  return next.length === profile.modules.length ? null : next;
}

/** A module's skills of an area, as the sheet of an ability lists them. */
export interface ModuleSkills {
  readonly moduleId: string;
  readonly mastered: number;
  readonly skills: number;
  readonly list: readonly {
    readonly skill: string;
    readonly title: string;
    readonly status: SkillStatus;
  }[];
}

/**
 * The skills of an area by module chosen: each module that has the area, its counts by api and its
 * skills with a verdict from the map, in the map's order — by tier, then ID.
 */
export function skillsOf(
  pairs: readonly ModuleAbility[],
  chosen: readonly string[],
  area: string,
  skills: ReadonlyMap<string, MapSkill>,
): ModuleSkills[] {
  return chosen.flatMap((moduleId) => {
    const pair = pairs.find((each) => each.area === area && each.moduleId === moduleId);
    if (pair === undefined) return [];
    const list = [...skills.values()]
      .filter(
        (skill) =>
          skill.moduleId === moduleId &&
          skill.area === area &&
          skill.status !== "feedback-by-criteria",
      )
      .map(({ skill, title, status }) => ({ skill, title, status }));
    return [{ moduleId, mastered: pair.masteredSkills, skills: pair.skillCount, list }];
  });
}
