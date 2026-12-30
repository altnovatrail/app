// The file of an export, put together on this device of a profile or of the whole account: api's
// part as it came, byte for byte; each work api stores, asked one at a time; what this device
// holds of each profile — its unfinished works, its places in lessons and its pages from paper —;
// and the manifest. Read whole by the format before it is handed over, so that there is a file the
// format accepts, or none. A work changed or erased meanwhile begins it again, three times at the
// most; a stop for want of a network keeps the works copied for the next beginning. Nothing of it
// goes anywhere: it is asked for, and stays on the device. The chunk of its own that the window
// loads. No DOM.

import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { GetWorkResponse } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import { WorkKind } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { Device as DeviceFile, Manifest, Work } from "@altnovatrail/spec/exportv15";
import type { Timestamp } from "@bufbuild/protobuf/wkt";
import { ConnectError } from "@connectrpc/connect";
import type { Api } from "../api/client.ts";
import { ApiError, type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import { sayingStale } from "../api/interceptors.ts";
import { base64, PAPER_FORMAT, paperFile } from "../paper/export.ts";
import type { Device } from "../storage/device.ts";
import { openProfile } from "../storage/profile.ts";
import { readRegistry } from "../storage/registry.ts";
import {
  type Files,
  imagesRule,
  instantOf,
  isJson,
  MANIFEST,
  profilesOf,
  refusedPlaces,
  ruling,
} from "./reading.ts";
import { byCodeUnits } from "./schema.ts";
import { type Packed, pack, readZip, writeZip } from "./zip.ts";

/** The version of the export's format this build writes and reads. */
const FORMAT = PAPER_FORMAT;
/** How many times in a row an export begins again for works that change. */
const AGAIN_AT_MOST = 3;

/** Whose data an export holds: the request is an adult's. */
export type Ordered =
  | { readonly what: "account" }
  | { readonly what: "profile"; readonly profileId: string };

/** How far the works are copied; `again`, begun again since one of them changed. */
export interface Progress {
  readonly done: number;
  readonly total: number;
  readonly again: boolean;
}

export type Outcome =
  | { readonly kind: "ready"; readonly file: Blob }
  /** No connection: the works copied are kept for the next beginning. */
  | { readonly kind: "stopped" }
  /** The works were still changing after three new beginnings. */
  | { readonly kind: "changing" }
  /** api writes its part in another version than this build reads, or no longer has the method. */
  | { readonly kind: "old" }
  /** A part could not be read, or the whole is not one the format accepts: what, for the journal. */
  | { readonly kind: "failed"; readonly why: string }
  /** api refused a request. */
  | { readonly kind: "refused"; readonly failure: Failure };

/** The works copied so far, by their paths in the export, for the beginnings of one window. */
export type Copied = Map<string, { readonly instant: string; readonly part: Part }>;

/** A file of the export: ready for the archive, and as the rules of the whole read it. */
interface Part {
  readonly packed: Packed;
  readonly read: unknown;
}

export interface BuildOptions {
  readonly api: Api;
  readonly device: Device;
  readonly ordered: Ordered;
  /** The version of this build of the app. */
  readonly appVersion: string;
  readonly copied: Copied;
  readonly onProgress: (progress: Progress) => void;
  readonly signal: AbortSignal;
}

/** The export cannot be made: what could not be read, or what the format refuses. */
class Unreadable extends Error {}

const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const encoder = new TextEncoder();

/** A time of a contract as the export writes it: RFC 3339 in UTC, to the nanosecond api gave. */
export function timeOf({ seconds, nanos }: Timestamp): string {
  const whole = new Date(Number(seconds) * 1000).toISOString().slice(0, 19);
  let fraction = String(nanos).padStart(9, "0");
  while (fraction.endsWith("0")) fraction = fraction.slice(0, -1);
  return fraction === "" ? `${whole}Z` : `${whole}.${fraction}Z`;
}

/**
 * A file of the app's own, held to its schema as it will be read: by the text written, not by the
 * value it was written from. `slim` leaves of it what the rules of the whole read, so that the
 * bytes of every work and photo do not stay in memory twice: the rule of the pictures is read here,
 * before they go.
 */
async function partOf<T>(file: string, value: T, slim: (value: T) => unknown): Promise<Part> {
  const text = JSON.stringify(value);
  const read = JSON.parse(text) as T;
  const refused = refusedPlaces(file, read);
  if (refused.length === 0) refused.push(...imagesRule({ [file]: read }));
  if (refused.length > 0) throw new Unreadable(refused.slice(0, 5).join(", "));
  return { packed: await pack({ name: file, bytes: encoder.encode(text) }), read: slim(read) };
}

/** The files of api's part, by their paths under api/. */
async function filesOf(part: Uint8Array<ArrayBuffer>): Promise<Record<string, unknown>> {
  const files: Record<string, unknown> = {};
  for (const [name, bytes] of await readZip(part)) {
    const file = `api/${name}`;
    const text = decoder.decode(bytes);
    files[file] = isJson(file) ? JSON.parse(text) : text;
    const refused = refusedPlaces(file, files[file]);
    if (refused.length > 0) throw new Unreadable(refused.slice(0, 5).join(", "));
  }
  return files;
}

const KINDS: Readonly<Partial<Record<WorkKind, Work["kind"]>>> = {
  [WorkKind.HANDWRITING]: "handwriting",
  [WorkKind.DRAWING]: "drawing",
};

/** A stored work as its file: the JSON its bytes hold, and its picture. */
function workFile(profileId: string, work: NonNullable<GetWorkResponse["work"]>): Partial<Work> {
  const { attemptId, kind, storedAt, history, submissions, picture } = work;
  const json = (bytes: Uint8Array) => JSON.parse(decoder.decode(bytes));
  const named = KINDS[kind];
  return {
    format: FORMAT,
    profile_id: profileId,
    attempt_id: attemptId,
    ...(named === undefined ? {} : { kind: named }),
    ...(storedAt === undefined ? {} : { stored_at: timeOf(storedAt) }),
    history: json(history),
    submissions: submissions.map(({ context, historyLength }) => ({
      context: json(context),
      history_length: historyLength,
    })),
    picture: base64(picture),
  };
}

/** What this device holds of a profile: its file of the device, and its pages from paper. */
async function deviceParts(device: Device, profileId: string): Promise<Record<string, Part>> {
  const profile = await openProfile(device, profileId);
  if (profile === undefined) return {};
  const parts: Record<string, Part> = {};
  const { works, lessons, pages, grades } = await profile.exported();
  const file: DeviceFile = {
    format: FORMAT,
    profile_id: profileId,
    attempts: works.map(({ attemptId, history, submissions, widget }) => ({
      attempt_id: attemptId,
      history,
      submissions: submissions.map(({ context, historyLength }) => ({
        context,
        history_length: historyLength,
      })),
      ...(widget === undefined
        ? {}
        : { widget: { seed: widget.seed, version: widget.version, state: widget.state } }),
    })),
    lessons: lessons.map(({ lessonId, digest, passageId, place, demo, walk }) => ({
      lesson: lessonId,
      package_digest: digest,
      lesson_run_id: passageId,
      place,
      ...(walk === undefined ? {} : { stop: walk.stop }),
      demo_states: Object.entries(demo).map(([segment, state]) => ({
        segment: Number(segment),
        demo_state: state,
      })),
    })),
    ...(grades.size === 0
      ? {}
      : {
          course_grades: [...grades]
            .map(([course, grade]) => ({ course, grade }))
            .sort((a, b) => byCodeUnits(a.course, b.course)),
        }),
  };
  const path = `device/${profileId}.json`;
  parts[path] = await partOf(path, file, ({ profile_id }) => ({ profile_id }));
  const listed = await profile.pages();
  if (listed.length !== pages) throw new Unreadable("a page from paper");
  for (const { pageId, tasks } of listed) {
    const page = await profile.page(pageId);
    if (page?.tasks.length !== tasks) throw new Unreadable("a page from paper, or a task of it");
    const at = `paper/${profileId}/${pageId}.json`;
    parts[at] = await partOf(at, await paperFile(profileId, page), (paper) => ({
      ...paper,
      photo: undefined,
      tasks: paper.tasks.map(({ attempt_id, frame }) => ({ attempt_id, frame })),
    }));
  }
  return parts;
}

/** The profiles this device holds a database of. */
async function profilesHere(device: Device): Promise<string[]> {
  const registry = await readRegistry(device);
  return [...(registry?.databases.values() ?? [])].flatMap(({ kind, profileId, erase }) =>
    kind === "profile" && profileId !== undefined && !erase ? [profileId] : [],
  );
}

/** One beginning of an export: what it came to, or "changed" for a work that is no longer the one named. */
async function begin(options: BuildOptions, again: boolean): Promise<Outcome | "changed"> {
  const { api, device, ordered, appVersion, copied, onProgress, signal } = options;
  const account = ordered.what === "account";
  // The device before api: a work that ends in another tab meanwhile leaves the device for api's
  // list, so that read in this order it is in both at the worst, and never in neither.
  const kept = new Map<string, Record<string, Part>>();
  for (const profileId of account ? await profilesHere(device) : [ordered.profileId]) {
    kept.set(profileId, await deviceParts(device, profileId));
  }
  const { part, exportFormatVersion } = account
    ? await api.account.exportAccount({}, { ...sayingStale(), signal })
    : await api.account.exportProfile(
        { profileId: ordered.profileId, action: Action.ADULT },
        { ...sayingStale(), signal },
      );
  if (exportFormatVersion !== String(FORMAT)) return { kind: "old" };
  const bytes = new Uint8Array(part);
  const files = await filesOf(bytes);
  const profiles = [...profilesOf(files)];
  if (!account && profiles.some(([id]) => id !== ordered.profileId)) {
    throw new Unreadable("another profile than the one asked for");
  }

  const works = profiles.flatMap(([profileId, { works }]) =>
    works.map((work) => ({
      ...work,
      profileId,
      path: `works/${profileId}/${work.attempt_id}.json`,
      instant: instantOf(work.stored_at),
    })),
  );
  // A work no longer named, or named of another time, is not copied: it goes from the count too.
  for (const [path, { instant }] of copied) {
    if (!works.some((work) => work.path === path && work.instant === instant)) copied.delete(path);
  }
  const total = works.length;
  onProgress({ done: copied.size, total, again });
  for (const { path, instant, profileId, attempt_id: attemptId, kind } of works) {
    if (copied.has(path)) continue;
    let work: GetWorkResponse["work"];
    try {
      ({ work } = await api.work.getWork(
        { profileId, attemptId, action: Action.ADULT },
        { ...sayingStale(), signal },
      ));
    } catch (reason) {
      if (refusedWith(parseFailure(reason), Cause.NOT_FOUND)) return "changed";
      throw reason;
    }
    if (work === undefined) throw new Unreadable(path);
    const file = workFile(profileId, work);
    if (file.stored_at === undefined || instantOf(file.stored_at) !== instant) return "changed";
    if (file.kind !== kind) return "changed";
    const made = await partOf(path, file, ({ profile_id, attempt_id, kind, stored_at }) => ({
      profile_id,
      attempt_id,
      kind,
      stored_at,
    }));
    copied.set(path, { instant, part: made });
    onProgress({ done: copied.size, total, again: false });
  }

  const built = new Date(device.now());
  const manifest: Manifest = {
    format: FORMAT,
    scope: ordered.what,
    built_at: built.toISOString(),
    app_version: appVersion,
    api_format: exportFormatVersion,
  };
  const own: Record<string, Part> = {
    [MANIFEST]: await partOf(MANIFEST, manifest, (value) => value),
  };
  // A profile here that api no longer names is deleted, and the device erases it by itself.
  for (const [profileId] of profiles) Object.assign(own, kept.get(profileId));
  for (const { path } of works) own[path] = copied.get(path)?.part as Part;
  signal.throwIfAborted();
  const whole: Files = {
    ...files,
    ...Object.fromEntries(Object.entries(own).map(([path, { read }]) => [path, read])),
  };
  const reading = ruling(whole);
  if (!("accepted" in reading)) {
    throw new Unreadable(`${reading.refused_by}: ${reading.names.slice(0, 5).join(", ")}`);
  }
  const [first, ...rest] = Object.values(own).map(({ packed }) => packed);
  const stored = await pack({ name: "api.zip", bytes, stored: true });
  return { kind: "ready", file: writeZip([first as Packed, stored, ...rest], built) };
}

/**
 * The file of the export ordered, or why there is none. Rejects only once `signal` is aborted:
 * nobody waits for it then.
 */
export async function buildExport(options: BuildOptions): Promise<Outcome> {
  try {
    for (let begun = 0; begun <= AGAIN_AT_MOST; begun += 1) {
      const made = await begin(options, begun > 0);
      if (made !== "changed") return made;
      if (begun < AGAIN_AT_MOST) options.onProgress({ done: 0, total: 0, again: true });
    }
    return { kind: "changing" };
  } catch (reason) {
    options.signal.throwIfAborted();
    if (!(reason instanceof ConnectError || reason instanceof ApiError)) {
      return { kind: "failed", why: reason instanceof Error ? reason.message : String(reason) };
    }
    const failure = parseFailure(reason);
    if (failure.kind === "offline") return { kind: "stopped" };
    if (failure.kind === "stale") return { kind: "old" };
    return { kind: "refused", failure };
  }
}
