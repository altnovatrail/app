// The file of an export put together: api's part from the format's own vectors, the works api
// stores and what the device holds; the archive opened again and read whole by the format; and what
// comes of an export that cannot be made — no connection, a work that changes, an api of another
// version, a page or a part that cannot be read, a refusal.
import { AccountService } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { WorkKind, WorkService } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { HistoryEvent, SheetSubmission } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";
import { addProfile } from "../storage/profile.ts";
import { PROFILE_SCHEMA, profileDatabase } from "../storage/schema.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { styledHistory } from "../test/ink.ts";
import { type BuildOptions, buildExport, type Copied, type Ordered, timeOf } from "./build.ts";
import { type Files, readingOf } from "./reading.ts";
import vectors from "./vectors.json" with { type: "json" };
import { pack, readZip, writeZip } from "./zip.ts";

type Case = { readonly files: Files };
const accepted = vectors.accepted as unknown as readonly Case[];
/** The account of one profile; the profile p-1 with no work stored; and with one. */
const [ACCOUNT, PLAIN] = accepted as [Case, Case];
const STORED = accepted.find(({ files }) => "works/p-1/attempt-1.json" in files) as Case;

interface WorkFile {
  readonly history: unknown;
  readonly picture: string;
}
const KEPT = STORED.files["works/p-1/attempt-1.json"] as WorkFile;
const AT = "2026-11-10T10:45:00Z";
const OWN: Ordered = { what: "profile", profileId: "p-1", own: true };

/** api's part: the files a vector has under api/, as api packs them. */
async function partOf(files: Files): Promise<Uint8Array<ArrayBuffer>> {
  const packed = [];
  for (const [file, value] of Object.entries(files)) {
    if (!file.startsWith("api/")) continue;
    const text = typeof value === "string" ? value : JSON.stringify(value);
    packed.push(await pack({ name: file.slice(4), bytes: new TextEncoder().encode(text) }));
  }
  return new Uint8Array(await writeZip(packed, new Date()).arrayBuffer());
}

/** The profile's file of the vector with its works named anew. */
function naming(works: readonly unknown[]): Files {
  const file = "api/profiles/p-1.json";
  return { ...STORED.files, [file]: { ...(STORED.files[file] as object), works } };
}

const named = (n: number, storedAt = AT, kind = "handwriting") => ({
  attempt_id: `attempt-${n}`,
  kind,
  stored_at: storedAt,
  size_bytes: 168,
});

const storedWork = (attemptId: string, at = AT, kind = WorkKind.HANDWRITING) => ({
  attemptId,
  kind,
  history: new TextEncoder().encode(JSON.stringify(KEPT.history)),
  submissions: [{ context: new TextEncoder().encode('{"groups":[]}'), historyLength: 1 }],
  picture: Uint8Array.from(atob(KEPT.picture), (each) => each.charCodeAt(0)),
  storedAt: timestampFromDate(new Date(at)),
});

const refused = (code: Code, cause: Cause) =>
  new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);

interface Given {
  readonly files: () => Files;
  readonly version?: string;
  readonly work?: (attemptId: string) => ReturnType<typeof storedWork> | undefined;
  readonly ordered?: Ordered;
  readonly copied?: Copied;
  readonly device?: BuildOptions["device"];
  readonly signal?: AbortSignal;
}

function setUp(given: Given) {
  const asked: { method: string; action?: Action }[] = [];
  const api = routedApi((router) => {
    router.service(AccountService, {
      exportProfile: async ({ action }) => {
        asked.push({ method: "profile", action });
        const part = await partOf(given.files());
        return { part, exportFormatVersion: given.version ?? "14" };
      },
      exportAccount: async () => {
        asked.push({ method: "account" });
        return { part: await partOf(given.files()), exportFormatVersion: given.version ?? "14" };
      },
    });
    router.service(WorkService, {
      getWork: ({ attemptId, action }) => {
        asked.push({ method: attemptId, action });
        const work = (given.work ?? storedWork)(attemptId);
        return work === undefined ? {} : { work };
      },
    });
  });
  const onProgress = vi.fn();
  const build = () =>
    buildExport({
      api,
      device: given.device ?? memoryDevice().device,
      ordered: given.ordered ?? OWN,
      appVersion: "v0.1.0",
      copied: given.copied ?? new Map(),
      onProgress,
      signal: given.signal ?? new AbortController().signal,
    });
  return { asked, onProgress, build };
}

/** The files of an export unpacked, as the format reads them, and api's part as it lies in it. */
async function opened(file: Blob) {
  const files: Record<string, unknown> = {};
  let part = new Uint8Array();
  const read = (name: string, bytes: Uint8Array) => {
    const text = new TextDecoder().decode(bytes);
    files[name] = name.endsWith(".json") ? JSON.parse(text) : text;
  };
  const outer = await readZip(new Uint8Array(await file.arrayBuffer()));
  for (const [name, bytes] of outer) {
    if (name === "api.zip") part = new Uint8Array(bytes);
    else read(name, bytes);
  }
  for (const [name, bytes] of await readZip(part)) read(`api/${name}`, bytes);
  return { files, part, names: [...outer.keys()] };
}

const write: HistoryEvent = {
  kind: "write",
  t: 300,
  stroke: { id: 1, kind: "pen", points: [{ x: 40, y: 20, t: 0, p: 0.5 }] },
};

/** The device with a work, a lesson and a page from paper of p-1. */
async function keeping() {
  const kept = memoryDevice();
  const profile = await addProfile(kept.device, "p-1");
  if (profile === undefined) throw new Error("no profile");
  const task = { task: "example/number-puzzles/sum-of-two" } as never;
  await profile.beginAttempt({ attemptId: "attempt-9", digest: "d1", task });
  await profile.replaceHistory("attempt-9", [write, ...styledHistory()]);
  await profile.keepWidget("attempt-9", {
    seed: "18446744073709551615",
    version: 3,
    state: { on: [2] },
  });
  await profile.beginAttempt({ attemptId: "attempt-8", digest: "d1", task });
  await profile.chooseGrade("novatrail/olympiad-tasks", 2);
  await profile.chooseGrade("example/course", 1);
  await profile.addSubmission("attempt-9", { groups: [] } as unknown as SheetSubmission, 1);
  await profile.saveLesson({
    lessonId: "example/number-puzzles/gaps",
    digest: "d1",
    passageId: "run-1",
    view: {} as never,
    place: 3,
    demo: { 2: { step: 1 } as never },
  });
  await profile.saveLesson({
    lessonId: "example/number-puzzles/pairs",
    digest: "d1",
    passageId: "run-2",
    view: {} as never,
    place: 2,
    demo: {},
    walk: { stop: 4 },
  });
  const frame = { ymin: 100, xmin: 50, ymax: 200, xmax: 950 };
  const instruction = { ymin: 10, xmin: 50, ymax: 90, xmax: 950 };
  const png = () => new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
  await profile.keepPage(
    {
      pageId: "page-1",
      takenAt: Date.UTC(2026, 10, 18),
      frames: [{ id: "found-1", frame, instruction, drawn: false }],
    },
    { bytes: Uint8Array.from([0xff, 0xd8, 0xff]), width: 300, height: 400 },
    [
      {
        attemptId: "attempt-10",
        taskId: "found-1",
        frame,
        drawn: false,
        crop: png(),
        instruction: png(),
        history: [write],
        sent: [],
        over: false,
      },
      {
        attemptId: "attempt-11",
        taskId: "found-1",
        frame,
        drawn: false,
        crop: png(),
        history: [write],
        sent: [],
        over: true,
        solved: true,
      },
    ],
  );
  return { ...kept, profile };
}

describe("the file of an export", () => {
  it("holds api's part byte for byte, the works stored and what the device holds of the profile", async () => {
    const { device } = await keeping();
    const { asked, onProgress, build } = setUp({ files: () => STORED.files, device });
    const made = await build();
    if (made.kind !== "ready") throw new Error(JSON.stringify(made));
    const { files, part, names } = await opened(made.file);
    expect(readingOf(files)).toEqual({ accepted: true });
    expect(part).toEqual(await partOf(STORED.files));
    expect(names).toEqual([
      "manifest.json",
      "api.zip",
      "device/p-1.json",
      "paper/p-1/page-1.json",
      "works/p-1/attempt-1.json",
    ]);
    expect(files["manifest.json"]).toEqual({
      format: 14,
      scope: "profile",
      built_at: new Date(device.now()).toISOString(),
      app_version: "v0.1.0",
      api_format: "14",
    });
    expect(files["device/p-1.json"]).toMatchObject({
      attempts: [
        { attempt_id: "attempt-8", submissions: [] },
        {
          attempt_id: "attempt-9",
          submissions: [{ history_length: 1 }],
          widget: { seed: "18446744073709551615", version: 3, state: { on: [2] } },
        },
      ],
      course_grades: [
        { course: "example/course", grade: 1 },
        { course: "novatrail/olympiad-tasks", grade: 2 },
      ],
      lessons: [
        {
          lesson: "example/number-puzzles/gaps",
          lesson_run_id: "run-1",
          place: 3,
          demo_states: [{ segment: 2, demo_state: { step: 1 } }],
        },
        { lesson: "example/number-puzzles/pairs", place: 2, stop: 4, demo_states: [] },
      ],
    });
    // An attempt with nothing left on a widget says nothing of one.
    expect(files["device/p-1.json"]).not.toHaveProperty("attempts.0.widget");
    // The stop is a lesson's by stages alone.
    expect(files["device/p-1.json"]).not.toHaveProperty("lessons.0.stop");
    expect(files["paper/p-1/page-1.json"]).toMatchObject({
      frames: [{ instruction: [10, 50, 90, 950] }],
      tasks: [
        { attempt_id: "attempt-10", frame: 1 },
        { attempt_id: "attempt-11", frame: 1, over: true, solved: true },
      ],
    });
    expect(files["paper/p-1/page-1.json"]).not.toHaveProperty("tasks.0.over");
    expect(files["paper/p-1/page-1.json"]).not.toHaveProperty("tasks.0.solved");
    expect(files["works/p-1/attempt-1.json"]).toMatchObject({
      history: KEPT.history,
      submissions: [{ context: { groups: [] }, history_length: 1 }],
      picture: KEPT.picture,
    });
    // The learner's own requests, each by the action of learning.
    expect(asked).toEqual([
      { method: "profile", action: Action.LEARNING },
      { method: "attempt-1", action: Action.LEARNING },
    ]);
    expect(onProgress.mock.calls.map(([progress]) => progress)).toEqual([
      { done: 0, total: 1, again: false },
      { done: 1, total: 1, again: false },
    ]);
  });

  it("is of the account and of a profile by an adult's action, with no file of a device that holds nothing", async () => {
    const account = setUp({ files: () => ACCOUNT.files, ordered: { what: "account" } });
    const made = await account.build();
    if (made.kind !== "ready") throw new Error(JSON.stringify(made));
    const { files, names } = await opened(made.file);
    expect(readingOf(files)).toEqual({ accepted: true });
    expect(names).toEqual(["manifest.json", "api.zip"]);
    expect(files["manifest.json"]).toMatchObject({ scope: "account" });
    expect(account.asked).toEqual([{ method: "account" }]);
    const adult = setUp({ files: () => PLAIN.files, ordered: { ...OWN, own: false } });
    expect(await adult.build()).toMatchObject({ kind: "ready" });
    expect(adult.asked).toEqual([{ method: "profile", action: Action.ADULT }]);
  });

  it("holds a work that ends in another tab while the export is made", async () => {
    const { device, profile } = await keeping();
    const files = async (ordered: Ordered, given: Files) => {
      const made = await setUp({
        // The attempt ends as api makes its part, whose list of works does not name it yet.
        files: () => {
          void profile.attemptEnded("attempt-9");
          return given;
        },
        device,
        ordered,
      }).build();
      if (made.kind !== "ready") throw new Error(JSON.stringify(made));
      return (await opened(made.file)).files;
    };
    expect((await files(OWN, PLAIN.files))["device/p-1.json"]).toMatchObject({
      attempts: [{ attempt_id: "attempt-8" }, { attempt_id: "attempt-9" }],
    });
    // Of the account, the profiles api names: one deleted on another device is in no file.
    await addProfile(device, "p-gone");
    const account = await files({ what: "account" }, ACCOUNT.files);
    expect(Object.keys(account).filter((name) => name.startsWith("device/"))).toEqual([
      "device/p-1.json",
    ]);
  });

  it("holds a picture of the largest size the format takes", async () => {
    const picture = new Uint8Array(4 * 1024 * 1024).fill(0x89);
    const { build } = setUp({
      files: () => STORED.files,
      work: (id) => ({ ...storedWork(id), picture }),
    });
    const made = await build();
    if (made.kind !== "ready") throw new Error(JSON.stringify(made));
    const { files } = await opened(made.file);
    const kept = (files["works/p-1/attempt-1.json"] as WorkFile).picture;
    expect(kept.length).toBe(4 * Math.ceil(picture.length / 3));
  });

  it("begins again when a work changed or went, keeps the others copied, and gives up after three", async () => {
    // The second work is put again on another device after the profile's file named it.
    let beginnings = 0;
    const changing = setUp({
      files: () => {
        beginnings += 1;
        return naming([named(1), named(2, beginnings > 1 ? "2026-11-10T11:00:00.5Z" : AT)]);
      },
      work: (id) => storedWork(id, id === "attempt-2" ? "2026-11-10T11:00:00.500Z" : AT),
    });
    expect(await changing.build()).toMatchObject({ kind: "ready" });
    expect(changing.asked.map(({ method }) => method)).toEqual([
      "profile",
      "attempt-1",
      "attempt-2",
      "profile",
      "attempt-2",
    ]);
    expect(changing.onProgress).toHaveBeenCalledWith({ done: 1, total: 2, again: true });

    const gone = setUp({
      files: () => STORED.files,
      work: () => {
        throw refused(Code.NotFound, Cause.NOT_FOUND);
      },
    });
    expect(await gone.build()).toEqual({ kind: "changing" });
    expect(gone.asked.filter(({ method }) => method === "profile")).toHaveLength(4);
    const other = setUp({ files: () => STORED.files, work: (id) => storedWork(id, AT, 3) });
    expect(await other.build()).toEqual({ kind: "changing" });
  });

  it("stops for want of a connection, and goes on from the works copied", async () => {
    let online = false;
    const copied: Copied = new Map();
    const { asked, onProgress, build } = setUp({
      files: () => naming([named(1), named(2)]),
      copied,
      work: (id) => {
        if (id === "attempt-2" && !online) throw new ConnectError("down", Code.Unavailable);
        return storedWork(id);
      },
    });
    expect(await build()).toEqual({ kind: "stopped" });
    expect([...copied.keys()]).toEqual(["works/p-1/attempt-1.json"]);
    online = true;
    asked.length = 0;
    onProgress.mockClear();
    expect(await build()).toMatchObject({ kind: "ready" });
    expect(asked.map(({ method }) => method)).toEqual(["profile", "attempt-2"]);
    expect(onProgress.mock.calls[0]).toEqual([{ done: 1, total: 2, again: false }]);
  });

  it("is not made of a part of another version, nor by an api that has no such method", async () => {
    const other = setUp({ files: () => PLAIN.files, version: "15" });
    expect(await other.build()).toEqual({ kind: "old" });
    const none = setUp({
      files: () => {
        throw new ConnectError("no export", Code.Unimplemented);
      },
    });
    expect(await none.build()).toEqual({ kind: "old" });
  });

  it("gives api's refusal for the session to hear", async () => {
    const { build } = setUp({
      files: () => {
        throw refused(Code.NotFound, Cause.NO_PROFILE);
      },
    });
    expect(await build()).toMatchObject({
      kind: "refused",
      failure: { kind: "refused", cause: Cause.NO_PROFILE },
    });
  });

  it("is none, not a part of one, when something of it cannot be read", async () => {
    const why = async (given: Given) => {
      const made = await setUp(given).build();
      return made.kind === "failed" ? made.why : made.kind;
    };
    const profile = "api/profiles/p-1.json";
    const wrong = { ...PLAIN.files, [profile]: { ...(PLAIN.files[profile] as object), owner: 1 } };
    expect(await why({ files: () => wrong })).toBe(`${profile}#owner`);
    const extra = { ...PLAIN.files, "api/notes.txt": "x" };
    expect(await why({ files: () => ({ ...extra, "api/notes.txt": 1 as never }) })).toBe(
      "export.files: api/notes.txt",
    );
    const { "api/proto/novatrail/learnermodel/v1/state.proto": _, ...bare } = PLAIN.files;
    expect(await why({ files: () => bare })).toContain("export.proto");
    expect(await why({ files: () => PLAIN.files, ordered: { ...OWN, profileId: "p-7" } })).toBe(
      "another profile than the one asked for",
    );
    expect(await why({ files: () => STORED.files, work: () => undefined })).toBe(
      "works/p-1/attempt-1.json",
    );
    const blank = (id: string) => ({ ...storedWork(id), picture: new Uint8Array() });
    expect(await why({ files: () => STORED.files, work: blank })).toBe(
      "works/p-1/attempt-1.json#picture",
    );
    // A page from paper this build cannot read, and a task of one.
    for (const [store, words] of [
      ["pages", "a page from paper"],
      ["paperTasks", "a page from paper, or a task of it"],
    ] as const) {
      const { device } = await keeping();
      const connection = await device.connect(profileDatabase("p-1"), PROFILE_SCHEMA, false);
      await connection?.write([store], async (tx) => {
        for (const { key, value } of await tx.entries(store)) {
          await tx.put(store, key, { ...(value as object), frame: 1, frames: 1 });
        }
      });
      expect(await why({ files: () => PLAIN.files, device })).toBe(words);
    }
  });

  it("is waited for by nobody once the window is closed", async () => {
    const controller = new AbortController();
    const { build } = setUp({
      files: () => {
        controller.abort();
        return PLAIN.files;
      },
      signal: controller.signal,
    });
    await expect(build()).rejects.toThrow();
  });
});

it("writes a time to the nanosecond, and no fraction where there is none", () => {
  const seconds = BigInt(Date.UTC(2026, 10, 10, 10, 45) / 1000);
  expect(timeOf({ seconds, nanos: 0 } as never)).toBe("2026-11-10T10:45:00Z");
  expect(timeOf({ seconds, nanos: 1_500 } as never)).toBe("2026-11-10T10:45:00.0000015Z");
});
