// The goal for the tutor as the cognitive map shows and sets it: one area of the closed list for a
// month, or none, and the day its month ends; the areas' titles and initials; the skills of the map
// in its order, and whether an area has a skill left to learn; the goal's ends, as the bell tells
// them, a line for each area. The states are skill-map's own.
// No DOM.

import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type Goal,
  type GoalEnd,
  GoalEndReason,
  type GoalItem,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { GetSkillMapResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { type SkillStatus, skillStates } from "@altnovatrail/skill-map/states";
import AREAS_FILE from "@altnovatrail/spec/format/areas.json" with { type: "json" };
import { create } from "@bufbuild/protobuf";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import type { CognitiveMap } from "./read.ts";

/** The closed list of areas of the module format: each one's title in each language. */
interface Areas {
  readonly areas: Readonly<Record<string, { readonly title: Readonly<Record<string, string>> }>>;
  readonly subjects: Readonly<Record<string, string>>;
}

const AREAS: Areas = AREAS_FILE as Areas;

/** The codes of the closed list, in its order. */
const AREA_ORDER = Object.keys(AREAS.areas);

/** An area's title in the language of the screen, else in English, else its code. */
export function areaTitle(code: string, language: Language): string {
  const titles = Object.hasOwn(AREAS.areas, code) ? AREAS.areas[code]?.title : undefined;
  return titles?.[language] ?? titles?.en ?? code;
}

/** Where an area stands in the closed list; one it does not list, after them. */
function areaRank(code: string): number {
  const index = AREA_ORDER.indexOf(code);
  return index < 0 ? AREA_ORDER.length : index;
}

/**
 * The initial of each title: its shortest beginning that no other title of the list shares, case
 * aside, its first letter capital; a title that begins another whole stands whole.
 */
export function initials(titles: readonly string[]): string[] {
  const letters = titles.map((title) => [...title.trim()]);
  return letters.map((own, index) => {
    let length = 1;
    const clashes = (n: number) =>
      letters.some(
        (other, j) =>
          j !== index &&
          other.slice(0, n).join("").toLocaleLowerCase() ===
            own.slice(0, n).join("").toLocaleLowerCase(),
      );
    while (length < own.length && (clashes(length) || /\s/.test(own[length - 1] ?? ""))) {
      length += 1;
    }
    const initial = own.slice(0, length).join("").trim();
    return initial.charAt(0).toLocaleUpperCase() + initial.slice(1);
  });
}

/** An item of the goal that is an area, by its code. */
export function areaItem(code: string): GoalItem {
  return create(GoalItemSchema, { item: { case: "area", value: code } });
}

/** A skill of the map, as the screen names it. */
export interface MapSkill {
  /** Its full ID. */
  readonly skill: string;
  readonly moduleId: string;
  /** Its module's title, by the module's current version. */
  readonly moduleTitle: string;
  /** Its title, by its module's graph. */
  readonly title: string;
  /** The code of its area. */
  readonly area: string;
  /** Its state or mark, by skill-map's states. */
  readonly status: SkillStatus;
  readonly tier: number;
}

/**
 * The area of a skill: its package's `skill_areas`, else the graph's own `area`, else its
 * subject's fallback; the first the closed list knows, else the first given.
 */
function areaOf(module: CognitiveMap["modules"][number], id: string): string | null {
  const candidates = [
    Object.hasOwn(module.areas, id) ? module.areas[id] : undefined,
    module.graph.skills[id]?.area,
    AREAS.subjects[module.manifest.subject],
  ].filter((code): code is string => typeof code === "string" && code !== "");
  return candidates.find((code) => Object.hasOwn(AREAS.areas, code)) ?? candidates[0] ?? null;
}

/**
 * Every skill of the map, by its full ID, in the map's order: by area, then by tier, module and
 * ID. A module stands by its first record and its first graph.
 */
export function mapSkills(
  read: Pick<CognitiveMap, "map" | "modules">,
  now: Date,
): ReadonlyMap<string, MapSkill> {
  const graphs = new Map<string, CognitiveMap["modules"][number]>();
  for (const module of read.modules) {
    if (!graphs.has(module.manifest.id)) graphs.set(module.manifest.id, module);
  }
  const out: MapSkill[] = [];
  const seen = new Set<string>();
  for (const states of read.map.modules) {
    const module = graphs.get(states.moduleId);
    if (seen.has(states.moduleId) || module === undefined) continue;
    seen.add(states.moduleId);
    const answer = create(GetSkillMapResponseSchema, { skills: states.skills });
    for (const [id, status] of skillStates(module.graph, answer, now)) {
      const tier = module.tiers[id];
      const area = areaOf(module, id);
      if (tier === undefined || !Number.isInteger(tier) || area === null) continue;
      out.push({
        skill: `${module.manifest.id}/skill/${id}`,
        moduleId: module.manifest.id,
        moduleTitle: module.manifest.title,
        title: module.graph.skills[id]?.title ?? id,
        area,
        status,
        tier,
      });
    }
  }
  const byCode = (a: string, b: string) => Number(a > b) - Number(a < b);
  out.sort(
    (a, b) =>
      areaRank(a.area) - areaRank(b.area) ||
      byCode(a.area, b.area) ||
      a.tier - b.tier ||
      byCode(a.moduleId, b.moduleId) ||
      byCode(a.skill, b.skill),
  );
  return new Map(out.map((skill) => [skill.skill, skill]));
}

/**
 * The skill of the map whose review has been due the longest, by its full ID: one due with no date
 * — due since it was mastered — first, then by its review date, the earliest first, then in the
 * map's order; none where no review is due.
 */
export function longestDue(
  read: Pick<CognitiveMap, "map">,
  skills: ReadonlyMap<string, MapSkill>,
): string | undefined {
  const since = new Map<string, number>();
  for (const states of read.map.modules) {
    for (const record of states.skills) {
      const skill = `${states.moduleId}/skill/${record.skill}`;
      if (since.has(skill) || skills.get(skill)?.status !== "time-to-review") continue;
      const at = record.reviewDate;
      since.set(
        skill,
        at === undefined ? Number.NEGATIVE_INFINITY : Number(at.seconds) * 1000 + at.nanos / 1e6,
      );
    }
  }
  let found: { readonly skill: string; readonly at: number } | undefined;
  // The map's order: the first of two due as long.
  for (const skill of skills.keys()) {
    const at = since.get(skill);
    if (at !== undefined && (found === undefined || at < found.at)) found = { skill, at };
  }
  return found?.skill;
}

/**
 * Whether a state is a skill left to learn: not mastered, with a verdict and with tasks for the
 * learner, within reach now or behind skills before it.
 */
function leftToLearn(status: SkillStatus): boolean {
  return status === "in-progress" || status === "ready-to-start" || status === "locked";
}

/**
 * Whether an area of the map has a skill left to learn. A goal on an area with none would end at
 * once, as api ends it where the engine finds no such skill: the map is what app knows of it.
 */
export function areaLeft(area: string, skills: ReadonlyMap<string, MapSkill>): boolean {
  for (const skill of skills.values()) {
    if (skill.area === area && leftToLearn(skill.status)) return true;
  }
  return false;
}

/** The goal for the tutor as the map shows it: one area, and the moment its month ends. */
export interface OneGoal {
  readonly area: string;
  /** None where api gave none. */
  readonly until: Date | null;
}

/**
 * The profile's goal at a moment: its one item where that is an area, else none — an item of a
 * skill, of a goal saved before a goal was one area, sets no goal —, and none once its month is
 * over, `until` reached, as api ends it.
 */
export function goalOf(goal: Goal | undefined, now: Date): OneGoal | null {
  const item = goal?.items[0]?.item;
  if (item?.case !== "area" || item.value === "") return null;
  const until = goal?.until === undefined ? null : timestampDate(goal.until);
  if (until !== null && until.getTime() <= now.getTime()) return null;
  return { area: item.value, until };
}

/** What SetGoal is sent: the area alone, or none. */
export function goalItems(area: string | null): GoalItem[] {
  return area === null ? [] : [areaItem(area)];
}

/**
 * The day a goal holds to, "January 3", in the language of the screen: by the device's time zone,
 * or by the one given.
 */
export function goalDay(until: Date, language: Language, timeZone?: string): string {
  return dateTimeFormat(language, {
    day: "numeric",
    month: "long",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(until);
}

/**
 * When an earlier end of a goal was, its day and time, "November 27, 6:42 PM", in the language of
 * the screen: by the device's time zone, or by the one given.
 */
export function goalMoment(at: Date, language: Language, timeZone?: string): string {
  const time = dateTimeFormat(language, {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(at);
  return `${goalDay(at, language, timeZone)}, ${time}`;
}

/** The words of a goal's end by why it ended: a reason this build does not know reads as removed. */
export function goalEndWords(
  reason: GoalEndReason,
): "bell.goal-reached" | "bell.goal-nothing-left" | "bell.goal-month" | "bell.goal-removed" {
  if (reason === GoalEndReason.REACHED) return "bell.goal-reached";
  if (reason === GoalEndReason.NOTHING_LEFT) return "bell.goal-nothing-left";
  if (reason === GoalEndReason.MONTH_OVER) return "bell.goal-month";
  return "bell.goal-removed";
}

/** When a goal ended, a moment; none where api gave none. */
export function goalEndedAt(end: GoalEnd): Date | null {
  return end.endedAt === undefined ? null : timestampDate(end.endedAt);
}

/**
 * What names an end among those the bell has shown on this device, "area|reason|ended_at": the
 * moment as ISO 8601 last, so that the device can drop an end older than api keeps.
 */
export function goalEndKey(end: GoalEnd): string {
  return `${end.area}|${end.reason}|${goalEndedAt(end)?.toISOString() ?? ""}`;
}

/**
 * The ends the bell tells: each of an area and once, the newest first, one with no moment last.
 */
export function goalEndsShown(ends: readonly GoalEnd[]): GoalEnd[] {
  const at = (end: GoalEnd) => goalEndedAt(end)?.getTime() ?? Number.NEGATIVE_INFINITY;
  const keys = new Set<string>();
  return ends
    .filter((end) => {
      const key = goalEndKey(end);
      if (end.area === "" || keys.has(key)) return false;
      keys.add(key);
      return true;
    })
    .sort((a, b) => at(b) - at(a));
}

/** The bell's line of a goal: its area's latest end, the earlier ones, and the keys of them all. */
export interface GoalEndGroup {
  readonly area: string;
  readonly latest: GoalEnd;
  /** The newest first. */
  readonly earlier: readonly GoalEnd[];
  readonly keys: readonly string[];
}

/**
 * The bell's lines of goals: the ends it tells but those whose keys the learner removed, one line
 * for each area by its latest end, the newest line first.
 */
export function goalEndGroups(
  ends: readonly GoalEnd[],
  gone: readonly string[] = [],
): GoalEndGroup[] {
  const removed = new Set(gone);
  const byArea = new Map<string, GoalEnd[]>();
  for (const end of goalEndsShown(ends)) {
    if (removed.has(goalEndKey(end))) continue;
    const area = byArea.get(end.area);
    if (area === undefined) byArea.set(end.area, [end]);
    else area.push(end);
  }
  return [...byArea].map(([area, [latest, ...earlier]]) => ({
    area,
    latest: latest as GoalEnd,
    earlier,
    keys: [latest as GoalEnd, ...earlier].map(goalEndKey),
  }));
}

/** The line of a child's goal in the bell of the account's owner: whose, and the area's ends. */
export interface ChildGoalEnd {
  readonly profile: Profile;
  readonly group: GoalEndGroup;
  /** Whether the child has a goal in force: then none is to be set. */
  readonly has: boolean;
}

/**
 * The owner's lines of the children's goals: a line for each child and area by its latest end, but
 * those whose keys the owner removed, the newest first.
 */
export function childGoalEnds(
  children: readonly Profile[],
  gone: readonly string[],
  now: Date,
): ChildGoalEnd[] {
  const at = ({ group }: ChildGoalEnd) =>
    goalEndedAt(group.latest)?.getTime() ?? Number.NEGATIVE_INFINITY;
  return children
    .flatMap((profile) =>
      goalEndGroups(profile.goalEnds, gone).map((group) => ({
        profile,
        group,
        has: goalOf(profile.goal, now) !== null,
      })),
    )
    .sort((a, b) => at(b) - at(a));
}

/**
 * What a profile holds of its goal for the tutor, as one string: its item, the end of its month and
 * its ends, so that two readings of the profile tell whether the goal changed between them.
 */
export function goalState(goal: Goal | undefined, ends: readonly GoalEnd[]): string {
  const until = goal?.until === undefined ? "" : timestampDate(goal.until).toISOString();
  return [goal?.items[0]?.item.value ?? "", until, ...ends.map(goalEndKey)].join("\n");
}
