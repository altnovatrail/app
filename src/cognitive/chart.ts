// What the chart "Skills mastered" of the tab Progress draws from the history of the map: each
// week's counts — the whole map's and each area's skills mastered at the week's end, by
// `weekCounts` of skill-map, the rule of "N of M mastered" and of the map of a week —, the scale of
// its counts, the week the goal was set in, and what the goal did when it is an area of the map. The first week of the history has no week before it, so what it gave is not known: a
// count of what was gained starts at its end. No DOM.
import type {
  GoalItemSince,
  HistoryWeek,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { type MosaicModule, weekCounts } from "@altnovatrail/skill-map/mosaic-counts";
import { type Timestamp, timestampDate, timestampMs } from "@bufbuild/protobuf/wkt";

/** A week's counts as the chart draws them, at the week's end. */
export interface ChartWeek {
  /** The whole map's skills mastered. */
  readonly mastered: number;
  /** The whole map's skills with a verdict, of which those are mastered. */
  readonly graded: number;
  /** Each area's skills mastered, by its code, in the map's order of the areas. */
  readonly areas: ReadonlyMap<string, number>;
}

/** Each week's counts, by the rule of the map of a week; `goal` the goal's area, or none. */
export function chartWeeks(
  modules: readonly MosaicModule[],
  weeks: readonly HistoryWeek[],
  goal: string | null,
  now: Date,
): ChartWeek[] {
  return weeks.map((week, index) => {
    const counts = weekCounts(
      modules,
      week,
      index > 0 ? (weeks[index - 1] ?? null) : null,
      goal,
      now,
    );
    return {
      mastered: counts.mastered,
      graded: counts.graded,
      areas: new Map(counts.areas.map((area) => [area.code, area.mastered])),
    };
  });
}

/**
 * The scale of the counts: their lines every `step` — 1, 2, 5, 10, 20, 25, 50, 100 and on by
 * tens, the least that gives five gaps at most —, from 0 to `top`.
 */
export function scale(weeks: readonly ChartWeek[]): {
  readonly top: number;
  readonly step: number;
} {
  const most = Math.max(0, ...weeks.map((week) => week.mastered));
  for (let power = 1; ; power *= 10) {
    for (const step of [power, 2 * power, 2.5 * power, 5 * power]) {
      if (Number.isInteger(step) && Math.ceil(most / step) <= 5) {
        return { top: Math.max(step, Math.ceil(most / step) * step), step };
      }
    }
  }
}

/**
 * The week of the history a moment falls in: the last that began by then, -1 before the first.
 * No moment is the current week, the last.
 */
export function weekOf(weeks: readonly HistoryWeek[], at: Timestamp | undefined): number {
  if (at === undefined) return weeks.length - 1;
  const moment = timestampMs(at);
  let found = -1;
  weeks.forEach((week, index) => {
    if (week.beginsAt !== undefined && timestampMs(week.beginsAt) <= moment) found = index;
  });
  return found;
}

/**
 * The week of the history the goal was set in, its mark: that of its item, an area; none for a
 * goal set before the history, or no goal.
 */
export function goalWeek(
  weeks: readonly HistoryWeek[],
  items: readonly GoalItemSince[],
): number | null {
  const first = items[0];
  if (first?.item?.item.case !== "area") return null;
  const week = weekOf(weeks, first.setAt);
  return week < 0 ? null : week;
}

/**
 * What the goal did, when it is an area of the map:
 * - `now` — it was set in the current week, too soon to say;
 * - `since` — it was set in a week after the first: the skills of the area mastered from that week
 *   on, and those of the weeks before it but the first, `weeksBefore` of them, none when it is 0;
 * - `long` — it was set in the first week or before the history: the skills mastered in the
 *   `weeks` after the first, since `at`, the week's Monday or the moment it was set.
 */
export type GoalEffect =
  | { readonly kind: "now"; readonly area: string }
  | {
      readonly kind: "since";
      readonly area: string;
      readonly week: number;
      readonly gained: number;
      readonly before: number;
      readonly weeksBefore: number;
    }
  | {
      readonly kind: "long";
      readonly area: string;
      readonly at: Date;
      readonly gained: number;
      readonly weeks: number;
    };

/** What the goal did, or null when it is no area of the map, or there is no goal. */
export function goalEffect(
  counts: readonly ChartWeek[],
  weeks: readonly HistoryWeek[],
  items: readonly GoalItemSince[],
): GoalEffect | null {
  const first = items[0];
  if (first?.item?.item.case !== "area") return null;
  const area = first.item.item.value;
  const mastered = counts.map((week) => week.areas.get(area));
  const last = mastered.length - 1;
  const end = mastered[last];
  const start = mastered[0];
  if (end === undefined || start === undefined) return null;
  const set = weekOf(weeks, first.setAt);
  if (set === last) return { kind: "now", area };
  if (set >= 1) {
    const before = mastered[set - 1] ?? start;
    return {
      kind: "since",
      area,
      week: set,
      gained: end - before,
      before: before - start,
      weeksBefore: set - 1,
    };
  }
  // In the first week, or before it: since then, as far as the history tells.
  const at = set === 0 ? weeks[0]?.beginsAt : first.setAt;
  if (at === undefined) return null;
  return { kind: "long", area, at: timestampDate(at), gained: end - start, weeks: last };
}

/**
 * The weeks the axis names, from 0: the first, every `ceil(count / 3)`-th week by its number from
 * 1, and the last, but for a week too near the last to stand beside it — of twelve, weeks 1, 4, 8
 * and 12.
 */
export function axisWeeks(count: number): number[] {
  const every = Math.max(1, Math.ceil(count / 3));
  const named = [0];
  for (let number = every; number < count; number += every) {
    if (number > 1 && count - number >= every / 2) named.push(number - 1);
  }
  if (count > 1) named.push(count - 1);
  return named;
}
