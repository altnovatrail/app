// The indicators of the tab Portrait as the learner's screen reads and words them: `GetIndicators`
// by the learner's action, in the device's time zone with the map's fallback to "UTC", and the five
// indicators it gives over its window of 28 days, or fewer while the profile is younger — the skills
// mastered, right at the first try, needed a hint, practice, and due for review —, each its value,
// its sparkline over the weeks of the history and its change over the month from `previous`. Where
// `previous` is absent, the profile was created inside the window: no change, but the days it counts
// from. A share of no attempts is no number: it says there were no tasks. No streak, norm,
// reminder, ranking or comparison with anyone. No DOM.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type {
  GetIndicatorsResponse,
  IndicatorCounts,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { Api } from "../api/client.ts";
import { dateTimeFormat, percentText } from "../i18n/intl.ts";
import type { Words } from "../i18n/words.ts";
import { deviceZone, FALLBACK_ZONE, inZone } from "./read.ts";

/** The indicators read: the answer, the zone its days are told by, and the moment of the read. */
export interface Indicators {
  readonly answer: GetIndicatorsResponse;
  readonly zone: string;
  /** The device's time of the read, the last day of the window. */
  readonly at: Date;
}

/** The indicators of a profile, for its learner, in the zone given. */
export async function readIndicators(
  api: Api,
  profileId: string,
  zone: string = deviceZone(),
): Promise<Indicators> {
  const { answer, zone: answered } = await inZone(zone, (timeZone) =>
    api.progress.getIndicators({ profileId, action: Action.LEARNING, timeZone }),
  );
  return { answer, zone: answered, at: new Date() };
}

/**
 * The days of practice a week: the days of a window of a week or more scaled to seven, rounded, and
 * at least one once a day was practised; in a window shorter than a week, the days themselves, this
 * week's.
 */
export function practiceDays(
  windowDays: number,
  days: number,
): { readonly count: number; readonly thisWeek: boolean } {
  if (windowDays < 7) return { count: Math.max(0, days), thisWeek: true };
  if (days <= 0) return { count: 0, thisWeek: false };
  return { count: Math.max(1, Math.round((days * 7) / windowDays)), thisWeek: false };
}

/** The minutes a day on the days practised, rounded; none without a day of practice. */
export function minutesADay(days: number, minutes: number): number | undefined {
  return days > 0 ? Math.round(Math.max(0, minutes) / days) : undefined;
}

/** The attempts right at the first try, in whole percent of those answered; none without one. */
export function firstTryPercent(counts: IndicatorCounts): number | undefined {
  return counts.answeredAttempts > 0
    ? Math.round((counts.firstTryAttempts * 100) / counts.answeredAttempts)
    : undefined;
}

/**
 * The attempts that needed a hint, "1 in N": one in the attempts answered per hint, rounded; with
 * no hint, none in all those answered; nothing without an attempt answered.
 */
export function hintRate(
  counts: IndicatorCounts,
): { readonly hinted: 0 | 1; readonly of: number } | undefined {
  const answered = counts.answeredAttempts;
  if (answered <= 0) return undefined;
  if (counts.hintedAttempts <= 0) return { hinted: 0, of: answered };
  return { hinted: 1, of: Math.max(1, Math.round(answered / counts.hintedAttempts)) };
}

const DAY_MS = 86_400_000;

/** Whole weeks from a moment to another, at least one. */
export function weeksSince(at: Date, then: Date): number {
  return Math.max(1, Math.floor((at.getTime() - then.getTime()) / (7 * DAY_MS)));
}

/**
 * The first day of the window, the day the profile was created on while it is younger than the
 * window: the day of `at` in the zone less the window's days but one, as noon in UTC, to be told in
 * "UTC". A zone the browser does not know tells the day in UTC.
 */
export function windowFirstDay(at: Date, zone: string, windowDays: number): Date {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(at);
  } catch {
    return windowFirstDay(at, FALLBACK_ZONE, windowDays);
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((each) => each.type === type)?.value);
  return new Date(
    Date.UTC(part("year"), part("month") - 1, part("day") - Math.max(0, windowDays - 1), 12),
  );
}

/** The box of a sparkline, as the mockup draws it: 64 by 26, two in from each side. */
const SPARK = { left: 2, width: 60, bottom: 24, height: 20 } as const;

/**
 * A sparkline's path over the weeks, the oldest first, in the box of 64 by 26: each week's value
 * from the bottom by its share of the highest. A week with no value breaks the line, and a week
 * alone between such is a dot, a line of no length its round cap draws; a history of one week has
 * none.
 */
export function sparkline(values: readonly (number | undefined)[]): string | undefined {
  if (values.length < 2) return undefined;
  const top = Math.max(0, ...values.filter((value) => value !== undefined));
  const parts: string[] = [];
  // The points of the piece of line under way.
  let piece: string[] = [];
  const close = () => {
    const [first] = piece;
    if (first !== undefined)
      parts.push(`M${first} L${piece.length > 1 ? piece.slice(1).join(" L") : first}`);
    piece = [];
  };
  values.forEach((value, at) => {
    if (value === undefined) {
      close();
      return;
    }
    const x = SPARK.left + (at * SPARK.width) / (values.length - 1);
    const y = SPARK.bottom - (top > 0 ? (value / top) * SPARK.height : 0);
    piece.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  });
  close();
  return parts.length === 0 ? undefined : parts.join(" ");
}

/** A change written with its sign: "+4", "−2", "+0". */
function signed(change: number): string {
  return change < 0 ? `−${-change}` : `+${change}`;
}

/** The indicators, in their order. */
export type Kind = "mastered" | "first-try" | "hint" | "practice" | "due";

/** How a change reads: for the better, as it was or a fact, or of what is due. */
export type Tone = "up" | "flat" | "due";

/** An indicator as the tab draws it. */
export interface Tile {
  readonly kind: Kind;
  readonly name: string;
  /** Its value, large: "23", "74%", "1", "4", "5", or "—" where there were no tasks. */
  readonly value: string;
  /** The words after it, smaller: "of 63", "in 5 tasks", "days a week", "skills"; or none. */
  readonly unit: string;
  /** Its change over the month, or what it counts since, or of practice the minutes; or none. */
  readonly line: string;
  readonly tone: Tone;
  /** The sparkline's path, none for a history of one week. */
  readonly spark: string | undefined;
  /** The whole of it as one phrase, for a screen reader. */
  readonly said: string;
}

/** The value of no share: there were no tasks. */
const NONE = "—";

/**
 * The five indicators of the read, worded: `graded` is the skills of the map that can be mastered,
 * as its line of counts has them.
 */
export function portraitTiles(read: Indicators, graded: number, words: Words): Tile[] {
  const { answer } = read;
  const language = words.language;
  const current = answer.current;
  const previous = answer.previous;
  const weeks = answer.weeks;
  const windowDays = answer.windowDays;
  // No previous: the window began with the profile, and each says what it counts since.
  const since =
    windowDays < 7
      ? words.text("cognitive.ind-first-week")
      : words.text("cognitive.ind-since", {
          date: dateTimeFormat(language, {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(windowFirstDay(read.at, read.zone, windowDays)),
        });
  const noTasks = words.text("cognitive.ind-no-tasks");

  const tile = (
    kind: Kind,
    value: string,
    unit: string,
    line: string,
    tone: Tone,
    values: readonly (number | undefined)[],
  ): Tile => {
    const name = words.text(`cognitive.ind-${kind}`);
    // A share of no attempt says its line alone: its dash is no word.
    const whole = value === NONE ? line : unit === "" ? value : `${value} ${unit}`;
    return {
      kind,
      name,
      value,
      unit,
      line,
      tone,
      spark: sparkline(values),
      said:
        line === "" || value === NONE
          ? words.text("cognitive.ind-said-alone", { name, value: whole })
          : words.text("cognitive.ind-said", { name, value: whole, line }),
    };
  };

  const mastered = current?.mastered ?? 0;
  const gained = previous === undefined ? undefined : mastered - previous.mastered;

  const share = current === undefined ? undefined : firstTryPercent(current);
  const shareBefore = previous === undefined ? undefined : firstTryPercent(previous);
  const points = share === undefined || shareBefore === undefined ? undefined : share - shareBefore;

  const rate = current === undefined ? undefined : hintRate(current);
  const rateBefore = previous === undefined ? undefined : hintRate(previous);
  // Fewer hints than a month before, as the two read, is for the better.
  const fewer =
    rate !== undefined &&
    rateBefore !== undefined &&
    rate.hinted / rate.of < rateBefore.hinted / rateBefore.of;

  const days = practiceDays(windowDays, current?.practiceDays ?? 0);
  const minutes = minutesADay(current?.practiceDays ?? 0, current?.practiceMinutes ?? 0);

  const due = current?.dueForReview ?? 0;
  const longest = answer.longestDuePracticedAt;

  return [
    tile(
      "mastered",
      String(mastered),
      words.text("cognitive.ind-of", { graded }),
      gained === undefined ? since : words.text("cognitive.ind-change", { change: signed(gained) }),
      gained !== undefined && gained > 0 ? "up" : "flat",
      weeks.map((week) => week.mastered),
    ),
    tile(
      "first-try",
      share === undefined ? NONE : percentText(language, share),
      "",
      share === undefined
        ? noTasks
        : previous === undefined
          ? since
          : points === undefined
            ? ""
            : words.text("cognitive.ind-points", {
                count: Math.abs(points),
                change: signed(points),
              }),
      points !== undefined && points > 0 ? "up" : "flat",
      weeks.map((week) =>
        week.answeredAttempts > 0 ? week.firstTryAttempts / week.answeredAttempts : undefined,
      ),
    ),
    tile(
      "hint",
      rate === undefined ? NONE : String(rate.hinted),
      rate === undefined ? "" : words.text("cognitive.ind-in-tasks", { count: rate.of }),
      rate === undefined
        ? noTasks
        : previous === undefined
          ? since
          : rateBefore === undefined
            ? ""
            : words.text("cognitive.ind-was", {
                hinted: rateBefore.hinted,
                of: rateBefore.of,
              }),
      fewer ? "up" : "flat",
      weeks.map((week) =>
        week.answeredAttempts > 0 ? week.hintedAttempts / week.answeredAttempts : undefined,
      ),
    ),
    tile(
      "practice",
      String(days.count),
      words.text(days.thisWeek ? "cognitive.ind-days-now" : "cognitive.ind-days-week", {
        count: days.count,
      }),
      minutes === undefined ? "" : words.text("cognitive.ind-minutes", { count: minutes }),
      "flat",
      weeks.map((week) => week.practiceDays),
    ),
    tile(
      "due",
      String(due),
      words.text("cognitive.ind-skills", { count: due }),
      due === 0
        ? words.text("cognitive.ind-none-due")
        : longest === undefined
          ? previous === undefined
            ? since
            : ""
          : words.text("cognitive.ind-longest", {
              count: weeksSince(read.at, timestampDate(longest)),
            }),
      due > 0 && longest !== undefined ? "due" : "flat",
      weeks.map((week) => week.dueForReview),
    ),
  ];
}
