// The walk of the app for iOS, ios/walk/, where neither a browser nor a simulator runs: what it takes
// a request for, what its mind does when a question or a press is lost, and that what it was recorded
// from left nothing of an account in the repository.
import { execFileSync, spawn } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fromJson, type JsonValue } from "@bufbuild/protobuf";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { machineHand } from "../ios/walk/hand.ts";
import { LEGS } from "../ios/walk/legs.ts";
import { type Leg, walkRound } from "../ios/walk/round.ts";
import {
  API_PORT,
  kept,
  METHODS,
  Replay,
  readRecording,
  type Taken,
  writeRecording,
} from "../ios/walk/server.ts";
import { warmUp } from "../ios/walk/voice.ts";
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

  it("takes what the page tells of itself once, though it is told again", async () => {
    const door = new Door("the page");
    const notes = [{ what: "the page stood still", at: 1, ms: 3000 }];
    void door.come({ page: "a", notes, own: 7 });
    void door.come({ page: "a", notes });
    expect(door.notes).toEqual(notes);
    expect([door.page, door.own]).toEqual(["a", 0]);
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
    const hand = machineHand({ ask } as unknown as Door, undefined, () => clock);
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

describe("the door of a page", () => {
  it("tells once another page than the last comes, and asks with no limit where there is none", async () => {
    vi.useFakeTimers();
    const door = new Door("the page");
    void door.come({ page: "a" });
    const came = vi.fn();
    void door.another().then(came);
    const asked = door.ask("launch", {}, Number.POSITIVE_INFINITY);
    void door.come({ page: "a" });
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(came).not.toHaveBeenCalled();
    void door.come({ page: "b", id: 1, seen: "opened" });
    expect(await asked).toBe("opened");
    expect(came).toHaveBeenCalledTimes(1);
  });
});

describe("a press that takes long", () => {
  it("is told of while it is still waited for, and a quick one is not", async () => {
    vi.useFakeTimers();
    const held = vi.fn();
    const door = new Door("the hand");
    const hand = machineHand(door, held);
    void door.come({});
    const quick = hand.tap([1, 1]);
    await vi.advanceTimersByTimeAsync(5_000);
    void door.come({ id: 1, seen: {} });
    await quick;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(held).not.toHaveBeenCalled();
    const long = hand.turn("up");
    await vi.advanceTimersByTimeAsync(21_000);
    expect(held.mock.calls).toEqual([["turn"]]);
    void door.come({});
    await vi.advanceTimersByTimeAsync(0);
    void door.come({ id: 2, seen: {} });
    await long;
  });
});

describe("the voice before the walk", () => {
  const tried = async (ask: () => Promise<unknown>) => {
    const lines: string[] = [];
    const asked = vi.fn(ask);
    await warmUp({ ask: asked } as unknown as Door, ["en", "ru"], (line) => lines.push(line));
    return { lines, asked };
  };

  it("says a word in each language, and how long each part of it took", async () => {
    const said = { voices: 21, listed: 3200, returned: 3300, began: 90_000, ended: 94_000 };
    const { lines, asked } = await tried(async () => said);
    expect(asked.mock.calls).toEqual([
      ["speak", { language: "en", seconds: 300 }, 360_000],
      ["speak", { language: "ru", seconds: 300 }, 360_000],
    ]);
    expect(lines[0]).toBe(
      "the voice before the walk, en: 21 voices after 3.2 s, speak() back after 3.3 s, the word began after 90.0 s, ended after 94.0 s",
    );
  });

  it("leaves a word that never ends, or a hand that never answers, to be looked at", async () => {
    vi.useFakeTimers();
    const never = await tried(async () => {
      vi.setSystemTime(Date.now() + 300_000);
      return { voices: 0, listed: 10, returned: 20 };
    });
    expect(never.asked).toHaveBeenCalledTimes(1);
    expect(never.lines).toEqual([
      "  ? the voice before the walk, en: 0 voices after 0.0 s, speak() back after 0.0 s, the word began after never, ended after never",
      "  ? the voice before the walk, ru: no time was left to try it",
    ]);
    const gone = await tried(async () => {
      throw new Error("the hand never answered");
    });
    expect(gone.lines[0]).toContain("  ? the voice before the walk, en: Error: the hand never");
  });
});

describe("the eyes of the walk", () => {
  /** page.js in a page of nothing but what it takes at its start, by the clock of the test. */
  function opened() {
    const told: { notes: { what: string; ms: number }[] }[] = [];
    const frames: (() => void)[] = [];
    const on: Record<string, () => void> = {};
    const page = { visibilityState: "visible", readyState: "complete" };
    const synth = {
      speaking: false,
      pending: false,
      speak: () => {},
      cancel: () => void vi.setSystemTime(Date.now() + 300),
      getVoices: () => [],
    };
    const window = {
      fetch: async (_: string, { body }: { body: string }) => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        told.push(JSON.parse(body));
        return { status: 204 };
      },
      speechSynthesis: Object.create(synth) as typeof synth,
      MessageChannel,
    };
    const document = {
      ...page,
      addEventListener: (type: string, listener: () => void) => {
        on[type] = listener;
      },
    };
    class Document {
      createElement() {}
    }
    const names = "window,document,Document,addEventListener,requestAnimationFrame";
    new Function(...names.split(","), readFileSync("ios/walk/page.js", "utf8"))(
      window,
      document,
      Document,
      () => {},
      (draw: () => void) => void frames.push(draw),
    );
    return {
      document,
      on,
      synth: window.speechSynthesis,
      draw: () => {
        for (const one of frames.splice(0)) one();
      },
      /** What was late since the last look. */
      async late() {
        await vi.advanceTimersByTimeAsync(300);
        return told.splice(0).flatMap(({ notes }) => notes.map(({ what, ms }) => [what, ms]));
      },
    };
  }

  it("tell of a page that stood still and of a screen not drawn, but not of one out of sight", async () => {
    vi.useFakeTimers();
    const { document, on, draw, late } = opened();
    await vi.advanceTimersByTimeAsync(1_000);
    draw();
    expect(await late()).toEqual([]);
    vi.setSystemTime(Date.now() + 60_000);
    await vi.advanceTimersByTimeAsync(500);
    const [stood] = await late();
    expect(stood?.[0]).toBe("the page stood still");
    expect(stood?.[1]).toBeGreaterThan(60_000);
    draw();
    await vi.advanceTimersByTimeAsync(5_000);
    draw();
    expect((await late()).map(([what]) => what)).toEqual(["nothing was drawn"]);
    document.visibilityState = "hidden";
    on.visibilitychange?.();
    vi.setSystemTime(Date.now() + 20_000);
    await vi.advanceTimersByTimeAsync(500);
    document.visibilityState = "visible";
    on.visibilitychange?.();
    draw();
    await vi.advanceTimersByTimeAsync(500);
    expect(await late()).toEqual([]);
  });

  it("tell of a slow call of speech, and of a word whose first news is late", async () => {
    vi.useFakeTimers();
    const { synth, late } = opened();
    const word = new EventTarget();
    synth.getVoices();
    synth.cancel();
    (synth.speak as (word: EventTarget) => void)(word);
    vi.setSystemTime(Date.now() + 700);
    word.dispatchEvent(new Event("start"));
    word.dispatchEvent(new Event("end"));
    expect(await late()).toEqual([
      ["speech.cancel() to its return", 300],
      ['speech.speak() to its "start"', 700],
    ]);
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
  function walker(
    page: Record<string, (wanted: object) => unknown>,
    {
      launch = async () => {},
      another = async () => {},
      until = undefined as number | undefined,
    } = {},
  ) {
    const taps: (readonly number[])[] = [];
    const shots: string[] = [];
    const hand = {
      launch,
      turn: async () => {},
      tap: async (at: readonly number[]) => void taps.push(at),
      shot: async (name: string) => void shots.push(name),
    } as unknown as Hand;
    const eyes = {
      own: 0,
      page: undefined as unknown,
      notes: [],
      another,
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
      ...(until === undefined ? {} : { until }),
    });
    return { walk, taps, shots, served, eyes };
  }

  it("waits for the app and its page for as long as they take, but not over the walk's end, and tells of a long wait", async () => {
    vi.useFakeTimers();
    const taking = (ms: number) => () => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const work = vi.fn(async () => {});
    const slow = walker({}, { launch: taking(300_000), another: taking(600_000) });
    const opened = slow.walk.walk("first", work);
    await vi.advanceTimersByTimeAsync(599_000);
    expect(work).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    const { failed, doubts } = await opened;
    expect(failed).toBeUndefined();
    expect(work).toHaveBeenCalledTimes(1);
    expect(doubts.join()).toContain("the app was opening: 600.0 s");

    const never = walker({}, { another: () => new Promise(() => {}), until: Date.now() + 900_000 });
    const over = never.walk.walk("first", work);
    await vi.advanceTimersByTimeAsync(960_000);
    expect((await over).failed).toBe("the app had not opened by the end of the walk");
    const broken = walker({}, { launch: () => Promise.reject(new Error("the app closed")) });
    expect((await broken.walk.walk("first", work)).failed).toBe("the app closed");
    expect(work).toHaveBeenCalledTimes(1);
  });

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

  it("asks once more for what had no answer, by the app's own button, and lists that", async () => {
    vi.useFakeTimers();
    const [tasks, retry] = [{ name: "Tasks" }, { name: "Again" }];
    /** What the app shows: the button that asks again, and after so many presses the tasks. */
    const asked = async (needed: number) => {
      const seen = walker({
        find: (thing) => {
          const there =
            ((thing as { name: string }).name === "Tasks") === seen.taps.length >= needed;
          return { ...FOUND, count: there ? 1 : 0 };
        },
      });
      const walked = seen.walk.walk("paper", () =>
        seen.walk.answered(tasks, retry, "the tasks", 5),
      );
      await vi.advanceTimersByTimeAsync(120_000);
      return { ...(await walked), taps: seen.taps.length };
    };
    expect(await asked(0)).toMatchObject({ doubts: [], taps: 0 });
    const once = await asked(1);
    expect(once).toMatchObject({ taps: 1 });
    expect(once.failed).toBeUndefined();
    expect(once.doubts).toEqual(["paper-00: the tasks: no answer, and asked for once more"]);
    expect((await asked(9)).failed).toContain("what it brings never came");
  });

  it("says what never came where the app does not offer to ask again", async () => {
    vi.useFakeTimers();
    const { walk } = walker({ find: () => ({ ...FOUND, count: 0 }) });
    const walked = walk.walk("paper", () =>
      walk.answered({ name: "A" }, { name: "B" }, "the tasks", 5),
    );
    await vi.advanceTimersByTimeAsync(20_000);
    expect((await walked).failed).toBe("never came: the tasks");
  });

  it("counts no stop of the page in a wait, up to a limit, and lists each long one", async () => {
    vi.useFakeTimers();
    let slow = 30_000;
    const slowly = async () => {
      await new Promise((resolve) => setTimeout(resolve, slow));
      slow = 0;
      return { ...FOUND, count: 0 };
    };
    const { walk, eyes } = walker({ find: slowly });
    const began = Date.now();
    const told = walk.walk("task", async () => {
      expect(await walk.until({ name: "OK" }, 20)).toBe(false);
      // The page's 30 s and the wait's own 20.
      expect(Date.now() - began).toBeGreaterThan(50_000);
      // An answer the page itself was long about is no stop.
      slow = 15_000;
      eyes.own = 14_500;
      await walk.has({ name: "OK" });
      eyes.own = 0;
      eyes.notes.push(
        { what: "the page stood still", at: 0, ms: 12_000 },
        { what: "nothing was drawn", at: 0, ms: 3_000 },
      );
      await walk.has({ name: "OK" });
      slow = 1_000_000;
      const again = Date.now();
      expect(await walk.until({ name: "OK" }, 20)).toBe(false);
      expect(Date.now() - again).toBeLessThan(1_001_000);
    });
    await vi.advanceTimersByTimeAsync(1_200_000);
    expect(await told).toMatchObject({
      doubts: [
        expect.stringMatching(/^task-00: stopped: the page's answer to "find": 30.0 s from /),
        "task-00: stopped: the page stood still: 12.0 s from 00:00:00",
        expect.stringMatching(/"find": 1000.0 s from /),
      ],
    });
    // What was left is spent: the next leg waits as long as it says.
    slow = 40_000;
    const next = walk.walk("lesson", async () => {
      eyes.page = "old";
      const again = Date.now();
      setTimeout(() => {
        eyes.page = "new";
      }, 1_000);
      expect(await walk.until({ name: "OK" }, 20)).toBe(false);
      expect(Date.now() - again).toBeLessThan(41_000);
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await next).toMatchObject({
      doubts: [expect.stringMatching(/^lesson-00: stopped: the page opened anew: 40.0 s from /)],
    });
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

describe("ios/walk/machine.ts", () => {
  it("says in its list that the hand is gone, and ends", { timeout: 60_000 }, async () => {
    execFileSync("ios/walk/cert.sh", [folder], { stdio: "pipe" });
    const walk = spawn(process.execPath, ["ios/walk/machine.ts", folder, folder, "en", "1"], {
      stdio: "ignore",
    });
    try {
      const over = once(walk, "exit");
      const open = () =>
        new Promise<boolean>((resolve) => {
          const socket = connect(API_PORT, "127.0.0.1", () => resolve(true));
          socket.once("error", () => resolve(false)).unref();
          socket.once("connect", () => socket.destroy());
        });
      await vi.waitFor(async () => expect(await open()).toBe(true), 40_000);
      walk.kill("SIGTERM");
      expect(await over).toEqual([1, null]);
      expect(readFileSync(join(folder, "walk.txt"), "utf8")).toContain("the hand is gone");
    } finally {
      walk.kill("SIGKILL");
    }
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
