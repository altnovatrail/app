// The works of a profile as their window lists them, with no DOM: those `ListWorks` names, each with
// what this device holds of it, and those of this device alone, with why. A mark of the device holds
// only of a work api names, put when the mark says: one erased from elsewhere, or by a storage switched
// off and on on another device, is said to be here alone.
import type { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { type StoredWorkInfo, WorkKind } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { Api } from "../api/client.ts";
import type { Device } from "../storage/device.ts";
import { covers, type HeldWork, openProfile } from "../storage/profile.ts";
import { instantOf } from "./kept.ts";

/**
 * Where a work on the server lies: here as well; here as well, with newer writing; here an older part
 * of it; here another of the same task, from which it parted; or there alone.
 */
export type Lies = "both" | "newer-here" | "older-here" | "own-here" | "server";

/** Why a work is on this device alone. */
export type Alone = "offline" | "too-large" | "waits" | "erased" | "next-check";

export interface ServerWork {
  readonly attemptId: string;
  /** The title of its module; empty where api gave none. */
  readonly title: string;
  readonly at: number;
  readonly size: number;
  readonly drawing: boolean;
  readonly lies: Lies;
}

export interface LocalWork {
  readonly attemptId: string;
  readonly digest: string;
  readonly at: number;
  readonly why: Alone;
}

export interface Works {
  readonly server: readonly ServerWork[];
  readonly local: readonly LocalWork[];
}

function liesOf(kept: StoredWorkInfo, held: HeldWork | undefined): Lies {
  if (held === undefined) return "server";
  if (held.unsent === "other-work") return "own-here";
  const same = held.stored?.at === instantOf(kept.storedAt);
  if (covers(held.stored, held)) {
    return same && held.stored?.behind !== true ? "both" : "older-here";
  }
  return same ? "newer-here" : "own-here";
}

function whyAlone({ unsent, ended }: HeldWork): Alone {
  if (unsent === "offline" || unsent === "too-large" || unsent === "erased") return unsent;
  return ended || unsent !== undefined ? "waits" : "next-check";
}

/** The two lists, from what api names and what this device holds. */
export function worksOf(kept: readonly StoredWorkInfo[], held: readonly HeldWork[]): Works {
  const here = new Map(held.map((each) => [each.attemptId, each]));
  const there = new Set(kept.map(({ attemptId }) => attemptId));
  return {
    server: kept.map((each) => ({
      attemptId: each.attemptId,
      title: each.moduleTitle,
      at: Number(each.storedAt?.seconds ?? 0n) * 1000,
      size: Number(each.sizeBytes),
      drawing: each.kind === WorkKind.DRAWING,
      lies: liesOf(each, here.get(each.attemptId)),
    })),
    local: held
      .filter(({ attemptId }) => !there.has(attemptId))
      .map((each) => ({
        attemptId: each.attemptId,
        digest: each.digest,
        at: each.changedAt,
        why: whyAlone(each),
      })),
  };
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

/** The works of a profile, read from api and from this device, whose marks api's word corrects. */
export async function readWorks(
  api: Api,
  device: Device,
  profileId: string,
  action: Action,
  screenLanguage: string,
): Promise<Works> {
  const { works } = await api.work.listWorks({ profileId, action, screenLanguage });
  const profile = await openProfile(device, profileId).catch(() => undefined);
  const marks = new Map(works.map((each) => [each.attemptId, instantOf(each.storedAt) ?? ""]));
  await profile?.markListed(marks).catch(() => {});
  return worksOf(works, (await profile?.heldWorks().catch(() => [])) ?? []);
}
