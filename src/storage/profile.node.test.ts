import type { DemoState, HistoryEvent, SheetSubmission } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { describe, expect, it } from "vitest";
import { DAY, memoryDevice } from "../test/device.ts";
import { stroke, styledHistory } from "../test/ink.ts";
import {
  addProfile,
  type KeptPaperTask,
  MAX_PAGES,
  openProfile,
  openProfileDatabase,
  type Profile,
  profileUsage,
  sizeOf,
} from "./profile.ts";
import { addDatabase, eraseDatabases } from "./registry.ts";
import { KEEP_MS, PROFILE_SCHEMA, profileDatabase } from "./schema.ts";

const TASK: open.Task = {
  id: "probe",
  statement: [{ text: "Write the answer." }],
  canvas: { kind: "handwriting_sheet", grid: "squares" },
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
};
const LESSON: open.Lesson = { id: "gaps", title: "Gaps", segments: [{ task: "probe" }] };

function write(id: number, t: number): HistoryEvent {
  return {
    kind: "write",
    t,
    stroke: { id, kind: "mouse", points: [{ x: 10.25, y: 20.5, t, p: 0.5 }] },
  };
}

const CONTEXT: SheetSubmission = {
  crop: {
    drawn: 24,
    width: 100,
    height: 50,
    margins: [4, 4],
    sheetBox: [10.123456789, 1, 30, 40],
    frames: [{ label: "A", box: [0, 0, 1000, 1000] }],
    exact: { box: { minX: 1, minY: 2, maxX: 3, maxY: 4 }, median: 7 },
  },
  groups: [{ label: "A", ids: [1] }],
  digest: "0123456789abcdef",
};

async function setUp() {
  const setup = memoryDevice();
  const found = await addProfile(setup.device, "p1");
  if (found === undefined) throw new Error("no profile");
  await found.beginAttempt({ attemptId: "a1", digest: "d1", task: TASK });
  return { ...setup, profile: found };
}

const historyOf = async (profile: Profile, attemptId = "a1") =>
  (await profile.readAttempt(attemptId))?.history;

describe("the profile's database", () => {
  it("opens only when the registry names it and it is not to be erased", async () => {
    const { device, backend } = memoryDevice();
    expect(await openProfile(device, "p1")).toBeUndefined();
    expect(backend.databases.has(profileDatabase("p1"))).toBe(false);
    await addDatabase(device, profileDatabase("p1"), { kind: "profile", profileId: "p1" });
    expect(await openProfile(device, "p1")).toBeDefined();
    backend.blocked.add(profileDatabase("p1"));
    await eraseDatabases(device, [profileDatabase("p1")]);
    expect(await openProfile(device, "p1")).toBeUndefined();
    expect(await openProfileDatabase(device, profileDatabase("p2"))).toBeUndefined();
  });

  it("keeps the grade of each course chosen, the last in place of the one before, and reads no other record", async () => {
    const { device, profile } = await setUp();
    expect(await profile.courseGrades()).toEqual(new Map());
    expect(await profile.chooseGrade("novatrail/olympiad-tasks", 3)).toBe("saved");
    expect(await profile.chooseGrade("novatrail/olympiad-tasks", 1)).toBe("saved");
    expect(await profile.chooseGrade("example/other", 2)).toBe("saved");
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["courseGrades"], (tx) => tx.put("courseGrades", "example/bad", "3"));
    expect(await (await openProfile(device, "p1"))?.courseGrades()).toEqual(
      new Map([
        ["novatrail/olympiad-tasks", 1],
        ["example/other", 2],
      ]),
    );
  });

  it("keeps the modules of the map's filter, none for all, and reads no other record", async () => {
    const { device, profile } = await setUp();
    expect(await profile.mapModules()).toBeNull();
    expect(await profile.chooseMapModules(["example/a", "example/b"])).toBe("saved");
    expect(await profile.mapModules()).toEqual(["example/a", "example/b"]);
    expect(await profile.chooseMapModules(null)).toBe("saved");
    expect(await profile.mapModules()).toBeNull();
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["choices"], (tx) => tx.put("choices", "mapModules", ["example/a", 3]));
    expect(await profile.mapModules()).toBeNull();
    await connection?.write(["choices"], (tx) => tx.put("choices", "mapModules", []));
    expect(await profile.mapModules()).toBeNull();
  });

  it("keeps the version read last of each text written for the learner", async () => {
    const { device, profile } = await setUp();
    expect(await profile.noticeRead("child-notice")).toBeUndefined();
    expect(await profile.readNotice("child-notice", 1)).toBe("saved");
    expect(await profile.readNotice("child-notice", 2)).toBe("saved");
    expect(await profile.noticeRead("child-notice")).toBe(2);
    expect(await profile.noticeRead("teen-notice")).toBeUndefined();
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["choices"], (tx) => tx.put("choices", "noticeRead:teen-notice", "1"));
    expect(await profile.noticeRead("teen-notice")).toBeUndefined();
  });

  it("keeps the goal's ends the bell has shown, dropping those older than api keeps", async () => {
    const { device, profile, state } = await setUp();
    const at = (days: number) => new Date(state.time - days * DAY).toISOString();
    expect(await profile.goalEndsSeen()).toEqual([]);
    const month = `space|2|${at(30)}`;
    const reached = `numbers|1|${at(1)}`;
    expect(await profile.seeGoalEnds([month, reached])).toBe("saved");
    expect(await profile.seeGoalEnds([reached])).toBe("saved");
    expect(await profile.goalEndsSeen()).toEqual([month, reached]);
    // A month and two days on, the month's end is past what api keeps; one with no moment too.
    state.time += 2 * DAY;
    expect(await profile.seeGoalEnds(["logic|3|"])).toBe("saved");
    expect(await profile.goalEndsSeen()).toEqual([reached, "logic|3|"]);
    expect(await profile.seeGoalEnds([])).toBe("saved");
    expect(await profile.goalEndsSeen()).toEqual([reached]);
    // Each profile its own; a record this build does not read is none.
    expect(await (await addProfile(device, "p2"))?.goalEndsSeen()).toEqual([]);
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["choices"], (tx) => tx.put("choices", "bellGoalEnds", "numbers"));
    expect(await profile.goalEndsSeen()).toEqual([]);
    await connection?.write(["choices"], (tx) => tx.put("choices", "bellGoalEnds", [reached, 3]));
    expect(await profile.goalEndsSeen()).toEqual([reached]);
  });

  it("keeps the lines removed from the bell, each profile its own, and takes them back", async () => {
    const { device, profile, state } = await setUp();
    const at = (days: number) => new Date(state.time - days * DAY).toISOString();
    expect(await profile.bellGone()).toEqual([]);
    const month = `space|2|${at(30)}`;
    const reached = `numbers|1|${at(1)}`;
    expect(await profile.removeFromBell([month, reached, "privacy-policy@3"])).toBe("saved");
    expect(await profile.removeFromBell([reached])).toBe("saved");
    expect(await profile.bellGone()).toEqual([month, reached, "privacy-policy@3"]);
    // What the bell has shown is another record.
    expect(await profile.goalEndsSeen()).toEqual([]);
    expect(await profile.restoreToBell([reached])).toBe("saved");
    expect(await profile.bellGone()).toEqual([month, "privacy-policy@3"]);
    // A newer version of a text removed leaves only its own key; another text keeps its own.
    expect(await profile.removeFromBell(["privacy-policy@4", "terms-of-use@2"])).toBe("saved");
    expect(await profile.bellGone()).toEqual([month, "privacy-policy@4", "terms-of-use@2"]);
    expect(await profile.removeFromBell(["privacy-policy@3"])).toBe("saved");
    expect(await profile.bellGone()).toEqual([month, "privacy-policy@4", "terms-of-use@2"]);
    // A month and two days on, the month's end is past what api keeps; one with no moment too.
    state.time += 2 * DAY;
    expect(await profile.removeFromBell(["logic|3|"])).toBe("saved");
    expect(await profile.bellGone()).toEqual(["privacy-policy@4", "terms-of-use@2", "logic|3|"]);
    expect(await profile.restoreToBell([])).toBe("saved");
    expect(await profile.bellGone()).toEqual(["privacy-policy@4", "terms-of-use@2"]);
    // Each profile its own; a record this build does not read is none.
    expect(await (await addProfile(device, "p2"))?.bellGone()).toEqual([]);
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["choices"], (tx) => tx.put("choices", "bellGone", "privacy-policy@4"));
    expect(await profile.bellGone()).toEqual([]);
    await connection?.write(["choices"], (tx) => tx.put("choices", "bellGone", [reached, 3]));
    expect(await profile.bellGone()).toEqual([reached]);
  });

  it("adds what each historychange tells, as the canvas gave it, and changes the attempt", async () => {
    const { profile, state } = await setUp();
    state.time += 1000;
    expect(await profile.appendHistory("a1", { from: 0, events: [write(1, 0), write(2, 5)] })).toBe(
      "saved",
    );
    expect(await profile.appendHistory("a1", { from: 2, events: [write(3, 9)] })).toBe("saved");
    const stored = await profile.readAttempt("a1");
    expect(stored?.history).toEqual([write(1, 0), write(2, 5), write(3, 9)]);
    expect(stored?.attempt).toEqual({
      attemptId: "a1",
      digest: "d1",
      task: TASK,
      changedAt: state.time,
    });
  });

  it("keeps what the learner left on the attempt's widget, the last in place of the one before", async () => {
    const { profile } = await setUp();
    const first = { state: { chosen: ["A"] }, version: 1, seed: "42" };
    const last = { state: { chosen: ["B"] }, version: 2, seed: "42" };
    expect(await profile.keepWidget("a1", first)).toBe("saved");
    expect(await profile.keepWidget("a1", last)).toBe("saved");
    expect((await profile.readAttempt("a1"))?.attempt.widget).toEqual(last);
    // An attempt over is not begun by it.
    expect(await profile.keepWidget("a2", last)).toBe("unsaved");
    expect(await profile.readAttempt("a2")).toBeUndefined();
  });

  it("keeps each stroke's style and a cut's pieces as the canvas gave them, beside a stroke with none", async () => {
    const { profile } = await setUp();
    const [first, second, cut] = styledHistory() as [HistoryEvent, HistoryEvent, HistoryEvent];
    const after = stroke(5, 300, 10_000);
    expect(await profile.appendHistory("a1", { from: 0, events: [first, second] })).toBe("saved");
    expect(await profile.appendHistory("a1", { from: 2, events: [cut, after] })).toBe("saved");
    expect(await historyOf(profile)).toEqual([first, second, cut, after]);
    expect(await profile.replaceHistory("a1", styledHistory())).toBe("saved");
    expect(await historyOf(profile)).toEqual(styledHistory());
  });

  it("says a history missed events when its length is not `from`, and takes the whole history then", async () => {
    const { profile } = await setUp();
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    expect(await profile.appendHistory("a1", { from: 2, events: [write(3, 9)] })).toBe("missed");
    expect(await profile.appendHistory("a1", { from: 0, events: [write(2, 9)] })).toBe("missed");
    expect(await historyOf(profile)).toEqual([write(1, 0)]);
    const whole = [write(1, 0), write(2, 5), write(3, 9)];
    expect(await profile.replaceHistory("a1", whole)).toBe("saved");
    expect(await historyOf(profile)).toEqual(whole);
    expect(await profile.replaceHistory("a1", [write(1, 0)])).toBe("saved");
    expect(await historyOf(profile)).toEqual([write(1, 0)]);
  });

  it("says the work is not saved when a write is refused or the attempt is not there, and keeps nothing of it", async () => {
    const { profile, backend } = await setUp();
    expect(await profile.appendHistory("none", { from: 0, events: [write(1, 0)] })).toBe("unsaved");
    expect(await profile.replaceHistory("none", [write(1, 0)])).toBe("unsaved");
    expect(await profile.addSubmission("none", CONTEXT, 1)).toBe("unsaved");
    backend.refuseWrites = true;
    expect(await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] })).toBe("unsaved");
    expect(await profile.beginAttempt({ attemptId: "a2", digest: "d1", task: TASK })).toBe(
      "unsaved",
    );
    backend.refuseWrites = false;
    expect(await historyOf(profile)).toEqual([]);
    expect(await profile.readAttempt("a2")).toBeUndefined();
  });

  it("keeps each submission's context unrounded and the history's length then", async () => {
    const { profile } = await setUp();
    expect(await profile.addSubmission("a1", CONTEXT, 3)).toBe("saved");
    const other: SheetSubmission = { ...CONTEXT, digest: "fedcba9876543210" };
    expect(await profile.addSubmission("a1", other, 5)).toBe("saved");
    expect((await profile.readAttempt("a1"))?.submissions).toEqual([
      { context: CONTEXT, historyLength: 3 },
      { context: other, historyLength: 5 },
    ]);
  });

  it("reads a submission an earlier build kept with its work as its context and length alone", async () => {
    const { device } = await setUp();
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["submissions"], (tx) =>
      tx.put("submissions", ["a1", 0], {
        context: CONTEXT,
        historyLength: 1,
        work: { png: new Blob(["old"]) },
      }),
    );
    const profile = await openProfile(device, "p1");
    expect((await profile?.readAttempt("a1"))?.submissions).toEqual([
      { context: CONTEXT, historyLength: 1 },
    ]);
  });

  it("begins an attempt afresh, with no history or submission left under its ID", async () => {
    const { profile } = await setUp();
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    await profile.addSubmission("a1", CONTEXT, 1);
    await profile.beginAttempt({ attemptId: "a1", digest: "d2", task: TASK });
    const stored = await profile.readAttempt("a1");
    expect(stored?.history).toEqual([]);
    expect(stored?.submissions).toEqual([]);
    expect(stored?.attempt.digest).toBe("d2");
  });

  it("erases an ended attempt whole, and leaves the others", async () => {
    const { profile, backend } = await setUp();
    await profile.beginAttempt({ attemptId: "a2", digest: "d1", task: TASK });
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    await profile.addSubmission("a1", CONTEXT, 1);
    await profile.appendHistory("a2", { from: 0, events: [write(1, 0)] });
    await profile.attemptEnded("a1");
    expect(await profile.readAttempt("a1")).toBeUndefined();
    const name = profileDatabase("p1");
    expect(backend.records(name, "history").map((entry) => entry.key)).toEqual([["a2", 0]]);
    expect(backend.records(name, "submissions")).toEqual([]);
    expect(backend.records(name, "attempts").map((entry) => entry.key)).toEqual(["a2"]);
  });

  it("clears at the start whatever the store correctWork holds", async () => {
    const { device, backend } = await setUp();
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["correctWork"], (tx) =>
      tx.put("correctWork", "a0", { png: new Blob(["old right"]) }),
    );
    const profile = await openProfile(device, "p1");
    await profile?.clearCorrectWork();
    expect(backend.records(profileDatabase("p1"), "correctWork")).toEqual([]);
  });

  it("gives the attempt and its history when its submissions cannot be read, and erases nothing", async () => {
    const { profile, backend } = await setUp();
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    await profile.addSubmission("a1", CONTEXT, 1);
    backend.unreadable.add("submissions");
    const stored = await profile.readAttempt("a1");
    expect(stored?.history).toEqual([write(1, 0)]);
    expect(stored?.submissions).toBeUndefined();
    backend.unreadable.clear();
    expect((await profile.readAttempt("a1"))?.submissions).toHaveLength(1);
  });

  it("ends an attempt whole when its submissions cannot be read", async () => {
    const { profile, backend } = await setUp();
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    await profile.addSubmission("a1", CONTEXT, 1);
    backend.unreadable.add("submissions");
    await profile.attemptEnded("a1");
    backend.unreadable.clear();
    expect(await profile.readAttempt("a1")).toBeUndefined();
    expect(backend.records(profileDatabase("p1"), "history")).toEqual([]);
    expect(backend.records(profileDatabase("p1"), "submissions")).toEqual([]);
  });
});

describe("what a profile keeps on this device", () => {
  it("counts its unfinished attempts and about how many bytes its records take", async () => {
    const { device, profile, backend } = await setUp();
    const empty = await profileUsage(device, "p1");
    expect(empty).toMatchObject({ unfinished: 1 });
    await profile.addSubmission("a1", CONTEXT, 0);
    const before = typeof empty === "object" ? (empty.bytes ?? 0) : 0;
    const after = await profileUsage(device, "p1");
    expect(typeof after === "object" ? after.bytes : 0).toBeGreaterThan(before);
    // A record that cannot be read leaves the count, and the size is not known.
    backend.unreadable.add("submissions");
    expect(await profileUsage(device, "p1")).toEqual({
      unfinished: 1,
      bytes: undefined,
      // Whether the server keeps it all is not known either: the warning stands.
      stored: false,
    });
    backend.unreadable.clear();
    expect(await profileUsage(device, "p2")).toBeUndefined();
    backend.blocked.add(profileDatabase("p1"));
    await eraseDatabases(device, [profileDatabase("p1")]);
    expect(await profileUsage(device, "p1")).toBe("erasing");
    backend.blocked.clear();
    await eraseDatabases(device, [profileDatabase("p1")]);
    expect(await profileUsage(device, "p1")).toBeUndefined();
  });

  it("sizes strings in UTF-8, numbers by eight bytes, pictures by their size", () => {
    expect(sizeOf("ёж")).toBe(4);
    expect(sizeOf(0.5)).toBe(8);
    expect(sizeOf(new ArrayBuffer(3))).toBe(3);
    expect(sizeOf(new Blob(["abcd"]))).toBe(4);
    expect(sizeOf([1, "a"])).toBe(9);
    expect(sizeOf({ ab: true, c: null })).toBe(5);
  });
});

describe("the state of a lesson", () => {
  const demo: Record<number, DemoState> = { 2: { opened: 3, hidden: true } };
  const state = { lessonId: "gaps", digest: "d1", passageId: "s1", view: LESSON, place: 3, demo };

  it("comes back on the same package and passage", async () => {
    const { profile } = await setUp();
    expect(await profile.saveLesson(state)).toBe("saved");
    expect(await profile.readLesson("gaps", "d1", "s1")).toMatchObject(state);
    expect(await profile.readLesson("other", "d1", "s1")).toBeUndefined();
  });

  it("is over on another package or in another passage, and goes", async () => {
    const { profile, backend } = await setUp();
    await profile.saveLesson(state);
    expect(await profile.readLesson("gaps", "d2", "s1")).toBeUndefined();
    expect(backend.records(profileDatabase("p1"), "lessons")).toEqual([]);
    await profile.saveLesson(state);
    expect(await profile.readLesson("gaps", "d1", "s2")).toBeUndefined();
    expect(await profile.readLesson("gaps", "d1", "s1")).toBeUndefined();
  });

  it("goes when the lesson ended, and a new passage takes the place of the one kept", async () => {
    const { profile } = await setUp();
    await profile.saveLesson(state);
    await profile.saveLesson({ ...state, passageId: "s2", place: 1 });
    expect(await profile.readLesson("gaps", "d1", "s2")).toMatchObject({ place: 1 });
    await profile.lessonEnded("gaps");
    expect(await profile.readLesson("gaps", "d1", "s2")).toBeUndefined();
  });

  it("says it is not saved when the write is refused", async () => {
    const { profile, backend } = await setUp();
    backend.refuseWrites = true;
    expect(await profile.saveLesson(state)).toBe("unsaved");
  });
});

describe("withdrawal and the term", () => {
  it("takes the open views of a withdrawn version's tasks and its lessons, and leaves the rest", async () => {
    const { profile } = await setUp();
    await profile.beginAttempt({ attemptId: "a2", digest: "d2", task: TASK });
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    const lesson = { lessonId: "gaps", passageId: "s1", view: LESSON, place: 1, demo: {} };
    await profile.saveLesson({ ...lesson, digest: "d1" });
    await profile.saveLesson({ ...lesson, lessonId: "days", digest: "d2" });
    await profile.withdraw(["d1", "d9"]);
    const a1 = await profile.readAttempt("a1");
    expect(a1?.attempt.task).toBeUndefined();
    expect(a1?.history).toEqual([write(1, 0)]);
    expect((await profile.readAttempt("a2"))?.attempt.task).toEqual(TASK);
    expect(await profile.readLesson("gaps", "d1", "s1")).toBeUndefined();
    expect(await profile.readLesson("days", "d2", "s1")).toBeDefined();
  });

  it("erases attempts and lessons unchanged for 30 days, with their work, and keeps the newer", async () => {
    const { profile, state, backend } = await setUp();
    await profile.appendHistory("a1", { from: 0, events: [write(1, 0)] });
    await profile.addSubmission("a1", CONTEXT, 1);
    await profile.saveLesson({
      lessonId: "old",
      digest: "d1",
      passageId: "s1",
      view: LESSON,
      place: 1,
      demo: {},
    });
    const old = state.time;
    state.time += DAY;
    await profile.beginAttempt({ attemptId: "a2", digest: "d1", task: TASK });
    await profile.expire(old - 1);
    expect(await profile.readAttempt("a1")).toBeDefined();
    await profile.expire(old);
    expect(await profile.readAttempt("a1")).toBeUndefined();
    expect(await profile.readLesson("old", "d1", "s1")).toBeUndefined();
    expect(await profile.readAttempt("a2")).toBeDefined();
    const name = profileDatabase("p1");
    expect(backend.records(name, "history")).toEqual([]);
    expect(backend.records(name, "submissions")).toEqual([]);
    expect(KEEP_MS).toBe(30 * DAY);
  });
});

const MODULE_TASK: open.Task = {
  id: "umbrella",
  statement: [{ text: "How many umbrellas are there?" }],
  canvas: { kind: "handwriting_sheet" },
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
};

describe("the submissions of a task of a module", () => {
  async function withTask() {
    const setup = await setUp();
    const { profile } = setup;
    expect(await profile.beginAttempt({ attemptId: "e1", digest: "d1", task: MODULE_TASK })).toBe(
      "saved",
    );
    await profile.appendHistory("e1", { from: 0, events: [write(1, 0)] });
    return setup;
  }

  it("keeps each submission's context and the history's length, without its crop, for the server", async () => {
    const { profile } = await withTask();
    expect(await profile.addSubmission("e1", CONTEXT, 1)).toBe("saved");
    expect(await profile.addSubmission("e1", CONTEXT, 1)).toBe("saved");
    expect((await profile.readAttempt("e1"))?.submissions).toEqual([
      { context: CONTEXT, historyLength: 1 },
      { context: CONTEXT, historyLength: 1 },
    ]);
    expect(await profile.work("e1")).toEqual({
      attemptId: "e1",
      history: [write(1, 0)],
      submissions: [
        { context: CONTEXT, historyLength: 1 },
        { context: CONTEXT, historyLength: 1 },
      ],
    });
  });

  it("takes no submission of an attempt not there, and says a refused one is not saved", async () => {
    const { profile, backend } = await withTask();
    expect(await profile.addSubmission("none", CONTEXT, 0)).toBe("unsaved");
    backend.refuseWrites = true;
    expect(await profile.addSubmission("e1", CONTEXT, 1)).toBe("unsaved");
    backend.refuseWrites = false;
    expect(backend.records(profileDatabase("p1"), "submissions")).toEqual([]);
  });

  it("goes whole at the end of its attempt", async () => {
    const { profile, backend } = await withTask();
    await profile.addSubmission("e1", CONTEXT, 1);
    await profile.attemptEnded("e1");
    const name = profileDatabase("p1");
    expect(await profile.readAttempt("e1")).toBeUndefined();
    expect(backend.records(name, "history")).toEqual([]);
    expect(backend.records(name, "submissions")).toEqual([]);
  });

  it("goes whole with the term, and loses its task with a withdrawn version", async () => {
    const { profile, state, backend } = await withTask();
    await profile.addSubmission("e1", CONTEXT, 1);
    await profile.withdraw(["d1"]);
    expect((await profile.readAttempt("e1"))?.attempt.task).toBeUndefined();
    const old = state.time;
    state.time += DAY;
    await profile.expire(old);
    expect(await profile.readAttempt("e1")).toBeUndefined();
    expect(backend.records(profileDatabase("p1"), "history")).toEqual([]);
    expect(backend.records(profileDatabase("p1"), "submissions")).toEqual([]);
  });

  it("leaves no history whose attempt is gone, as a store of schema versions 3 and 4 did", async () => {
    const { profile, device, backend } = await withTask();
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["history"], async (tx) => {
      for (const attemptId of ["0", "b1", "z9"]) {
        await tx.put("history", [attemptId, 0], write(2, 0));
        await tx.put("history", [attemptId, 1], write(3, 0));
      }
    });
    // Nothing kept is old enough to go: only the histories of no attempt do.
    await profile.expire(0);
    expect(backend.records(profileDatabase("p1"), "history").map((entry) => entry.key)).toEqual([
      ["e1", 0],
    ]);
    expect(await historyOf(profile, "e1")).toEqual([write(1, 0)]);
  });
});

describe("the schema's versions 5, 6 and 7", () => {
  const { courseGrades: _, choices: __, ...V5_STORES } = PROFILE_SCHEMA.stores;
  const { choices: ___, ...V6_STORES } = PROFILE_SCHEMA.stores;
  const V4 = { version: 4, stores: { ...V5_STORES, essays: { digest: "digest" } } };
  const V5 = { version: 5, stores: V5_STORES };

  // Version 4's store `essays`, by its name on an old device, which no code reads now.
  it("takes off version 4's store no code reads, with everything in it, and keeps the rest", async () => {
    const { device, backend } = memoryDevice();
    const name = profileDatabase("p1");
    await addDatabase(device, name, { kind: "profile", profileId: "p1" });
    // Written as a build of version 4 left it, by the backend itself: the device opens it at 7.
    const old = await backend.open(name, V4, { create: true, onLost: () => {} });
    await old?.write(["attempts", "history", "submissions", "lessons", "essays"], async (tx) => {
      await tx.put("attempts", "a1", { attemptId: "a1", digest: "d1", task: TASK, changedAt: 1 });
      await tx.put("history", ["a1", 0], write(1, 0));
      await tx.put("submissions", ["a1", 0], { context: CONTEXT, historyLength: 1 });
      await tx.put("lessons", "gaps", { lessonId: "gaps", digest: "d1", changedAt: 1 });
      await tx.put("essays", "e1", { attemptId: "e1", digest: "d1", startedAt: 1, sent: [] });
    });
    old?.close();
    const profile = await openProfile(device, "p1");
    expect(backend.databases.get(name)?.version).toBe(7);
    expect(backend.databases.get(name)?.stores.has("essays")).toBe(false);
    const kept = await profile?.readAttempt("a1");
    expect(kept?.attempt.task).toEqual(TASK);
    expect(kept?.history).toEqual([write(1, 0)]);
    expect(kept?.submissions).toEqual([{ context: CONTEXT, historyLength: 1, work: undefined }]);
    expect(backend.records(name, "lessons")).toHaveLength(1);
    expect(await profile?.works()).toEqual(["a1"]);
  });

  it("adds the store of the grades chosen, and keeps the rest", async () => {
    const { device, backend } = memoryDevice();
    const name = profileDatabase("p1");
    await addDatabase(device, name, { kind: "profile", profileId: "p1" });
    const old = await backend.open(name, V5, { create: true, onLost: () => {} });
    await old?.write(["attempts", "lessons"], async (tx) => {
      await tx.put("attempts", "a1", { attemptId: "a1", digest: "d1", task: TASK, changedAt: 1 });
      await tx.put("lessons", "gaps", { lessonId: "gaps", digest: "d1", changedAt: 1 });
    });
    old?.close();
    const profile = await openProfile(device, "p1");
    expect(backend.databases.get(name)?.version).toBe(7);
    expect((await profile?.readAttempt("a1"))?.attempt.task).toEqual(TASK);
    expect(backend.records(name, "lessons")).toHaveLength(1);
    expect(await profile?.chooseGrade("novatrail/olympiad-tasks", 2)).toBe("saved");
    expect(await profile?.courseGrades()).toEqual(new Map([["novatrail/olympiad-tasks", 2]]));
  });

  it("adds the store of the screens' choices, and keeps the grades chosen", async () => {
    const { device, backend } = memoryDevice();
    const name = profileDatabase("p1");
    await addDatabase(device, name, { kind: "profile", profileId: "p1" });
    const old = await backend.open(
      name,
      { version: 6, stores: V6_STORES },
      { create: true, onLost: () => {} },
    );
    await old?.write(["courseGrades"], (tx) =>
      tx.put("courseGrades", "novatrail/olympiad-tasks", 3),
    );
    old?.close();
    const profile = await openProfile(device, "p1");
    expect(backend.databases.get(name)?.version).toBe(7);
    expect(await profile?.courseGrades()).toEqual(new Map([["novatrail/olympiad-tasks", 3]]));
    expect(await profile?.chooseMapModules(["example/a"])).toBe("saved");
    expect(await profile?.mapModules()).toEqual(["example/a"]);
  });
});

describe("the pages from paper", () => {
  const frame = (ymin: number) => ({ ymin, xmin: 0, ymax: ymin + 100, xmax: 900 });
  const photo = { bytes: new Uint8Array([0xff, 0xd8, 1, 2]), width: 300, height: 400 };
  const context = {
    crop: {},
    groups: [],
    tracing: { at: [180, 60], hidden: false },
    digest: "0",
  } as never;
  const task = (n: number, taskId = `found-${n}`): Omit<KeptPaperTask, "pageId" | "n"> => ({
    attemptId: `pa${n}`,
    taskId,
    frame: frame(100 * n),
    drawn: false,
    crop: new Blob([`crop ${n}`], { type: "image/png" }),
    // The page prints a rule above its second task alone.
    ...(n === 2 ? { instruction: new Blob(["the rule"], { type: "image/png" }) } : {}),
    history: [],
    sent: [],
    over: false,
  });
  const page = (pageId: string, takenAt: number, ids: readonly number[]) => ({
    pageId,
    takenAt,
    frames: ids.map((n) => ({
      id: `found-${n}`,
      frame: frame(100 * n),
      ...(n === 2 ? { instruction: frame(90) } : {}),
      drawn: n === 3,
    })),
  });

  it("keeps a page with its photo and its tasks, and their work as it changes", async () => {
    const { profile } = await setUp();
    expect(await profile.keepPage(page("g1", 1000, [1, 2, 3]), photo, [task(1), task(2)])).toBe(
      "saved",
    );
    const work = {
      history: styledHistory(),
      tracing: { at: [200, 80], hidden: true },
      sent: [{ context, historyLength: 1 }],
      over: true,
      solved: true,
    } as const;
    expect(await profile.keepPaperWork("pa2", work)).toBe("saved");
    // The work of a task the page does not keep is none.
    expect(await profile.keepPaperWork("nobody", work)).toBe("unsaved");
    const kept = await profile.page("g1");
    expect(kept?.page).toEqual(page("g1", 1000, [1, 2, 3]));
    expect(kept?.photo).toEqual(photo);
    expect(
      kept?.tasks.map(({ attemptId, n, over, solved }) => ({ attemptId, n, over, solved })),
    ).toEqual([
      { attemptId: "pa1", n: 0, over: false, solved: undefined },
      { attemptId: "pa2", n: 1, over: true, solved: true },
    ]);
    const second = kept?.tasks[1];
    expect(second?.history).toEqual(styledHistory());
    expect(second?.tracing).toEqual({ at: [200, 80], hidden: true });
    expect(second?.sent).toEqual([{ context, historyLength: 1 }]);
    expect(await second?.crop.text()).toBe("crop 2");
    expect(second?.crop.type).toBe("image/png");
    // The rule above it stays with it as its work changes, and as its attempt is begun anew.
    expect(await second?.instruction?.text()).toBe("the rule");
    expect(kept?.tasks[0]).not.toHaveProperty("instruction");
    expect(await profile.renewPaperTask("pa2", "pa8")).toBe("saved");
    const renewed = (await profile.page("g1"))?.tasks.find((each) => each.attemptId === "pa8");
    expect(await renewed?.instruction?.text()).toBe("the rule");
    expect(await profile.page("none")).toBeUndefined();
  });

  it("moves a task whose attempt closed to the attempt begun anew, with its work and its place", async () => {
    const { profile } = await setUp();
    await profile.keepPage(page("g1", 1000, [1, 2]), photo, [task(1), task(2)]);
    const work = { history: styledHistory(), sent: [], over: true, solved: true } as const;
    await profile.keepPaperWork("pa1", work);
    expect(await profile.renewPaperTask("pa1", "pa9")).toBe("saved");
    // A task the page does not keep, or keeps no more under that attempt, is none.
    expect(await profile.renewPaperTask("pa1", "pa10")).toBe("unsaved");
    const kept = await profile.page("g1");
    expect(
      kept?.tasks.map(({ attemptId, taskId, n, over, solved }) => ({
        attemptId,
        taskId,
        n,
        over,
        solved,
      })),
    ).toEqual([
      { attemptId: "pa9", taskId: "found-1", n: 0, over: false, solved: true },
      { attemptId: "pa2", taskId: "found-2", n: 1, over: false, solved: undefined },
    ]);
    expect(kept?.tasks[0]?.history).toEqual(styledHistory());
    expect(await kept?.tasks[0]?.crop.text()).toBe("crop 1");
    expect(await profile.keepPaperWork("pa1", work)).toBe("unsaved");
  });

  it("puts the tasks Start begins again after those before, a task begun anew in its earlier one's place", async () => {
    const { profile } = await setUp();
    await profile.keepPage(page("g1", 1000, [1, 2]), photo, [task(1), task(2)]);
    await profile.keepPage(page("g1", 1000, [1, 2, 3]), photo, [
      task(3),
      { ...task(4), taskId: "found-1" },
    ]);
    const kept = await profile.page("g1");
    expect(kept?.tasks.map(({ attemptId, n }) => [attemptId, n])).toEqual([
      ["pa2", 1],
      ["pa3", 2],
      ["pa4", 3],
    ]);
    expect(kept?.page.frames).toHaveLength(3);
  });

  it("lists the pages, the newest first, with how many tasks each began", async () => {
    const { profile } = await setUp();
    await profile.keepPage(page("old", 1000, [1]), photo, [task(1)]);
    await profile.keepPage(page("new", 5000, [2, 3]), photo, [task(2), task(3)]);
    expect(await profile.pages()).toEqual([
      { pageId: "new", takenAt: 5000, tasks: 2 },
      { pageId: "old", takenAt: 1000, tasks: 1 },
    ]);
  });

  it("keeps the MAX_PAGES newest: a new page takes the oldest with its photo and its tasks", async () => {
    const { profile } = await setUp();
    for (let n = 1; n <= MAX_PAGES; n++)
      await profile.keepPage(page(`g${n}`, 1000 * n, [n]), photo, [task(n)]);
    // A page kept again is no new one, and takes none.
    await profile.keepPage(page("g1", 1000, [1, 2]), photo, [task(9, "found-2")]);
    expect(await profile.pages()).toHaveLength(MAX_PAGES);
    await profile.keepPage(page("new", 1000 * (MAX_PAGES + 1), [7]), photo, [task(7)]);
    const ids = (await profile.pages()).map((each) => each.pageId);
    expect(ids).toHaveLength(MAX_PAGES);
    expect(ids[0]).toBe("new");
    expect(ids).not.toContain("g1");
    expect(await profile.page("g1")).toBeUndefined();
    expect(await profile.photo("g1")).toBeUndefined();
    // The work of a task of the page gone is no longer kept.
    expect(await profile.keepPaperWork("pa1", { history: [], sent: [], over: true })).toBe(
      "unsaved",
    );
    expect((await profile.page("g2"))?.tasks).toHaveLength(1);
  });

  it("never takes the page kept now, though another is newer", async () => {
    const { profile } = await setUp();
    for (let n = 1; n <= MAX_PAGES; n++)
      await profile.keepPage(page(`g${n}`, 1000 * n, [n]), photo, [task(n)]);
    await profile.keepPage(page("early", 10, [7]), photo, [task(7)]);
    const ids = (await profile.pages()).map((each) => each.pageId);
    expect(ids).toHaveLength(MAX_PAGES);
    expect(ids).toContain("early");
    expect(ids).not.toContain("g1");
  });

  it("reads a page, a photo or a task of another form as none, and leaves the task out", async () => {
    const { profile, device } = await setUp();
    await profile.keepPage(page("g1", 1000, [1, 2]), photo, [task(1)]);
    const crop = { bytes: new ArrayBuffer(2), type: "image/png" };
    const kept = {
      pageId: "g1",
      taskId: "found-2",
      frame: frame(200),
      history: [],
      sent: [],
      crop,
    };
    const connection = await device.connect(profileDatabase("p1"), PROFILE_SCHEMA, false);
    await connection?.write(["pages", "photos", "paperTasks"], async (tx) => {
      await tx.put("pages", "bad", { pageId: "bad", takenAt: 2000, frames: "none" });
      await tx.put("pages", "g2", { pageId: "g2", takenAt: 3000, frames: [] });
      // Frames no build writes go, and a rule's frame of no form leaves its task's.
      const found = { id: "found-1", frame: frame(100), drawn: false };
      await tx.put("pages", "g4", {
        pageId: "g4",
        takenAt: 500,
        frames: [
          { ...found, instruction: "none" },
          { ...found, id: 1 },
          { ...found, drawn: 1 },
          null,
        ],
      });
      await tx.put("photos", "g4", { bytes: new ArrayBuffer(2), width: 300, height: 400 });
      await tx.put("photos", "g2", { bytes: new ArrayBuffer(2), type: "image/jpeg", width: "300" });
      // A task of an earlier form, with no place among those Start began.
      await tx.put("paperTasks", "pb", { ...kept, attemptId: "pb" });
      await tx.put("paperTasks", "x1", { ...kept, attemptId: "x1", crop: "not a picture" });
      await tx.put("paperTasks", "x2", { ...kept, attemptId: "x2", taskId: 2 });
      await tx.put("paperTasks", "x3", { ...kept, attemptId: "x3", frame: "none" });
      await tx.put("paperTasks", "x4", { ...kept, attemptId: "x4", history: {} });
      await tx.put("paperTasks", "x5", { ...kept, attemptId: "x5", sent: {} });
      await tx.put("paperTasks", "x6", { pageId: "g1", attemptId: "x6", n: "first" });
    });
    expect(await profile.pages()).toEqual([
      { pageId: "g2", takenAt: 3000, tasks: 0 },
      { pageId: "g1", takenAt: 1000, tasks: 8 },
      { pageId: "g4", takenAt: 500, tasks: 0 },
    ]);
    expect((await profile.page("g4"))?.page.frames).toEqual([
      { id: "found-1", frame: frame(100), drawn: false },
    ]);
    expect(await profile.page("bad")).toBeUndefined();
    expect(await profile.page("g2")).toBeUndefined();
    const read = (await profile.page("g1"))?.tasks ?? [];
    expect(read.map(({ attemptId, n, drawn }) => ({ attemptId, n, drawn }))).toEqual([
      { attemptId: "pa1", n: 0, drawn: false },
      { attemptId: "pb", n: 0, drawn: false },
    ]);
    expect(read[1]).not.toHaveProperty("tracing");
    // Start again after them: the place of a task of an earlier form counts as none.
    await profile.keepPage(page("g1", 1000, [1, 2, 3]), photo, [task(3)]);
    expect((await profile.page("g1"))?.tasks.at(-1)).toMatchObject({ attemptId: "pa3", n: 1 });
  });

  it("says a page is not saved when a crop's bytes cannot be read", async () => {
    const { profile } = await setUp();
    const unread = { ...task(1), crop: { arrayBuffer: () => Promise.reject(new Error("gone")) } };
    expect(await profile.keepPage(page("g1", 1000, [1]), photo, [unread as never])).toBe("unsaved");
    expect(await profile.pages()).toEqual([]);
  });

  it("outlives the 30 days and the end of an attempt, and is erased with the profile", async () => {
    const { profile, state, device } = await setUp();
    await profile.keepPage(page("g1", 1000, [1]), photo, [task(1)]);
    state.time += KEEP_MS + DAY;
    await profile.expire(state.time - KEEP_MS);
    await profile.attemptEnded("pa1");
    expect((await profile.page("g1"))?.tasks).toHaveLength(1);
    await eraseDatabases(device, [profileDatabase("p1")]);
    expect(await openProfile(device, "p1")).toBeUndefined();
  });
});
