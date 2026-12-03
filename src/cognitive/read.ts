// The cognitive map as the learner's screen reads it: `GetCognitiveMap` by the learner's action,
// every module connected at once, then by the digest of each module the open views of its manifest
// and its skill graph with the tier and the area of each skill, from the shared cache or api — what
// <novatrail-skill-mosaic> of skill-map takes. Each request names the device's time zone, by which
// the window of "+N this month" begins; app keeps it nowhere. A browser that names no zone sends
// "UTC", and a zone api does not know is asked again as "UTC" once: the month's change may then be
// some hours off at its edge, and the map still shows. Where no module is drawn, the list of
// connected modules tells a profile with no subject connected from one whose subjects connected
// have nothing on the map — no current version for the learner, solved on the sheet, or no
// manifest or skill graph to draw —: the screen names none of them. Any read that fails fails the map. No DOM.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { GetCognitiveMapResponse } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MosaicModule } from "@altnovatrail/skill-map/mosaic-counts";
import type { Api } from "../api/client.ts";
import { parseFailure } from "../api/failure.ts";
import type { OpenViews } from "../packages/views.ts";

/** The zone a request names when the device's is not to be had or api does not know it. */
export const FALLBACK_ZONE = "UTC";

/** The device's time zone by its IANA name, or `FALLBACK_ZONE` where the browser names none. */
export function deviceZone(): string {
  try {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === "string" && zone !== "" ? zone : FALLBACK_ZONE;
  } catch {
    return FALLBACK_ZONE;
  }
}

/** The cognitive map read: the answer, the modules the mosaic draws, and whether any is connected. */
export interface CognitiveMap {
  readonly map: GetCognitiveMapResponse;
  /** Each module of the answer with a skill graph, in the answer's order. */
  readonly modules: readonly MosaicModule[];
  /** Whether the profile has a module connected, on the map or not. */
  readonly connected: boolean;
}

/** `GetCognitiveMap` by the learner's action, in the zone given, or else once in `FALLBACK_ZONE`. */
async function answerOf(api: Api, profileId: string, zone: string) {
  const ask = (timeZone: string) =>
    api.progress.getCognitiveMap({ profileId, action: Action.LEARNING, timeZone });
  try {
    return await ask(zone);
  } catch (reason) {
    if (zone === FALLBACK_ZONE || parseFailure(reason).kind !== "invalid") throw reason;
    return ask(FALLBACK_ZONE);
  }
}

/** What the mosaic takes of a module by its digest; none for a module with no skill graph. */
async function mosaicModuleOf(views: OpenViews, digest: string): Promise<MosaicModule | undefined> {
  const [manifest, graph] = await Promise.all([
    views.get(digest, "manifest"),
    views.areaGraph(digest),
  ]);
  if (manifest === undefined || graph === undefined) return undefined;
  return {
    manifest: manifest.view,
    graph: graph.view,
    tiers: graph.skillTiers,
    areas: graph.skillAreas ?? {},
  };
}

/** The cognitive map of a profile, for its learner, in the zone given. */
export async function readCognitiveMap(
  api: Api,
  views: OpenViews,
  profileId: string,
  zone: string = deviceZone(),
): Promise<CognitiveMap> {
  const map = await answerOf(api, profileId, zone);
  const read = await Promise.all(
    map.modules.map((module) => mosaicModuleOf(views, module.packageDigest)),
  );
  const modules = read.filter((module) => module !== undefined);
  // Asked only for an empty map, whose card it chooses: a map drawn does not wait on it.
  const connected =
    modules.length > 0 ||
    map.modules.length > 0 ||
    (await api.module.listConnectedModules({ profileId })).modules.length > 0;
  return { map, modules, connected };
}
