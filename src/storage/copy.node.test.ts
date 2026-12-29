// The second copy of the work, on the store in memory and files in memory: what is copied and what
// is not, when, what comes back once the system erased the databases, and that nothing of an erased
// profile outlives it.
import type { HistoryEvent, SheetSubmission } from "@altnovatrail/spec/canvas";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY } from "../test/device.ts";
import { MemoryFiles } from "../test/files.ts";
import { NewerSchemaError } from "./backend.ts";
import { COPY_MS, copiedBackend } from "./copy.ts";
import { Device } from "./device.ts";
import { accountSeen, eraseAccount, eraseProfile, noAccess, profilesListed } from "./erase.ts";
import { MemoryBackend } from "./memory.ts";
import {
  addProfile,
  type KeptPage,
  type KeptPaperTask,
  openProfile,
  type Profile,
  profileUsage,
} from "./profile.ts";
import { changeRegistry, readRegistry, setAccount } from "./registry.ts";
import { PROFILE_SCHEMA, profileDatabase, REGISTRY } from "./schema.ts";
import { startStorage } from "./start.ts";

const SIGN_IN = { projectId: "example-project", apiKey: "synthetic-web-api-key" };
const P1 = profileDatabase("p1");
const P2 = profileDatabase("p2");

const stroke = (id: number): HistoryEvent => ({
  kind: "write",
  t: id,
  stroke: { id, kind: "pen", points: [{ x: 0.1 + 0.2, y: 1 / 3, t: 0, p: 0.5 }] },
});
const context = { crop: { sheetBox: [0.1, 2, 3, 4] } } as unknown as SheetSubmission;

const PAGE: KeptPage = {
  pageId: "page-1",
  takenAt: 5,
  frames: [{ id: "f1", frame: { ymin: 1, xmin: 2, ymax: 3, xmax: 4 }, drawn: true }],
};
// Every byte there is, so that none is changed on the way.
const EVERY_BYTE = Uint8Array.from({ length: 256 }, (_, i) => i);
const PHOTO = { bytes: EVERY_BYTE, width: 40, height: 30 };
const paperTask = (): Omit<KeptPaperTask, "pageId" | "n"> => ({
  attemptId: "paper-1",
  taskId: "f1",
  frame: { ymin: 1, xmin: 2, ymax: 3, xmax: 4 },
  drawn: true,
  crop: new Blob([EVERY_BYTE], { type: "image/png" }),
  history: [stroke(1)],
  sent: [],
  over: false,
});

let state: { time: number; hidden: boolean };
let inner: MemoryBackend;
let files: MemoryFiles;
/** A launch of the app on what the databases and the files hold now. */
const launch = () =>
  new Device({
    backend: copiedBackend(inner, { files, hidden: () => state.hidden }),
    webStorage: { clear() {} },
    now: () => state.time,
  });

let device: Device;
/** The account and its profile's database, as after a sign-in. */
async function signedIn(): Promise<Profile> {
  await setAccount(device, "account-1");
  return (await addProfile(device, "p1")) as Profile;
}
const settle = () => device.backend.settle?.();

/** An attempt with a stroke and a submission, a lesson and a page from paper with a task begun. */
async function work(profile: Profile): Promise<void> {
  await profile.beginAttempt({ attemptId: "a1", digest: "d1", statementWidth: 900 });
  await profile.appendHistory("a1", { from: 0, events: [stroke(1), stroke(2)] });
  await profile.addSubmission("a1", context, 2);
  await profile.saveLesson({
    lessonId: "olympiad/sums.first",
    digest: "d1",
    passageId: "run-1",
    view: { id: "x" } as never,
    place: 3,
    demo: {},
  });
  await profile.keepPage(PAGE, PHOTO, [paperTask()]);
}
const ALL = [
  "attempts.a1.json",
  "lessons.olympiad%2Fsums.first.json",
  "pages.page-1.json",
  "paperTasks.paper-1.json",
  "photos.page-1.json",
];

beforeEach(() => {
  vi.useFakeTimers();
  state = { time: 1_000_000_000_000, hidden: false };
  inner = new MemoryBackend();
  files = new MemoryFiles();
  device = launch();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the copy of the work", () => {
  it("comes back whole once the system erased every database", async () => {
    const profile = await signedIn();
    await work(profile);
    const before = {
      attempt: await profile.readAttempt("a1"),
      lesson: await profile.readLesson("olympiad/sums.first", "d1", "run-1"),
      page: await profile.page("page-1"),
    };
    expect(await settle()).toBe(true);
    expect(files.names(P1)).toEqual(ALL);

    inner.eraseAll();
    device = launch();
    expect(await startStorage(device, SIGN_IN)).toBe("same");
    // Before anyone signs in the registry names the profile, and no account.
    const registry = await readRegistry(device);
    expect(registry?.account).toBeUndefined();
    expect(registry?.databases.get(P1)).toEqual({ kind: "profile", profileId: "p1", erase: false });

    await accountSeen(device, "account-1");
    await profilesListed(device, "account-1", ["p1"]);
    const back = (await openProfile(device, "p1")) as Profile;
    expect(await back.readAttempt("a1")).toEqual(before.attempt);
    expect(await back.readLesson("olympiad/sums.first", "d1", "run-1")).toEqual(before.lesson);
    const page = await back.page("page-1");
    expect(page?.page).toEqual(before.page?.page);
    expect(page?.photo).toEqual(PHOTO);
    expect(page?.tasks[0]?.history).toEqual([stroke(1)]);
    const crop = page?.tasks[0]?.crop as Blob;
    expect(crop.type).toBe("image/png");
    expect(new Uint8Array(await crop.arrayBuffer())).toEqual(EVERY_BYTE);
    // And goes on: the next stroke is added to what came back.
    expect(await back.appendHistory("a1", { from: 2, events: [stroke(3)] })).toBe("saved");
  });

  it("is written a moment after the change, and at once while the app is out of sight", async () => {
    const profile = await signedIn();
    await settle();
    await profile.beginAttempt({ attemptId: "a1", digest: "d1" });
    await profile.appendHistory("a1", { from: 0, events: [stroke(1)] });
    await vi.advanceTimersByTimeAsync(COPY_MS - 1);
    expect(files.written).toEqual([]);
    // Changes that come meanwhile put it off no longer, and go in the one file.
    await profile.appendHistory("a1", { from: 1, events: [stroke(2)] });
    await vi.advanceTimersByTimeAsync(1);
    expect(files.written).toEqual([`${P1}/attempts.a1.json`]);
    state.hidden = true;
    await profile.appendHistory("a1", { from: 2, events: [stroke(3)] });
    await vi.advanceTimersByTimeAsync(0);
    expect(files.written).toHaveLength(2);
    expect(await files.read(P1, "attempts.a1.json")).toContain('"id":3');
  });

  it("holds neither the own key nor the choices of a screen", async () => {
    const profile = await signedIn();
    await profile.keepOwnKey({ provider: "p", name: "P", key: "synthetic-key", last4: "-key" });
    await profile.chooseGrade("course", 3);
    await profile.chooseMapModules(["m1"]);
    expect(await settle()).toBe(true);
    expect(files.names(P1)).toEqual([]);
  });

  it("holds no task with nothing on it, and none the server keeps as it is here", async () => {
    const profile = await signedIn();
    await profile.beginAttempt({ attemptId: "a1", digest: "d1" });
    await settle();
    expect(files.names(P1)).toEqual([]);
    await profile.appendHistory("a1", { from: 0, events: [stroke(1)] });
    await settle();
    expect(files.names(P1)).toEqual(["attempts.a1.json"]);
    await profile.markStored("a1", { history: 1, submissions: 0, at: "1" });
    await settle();
    expect(files.names(P1)).toEqual([]);
    // A stroke since, and what is left on a widget, are on this device alone.
    await profile.appendHistory("a1", { from: 1, events: [stroke(2)] });
    await settle();
    expect(files.names(P1)).toEqual(["attempts.a1.json"]);
    await profile.markStored("a1", { history: 2, submissions: 0, at: "2" });
    await profile.keepWidget("a1", { seed: "s", state: { $bytes: "not bytes" } } as never);
    await settle();
    expect(files.names(P1)).toEqual(["attempts.a1.json"]);
    // A widget's own state comes back as it was, whatever it looks like.
    inner.eraseAll();
    device = launch();
    await startStorage(device, SIGN_IN);
    const back = await openProfile(device, "p1");
    expect((await back?.readAttempt("a1"))?.attempt.widget).toEqual({
      seed: "s",
      state: { $bytes: "not bytes" },
    });
  });

  it("goes with what it is of: an attempt over, a lesson ended, the oldest page", async () => {
    const profile = await signedIn();
    await work(profile);
    await settle();
    await profile.attemptEnded("a1");
    await profile.lessonEnded("olympiad/sums.first");
    for (let n = 2; n <= 6; n++)
      await profile.keepPage({ ...PAGE, pageId: `page-${n}`, takenAt: 5 + n }, PHOTO, []);
    await vi.advanceTimersByTimeAsync(COPY_MS);
    expect(files.names(P1)).toEqual(
      [2, 3, 4, 5, 6]
        .flatMap((n) => [`pages.page-${n}.json`])
        .concat([2, 3, 4, 5, 6].map((n) => `photos.page-${n}.json`)),
    );
  });

  it("keeps a work that ended until the server has it", async () => {
    const profile = await signedIn();
    await profile.beginAttempt({ attemptId: "a1", digest: "d1" });
    await profile.appendHistory("a1", { from: 0, events: [stroke(1)] });
    await profile.endAttempt("a1");
    await settle();
    expect(files.names(P1)).toEqual(["attempts.a1.json"]);
    await profile.workLeft("a1");
    await settle();
    expect(files.names(P1)).toEqual([]);
  });

  it("is erased with the profile's data, and is not gone before it is", async () => {
    await work(await signedIn());
    await settle();
    files.refuse.remove = true;
    expect(await eraseProfile(device, "p1")).toBe(false);
    expect(await profileUsage(device, "p1")).toBe("erasing");
    // Nothing of a profile to be erased comes back meanwhile.
    expect(await openProfile(device, "p1")).toBeUndefined();
    files.refuse.remove = false;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(files.names(P1)).toEqual([]);
    expect(inner.databases.has(P1)).toBe(false);
    expect((await readRegistry(device))?.databases.size).toBe(0);
  });

  it("stays while the database could not be erased", async () => {
    await work(await signedIn());
    await settle();
    inner.blocked.add(P1);
    expect(await eraseProfile(device, "p1")).toBe(false);
    expect(files.names(P1)).toEqual(ALL);
  });

  it("writes nothing after the erasure, whatever was due", async () => {
    await work(await signedIn());
    expect(await eraseProfile(device, "p1")).toBe(true);
    await vi.advanceTimersByTimeAsync(COPY_MS * 2);
    expect(files.names(P1)).toEqual([]);
  });

  it("goes with everything of the account", async () => {
    await work(await signedIn());
    await settle();
    expect(await eraseAccount(device)).toBe(true);
    expect(files.folders.size).toBe(0);
    expect(inner.databases.size).toBe(0);
  });

  it("goes with the account's erasure though the system had erased the registry by then", async () => {
    await work(await signedIn());
    await settle();
    inner.eraseAll();
    device = launch();
    files.refuse.remove = true;
    expect(await eraseAccount(device)).toBe(false);
    files.refuse.remove = false;
    // The next start goes on with the erasure, and brings none of the work back.
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(files.folders.size).toBe(0);
    expect(inner.databases.size).toBe(0);
  });

  it("is erased by a later start where the account's erasure could not look at the files", async () => {
    await work(await signedIn());
    await settle();
    inner.eraseAll();
    device = launch();
    files.refuse.list = true;
    expect(await eraseAccount(device)).toBe(false);
    device = launch();
    await startStorage(device, SIGN_IN);
    files.refuse.list = false;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(files.folders.size).toBe(0);
    expect(inner.databases.size).toBe(0);
  });
});

describe("the copy after the system's erasure", () => {
  /** The work of two profiles, copied, and every database gone. */
  async function erased(): Promise<void> {
    await work(await signedIn());
    const other = (await addProfile(device, "p2")) as Profile;
    await other.beginAttempt({ attemptId: "b1", digest: "d1" });
    await other.appendHistory("b1", { from: 0, events: [stroke(1)] });
    await settle();
    inner.eraseAll();
    device = launch();
    await startStorage(device, SIGN_IN);
  }

  it("goes where the account that signs in has no such profile", async () => {
    await erased();
    await accountSeen(device, "account-2");
    expect(await profilesListed(device, "account-2", ["p9"])).toBe(true);
    expect(files.folders.size).toBe(0);
    expect([...inner.databases.keys()]).toEqual([REGISTRY]);
  });

  it("goes for the profile deleted elsewhere alone", async () => {
    await erased();
    await accountSeen(device, "account-1");
    await profilesListed(device, "account-1", ["p2"]);
    expect([...files.folders.keys()]).toEqual([P2]);
    expect((await profileUsage(device, "p2")) as object).toMatchObject({ unfinished: 1 });
  });

  it("goes where who signs in has no access", async () => {
    await erased();
    expect(await noAccess(device)).toBe(true);
    expect(files.folders.size).toBe(0);
  });

  it("keeps the term of 30 days: older work does not come back, a page from paper does", async () => {
    await work(await signedIn());
    await settle();
    inner.eraseAll();
    state.time += 30 * DAY;
    device = launch();
    await startStorage(device, SIGN_IN);
    await settle();
    expect(files.names(P1)).toEqual(ALL.slice(2));
    expect(await profileUsage(device, "p1")).toMatchObject({ unfinished: 0 });
  });

  it("brings the rest where one file holds no copy, and erases that one", async () => {
    await work(await signedIn());
    await settle();
    files.folders.get(P1)?.set("attempts.a1.json", '{"version":7,"rec');
    const noStore = '{"version":7,"records":[["noStore","x",{}]]}';
    files.folders.get(P1)?.set("lessons.x.json", noStore);
    files.folders.get(P1)?.set("junk", "");
    files.folders.get(P1)?.set("attempts.%E0%A4%A.json", "");
    inner.eraseAll();
    device = launch();
    await startStorage(device, SIGN_IN);
    await settle();
    expect(files.names(P1)).toEqual(ALL.slice(1));
  });

  it("makes no empty database over files it could not look at, and takes them the next time", async () => {
    await work(await signedIn());
    await settle();
    inner.eraseAll();
    device = launch();
    files.refuse.list = true;
    await startStorage(device, SIGN_IN);
    await setAccount(device, "account-1");
    await expect(addProfile(device, "p1")).rejects.toThrow();
    expect(inner.databases.has(P1)).toBe(false);
    files.refuse.list = false;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(await profileUsage(device, "p1")).toMatchObject({ unfinished: 1 });
  });

  it("makes no database without a file that did not come, and erases none for it", async () => {
    await work(await signedIn());
    await settle();
    inner.eraseAll();
    device = launch();
    files.refuse.read = true;
    await startStorage(device, SIGN_IN);
    await settle();
    expect(inner.databases.has(P1)).toBe(false);
    expect(files.names(P1)).toEqual(ALL);
    files.refuse.read = false;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(await profileUsage(device, "p1")).toMatchObject({ unfinished: 1 });
  });

  it("makes no part of a database on a full disk, and keeps the files for the next start", async () => {
    await work(await signedIn());
    await settle();
    inner.eraseAll();
    device = launch();
    await changeRegistry(device, (tx) =>
      tx.put("databases", P1, { kind: "profile", profileId: "p1", erase: false }),
    );
    inner.refuseWrites = true;
    await startStorage(device, SIGN_IN);
    expect(inner.databases.has(P1)).toBe(false);
    expect(files.names(P1)).toEqual(ALL);
    inner.refuseWrites = false;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(await profileUsage(device, "p1")).toMatchObject({ unfinished: 1 });
  });

  it("is told as a newer build's where a newer build wrote it", async () => {
    await work(await signedIn());
    await settle();
    const text = await files.read(P1, "attempts.a1.json");
    const newer = text.replace(`"version":${PROFILE_SCHEMA.version}`, '"version":999');
    files.folders.get(P1)?.set("attempts.a1.json", newer);
    inner.eraseAll();
    device = launch();
    await setAccount(device, "account-1");
    const told: unknown[] = [];
    device.listen((event) => told.push(event));
    await expect(addProfile(device, "p1")).rejects.toThrow(NewerSchemaError);
    expect(told).toEqual([{ kind: "newer", database: P1 }]);
    expect(files.names(P1)).toEqual(ALL);
  });
});

describe("the copy and a launch that finds it apart from the databases", () => {
  it("erases a file whose record is gone, and writes one that is missing or older", async () => {
    const profile = await signedIn();
    await work(profile);
    await settle();
    files.refuse.write = true;
    files.refuse.remove = true;
    state.time += 1000;
    await profile.lessonEnded("olympiad/sums.first");
    await profile.appendHistory("a1", { from: 2, events: [stroke(3)] });
    await profile.keepPage({ ...PAGE, pageId: "page-2" }, PHOTO, []);
    // The disk is full, the app is closed, and nothing of these reached the files.
    expect(await settle()).toBe(false);
    files.refuse.write = false;
    files.refuse.remove = false;
    files.written.length = 0;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(await settle()).toBe(true);
    expect(files.written.sort()).toEqual(
      ["attempts.a1", "pages.page-2", "photos.page-2"].map((name) => `${P1}/${name}.json`),
    );
    expect(files.names(P1)).not.toContain("lessons.olympiad%2Fsums.first.json");
    // A launch that finds them alike writes nothing.
    files.written.length = 0;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(await settle()).toBe(true);
    expect(files.written).toEqual([]);
  });

  it("finds every change a stopped app did not copy, whatever its time", async () => {
    const profile = await signedIn();
    await work(profile);
    await profile.beginAttempt({ attemptId: "a2", digest: "d1" });
    await profile.appendHistory("a2", { from: 0, events: [stroke(1)] });
    await settle();
    // None of these moves the time of a change: the work of a task from paper has none, and neither
    // an attempt's end nor the mark of its work on the server is a change of the work.
    files.refuse.write = true;
    files.refuse.remove = true;
    const task = { history: [stroke(1), stroke(2)], sent: [], over: false };
    await profile.keepPaperWork("paper-1", task);
    await profile.endAttempt("a1");
    await profile.markStored("a2", { history: 1, submissions: 0, at: "1" });
    await settle();
    files.refuse.write = false;
    files.refuse.remove = false;
    device = launch();
    await startStorage(device, SIGN_IN);
    expect(await settle()).toBe(true);
    expect(files.names(P1)).toEqual(ALL);
    inner.eraseAll();
    device = launch();
    await startStorage(device, SIGN_IN);
    const back = await openProfile(device, "p1");
    expect((await back?.page("page-1"))?.tasks[0]?.history).toHaveLength(2);
    // Over for its screens, and still here for the server.
    expect(await back?.readAttempt("a1")).toBeUndefined();
    expect(await back?.heldWorks()).toMatchObject([{ attemptId: "a1", ended: true }]);
  });

  it("tries what did not go through again, and says so until it did", async () => {
    const profile = await signedIn();
    await settle();
    files.refuse.write = true;
    await profile.beginAttempt({ attemptId: "a1", digest: "d1" });
    await profile.appendHistory("a1", { from: 0, events: [stroke(1)] });
    expect(await settle()).toBe(false);
    files.refuse.write = false;
    expect(await settle()).toBe(true);
    expect(files.names(P1)).toEqual(["attempts.a1.json"]);
  });

  it("copies nothing of a write that did not go through", async () => {
    const profile = await signedIn();
    await settle();
    inner.refuseWrites = true;
    expect(await profile.beginAttempt({ attemptId: "a1", digest: "d1" })).toBe("unsaved");
    await vi.advanceTimersByTimeAsync(COPY_MS);
    expect(files.written).toEqual([]);
  });

  it("erases no file once the system took the database away under it", async () => {
    const profile = await signedIn();
    await work(profile);
    await settle();
    await profile.appendHistory("a1", { from: 2, events: [stroke(3)] });
    inner.eraseAll();
    await vi.advanceTimersByTimeAsync(COPY_MS * 2);
    expect(files.names(P1)).toEqual(ALL);
    expect(await settle()).toBe(false);
  });
});
