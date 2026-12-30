// The walk of the app for iOS, ios/walk/, where neither a browser nor a simulator runs: what it takes
// a request for, what its mind does when a question or a press is lost, and that what it was recorded
// from left nothing of an account in the repository.
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fromJson, type JsonValue } from "@bufbuild/protobuf";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { machineHand } from "../ios/walk/hand.ts";
import { LEGS } from "../ios/walk/legs.ts";
import { type Leg, walkRound } from "../ios/walk/round.ts";
import {
  kept,
  METHODS,
  Replay,
  readRecording,
  type Taken,
  writeRecording,
} from "../ios/walk/server.ts";
import { Door, type Hand, Walker } from "../ios/walk/walker.ts";

const RECORDED = "ios/walk/recorded.json.gz";
const id = (digit: number) => `${String(digit).repeat(8)}-0000-4000-8000-000000000000`;

let folder = "";
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "walk-"));
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
  vi.useRealTimers();
});

const taken = (method: string, ask: JsonValue, answer: JsonValue): Taken => ({
  method,
  ask,
  status: 200,
  type: "application/proto",
  answer,
});

describe("the recorded answers", () => {
  const recording = readRecording(RECORDED);
  const all = Object.entries(recording.legs).flatMap(([leg, list]) =>
    list.map((one) => [leg, one] as const),
  );

  it("are of every leg, in both languages", () => {
    const wanted = ["en", "ru"].flatMap((language) =>
      Object.keys(LEGS).map((leg) => `${language}/${leg}`),
    );
    expect(Object.keys(recording.legs).sort()).toEqual(wanted.sort());
    for (const [leg, list] of Object.entries(recording.legs)) expect(list, leg).not.toEqual([]);
  });

  it("are read by the contracts as they are now", () => {
    for (const [leg, { method, ask, status, answer }] of all) {
      const desc = METHODS.get(method);
      if (desc === undefined) throw new Error(`${leg}: api has no ${method}`);
      expect(() => fromJson(desc.input, ask), `${leg} ${method}`).not.toThrow();
      if (status === 200)
        expect(() => fromJson(desc.output, answer), `${leg} ${method}`).not.toThrow();
    }
  });

  it("hold no token, no key, no code of an invitation and nobody's address", () => {
    const text = JSON.stringify(all);
    // The parts of a token of the sign-in service, a provider's key, a private key.
    expect(text).not.toMatch(/eyJ[\w-]+\.eyJ[\w-]+\.|\bsk-[\w-]{16,}|\bAIza[\w-]{20,}|-----BEGIN/);
    const codes = [...text.matchAll(/"inviteCode":"([^"]*)"/g)].map((one) => one[1]);
    expect(new Set(codes)).toEqual(new Set([""]));
    // The operator's own, which the texts in force give everyone.
    const texts = all.filter(([, { method }]) => method.endsWith("/GetLegalTexts"));
    const found = (from: unknown) =>
      new Set(JSON.stringify(from).match(/(?<![\w.+-])[\w.+-]+@[\w-]+\.[a-z]{2,}/gi));
    expect(found(all)).toEqual(found(texts));
    expect(found(texts).size).toBeLessThanOrEqual(1);
  });

  it("are written as the same bytes for the same answers", () => {
    const [one, other] = [join(folder, "one"), join(folder, "other")];
    const file = { type: "text/plain", body: "" };
    writeRecording(one, { legs: { a: [] }, files: { b: file, a: file } });
    writeRecording(other, { legs: { a: [] }, files: { a: file, b: file } });
    expect(readFileSync(one)).toEqual(readFileSync(other));
    expect(readRecording(one)).toEqual({ legs: { a: [] }, files: { a: file, b: file } });
  });
});

describe("a request to api", () => {
  it("is kept with no bytes and no code of an invitation", () => {
    const put = METHODS.get("novatrail.api.v1.WorkService/PutWork");
    if (put === undefined) throw new Error("api keeps no work");
    const work = { attemptId: id(1), history: "AAAA", picture: "BBBB" };
    expect(kept({ inviteCode: "AB12", work }, put.input)).toEqual({
      inviteCode: "",
      work: { attemptId: id(1), history: "", picture: "" },
    });
  });

  it("gets the answers of its kind in their order, and the last of them after", () => {
    const replay = new Replay([
      taken("s/Get", { name: "a" }, { n: 1 }),
      taken("s/Get", { name: "b" }, { n: 2 }),
      taken("s/Get", { name: "a" }, { n: 3 }),
    ]);
    const get = (name: string) => replay.answer("s/Get", { name })?.answer;
    expect([get("a"), get("b"), get("a"), get("a")]).toEqual([
      { n: 1 },
      { n: 2 },
      { n: 3 },
      { n: 3 },
    ]);
    expect(replay.misses).toEqual([]);
  });

  it("is told from another by neither the time, a number nor an ID", () => {
    const replay = new Replay([
      taken("s/Get", { at: "2026-12-30T08:00:00Z", tookMillis: "12", n: 4, id: id(1) }, { n: 1 }),
    ]);
    const ask = { at: "2027-01-02T09:10:11.5Z", tookMillis: "90", n: 7, id: id(1) };
    expect(replay.answer("s/Get", ask)?.answer).toEqual({ n: 1 });
    expect(replay.misses).toEqual([]);
  });

  it("gets another leg's answer, else the nearest, and is told of as not recorded", () => {
    const replay = new Replay(
      [taken("s/Get", { name: "a" }, { n: 1 })],
      [taken("s/Get", { name: "c" }, { n: 2 }), taken("s/Put", { name: "a" }, { n: 3 })],
    );
    expect(replay.answer("s/Get", { name: "c" })?.answer).toEqual({ n: 2 });
    expect(replay.answer("s/Put", { name: "a" })?.answer).toEqual({ n: 3 });
    expect(replay.answer("s/Get", { name: "d" })?.answer).toEqual({ n: 1 });
    expect(replay.answer("s/Delete", {})).toBeUndefined();
    expect(replay.misses).toEqual([
      's/Get near {"name":"d"}',
      expect.stringMatching(/^s\/Delete none/),
    ]);
  });

  it("gets its own new ID in place of the one the app made up at the recording", () => {
    const replay = new Replay([
      taken("s/Begin", { attemptId: id(1), taskId: id(2) }, { attemptId: id(1) }),
      taken("s/Get", { attemptId: id(1) }, { attempts: [{ id: id(1) }, { id: id(3) }] }),
    ]);
    const begun = replay.answer("s/Begin", { attemptId: id(7), taskId: id(2) });
    expect(begun?.answer).toEqual({ attemptId: id(7) });
    expect(replay.answer("s/Get", { attemptId: id(7) })?.answer).toEqual({
      attempts: [{ id: id(7) }, { id: id(3) }],
    });
  });
});

describe("the door of the page and of the hand", () => {
  it("gives a question once, takes its answer and gives the next", async () => {
    const door = new Door("the page");
    const [one, two] = [door.ask("find", { css: "a" }, 1000), door.ask("state", {}, 1000)];
    const first = (await door.come({})) as { id: number };
    expect(first).toEqual({ id: 1, look: "find", css: "a" });
    expect(await door.come({ id: first.id, seen: 5 })).toEqual({ id: 2, look: "state" });
    expect(await one).toBe(5);
    void door.come({ id: 2, failed: "no such thing" });
    await expect(two).rejects.toThrow("the page: no such thing");
  });

  it("gives a question again to a page opened anew, which has lost it", async () => {
    const door = new Door("the page");
    const answer = door.ask("state", {}, 1000);
    const given = await door.come({});
    expect(await door.come({})).toEqual(given);
    void door.come({ id: 1, seen: "here" });
    expect(await answer).toBe("here");
  });

  it("says who never answered, and asks no more", async () => {
    vi.useFakeTimers();
    const door = new Door("the hand");
    const answer = expect(door.ask("tap", {}, 2000)).rejects.toThrow(
      'the hand never answered "tap" in 2 s',
    );
    await vi.advanceTimersByTimeAsync(2000);
    await answer;
    const next = door.come({});
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await next).toBeUndefined();
  });
});

describe("the legs of a walk", () => {
  const legs: Leg[] = [
    { language: "en", leg: "first" },
    { language: "ru", leg: "first" },
  ];
  const lines: string[] = [];
  const round = (more: Partial<Parameters<typeof walkRound>[0]>) => {
    lines.length = 0;
    return walkRound({
      legs,
      walk: async ({ leg }) => ({ leg, steps: 2, doubts: [] }),
      stuck: () => undefined,
      out: () => false,
      tell: (...more) => void lines.push(...more),
      ...more,
    });
  };

  it("pass where each was walked and passed, whatever is to be looked at", async () => {
    const doubts = ["first-01: a word"];
    expect(await round({ walk: async ({ leg }) => ({ leg, steps: 2, doubts }) })).toBe("passed");
    const [one, look] = ["passed en/first, 2 steps", "  ? first-01: a word"];
    expect(lines).toEqual([one, look, "passed ru/first, 2 steps", look]);
  });

  it("fail by one that failed, and by one there was no time for", async () => {
    expect(
      await round({
        walk: async ({ language, leg }) => ({
          leg,
          steps: 1,
          doubts: [],
          ...(language === "en" ? { failed: "no button" } : {}),
        }),
      }),
    ).toBe("failed");
    expect(lines).toEqual(["FAILED en/first, 1 steps: no button", "passed ru/first, 1 steps"]);
    let walked = 0;
    const walk = async ({ leg }: Leg) => {
      walked += 1;
      return { leg, steps: 1, doubts: [] };
    };
    expect(await round({ walk, out: () => walked > 0 })).toBe("failed");
    expect(lines).toEqual(["passed en/first, 1 steps", "NOT WALKED ru/first: the time was out"]);
  });

  it("are left once the hand has given up", async () => {
    let why: string | undefined;
    const walk = async ({ leg }: Leg) => {
      why = "a minute each";
      return { leg, steps: 1, doubts: [], failed: why };
    };
    expect(await round({ walk, stuck: () => why })).toBe("stuck");
    expect(lines).toEqual([
      "FAILED en/first, 1 steps: a minute each",
      "NOT WALKED ru/first: a minute each",
    ]);
  });
});

describe("the hand of a simulator", () => {
  it("asks XCTest for each thing, a line for a stroke and the tree of a failed step", async () => {
    const asked: object[] = [];
    const answers: Record<string, unknown> = { shot: { asked: "Allow?" }, half: { done: true } };
    const door = {
      ask: async (what: string, wanted: object) => {
        asked.push({ what, ...wanted });
        return answers[what];
      },
    } as unknown as Door;
    const hand = machineHand(door);
    await hand.launch("ru");
    await hand.tap([1, 2]);
    await hand.drag([
      [1, 1],
      [5, 6],
      [9, 9],
    ]);
    await hand.drag([]);
    await hand.type("x");
    await hand.turn("side");
    await hand.away(3);
    await hand.photo();
    await hand.share();
    expect(await hand.shot("ru/a-FAILED")).toBe("Allow?");
    await hand.shot("ru/a");
    expect(await hand.half()).toBe(true);
    expect(asked).toEqual([
      { what: "launch", language: "ru" },
      { what: "tap", x: 1, y: 2 },
      { what: "drag", from: [1, 1], to: [9, 9] },
      { what: "type", text: "x" },
      { what: "turn", side: "side" },
      { what: "away", seconds: 3 },
      { what: "photo" },
      { what: "share" },
      { what: "shot", name: "ru/a-FAILED", tree: true },
      { what: "shot", name: "ru/a", tree: false },
      { what: "half" },
    ]);
  });

  it("gives up once four presses in a row took a minute each, whatever a launch took", async () => {
    let clock = 0;
    let takes = 61_000;
    const ask = vi.fn(async () => {
      clock += takes;
      return {};
    });
    const hand = machineHand({ ask } as unknown as Door, () => clock);
    for (let n = 0; n < 3; n += 1) await hand.tap([1, 1]);
    // Well again: the count begins anew.
    takes = 2000;
    await hand.turn("side");
    takes = 61_000;
    for (let n = 0; n < 6; n += 1) await hand.launch("en");
    await hand.tap([1, 1]);
    await hand.shot("en/a");
    await hand.turn("up");
    await hand.type("x");
    expect(hand.stuck).toBeUndefined();
    const given = /each of the last 4 presses took a minute/;
    await expect(
      hand.drag([
        [1, 1],
        [2, 2],
      ]),
    ).rejects.toThrow(given);
    expect(hand.stuck).toMatch(given);
    ask.mockClear();
    await expect(hand.shot("en/b")).rejects.toThrow(given);
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("the mind of the walk", () => {
  const FOUND = { count: 1, x: 10, y: 20, box: [], hit: true, over: "", name: "OK", off: false };
  const STATE = {
    hash: "#/home",
    lang: "en",
    window: [400, 800],
    text: "Home",
    errors: [] as string[],
    doubts: [] as string[],
    lost: [] as string[],
  };

  /** A walker over a page that answers by these. */
  function walker(page: Record<string, (wanted: object) => unknown>) {
    const taps: (readonly number[])[] = [];
    const shots: string[] = [];
    const hand = {
      launch: async () => {},
      turn: async () => {},
      tap: async (at: readonly number[]) => void taps.push(at),
      shot: async (name: string) => void shots.push(name),
    } as unknown as Hand;
    const eyes = {
      ask: async (look: string, wanted: object) =>
        (
          page[look] ?? { calm: () => ({ calm: true }), names: () => [], state: () => STATE }[look]
        )?.(wanted),
    } as unknown as Door;
    const served = {
      begin: () => {},
      misses: () => ["s/Get none {}"],
      asked: () => ["00:01.000 POST s/Get: not answered"],
      cut: true,
      close: () => {},
    };
    const walk = new Walker({
      hand,
      eyes,
      served,
      language: "en",
      out: folder,
      phone: true,
      slow: 1,
    });
    return { walk, taps, shots, served };
  }

  it("presses again what an overloaded machine has lost", async () => {
    vi.useFakeTimers();
    const { walk, taps } = walker({ find: () => FOUND });
    const pressed = walk.press({ name: "OK" }, async () => taps.length > 1);
    await vi.advanceTimersByTimeAsync(9_000);
    await pressed;
    expect(taps).toEqual([
      [10, 20],
      [10, 20],
    ]);
  });

  it("says what lies over a button it cannot press, with a picture of that", async () => {
    vi.useFakeTimers();
    const { walk, shots } = walker({ find: () => ({ ...FOUND, hit: false, over: "div.veil" }) });
    const told = walk.walk("task", () => walk.step("check", () => walk.press({ name: "OK" })));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await told).toMatchObject({
      leg: "task",
      steps: 1,
      failed: 'task-01-check: cannot press {"name":"OK"}: it is under div.veil',
    });
    expect(shots).toEqual(["en/task-01-check-FAILED"]);
  });

  it("goes on past what is to be looked at, and names the step it saw it at", async () => {
    vi.useFakeTimers();
    const { walk, served } = walker({
      state: () => ({ ...STATE, lang: "ru", errors: ["boom"], doubts: ["empty"] }),
    });
    const told = walk.walk("places", async () => {
      await walk.look("one");
      await walk.look("two");
    });
    await vi.advanceTimersByTimeAsync(5_000);
    const { failed, steps, doubts } = await told;
    expect([failed, steps]).toEqual([undefined, 2]);
    expect(doubts.slice(0, 3)).toEqual([
      "places-01-one: error: boom",
      "places-01-one: empty",
      "places-01-one: the page speaks ru",
    ]);
    // A leg begins with the network there.
    expect(served.cut).toBe(false);
    expect(JSON.parse(readFileSync(join(folder, "en/places-02-two.json"), "utf8")).text).toBe(
      "Home",
    );
  });

  it("tells of a request lost, with what was asked, but not of one lost with no service", async () => {
    vi.useFakeTimers();
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => void lines.push(line));
    const { walk, served } = walker({ state: () => ({ ...STATE, lost: ["s/Get: lost"] }) });
    const told = walk.walk("task", async () => {
      await walk.service(false);
      expect(served.cut).toBe(true);
      await walk.look("cut");
      await walk.service(true);
      await walk.look("whole");
      walk.doubt("Home had no answer");
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect((await told).doubts).toEqual([
      "task-02-whole: no answer: s/Get: lost",
      "task-02: Home had no answer",
    ]);
    expect(lines.filter((line) => line.includes("asked: "))).toHaveLength(1);
  });

  it("keeps a picture of a leg that fails between its steps", async () => {
    const { walk, shots } = walker({});
    const { failed } = await walk.walk("lesson", async () => {
      throw new Error("the lesson stood still");
    });
    expect(failed).toBe("the lesson stood still");
    expect(shots).toEqual(["en/lesson-00-FAILED"]);
  });
});

describe("ios/walk/cert.sh", () => {
  it("makes a certificate of localhost by a root of its own, and keeps no key of the root", () => {
    execFileSync("ios/walk/cert.sh", [folder], { stdio: "pipe" });
    const [root, leaf] = ["root.crt", "leaf.crt"].map(
      (name) => new X509Certificate(readFileSync(join(folder, name))),
    ) as [X509Certificate, X509Certificate];
    expect(root.ca).toBe(true);
    expect(leaf.ca).toBe(false);
    expect(leaf.checkIssued(root)).toBe(true);
    expect(leaf.verify(root.publicKey)).toBe(true);
    expect(leaf.checkHost("localhost")).toBe("localhost");
    expect(existsSync(join(folder, "root.key"))).toBe(false);
  });
});

describe("the workflow's pass of the walk", () => {
  it("has the Node.js of the devcontainer", () => {
    const [workflow, dockerfile] = [".github/workflows/ios.yml", ".devcontainer/Dockerfile"].map(
      (file) => readFileSync(file, "utf8"),
    ) as [string, string];
    const version = /^ARG NODE_VERSION=(\S+)$/m.exec(dockerfile)?.[1];
    expect(version).toBeDefined();
    expect(/^ +node-version: (\S+)$/m.exec(workflow)?.[1]).toBe(version);
  });
});
