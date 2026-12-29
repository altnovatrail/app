// The backend on the engine's own IndexedDB: what the store in memory stands in for in Node; and
// the work kept as bytes, with a Blob that schema version 1 kept read after it, and a store of
// version 4 that no code reads taken off by version 5.
import type { SheetSubmission } from "@altnovatrail/spec/canvas";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "vitest/browser";
import { MemoryFiles } from "../test/files.ts";
import { type Connection, NewerSchemaError, type Schema, within } from "./backend.ts";
import { browserDevice, siteStorage } from "./browser.ts";
import { indexedDbBackend } from "./idb.ts";
import { addProfile, Profile } from "./profile.ts";
import { readRegistry, setAccount } from "./registry.ts";
import { PROFILE_SCHEMA, profileDatabase } from "./schema.ts";
import { startStorage } from "./start.ts";

const backend = indexedDbBackend();
const SCHEMA: Schema = { version: 1, stores: { things: { at: "at" }, other: {} } };
const made: string[] = [];
const held: Connection[] = [];

function name(): string {
  const found = `test-${crypto.randomUUID()}`;
  made.push(found);
  return found;
}

async function open(database: string, schema = SCHEMA, onLost = vi.fn()) {
  const connection = await backend.open(database, schema, { create: true, onLost });
  if (connection === undefined) throw new Error("not opened");
  held.push(connection);
  return connection;
}

async function names(): Promise<string[]> {
  return (await indexedDB.databases()).map((database) => database.name ?? "");
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const connection of held.splice(0)) connection.close();
  for (const database of made.splice(0)) await backend.remove(database);
  for (const database of await names()) await backend.remove(database);
  localStorage.clear();
  sessionStorage.clear();
});

describe("the backend on IndexedDB", () => {
  it("keeps records by key and by index, cloned, bytes and unrounded numbers too", async () => {
    const db = await open(name());
    const bytes = new TextEncoder().encode("png").buffer;
    await db.write(["things"], async (tx) => {
      await tx.put("things", ["a", 0], { at: 3, x: 0.1 + 0.2, bytes });
      await tx.put("things", ["a", 1], { at: 1 });
      await tx.put("things", ["b", 0], { at: 2 });
      await tx.put("things", "plain", { none: true });
    });
    const read = await db.read(["things"], async (tx) => ({
      a: (await tx.entries("things", { range: within("a") })).map((entry) => entry.key),
      byIndex: (await tx.entries("things", { index: "at" })).map((entry) => entry.key),
      upTo2: await tx.count("things", { index: "at", range: { upper: 2 } }),
      from: await tx.count("things", { range: { lower: ["b"] } }),
      all: await tx.count("things"),
      first: (await tx.get("things", ["a", 0])) as { x: number; bytes: ArrayBuffer },
    }));
    expect(read.a).toEqual([
      ["a", 0],
      ["a", 1],
    ]);
    expect(read.byIndex).toEqual([
      ["a", 1],
      ["b", 0],
      ["a", 0],
    ]);
    expect([read.upTo2, read.from, read.all]).toEqual([2, 1, 4]);
    expect(read.first.x).toBe(0.1 + 0.2);
    expect(new TextDecoder().decode(read.first.bytes)).toBe("png");
    await db.write(["things"], (tx) => tx.delete("things", within("a")));
    expect(await db.read(["things"], (tx) => tx.count("things"))).toBe(2);
    await db.write(["things"], (tx) => tx.delete("things", {}), "relaxed");
    expect(await db.read(["things"], (tx) => tx.count("things"))).toBe(0);
  });

  it("keeps nothing of a transaction whose work failed, or whose request did", async () => {
    const db = await open(name());
    await expect(
      db.write(["things"], async (tx) => {
        await tx.put("things", 1, { at: 1 });
        throw new Error("halfway");
      }),
    ).rejects.toThrow("halfway");
    await expect(
      db.write(["things"], async (tx) => {
        await tx.put("things", 2, { at: 2 });
        await tx.put("things", Number.NaN, {});
      }),
    ).rejects.toMatchObject({ name: "DataError" });
    expect(await db.read(["things"], (tx) => tx.count("things"))).toBe(0);
    await expect(db.read(["things"], (tx) => tx.put("things", 1, {}))).rejects.toMatchObject({
      name: "ReadOnlyError",
    });
  });

  it("makes no database it is not asked to make", async () => {
    const database = name();
    expect(
      await backend.open(database, SCHEMA, { create: false, onLost: vi.fn() }),
    ).toBeUndefined();
    expect(await names()).not.toContain(database);
  });

  it("closes its connection when another tab opens a newer version, which then is not blocked", async () => {
    const database = name();
    const lost = vi.fn();
    const old = await open(database, SCHEMA, lost);
    await old.write(["other"], (tx) => tx.put("other", 1, "kept"));
    const next = await open(database, { version: 2, stores: { things: { at: "when" }, more: {} } });
    expect(lost).toHaveBeenCalledWith("versionchange");
    await expect(old.read(["things"], async () => 1)).rejects.toMatchObject({
      name: "InvalidStateError",
    });
    const stores = await next.read(["things", "more"], async (tx) => tx.count("things"));
    expect(stores).toBe(0);
    await expect(next.read(["other"], async () => 1)).rejects.toMatchObject({
      name: "NotFoundError",
    });
    await next.write(["things"], (tx) => tx.put("things", 1, { when: 5 }));
    expect(
      await next.read(["things"], (tx) => tx.count("things", { index: "at", range: { lower: 5 } })),
    ).toBe(1);
  });

  it("refuses a database at a version newer than its own", async () => {
    const database = name();
    await open(database, { version: 2, stores: {} });
    await expect(backend.open(database, SCHEMA, { create: true, onLost: vi.fn() })).rejects.toThrow(
      NewerSchemaError,
    );
  });

  it("deletes a database it holds, and is blocked by one that does not let go", async () => {
    const database = name();
    const lost = vi.fn();
    await open(database, SCHEMA, lost);
    expect(await backend.remove(database)).toBe("deleted");
    expect(lost).toHaveBeenCalledWith("versionchange");
    expect(await names()).not.toContain(database);
    // A connection that does not close on versionchange, as Firebase Auth's.
    const other = name();
    const holder = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(other);
      request.onsuccess = () => resolve(request.result);
    });
    expect(await backend.remove(other)).toBe("blocked");
    holder.close();
  });
});

describe("the work in a profile's database on IndexedDB", () => {
  const CONTEXT: SheetSubmission = {
    crop: {
      drawn: 24,
      width: 40,
      height: 40,
      margins: [8, 8],
      sheetBox: [0, 0, 40, 40],
      frames: [],
      exact: { box: { minX: 0, minY: 0, maxX: 240, maxY: 240 }, median: 240 },
    },
    groups: [],
    digest: "0123456789abcdef",
  };

  /** The record of a submission as IndexedDB itself gives it back. */
  async function record(database: string): Promise<unknown> {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(database);
      request.onsuccess = () => resolve(request.result);
    });
    const found = await new Promise<unknown>((resolve) => {
      const request = db.transaction("submissions").objectStore("submissions").get(["a1", 0]);
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return found;
  }

  it("writes a submission as its context and the history's length, and reads it so", async () => {
    const device = browserDevice();
    await setAccount(device, "account-1");
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
    expect(await profile?.addSubmission("a1", CONTEXT, 2)).toBe("saved");
    expect(await record(profileDatabase("p1"))).toEqual({ context: CONTEXT, historyLength: 2 });
    expect((await profile?.readAttempt("a1"))?.submissions).toEqual([
      { context: CONTEXT, historyLength: 2 },
    ]);
  });

  // WebKit writes no Blob in an ephemeral session, and a context of Playwright is one: schema
  // version 1 could keep none there, so there is none to read.
  it.skipIf(server.browser === "webkit")(
    "reads a submission that schema version 1 kept with a Blob as its context and length alone",
    async () => {
      const device = browserDevice();
      await setAccount(device, "account-1");
      const profile = await addProfile(device, "p1");
      await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
      const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
      await connection?.write(["submissions"], (tx) =>
        tx.put("submissions", ["a1", 0], {
          context: CONTEXT,
          historyLength: 0,
          work: { png: new Blob(["old crop"], { type: "image/png" }) },
        }),
      );
      expect((await profile?.readAttempt("a1"))?.submissions).toEqual([
        { context: CONTEXT, historyLength: 0 },
      ]);
    },
  );
});

describe("a profile's database of version 4 on IndexedDB", () => {
  // Version 4's store `essays`, by its name on an old device, which no code reads now.
  it("loses version 4's store no code reads at version 5, with everything in it, and keeps the rest", async () => {
    const database = name();
    const v4 = { version: 4, stores: { ...PROFILE_SCHEMA.stores, essays: { digest: "digest" } } };
    const old = await open(database, v4);
    await old.write(["attempts", "history", "essays"], async (tx) => {
      await tx.put("attempts", "a1", { attemptId: "a1", digest: "d1", changedAt: 1 });
      await tx.put("history", ["a1", 0], { kind: "clear", t: 0, ids: [1] });
      await tx.put("essays", "e1", { attemptId: "e1", digest: "d1", startedAt: 1, sent: [] });
    });
    const next = await open(database, PROFILE_SCHEMA);
    await expect(next.read(["essays"], async () => 1)).rejects.toMatchObject({
      name: "NotFoundError",
    });
    const kept = await new Profile(next, () => 2).readAttempt("a1");
    expect(kept?.attempt.digest).toBe("d1");
    expect(kept?.history).toEqual([{ kind: "clear", t: 0, ids: [1] }]);
    expect(
      await next.read(["attempts"], (tx) => tx.count("attempts", { index: "changedAt" })),
    ).toBe(1);
  });
});

describe("a database made with records", () => {
  const records = [
    { store: "things", key: ["a", 0], value: { at: 1, bytes: new Uint8Array([0, 255]).buffer } },
    { store: "other", key: "b", value: 0.1 + 0.2 },
  ];

  it("has them all as it is first opened, and one already there is left as it is", async () => {
    const database = name();
    const options = { create: true, onLost: vi.fn(), records };
    const first = (await backend.open(database, SCHEMA, options)) as Connection;
    held.push(first);
    const read = () =>
      first.read(["things", "other"], async (tx) => ({
        bytes: ((await tx.get("things", ["a", 0])) as { bytes: ArrayBuffer }).bytes,
        byIndex: await tx.count("things", { index: "at" }),
        other: await tx.get("other", "b"),
      }));
    const found = await read();
    expect([...new Uint8Array(found.bytes)]).toEqual([0, 255]);
    expect([found.byIndex, found.other]).toEqual([1, 0.1 + 0.2]);
    await first.write(["other"], (tx) => tx.put("other", "b", "newer"));
    held.push((await backend.open(database, SCHEMA, options)) as Connection);
    expect((await read()).other).toBe("newer");
  });

  it("is not there at all where one of them cannot be put", async () => {
    const database = name();
    const bad = [...records, { store: "other", key: "c", value: () => {} }];
    const opening = backend.open(database, SCHEMA, { create: true, onLost: vi.fn(), records: bad });
    await expect(opening).rejects.toBeDefined();
    expect(await names()).not.toContain(database);
  });
});

describe("what the browser tells of the site's storage", () => {
  it("gives the engine's estimate and whether it keeps the data, and nothing when it throws", async () => {
    const estimate = await siteStorage.estimate();
    expect(estimate?.quota).toBeGreaterThan(0);
    expect(typeof (await siteStorage.persisted())).toBe("boolean");
    const failing = () => Promise.reject(new DOMException("barred", "SecurityError"));
    vi.spyOn(navigator.storage, "estimate").mockImplementation(failing);
    vi.spyOn(navigator.storage, "persisted").mockImplementation(failing);
    vi.spyOn(navigator.storage, "persist").mockImplementation(failing);
    expect(await siteStorage.estimate()).toBeUndefined();
    expect(await siteStorage.persisted()).toBeUndefined();
    expect(await siteStorage.persist()).toBe(false);
  });
});

describe("the storage on IndexedDB", () => {
  it("keeps a profile's history through the registry, and clears the origin's web storage", async () => {
    const device = browserDevice();
    await setAccount(device, "account-1");
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
    const event = { kind: "clear", t: 5, ids: [1, 2] } as const;
    expect(await profile?.appendHistory("a1", { from: 0, events: [event] })).toBe("saved");
    expect((await profile?.readAttempt("a1"))?.history).toEqual([event]);
    expect((await readRegistry(device))?.databases.has(profileDatabase("p1"))).toBe(true);
    localStorage.setItem("x", "1");
    sessionStorage.setItem("y", "2");
    device.webStorage.clear();
    expect([localStorage.length, sessionStorage.length]).toEqual([0, 0]);
  });

  it("brings the work back from the shell's files once every database is gone", async () => {
    const files = new MemoryFiles();
    const visible = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const device = browserDevice(files);
    await setAccount(device, "account-1");
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
    const event = { kind: "clear", t: 1 / 3, ids: [1, 2] } as const;
    await profile?.appendHistory("a1", { from: 0, events: [event] });
    const photo = { bytes: new Uint8Array([0, 128, 255]), width: 4, height: 3 };
    await profile?.keepPage({ pageId: "page-1", takenAt: 1, frames: [] }, photo, []);
    // The page goes out of sight: the files are brought up to date at once.
    visible.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    const folder = profileDatabase("p1");
    const all = ["attempts.a1.json", "pages.page-1.json", "photos.page-1.json"];
    await vi.waitFor(() => expect(files.names(folder)).toEqual(all));
    for (const database of await names()) await backend.remove(database);
    expect(await names()).toEqual([]);
    const next = browserDevice(files);
    await startStorage(next, { projectId: "example-project", apiKey: "synthetic-web-api-key" });
    const back = await addProfile(next, "p1");
    expect((await back?.readAttempt("a1"))?.history).toEqual([event]);
    expect(await back?.photo("page-1")).toEqual(photo);
  });
});
