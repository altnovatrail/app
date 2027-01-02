// The tasks begun on a page on the screen of solving: what Start begins once more, the list in
// the order of the page and its tasks left out, ‹ and ›, the work each keeps, what a Check came to,
// the buttons of the tutor's panel, and the tutor's line marker, laid from a module's crop of strokes.
import {
  type ItemVerdict,
  ItemVerdictSchema,
  MarkKind,
  MarkSchema,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { HistoryEvent } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import { TRACING_BEFORE } from "../storage/profile.ts";
import type { Frame } from "./frame.ts";
import type { PageTask } from "./page.ts";
import {
  type BegunTask,
  besideTask,
  changed,
  checkReply,
  coverOf,
  laidOn,
  lineMarkerOf,
  notAnew,
  notBegun,
  onList,
  overForGood,
  type PaperVerdict,
  paperCard,
  paperVerdictOf,
  pixelsPerMm,
  renewed,
  replacedBy,
  shownTask,
  type Turn,
  takenOff,
  taskState,
  tracingOf,
  turnsOf,
  tutorActs,
  verdictMarks,
  withBegun,
  withChange,
  withTurn,
} from "./solve.ts";

const frame = (ymin: number): Frame => ({ ymin, xmin: 0, ymax: ymin + 50, xmax: 400 });

const page = (...picks: boolean[]): readonly PageTask[] =>
  picks.map((picked, i) => ({
    id: `found-${i + 1}`,
    frame: frame(100 * (i + 1)),
    drawn: false,
    picked,
  }));

const begun = (n: number): BegunTask => ({
  attemptId: `a${n}`,
  taskId: `found-${n}`,
  frame: frame(100 * n),
  drawn: false,
  crop: new Blob([String(n)]),
  history: [],
});

const write = (t: number): HistoryEvent => ({
  kind: "write",
  t,
  stroke: { id: t, kind: "pen", points: [{ x: 1, y: 1, t, p: 0.5 }] },
});

describe("Start once more", () => {
  it("begins the tasks picked that no attempt holds, and none begun before", () => {
    const tasks = page(true, true, false);
    expect(notBegun(tasks, undefined).map((task) => task.id)).toEqual(["found-1", "found-2"]);
    expect(notBegun(tasks, [begun(1)]).map((task) => task.id)).toEqual(["found-2"]);
    expect(notBegun(tasks, [begun(1), begun(2)])).toEqual([]);
  });

  it("begins a frame resized since anew, in place of its task begun before", () => {
    const tasks = page(true);
    const resized = { ...begun(1), frame: { ...frame(100), xmax: 300 } };
    expect(notBegun(tasks, [resized]).map((task) => task.id)).toEqual(["found-1"]);
    const again = { ...begun(1), attemptId: "a9" };
    expect(withBegun([resized, begun(2)], [again]).map((task) => task.attemptId)).toEqual([
      "a9",
      "a2",
    ]);
  });

  it("takes the place of a task begun anew and of one whose frame is gone, and of no other", () => {
    const tasks = page(true, false);
    const resized = { ...begun(1), frame: { ...frame(100), xmax: 300 } };
    const before = [resized, begun(2), begun(3), { ...begun(4), over: true }];
    // The second is only left out, and the attempt of the fourth is over.
    expect(replacedBy(notBegun(tasks, before), tasks, before)).toEqual(["a1", "a3"]);
    // One over, begun anew by its new frame, has no attempt to close.
    const over = [{ ...resized, over: true }];
    expect(replacedBy(notBegun(tasks, over), tasks, over)).toEqual([]);
    expect(replacedBy(tasks, tasks, undefined)).toEqual([]);
  });

  it("puts the tasks begun now beside those before, in the order of the page", () => {
    expect(withBegun([begun(3), begun(1)], [begun(2)]).map((task) => task.attemptId)).toEqual([
      "a1",
      "a2",
      "a3",
    ]);
    expect(withBegun(undefined, [begun(1)])).toHaveLength(1);
  });
});

describe("the list of the tasks begun", () => {
  const all = [begun(1), begun(2), begun(3)];

  it("holds those picked on the page, and a task left out comes back with its work", () => {
    expect(onList(all, page(true, false, true)).map((task) => task.attemptId)).toEqual([
      "a1",
      "a3",
    ]);
    expect(onList(all, page(true, true, true))).toEqual(all);
  });

  it("shows the task asked for, by its page's task, while it is on the list, or the first", () => {
    expect(shownTask(all, "found-2")?.attemptId).toBe("a2");
    expect(shownTask(all.slice(0, 1), "found-2")?.attemptId).toBe("a1");
    expect(shownTask(all, undefined)?.attemptId).toBe("a1");
    expect(shownTask([], "found-1")).toBeUndefined();
    // Begun anew, it is the same task.
    expect(shownTask([begun(1), { ...begun(2), attemptId: "a9" }], "found-2")?.attemptId).toBe(
      "a9",
    );
  });

  it("gives each task its state by its last Check", () => {
    const parts = { read: undefined, parts: [] };
    expect(taskState({})).toBe("to-do");
    expect(taskState({ solved: true })).toBe("solved");
    expect(taskState({ verdict: { kind: "correct", ...parts } })).toBe("solved");
    expect(taskState({ verdict: { kind: "not-yet", ...parts } })).toBe("not-yet");
    expect(taskState({ verdict: { kind: "so-far", ...parts } })).toBe("so-far");
    expect(taskState({ verdict: { kind: "nokey" } })).toBe("no-key");
    expect(taskState({ verdict: { kind: "unchecked", outcome: undefined } })).toBe("to-do");
    expect(taskState({ verdict: { kind: "unreadable", reason: "" } })).toBe("to-do");
    expect(taskState({ over: true })).toBe("closed");
    expect(taskState({ over: true, solved: true })).toBe("solved");
    expect(taskState({ over: true, usedUp: true, verdict: { kind: "used-up" } })).toBe("closed");
    expect(taskState({ over: true, stopped: true, verdict: { kind: "stopped" } })).toBe("closed");
  });

  it("has Next task alone once the answers are used up", () => {
    expect(tutorActs({ usedUp: true, verdict: { kind: "used-up" } })).toEqual({
      hint: false,
      next: true,
    });
  });

  it("has the next task alone once the task was taken away, with no verdict and the work left", () => {
    const history = [write(1)];
    const was: BegunTask = {
      ...begun(1),
      history,
      solved: true,
      chosen: 1,
      optionVerdicts: [null, "correct"],
      verdict: { kind: "correct", read: "85", parts: [] },
    };
    const off = takenOff(was);
    // Solved in an attempt before, it stays so.
    expect(off).toEqual({
      ...begun(1),
      history,
      solved: true,
      over: true,
      stopped: true,
      verdict: { kind: "stopped" },
    });
    expect(taskState(off)).toBe("solved");
    expect(taskState(takenOff(begun(1)))).toBe("closed");
    expect(overForGood(off)).toBe(true);
    expect(overForGood({ usedUp: true })).toBe(true);
    expect(overForGood({})).toBe(false);
    expect(tutorActs(off)).toEqual({ hint: false, next: true });
  });

  it("keeps what an attempt came to where no other of its task begins, and has the next task alone", () => {
    const was: BegunTask = {
      ...begun(1),
      over: true,
      solved: true,
      chosen: 1,
      optionVerdicts: [null, "correct"],
    };
    const off = notAnew(was);
    expect(off).toEqual({ ...was, stopped: true, verdict: { kind: "stopped", anew: true } });
    expect(taskState(off)).toBe("solved");
    expect(tutorActs(off)).toEqual({ hint: false, next: true });
    expect(paperCard({ kind: "stopped", anew: true }, WORDS.en, true).line).toBe(
      "It is not given any more. Let’s go on!",
    );
    expect(paperCard({ kind: "stopped" }, WORDS.ru, true).line).toBe(
      "Её убрали, она не считается. Идём дальше!",
    );
    expect(paperCard({ kind: "stopped", anew: true }, WORDS.en)).toEqual({
      kind: "stopped",
      title: "This task is closed",
      line: "It is not given any more. Take the next one",
    });
  });

  it("goes to the task before and after, and not past either end", () => {
    expect(besideTask(all, "found-2", -1)?.attemptId).toBe("a1");
    expect(besideTask(all, "found-2", 1)?.attemptId).toBe("a3");
    expect(besideTask(all, "found-1", -1)).toBeUndefined();
    expect(besideTask(all, "found-3", 1)).toBeUndefined();
    expect(besideTask(all, "found-9", 1)).toBeUndefined();
  });
});

describe("the work of each task", () => {
  it("adds what a historychange tells, and takes the whole history when one was missed", () => {
    const whole = [write(1), write(2), write(3)];
    expect(withChange([write(1)], { from: 1, events: [write(2)] }, () => whole)).toEqual([
      write(1),
      write(2),
    ]);
    expect(withChange([write(1)], { from: 2, events: [write(3)] }, () => whole)).toBe(whole);
  });

  it("changes the task of its page's task alone", () => {
    const tracing = { at: [100, 200] as const, hidden: true };
    const after = changed([begun(1), begun(2)], "found-2", (task) => ({ ...task, tracing }));
    expect(after[0]?.tracing).toBeUndefined();
    expect(after[1]?.tracing).toBe(tracing);
  });

  it("gives the canvas a task's own place of its paper, the one before for work kept without one, and none to lay", () => {
    const tracing = { at: [100, 200] as const, hidden: false, scale: 0.8 };
    expect(tracingOf({ ...begun(1), tracing })).toBe(tracing);
    expect(tracingOf({ ...begun(1), history: [write(1)], tracing })).toBe(tracing);
    expect(tracingOf({ ...begun(1), history: [write(1)] })).toBe(TRACING_BEFORE);
    expect(TRACING_BEFORE).toEqual({ at: [180, 60], hidden: false, opaque: true });
    const checked = { tracing: TRACING_BEFORE } as unknown as BegunTask["checked"];
    expect(tracingOf({ ...begun(1), checked })).toBe(TRACING_BEFORE);
    expect(tracingOf(begun(1))).toBeUndefined();
  });

  it("begins a closed task anew with its work, open, and no wrong answer of the attempt before", () => {
    const history = [write(1)];
    const tracing = { at: [100, 200] as const, hidden: false };
    const verdict = { kind: "correct", read: "85", parts: [] } as const;
    const was: BegunTask = {
      ...begun(1),
      history,
      tracing,
      verdict,
      wrongAnswers: 2,
      over: true,
      solved: true,
    };
    const again = renewed(was, "a7");
    expect(again).toEqual({
      ...begun(1),
      attemptId: "a7",
      history,
      tracing,
      verdict,
      solved: true,
    });
    expect(again.history).toBe(history);
  });
});

describe("what a Check of a task from paper came to", () => {
  const slot = (verdict: string, read: { value?: string; reason?: string } = {}): ItemVerdict[] => [
    create(ItemVerdictSchema, {
      verdict,
      answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict, ...read }],
    }),
  ];
  const en = WORDS.en;

  it("is the verdict of the one answer slot, with what was read", () => {
    const right = paperVerdictOf(slot("correct", { value: "85" }), undefined, true);
    expect(right).toEqual({ kind: "correct", read: "85", parts: [{ verdict: "correct" }] });
    expect(paperCard(right, en)).toEqual({ kind: "correct", title: "Correct", line: "Read: 85" });
    const wrong = paperVerdictOf(slot("not_yet", { value: "84" }), undefined, false);
    expect(paperCard(wrong, en)).toEqual({ kind: "not-yet", title: "Not yet", line: "Read: 84" });
    expect(paperCard({ kind: "not-yet", read: undefined, parts: [] }, en).line).toBeUndefined();
  });

  it("strikes out the option a last answer took out, and is calm once the answers are used up", () => {
    const removed = { kind: "not-yet", read: "October", parts: [], chose: true, gone: "October" };
    expect(paperCard(removed as PaperVerdict, en)).toEqual({
      kind: "not-yet",
      title: "Not yet",
      line: "Answer removed",
      gone: "October",
    });
    const named = { kind: "not-yet", read: "October", parts: [], chose: true };
    expect(paperCard(named as PaperVerdict, en)).toEqual({
      kind: "not-yet",
      title: "Not yet",
      line: "You chose October",
      chose: true,
    });
    expect(paperCard({ kind: "used-up" }, WORDS.ru)).toEqual({
      kind: "used-up",
      title: "Пока не получилось",
      line: "Эта задача вернётся позже — тогда получится",
    });
    expect(paperCard({ kind: "stopped" }, WORDS.ru)).toEqual({
      kind: "stopped",
      title: "Эта задача закрыта",
      line: "Её убрали, она не считается. Возьми следующую",
    });
  });

  /** The items of a frame of several tasks: each verdict, with its value and its box. */
  const items = (...verdicts: string[]): ItemVerdict[] =>
    verdicts.map((verdict, n) =>
      create(ItemVerdictSchema, {
        verdict,
        answerSlots: [
          {
            answerSlot: { item: n + 1, slot: 1 },
            verdict,
            ...(verdict === "correct" || verdict === "not_yet"
              ? {
                  value: "85",
                  cropBox: { ymin: n * 250, xmin: 600, ymax: n * 250 + 200, xmax: 900 },
                }
              : {}),
          },
        ],
      }),
    );

  it("of several tasks is each task's, correct when each with a key is, with the count", () => {
    const all = paperVerdictOf(items("correct", "correct", "unchecked"), undefined, true);
    expect(all.kind).toBe("correct");
    expect(paperCard(all, en)).toEqual({
      kind: "correct",
      title: "Correct · 2 of 2",
      line: undefined,
    });
    const some = paperVerdictOf(
      items("correct", "not_yet", "unreadable", "correct"),
      undefined,
      false,
    );
    expect(some).toEqual({
      kind: "not-yet",
      read: undefined,
      parts: [
        { verdict: "correct", box: [0, 600, 200, 900] },
        { verdict: "not-yet", box: [250, 600, 450, 900] },
        { verdict: "unreadable" },
        { verdict: "correct", box: [750, 600, 950, 900] },
      ],
    });
    expect(paperCard(some, en)).toEqual({
      kind: "not-yet",
      title: "Not yet · 2 of 4 correct",
      line: "No answer was read in tasks 3",
    });
    expect(paperCard(some, WORDS.ru).title).toBe("Пока нет · верно 2 из 4");
    // A task with a key that api could not judge keeps the attempt open, though none is wrong.
    expect(paperVerdictOf(items("correct", "unchecked"), undefined, false).kind).toBe("not-yet");
    // No answer read of any task: why, as of one task.
    expect(paperVerdictOf(items("unreadable", "unchecked"), undefined, false).kind).toBe(
      "unreadable",
    );
    // The repeat of the Check that solved it: api erased its verdicts with the close.
    expect(paperVerdictOf([], undefined, true)).toEqual({
      kind: "correct",
      read: undefined,
      parts: [],
    });
    expect(paperVerdictOf([], undefined, false).kind).toBe("unchecked");
  });

  it("puts a tick or a cross by each answer whose place was read, on the context of its Check", () => {
    const checked = {
      crop: {},
      groups: [],
      tracing: { at: [0, 0], hidden: false },
      digest: "0",
    } as never;
    const verdict = paperVerdictOf(items("correct", "not_yet", "unreadable"), undefined, false);
    expect(verdictMarks({ verdict, checked }, en)).toEqual({
      submission: checked,
      marks: [
        {
          kind: "verdict",
          at: { box: [0, 600, 200, 900] },
          correct: true,
          name: "Task 1: correct",
        },
        {
          kind: "verdict",
          at: { box: [250, 600, 450, 900] },
          correct: false,
          name: "Task 2: not yet",
        },
      ],
    });
    expect(verdictMarks({ verdict }, en)).toBeUndefined();
    expect(verdictMarks({ verdict: { kind: "nokey" }, checked }, en)).toBeUndefined();
    const none = paperVerdictOf(slot("correct", { value: "85" }), undefined, true);
    expect(verdictMarks({ verdict: none, checked }, en)).toBeUndefined();
  });

  it("draws the tutor's line marker beside the ticks and crosses of the Check it stands on", () => {
    const checked = {
      crop: {},
      groups: [],
      tracing: { at: [0, 0], hidden: false },
      digest: "0",
    } as never;
    const box = { ymin: 600, xmin: 0, ymax: 700, xmax: 400 };
    const line = lineMarkerOf([
      create(MarkSchema, { kind: MarkKind.FRAME, place: { case: "cropBox", value: box } }),
      create(MarkSchema, { kind: MarkKind.WAVY_LINE, place: { case: "cropBox", value: box } }),
      create(MarkSchema, { kind: MarkKind.LINE_MARKER, place: { case: "cropBox", value: box } }),
    ]);
    expect(line).toEqual([600, 0, 700, 400]);
    // Neither a frame nor a wavy line is a marker any more, nor a mark with no box.
    expect(
      lineMarkerOf([
        create(MarkSchema, { kind: MarkKind.WAVY_LINE, place: { case: "cropBox", value: box } }),
        create(MarkSchema, { kind: MarkKind.LINE_MARKER }),
      ]),
    ).toBeUndefined();
    const notYet = paperVerdictOf(items("not_yet"), undefined, false);
    const marker = { box: [600, 0, 700, 400] as const, on: checked };
    const marks = verdictMarks({ verdict: notYet, checked }, en, marker);
    expect(marks?.submission).toBe(checked);
    expect(marks?.marks.map((mark) => mark.kind)).toEqual(["verdict", "line_marker"]);
    expect(marks?.marks.at(-1)).toEqual({
      kind: "line_marker",
      at: { box: [600, 0, 700, 400] },
      name: "Tutor's mark: where the mistake is. Open the hint",
    });
    // With its verdict put away, the marker stands alone on its work; a task of a module, whose
    // Check keeps no context, has the marker alone on the work it was laid on.
    expect(verdictMarks({ verdict: undefined }, en, marker)).toEqual({
      submission: checked,
      marks: [marks?.marks.at(-1)],
    });
    // The ticks of another work do not stand beside it.
    const other = { ...(checked as object) } as never;
    expect(verdictMarks({ verdict: notYet, checked: other }, en, marker)?.marks).toHaveLength(1);
    expect(verdictMarks({ verdict: notYet, checked }, WORDS.ru, marker)?.marks.at(-1)?.name).toBe(
      "Пометка наставника: где ошибка. Открыть подсказку",
    );
  });

  it("lays a box on the crop of a module's strokes onto the crop of its work", () => {
    // The strokes' crop is the lower right quarter of the work's.
    const quarter = [500, 500, 1000, 1000] as const;
    expect(laidOn([0, 0, 1000, 1000], quarter)).toEqual([500, 500, 1000, 1000]);
    expect(laidOn([200, 100, 400, 900], quarter)).toEqual([600, 550, 700, 950]);
    // Rounded to whole thousandths.
    expect(laidOn([1, 1, 3, 3], [0, 0, 333, 333])).toEqual([0, 0, 1, 1]);
    // A box past the crop's edges is kept within the work's, and never empty.
    expect(laidOn([-50, -50, 1200, 1200], quarter)).toEqual([475, 475, 1000, 1000]);
    expect(laidOn([1000, 1000, 1000, 1000], quarter)).toEqual([999, 999, 1000, 1000]);
    expect(laidOn([500, 500, 500, 500], quarter)).toEqual([750, 750, 751, 751]);
    const box = { ymin: 0, xmin: 0, ymax: 500, xmax: 1000 };
    expect(
      lineMarkerOf(
        [
          create(MarkSchema, {
            kind: MarkKind.LINE_MARKER,
            place: { case: "cropBox", value: box },
          }),
        ],
        [200, 0, 600, 1000],
      ),
    ).toEqual([200, 0, 400, 1000]);
  });

  it("says why a work was not read, in the words of paper for no final answer and several", () => {
    const card = (reason: string) =>
      paperCard(paperVerdictOf(slot("unreadable", { reason }), undefined, false), en);
    expect(card("no_final_answer")).toEqual({
      kind: "write",
      title: "No answer found",
      line: "Write your answer, or circle one option, then Check.",
    });
    expect(card("several_final_answers").title).toBe("More than one answer");
    expect(card("illegible")).toEqual({
      kind: "write",
      title: "Can't read this",
      line: "It can't be made out",
    });
    expect(card("ambiguous")).toEqual({
      kind: "write",
      title: "Can't read this",
      line: "It can be read two ways",
    });
    // In a frame of several tasks each unread one is named by its number, whatever the reason.
    const parts = paperVerdictOf(
      [
        ...slot("not_yet", { value: "4" }),
        ...slot("unreadable", { reason: "ambiguous" }),
        ...slot("unreadable", { reason: "several_final_answers" }),
      ],
      undefined,
      false,
    );
    expect(paperCard(parts, en)).toEqual({
      kind: "not-yet",
      title: "Not yet · 0 of 3 correct",
      line: "No answer was read in tasks 2, 3",
    });
  });

  it("is no key with CAUSE_NO_KEY, and not checked with any other outcome or none", () => {
    const noKey = paperVerdictOf(slot("unchecked"), { cause: Cause.NO_KEY }, false);
    expect(paperCard(noKey, en)).toEqual({
      kind: "nokey",
      title: "Couldn't check this one",
      line: "No solution could be read here. Write it out, then Check again. Hints still work.",
    });
    const failed = paperVerdictOf(slot("unchecked"), { cause: Cause.AI_FAILURE }, false);
    expect(paperCard(failed, en).title).toBe("Not checked");
    expect(paperCard(failed, en).line).not.toBeUndefined();
    expect(paperCard(paperVerdictOf([], undefined, false), en)).toEqual({
      kind: "write",
      title: "Not checked",
      line: undefined,
    });
    expect(paperVerdictOf(slot("a verdict the build knows not"), undefined, false).kind).toBe(
      "unchecked",
    );
  });
});

describe("a task with no answer yet and no mistake", () => {
  const en = WORDS.en;
  const items = (...verdicts: string[]): ItemVerdict[] =>
    verdicts.map((verdict, n) =>
      create(ItemVerdictSchema, {
        verdict,
        answerSlots: [
          {
            answerSlot: { item: n + 1, slot: 1 },
            verdict,
            value: "3 + 4",
            ...(verdict === "correct" || verdict === "not_yet"
              ? { cropBox: { ymin: n * 250, xmin: 600, ymax: n * 250 + 200, xmax: 900 } }
              : {}),
          },
        ],
      }),
    );
  const checked = {
    crop: {},
    groups: [],
    tracing: { at: [0, 0], hidden: false },
    digest: "0",
  } as never;

  it("is so far correct, a quiet card with no mark, in both languages", () => {
    const one = paperVerdictOf(items("so_far_correct"), undefined, false);
    expect(one).toEqual({ kind: "so-far", read: "3 + 4", parts: [{ verdict: "so-far" }] });
    expect(paperCard(one, en)).toEqual({
      kind: "so-far",
      title: "So far correct",
      line: "No mistake yet. Go on to the answer, then Check.",
    });
    expect(paperCard(one, WORDS.ru).title).toBe("Пока верно");
    expect(verdictMarks({ verdict: one, checked }, en)).toBeUndefined();
  });

  it("gives way to a task not yet, and counts the frame's tasks correct beside it", () => {
    expect(paperVerdictOf(items("so_far_correct", "not_yet"), undefined, false).kind).toBe(
      "not-yet",
    );
    const mixed = paperVerdictOf(
      items("correct", "so_far_correct", "unreadable"),
      undefined,
      false,
    );
    expect(mixed.kind).toBe("so-far");
    expect(paperCard(mixed, en)).toEqual({
      kind: "so-far",
      title: "So far correct · 1 of 3 done",
      line: "No answer was read in tasks 3",
    });
    expect(paperCard(mixed, WORDS.ru).title).toBe("Пока верно · готово 1 из 3");
    // The tick of the task correct stands; the one so far correct has none.
    expect(verdictMarks({ verdict: mixed, checked }, en)?.marks).toEqual([
      { kind: "verdict", at: { box: [0, 600, 200, 900] }, correct: true, name: "Task 1: correct" },
    ]);
  });

  it("is the reply a report names the Check's words by", () => {
    const correct = { kind: "correct", read: undefined, parts: [] } as const;
    const notYet = { kind: "not-yet", read: undefined, parts: [] } as const;
    const soFar = { kind: "so-far", read: undefined, parts: [] } as const;
    for (const verdict of [correct, notYet, soFar, { kind: "nokey" } as const])
      expect(checkReply(verdict, 2, false)).toEqual({ reply: TutorReply.CHECK, rung: 0 });
    // Of a module, whose attempt api takes no report of a Check's words by that name for.
    expect(checkReply(correct, 2, true)).toEqual({ reply: TutorReply.CORRECT_ANSWER, rung: 0 });
    expect(checkReply(notYet, 1, true)).toEqual({ reply: TutorReply.RUNG, rung: 1 });
    expect(checkReply(notYet, 5, true)).toEqual({ reply: TutorReply.RUNG, rung: 3 });
    expect(checkReply(soFar, 0, true)).toEqual({ reply: TutorReply.OPENING, rung: 0 });
    expect(checkReply({ kind: "nokey" }, 0, true)).toEqual({ reply: TutorReply.OPENING, rung: 0 });
  });
});

describe("the buttons of the tutor's panel", () => {
  it("gives Hint till the task is solved, and the next task once it is solved", () => {
    expect(tutorActs({})).toEqual({ hint: true, next: false });
    expect(tutorActs({ verdict: { kind: "not-yet", read: "84", parts: [] } })).toEqual({
      hint: true,
      next: false,
    });
    expect(tutorActs({ verdict: { kind: "unreadable", reason: "illegible" } })).toEqual({
      hint: true,
      next: false,
    });
    const solved = { verdict: { kind: "correct", read: "85", parts: [] } } as const;
    expect(tutorActs(solved)).toEqual({ hint: false, next: true });
    // Solved before, as a page of the history keeps it, with no verdict of this tab.
    expect(tutorActs({ solved: true })).toEqual({ hint: false, next: true });
    // A Check that read nothing keeps the hints.
    expect(tutorActs({ verdict: { kind: "nokey" } })).toEqual({ hint: true, next: true });
    expect(tutorActs({ verdict: { kind: "so-far", read: "3", parts: [] } })).toEqual({
      hint: true,
      next: false,
    });
  });

  it("gives Hint and the next task while a solved task is solved again and is not yet", () => {
    const again = { solved: true, verdict: { kind: "not-yet", read: "84", parts: [] } } as const;
    expect(tutorActs(again)).toEqual({ hint: true, next: true });
    expect(
      tutorActs({ solved: true, verdict: { kind: "correct", read: "85", parts: [] } }),
    ).toEqual({ hint: false, next: true });
  });
});

describe("the conversation on a task", () => {
  const tutor = (text: string, more: Partial<Turn> = {}): Turn => ({
    learner: false,
    text,
    line: true,
    ...more,
  });
  const mode = (on: boolean): Turn => tutor("", { mode: on ? "on" : "off" });

  it("keeps the tutor's words said again once, and every line of grown-up mode", () => {
    const said = withTurn([tutor("Look at the tens.")], tutor("Look at the tens."));
    expect(said).toHaveLength(1);
    const lines = [mode(true), mode(false), mode(true)].reduce<readonly Turn[]>(withTurn, said);
    expect(lines.map((turn) => turn.mode)).toEqual([undefined, "on", "off", "on"]);
    // Words after a line of the mode are a turn of their own, as they would be after a question.
    expect(withTurn(lines, tutor("Done."))).toHaveLength(5);
  });

  it("carries the grown-up's requests and the tutor's words, but no line of the mode", () => {
    const turns: readonly Turn[] = [
      tutor("What is ten and ten?"),
      mode(true),
      { learner: true, text: "Finish the solution", line: true, grown: true },
      tutor("Done: the solution goes on under the lines.", { grown: true }),
      mode(false),
    ];
    expect(turnsOf(turns)).toEqual([
      { learner: false, text: "What is ten and ten?" },
      { learner: true, text: "Finish the solution" },
      { learner: false, text: "Done: the solution goes on under the lines." },
    ]);
    // The last eight turns, the lines of the mode left out before they are counted.
    const many = Array.from({ length: 10 }, (_, i) => tutor(String(i)));
    expect(turnsOf([...many, mode(true), mode(false)]).map((turn) => turn.text)).toEqual([
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
    ]);
  });
});

describe("what the screen's controls cover of the sheet, for grown-up mode", () => {
  const sheet = { left: 0, top: 0, right: 1000, bottom: 800 };
  it("takes a tall control as a side, a short one as a band, the deepest of each", () => {
    const panel = { left: 640, top: 60, right: 990, bottom: 790 };
    const back = { left: 16, top: 16, right: 60, bottom: 60 };
    const nav = { left: 840, top: 12, right: 990, bottom: 70 };
    const row = { left: 300, top: 720, right: 700, bottom: 780 };
    expect(coverOf(sheet, [panel, back, nav, row])).toEqual({
      top: 70,
      right: 360,
      bottom: 80,
      left: 0,
    });
    expect(coverOf(sheet, [{ left: 0, top: 100, right: 120, bottom: 700 }])).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 120,
    });
  });

  it("takes a panel from below, as wide as the sheet, as the band at its foot, however tall", () => {
    const below = { left: 0, top: 392, right: 1000, bottom: 800 };
    expect(coverOf(sheet, [below])).toEqual({ top: 0, right: 0, bottom: 408, left: 0 });
  });

  it("counts nothing of a control beside the sheet, only the part of one that meets it", () => {
    const beside = { left: 1000, top: 0, right: 1400, bottom: 800 };
    const over = { left: 900, top: -50, right: 1300, bottom: 900 };
    expect(coverOf(sheet, [beside])).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(coverOf(sheet, [over])).toEqual({ top: 0, right: 100, bottom: 0, left: 0 });
  });
});

describe("the millimetres of a crop for grown-up mode", () => {
  it("counts a crop's pixels per millimetre of the page, its 1000 units the 210 mm of A4", () => {
    // 840 px over 400 units: 2.1 px a unit, 4.76… units a millimetre, 10 px.
    expect(pixelsPerMm({ width: 840, sheetBox: [0, 100, 300, 500] })).toBeCloseTo(10, 10);
    expect(pixelsPerMm({ width: 1568, sheetBox: [50, 0, 700, 1000] })).toBeCloseTo(7.4667, 4);
  });

  it("gives 0 for a crop that spans no width, or one past what the contract takes", () => {
    expect(pixelsPerMm({ width: 840, sheetBox: [0, 100, 300, 100] })).toBe(0);
    expect(pixelsPerMm({ width: 0, sheetBox: [0, 0, 300, 400] })).toBe(0);
    expect(pixelsPerMm({ width: 1568, sheetBox: [0, 0, 10, 2] })).toBe(0);
  });
});
