// The goal for the tutor as the cognitive map shows and edits it: each item of the goal with how
// far it is — an area's skills mastered, a skill's steps — and, where it leads to no skill now, why;
// and the skills a goal may take, for the sheet's search and its examples. The states are
// skill-map's own, by ./states: an area's skills with a verdict and those of them mastered, a
// skill's steps the skills not mastered on its path, itself too. An item leads to no skill where none of its skills is in progress or ready to start with
// tasks: the engine may still find none where the map finds one — a skill locked behind skills that
// give no verdict or have no tasks —, and then the item shows no reason. No DOM.

import {
  type GoalItem,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { GetSkillMapResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { type SkillStatus, skillStates } from "@altnovatrail/skill-map/states";
import AREAS_FILE from "@altnovatrail/spec/format/areas.json" with { type: "json" };
import { create } from "@bufbuild/protobuf";
import type { Language } from "../i18n/language.ts";
import type { CognitiveMap } from "./read.ts";

/** The most items the goal holds, by the contract. */
export const GOAL_ITEMS = 3;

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

/** An item of the goal by its kind and value, the same for two items alike. */
export function itemKey(item: GoalItem): string {
  return `${item.item.case ?? ""}:${item.item.value ?? ""}`;
}

/** An item of the goal that is an area, by its code. */
export function areaItem(code: string): GoalItem {
  return create(GoalItemSchema, { item: { case: "area", value: code } });
}

/** An item of the goal that is a skill, by its full ID. */
export function skillItem(skill: string): GoalItem {
  return create(GoalItemSchema, { item: { case: "skill", value: skill } });
}

/** Whether two goals hold the same items in the same order. */
export function sameGoal(a: readonly GoalItem[], b: readonly GoalItem[]): boolean {
  return (
    a.length === b.length &&
    a.every((item, index) => itemKey(item) === itemKey(b[index] as GoalItem))
  );
}

/** A skill of the map, as the goal's sheet names and offers it. */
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

/** Whether a state is mastered, its review due or not. */
function mastered(status: SkillStatus): boolean {
  return status === "mastered" || status === "time-to-review";
}

/**
 * Whether the goal takes a skill as a new item: one not mastered, with tasks for the learner and
 * with a verdict.
 */
export function goalTakes(status: SkillStatus): boolean {
  return status === "in-progress" || status === "ready-to-start" || status === "locked";
}

/** Why an item leads to no skill now. */
export type Cause = "mastered" | "all-mastered" | "needs-tutor" | "out-of-reach";

/** An item of the goal as the bar and the sheet show it. */
export type ItemView =
  | {
      readonly kind: "area";
      readonly key: string;
      /** Its place in the goal, from 0: an item of a kind this build does not know keeps its own. */
      readonly at: number;
      readonly code: string;
      readonly mastered: number;
      readonly graded: number;
      /** Why it leads to no skill now, or null where it leads to one. */
      readonly none: Cause | null;
    }
  | {
      readonly kind: "skill";
      readonly key: string;
      readonly at: number;
      readonly skill: string;
      /** The skill as the map has it; none for a skill the map does not draw. */
      readonly found: MapSkill | undefined;
      /** The steps of its path: its prerequisites not mastered, and itself unless mastered. */
      readonly steps: number;
      readonly none: Cause | null;
    };

/** How far an item of the goal is: an area's skills, or the steps of a skill's path. */
type Progress =
  | {
      readonly kind: "area";
      readonly item: number;
      readonly area: string;
      readonly mastered: number;
      readonly graded: number;
      readonly reachable: number;
    }
  | {
      readonly kind: "skill";
      readonly item: number;
      readonly skill: string;
      readonly steps: number;
      readonly reachable: number;
    };

/** Whether a skill could be given now: in progress or ready to start, with tasks. */
function reachable(skill: MapSkill): boolean {
  return skill.status === "in-progress" || skill.status === "ready-to-start";
}

/** Whether a skill has a verdict to count: not by criteria, not left unassessed. */
function graded(skill: MapSkill): boolean {
  return skill.status !== "feedback-by-criteria" && skill.status !== "not-assessed";
}

/** Each skill's prerequisites of its own module on the map, by full ID. */
function prerequisitesOf(
  read: Pick<CognitiveMap, "modules">,
  skills: ReadonlyMap<string, MapSkill>,
): ReadonlyMap<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const module of read.modules) {
    const prefix = `${module.manifest.id}/skill/`;
    for (const [id, skill] of Object.entries(module.graph.skills)) {
      if (out.has(prefix + id)) continue;
      const before = (skill.prerequisites ?? []).map((other) => prefix + other);
      out.set(
        prefix + id,
        before.filter((other) => skills.has(other)),
      );
    }
  }
  return out;
}

/**
 * The path to a skill: its prerequisites not mastered, however far, and the skill itself unless
 * it is mastered. The walk stops at a prerequisite mastered, at one with no tasks for the learner,
 * which opens the skills after it as one mastered does, and at one with no verdict, which holds
 * none of them back. A skill not on the map has no path.
 */
function pathTo(
  skill: string,
  skills: ReadonlyMap<string, MapSkill>,
  before: ReadonlyMap<string, readonly string[]>,
): MapSkill[] {
  const seen = new Set<string>();
  const out: MapSkill[] = [];
  const walk = (id: string, target: boolean) => {
    const found = skills.get(id);
    if (found === undefined || seen.has(id)) return;
    seen.add(id);
    if (mastered(found.status)) return;
    if (!target && (found.status === "no-tasks" || !graded(found))) return;
    for (const other of before.get(id) ?? []) walk(other, false);
    out.push(found);
  };
  walk(skill, true);
  return out;
}

/** How far each item of a goal is, in its order; an item of neither kind is left out. */
function progressOf(
  read: Pick<CognitiveMap, "modules">,
  goal: readonly GoalItem[],
  skills: ReadonlyMap<string, MapSkill>,
): Progress[] {
  const before = prerequisitesOf(read, skills);
  const all = [...skills.values()];
  return goal.flatMap((item, index): Progress[] => {
    if (item.item.case === "area") {
      const code = item.item.value;
      const list = all.filter((skill) => skill.area === code);
      return [
        {
          kind: "area",
          item: index + 1,
          area: code,
          mastered: list.filter((skill) => mastered(skill.status)).length,
          graded: list.filter(graded).length,
          reachable: list.filter(reachable).length,
        },
      ];
    }
    if (item.item.case !== "skill") return [];
    const path = pathTo(item.item.value, skills, before);
    return [
      {
        kind: "skill",
        item: index + 1,
        skill: item.item.value,
        steps: path.length,
        reachable: path.filter(reachable).length,
      },
    ];
  });
}

/**
 * Each item of a goal, in its order, with how far it is and why it leads to no skill now, by the
 * skills of the map. An item of neither kind is left out.
 */
export function itemViews(
  read: Pick<CognitiveMap, "modules">,
  goal: readonly GoalItem[],
  skills: ReadonlyMap<string, MapSkill>,
): ItemView[] {
  const views: ItemView[] = [];
  for (const progress of progressOf(read, goal, skills)) {
    const item = goal[progress.item - 1];
    if (item === undefined) continue;
    const key = itemKey(item);
    if (progress.kind === "area") {
      const left = [...skills.values()].filter(
        (skill) =>
          skill.area === progress.area &&
          !mastered(skill.status) &&
          skill.status !== "feedback-by-criteria" &&
          skill.status !== "not-assessed",
      );
      let none: Cause | null = null;
      if (progress.reachable === 0) {
        if (progress.graded === 0) none = "out-of-reach";
        else if (left.length === 0) none = "all-mastered";
        else if (left.every((skill) => skill.status === "no-tasks")) none = "needs-tutor";
        else none = "out-of-reach";
      }
      views.push({
        kind: "area",
        key,
        at: progress.item - 1,
        code: progress.area,
        mastered: progress.mastered,
        graded: progress.graded,
        none,
      });
    } else {
      const found = skills.get(progress.skill);
      let none: Cause | null = null;
      if (found === undefined) none = "out-of-reach";
      else if (progress.steps === 0) none = "mastered";
      else if (progress.reachable === 0) {
        none = found.status === "no-tasks" ? "needs-tutor" : "out-of-reach";
      }
      views.push({
        kind: "skill",
        key,
        at: progress.item - 1,
        skill: progress.skill,
        found,
        steps: progress.steps,
        none,
      });
    }
  }
  return views;
}

/** A skill the goal may take, and the steps of its path. */
export interface Offer {
  readonly skill: MapSkill;
  readonly steps: number;
}

/** Every skill the goal may take, with the steps of its path, in the map's order. */
export function offers(
  read: Pick<CognitiveMap, "modules">,
  skills: ReadonlyMap<string, MapSkill>,
): Offer[] {
  const before = prerequisitesOf(read, skills);
  return [...skills.values()]
    .filter((skill) => goalTakes(skill.status))
    .map((skill) => ({ skill, steps: pathTo(skill.skill, skills, before).length }));
}

/** The area of the goal for the tutor: its one item where that is an area, else none. */
export function goalArea(goal: readonly GoalItem[]): string | null {
  const [item] = goal;
  return item?.item.case === "area" ? item.item.value : null;
}

/** How many examples the sheet offers with nothing typed, and how many skills a search finds. */
const EXAMPLES = 3;
const FOUND = 5;

/**
 * The examples with nothing typed: skills at least two steps from what is mastered — one step away
 * the tutor gives soon anyway —, none in the draft nor in an area of it, the nearest first, from
 * as many areas as there are before a second of one area.
 */
export function examples(all: readonly Offer[], draft: readonly GoalItem[]): Offer[] {
  const keys = new Set(draft.map(itemKey));
  const near = all
    .filter(
      (offer) =>
        offer.steps >= 2 &&
        !keys.has(itemKey(skillItem(offer.skill.skill))) &&
        !keys.has(itemKey(areaItem(offer.skill.area))),
    )
    .map((offer, order) => ({ offer, order }))
    .sort((a, b) => a.offer.steps - b.offer.steps || a.order - b.order)
    .map(({ offer }) => offer);
  const areas = new Set<string>();
  const first: Offer[] = [];
  const rest: Offer[] = [];
  for (const offer of near) {
    if (areas.has(offer.skill.area)) rest.push(offer);
    else {
      areas.add(offer.skill.area);
      first.push(offer);
    }
  }
  return [...first, ...rest].slice(0, EXAMPLES);
}

/** What a search found, or why a skill it names is not offered. */
export type Found =
  | "found"
  | "nothing"
  | "in-goal"
  | "mastered"
  | "needs-tutor"
  | "by-criteria"
  | "not-assessed";

/**
 * A search of the skills by their titles, case aside: the skills the goal may take that are not in
 * the draft, the nearest first, five at most; and with none, why a skill of that name is not.
 */
export function search(
  query: string,
  all: readonly Offer[],
  skills: ReadonlyMap<string, MapSkill>,
  draft: readonly GoalItem[],
): { readonly offers: Offer[]; readonly found: Found } {
  const words = query.trim().toLocaleLowerCase();
  const keys = new Set(draft.map(itemKey));
  const named = [...skills.values()].filter((skill) =>
    skill.title.toLocaleLowerCase().includes(words),
  );
  const names = new Set(named.map((skill) => skill.skill));
  const hits = all
    .filter(
      (offer) => names.has(offer.skill.skill) && !keys.has(itemKey(skillItem(offer.skill.skill))),
    )
    .map((offer, order) => ({ offer, order }))
    .sort((a, b) => a.offer.steps - b.offer.steps || a.order - b.order)
    .slice(0, FOUND)
    .map(({ offer }) => offer);
  if (hits.length > 0) return { offers: hits, found: "found" };
  let found: Found = "nothing";
  if (named.some((skill) => keys.has(itemKey(skillItem(skill.skill))))) found = "in-goal";
  else if (named.some((skill) => mastered(skill.status))) found = "mastered";
  else if (named.some((skill) => skill.status === "no-tasks")) found = "needs-tutor";
  else if (named.some((skill) => skill.status === "feedback-by-criteria")) found = "by-criteria";
  else if (named.length > 0) found = "not-assessed";
  return { offers: [], found };
}
