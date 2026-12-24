// The tutor's letter without the DOM: what stands once a writing came to an answer, an outcome or a
// failure — the letter written, AI closed, the own key's failure, a refusal that shuts Refresh, a
// request lost on its way —, whether Refresh may write, why it is shut and why no letter comes,
// the month and the line of who wrote it, the chips' tones, and the words a report of it sends, in
// English and in Russian.
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  GetPortraitLetterResponseSchema,
  LetterPieceSchema,
  PortraitLetterSchema,
  WritePortraitLetterResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code } from "@connectrpc/connect";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import {
  afterWriting,
  byLine,
  failedText,
  LetterOccasion,
  type LetterState,
  letterWords,
  monthText,
  newWriting,
  noAiText,
  noteReported,
  partsOf,
  refreshOpen,
  shutText,
  stateOf,
  type Written,
  wasReported,
} from "./letter.ts";

const en = WORDS.en;
const ru = WORDS.ru;
const NOW = new Date(2026, 11, 3, 12);
const TOMORROW_8 = new Date(2026, 11, 4, 8);
const LATER_8 = new Date(2026, 11, 6, 8);

const letter = (init: MessageInitShape<typeof PortraitLetterSchema> = {}) =>
  create(PortraitLetterSchema, {
    writtenAt: timestampFromDate(new Date("2026-12-01T10:00:00Z")),
    taskCount: 46,
    ...init,
  });

const OLD = letter({ hardSkill: "old" });
const NEW = letter({ hardSkill: "new" });

const answer = (init: MessageInitShape<typeof WritePortraitLetterResponseSchema>): Written => ({
  answer: create(WritePortraitLetterResponseSchema, init),
});

const STANDING: LetterState = { letter: OLD, due: false, closed: Cause.UNSPECIFIED };
const REFRESH = newWriting(LetterOccasion.REFRESH);

describe("what stands once a writing came to something", () => {
  it("reads the reading's letter, due, closed and the next family day", () => {
    const read = stateOf(
      create(GetPortraitLetterResponseSchema, {
        letter: OLD,
        closed: Cause.QUOTA,
        nextFamilyDay: timestampFromDate(TOMORROW_8),
      }),
    );
    expect(read).toEqual({
      letter: OLD,
      due: false,
      closed: Cause.QUOTA,
      nextFamilyDay: TOMORROW_8,
    });
    expect(refreshOpen(read)).toBe(false);
    expect(refreshOpen(STANDING)).toBe(true);
    expect(refreshOpen({ ...STANDING, due: true })).toBe(false);
    expect(refreshOpen({ due: false, closed: Cause.UNSPECIFIED })).toBe(false);
  });

  it("takes a letter written as the last, with no task after it", () => {
    const was = { ...STANDING, closed: Cause.QUOTA, nextFamilyDay: TOMORROW_8, due: true };
    expect(afterWriting(was, REFRESH, answer({ letter: NEW }))).toEqual({
      letter: NEW,
      due: false,
      closed: Cause.NO_NEW_TASKS,
    });
    // An answer with neither a letter nor an outcome changes nothing.
    expect(afterWriting(STANDING, REFRESH, answer({}))).toEqual(STANDING);
    // With no letter standing, it is a failure to try again, not shapes for good.
    const month = newWriting(LetterOccasion.MONTH);
    const none = afterWriting({ due: true, closed: Cause.UNSPECIFIED }, month, answer({}));
    expect(none.letter).toBeUndefined();
    expect(none.failed?.retry?.occasion).toBe(LetterOccasion.MONTH);
    expect(none.failed?.retry?.key).not.toBe(month.key);
    expect(failedText(none.failed ?? { occasion: month.occasion }, en)).toBe(
      "The tutor can't answer right now",
    );
  });

  it("shuts Refresh where an outcome closes AI, the last letter standing, with when it comes back", () => {
    const after = afterWriting(
      STANDING,
      REFRESH,
      answer({
        letter: OLD,
        outcome: { cause: Cause.QUOTA, nextFamilyDay: timestampFromDate(TOMORROW_8) },
      }),
    );
    expect(after).toEqual({
      letter: OLD,
      due: false,
      closed: Cause.QUOTA,
      nextFamilyDay: TOMORROW_8,
    });
    expect(
      afterWriting(STANDING, REFRESH, answer({ outcome: { cause: Cause.PLATFORM_LIMIT } })),
    ).toEqual({ letter: OLD, due: false, closed: Cause.PLATFORM_LIMIT });
  });

  it("says a failure of AI with Try again by a new key, and the own key's with none", () => {
    const failed = afterWriting(
      STANDING,
      REFRESH,
      answer({ letter: OLD, outcome: { cause: Cause.AI_FAILURE } }),
    );
    expect(failed.letter).toBe(OLD);
    expect(failed.closed).toBe(Cause.UNSPECIFIED);
    expect(failed.failed?.outcome?.cause).toBe(Cause.AI_FAILURE);
    expect(failed.failed?.retry?.occasion).toBe(LetterOccasion.REFRESH);
    expect(failed.failed?.retry?.key).not.toBe(REFRESH.key);
    expect(failedText(failed.failed ?? { occasion: REFRESH.occasion }, en)).toBe(
      "The tutor can't answer right now",
    );
    const refused = afterWriting(
      STANDING,
      REFRESH,
      answer({ outcome: { cause: Cause.KEY_REFUSED } }),
    );
    expect(refused.failed?.retry).toBeUndefined();
    expect(failedText(refused.failed ?? { occasion: REFRESH.occasion }, en)).toBe(
      "The AI service didn't accept your key",
    );
    // The platform's key refused is nobody's here to mend: a failure of AI, to try again.
    const platform = afterWriting(STANDING, REFRESH, {
      ...answer({ outcome: { cause: Cause.KEY_REFUSED } }),
      sent: { clockOffsetMinutes: 0 },
    } as Written);
    expect(platform.failed?.retry?.occasion).toBe(REFRESH.occasion);
    expect(failedText(platform.failed ?? { occasion: REFRESH.occasion }, en)).toBe(
      "The tutor can't answer right now",
    );
    const spent = afterWriting(
      STANDING,
      REFRESH,
      answer({ outcome: { cause: Cause.KEY_CHECKS_EXHAUSTED } }),
    );
    expect(spent.failed?.retry).toBeUndefined();
    // A cause the build does not know is a failure of AI.
    const unknown = afterWriting(STANDING, REFRESH, answer({ outcome: { cause: 999 as Cause } }));
    expect(unknown.failed?.outcome?.cause).toBe(Cause.AI_FAILURE);
  });

  it("repeats a request lost on its way by its key, and asks anew after a refusal", () => {
    const month = newWriting(LetterOccasion.MONTH);
    const was: LetterState = { due: true, closed: Cause.UNSPECIFIED };
    const lost = afterWriting(was, month, { failure: { kind: "offline" } });
    expect(lost.failed?.retry).toBe(month);
    expect(lost.due).toBe(true);
    expect(failedText(lost.failed ?? { occasion: month.occasion }, en)).toBe("No connection");
    const other = afterWriting(was, month, {
      failure: {
        kind: "refused",
        cause: Cause.KEY_NOT_FOR_PROFILE,
        data: { case: undefined },
        code: Code.FailedPrecondition,
      },
    });
    expect(other.failed?.retry?.key).not.toBe(month.key);
    expect(failedText({ occasion: month.occasion }, en)).toBe("The tutor can't answer right now");
  });

  it("shuts Refresh by a refusal that is a cause of closed, and forgets a failure before", () => {
    const was: LetterState = {
      ...STANDING,
      failed: { occasion: LetterOccasion.REFRESH, failure: { kind: "offline" } },
    };
    for (const cause of [Cause.NO_NEW_TASKS, Cause.LETTER_TODAY, Cause.NO_PORTRAIT]) {
      expect(
        afterWriting(was, REFRESH, {
          failure: {
            kind: "refused",
            cause,
            data: { case: undefined },
            code: Code.FailedPrecondition,
          },
        }),
      ).toEqual({ letter: OLD, due: false, closed: cause });
    }
  });
});

describe("the words a report of the letter sends", () => {
  const piece = (text: string, skill?: string) =>
    create(LetterPieceSchema, {
      text,
      ...(skill === undefined ? {} : { name: { case: "skill", value: skill } }),
    });
  const book = (n: number) => ({
    moduleId: "m",
    title: `Book ${n}`,
    author: `Writer ${n}`,
    why: `Why ${n}.`,
  });

  it("are its paragraphs, a chip's words too, and the books it shows, each in lines of its own, none of the screen's", () => {
    const shown = letter({
      paragraphs: [
        { pieces: [piece("Logic"), piece(" holds.")] },
        { pieces: [piece("The hardest place is "), piece("Thirds", "m/skill/t"), piece(".")] },
      ],
      books: [book(1), book(2), book(3), book(4)],
    });
    expect(letterWords(shown)).toBe(
      [
        "Logic holds.",
        "The hardest place is Thirds.",
        "Book 1 — Writer 1\nWhy 1.",
        "Book 2 — Writer 2\nWhy 2.",
        "Book 3 — Writer 3\nWhy 3.",
      ].join("\n\n"),
    );
    expect(letterWords(letter({ paragraphs: [{ pieces: [piece("Один.")] }] }))).toBe("Один.");
  });

  it("mark a letter reported by its profile and when it was written, or by its words where it says not", () => {
    const first = letter({ writtenAt: timestampFromDate(new Date("2026-11-02T10:00:00Z")) });
    const next = letter({ writtenAt: timestampFromDate(new Date("2026-11-03T10:00:00Z")) });
    noteReported("r1", first);
    expect(wasReported("r1", first)).toBe(true);
    expect(wasReported("r1", next)).toBe(false);
    expect(wasReported("r2", first)).toBe(false);
    const undated = (text: string) =>
      create(PortraitLetterSchema, { paragraphs: [{ pieces: [piece(text)] }] });
    noteReported("r1", undated("One."));
    expect(wasReported("r1", undated("One."))).toBe(true);
    expect(wasReported("r1", undated("Two."))).toBe(false);
  });

  it("hold at most 8000 code points, a letter outside the basic plane counted as one", () => {
    const long = letter({ paragraphs: [{ pieces: [piece("𝟙".repeat(9000))] }] });
    const said = letterWords(long);
    expect([...said]).toHaveLength(8000);
    expect(said.length).toBe(16000);
  });
});

describe("the letter's words", () => {
  it("says why Refresh is shut, by the cause, and nothing where it does not know it", () => {
    const shut = (closed: Cause, nextFamilyDay?: Date) =>
      shutText({ ...STANDING, closed, ...(nextFamilyDay ? { nextFamilyDay } : {}) }, en, NOW);
    expect(shut(Cause.NO_NEW_TASKS)).toBe(
      "No new tasks since this letter: Refresh opens once a new task is done",
    );
    expect(shut(Cause.QUOTA, TOMORROW_8)).toMatch(
      /^Today's tutor time is used up: Refresh opens tomorrow at 8:00\sAM$/,
    );
    expect(shut(Cause.QUOTA, LATER_8)).toMatch(/Refresh opens on December 6 at 8:00\sAM$/);
    expect(shut(Cause.QUOTA)).toBe(
      "Today's tutor time is used up: Refresh opens once it comes back",
    );
    expect(shut(Cause.NO_CONSENT)).toBe("A grown-up's consent is needed first");
    expect(shut(Cause.UNSPECIFIED)).toBeUndefined();
    expect(shut(999 as Cause)).toBeUndefined();
    expect(shutText({ ...STANDING, closed: Cause.NO_PORTRAIT }, ru, NOW)).toBe(
      "Обновить можно, когда за 4 недели будет 10 задач",
    );
  });

  it("says why no letter comes while AI is closed, after what the letter is", () => {
    const none = (closed: Cause, nextFamilyDay?: Date) =>
      noAiText({ due: false, closed, ...(nextFamilyDay ? { nextFamilyDay } : {}) }, en, NOW);
    const what =
      "The tutor writes this letter with AI once a month, from the tasks of the last 28 days.";
    expect(none(Cause.QUOTA, TOMORROW_8)).toMatch(/comes back, tomorrow at 8:00\sAM\.$/);
    expect(none(Cause.QUOTA)).toBe(
      `${what} Today's tutor time is used up: the letter is written when the portrait is opened after it comes back.`,
    );
    expect(none(Cause.PLATFORM_LIMIT)).toContain("closed on the platform for now");
    expect(none(999 as Cause)).toBe(what);
  });

  it("names the month and the line of who wrote it, in the screen's language", () => {
    const at = new Date("2026-12-15T12:00:00Z");
    expect(monthText(at, "UTC", en)).toBe("December");
    expect(monthText(at, "UTC", ru)).toBe("декабрь");
    // The first of the month in UTC is still November in New York.
    expect(monthText(new Date("2026-12-01T02:00:00Z"), "America/New_York", en)).toBe("November");
    expect(byLine(letter(), "UTC", en)).toBe(
      "Written by AI on December 1, from 46 tasks · may be wrong — ",
    );
    expect(byLine(letter({ taskCount: 21 }), "UTC", ru)).toBe(
      "Написано ИИ 1 декабря по 21 задаче · может ошибаться — ",
    );
    expect(byLine(letter({ taskCount: 46 }), "UTC", ru)).toBe(
      "Написано ИИ 1 декабря по 46 задачам · может ошибаться — ",
    );
  });

  it("tones each chip: an area, the hardest place, a skill mastered or due, any other", () => {
    const pieces = [
      { text: "Logic", name: { case: "area" as const, value: "logic" } },
      { text: " and " },
      { text: "A", name: { case: "skill" as const, value: "m/skill/a" } },
      { text: "B", name: { case: "skill" as const, value: "m/skill/b" } },
      { text: "C", name: { case: "skill" as const, value: "m/skill/c" } },
      { text: "D", name: { case: "skill" as const, value: "m/skill/d" } },
    ].map((init) => create(LetterPieceSchema, init));
    const states = {
      "m/skill/a": "mastered",
      "m/skill/b": "time-to-review",
      "m/skill/c": "in-progress",
    } as const;
    const parts = partsOf(pieces, "m/skill/d", (skill) => states[skill as keyof typeof states]);
    expect(
      parts.map((part) => (part.kind === "words" ? part.text : `${part.text}:${part.tone}`)),
    ).toEqual(["Logic:area", " and ", "A:ok", "B:ok", "C:plain", "D:hard"]);
  });
});
