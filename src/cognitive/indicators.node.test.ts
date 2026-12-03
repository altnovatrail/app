// The indicators of Portrait without the DOM: the days of practice a week by the window, the
// minutes a day on the days practised, the share right at the first try and its change in points,
// "1 in N" with a hint, the change over the month or what a profile younger than the window counts
// since, the longest due in weeks, the sparklines by week — none for one week —, a share of no
// attempts with no number, and the words in English and in Russian.
import {
  GetIndicatorsResponseSchema,
  type IndicatorCounts,
  IndicatorCountsSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import {
  firstTryPercent,
  hintRate,
  type Indicators,
  minutesADay,
  portraitTiles,
  practiceDays,
  sparkline,
  weeksSince,
  windowFirstDay,
} from "./indicators.ts";

const NOW = new Date("2026-12-03T12:00:00Z");
const DAY_MS = 86_400_000;

const counts = (init: MessageInitShape<typeof IndicatorCountsSchema>): IndicatorCounts =>
  create(IndicatorCountsSchema, init);

function read(
  init: MessageInitShape<typeof GetIndicatorsResponseSchema>,
  zone = "UTC",
): Indicators {
  return { answer: create(GetIndicatorsResponseSchema, init), zone, at: NOW };
}

const CURRENT = {
  mastered: 23,
  dueForReview: 5,
  answeredAttempts: 50,
  firstTryAttempts: 37,
  hintedAttempts: 10,
  practiceDays: 16,
  practiceMinutes: 400,
};
const PREVIOUS = {
  mastered: 19,
  dueForReview: 3,
  answeredAttempts: 50,
  firstTryAttempts: 33,
  hintedAttempts: 12,
  practiceDays: 14,
  practiceMinutes: 330,
};
const WEEK = { ...CURRENT, answeredAttempts: 10, firstTryAttempts: 7, hintedAttempts: 2 };

/** The tiles' value, words and line, in their order. */
const shown = (tiles: ReturnType<typeof portraitTiles>) =>
  tiles.map((tile) => [tile.value, tile.unit, tile.line, tile.tone]);

describe("the days of practice a week", () => {
  it("are the days scaled from the window to seven, rounded", () => {
    expect(practiceDays(28, 16)).toEqual({ count: 4, thisWeek: false });
    expect(practiceDays(17, 8)).toEqual({ count: 3, thisWeek: false });
    expect(practiceDays(17, 13)).toEqual({ count: 5, thisWeek: false });
    expect(practiceDays(7, 7)).toEqual({ count: 7, thisWeek: false });
  });

  it("are at least one once a day was practised, and none with no day", () => {
    expect(practiceDays(28, 1)).toEqual({ count: 1, thisWeek: false });
    expect(practiceDays(28, 0)).toEqual({ count: 0, thisWeek: false });
  });

  it("are the days themselves, this week's, in a window shorter than a week", () => {
    expect(practiceDays(3, 3)).toEqual({ count: 3, thisWeek: true });
    expect(practiceDays(1, 0)).toEqual({ count: 0, thisWeek: true });
    expect(practiceDays(0, 0)).toEqual({ count: 0, thisWeek: true });
  });
});

describe("the minutes a day", () => {
  it("are the minutes over the days practised, rounded, and none with no day", () => {
    expect(minutesADay(16, 400)).toBe(25);
    expect(minutesADay(8, 176)).toBe(22);
    expect(minutesADay(3, 10)).toBe(3);
    expect(minutesADay(0, 0)).toBeUndefined();
    expect(minutesADay(0, 12)).toBeUndefined();
  });
});

describe("the shares of the attempts", () => {
  it("right at the first try in whole percent, none of no attempt", () => {
    expect(firstTryPercent(counts(CURRENT))).toBe(74);
    expect(firstTryPercent(counts({ answeredAttempts: 3, firstTryAttempts: 2 }))).toBe(67);
    expect(firstTryPercent(counts({}))).toBeUndefined();
  });

  it("with a hint as 1 in N, rounded; 0 in all with none; none of no attempt", () => {
    expect(hintRate(counts(CURRENT))).toEqual({ hinted: 1, of: 5 });
    expect(hintRate(counts(PREVIOUS))).toEqual({ hinted: 1, of: 4 });
    expect(hintRate(counts({ answeredAttempts: 28, hintedAttempts: 7 }))).toEqual({
      hinted: 1,
      of: 4,
    });
    expect(hintRate(counts({ answeredAttempts: 3, hintedAttempts: 3 }))).toEqual({
      hinted: 1,
      of: 1,
    });
    expect(hintRate(counts({ answeredAttempts: 12 }))).toEqual({ hinted: 0, of: 12 });
    expect(hintRate(counts({}))).toBeUndefined();
  });
});

describe("the days and weeks", () => {
  it("tells the window's first day by the zone of the read", () => {
    expect(windowFirstDay(NOW, "UTC", 17).toISOString()).toBe("2026-11-17T12:00:00.000Z");
    // Late on 3 December in UTC is already 4 December in Kiritimati.
    const late = new Date("2026-12-03T23:00:00Z");
    expect(windowFirstDay(late, "Pacific/Kiritimati", 17).toISOString()).toBe(
      "2026-11-18T12:00:00.000Z",
    );
    expect(windowFirstDay(late, "UTC", 1).toISOString()).toBe("2026-12-03T12:00:00.000Z");
  });

  it("tells it in UTC where the browser does not know the zone", () => {
    expect(windowFirstDay(NOW, "Nowhere/Atlantis", 17).toISOString()).toBe(
      "2026-11-17T12:00:00.000Z",
    );
  });

  it("counts whole weeks since, at least one", () => {
    expect(weeksSince(NOW, new Date(NOW.getTime() - 44 * DAY_MS))).toBe(6);
    expect(weeksSince(NOW, new Date(NOW.getTime() - 16 * DAY_MS))).toBe(2);
    expect(weeksSince(NOW, new Date(NOW.getTime() - 2 * DAY_MS))).toBe(1);
  });
});

describe("the sparkline", () => {
  it("runs over the weeks in the box of 64 by 26, each from the bottom by its share of the top", () => {
    expect(sparkline([0, 2, 4])).toBe("M2.0 24.0 L32.0 14.0 L62.0 4.0");
    expect(sparkline([0, 0])).toBe("M2.0 24.0 L62.0 24.0");
  });

  it("breaks where a week has no value, and is none for one week", () => {
    expect(sparkline([1, undefined, 1, 1])).toBe("M2.0 4.0 L2.0 4.0 M42.0 4.0 L62.0 4.0");
    expect(sparkline([undefined, undefined, 2])).toBe("M62.0 4.0 L62.0 4.0");
    expect(sparkline([undefined, undefined])).toBeUndefined();
    expect(sparkline([5])).toBeUndefined();
    expect(sparkline([])).toBeUndefined();
  });
});

describe("the five indicators", () => {
  it("give each its value, its change over the month and its sparkline", () => {
    const tiles = portraitTiles(
      read({
        windowDays: 28,
        current: CURRENT,
        previous: PREVIOUS,
        weeks: [WEEK, WEEK, WEEK],
        longestDuePracticedAt: timestampFromDate(new Date(NOW.getTime() - 44 * DAY_MS)),
      }),
      63,
      WORDS.en,
    );
    expect(shown(tiles)).toEqual([
      ["23", "of 63", "+4 this month", "up"],
      ["74%", "", "+8 points this month", "up"],
      ["1", "in 5 tasks", "was 1 in 4", "up"],
      ["4", "days a week", "about 25 minutes a day", "flat"],
      ["5", "skills", "the longest for 6 weeks", "due"],
    ]);
    expect(tiles.map((tile) => tile.said)).toEqual([
      "Skills mastered: 23 of 63, +4 this month",
      "Right at the first try: 74%, +8 points this month",
      "Needed a hint: 1 in 5 tasks, was 1 in 4",
      "Practice: 4 days a week, about 25 minutes a day",
      "Due for review: 5 skills, the longest for 6 weeks",
    ]);
    expect(tiles.every((tile) => tile.spark?.startsWith("M2.0 "))).toBe(true);
  });

  it("say a change for the worse or none in grey, its sign and its point", () => {
    // A share of hints a little lower that reads the same, 1 in 5, is no change for the better.
    const alike = portraitTiles(
      read({
        windowDays: 28,
        current: CURRENT,
        previous: { ...PREVIOUS, answeredAttempts: 58, hintedAttempts: 12 },
      }),
      63,
      WORDS.en,
    );
    expect(shown(alike)[2]).toEqual(["1", "in 5 tasks", "was 1 in 5", "flat"]);
    const tiles = portraitTiles(
      read({
        windowDays: 28,
        current: { ...CURRENT, mastered: 18, firstTryAttempts: 32, hintedAttempts: 13 },
        previous: { ...PREVIOUS, firstTryAttempts: 33 },
      }),
      63,
      WORDS.en,
    );
    expect(shown(tiles).slice(0, 3)).toEqual([
      ["18", "of 63", "−1 this month", "flat"],
      ["64%", "", "−2 points this month", "flat"],
      ["1", "in 4 tasks", "was 1 in 4", "flat"],
    ]);
    const same = portraitTiles(
      read({ windowDays: 28, current: { ...CURRENT, mastered: 19 }, previous: PREVIOUS }),
      63,
      WORDS.en,
    );
    expect(same[0]?.line).toBe("+0 this month");
  });

  it("say what a profile of 17 days counts since, with no change over a month", () => {
    const tiles = portraitTiles(
      read({
        windowDays: 17,
        current: {
          ...CURRENT,
          answeredAttempts: 28,
          firstTryAttempts: 20,
          hintedAttempts: 7,
          practiceDays: 8,
          practiceMinutes: 176,
        },
        weeks: [WEEK, WEEK, WEEK],
        longestDuePracticedAt: timestampFromDate(new Date(NOW.getTime() - 16 * DAY_MS)),
      }),
      63,
      WORDS.en,
    );
    expect(shown(tiles)).toEqual([
      ["23", "of 63", "since November 17", "flat"],
      ["71%", "", "since November 17", "flat"],
      ["1", "in 4 tasks", "since November 17", "flat"],
      ["3", "days a week", "about 22 minutes a day", "flat"],
      ["5", "skills", "the longest for 2 weeks", "due"],
    ]);
  });

  it("give a profile younger than a week its days this week, no sparkline and nothing due", () => {
    const tiles = portraitTiles(
      read({
        windowDays: 3,
        current: {
          mastered: 3,
          answeredAttempts: 6,
          firstTryAttempts: 4,
          hintedAttempts: 2,
          practiceDays: 3,
          practiceMinutes: 60,
        },
        weeks: [WEEK],
      }),
      63,
      WORDS.en,
    );
    expect(shown(tiles)).toEqual([
      ["3", "of 63", "in the first week", "flat"],
      ["67%", "", "in the first week", "flat"],
      ["1", "in 3 tasks", "in the first week", "flat"],
      ["3", "days this week", "about 20 minutes a day", "flat"],
      ["0", "skills", "none due yet", "flat"],
    ]);
    expect(tiles.map((tile) => tile.spark)).toEqual(Array(5).fill(undefined));
  });

  it("give no number of no attempt, and no NaN where every count is zero", () => {
    const tiles = portraitTiles(
      read({ windowDays: 28, current: {}, previous: {}, weeks: [{}, {}] }),
      0,
      WORDS.en,
    );
    expect(shown(tiles)).toEqual([
      ["0", "of 0", "+0 this month", "flat"],
      ["—", "", "no tasks yet", "flat"],
      ["—", "", "no tasks yet", "flat"],
      ["0", "days a week", "", "flat"],
      ["0", "skills", "none due yet", "flat"],
    ]);
    expect(tiles[3]?.said).toBe("Practice: 0 days a week");
    expect(tiles[1]?.said).toBe("Right at the first try: no tasks yet");
    expect(JSON.stringify(tiles)).not.toMatch(/NaN|Infinity|undefined/);
    // Weeks with no attempts have no share: no line is drawn of them.
    expect(tiles[1]?.spark).toBeUndefined();
    expect(tiles[0]?.spark).toBe("M2.0 24.0 L62.0 24.0");
  });

  it("give no change where the month before had no attempt", () => {
    const tiles = portraitTiles(
      read({ windowDays: 28, current: CURRENT, previous: { mastered: 19 } }),
      63,
      WORDS.en,
    );
    expect(tiles[1]?.line).toBe("");
    expect(tiles[2]?.line).toBe("");
    expect(tiles[2]?.said).toBe("Needed a hint: 1 in 5 tasks");
  });

  it("are worded in Russian, the forms of a number by Russian's rules", () => {
    const full = portraitTiles(
      read({
        windowDays: 28,
        current: CURRENT,
        previous: PREVIOUS,
        longestDuePracticedAt: timestampFromDate(new Date(NOW.getTime() - 44 * DAY_MS)),
      }),
      63,
      WORDS.ru,
    );
    expect(shown(full).map(([value, unit, line]) => [value, unit, line])).toEqual([
      ["23", "из 63", "+4 за месяц"],
      ["74 %", "", "+8 пунктов за месяц"],
      ["1", "из 5 задач", "было 1 из 4"],
      ["4", "дня в неделю", "около 25 минут в день"],
      ["5", "навыков", "дольше всех — 6 недель"],
    ]);
    const young = portraitTiles(
      read({
        windowDays: 17,
        current: {
          ...CURRENT,
          dueForReview: 1,
          firstTryAttempts: 37,
          hintedAttempts: 2,
          practiceDays: 1,
          practiceMinutes: 21,
        },
        longestDuePracticedAt: timestampFromDate(new Date(NOW.getTime() - 9 * DAY_MS)),
      }),
      63,
      WORDS.ru,
    );
    expect(shown(young).map(([value, unit, line]) => [value, unit, line])).toEqual([
      ["23", "из 63", "с 17 ноября"],
      ["74 %", "", "с 17 ноября"],
      ["1", "из 25 задач", "с 17 ноября"],
      ["1", "день в неделю", "около 21 минуты в день"],
      ["1", "навык", "дольше всех — 1 неделя"],
    ]);
    const fresh = portraitTiles(
      read({ windowDays: 2, current: { practiceDays: 2, practiceMinutes: 4 } }),
      63,
      WORDS.ru,
    );
    expect(fresh[3]?.unit).toBe("дня на этой неделе");
    expect(fresh[3]?.line).toBe("около 2 минут в день");
    expect(fresh[4]?.line).toBe("пока нечего повторять");
    expect(fresh[0]?.line).toBe("в первую неделю");
    expect(fresh[1]?.line).toBe("пока без задач");
  });
});
