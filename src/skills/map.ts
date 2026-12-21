// The skill map of a module, as the element of skill-map takes it: the state of its
// skills from `GetSkillMap` — by the learner's action on the learner's screen, by an adult's in the
// section for adults — and, by the digest of that answer, the open views of its skill graph with
// its tiers and of its manifest, from the shared cache or api. And the modules the answer offers
// beside an anchor skill whose holding is unknown: skill-map does not show `teaching_modules`, so
// app does, beside the map. A module not connected has its map with no state, by the version the
// catalog gives. The examples of each skill, by the same digest, the screen asks for once the map
// is drawn: a map waits for none, and examples that do not come leave it without them. No DOM.
import type { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  AnchorSkillHolding,
  type GetSkillMapResponse,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { Api } from "../api/client.ts";
import { type Opened, type OpenViews, textsManifest } from "../packages/views.ts";

/** The example tasks of each skill of a version, and the digest whose media their pictures are. */
export interface MapExamples {
  readonly digest: string;
  /** By the skill's local ID; a skill with none is no key. */
  readonly bySkill: Readonly<Record<string, readonly open.Task[]>>;
}

/**
 * A module's map: its state, and its graph and manifest, which a module may not have. The manifest
 * names the language of the texts in its explanation language's place, as skill-map reads it.
 */
export interface ModuleMap {
  readonly skillMap: GetSkillMapResponse;
  /** The skill graph with its tiers; none when the module has no skill graph. */
  readonly graph?: Opened<"skill-graph">;
  readonly manifest?: open.Manifest;
  /** The examples of its skills, once they came. */
  readonly examples?: MapExamples;
}

/**
 * A module's map with no state: the open views of its graph and manifest, of a module not
 * connected, which `GetSkillMap` refuses. skill-map draws such a map with no Practise.
 */
export interface OpenMap {
  readonly skillMap: null;
  readonly graph?: Opened<"skill-graph">;
  readonly manifest?: open.Manifest;
  readonly examples?: MapExamples;
}

/** The examples of a version's skills; none where they did not come, and the map stands without them. */
export async function examplesOf(
  views: OpenViews,
  digest: string,
): Promise<MapExamples | undefined> {
  try {
    return { digest, bySkill: await views.skillExamples(digest) };
  } catch {
    return undefined;
  }
}

/** The map with no state of a version of a module, by its digest. */
export async function openMapOf(views: OpenViews, digest: string): Promise<OpenMap> {
  const [graph, manifest] = await Promise.all([
    views.get(digest, "skill-graph"),
    views.get(digest, "manifest"),
  ]);
  return {
    skillMap: null,
    ...(graph === undefined ? {} : { graph }),
    ...(manifest === undefined ? {} : { manifest: textsManifest(manifest) }),
  };
}

/** The map of a connected module's current version, for the learner or for an adult. */
export async function readModuleMap(
  api: Api,
  views: OpenViews,
  request: { readonly profileId: string; readonly moduleId: string; readonly action: Action },
): Promise<ModuleMap> {
  return mapOf(views, await api.progress.getSkillMap(request));
}

/** A module's map by a state read: the open views of the version the state was computed on. */
export async function mapOf(views: OpenViews, skillMap: GetSkillMapResponse): Promise<ModuleMap> {
  const digest = skillMap.packageDigest;
  const [graph, manifest] = await Promise.all([
    views.get(digest, "skill-graph"),
    views.get(digest, "manifest"),
  ]);
  return {
    skillMap,
    ...(graph === undefined ? {} : { graph }),
    ...(manifest === undefined ? {} : { manifest: textsManifest(manifest) }),
  };
}

/** Whether a holding is unknown: a value this build does not know reads so, as the contract says. */
function unknown(holding: AnchorSkillHolding): boolean {
  return holding !== AnchorSkillHolding.HELD && holding !== AnchorSkillHolding.NOT_HELD;
}

/**
 * The modules of the catalog the answer offers: those that teach an anchor skill whose holding is
 * unknown, each once, in the order the answer names them. api names them whatever the holding, and
 * app offers them beside an unknown one alone (the contract).
 */
export function offeredModules(skillMap: GetSkillMapResponse): string[] {
  const offered = new Set<string>();
  for (const anchor of skillMap.anchorSkills) {
    if (!unknown(anchor.holding)) continue;
    for (const moduleId of anchor.teachingModules) offered.add(moduleId);
  }
  return [...offered];
}
