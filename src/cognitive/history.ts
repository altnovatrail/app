// The history of the cognitive map as the tab Progress reads it: `GetMapHistory` by the learner's
// action, the state of the map at the end of each of the last twelve weeks, the current one last,
// and since when each item of the goal has stood in it. The request names the device's time zone,
// by which a week begins on Monday, with the map's fallback to "UTC": the zone that answered tells
// the weeks' dates. A profile in its first week has the current week alone, and so no history yet.
// No DOM.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { GetMapHistoryResponse } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { Api } from "../api/client.ts";
import { deviceZone, inZone } from "./read.ts";

/** The history read: the answer, the zone its weeks begin by, and the moment it was read at. */
export interface MapHistory {
  readonly answer: GetMapHistoryResponse;
  readonly zone: string;
  /** The device's time of the read, at which the current week is drawn. */
  readonly at: Date;
}

/** The history of a profile's cognitive map, for its learner, in the zone given. */
export async function readMapHistory(
  api: Api,
  profileId: string,
  zone: string = deviceZone(),
): Promise<MapHistory> {
  const { answer, zone: answered } = await inZone(zone, (timeZone) =>
    api.progress.getMapHistory({ profileId, action: Action.LEARNING, timeZone }),
  );
  return { answer, zone: answered, at: new Date() };
}

/** Whether the history has weeks to show: more than the current one. */
export function hasHistory(history: MapHistory): boolean {
  return history.answer.weeks.length > 1;
}
