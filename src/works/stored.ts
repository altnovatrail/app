// The works of a profile on the server (`WorkService` of the contract), with
// no DOM: while the profile's storage of works is on, `PutWork` keeps each work as the device holds
// it — the history of writing, the contexts of its submissions and the picture the canvas draws of
// it — at each submission, when its attempt closes, and when the storage is switched on. A work
// over 4 MiB goes nowhere, and one that did not go through stays on the device, with why, and goes
// again as the profile opens or the connection comes back: only what the server is known to hold
// marks how much of the work it keeps, and the page This device warns of the loss of every work no
// mark covers.
//
// Two devices may hold one attempt. A `PutWork` names the work whose place it takes, and api refuses
// it where another is there. The device then reads that one: where its own goes on from it, it goes
// over it; where the server's goes on from its own, there is nothing to send; and where the two
// parted, the server's stands and the device keeps its own. So no work takes the place of what it
// does not hold, unless the learner chose a clean sheet. The works go one after another, each as the
// device holds it once its turn comes.
import type { Profile as Learner } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  StoredWork,
  StoredWorkSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { HistoryEvent } from "@altnovatrail/spec/canvas";
import type { MessageInitShape } from "@bufbuild/protobuf";
import { Code } from "@connectrpc/connect";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import { covers, type DeviceWork, type Profile, type WorkMark } from "../storage/profile.ts";
import { goesOnFrom, instantOf, timeOf, writtenOf } from "./kept.ts";

/** The largest work the server keeps, as `StoredWork` counts it: 4 MiB. */
export const MAX_WORK = 4_194_304;

/**
 * What came of a work: the server keeps it, or one that goes on from it; over 4 MiB, by app's count
 * or api's; the storage is off; api has no `WorkService`; no answer; another refusal; another
 * device's work is there, from which it parted; or it was erased there, with nothing new since.
 */
export type Put =
  | "kept"
  | "too-large"
  | "storage-off"
  | "absent"
  | "offline"
  | "refused"
  | "other-work"
  | "erased";

/** The picture of a history: the PNG the canvas draws of the strokes it holds. */
export type Draw = (history: readonly HistoryEvent[]) => Promise<Blob>;

const encoder = new TextEncoder();
const json = (value: unknown) => encoder.encode(JSON.stringify(value));

/**
 * The work as `PutWork` carries it, without `kind` and `stored_at`, which api sets: the history the
 * JSON array of it and each context the JSON object of it, in UTF-8, as the canvas gave them, and
 * the picture. None when it is larger than the server keeps: the sum of the bytes of the history,
 * of the contexts and of the picture.
 */
export function storedWork(
  work: DeviceWork,
  picture: Uint8Array,
): MessageInitShape<typeof StoredWorkSchema> | undefined {
  const history = json(work.history);
  const submissions = work.submissions.map(({ context, historyLength }) => ({
    context: json(context),
    historyLength,
  }));
  const size = submissions.reduce(
    (sum, { context }) => sum + context.length,
    history.length + picture.length,
  );
  if (size > MAX_WORK) return undefined;
  return {
    attemptId: work.attemptId,
    history,
    submissions,
    picture,
    ...(work.statementWidth === undefined ? {} : { statementWidth: work.statementWidth }),
  };
}

export interface SenderOptions {
  readonly api: Api;
  readonly profileId: string;
  readonly draw: Draw;
  /** Whether the profile's storage of works is on, as the tab knows it now. */
  readonly storageOn: () => boolean;
  /** api said the storage is off: the profile read again, as after `SetWorkStorage`. */
  readonly onProfile: (profile: Learner) => void;
}

/** The works of one profile, sent one after another. */
export interface Sender {
  /** Whether the server is to keep the profile's works now. */
  readonly on: () => boolean;
  /** Sends the work of an attempt; none while the storage is off, or with nothing written. */
  readonly put: (profile: Profile, attemptId: string) => Promise<Put | undefined>;
  /** Every work the profile keeps but an empty one: the storage switched on. */
  readonly putAll: (profile: Profile) => Promise<void>;
  /** The work of an attempt that ended: sent, and off the device once the server has it. */
  readonly close: (profile: Profile, attemptId: string) => Promise<Put | undefined>;
  /** The works that did not go before, and those of attempts that ended, sent again. */
  readonly resume: (profile: Profile) => Promise<void>;
  /**
   * The server's copies of the profile gone, the storage switched off: a `PutWork` still going marks
   * nothing when it comes back.
   */
  readonly forget: () => void;
}

/** The sends of the tab, one after another. */
let queue: Promise<unknown> = Promise.resolve();

/** How many times the server's copies of each profile went, as the tab learnt of it. */
const epochs = new Map<string, number>();

function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const done = queue.then(job);
  queue = done.catch(() => {});
  return done;
}

/**
 * How many times a work goes before its reading of the server's is given up: another device may put
 * its own between the reading and the put.
 */
const ROUNDS = 4;

export function createSender(options: SenderOptions): Sender {
  const { api, profileId, draw } = options;
  // api said the storage is off before the profile the tab holds says so: no other work goes
  // until it does.
  let off = false;
  const storageOn = () => {
    const on = options.storageOn();
    if (!on) off = false;
    return on && !off;
  };
  const forget = () => {
    epochs.set(profileId, (epochs.get(profileId) ?? 0) + 1);
  };

  /** The profile again, from the account, and its marks gone: the server keeps no copy now. */
  async function storageOff(profile: Profile): Promise<void> {
    off = true;
    forget();
    await profile.clearStored().catch(() => {});
    const account = await api.account.getAccount({}).catch(() => undefined);
    const changed = account?.account?.profiles.find((one) => one.profileId === profileId);
    if (changed !== undefined) options.onProfile(changed);
  }

  /** What a `PutWork` that did not go through came to, its reason kept with the work. */
  async function refusal(profile: Profile, attemptId: string, failure: Failure): Promise<Put> {
    if (refusedWith(failure, Cause.STORAGE_OFF)) {
      await storageOff(profile);
      return "storage-off";
    }
    // A message larger than api reads, refused before it is parsed, with no refusal.
    const unread = failure.kind === "unknown" && failure.code === Code.ResourceExhausted;
    const came =
      unread || refusedWith(failure, Cause.WORK_TOO_LARGE)
        ? "too-large"
        : failure.kind === "offline"
          ? "offline"
          : "refused";
    await profile.markUnsent(attemptId, came).catch(() => {});
    return failure.kind === "stale" ? "absent" : came;
  }

  /**
   * The server keeps another work of the attempt than the one this device knew of: what is to be
   * done with this device's, or none when it is to go again.
   */
  async function settle(
    profile: Profile,
    work: DeviceWork,
    mark: WorkMark,
  ): Promise<Put | undefined> {
    let kept: StoredWork | undefined;
    try {
      const request = { profileId, attemptId: work.attemptId, action: Action.LEARNING };
      kept = (await api.work.getWork(request)).work;
    } catch (reason) {
      const failure = parseFailure(reason);
      if (!refusedWith(failure, Cause.NOT_FOUND)) return refusal(profile, work.attemptId, failure);
    }
    const { attemptId } = work;
    const ours = { history: work.history.length, submissions: work.submissions.length };
    if (kept === undefined) {
      // Erased there. What the learner has written since goes; what the server had does not again.
      if (covers(mark.stored, ours)) {
        await profile.markErased(attemptId);
        return "erased";
      }
      await profile.markNone(attemptId);
      return undefined;
    }
    const at = instantOf(kept.storedAt);
    const theirs = writtenOf(kept);
    if (goesOnFrom(theirs, work)) {
      const same =
        theirs.history.length === ours.history && theirs.submissions.length === ours.submissions;
      await profile.markStored(attemptId, {
        ...ours,
        ...(at === undefined ? {} : { at }),
        ...(same ? {} : { behind: true }),
      });
      return "kept";
    }
    if (at !== undefined && goesOnFrom(work, theirs)) {
      await profile.markStored(attemptId, {
        history: theirs.history.length,
        submissions: theirs.submissions.length,
        at,
      });
      return undefined;
    }
    await profile.markParted(attemptId);
    return "other-work";
  }

  /** Sends a work in its turn, over the one the server is known to keep and over no other. */
  async function sendNow(profile: Profile, attemptId: string): Promise<Put | undefined> {
    for (let round = 0; round < ROUNDS; round++) {
      if (!storageOn()) return "storage-off";
      const [work, mark] = [await profile.work(attemptId), await profile.mark(attemptId)];
      if (work === undefined || mark === undefined) return undefined;
      const held = { history: work.history.length, submissions: work.submissions.length };
      // Nothing written needs no copy.
      if (held.history === 0 && held.submissions === 0) return undefined;
      if (mark.unsent === "erased" || mark.unsent === "other-work") return mark.unsent;
      const { stored } = mark;
      const known = stored?.behind === true ? undefined : stored?.at;
      if (stored?.at !== undefined && covers(stored, held)) return "kept";
      const epoch = epochs.get(profileId) ?? 0;
      const overtaken = () => (epochs.get(profileId) ?? 0) !== epoch;
      const picture = new Uint8Array(await (await draw(work.history)).arrayBuffer());
      const message = storedWork(work, picture);
      if (message === undefined) {
        await profile.markUnsent(attemptId, "too-large");
        return "too-large";
      }
      try {
        const answer = await api.work.putWork({
          profileId,
          work: message,
          replaces:
            known === undefined
              ? { case: "replacesNone", value: true }
              : { case: "replacesStoredAt", value: timeOf(known) },
        });
        if (overtaken()) return "storage-off";
        const at = instantOf(answer.work?.storedAt);
        await profile
          .markStored(attemptId, { ...held, ...(at === undefined ? {} : { at }) })
          .catch(() => {});
        return "kept";
      } catch (reason) {
        const failure = parseFailure(reason);
        if (overtaken()) return "storage-off";
        if (!refusedWith(failure, Cause.WORK_CHANGED)) return refusal(profile, attemptId, failure);
      }
      const settled = await settle(profile, work, mark);
      if (settled !== undefined) return settled;
    }
    await profile.markUnsent(attemptId, "refused");
    return "refused";
  }

  /** The works the server keeps, when each was put, and this device's marks of no other. */
  async function listed(profile: Profile): Promise<ReadonlyMap<string, string>> {
    const { works } = await api.work.listWorks({ profileId, action: Action.LEARNING });
    const kept = new Map(works.map((each) => [each.attemptId, instantOf(each.storedAt) ?? ""]));
    await profile.markListed(kept);
    return kept;
  }

  /**
   * Whether the server has the work of an attempt that ended, so that it may leave the device: sent
   * now, or found there still, as another device may have put its own since.
   */
  async function closeNow(profile: Profile, attemptId: string): Promise<Put | undefined> {
    const before = await profile.mark(attemptId);
    let came = await sendNow(profile, attemptId);
    if (came === "kept" && before?.stored?.at !== undefined) {
      const mark = await profile.mark(attemptId);
      if (mark?.stored?.at === before.stored.at) {
        const at = (await listed(profile)).get(attemptId);
        const work = await profile.work(attemptId);
        if (at === undefined) came = "erased";
        else if (at !== before.stored.at && work !== undefined) {
          came = (await settle(profile, work, mark)) ?? (await sendNow(profile, attemptId));
        }
      }
    }
    // Erased there on purpose, or kept nowhere but here by a storage now off: it ends as it would.
    if (came === undefined || came === "kept" || came === "erased" || came === "storage-off") {
      await profile.workLeft(attemptId);
    }
    return came;
  }

  const close = (profile: Profile, attemptId: string) =>
    inTurn(() => closeNow(profile, attemptId)).catch(() => undefined);
  const put = async (profile: Profile, attemptId: string) =>
    storageOn() ? inTurn(() => sendNow(profile, attemptId)).catch((): Put => "refused") : undefined;
  return {
    on: storageOn,
    put,
    close,
    async putAll(profile) {
      const held = await profile.heldWorks().catch(() => []);
      await Promise.all(
        held.map(({ attemptId, ended }) => (ended ? close : put)(profile, attemptId)),
      );
    },
    async resume(profile) {
      const waiting = (await profile.heldWorks().catch(() => [])).filter(
        ({ ended, unsent }) =>
          (ended && unsent !== "too-large") ||
          unsent === "offline" ||
          unsent === "refused" ||
          unsent === "other-work",
      );
      if (waiting.length === 0 || !storageOn()) return;
      const kept = await listed(profile).catch(() => undefined);
      if (kept === undefined) return;
      for (const { attemptId, ended, unsent } of waiting) {
        if (unsent === "other-work") {
          // The one it parted from is there still: nothing of this device takes its place.
          if (kept.has(attemptId)) continue;
          await profile.markNone(attemptId).catch(() => {});
        }
        await (ended ? close : put)(profile, attemptId);
      }
    },
    forget,
  };
}
