// The open views of a package by its digest, in the language of a screen: each request names it, and
// api answers in the module's text language, which the view names. From the shared cache when it
// keeps them for that language, otherwise from api by Connect GET, and kept then. A view is the JSON of the module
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
export const FORMATS: readonly string[] = [
  "0.6",
  "0.7",
  "0.8",
  "0.9",
  "0.10",
  "0.11",
  "0.12",
  "0.13",
];

/** The types of the open views, by their kind. */
export interface Views {
  readonly manifest: open.Manifest;
  readonly "skill-graph": open.SkillGraph;
  readonly techniques: open.Techniques;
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
  /** The language its texts are in, as api named it; none from an api that names none. */
  readonly textLanguage?: string;
}

/** A manifest the cache keeps, and the language api named of its texts. */
export type KeptManifest = Pick<Opened<"manifest">, "view" | "textLanguage">;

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
  /** The local IDs of the package's tasks this tab has learnt are stopped: no example shows one. */
  readonly stopped?: (digest: string) => ReadonlySet<string> | undefined;
}

/** What api answers for a kind of view: its open view, and the tiers beside a skill graph. */
async function ask(
  api: Api,
  kind: ViewKind,
  packageDigest: string,
  screenLanguage: string,
  signal: AbortSignal,
): Promise<CachedView> {
  const kept = (
    view: OpenView | undefined,
    beside: Omit<CachedView, "json" | "version" | "textLanguage"> = {},
  ): CachedView =>
    view === undefined
      ? {}
      : {
          json: view.json,
          version: view.moduleFormatVersion,
          ...(view.textLanguage === "" ? {} : { textLanguage: view.textLanguage }),
          ...beside,
        };
  const options = { signal };
  const request = { packageDigest, screenLanguage };
  switch (kind) {
    case "manifest": {
      const answer = await api.views.getManifest(request, options);
      return kept(answer.manifest, {
        taskCount: answer.taskCount,
        skillTaskCounts: answer.skillTaskCounts,
        lessonCount: answer.lessonCount,
      });
    }
    case "skill-graph": {
      const answer = await api.views.getSkillGraph(request, options);
      return kept(answer.skillGraph, {
        skillTiers: answer.skillTiers,
        skillAreas: answer.skillAreas,
      });
    }
    case "techniques":
      return kept((await api.views.getTechniques(request, options)).techniques);
    case "classes":
      return kept((await api.views.getClasses(request, options)).classes);
    case "memo":
      return kept((await api.views.getMemo(request, options)).memo);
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

/** What the views of every language share: the cache, and the reads under way. */
class Shared {
  /** The cache of the account signed in, opened once: none before sign-in, asked for again. */
  cache: Promise<Cache | undefined> | undefined;
  /** How long a call waits, ms; the tests make it shorter. */
  timeoutMs = TIMEOUT_MS;
  /** The reads under way: a view asked for twice at once is asked of api once. */
  readonly going = new Map<string, Promise<unknown>>();
  /**
   * The views of each language, one each: a screen whose language did not change keeps the same
   * views, and what it reads by them is not read again.
   */
  readonly languages = new Map<string, OpenViews>();
}

export class OpenViews {
  private readonly options: OpenViewsOptions;
  private readonly shared: Shared;
  /**
   * The language of the screen its requests name, a BCP 47 tag: empty, none named, gets a module's
   * explanation language.
   */
  readonly language: string;

  constructor(options: OpenViewsOptions, language = "", shared = new Shared()) {
    this.options = options;
    this.language = language;
    this.shared = shared;
    if (!shared.languages.has(language)) shared.languages.set(language, this);
  }

  /** The views in the language of another screen, with the same cache and reads under way. */
  in(language: string): OpenViews {
    return (
      this.shared.languages.get(language) ?? new OpenViews(this.options, language, this.shared)
    );
  }

  /** How long a call waits, ms; the tests make it shorter. */
  get timeoutMs(): number {
    return this.shared.timeoutMs;
  }

  set timeoutMs(ms: number) {
    this.shared.timeoutMs = ms;
  }

  private async opened(): Promise<Cache | undefined> {
    this.shared.cache ??= openCache(this.options.device).catch(() => undefined);
    const cache = await this.shared.cache;
    if (cache === undefined) this.shared.cache = undefined;
    return cache;
  }

  /** A view of a package, or `undefined` when the module has no such part. */
  get<K extends ViewKind>(digest: string, kind: K): Promise<Opened<K> | undefined> {
    const key = `${digest} ${kind} ${this.language}`;
    const going = this.shared.going;
    let read = going.get(key) as Promise<Opened<K> | undefined> | undefined;
    if (read === undefined) {
      read = this.read(digest, kind).finally(() => going.delete(key));
      going.set(key, read);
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
    const language = this.language;
    let view = fresh ? undefined : await cache?.get(digest, kind, language).catch(() => undefined);
    // A view kept in a version this build does not read is one api may give anew in another.
    if (view?.json !== undefined && !FORMATS.includes(view.version ?? "")) {
      await cache?.forget(digest, kind, language);
      view = undefined;
    }
    const kept = view !== undefined;
    if (view === undefined) {
      view = await inTime(this.timeoutMs, (signal) =>
        ask(this.options.api, kind, digest, language, signal),
      );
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
      ...(view.textLanguage === undefined ? {} : { textLanguage: view.textLanguage }),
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
    await cache?.forget(digest, "manifest", this.language);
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
   * task's view is read by the window of versions, as an attempt's. A task known to be stopped is left
   * out: the HTTP cache may keep an answer of before the stop.
   */
  async examples(digest: string): Promise<ExampleTask[]> {
    const answer = await inTime(this.timeoutMs, (signal) =>
      this.options.api.views.getExamples(
        { packageDigest: digest, screenLanguage: this.language },
        { signal },
      ),
    );
    return answer.examples.flatMap(({ task: view, bandId, difficulty, skillIds }) => {
      if (view === undefined) return [];
      const [task] = this.given(digest, [view]);
      return task === undefined ? [] : [{ task, bandId, difficulty, skillIds }];
    });
  }

  /**
   * The example tasks of each skill of a package, by the skill's local ID, in the order api picked
   * them, but those known to be stopped: a skill with none is no key. Each task's view is read by the window of versions, as an
   * attempt's; the HTTP cache, not the cache of views, keeps the answer.
   */
  async skillExamples(digest: string): Promise<Readonly<Record<string, readonly open.Task[]>>> {
    const answer = await inTime(this.timeoutMs, (signal) =>
      this.options.api.views.getSkillExamples(
        { packageDigest: digest, screenLanguage: this.language },
        { signal },
      ),
    );
    return Object.fromEntries(
      Object.entries(answer.skills)
        .map(([skill, examples]) => [skill, this.given(digest, examples.tasks)] as const)
        .filter(([, tasks]) => tasks.length > 0),
    );
  }

  /** The tasks of open views, read, but those of the package known to be stopped. */
  private given(digest: string, views: readonly OpenView[]): open.Task[] {
    const stopped = this.options.stopped?.(digest);
    return views
      .map((view) => this.parseView(view.json, view.moduleFormatVersion) as open.Task)
      .filter((task) => stopped?.has(task.id) !== true);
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
   * contract) — in the language of this screen where one was kept for it, else in another. None
   * before sign-in, and none in a version this build does not read or without a module ID and
   * version to go by.
   */
  async keptManifests(): Promise<ReadonlyMap<string, KeptManifest>> {
    const found = new Map<string, KeptManifest>();
    const cache = await this.opened();
    if (cache === undefined) return found;
    const languages = new Map<string, string>();
    for (const { digest, language } of await cache.manifests().catch(() => [])) {
      if (!languages.has(digest) || language === this.language) languages.set(digest, language);
    }
    for (const [digest, language] of languages) {
      const view = await cache.get(digest, "manifest", language).catch(() => undefined);
      if (view?.json === undefined || !FORMATS.includes(view.version ?? "")) continue;
      const manifest = parsed(view.json) as Partial<open.Manifest> | null | undefined;
      if (typeof manifest?.id !== "string" || typeof manifest.version !== "string") continue;
      const held = found.get(manifest.id);
      if (held === undefined || newer(manifest.version, held.view.version)) {
        found.set(manifest.id, {
          view: manifest as open.Manifest,
          ...(view.textLanguage === undefined ? {} : { textLanguage: view.textLanguage }),
        });
      }
    }
    return found;
  }

  /** Keeps a view read, unless this tab has learnt meanwhile that its package is withdrawn. */
  private async keep(cache: Cache | undefined, digest: string, kind: ViewKind, view: CachedView) {
    if (this.options.withdrawn?.(digest) === true) return;
    await cache?.put(digest, kind, view, this.language);
  }
}

/**
 * The language a manifest's texts are in: the one api named, else its explanation language, which
 * an api that names none gives.
 */
export function textLanguageOf(read: Pick<Opened<"manifest">, "view" | "textLanguage">): string {
  return read.textLanguage ?? read.view.languages.explanation;
}

/**
 * A manifest as the elements of canvas and skill-map read it, which mark a module's texts by its
 * explanation language: with its text language in that place, the language of the texts they are
 * given. What a module's card and page name its explanation language, app reads from the view itself.
 */
export function textsManifest(
  read: Pick<Opened<"manifest">, "view" | "textLanguage">,
): open.Manifest {
  const language = textLanguageOf(read);
  const { view } = read;
  return language === view.languages.explanation
    ? view
    : { ...view, languages: { ...view.languages, explanation: language } };
}

/**
 * The manifest a sheet of canvas is given, its text language where its explanation language is, or
 * none: canvas reads the newest version of the format alone and refuses a manifest of another,
 * which this build still opens.
 */
export function canvasManifest(
  view: open.Manifest | undefined,
  textLanguage?: string,
): open.Manifest | undefined {
  if (view === undefined || view.module_format_version !== FORMATS.at(-1)) return undefined;
  return textsManifest({ view, ...(textLanguage === undefined ? {} : { textLanguage }) });
}
