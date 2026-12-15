// The open views of a package by its digest: from the shared cache when
// it keeps them, otherwise from api by Connect GET, and kept then. A view is the JSON of the module
// format, read by the types of @altnovatrail/spec, in a version of the format the build reads,
// `FORMATS`; a view in another version is the build's to give up on: a reload is offered,
// and the cache keeps none of it. A part the module does not have is no view, and the
// cache keeps that too. Beside a manifest come the counts of the package's tasks, all and by skill;
// where they are wanted, a manifest kept without them is asked for again. The example tasks of a package, and those of
// each of its skills, are no view the cache keeps: each is the open view of a task, asked anew. A call waits 30 s at most, by its own signal: a deadline in a header would
// make the request one with a preflight. No DOM.
import type { OpenView } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { Code, ConnectError } from "@connectrpc/connect";
import { type Api, TIMEOUT_MS } from "../api/client.ts";
import { ApiError } from "../api/failure.ts";
import { type Cache, type CachedView, openCache, type ViewKind } from "../storage/cache.ts";
import type { Device } from "../storage/device.ts";

/** The versions of the module format this build reads: the window of the build. */
export const FORMATS: readonly string[] = ["0.6", "0.7", "0.8", "0.9"];

/** The types of the open views, by their kind. */
export interface Views {
  readonly manifest: open.Manifest;
  readonly "skill-graph": open.SkillGraph;
  readonly techniques: open.Techniques;
  readonly "solving-steps": open.SolvingSteps;
  readonly classes: open.Classes;
  readonly memo: open.Memo;
}

/** How many tasks a package holds, all and by the local ID of each skill they train. */
export interface TaskCounts {
  readonly tasks: number;
  /** A skill that no task trains is no key. */
  readonly bySkill: Readonly<Record<string, number>>;
}

/**
 * A view read, and beside a skill graph the tier and the area of each skill, by its local ID;
 * beside a manifest the counts of the package's tasks and its lessons.
 */
export interface Opened<K extends ViewKind> {
  readonly view: Views[K];
  readonly skillTiers: Readonly<Record<string, number>>;
  /** Beside a skill graph: the area of each skill; none on a graph kept without the areas. */
  readonly skillAreas?: Readonly<Record<string, string>>;
  readonly counts?: TaskCounts;
  /** Each lesson of the module once, the same for every viewer; 0 for a module without lessons. */
  readonly lessons?: number;
}

/** An example task of a package, as its module's page shows it: neither an attempt nor its task. */
export interface ExampleTask {
  readonly task: open.Task;
  /** The ID of its band, one of the manifest's. */
  readonly bandId: string;
  /** How hard it is within its band, 1 to 5. */
  readonly difficulty: number;
  /** The local IDs of its primary skills, each once. */
  readonly skillIds: readonly string[];
}

export interface OpenViewsOptions {
  readonly api: Api;
  readonly device: Device;
  /** A view in a version the build does not read: a reload is offered. */
  readonly stale: () => void;
  /** Whether this tab has learnt that api no longer gives the package: its views are kept no more. */
  readonly withdrawn?: (digest: string) => boolean;
}

/** What api answers for a kind of view: its open view, and the tiers beside a skill graph. */
async function ask(
  api: Api,
  kind: ViewKind,
  packageDigest: string,
  signal: AbortSignal,
): Promise<CachedView> {
  const kept = (
    view: OpenView | undefined,
    beside: Omit<CachedView, "json" | "version"> = {},
  ): CachedView =>
    view === undefined ? {} : { json: view.json, version: view.moduleFormatVersion, ...beside };
  const options = { signal };
  switch (kind) {
    case "manifest": {
      const answer = await api.views.getManifest({ packageDigest }, options);
      return kept(answer.manifest, {
        taskCount: answer.taskCount,
        skillTaskCounts: answer.skillTaskCounts,
        lessonCount: answer.lessonCount,
      });
    }
    case "skill-graph": {
      const answer = await api.views.getSkillGraph({ packageDigest }, options);
      return kept(answer.skillGraph, {
        skillTiers: answer.skillTiers,
        skillAreas: answer.skillAreas,
      });
    }
    case "techniques":
      return kept((await api.views.getTechniques({ packageDigest }, options)).techniques);
    case "solving-steps":
      return kept((await api.views.getSolvingSteps({ packageDigest }, options)).solvingSteps);
    case "classes":
      return kept((await api.views.getClasses({ packageDigest }, options)).classes);
    case "memo":
      return kept((await api.views.getMemo({ packageDigest }, options)).memo);
  }
}

/** Asks api with a deadline of its own, which no header names. */
async function inTime<T>(ms: number, call: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new ConnectError("no answer in time", Code.DeadlineExceeded)),
    ms,
  );
  try {
    return await call(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** Whether a version X.Y.Z of a module is later than another, by its three numbers. */
function newer(version: string, than: string): boolean {
  const a = version.split(".").map(Number);
  const b = than.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/** The JSON of a view, read; `undefined` for bytes that are no JSON. */
function parsed(json: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json));
  } catch {
    return undefined;
  }
}

export class OpenViews {
  private readonly options: OpenViewsOptions;
  /** The cache of the account signed in, opened once: none before sign-in, asked for again. */
  private cache: Promise<Cache | undefined> | undefined;
  /** How long a call waits, ms; the tests make it shorter. */
  timeoutMs = TIMEOUT_MS;
  /** The reads under way: a view asked for twice at once is asked of api once. */
  private readonly going = new Map<string, Promise<unknown>>();

  constructor(options: OpenViewsOptions) {
    this.options = options;
  }

  private async opened(): Promise<Cache | undefined> {
    this.cache ??= openCache(this.options.device).catch(() => undefined);
    const cache = await this.cache;
    if (cache === undefined) this.cache = undefined;
    return cache;
  }

  /** A view of a package, or `undefined` when the module has no such part. */
  get<K extends ViewKind>(digest: string, kind: K): Promise<Opened<K> | undefined> {
    const key = `${digest} ${kind}`;
    let read = this.going.get(key) as Promise<Opened<K> | undefined> | undefined;
    if (read === undefined) {
      read = this.read(digest, kind).finally(() => this.going.delete(key));
      this.going.set(key, read);
    }
    return read;
  }

  /** A view, from the cache unless `fresh`, which asks `api` and keeps its answer in its place. */
  private async read<K extends ViewKind>(
    digest: string,
    kind: K,
    fresh = false,
  ): Promise<Opened<K> | undefined> {
    const cache = await this.opened();
    let view = fresh ? undefined : await cache?.get(digest, kind).catch(() => undefined);
    // A view kept in a version this build does not read is one api may give anew in another.
    if (view?.json !== undefined && !FORMATS.includes(view.version ?? "")) {
      await cache?.forget(digest, kind);
      view = undefined;
    }
    const kept = view !== undefined;
    if (view === undefined) {
      view = await inTime(this.timeoutMs, (signal) => ask(this.options.api, kind, digest, signal));
    }
    if (view.json === undefined) {
      if (!kept) await this.keep(cache, digest, kind, view);
      return undefined;
    }
    const read = this.parseView(view.json, view.version ?? "");
    if (!kept) await this.keep(cache, digest, kind, view);
    return {
      view: read as Views[K],
      skillTiers: view.skillTiers ?? {},
      ...(view.skillAreas === undefined ? {} : { skillAreas: view.skillAreas }),
      ...(view.taskCount === undefined
        ? {}
        : { counts: { tasks: view.taskCount, bySkill: view.skillTaskCounts ?? {} } }),
      ...(view.lessonCount === undefined ? {} : { lessons: view.lessonCount }),
    };
  }

  /**
   * The manifest of a package with the counts of its tasks and its lessons: one kept without either
   * is asked anew.
   */
  async countedManifest(digest: string): Promise<Opened<"manifest"> | undefined> {
    const read = await this.get(digest, "manifest");
    if (read === undefined || (read.counts !== undefined && read.lessons !== undefined))
      return read;
    const cache = await this.opened();
    await cache?.forget(digest, "manifest");
    return this.get(digest, "manifest");
  }

  /**
   * The skill graph of a package with the area of each skill: one kept without the areas is asked
   * anew, and stays kept until the new one comes in its place.
   */
  async areaGraph(digest: string): Promise<Opened<"skill-graph"> | undefined> {
    const read = await this.get(digest, "skill-graph");
    if (read === undefined || read.skillAreas !== undefined) return read;
    return this.read(digest, "skill-graph", true);
  }

  /**
   * The example tasks of a package, in the order of its manifest's: none where it names none. Each
   * task's view is read by the window of versions, as an attempt's.
   */
  async examples(digest: string): Promise<ExampleTask[]> {
    const answer = await inTime(this.timeoutMs, (signal) =>
      this.options.api.views.getExamples({ packageDigest: digest }, { signal }),
    );
    return answer.examples.flatMap((example) =>
      example.task === undefined
        ? []
        : [
            {
              task: this.parseView(
                example.task.json,
                example.task.moduleFormatVersion,
              ) as open.Task,
              bandId: example.bandId,
              difficulty: example.difficulty,
              skillIds: example.skillIds,
            },
          ],
    );
  }

  /**
   * The example tasks of each skill of a package, by the skill's local ID, in the order api picked
   * them: a skill with none is no key. Each task's view is read by the window of versions, as an
   * attempt's; the HTTP cache, not the cache of views, keeps the answer.
   */
  async skillExamples(digest: string): Promise<Readonly<Record<string, readonly open.Task[]>>> {
    const answer = await inTime(this.timeoutMs, (signal) =>
      this.options.api.views.getSkillExamples({ packageDigest: digest }, { signal }),
    );
    return Object.fromEntries(
      Object.entries(answer.skills).map(([skill, examples]) => [
        skill,
        examples.tasks.map(
          (task) => this.parseView(task.json, task.moduleFormatVersion) as open.Task,
        ),
      ]),
    );
  }

  /**
   * An open view that came in an answer of another service — the task of an attempt, its solution —
   * read by the same window of versions: one in a version the build does not read offers a reload,
   * and bytes that are no JSON are a fault of the answer.
   */
  parseView(json: Uint8Array, version: string): unknown {
    if (!FORMATS.includes(version)) {
      this.options.stale();
      throw new ApiError({ kind: "stale" });
    }
    const read = parsed(json);
    if (read === undefined) throw new ApiError({ kind: "invalid" });
    return read;
  }

  /**
   * The manifests the cache keeps, by module, each of its latest version there, in one pass and with
   * no request: how a module with no current version for the learner is named (ModuleService in the
   * contract). None before sign-in, and none in a version this build does not read or without a
   * module ID and version to go by.
   */
  async keptManifests(): Promise<ReadonlyMap<string, open.Manifest>> {
    const found = new Map<string, open.Manifest>();
    const cache = await this.opened();
    if (cache === undefined) return found;
    for (const digest of await cache.digests().catch((): string[] => [])) {
      const view = await cache.get(digest, "manifest").catch(() => undefined);
      if (view?.json === undefined || !FORMATS.includes(view.version ?? "")) continue;
      const manifest = parsed(view.json) as Partial<open.Manifest> | null | undefined;
      if (typeof manifest?.id !== "string" || typeof manifest.version !== "string") continue;
      const held = found.get(manifest.id);
      if (held === undefined || newer(manifest.version, held.version)) {
        found.set(manifest.id, manifest as open.Manifest);
      }
    }
    return found;
  }

  /** Keeps a view read, unless this tab has learnt meanwhile that its package is withdrawn. */
  private async keep(cache: Cache | undefined, digest: string, kind: ViewKind, view: CachedView) {
    if (this.options.withdrawn?.(digest) === true) return;
    await cache?.put(digest, kind, view);
  }
}
