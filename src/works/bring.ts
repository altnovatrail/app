// A work begun on another device, brought to this one as its task opens, with no DOM: api says with
// the open attempt when the work it keeps was put, and `GetWork` gives it. It is asked for only while
// this device holds nothing the server does not: a newer record here stays, and goes to the server
// with the next Check. A work read that does not go on from what is here takes no place either: the
// two parted, the server's stands there and this device's here.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { StoredWork } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { TracingState } from "@altnovatrail/spec/canvas";
import type { Timestamp } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { parseFailure, refusedWith } from "../api/failure.ts";
import { type Attempt, covers, type DeviceWork, type Profile } from "../storage/profile.ts";
import { goesOnFrom, instantOf, writtenOf } from "./kept.ts";

/** The work the server keeps of an attempt that opens, when this device has not all of it. */
export interface Elsewhere {
  /** When api kept it, by `instantOf`. */
  readonly at: string;
  /** This device holds an older part of it: the learner may go on with that. */
  readonly held: boolean;
}

/** A work brought, as the sheet draws it. */
export interface Brought {
  readonly history: DeviceWork["history"];
  readonly submissions: DeviceWork["submissions"];
  /** The width its statement is drawn at, px: its strokes lie on the words drawn so; none in a build's work from before the width. */
  readonly statementWidth: number | undefined;
  /** Where its tracing paper lay at its last submission. */
  readonly tracing: TracingState | undefined;
}

/**
 * Whether the server's work of an attempt is to be brought as it opens: `storedAt` is when api kept
 * it, and `work` and `attempt` are what this device holds.
 */
export function elsewhere(
  storedAt: Timestamp | undefined,
  attempt: Pick<Attempt, "stored"> | undefined,
  work: DeviceWork | undefined,
): Elsewhere | undefined {
  const at = instantOf(storedAt);
  if (at === undefined) return undefined;
  const held = { history: work?.history.length ?? 0, submissions: work?.submissions.length ?? 0 };
  if (held.history === 0 && held.submissions === 0) return { at, held: false };
  const mark = attempt?.stored;
  // Written here since the server had it, or never put: the newer record stands.
  if (!covers(mark, held)) return undefined;
  return mark?.at === at && mark.behind !== true ? undefined : { at, held: true };
}

/**
 * The work the server keeps of an attempt, and on this device from now on, `attempt` as it begins
 * here, its width for a work that names none; none when what is here
 * stays — newer, parted from it, or the server keeps none any more. A read that fails throws.
 */
export async function bring(
  api: Api,
  profileId: string,
  profile: Profile | undefined,
  attempt: Omit<Attempt, "changedAt" | "stored" | "unsent" | "ended">,
): Promise<Brought | undefined> {
  const { attemptId } = attempt;
  let kept: StoredWork | undefined;
  try {
    kept = (await api.work.getWork({ profileId, attemptId, action: Action.LEARNING })).work;
  } catch (reason) {
    // Erased meanwhile: there is nothing to bring.
    if (!refusedWith(parseFailure(reason), Cause.NOT_FOUND)) throw reason;
  }
  const at = instantOf(kept?.storedAt);
  if (kept === undefined || at === undefined) return undefined;
  const theirs = writtenOf(kept);
  const statementWidth = kept.statementWidth > 0 ? kept.statementWidth : attempt.statementWidth;
  const ours = await profile?.work(attemptId);
  if (ours !== undefined && !goesOnFrom(theirs, ours)) {
    const mark = await profile?.mark(attemptId);
    const held = { history: ours.history.length, submissions: ours.submissions.length };
    // All of ours was there once, and another work took its place: neither takes the other's now.
    if (covers(mark?.stored, held)) await profile?.markParted(attemptId).catch(() => {});
    return undefined;
  }
  const saved = await profile?.takeWork(
    { ...attempt, ...(statementWidth === undefined ? {} : { statementWidth }) },
    { ...theirs, at },
    { history: ours?.history.length ?? 0, submissions: ours?.submissions.length ?? 0 },
  );
  // Written here while it was read, as in another tab: what is here stays.
  if (saved === "newer") return undefined;
  return { ...theirs, statementWidth, tracing: placeOf(theirs.submissions.at(-1)?.context) };
}

/** Where the paper lay, as the canvas takes it: it throws at any other, which the screen would not outlive. */
function placeOf(context: { readonly tracing?: unknown } | undefined): TracingState | undefined {
  const tracing = context?.tracing as Partial<TracingState> | null | undefined;
  const at: unknown = tracing?.at;
  const placed =
    Array.isArray(at) &&
    at.length === 2 &&
    at.every(Number.isFinite) &&
    typeof tracing?.hidden === "boolean" &&
    (tracing.scale === undefined || (tracing.scale >= 0.4 && tracing.scale <= 4));
  return placed ? (tracing as TracingState) : undefined;
}
