// The states of a module's skills on its card: the state or mark of each skill is
// what the function ./states of skill-map gives — the very rule its map draws by —,
// so that the card and the map never part, and the card counts them: the six states of a skill
// with a verdict on its bar, in the order of the mockup's legend, and the two marks of the rest
// beside it; and the skills the choice of a module's task skill offers. No DOM.
import type { GetSkillMapResponse } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { type SkillStatus, skillStates } from "@altnovatrail/skill-map/states";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { SkillPick, SkillPicks } from "./modules.ts";

export type { SkillStatus };

/** The states of a skill with a verdict, as the bar and the legend order them. */
export const STATES = [
  "mastered",
  "time-to-review",
  "in-progress",
  "ready-to-start",
  "locked",
  "no-tasks",
] as const satisfies readonly SkillStatus[];

/** The marks of a skill with a rubric and of one not assessed, after the states in the legend. */
export const MARKS = [
  "feedback-by-criteria",
  "not-assessed",
] as const satisfies readonly SkillStatus[];

/** How many of a module's skills have each state or mark. */
export type SkillCounts = Readonly<Record<SkillStatus, number>>;

/** The counts of the states and marks of a map of skills, a status the build does not know left out. */
export function countsOf(statuses: ReadonlyMap<string, SkillStatus>): SkillCounts {
  const counts: Record<string, number> = {};
  for (const status of [...STATES, ...MARKS]) counts[status] = 0;
  for (const status of statuses.values()) {
    if (Object.hasOwn(counts, status)) counts[status] = (counts[status] as number) + 1;
  }
  return counts as SkillCounts;
}

/** How many tasks of a skill's pool have had an attempt, right or wrong, of how many it holds. */
export interface TasksDone {
  readonly done: number;
  readonly all: number;
}

/** A skill as its cell on the card names it: its title and its state or mark. */
export interface SkillDot {
  readonly title: string;
  readonly status: SkillStatus;
  /**
   * The tasks of its pool done; none for a skill with a mark, for one with no tasks for the
   * profile, and where the answer names no pool, as that of an `api` that does not count it yet.
   */
  readonly tasks?: TasksDone;
}

/** The states whose skills have tasks to count: those with a verdict whose pool is not empty. */
const COUNTED = new Set<SkillStatus>([
  "mastered",
  "time-to-review",
  "in-progress",
  "ready-to-start",
  "locked",
]);

/**
 * The tasks done of each skill whose pool the answer of GetSkillMap names, by its first record, as
 * skill-map reads it: the pool of at least one task, and of it the tasks that have had an attempt,
 * never more than it holds.
 */
export function tasksDoneOf(skillMap: GetSkillMapResponse): ReadonlyMap<string, TasksDone> {
  const tasks = new Map<string, TasksDone>();
  const seen = new Set<string>();
  for (const record of skillMap.skills) {
    if (seen.has(record.skill)) continue;
    seen.add(record.skill);
    if (record.poolTasks <= 0) continue;
    tasks.set(record.skill, {
      done: Math.max(0, Math.min(record.attemptedTasks, record.poolTasks)),
      all: record.poolTasks,
    });
  }
  return tasks;
}

/** A tier of a module's skills as its card groups their cells: its number and name, and its skills. */
export interface DotTier {
  /** Its number from 1; none for the skills without a tier. */
  readonly tier?: number;
  readonly name?: string;
  readonly dots: readonly SkillDot[];
}

/**
 * The skills in the order of their cells on the card: by tier, as the skill map stands them, the
 * skills without one last; within a tier in the order of the statuses, so that a skill's cell keeps
 * its place as its state changes. A status the build does not know is left out, as countsOf does,
 * and a skill the graph does not name goes by its ID. A skill in a state that counts tasks takes
 * the tasks done of its pool, where `tasks` has them.
 */
export function dotsOf(
  graph: open.SkillGraph,
  statuses: ReadonlyMap<string, SkillStatus>,
  tiers: Readonly<Record<string, number>>,
  tasks: ReadonlyMap<string, TasksDone> = new Map(),
): DotTier[] {
  const known = new Set<string>([...STATES, ...MARKS]);
  const by = new Map<number, SkillDot[]>();
  for (const [id, status] of statuses) {
    if (!known.has(status)) continue;
    const tier = tiers[id] ?? Number.MAX_SAFE_INTEGER;
    const done = COUNTED.has(status) ? tasks.get(id) : undefined;
    by.set(tier, [
      ...(by.get(tier) ?? []),
      {
        title: graph.skills[id]?.title ?? id,
        status,
        ...(done === undefined ? {} : { tasks: done }),
      },
    ]);
  }
  return [...by.keys()]
    .sort((a, b) => a - b)
    .map((tier) => {
      const dots = by.get(tier) as SkillDot[];
      if (tier === Number.MAX_SAFE_INTEGER) return { dots };
      // The format numbers the tiers from 1 and names them in that order.
      const name = graph.tiers?.[tier - 1];
      return name === undefined ? { tier, dots } : { tier, name, dots };
    });
}

/** How many skills are mastered, those to review among them, of those with a verdict. */
export function doneOf(dots: readonly SkillDot[]): {
  readonly done: number;
  readonly judged: number;
} {
  const verdict = new Set<string>(STATES);
  return {
    done: dots.filter((dot) => dot.status === "mastered" || dot.status === "time-to-review").length,
    judged: dots.filter((dot) => verdict.has(dot.status)).length,
  };
}

/** The counts of a module's skills by its skill graph and the answer of GetSkillMap, at a time. */
export function skillCounts(
  graph: open.SkillGraph,
  skillMap: GetSkillMapResponse,
  now: Date,
): SkillCounts {
  return countsOf(skillStates(graph, skillMap, now));
}

/** The skills with a verdict, whose states the bar shows. */
export function judged(counts: SkillCounts): number {
  return STATES.reduce((sum, state) => sum + counts[state], 0);
}

/** The states whose skills the tutor suggests for a module's tasks, in that order. */
const SUGGESTED: readonly SkillStatus[] = [
  "time-to-review",
  "in-progress",
  "ready-to-start",
  "feedback-by-criteria",
];

/**
 * The skills of the graph with a verdict the deployment can give the profile no task of, by the first
 * record of each in the answer of GetSkillMap, as skill-map reads it. One mastered keeps its state,
 * so the statuses alone do not tell it, yet it is not to be chosen either.
 */
export function noTasksOf(
  graph: open.SkillGraph,
  skillMap: GetSkillMapResponse,
): ReadonlySet<string> {
  const first = new Map<string, boolean>();
  for (const record of skillMap.skills) {
    if (!first.has(record.skill)) first.set(record.skill, record.noTasks);
  }
  return new Set(
    [...first]
      .filter(([id, noTasks]) => noTasks && graph.skills[id]?.assessability === "verdict")
      .map(([id]) => id),
  );
}

/**
 * The skills of a module for the choice of its task skill, by its skill graph, the skills'
 * statuses, the tiers of the graph and the skills with no tasks for the profile: three suggested,
 * none of them without tasks, and every skill by its tier, a skill with no tier after them.
 */
export function picksOf(
  moduleId: string,
  graph: open.SkillGraph,
  statuses: ReadonlyMap<string, SkillStatus>,
  tiers: Readonly<Record<string, number>>,
  noTasks: ReadonlySet<string> = new Set(),
): SkillPicks {
  const ids = [...statuses.keys()];
  // The full ID, as skill-map's fullSkillId joins it.
  const pick = (id: string): SkillPick => ({
    skill: `${moduleId}/skill/${id}`,
    title: graph.skills[id]?.title ?? id,
    status: statuses.get(id) as SkillStatus,
    ...(noTasks.has(id) ? { noTasks: true } : {}),
  });
  const suggested = SUGGESTED.flatMap((state) =>
    ids.filter((id) => statuses.get(id) === state && !noTasks.has(id)),
  )
    .slice(0, 3)
    .map(pick);
  const by = new Map<number, string[]>();
  for (const id of ids) {
    const tier = tiers[id] ?? Number.MAX_SAFE_INTEGER;
    by.set(tier, [...(by.get(tier) ?? []), id]);
  }
  return {
    suggested,
    tiers: [...by.keys()]
      .sort((a, b) => a - b)
      .map((tier) => {
        // The format numbers the tiers from 1 and names them in that order.
        const name = tier === Number.MAX_SAFE_INTEGER ? undefined : graph.tiers?.[tier - 1];
        return {
          ...(name === undefined ? {} : { name }),
          skills: (by.get(tier) as string[]).map(pick),
        };
      }),
  };
}
