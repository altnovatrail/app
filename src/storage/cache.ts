// The shared cache of the open views of packages, by package digest and the language of the screen
// whose request named it: content of modules, not a learner's data, written with relaxed durability. A view untouched for 30 days
// goes, and a withdrawn version goes at once. A view is kept as api gave it — the bytes of its JSON
// and the version of the module format they are in, beside a skill graph its tiers and the area of
// each skill and beside a manifest the counts of the package's tasks and lessons — or as a part the module does not have.
import { type Connection, within } from "./backend.ts";
import type { Device } from "./device.ts";
import { addDatabase, readRegistry } from "./registry.ts";
import { CACHE, CACHE_SCHEMA } from "./schema.ts";

/** The open views of a package app keeps. */
export type ViewKind =
  | "manifest"
  | "skill-graph"
  | "techniques"
  | "solving-steps"
  | "classes"
  | "memo";

/** A view as api gave it; without `json`, a part the module does not have. */
export interface CachedView {
  readonly json?: Uint8Array;
  /** The version of the module format of `json`, MAJOR.MINOR. */
  readonly version?: string;
  /** Beside a skill graph: the tier of each skill, by its local ID. */
  readonly skillTiers?: Readonly<Record<string, number>>;
  /**
   * Beside a skill graph: the area of each skill, by its local ID; none on a view kept before the
   * areas were kept, which is asked anew where the areas are wanted.
   */
  readonly skillAreas?: Readonly<Record<string, string>>;
  /** Beside a manifest: how many tasks the package holds. */
  readonly taskCount?: number;
  /** Beside a manifest: how many tasks train each skill, by its local ID; a skill with none is no key. */
  readonly skillTaskCounts?: Readonly<Record<string, number>>;
  /** Beside a manifest: how many lessons the package holds. */
  readonly lessonCount?: number;
  /** The language its texts are in, as api named it; none where api named none. */
  readonly textLanguage?: string;
}

interface View extends CachedView {
  readonly usedAt: number;
}

/** How often a read marks a view used: once a day is enough for a term of 30 days. */
const MARK_MS = 24 * 60 * 60 * 1000;

export class Cache {
  private readonly connection: Connection;
  private readonly now: () => number;

  constructor(connection: Connection, now: () => number) {
    this.connection = connection;
    this.now = now;
  }

  /**
   * A view, as `api` gave it to a request that named the language of a screen, `language`; marked
   * used, at most once a day.
   */
  async get(digest: string, kind: ViewKind, language = ""): Promise<CachedView | undefined> {
    const key = [digest, kind, language];
    const view = (await this.connection.read(["views"], (tx) => tx.get("views", key))) as
      | View
      | undefined;
    if (view === undefined) return undefined;
    const now = this.now();
    if (now - view.usedAt >= MARK_MS) {
      await this.connection
        .write(["views"], (tx) => tx.put("views", key, { ...view, usedAt: now }), "relaxed")
        .catch(() => undefined);
    }
    const { usedAt: _, ...kept } = view;
    return kept;
  }

  /** The digests of the packages whose views the cache keeps. */
  async digests(): Promise<string[]> {
    const keys = await this.connection.read(["views"], (tx) => tx.keys("views"));
    return [...new Set(keys.map((key) => (key as [string, string])[0]))];
  }

  /**
   * The manifests the cache keeps, each by its digest and the language of the screen it was asked
   * for: a view kept before the language was part of the key is none.
   */
  async manifests(): Promise<{ readonly digest: string; readonly language: string }[]> {
    const keys = await this.connection.read(["views"], (tx) => tx.keys("views"));
    return keys.flatMap((key) => {
      const [digest, kind, language] = key as [string, string, string?];
      return kind === "manifest" && language !== undefined ? [{ digest, language }] : [];
    });
  }

  /** Keeps a view; a cache that cannot keep it asks `api` again next time. */
  async put(digest: string, kind: ViewKind, view: CachedView, language = ""): Promise<void> {
    await this.connection
      .write(
        ["views"],
        (tx) => tx.put("views", [digest, kind, language], { ...view, usedAt: this.now() }),
        "relaxed",
      )
      .catch(() => undefined);
  }

  /** One view goes: one in a version of the format the build no longer reads. */
  async forget(digest: string, kind: ViewKind, language = ""): Promise<void> {
    await this.connection
      .write(["views"], (tx) => tx.delete("views", [digest, kind, language]), "relaxed")
      .catch(() => undefined);
  }

  /** Versions withdrawn: every view of their packages goes. */
  async withdraw(digests: readonly string[]): Promise<void> {
    await this.connection.write(["views"], async (tx) => {
      for (const digest of digests) await tx.delete("views", within(digest));
    });
  }

  /** Views last used at a time or before go. */
  async expire(cutoff: number): Promise<void> {
    await this.connection.write(["views"], async (tx) => {
      const range = { upper: cutoff };
      for (const { key } of await tx.entries("views", { index: "usedAt", range })) {
        await tx.delete("views", key);
      }
    });
  }
}

/**
 * The cache, while an account is signed in: it is the account's, and its erasure erases it. Named
 * in the registry before it is first opened; `undefined` with no registry or while it is being
 * erased.
 */
export async function openCache(device: Device): Promise<Cache | undefined> {
  const registry = await readRegistry(device);
  if (registry?.account === undefined) return undefined;
  if (registry.databases.get(CACHE)?.erase === true) return undefined;
  await addDatabase(device, CACHE, { kind: "cache" });
  const connection = await device.connect(CACHE, CACHE_SCHEMA, true);
  return connection === undefined ? undefined : new Cache(connection, device.now);
}

/** The cache by its name in the registry, without making it, for the start and for erasure. */
export async function openCacheDatabase(device: Device): Promise<Cache | undefined> {
  const connection = await device.connect(CACHE, CACHE_SCHEMA, false);
  return connection === undefined ? undefined : new Cache(connection, device.now);
}
