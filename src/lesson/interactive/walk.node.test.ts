// The way through the lesson on signs: its stops and stages, a state and a fork judged by the
// lesson's data, the segment the widget takes, and the seed the host draws.
import {
  LessonState,
  ModuleLessonSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { SIGNS } from "../../test/lesson.ts";
import {
  boxOf,
  chosenOf,
  forkPick,
  guesses,
  guessOf,
  judgedAtMove,
  lessonSeed,
  marksOnWords,
  offersUnsure,
  openingStop,
  optionInHalf,
  optionsInRow,
  pairsOf,
  pastStopped,
  picksAtTap,
  pickWords,
  resumeOf,
  sameJson,
  seedOf,
  seenAfter,
  segmentOf,
  shownStep,
  stageAt,
  stagesOf,
  statementOf,
  stateVerdict,
  stepOf,
  stopsOf,
  UNSURE,
  walks,
  widgetWaits,
  wordStep,
  wordsGiveWay,
  wordsKept,
  workLaid,
} from "./walk.ts";

const interactive = (at: number) => {
  const segment = SIGNS.segments[at]?.interactive;
  if (segment === undefined) throw new Error(`no interactive segment at ${at}`);
  return segment;
};

describe("the way through a lesson", () => {
  it("walks a lesson of interactive and task segments, and no other", () => {
    expect(walks(SIGNS)).toBe(true);
    const tasks = SIGNS.segments.filter((segment) => segment.task !== undefined);
    expect(walks({ ...SIGNS, segments: tasks })).toBe(false);
    expect(
      walks({ ...SIGNS, segments: [...SIGNS.segments, { explanation: [{ text: "x" }] }] }),
    ).toBe(false);
  });

  it("stops at each step and each task, and holds six stages in their order", () => {
    const stops = stopsOf(SIGNS);
    expect(stops.map((stop) => stop.stage)).toEqual([
      "riddle",
      "key",
      "key",
      "key",
      "key",
      "fork",
      "practice",
      "practice",
      "practice",
      "practice",
      "recognize",
      "box",
      "box",
    ]);
    expect(stops[7]).toEqual({ kind: "task", segment: 3, stage: "practice", index: 2, count: 4 });
    expect(stops[11]).toEqual({ kind: "step", segment: 6, step: 1, stage: "box" });
    const stages = stagesOf(stops);
    expect(stages.map((stage) => [stage.key, stage.first, stage.last])).toEqual([
      ["riddle", 0, 0],
      ["key", 1, 4],
      ["fork", 5, 5],
      ["practice", 6, 9],
      ["recognize", 10, 10],
      ["box", 11, 12],
    ]);
    expect(stageAt(stages, 3)).toBe(1);
    expect(stageAt(stages, 12)).toBe(5);
    expect(stageAt(stages, 99)).toBe(0);
    expect(stepOf(SIGNS, stops[1])?.role).toBe("notice");
    expect(stepOf(SIGNS, stops[6])).toBeUndefined();
    expect(stepOf(SIGNS, undefined)).toBeUndefined();
  });
});

describe("a step judged on the device", () => {
  it("compares JSON with its members in any order", () => {
    expect(sameJson({ a: [1, { b: 2, c: 3 }] }, { a: [1, { c: 3, b: 2 }] })).toBe(true);
    expect(sameJson({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameJson({ a: 1, c: 2 }, { a: 1, b: 2 })).toBe(false);
    expect(sameJson([1, 2], [2, 1])).toBe(false);
    expect(sameJson([1], { 0: 1 })).toBe(false);
    expect(sameJson(null, {})).toBe(false);
    expect(sameJson("x", "x")).toBe(true);
  });

  it("judges a state: the step's is right, a wrong one has its words, any other `otherwise`", () => {
    const check = interactive(5).walkthrough.steps[0]?.state as open.ExpectedState;
    const moved = (now: unknown) => ({ now, opened: { state: { chosen: [] } }, net: 1 });
    expect(stateVerdict(check, moved({ chosen: ["th1"] }))).toEqual({ verdict: "right" });
    expect(stateVerdict(check, moved({ chosen: ["th0"] }))).toEqual({
      verdict: "not_yet",
      text: "That one counts one kind of thing — it is Counting in a picture.",
      trap: false,
    });
    expect(stateVerdict(check, moved({ chosen: ["th2", "th0"] }))).toEqual({
      verdict: "not_yet",
      text: "Look again: which one names several signs?",
      trap: false,
    });
  });

  it("says a wrong state is the step's trap at not yet, and never while the sheet is empty", () => {
    const check: open.ExpectedState = {
      state: { chosen: ["B"] },
      wrong: [
        { state: { chosen: ["A"] }, text: "A has a hat.", trap: true },
        { state: { chosen: ["C"] }, text: "C has no horns." },
      ],
      otherwise: "Look again.",
    };
    const moved = (now: unknown) => ({ now, opened: { state: { chosen: [] } }, net: 1 });
    expect(stateVerdict(check, moved({ chosen: ["A"] }))).toEqual({
      verdict: "not_yet",
      text: "A has a hat.",
      trap: true,
    });
    expect(stateVerdict(check, moved({ chosen: ["C"] }))).toMatchObject({ trap: false });
    expect(stateVerdict(check, moved({ chosen: ["D"] }))).toMatchObject({ trap: false });
    // The trap's state laid by the step's view counts no mistake: its words, and no trap.
    const laid = { state: { chosen: ["A"] } };
    expect(stateVerdict(check, { opened: laid, net: 0 })).toEqual({
      verdict: "empty",
      text: "A has a hat.",
    });
    expect(stateVerdict(check, { now: laid.state, opened: laid, net: 2 })).toEqual({
      verdict: "empty",
      text: "A has a hat.",
    });
  });

  it("takes each state the step has as right, and judges any other as before", () => {
    const one: open.ExpectedState = {
      state: { pans: { left: ["1"], right: ["2"] }, settled: true },
      wrong: [{ state: { pans: { left: ["1", "2"], right: ["3"] } }, text: "Three rings left?" }],
      otherwise: "Put one ring on each pan.",
    };
    const several: open.ExpectedState = {
      ...one,
      also_right: [
        { pans: { left: ["2"], right: ["1"] }, settled: true },
        { pans: { left: ["1"], right: ["3"] }, settled: true },
      ],
    };
    const opened = { state: { pans: { left: [], right: [] } } };
    const verdict = (check: open.ExpectedState, left: string[], right: string[]) =>
      stateVerdict(check, { now: { settled: true, pans: { right, left } }, opened, net: 1 });
    expect(verdict(several, ["1"], ["2"])).toEqual({ verdict: "right" });
    expect(verdict(several, ["2"], ["1"])).toEqual({ verdict: "right" });
    expect(verdict(several, ["1"], ["3"])).toEqual({ verdict: "right" });
    const otherwise = { verdict: "not_yet", text: "Put one ring on each pan.", trap: false };
    expect(verdict(several, ["3"], ["1"])).toEqual(otherwise);
    // A step of one state takes that one alone.
    expect(verdict(one, ["1"], ["2"])).toEqual({ verdict: "right" });
    expect(verdict(one, ["2"], ["1"])).toEqual(otherwise);
    // Nothing of the learner's yet, whatever the step takes as right.
    expect(stateVerdict(several, { opened, net: 0 })).toEqual({ verdict: "empty" });
    expect(stateVerdict(several, { now: opened.state, opened, net: 2 })).toEqual({
      verdict: "empty",
    });
  });

  it("finds the sheet empty while the state is the one the step's view laid", () => {
    const check = interactive(5).walkthrough.steps[0]?.state as open.ExpectedState;
    const opened = { state: { chosen: [] } };
    // Nothing reported, no move yet, or each taken back: nothing of the learner's, in the app's words.
    expect(stateVerdict(check, { net: 0 })).toEqual({ verdict: "empty" });
    expect(stateVerdict(check, { opened, net: 0 })).toEqual({ verdict: "empty" });
    expect(stateVerdict(check, { now: { chosen: [] }, opened, net: 2 })).toEqual({
      verdict: "empty",
    });
    // The view's state unknown: empty while no move stands that no undo took back.
    expect(stateVerdict(check, { now: { chosen: ["th2", "th0"] }, net: 0 })).toEqual({
      verdict: "empty",
    });
    expect(stateVerdict(check, { now: { chosen: [] }, net: 1 })).toMatchObject({
      verdict: "not_yet",
    });
    // A wrong state equal to the view's gives its words, as a way not yet started says where to begin.
    const started = { state: { chosen: ["th0"] } };
    const words = "That one counts one kind of thing — it is Counting in a picture.";
    expect(stateVerdict(check, { opened: started, net: 0 })).toEqual({
      verdict: "empty",
      text: words,
    });
    expect(stateVerdict(check, { now: started.state, opened: started, net: 1 })).toEqual({
      verdict: "empty",
      text: words,
    });
    // The state the step expects is right, even where its view laid it.
    expect(
      stateVerdict(check, {
        now: { chosen: ["th1"] },
        opened: { state: { chosen: ["th1"] } },
        net: 0,
      }),
    ).toEqual({ verdict: "right" });
  });

  it("follows the widget's state through a step: views, moves, undos and resets", () => {
    const view = { by: "walkthrough", step: 1 };
    const move = { by: "learner", move: { choose: "A" } };
    const undo = { by: "learner", rewind: "undo" };
    const reset = { by: "tutor", rewind: "reset" };
    // A view laid is the step's start.
    expect(seenAfter(undefined, view, "v")).toEqual({ now: "v", opened: { state: "v" }, net: 0 });
    // A first change on a state told before: the step began on it.
    expect(seenAfter(undefined, move, "a", { state: "v" })).toEqual({
      now: "a",
      opened: { state: "v" },
      net: 1,
    });
    // The view's state unknown, as at the widget's first change, until an undo takes the last move back.
    const one = seenAfter(undefined, move, "a");
    expect(one).toEqual({ now: "a", net: 1 });
    const two = seenAfter(one, move, "b");
    expect(two).toEqual({ now: "b", net: 2 });
    expect(seenAfter(two, undo, "a")).toEqual({ now: "a", net: 1 });
    expect(seenAfter(seenAfter(two, undo, "a"), undo, "v")).toEqual({
      now: "v",
      opened: { state: "v" },
      net: 0,
    });
    // A reset lays the step's view again, whoever asks.
    expect(seenAfter(two, reset, "v")).toEqual({ now: "v", opened: { state: "v" }, net: 0 });
    // What a step come to again goes on from: the learner's moves, and none where the view stands.
    const at = { step: 1 };
    expect(resumeOf(two, 7, at)).toEqual({ state: "b", version: 7, view: at });
    expect(resumeOf(seenAfter(two, reset, "v"), 8, at)).toBeUndefined();
    expect(resumeOf(seenAfter(undefined, view, "v"), 1, at)).toBeUndefined();
  });

  it("judges Recognize's state at the tap, and any other state at Check", () => {
    const step = interactive(5).walkthrough.steps[0];
    expect(judgedAtMove(step, "recognize")).toBe(true);
    expect(judgedAtMove(step, "key")).toBe(false);
    expect(judgedAtMove(stepOf(SIGNS, stopsOf(SIGNS)[1]), "recognize")).toBe(false);
    expect(judgedAtMove(undefined, "recognize")).toBe(false);
  });

  it("lets the tutor's answer take the place of a step's words, but where they would be missed", () => {
    const say = { question: false, answered: true, right: false };
    const [marks, state] = [1, 2].map((i) => stepOf(SIGNS, stopsOf(SIGNS)[i]));
    const told = {
      ...interactive(5).walkthrough.steps[0],
      instruction: "Tap the task.",
    } as open.WalkthroughStep;
    const { instruction: _, ...bare } = told;
    expect(marks?.instruction).toBeDefined();
    expect(state?.state).toBeUndefined();
    expect(wordsGiveWay(marks, "key", say)).toBe(true);
    expect(wordsGiveWay(marks, "key", { ...say, answered: false })).toBe(false);
    expect(wordsGiveWay(told, "recognize", say)).toBe(true);
    // A move takes this verdict off, and the words would come back under the finger.
    expect(wordsGiveWay(told, "key", say)).toBe(false);
    expect(wordsGiveWay(told, "key", { ...say, question: true })).toBe(true);
    expect(wordsGiveWay(told, "key", { ...say, right: true })).toBe(true);
    // Nothing else says what to do, till it is done and the tutor has said so.
    expect(wordsGiveWay(bare, "box", { ...say, question: true })).toBe(false);
    expect(wordsGiveWay(bare, "box", { ...say, right: true })).toBe(true);
    expect(wordsGiveWay(bare, "box", { question: false, answered: false, right: true })).toBe(
      false,
    );
  });

  it("takes a fork's pick: one right option ends it, a wrong one leaves it open", () => {
    const fork = interactive(5).walkthrough.steps[2]?.fork as open.Fork;
    expect(forkPick(fork, [], 0)).toEqual({ right: false, done: false, picked: [0] });
    expect(forkPick(fork, [0], 1)).toEqual({ right: true, done: true, picked: [0, 1] });
    expect(forkPick(fork, [1], 1).picked).toEqual([1]);
  });

  it("ends a fork that picks all once every right option is picked", () => {
    const fork: open.Fork = {
      pick: "all",
      options: [{ text: "a", right: true }, { text: "b" }, { text: "c", right: true }],
    };
    expect(forkPick(fork, [], 0)).toEqual({ right: true, done: false, picked: [0] });
    expect(forkPick(fork, [0], 2)).toEqual({ right: true, done: true, picked: [0, 2] });
  });

  it("lays a fork's options in a row only while every one is short", () => {
    const short = (...texts: string[]): open.Fork => ({ options: texts.map((text) => ({ text })) });
    expect(optionsInRow(short("4", "5", "6"))).toBe(true);
    expect(optionsInRow(short("Ema first", "Jon first", "Kai first"))).toBe(true);
    // Twelve characters still stand in the row, thirteen do not.
    expect(optionsInRow(short("Zoe is first", "Jon first"))).toBe(true);
    expect(optionsInRow(short("Zoe is first!", "Jon first"))).toBe(false);
    expect(optionsInRow(short("Ema first", "the helicopter"))).toBe(false);
    expect(optionsInRow(interactive(5).walkthrough.steps[2]?.fork as open.Fork)).toBe(false);
  });

  it("lets an option share its line while it is no longer than half a phone's", () => {
    expect(optionInHalf({ text: "by 60 km more" })).toBe(true);
    // Twenty characters, by what is read and not by code units, and one more.
    expect(optionInHalf({ text: "🙂".repeat(20) })).toBe(true);
    expect(optionInHalf({ text: "x".repeat(21) })).toBe(false);
  });

  it("takes a fork's options two by two, in their order", () => {
    const fork = (...texts: string[]): open.Fork => ({ options: texts.map((text) => ({ text })) });
    const told = (each: open.Fork) => pairsOf(each).map((pair) => pair.map(({ text }) => text));
    expect(told(fork("4", "5"))).toEqual([["4", "5"]]);
    expect(told(fork("4", "5", "6", "7", "8"))).toEqual([["4", "5"], ["6", "7"], ["8"]]);
  });

  it("reads what the widget's state says is chosen", () => {
    expect(chosenOf({ chosen: ["C", 3] })).toEqual(["C"]);
    expect(chosenOf({ posts: [], chosen: "yellow" })).toEqual(["yellow"]);
    expect(chosenOf({ posts: [], chosen: null })).toEqual([]);
    // A number card of the row of options, as expr, sums and balance report it, by its digits.
    expect(chosenOf({ filled: {}, chosen: 7 })).toEqual(["7"]);
    expect(chosenOf({ filled: {}, chosen: 0 })).toEqual(["0"]);
    expect(chosenOf({ filled: {}, chosen: "-3" })).toEqual(["-3"]);
    expect(chosenOf({ chosen: Number.NaN, option: "b" })).toEqual(["b"]);
    expect(chosenOf({ chosen: true })).toEqual([]);
    expect(chosenOf(null)).toEqual([]);
    // The option a flat panel of cells reports tapped, none when it is let go; chosen goes first,
    // and the option counts where chosen names none.
    expect(chosenOf({ marks: {}, option: "b" })).toEqual(["b"]);
    expect(chosenOf({ marks: {}, option: null })).toEqual([]);
    expect(chosenOf({ option: 2 })).toEqual([]);
    expect(chosenOf({ chosen: [], option: "b" })).toEqual(["b"]);
    expect(chosenOf({ chosen: null, option: "b" })).toEqual(["b"]);
    expect(chosenOf({ chosen: ["A1"], option: "b" })).toEqual(["A1"]);
  });

  it("keeps a riddle's guess from a card chosen or a number written into the thing asked", () => {
    // The riddle of shape sums: two stars make 12, a star and a heart 10; which number is the heart?
    const riddle = {
      things: {},
      balances: [],
      box: [2, 4, 6],
      goal: { weight: [{ thing: "heart" }] },
    };
    const state = (chosen: number | null, values: Record<string, number>) => ({
      chosen,
      values,
      taken: {},
    });
    // A card of the row of options chosen, as before.
    expect(guessOf(state(6, {}), { choose: 6 }, riddle, undefined)).toBe("6");
    // A number written into the heart is a guess too.
    expect(
      guessOf(
        state(null, { heart: 4 }),
        { swap: { shape: "heart", number: 4 } },
        riddle,
        undefined,
      ),
    ).toBe("4");
    // With both, the last move counts, either way round.
    expect(
      guessOf(state(6, { heart: 4 }), { swap: { shape: "heart", number: 4 } }, riddle, "6"),
    ).toBe("4");
    expect(guessOf(state(2, { heart: 4 }), { choose: 2 }, riddle, "4")).toBe("2");
    // A number written into the star is no guess: the one before stays while the state holds it.
    expect(
      guessOf(
        state(null, { heart: 4, star: 6 }),
        { swap: { shape: "star", number: 6 } },
        riddle,
        "4",
      ),
    ).toBe("4");
    expect(
      guessOf(state(null, { star: 6 }), { swap: { shape: "star", number: 6 } }, riddle, undefined),
    ).toBeUndefined();
    // The heart's number taken back, or the card let go, leaves the other guess, else none.
    expect(guessOf(state(6, {}), { swap: { shape: "heart", number: 4 } }, riddle, "4")).toBe("6");
    expect(guessOf(state(null, { heart: 4 }), { choose: 6 }, riddle, "6")).toBe("4");
    expect(guessOf(state(null, {}), { choose: 6 }, riddle, "6")).toBeUndefined();
    // A move that is no guess, an undo among them, keeps one the state still holds, else reads it again.
    expect(guessOf(state(6, { heart: 4 }), undefined, riddle, "4")).toBe("4");
    expect(guessOf(state(6, {}), undefined, riddle, "4")).toBe("6");
    // Two of a thing asked: a number written into it is no answer.
    const two = { goal: { weight: [{ thing: "heart", count: 2 }] } };
    expect(
      guessOf(state(null, { heart: 4 }), { swap: { shape: "heart", number: 4 } }, two, undefined),
    ).toBeUndefined();
    // Any other kind or goal reads the card chosen alone, as before.
    expect(
      guessOf({ chosen: "5", painted: {} }, { choose: "5" }, { goal: { count: true } }, undefined),
    ).toBe("5");
    expect(
      guessOf(
        { chosen: null, values: { heart: 4 } },
        { swap: { shape: "heart", number: 4 } },
        { goal: { values: [{ thing: "heart" }] } },
        undefined,
      ),
    ).toBeUndefined();
    expect(guessOf({ chosen: ["C"] }, { choose: "C" }, undefined, undefined)).toBe("C");
  });

  it("keeps a riddle's guess of gears from the way marked on the gear its goal asks", () => {
    // The riddle of alternation: seven gears, gear 1 clockwise; which way does gear 7 turn?
    const riddle = {
      line: { places: 7, gears: { driver: 1, way: "clockwise" } },
      goal: { gears: { way: 7 } },
    };
    const turns = (marked: Record<string, string>) => ({ posts: [], turns: marked });
    const turn = (at: number, way: string) => ({ turn: { at, way } });
    // A way marked on gear 7 is the guess, named as the panel names the way's part.
    expect(guessOf(turns({ "7": "clockwise" }), turn(7, "clockwise"), riddle, undefined)).toBe(
      "way-clockwise",
    );
    // Marked again, the new way.
    expect(guessOf(turns({ "7": "still" }), turn(7, "still"), riddle, "way-clockwise")).toBe(
      "way-still",
    );
    // A way marked on another gear is no guess: the one on gear 7 stays, else there is none.
    expect(
      guessOf(
        turns({ "3": "clockwise", "7": "anticlockwise" }),
        turn(3, "clockwise"),
        riddle,
        "way-anticlockwise",
      ),
    ).toBe("way-anticlockwise");
    expect(
      guessOf(turns({ "3": "clockwise" }), turn(3, "clockwise"), riddle, undefined),
    ).toBeUndefined();
    // Every way taken back, as the widget starts again: no guess.
    expect(guessOf(turns({}), undefined, riddle, "way-clockwise")).toBeUndefined();
    // "Not sure yet" holds through a mark on another gear, and gives way to a mark on gear 7.
    expect(
      guessOf(
        turns({ "7": "clockwise", "2": "anticlockwise" }),
        turn(2, "anticlockwise"),
        riddle,
        UNSURE,
      ),
    ).toBe(UNSURE);
    expect(guessOf(turns({ "7": "anticlockwise" }), turn(7, "anticlockwise"), riddle, UNSURE)).toBe(
      "way-anticlockwise",
    );
    // A turn of gear 7 that leaves no way on it takes the guess back, but for "Not sure yet".
    expect(guessOf(turns({}), turn(7, "clockwise"), riddle, "way-clockwise")).toBeUndefined();
    expect(guessOf(turns({}), turn(7, "clockwise"), riddle, UNSURE)).toBe(UNSURE);
    // A goal that asks which gears turn like one is no riddle of a way: nothing is guessed from it.
    expect(
      guessOf(
        turns({ "3": "clockwise" }),
        turn(3, "clockwise"),
        { goal: { gears: { like: 1 } } },
        undefined,
      ),
    ).toBeUndefined();
  });

  it("keeps a riddle's guess of a square to fill from the thing on its question mark", () => {
    // The riddle of rows and columns: a star, a circle and a heart once in each row and column, the
    // "?" on B2.
    const riddle = {
      sheet: { rows: 3, cols: 3, holds: { A1: "star" }, asked: "B2" },
      view: "flat",
      operations: { fill: { box: ["star", "circle", "heart"] }, candidates: {} },
      goal: { latin: {} },
    };
    const filled = (fills: Record<string, string>) => ({
      marks: {},
      filled: fills,
      candidates_at: null,
    });
    const fill = (at: string, thing: string) => ({ fill: { at, thing } });
    // A thing on the "?" is the guess, by its ID.
    expect(guessOf(filled({ B2: "heart" }), fill("B2", "heart"), riddle, undefined)).toBe("heart");
    // Another thing on the "?" changes it.
    expect(guessOf(filled({ B2: "star" }), fill("B2", "star"), riddle, "heart")).toBe("star");
    // A fill of another cell is the child's own work: the guess stays, else there is none.
    expect(
      guessOf(filled({ B2: "star", A2: "circle" }), fill("A2", "circle"), riddle, "star"),
    ).toBe("star");
    expect(
      guessOf(filled({ A2: "circle" }), fill("A2", "circle"), riddle, undefined),
    ).toBeUndefined();
    // Candidates shown are no guess either.
    expect(guessOf(filled({ B2: "star" }), { candidates: { cell: "C3" } }, riddle, "star")).toBe(
      "star",
    );
    // "Not sure yet" holds through a fill of another cell, and gives way to a fill of the "?".
    expect(guessOf(filled({ A2: "circle" }), fill("A2", "circle"), riddle, UNSURE)).toBe(UNSURE);
    expect(guessOf(filled({ B2: "circle" }), fill("B2", "circle"), riddle, UNSURE)).toBe("circle");
    // A fill of the "?" that leaves it empty takes the guess back, but for "Not sure yet".
    expect(guessOf(filled({}), fill("B2", "heart"), riddle, "heart")).toBeUndefined();
    expect(guessOf(filled({}), fill("B2", "heart"), riddle, UNSURE)).toBe(UNSURE);
    // A sheet that asks a cell with no operation fill keeps the guess of what is chosen.
    const asked = { sheet: { rows: 1, cols: 2, asked: "A1" }, operations: { choose: {} } };
    expect(guessOf({ chosen: "A2" }, { choose: "A2" }, asked, undefined)).toBe("A2");
  });

  it("holds 'Not sure yet' of app's button until a move chooses or writes a guess", () => {
    const riddle = { goal: { weight: [{ thing: "heart" }] } };
    const state = (chosen: number | null, values: Record<string, number>) => ({ chosen, values });
    // The card chosen before it, still shown, or a move that is no guess, leaves it standing.
    expect(guessOf(state(6, {}), undefined, riddle, UNSURE)).toBe(UNSURE);
    expect(guessOf(state(6, {}), { swap: { shape: "star", number: 2 } }, riddle, UNSURE)).toBe(
      UNSURE,
    );
    // A card let go, or the heart's number taken back, chooses nothing.
    expect(guessOf(state(null, { heart: 4 }), { choose: 6 }, riddle, UNSURE)).toBe(UNSURE);
    expect(guessOf(state(6, {}), { swap: { shape: "heart", number: 4 } }, riddle, UNSURE)).toBe(
      UNSURE,
    );
    // A card chosen, or a number written into the thing asked, is the guess now.
    expect(guessOf(state(2, {}), { choose: 2 }, riddle, UNSURE)).toBe("2");
    expect(
      guessOf(state(6, { heart: 4 }), { swap: { shape: "heart", number: 4 } }, riddle, UNSURE),
    ).toBe("4");
    // Of cards chosen many at a time, the one the move chose, though the one before is still held.
    expect(guessOf({ chosen: ["C", "D"] }, { choose: "D" }, undefined, UNSURE)).toBe("D");
    expect(guessOf({ chosen: ["C"] }, { choose: "D" }, undefined, UNSURE)).toBe(UNSURE);
    expect(guessOf({ chosen: ["C"] }, { choose: "D" }, undefined, "D")).toBe("C");
    // A move that chooses no ID keeps the card the state holds.
    expect(guessOf({ chosen: ["C"] }, { choose: {} }, undefined, undefined)).toBe("C");
    // Where the scene offers it as an option, the state holds it as any other.
    const cards = { options: [{ id: "unsure", label: "Not sure yet" }] };
    expect(guessOf({ chosen: [] }, { choose: "unsure" }, cards, UNSURE)).toBeUndefined();
    expect(guessOf({ chosen: ["unsure"] }, { choose: "unsure" }, cards, undefined)).toBe(UNSURE);
  });

  it("tells a scene that offers 'Not sure yet' as an option of its own", () => {
    expect(offersUnsure(interactive(0).scenes.riddle?.scene)).toBe(false);
    expect(offersUnsure({ options: [{ id: "a" }, { id: "unsure", label: "?" }] })).toBe(true);
    // An option of balances is a thing's ID, never "Not sure yet".
    expect(offersUnsure({ options: ["same", "unsure"] })).toBe(false);
    expect(offersUnsure({ options: [{ id: "a" }, "untold"] })).toBe(false);
    expect(offersUnsure({ options: "unsure" })).toBe(false);
    expect(offersUnsure(interactive(0).scenes.key?.scene)).toBe(false);
    expect(offersUnsure(undefined)).toBe(false);
  });

  it("tells a step whose view begins with moves made, and a statement whatever its pieces", () => {
    const [first] = interactive(0).walkthrough.steps;
    if (first === undefined) throw new Error("no step");
    expect(workLaid(first)).toBe(false);
    expect(workLaid({ ...first, view: { ...first.view, moves: [{ pack: { count: 3 } }] } })).toBe(
      true,
    );
    const said = (statement: open.WalkthroughStep["statement"]) =>
      statementOf({ ...first, statement });
    expect(said([{ text: "Which has " }, { word: "horns", text: "horns" }, { text: "?" }])).toBe(
      said([{ text: "Which  has horns?" }]),
    );
    expect(said([])).toBe("");
    expect(statementOf(undefined)).toBe("");
  });

  it("says a guess in the words of its option, and never by an ID the child does not see", () => {
    const segment = interactive(0);
    const riddle = segment.walkthrough.steps[0] as open.WalkthroughStep;
    // A card, by its ID, the one name the scene gives it.
    expect(pickWords(segment, riddle, "C")).toBe("C");
    expect(pickWords(undefined, riddle, "C")).toBe("C");
    const laid = (scene: unknown): open.Interactive => ({
      ...segment,
      scenes: scene === undefined ? {} : { riddle: { scene } },
    });
    const options = (label: unknown) => laid({ options: [{ id: "x" }, { id: "a", label }] });
    expect(pickWords(options("Basket A"), riddle, "a")).toBe("Basket A");
    expect(pickWords(laid({ options: [{ id: UNSURE, label: "?" }] }), riddle, UNSURE)).toBe("?");
    expect(pickWords(options(3), riddle, "a")).toBe("a");
    expect(pickWords(options("Basket A"), riddle, "b")).toBe("b");
    // A scene with no options, as a line of beads, or none at all.
    expect(pickWords(laid({ line: {} }), riddle, "yellow")).toBeUndefined();
    // A number card of the row of options of a line, by its number; a bead has no name.
    const line = (things: unknown): open.Interactive => ({
      ...laid({ line: { things } }),
      kind: "line",
    });
    expect(pickWords(line({ n12: { card: 12 }, red: { bead: "red" } }), riddle, "n12")).toBe("12");
    expect(
      pickWords(line({ n12: { card: 12 }, red: { bead: "red" } }), riddle, "red"),
    ).toBeUndefined();
    expect(pickWords(line({ n12: { card: 12 } }), riddle, "toString")).toBeUndefined();
    expect(pickWords(line(null), riddle, "n12")).toBeUndefined();
    const named = line({
      untold: { words: "It cannot be told" },
      eva: { picture: "girl", name: "Eva" },
    });
    expect(pickWords(named, riddle, "untold")).toBe("It cannot be told");
    // A way of the panel under a line of gears, in the interface's words of the way, as the widget
    // labels it; on a line with no gears, or with no words to say it by, the ID.
    const gears: open.Interactive = {
      ...laid({ line: { places: 7, gears: { driver: 1, way: "clockwise" } } }),
      kind: "line",
    };
    const say = (word: string) => `<${word}>`;
    expect(pickWords(gears, riddle, "way-anticlockwise", say)).toBe("<anticlockwise>");
    expect(pickWords(gears, riddle, "way-still", say)).toBe("<still>");
    expect(pickWords(gears, riddle, "way-clockwise", say)).toBe("<clockwise>");
    expect(pickWords(gears, riddle, "way-back", say)).toBeUndefined();
    expect(pickWords(gears, riddle, "way-still")).toBeUndefined();
    expect(pickWords(line({}), riddle, "way-still", say)).toBeUndefined();
    // A word of the row of options of a code key, by its text, as the riddle of ciphers' SUN; a strip, by
    // the letter of its place, whatever its ID, as the panel writes none; a thing the box lacks has
    // no name.
    const cipher = (things: unknown): open.Interactive => ({
      ...laid({ key: [], note: [], box: things, goal: { decode: true } }),
      kind: "cipher",
    });
    const words = cipher([
      { id: "sun", text: "SUN" },
      { id: "nus", text: "NUS" },
      { id: "bun", text: "BUN" },
    ]);
    expect(pickWords(words, riddle, "sun")).toBe("SUN");
    expect(pickWords(words, riddle, "bun")).toBe("BUN");
    expect(pickWords(words, riddle, "pot")).toBeUndefined();
    expect(pickWords(words, riddle, "toString")).toBeUndefined();
    const strip = [["circle-red"], ["square-blue"]];
    const strips = (ids: readonly string[]) => cipher(ids.map((id) => ({ id, strip })));
    expect(pickWords(strips(["a", "b", "c"]), riddle, "b")).toBe("B");
    expect(pickWords(strips(["a", "dish", "c"]), riddle, "dish")).toBe("B");
    expect(pickWords(strips(["c", "a", "b"]), riddle, "c")).toBe("A");
    expect(pickWords(strips(["a", "b"]), riddle, "e")).toBe("e");
    expect(pickWords(cipher(null), riddle, "sun")).toBeUndefined();
    // A box of another kind is not read as a code key's.
    expect(pickWords({ ...words, kind: "cards" }, riddle, "sun")).toBeUndefined();
    expect(pickWords(named, riddle, "eva")).toBe("Eva");
    expect(pickWords(laid(undefined), riddle, "a")).toBe("a");
    // A cell of a sheet of cells, by the name of the thing it holds, if it has one; an empty
    // cell has none.
    const sheet = laid({
      sheet: {
        rows: 1,
        cols: 3,
        things: {
          "teddy-bear": { picture: "teddy-bear" },
          lena: { picture: "girl", name: "Lena" },
        },
        holds: { A1: "teddy-bear", A2: "lena" },
      },
      options: [{ id: "x" }],
    });
    expect(pickWords(sheet, riddle, "A1")).toBeUndefined();
    expect(pickWords(sheet, riddle, "A2")).toBe("Lena");
    expect(pickWords(sheet, riddle, "A3")).toBeUndefined();
    expect(pickWords(sheet, riddle, "toString")).toBeUndefined();
    expect(pickWords(laid({ sheet: { holds: { A1: 7 } } }), riddle, "A1")).toBeUndefined();
    expect(pickWords(laid({ sheet: null }), riddle, "A1")).toBeUndefined();
    // A thing of a sheet of cells by its own ID, as a riddle of a square to fill keeps the thing
    // on its "?": by its name, if it has one; of another kind, or no thing of the sheet, none.
    const square = (kind: string) => ({ ...sheet, kind });
    expect(pickWords(square("cells"), riddle, "teddy-bear")).toBeUndefined();
    expect(pickWords(square("cells"), riddle, "lena")).toBe("Lena");
    expect(pickWords(square("cells"), riddle, "star")).toBeUndefined();
    expect(pickWords(square("cards"), riddle, "lena")).toBeUndefined();
    // An option on a sheet of cells with no label, by the letter its panel writes: its ID in
    // capitals where every ID is one character, else the letter of its place.
    const pieces = (ids: readonly unknown[], kind = "cells") => ({
      ...laid({ sheet: { rows: 3, cols: 3 }, options: ids.map((id) => ({ id })) }),
      kind,
    });
    expect(pickWords(pieces(["a", "b", "c"]), riddle, "b")).toBe("B");
    expect(pickWords(pieces(["a", "zig", "c"]), riddle, "zig")).toBe("B");
    expect(pickWords(pieces(["a", 7, "c"]), riddle, "c")).toBe("C");
    expect(pickWords(pieces(["a", "b"]), riddle, "e")).toBe("e");
    expect(pickWords(pieces(["a", "b"], "cards"), riddle, "b")).toBe("b");
    expect(
      pickWords(
        { ...laid({ sheet: {}, options: [{ id: "a", label: "Piece A" }] }), kind: "cells" },
        riddle,
        "a",
      ),
    ).toBe("Piece A");
    // A thing of the row of options of solids, as its cell writes it: a side's label, else the scene's
    // caption of the side; a card's number; a picture's one-letter ID in capitals; any other has no
    // name.
    const box = (things: unknown, kind = "solids") => ({
      ...laid({ building: { rows: [[1]] }, box: things, words: { back: "From behind" } }),
      kind,
    });
    const things = [
      { id: "a", shows: [1] },
      { id: "cue", shows: [1] },
      { id: "s", side: "front", label: "In front" },
      { id: "f", side: "back" },
      { id: "r", side: "right" },
      { id: "n", number: 4 },
    ];
    expect(pickWords(box(things), riddle, "a")).toBe("A");
    expect(pickWords(box(things), riddle, "s")).toBe("In front");
    expect(pickWords(box(things), riddle, "f")).toBe("From behind");
    expect(pickWords(box(things), riddle, "r")).toBeUndefined();
    expect(pickWords(box(things), riddle, "n")).toBe("4");
    expect(pickWords(box(things), riddle, "cue")).toBeUndefined();
    expect(pickWords(box(things), riddle, "b")).toBe("b");
    expect(pickWords(box(things, "line"), riddle, "a")).toBe("a");
    expect(pickWords(box(null), riddle, "a")).toBe("a");
    // An option of balances, as its pill writes it: "same" and "untold" by the scene's words, else
    // by the interface's where given; a thing by its name, if it has one.
    const balances = (words: unknown, kind = "balance") => ({
      ...laid({
        things: {
          kite: { picture: "kite", name: "kite" },
          "teddy-bear": { picture: "teddy-bear" },
        },
        balances: [],
        options: ["kite", "teddy-bear", "same", "untold"],
        words,
      }),
      kind,
    });
    const told = { same: "They weigh the same", untold: "It cannot be told" };
    expect(pickWords(balances(told), riddle, "untold")).toBe("It cannot be told");
    expect(pickWords(balances(told), riddle, "same")).toBe("They weigh the same");
    expect(pickWords(balances(told), riddle, "kite")).toBe("kite");
    expect(pickWords(balances(told), riddle, "teddy-bear")).toBeUndefined();
    expect(pickWords(balances(undefined), riddle, "untold")).toBeUndefined();
    const own = (word: string) => `own ${word}`;
    expect(pickWords(balances(undefined), riddle, "untold", own)).toBe("own untold");
    expect(pickWords(balances(told), riddle, "untold", own)).toBe("It cannot be told");
    expect(pickWords(balances(undefined), riddle, "teddy-bear", own)).toBeUndefined();
    expect(pickWords(balances(told), riddle, "bus")).toBeUndefined();
    expect(pickWords(balances(told, "line"), riddle, "untold")).toBeUndefined();
    // A card of the row of options of a number machine, as it writes it: a number by its digits, an
    // operation signed, its minus a minus sign; an ID the box lacks by itself.
    const machine = (cards: unknown, kind = "expr") => ({
      ...laid({ chain: { ops: ["+4", "-6"], tiles: ["?", null, 9] }, box: cards }),
      kind,
    });
    const cards = [7, 11, 0, "+3", "-3"];
    expect(pickWords(machine(cards), riddle, "7")).toBe("7");
    expect(pickWords(machine(cards), riddle, "0")).toBe("0");
    expect(pickWords(machine(cards), riddle, "+3")).toBe("+3");
    expect(pickWords(machine(cards), riddle, "-3")).toBe("−3");
    expect(pickWords(machine(cards), riddle, "-5")).toBe("-5");
    expect(pickWords(machine(cards, "sums"), riddle, "-3")).toBe("-3");
    expect(pickWords(machine(null), riddle, "7")).toBe("7");
    // An item of the row of options of logic, as its cell writes it: words of an option, a child's name, a
    // thing's name; a thing drawn as its picture alone has none; a card of a number, by its
    // number; one who speaks or a sign, by its label, and a set of them, by its words.
    const ofKind = (scene: object, kind = "logic") => ({ ...laid(scene), kind });
    const table = {
      who: [
        { id: "nia", name: "Nia" },
        { id: "otto", name: "Otto" },
      ],
      what: [
        { id: "cat", picture: "cat" },
        { id: "yo-yo", picture: "yo-yo" },
        { id: "kite", picture: "kite", name: "Red kite" },
      ],
      words: { untold: "It cannot be told", none: "No toy" },
    };
    const names = ofKind({ ...table, box: ["nia", "otto"] });
    expect(pickWords(names, riddle, "otto")).toBe("Otto");
    expect(pickWords(names, riddle, "suri")).toBeUndefined();
    const toys = ofKind({ ...table, box: ["cat", "yo-yo", "kite", "untold", "none"] });
    expect(pickWords(toys, riddle, "kite")).toBe("Red kite");
    expect(pickWords(toys, riddle, "yo-yo")).toBeUndefined();
    expect(pickWords(toys, riddle, "untold")).toBe("It cannot be told");
    expect(pickWords(toys, riddle, "none")).toBe("No toy");
    const row = ofKind({
      who: [{ id: "mae", name: "Mae" }],
      what: { row: { picture: "house", count: 4 } },
      box: ["3", "4"],
    });
    expect(pickWords(row, riddle, "3")).toBe("3");
    const truth = {
      tellers: [
        { id: "nico", label: "Нико" },
        { id: "emi", label: "Эми" },
        { id: "c1", label: "1" },
        { id: "bare" },
      ],
      sets: [{ id: "nico-emi", of: ["nico", "emi"], words: "Нико и Эми" }],
    };
    const signs = ofKind({ truth, box: ["nico", "emi", "c1", "bare", "nico-emi"] });
    expect(pickWords(signs, riddle, "emi")).toBe("Эми");
    expect(pickWords(signs, riddle, "c1")).toBe("1");
    expect(pickWords(signs, riddle, "nico-emi")).toBe("Нико и Эми");
    expect(pickWords(signs, riddle, "bare")).toBeUndefined();
    expect(pickWords(ofKind({ ...table, box: ["otto"] }, "cards"), riddle, "otto")).toBeUndefined();
    // A number of the row of options of dots, which the state chooses as a number, by its digits.
    expect(pickWords(ofKind({ points: {}, box: [4, 6, 8] }, "dots"), riddle, "6")).toBe("6");
    // A clock to choose of a dial: its label where the scene gives one, else the time it shows; an
    // ID the dial lacks by itself.
    const dial = ofKind(
      {
        dial: {
          face: "numbers",
          clocks: [
            { id: "R", time: "10:00", label: "R" },
            { id: "s", time: "12:00" },
          ],
          rows: [["R"], ["s"]],
        },
      },
      "cycle",
    );
    expect(pickWords(dial, riddle, "s")).toBe("12:00");
    expect(pickWords(dial, riddle, "R")).toBe("R");
    expect(pickWords(dial, riddle, "q")).toBe("q");
    // A day of a wheel: the name the scene gives it, not the short one its pill writes; an ID the
    // wheel lacks by itself.
    const wheel = ofKind(
      {
        wheel: {
          days: [
            { id: "fri", label: "Friday", short: "Fri" },
            { id: "sun", label: "Sunday", short: "Sun" },
          ],
          today: "fri",
        },
      },
      "cycle",
    );
    expect(pickWords(wheel, riddle, "sun")).toBe("Sunday");
    expect(pickWords(wheel, riddle, "mon")).toBeUndefined();
    // An option of rows of things: the label of its pill, which the scene gives under its rows; an
    // ID the rows lack by itself.
    const rows = ofKind(
      {
        bars: {
          things: { cup: { picture: "cup" } },
          groups: [{ id: "cups", items: { cup: 6 } }],
          options: [
            { id: "cups", label: "More cups" },
            { id: "same", label: "The same" },
          ],
        },
      },
      "bars",
    );
    expect(pickWords(rows, riddle, "cups")).toBe("More cups");
    expect(pickWords(rows, riddle, "saucers")).toBeUndefined();
    expect(pickWords(ofKind({ bars: { groups: [] } }, "bars"), riddle, "cups")).toBeUndefined();
    expect(
      pickWords(ofKind({ dial: { clocks: [{ id: "s", time: "12:00" }] } }, "cards"), riddle, "s"),
    ).toBe("s");
  });
});

describe("what the widget takes", () => {
  it("lays the segment's scenes and the steps' views, with the moves of a fork's options", () => {
    const segment = segmentOf(interactive(0));
    expect(Object.keys(segment.scenes)).toEqual(["riddle", "key", "fork"]);
    expect(segment.steps).toHaveLength(6);
    expect(segment.steps[1]).toEqual({
      scene: "key",
      moves: [],
      hidden: ["col:horns", "col:no-hat"],
    });
    const moving: open.Interactive = {
      ...interactive(0),
      walkthrough: {
        steps: [
          {
            stage: "fork",
            lines: ["x"],
            view: { scene: "fork", moves: [] },
            fork: { options: [{ text: "a", move: { choose: "A" }, right: true }, { text: "b" }] },
          },
        ],
      },
    };
    expect(segmentOf(moving).steps[0]).toEqual({
      scene: "fork",
      moves: [],
      fork: [{ option: 0, move: { choose: "A" } }],
    });
    // No text of the lesson goes to the widget.
    expect(JSON.stringify(segment)).not.toContain("Underline");
  });

  it("gives a step the parts its view hides", () => {
    const hiding: open.Interactive = {
      ...interactive(0),
      walkthrough: {
        steps: [
          { stage: "key", lines: ["x"], view: { scene: "key", moves: [] } },
          { stage: "key", lines: ["y"], view: { scene: "key", moves: [], hidden: ["B", "C"] } },
        ],
      },
    };
    expect(segmentOf(hiding).steps).toEqual([
      { scene: "key", moves: [] },
      { scene: "key", moves: [], hidden: ["B", "C"] },
    ]);
  });

  it("draws a seed of 64 bits in decimal digits", () => {
    expect(lessonSeed((words) => words.fill(0xffffffff))).toBe("18446744073709551615");
    expect(lessonSeed((words) => words.fill(0))).toBe("0");
    expect(lessonSeed()).toMatch(/^\d{1,20}$/);
  });
});

describe("where a lesson opens", () => {
  const stops = stopsOf(SIGNS);
  const marks = (at: number) => stepOf(SIGNS, stops[at])?.marks;
  const only = (ended: number[]) => ({ ended, stopped: [] });
  it("opens at the latest of the device's stop, the open task, and the one after the tasks ended", () => {
    expect(openingStop(stops, undefined, only([]), undefined, marks)).toBe(0);
    expect(openingStop(stops, 1, only([]), undefined, marks)).toBe(1);
    expect(openingStop(stops, 5, only([]), undefined, marks)).toBe(5);
    expect(openingStop(stops, 3, only([2, 3]), undefined, marks)).toBe(8);
    expect(openingStop(stops, 3, only([]), 4, marks)).toBe(8);
    expect(openingStop(stops, 99, only([]), undefined, marks)).toBe(stops.length - 1);
    expect(openingStop([], 3, only([]), undefined, marks)).toBe(0);
  });

  it("goes past the tasks that are stopped, and over nothing the learner may not have seen", () => {
    // The tasks of the segments 2 to 5 are stops 6 to 9.
    const stopped = [3, 4];
    expect(openingStop(stops, undefined, { ended: [], stopped }, undefined, marks)).toBe(0);
    expect(openingStop(stops, 7, { ended: [2], stopped }, undefined, marks)).toBe(9);
    expect(openingStop(stops, 1, { ended: [2], stopped }, undefined, marks)).toBe(9);
    expect(pastStopped(stops, 6, stopped)).toBe(6);
    expect(pastStopped(stops, 7, stopped)).toBe(9);
    // The last stop itself, which "lesson done" follows.
    const short = stops.slice(0, 8);
    expect(pastStopped(short, 7, stopped)).toBe(8);
    expect(openingStop(short, 7, { ended: [2], stopped }, undefined, marks)).toBe(7);
  });

  it("opens a step kept in the middle of its stage at the stage's first step, as its marks are gone", () => {
    // Key's steps are stops 1 to 4; its step 4 expects the words and crosses of steps 1 to 3.
    expect(openingStop(stops, 4, only([]), undefined, marks)).toBe(1);
    expect(openingStop(stops, 3, only([]), undefined, marks)).toBe(1);
    // Box's second step, a fork, checks no marks: it opens where it stands.
    expect(openingStop(stops, 12, only([]), undefined, marks)).toBe(12);
    // A task the device kept is no step: it opens where it stands.
    expect(openingStop(stops, 7, only([]), undefined, marks)).toBe(7);
  });

  it("opens a step of no marks at its stage's first step where a later one expects marks now gone", () => {
    // Key's steps are stops 1 to 4; the ones named wait on a state in place of their marks.
    const opened = (kept: number, ...states: number[]) =>
      openingStop(stops, kept, only([]), undefined, (at) =>
        states.includes(at) ? undefined : marks(at),
      );
    expect(opened(3, 3)).toBe(1);
    expect(opened(2, 2, 3)).toBe(1);
    // No later step of the stage checks marks; Fork's, at stop 5, are another stage's.
    expect(opened(4, 4)).toBe(4);
    expect(opened(3, 3, 4)).toBe(3);
    // No step before it checked marks: none are gone.
    expect(opened(2, 1, 2)).toBe(2);
  });

  it("opens a step where it stands while the steps left expect no mark of the steps before it", () => {
    const loop = (place: string, laid?: string): open.WalkthroughStep["marks"] => ({
      tap: "loop",
      tap_on: [place],
      others: "ignored",
      places: [{ place, mark: "loop" }],
      ...(laid === undefined ? {} : { lays: [{ place: laid, mark: "loop" }] }),
      otherwise: "Not yet.",
    });
    const opened = (kept: number, ...key: open.WalkthroughStep["marks"][]) =>
      openingStop(stops, kept, only([]), undefined, (at) => key[at - 1]);
    // The ring of step 1 is gone, and step 3 expects its own alone.
    expect(opened(2, loop("A"), undefined, loop("B"))).toBe(2);
    expect(opened(3, loop("A"), undefined, loop("B"))).toBe(3);
    // Step 3 expects the ring that step 1 laid.
    expect(opened(2, loop("A", "B"), undefined, loop("B"))).toBe(1);
  });

  it("gives the widget the pointers on a step of a state or of a guess", () => {
    const steps = SIGNS.segments.flatMap((segment) => segment.interactive?.walkthrough.steps ?? []);
    expect(steps.map(widgetWaits)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it("tells a guess, a step that expects no marks, state or fork", () => {
    const steps = SIGNS.segments.flatMap((segment) => segment.interactive?.walkthrough.steps ?? []);
    expect(steps.map(guesses)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("reads the marks of a step on its words alone without the widget", () => {
    const steps = SIGNS.segments.flatMap((segment) => segment.interactive?.walkthrough.steps ?? []);
    expect(steps.map(marksOnWords)).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("knows a step of words: marks on its words alone and no tap", () => {
    const steps = SIGNS.segments.flatMap((segment) => segment.interactive?.walkthrough.steps ?? []);
    expect(steps.map(wordStep)).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(wordStep(undefined)).toBe(false);
    // A step whose tap takes the words is none, though its marks are on them alone.
    const notice = steps[1];
    if (notice?.marks === undefined) throw new Error("no step of words");
    expect(
      wordStep({ ...notice, marks: { ...notice.marks, tap: "loop", tap_on: ["horns"] } }),
    ).toBe(false);
  });
});

describe("a seed a text gives", () => {
  it("is the same for the same text, in decimal digits, and differs for another", () => {
    expect(seedOf("a1")).toBe(seedOf("a1"));
    expect(seedOf("a1")).toMatch(/^\d+$/);
    expect(seedOf("a1")).not.toBe(seedOf("a2"));
    expect(seedOf("")).toBe(String(0x811c9dc5));
  });
});

describe("stops and marks beyond the lesson on signs", () => {
  it("stops at no segment that is neither walked nor a task", () => {
    const lesson = { ...SIGNS, segments: [{ explanation: [{ text: "A" }] }, ...SIGNS.segments] };
    expect(stopsOf(lesson as open.Lesson)).toHaveLength(stopsOf(SIGNS).length);
  });

  it("takes marks on the words alone, and none on a step with no statement", () => {
    const step = {
      stage: "key",
      lines: [],
      marks: {
        places: [
          { place: "a", mark: "mark" },
          { place: "b", mark: "mark" },
        ],
      },
      statement: [{ text: "x " }, { text: "a", word: "a" }, { text: "b", word: "b" }],
    } as unknown as open.WalkthroughStep;
    expect(marksOnWords(step)).toBe(true);
    const tapped = {
      ...step,
      marks: {
        places: [
          { place: "a", mark: "mark" },
          { place: "c", mark: "loop" },
        ],
      },
    };
    expect(marksOnWords(tapped as unknown as open.WalkthroughStep)).toBe(false);
    const { statement: _, ...bare } = step;
    expect(marksOnWords(bare as open.WalkthroughStep)).toBe(false);
  });

  it("shows a step with no statement by the last its stage had, and by none of another stage", () => {
    const step = (stage: string, statement?: string, instruction?: string) => ({
      stage,
      lines: [],
      ...(statement !== undefined && { statement: [{ text: statement }] }),
      ...(instruction !== undefined && { instruction }),
    });
    const steps = [
      step("fork", "The fork."),
      step("box"),
      step("box", "The box.", "Mark it."),
      step("box", undefined, "Say why."),
      step("box"),
    ];
    const lesson = {
      ...SIGNS,
      segments: [{ interactive: { walkthrough: { steps } } }],
    } as unknown as open.Lesson;
    const stops = stopsOf(lesson);
    const shown = stops.map((_, at) => shownStep(lesson, stops, at));
    expect(shown.map((one) => (one === undefined ? "none" : statementOf(one)))).toEqual([
      "The fork.",
      "",
      "The box.",
      "The box.",
      "The box.",
    ]);
    // Its own instruction stays, and no other's comes with the statement.
    expect(shown.map((one) => one?.instruction)).toEqual([
      undefined,
      undefined,
      "Mark it.",
      "Say why.",
      undefined,
    ]);
    // A step with a statement is the lesson's own.
    expect(shown[2]).toBe(stepOf(lesson, stops[2]));
    expect(shownStep(lesson, stops, stops.length)).toBeUndefined();
  });

  it("keeps the words a step expects marked, and none of a step without marks", () => {
    const step = {
      stage: "key",
      lines: [],
      marks: {
        places: [
          { place: "horns", mark: "mark" },
          { place: "hat", mark: "mark" },
          { place: "a", mark: "cross_out" },
        ],
      },
    } as unknown as open.WalkthroughStep;
    expect(wordsKept(step)).toEqual(["horns", "hat"]);
    const { marks: _, ...bare } = step;
    expect(wordsKept(bare as open.WalkthroughStep)).toEqual([]);
  });
});

describe("the box of techniques", () => {
  const PICTURE = {
    picture: "techniques/a.png",
    alt: "A picture of it at work.",
    width: 2,
    height: 1,
  };
  const catalog: open.Techniques = {
    techniques: {
      "mark-off": { title: "Tick them off", picture: PICTURE },
      "point-say": { title: "Point and say", picture: PICTURE },
      swap: { title: "Swap it", picture: PICTURE },
    },
  };
  const listed = (lesson: string, state: LessonState, technique: string, passed = false) =>
    create(ModuleLessonSchema, {
      lesson: `m/lesson/${lesson}`,
      title: lesson,
      state,
      technique,
      passed,
    });

  it("holds the technique of each lesson passed, in the order of the lessons, each once", () => {
    const box = boxOf(
      [
        listed("counting", LessonState.PASSED, "point-say"),
        listed("heavier", LessonState.OPEN, "swap"),
        listed("again", LessonState.PASSED, "point-say"),
        listed("plain", LessonState.PASSED, ""),
        listed("gone", LessonState.PASSED, "unknown"),
        listed("attributes", LessonState.PASSED, "mark-off"),
        listed("new", LessonState.NEW, "swap"),
      ],
      catalog,
    );
    expect(box.map(({ id, from }) => [id, from])).toEqual([
      ["point-say", "counting"],
      ["mark-off", "attributes"],
    ]);
  });

  it("holds the technique of a lesson passed and opened again", () => {
    const box = boxOf([listed("counting", LessonState.OPEN, "point-say", true)], catalog);
    expect(box.map(({ id, from }) => [id, from])).toEqual([["point-say", "counting"]]);
  });

  it("is empty with no catalog, and with no lesson passed", () => {
    expect(boxOf([listed("counting", LessonState.PASSED, "point-say")], undefined)).toEqual([]);
    expect(boxOf([listed("heavier", LessonState.NEW, "swap")], catalog)).toEqual([]);
  });
});

describe("a single choice", () => {
  it("is judged at the tap where the step's marks pick one, and nowhere else", () => {
    const steps = SIGNS.segments[0]?.interactive?.walkthrough.steps ?? [];
    expect(steps.map(picksAtTap)).toEqual(steps.map(() => false));
    expect(picksAtTap(undefined)).toBe(false);
    const marks = { tap: "loop", pick: "one", places: [], otherwise: "Ring one." } as const;
    expect(picksAtTap({ ...steps[1], marks } as open.WalkthroughStep)).toBe(true);
  });
});
