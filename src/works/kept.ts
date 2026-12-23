// A stored work as this device compares it with its own, and when api kept each, with no DOM. A history of writing only grows, and
// so do the submissions: of two works of one attempt either one goes on from the other — it begins
// with everything the other holds — or the two parted, each written on a device of its own, and then
// neither may take the other's place.
import type { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { StoredWork } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { HistoryEvent } from "@altnovatrail/spec/canvas";
import type { Timestamp } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { sameJson } from "../lesson/interactive/walk.ts";
import type { DeviceWork } from "../storage/profile.ts";

/** What two works are compared by. */
export type Written = Pick<DeviceWork, "history" | "submissions">;

/** A time of api's as the device keeps it: to the last digit, which a Date would drop. */
export function instantOf(time: Timestamp | undefined): string | undefined {
  if (time === undefined) return undefined;
  return `${time.seconds}.${String(time.nanos).padStart(9, "0")}`;
}

/** The time `instantOf` wrote, for a request. */
export function timeOf(at: string): { readonly seconds: bigint; readonly nanos: number } {
  const [seconds = "0", nanos = "0"] = at.split(".");
  return { seconds: BigInt(seconds), nanos: Number(nanos) };
}

/** When api kept each work of a profile, by its attempt. */
export async function keptAt(
  api: Api,
  profileId: string,
  action: Action,
): Promise<ReadonlyMap<string, string>> {
  const { works } = await api.work.listWorks({ profileId, action });
  return new Map(works.map((each) => [each.attemptId, instantOf(each.storedAt) ?? ""]));
}

const decoder = new TextDecoder("utf-8", { fatal: true });
const parsed = (bytes: Uint8Array): unknown => JSON.parse(decoder.decode(bytes));

/** What a stored work holds, as the device keeps it. One that cannot be read throws. */
export function writtenOf(work: StoredWork): Written {
  const history = parsed(work.history);
  if (!Array.isArray(history)) throw new Error("a stored work with no history");
  return {
    history: history as HistoryEvent[],
    submissions: work.submissions.map(({ context, historyLength }) => ({
      context: parsed(context) as DeviceWork["submissions"][number]["context"],
      historyLength,
    })),
  };
}

/** Whether a work begins with everything the other holds: it goes on from it, or is the same. */
export function goesOnFrom(work: Written, from: Written): boolean {
  // As it goes over the wire: a field left `undefined` is not there.
  const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  const begins = (all: readonly unknown[], first: readonly unknown[]) =>
    first.length <= all.length && first.every((each, i) => sameJson(plain(each), plain(all[i])));
  return begins(work.history, from.history) && begins(work.submissions, from.submissions);
}
