// A task of a module on the sheet, with no DOM: the options of its answer on its one slot, whether
// it asks for writing, whether its statement asks for one of "these", the option tapped as api takes it and as the attempt left it, what each
// option came to, the verdict of an option, the strokes as `SheetWork`, and the statement's pieces
// with the module's pictures.
import {
  type ItemVerdict,
  ItemVerdictSchema,
  LastAnswerSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import {
  answerOptionsOf,
  asksOfThese,
  choseOf,
  judgedOf,
  lastTryOf,
  optionVerdictOf,
  sheetWorkOf,
  shownOf,
  statementPiecesOf,
  tappedOf,
  triesOf,
  withVerdict,
  writesOn,
} from "./moduleTask.ts";

const FIVE = ["12", "9", "10", "13", "11"];

function item(init: MessageInitShape<typeof ItemVerdictSchema>): ItemVerdict {
  return create(ItemVerdictSchema, init);
}

const MONTHS: open.Task = {
  id: "months",
  statement: [
    { text: " Which month comes after November? " },
    { picture: "calendar.png", alt: "A calendar", width: 120 },
    { picture: "lost.png", alt: "A clock" },
    { picture: "decor.png" },
    { picture: "gone.png" },
    { text: "  " },
  ],
  canvas: { kind: "handwriting_sheet" },
  items: [
    { text: "Write it.", answer_slots: [{ binding: "anywhere" }] },
    { answer_slots: [{ binding: "choice", options: [" ", "October", "December"] }] },
  ],
};

describe("a task of a module on the sheet", () => {
  it("puts the options api gave on the task's one slot, bound choice or not", () => {
    const one = { ...MONTHS, items: [{ answer_slots: [{ binding: "anywhere" }] }] } as open.Task;
    expect(answerOptionsOf(one, FIVE)).toEqual({ item: 1, slot: 1, options: FIVE, bound: false });
    const chosen = { ...MONTHS, items: [MONTHS.items[1] as open.Item] };
    expect(answerOptionsOf(chosen, ["October", "December"])).toEqual({
      item: 1,
      slot: 1,
      options: ["October", "December"],
      bound: true,
    });
    // Where api says a tap is the answer, an option alone is, whatever the slot is bound to.
    expect(answerOptionsOf(one, FIVE, true)?.bound).toBe(true);
    expect(answerOptionsOf(one, ["10"], true)).toBeUndefined();
    expect(answerOptionsOf(one, ["10"])).toBeUndefined();
    expect(answerOptionsOf(one, [])).toBeUndefined();
    expect(answerOptionsOf(MONTHS, FIVE)).toBeUndefined();
    expect(
      answerOptionsOf({ ...MONTHS, items: [{ text: "x", answer_slots: [] }] }, FIVE),
    ).toBeUndefined();
  });

  it("asks for writing by a slot not bound choice", () => {
    expect(writesOn(MONTHS)).toBe(true);
    expect(writesOn({ ...MONTHS, items: [MONTHS.items[1] as open.Item] })).toBe(false);
  });

  it("gives the option tapped as SubmitWork takes it", () => {
    const options = { item: 2, slot: 1, options: ["October", "December"], bound: true };
    expect(tappedOf(options, 1)).toEqual([{ answerSlot: { item: 2, slot: 1 }, value: "December" }]);
    expect(tappedOf(options, undefined)).toEqual([]);
    expect(tappedOf(options, 7)).toEqual([]);
    expect(tappedOf(undefined, 0)).toEqual([]);
  });

  it("opens the options as the attempt's last submission left them", () => {
    const options = { item: 1, slot: 1, options: FIVE, bound: false };
    const answered = (value: string, verdict: string) => [
      item({ verdict, answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict, value }] }),
    ];
    expect(judgedOf(options, answered("12", "not_yet"))).toEqual({
      chosen: 0,
      optionVerdicts: ["not_yet", null, null, null, null],
    });
    expect(judgedOf(options, answered("10", "correct"))).toEqual({
      chosen: 2,
      optionVerdicts: [null, null, "correct", null, null],
    });
    expect(judgedOf(options, answered("13", "unreadable"))).toEqual({ chosen: 3 });
    expect(judgedOf(options, answered("14", "not_yet"))).toEqual({});
    expect(judgedOf(options, [])).toEqual({});
    expect(judgedOf(undefined, answered("12", "not_yet"))).toEqual({});
  });

  it("keeps what each option came to, the one tapped as its verdict says", () => {
    expect(optionVerdictOf("correct")).toBe("correct");
    expect(optionVerdictOf("not_yet")).toBe("not_yet");
    expect(optionVerdictOf("unreadable")).toBeNull();
    expect(optionVerdictOf(undefined)).toBeNull();
    expect(withVerdict(undefined, 3, 1, "not_yet")).toEqual([null, "not_yet", null]);
    expect(withVerdict(["not_yet", null, null], 3, 2, "correct")).toEqual([
      "not_yet",
      null,
      "correct",
    ]);
    expect(withVerdict(["not_yet"], 3, 0, null)).toEqual([null, null, null]);
  });

  it("says the option tapped on its verdict", () => {
    const read = { kind: "not-yet", read: "x", parts: [] } as const;
    expect(choseOf(read, "October")).toEqual({
      kind: "not-yet",
      read: "October",
      parts: [],
      chose: true,
    });
    expect(choseOf(read, undefined)).toBe(read);
    const nokey = { kind: "nokey" } as const;
    expect(choseOf(nokey, "October")).toBe(nokey);
  });

  it("sends the strokes alone as SheetWork, and nothing with no stroke", async () => {
    const strokes = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
    const work = { strokes } as unknown as Parameters<typeof sheetWorkOf>[0];
    const sent = await sheetWorkOf(work);
    expect(sent?.surface?.case).toBe("sheet");
    expect(sent?.surface?.value).toEqual({ crop: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) });
    expect(await sheetWorkOf(null)).toBeUndefined();
    expect(await sheetWorkOf({} as Parameters<typeof sheetWorkOf>[0])).toBeUndefined();
  });

  it("lays out the statement's paragraphs and pictures, a lost picture its words, then the items", async () => {
    const calendar = new Blob(["png"], { type: "image/png" });
    const asked: string[] = [];
    const pieces = await statementPiecesOf(MONTHS, async (path) => {
      asked.push(path);
      if (path === "calendar.png" || path === "decor.png") return calendar;
      throw new Error("missing");
    });
    expect(asked).toEqual(["calendar.png", "lost.png", "decor.png", "gone.png"]);
    expect(pieces).toEqual([
      { text: "Which month comes after November?" },
      { picture: calendar, width: 120 },
      { text: "A clock" },
      { picture: calendar },
      { text: "1. Write it." },
    ]);
    // A picture whose words name the options of the one slot in their order shows them.
    const showing = (alt: string, slots: number): open.Task => ({
      ...MONTHS,
      statement: [{ picture: "calendar.png", alt }],
      items: Array.from({ length: slots }, () => ({
        answer_slots: [{ binding: "choice" as const, options: ["A", "B", "C"] }],
      })),
    });
    const shows = async (alt: string, slots = 1) =>
      (await statementPiecesOf(showing(alt, slots), async () => calendar))[0];
    expect(await shows("(A) A cat. (B) A dog. (C) A cow.")).toEqual({
      picture: calendar,
      options: 3,
    });
    for (const [alt, slots] of [
      ["(A) A cat. (B) A dog.", 1],
      ["(B) A dog. (A) A cat. (C) A cow.", 1],
      ["A row of boxes, (A), (B) and (C).", 1],
      ["(A) A cat. (B) A dog. (C) A cow.", 2],
    ] as const) {
      expect(await shows(alt, slots)).toEqual({ picture: calendar });
    }
    // One item alone goes without a number, and one with no words of its own is no piece.
    const asking = (...texts: (string | undefined)[]): open.Task => ({
      ...MONTHS,
      statement: [],
      items: texts.map((text) => ({
        ...(text === undefined ? {} : { text }),
        answer_slots: [{ binding: "anywhere" }],
      })),
    });
    const media = async () => calendar;
    expect(await statementPiecesOf(asking(" Write it. "), media)).toEqual([{ text: "Write it." }]);
    expect(await statementPiecesOf(asking(undefined, " "), media)).toEqual([]);
  });
});

describe("a statement that asks for one of these", () => {
  const asks = (text: string, options: readonly string[] = FIVE) =>
    asksOfThese(
      { ...MONTHS, statement: [{ text }], items: [{ text: "Tap it.", answer_slots: [] }] },
      options,
    );

  it("is told by the question of each language alike", () => {
    for (const text of [
      "The lamp was off. Which of these can be the number of times she pressed it?",
      "Which of these numbers of red plates can she get after 2 moves?",
      "Лампа не горела. Какое из этих чисел может быть числом нажатий?",
      "Каким из этих чисел никогда не может быть число чашек?",
      "Какую из этих сумм он не может набрать?",
    ])
      expect(asks(text), text).toBe(true);
    // Of an item's question too.
    const task = { ...MONTHS, items: [{ text: "Which of these is it?", answer_slots: [] }] };
    expect(asksOfThese(task, FIVE)).toBe(true);
  });

  it("is not one that speaks of what it has told itself", () => {
    for (const text of [
      "Which number can she not get?",
      "How many masks have just one of these three things?",
      "She takes some of these cards. Which card is left?",
      "Someone asks which of these he likes. He is silent.",
      "Какое число получится?",
      "В скольких из этих чисел есть цифра 2?",
      "На какой картинке эти панели?",
    ])
      expect(asks(text), text).toBe(false);
  });

  it("is not one that names every option, each whole", () => {
    const text = "Which of these can be the number of bowls: 9, 10, 11, 12 or 13?";
    expect(asks(text)).toBe(false);
    expect(asks(text, ["1", "9", "10"])).toBe(true);
    expect(
      asks("Ann, Bo and Cy ran. Which of these children was first?", ["Bo", "Ann", "Cy"]),
    ).toBe(false);
  });
});

describe("the last answer of a task with options", () => {
  const options = { item: 1, slot: 1, options: FIVE, bound: false };
  const last = lastTryOf(
    create(LastAnswerSchema, { answerOptions: ["11", "10", "9", "13"], removedOption: "12" }),
  );

  it("is the options api left and the one it took out, and none with no options", () => {
    expect(last).toEqual({ options: ["11", "10", "9", "13"], removed: "12" });
    expect(lastTryOf(undefined)).toBeUndefined();
    expect(lastTryOf(create(LastAnswerSchema, {}))).toBeUndefined();
  });

  it("shows the options left, in their order, on the same slot", () => {
    expect(shownOf(options, last)).toEqual({ ...options, options: ["11", "10", "9", "13"] });
    expect(shownOf(options, undefined)).toBe(options);
    expect(shownOf(undefined, last)).toBeUndefined();
    expect(tappedOf(shownOf(options, last), 1)).toEqual([
      { answerSlot: { item: 1, slot: 1 }, value: "10" },
    ]);
  });

  it("draws the band blue while it stands, grey once the answers are used up", () => {
    const en = WORDS.en;
    expect(triesOf({}, en)).toBeUndefined();
    expect(triesOf({ lastAnswer: last }, en)).toEqual({
      state: "last",
      tries: 2,
      line: "One more try — the last one",
    });
    expect(triesOf({ lastAnswer: last, solved: true }, en)).toBeUndefined();
    expect(triesOf({ lastAnswer: last, usedUp: true }, en)).toEqual({
      state: "spent",
      tries: 2,
      line: "No tries left",
    });
    expect(triesOf({ usedUp: true }, WORDS.ru)).toEqual({
      state: "spent",
      tries: 1,
      line: "Попытки закончились",
    });
    // Taken away: closed as calmly, though a last answer stood, and solved before too.
    const away = { state: "spent", tries: 1, line: "This task is closed" };
    expect(triesOf({ stopped: true }, en)).toEqual(away);
    expect(triesOf({ lastAnswer: last, stopped: true }, en)).toEqual(away);
  });
});
