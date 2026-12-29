// The second copy of the work the server does not have: a file for each piece of it — an unfinished
// task, a page from paper, its photo, a task begun on it, the place in a lesson — in files the system
// does not clear with the origin's data. A backend round another: the rules above it (profile.ts)
// and the screens do not know of it.
//
// The databases are the truth. A file is only written after its records, from them; it is read in
// one case, when a profile's database is not there and its files are: then the database is made with
// what they hold, all in the transaction that makes it. A profile's database and its files are erased
// together, and one is not erased until both are. What a stopped app left apart, the next opening
// brings together: it holds each file against its records, by what is in them and not by their times,
// since a change may come while its file is being written.
//
// Not copied: the own key, what a screen keeps of the learner's choices, and a work the server keeps
// as far as this device holds it. No DOM here.
import { base64 } from "../paper/export.ts";
import {
  type Backend,
  type Connection,
  isRange,
  type Key,
  type Lost,
  NewerSchemaError,
  type OpenOptions,
  type Removal,
  type Schema,
  type StoreRecord,
  type Transaction,
  within,
} from "./backend.ts";
import { type Attempt, covers, storedOf } from "./profile.ts";
import { PROFILE_SCHEMA, profileOfDatabase } from "./schema.ts";

/** A file of the copy: its folder is the database's name. */
export interface CopyFile {
  readonly folder: string;
  readonly name: string;
}

/** Where the copy lies: texts by folder and name. Each call rejects when it did not go through. */
export interface CopyFiles {
  /** Every file there is. */
  list(): Promise<readonly CopyFile[]>;
  read(folder: string, name: string): Promise<string>;
  /** Writes a file whole: it is the new one or the one before, never a part. */
  write(folder: string, name: string, text: string): Promise<void>;
  /** Erases a file, or the folder with all it holds; one that is not there is erased. */
  remove(folder: string, name?: string): Promise<void>;
}

/**
 * How long a change waits for its file, ms: the system clears the data of an app that is closed, so
 * the copy is up to date in time without a file at every stroke.
 */
export const COPY_MS = 2000;

/** The stores copied, a file for each record; an attempt's file has its history and submissions too. */
const COPIED = ["attempts", "lessons", "pages", "photos", "paperTasks"] as const;
type Store = (typeof COPIED)[number];

/** The stores whose records hold pictures as bytes; a widget's own state is in none of them. */
const WITH_BYTES: readonly string[] = ["photos", "paperTasks"];
/** The store whose records never change, so that a file of one is right by being there. */
const UNCHANGING: Store = "photos";

const SUFFIX = ".json";
const isCopied = (store: string): store is Store => (COPIED as readonly string[]).includes(store);

/** The file of a record: its store and its key, which a lesson's has slashes in. */
const fileName = (store: Store, id: string) => `${store}.${encodeURIComponent(id)}${SUFFIX}`;

interface Piece {
  readonly store: Store;
  readonly id: string;
}

/** The record a file is of; none for a file of no name this build gives. */
function recordOf(name: string): Piece | undefined {
  const [, store = "", id = ""] = /^([a-zA-Z]+)\.(.+)\.json$/.exec(name) ?? [];
  if (!isCopied(store)) return undefined;
  try {
    return { store, id: decodeURIComponent(id) };
  } catch {
    return undefined;
  }
}

/** What a file holds: the version of the schema its records are of, and the records. */
interface Copied {
  readonly version: number;
  readonly records: readonly (readonly [store: string, key: Key, value: unknown])[];
}

const BYTES = "$bytes";

function textOf(records: readonly StoreRecord[]): string {
  const copied: Copied = {
    version: PROFILE_SCHEMA.version,
    records: records.map(({ store, key, value }) => [store, key, value]),
  };
  return JSON.stringify(copied, (_, value: unknown) =>
    value instanceof ArrayBuffer ? { [BYTES]: base64(new Uint8Array(value)) } : value,
  );
}

/** The value with the bytes in it as they were. */
function withBytes(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) return value.map(withBytes);
  const text = (value as Record<string, unknown>)[BYTES];
  if (typeof text === "string") {
    return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)).buffer;
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withBytes(item)]));
}

/** The records of a file's text; throws at a text that is no copy. */
function recordsOf(database: string, text: string): StoreRecord[] {
  const { version, records } = JSON.parse(text) as Copied;
  if (version > PROFILE_SCHEMA.version) throw new NewerSchemaError(database);
  return records.map(([store, key, value]) => {
    if (!(store in PROFILE_SCHEMA.stores)) throw new Error(`no store ${store}`);
    return { store, key, value: WITH_BYTES.includes(store) ? withBytes(value) : value };
  });
}

/** What of a record is to be copied now, with all that belongs to it; nothing when none of it is. */
async function toCopy(tx: Transaction, store: Store, id: string): Promise<StoreRecord[]> {
  const value = await tx.get(store, id);
  if (value === undefined) return [];
  if (store !== "attempts") return [{ store, key: id, value }];
  const range = within(id);
  const history = await tx.entries("history", { range });
  const submissions = await tx.entries("submissions", { range });
  const attempt = value as Attempt;
  const held = { history: history.length, submissions: submissions.length };
  // What the learner left on a widget is on no server. A task with nothing on it has no work.
  if (attempt.widget === undefined && covers(storedOf(attempt.stored), held)) return [];
  return [
    { store, key: id, value },
    ...history.map((entry) => ({ store: "history", ...entry })),
    ...submissions.map((entry) => ({ store: "submissions", ...entry })),
  ];
}

/** The copy of one open database of a profile. */
class Copy {
  private readonly name: string;
  private readonly connection: Connection;
  private readonly files: CopyFiles;
  private readonly hidden: () => boolean;
  /** The files to be written anew from their records, or erased with them; one of no record goes. */
  private readonly due = new Map<string, Piece | undefined>();
  /** The files an earlier launch left, not held against their records yet. */
  private readonly unsure = new Set<string>();
  /** The files there are; none known till the first look at them went through. */
  private there: Set<string> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private stopped = false;

  constructor(name: string, connection: Connection, files: CopyFiles, hidden: () => boolean) {
    this.name = name;
    this.connection = connection;
    this.files = files;
    this.hidden = hidden;
  }

  /** A record changed or went: its file is due. */
  changed(store: Store, id: string): void {
    if (this.stopped) return;
    this.due.set(fileName(store, id), { store, id });
    // An app out of sight may be stopped at any moment.
    if (this.hidden()) void this.settle();
    else this.timer ??= setTimeout(() => void this.settle(), COPY_MS);
  }

  /** Writes what is due; whether nothing is left to write. What did not go through stays due. */
  settle(): Promise<boolean> {
    clearTimeout(this.timer);
    this.timer = undefined;
    const settled = this.queue.then(() => this.write());
    this.queue = settled;
    return settled;
  }

  /** No file is written any more; resolves once the one under way is. */
  async stop(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.queue;
  }

  private async write(): Promise<boolean> {
    if (this.stopped) return false;
    if (this.there === undefined) await this.compare().catch(() => {});
    for (const [file, piece] of [...this.due]) {
      if (this.stopped) return false;
      // Off the list before its records are read: a change that comes after puts it back.
      this.due.delete(file);
      try {
        await this.writeOne(file, piece);
      } catch {
        this.due.set(file, piece);
      }
    }
    return this.there !== undefined && this.due.size === 0;
  }

  private async writeOne(file: string, piece: Piece | undefined): Promise<void> {
    const records = piece === undefined ? [] : await this.recordsNow(piece);
    if (records.length > 0) {
      const text = textOf(records);
      if (this.unsure.delete(file)) {
        const left = await this.files.read(this.name, file).catch(() => undefined);
        if (left === text) return;
      }
      await this.files.write(this.name, file, text);
      this.there?.add(file);
    } else if (this.there?.has(file) !== false) {
      await this.files.remove(this.name, file);
      this.there?.delete(file);
    }
  }

  private recordsNow({ store, id }: Piece): Promise<StoreRecord[]> {
    const stores = store === "attempts" ? [store, "history", "submissions"] : [store];
    return this.connection.read(stores, (tx) => toCopy(tx, store, id));
  }

  /** As the database opens: each record is due, and each file that is of none of them. */
  private async compare(): Promise<void> {
    const listed = (await this.files.list()).filter(({ folder }) => folder === this.name);
    const there = new Set(listed.map(({ name }) => name));
    const kept = await this.connection.read(COPIED, async (tx) => {
      const found: Piece[] = [];
      for (const store of COPIED)
        for (const key of await tx.keys(store)) found.push({ store, id: key as string });
      return found;
    });
    const pieces = new Map(kept.map((piece) => [fileName(piece.store, piece.id), piece]));
    for (const [file, piece] of pieces) {
      if (piece.store === UNCHANGING && there.has(file)) continue;
      this.due.set(file, piece);
      if (there.has(file)) this.unsure.add(file);
    }
    for (const file of there) if (!pieces.has(file)) this.due.set(file, undefined);
    this.there = there;
  }
}

/** The connection, telling the copy of each record a write that went through put or erased. */
function watched(connection: Connection, copy: Copy): Connection {
  return {
    read: (stores, work) => connection.read(stores, work),
    write: async (stores, work, durability) => {
      const touched: Piece[] = [];
      const touch = (store: string, key: Key) => {
        if (isCopied(store)) touched.push({ store, id: key as string });
      };
      const result = await connection.write(
        stores,
        (tx) =>
          work({
            get: (store, key) => tx.get(store, key),
            entries: (store, query) => tx.entries(store, query),
            keys: (store, query) => tx.keys(store, query),
            count: (store, query) => tx.count(store, query),
            put: (store, key, value) => {
              touch(store, key);
              return tx.put(store, key, value);
            },
            delete: async (store, keys) => {
              if (!isRange(keys)) touch(store, keys);
              else if (isCopied(store))
                for (const key of await tx.keys(store, { range: keys })) touch(store, key);
              await tx.delete(store, keys);
            },
          }),
        durability,
      );
      for (const { store, id } of touched) copy.changed(store, id);
      return result;
    },
    close: () => {
      void copy.stop();
      connection.close();
    },
  };
}

export interface CopyOptions {
  readonly files: CopyFiles;
  /** Whether the app is out of sight now: what changes then is copied at once. */
  readonly hidden: () => boolean;
}

/** The backend with a copy of each profile's work beside its database. */
export function copiedBackend(inner: Backend, { files, hidden }: CopyOptions): Backend {
  const copies = new Map<string, Copy>();

  /**
   * What the files of a database hold; nothing when it has none. One that holds no copy is left out,
   * and one that did not come fails the whole: a database made without it would have it erased.
   */
  const kept = async (name: string): Promise<StoreRecord[] | undefined> => {
    const own = (await files.list()).filter(({ folder }) => folder === name);
    if (own.length === 0) return undefined;
    const records: StoreRecord[] = [];
    for (const { name: file } of own) {
      if (recordOf(file) === undefined) continue;
      const text = await files.read(name, file);
      try {
        records.push(...recordsOf(name, text));
      } catch (error) {
        if (error instanceof NewerSchemaError) throw error;
      }
    }
    return records;
  };

  return {
    async open(name: string, schema: Schema, options: OpenOptions) {
      if (profileOfDatabase(name) === undefined) return inner.open(name, schema, options);
      let copy: Copy | undefined;
      const own: OpenOptions = {
        ...options,
        create: false,
        onLost: (reason: Lost) => {
          void copy?.stop();
          options.onLost(reason);
        },
      };
      let connection = await inner.open(name, schema, own);
      if (connection === undefined) {
        const records = await kept(name);
        if (records === undefined && !options.create) return undefined;
        connection = await inner.open(name, schema, {
          ...own,
          create: true,
          ...(records === undefined ? {} : { records }),
        });
        if (connection === undefined) return undefined;
      }
      copy = new Copy(name, connection, files, hidden);
      copies.set(name, copy);
      void copy.settle();
      return watched(connection, copy);
    },

    async remove(name: string): Promise<Removal> {
      if (profileOfDatabase(name) === undefined) return inner.remove(name);
      await copies.get(name)?.stop();
      copies.delete(name);
      const removal = await inner.remove(name);
      if (removal !== "deleted") return removal;
      try {
        await files.remove(name);
        return "deleted";
      } catch {
        // The registry keeps it to be erased, and the next start erases both again.
        return "failed";
      }
    },

    async copied() {
      const folders = new Set((await files.list()).map(({ folder }) => folder));
      return [...folders].filter((folder) => profileOfDatabase(folder) !== undefined);
    },

    async settle() {
      const settled = await Promise.all([...copies.values()].map((copy) => copy.settle()));
      return settled.every(Boolean);
    },
  };
}
