// The chart "Skills mastered" of the tab Progress, as the mockup's `cog-progress` draws it: the
// skills mastered at the end of each week of the history — the whole map's line in the ink, the
// line of the area chosen in the accent over it, the other areas' lines grey under both —, each
// week an item of the goal was set in dashed with the items' numbers on one mark, the week chosen
// dashed with a dot on each of the two lines, the counts up its side and some weeks' Mondays under
// it; its key over it; under it the week's counts and, when the goal's first item is an area, what
// the goal did. The counts are skill-map's `weekCounts`, the rule of the map of a week (chart.ts).
// The plot's weeks run across the width it has, its counts down a height that runs with the width
// from the phone's to the iPad's, so that nothing moves as the week or the area changes; the lines
// are one SVG stretched over the plot, their strokes kept by `vector-effect`. A screen reader reads
// the plot as an image named for what it shows — its weeks, where each line starts and ends, the
// goal's marks and the week chosen —, and the week's counts in the line under it. While the
// history is worked out, the title and the key stand, the rest are shapes.
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { MosaicModule } from "@altnovatrail/skill-map/mosaic-counts";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import { type CSSProperties, Fragment, useId, useMemo } from "react";
import { Sk } from "../app/Skeleton.tsx";
import { dateTimeFormat, listFormat, numberFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";
import {
  axisWeeks,
  type ChartWeek,
  chartWeeks,
  type GoalEffect,
  type GoalMark,
  goalEffect,
  goalMarks,
  scale,
} from "./chart.ts";
import { areaTitle } from "./goal.ts";
import type { MapHistory } from "./history.ts";

export interface ProgressChartProps {
  /** The history read, or none while it is worked out. */
  readonly history: MapHistory | undefined;
  /** The week chosen, its place in the history. */
  readonly index: number;
  /** The area chosen, whose line is in the accent; null for a map with no area. */
  readonly area: string | null;
  /** The map's areas in the map's order, whose lines are drawn. */
  readonly areas: readonly string[];
  /** The map's modules, which the counts are of. */
  readonly modules: readonly MosaicModule[];
  /** The goal as the screen draws it: while the history is read, a shape for what it did. */
  readonly goal: readonly GoalItem[];
}

/** The x of a week of `count`, a share of the plot's width in percent. */
const across = (week: number, count: number) => `${((week / (count - 1)) * 100).toFixed(3)}%`;

/** A count's height on the plot, a share of its band, which CSS turns into its place. */
const up = (count: number, top: number): CSSProperties =>
  ({ "--nt-prog-v": (count / top).toFixed(5) }) as CSSProperties;

/** A line through the counts of the weeks, in the lines' box of 1000 by 1000. */
function path(counts: readonly number[], top: number): string {
  return counts
    .map((count, week) => {
      const x = ((week / (counts.length - 1)) * 1000).toFixed(1);
      const y = (1000 - (count / top) * 1000).toFixed(1);
      return `${week === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

/** A signed count: "+4", "+0", "−1". */
const signed = (language: Language, count: number) =>
  numberFormat(language, { signDisplay: "always" }).format(count);

/** What the goal's first item did, in words. */
function effectText(
  effect: GoalEffect,
  words: Words,
  language: Language,
  dayOf: (date: Date) => string,
  weekDay: (week: number) => string,
): string {
  const area = areaTitle(effect.area, language);
  if (effect.kind === "now") return words.text("cognitive.goal-now", { area });
  if (effect.kind === "long") {
    return words.text("cognitive.goal-long", {
      area,
      date: dayOf(effect.at),
      gained: signed(language, effect.gained),
      count: Math.abs(effect.gained),
      weeks: words.text("cognitive.goal-weeks", { count: effect.weeks }),
    });
  }
  const since = words.text("cognitive.goal-since", {
    area,
    date: weekDay(effect.week),
    gained: signed(language, effect.gained),
    count: Math.abs(effect.gained),
  });
  if (effect.weeksBefore === 0) return since;
  return `${since} ${words.text("cognitive.goal-before", {
    count: effect.weeksBefore,
    before: signed(language, effect.before),
  })}`;
}

/** The chart's card: its title, its key, the plot, and the week's counts and the goal's under it. */
export function ProgressChart({ history, index, area, areas, modules, goal }: ProgressChartProps) {
  const { language, words } = useLanguage();
  const title = useId();
  const counts = useMemo(
    () =>
      history === undefined
        ? undefined
        : chartWeeks(modules, history.answer.weeks, goal, history.at),
    [history, modules, goal],
  );
  const marks = useMemo(
    () =>
      history === undefined ? undefined : goalMarks(history.answer.weeks, history.answer.goalItems),
    [history],
  );
  const others = areas.filter((each) => each !== area);
  const first = goal[0]?.item;
  const areaName = area === null ? undefined : areaTitle(area, language);
  return (
    <section className="nt-prog-card nt-prog-chart" aria-labelledby={title}>
      <h2 id={title} className="nt-prog-title">
        {words.text("cognitive.chart")}
      </h2>
      <div className="nt-prog-key" aria-hidden="true">
        <span className="nt-prog-key-item">
          <i className="nt-prog-swatch" data-line="all" />
          {words.text("cognitive.chart-all")}
        </span>
        {areaName === undefined ? null : (
          <span className="nt-prog-key-item">
            <i className="nt-prog-swatch" data-line="area" />
            {areaName}
          </span>
        )}
        {others.length === 0 ? null : (
          <span className="nt-prog-key-item">
            <i className="nt-prog-swatch" data-line="other" />
            {words.text("cognitive.chart-others")}
          </span>
        )}
        {(marks === undefined ? goal.length : marks.length) === 0 ? null : (
          <span className="nt-prog-key-item">
            <i className="nt-prog-swatch" data-line="goal" />
            {words.text("cognitive.chart-goal-set")}
          </span>
        )}
      </div>
      {history === undefined || counts === undefined || marks === undefined ? (
        <>
          <div className="nt-prog-plot" aria-hidden="true">
            <Sk className="nt-prog-sk-plot" height="auto" radius="0.625rem" />
          </div>
          <div className="nt-prog-sum" aria-hidden="true">
            <Sk width="100%" height="0.8125rem" className="nt-prog-sk-line" />
            <Sk width="58%" height="0.8125rem" className="nt-prog-sk-line" />
          </div>
          {first?.case === "area" && areas.includes(first.value) ? (
            <Sk
              width="100%"
              height="clamp(3.625rem, -1.99vw + 81.76px, 4.625rem)"
              radius="0.75rem"
              className="nt-prog-sk-effect"
            />
          ) : null}
        </>
      ) : (
        <Drawn
          history={history}
          counts={counts}
          marks={marks}
          index={Math.min(index, counts.length - 1)}
          area={area}
          areaName={areaName}
          others={others}
        />
      )}
    </section>
  );
}

/** The plot and the lines under it, of a history read. */
function Drawn({
  history,
  counts,
  marks,
  index,
  area,
  areaName,
  others,
}: {
  readonly history: MapHistory;
  readonly counts: readonly ChartWeek[];
  readonly marks: readonly GoalMark[];
  readonly index: number;
  readonly area: string | null;
  readonly areaName: string | undefined;
  readonly others: readonly string[];
}) {
  const { language, words } = useLanguage();
  const { weeks, goalItems } = history.answer;
  const count = counts.length;
  const { top, step } = scale(counts);
  const effect = goalEffect(counts, weeks, goalItems);
  const of = (code: string) => counts.map((week) => week.areas.get(code) ?? 0);
  const all = counts.map((week) => week.mastered);
  const chosen = area === null ? undefined : of(area);
  const week = counts[index] as ChartWeek;

  const number = numberFormat(language);
  const day = dateTimeFormat(language, { day: "numeric", month: "long", timeZone: history.zone });
  const short = dateTimeFormat(language, {
    day: "numeric",
    month: "short",
    timeZone: history.zone,
  });
  const begins = (at: number) => {
    const drawn = weeks[at]?.beginsAt;
    return drawn === undefined ? history.at : timestampDate(drawn);
  };
  const weekDay = (at: number) => day.format(begins(at));
  // A moment of another year than the current week's, in the history's zone, is told with its year.
  const year = dateTimeFormat(language, { year: "numeric", timeZone: history.zone });
  const dayOf = (date: Date) =>
    dateTimeFormat(language, {
      day: "numeric",
      month: "long",
      timeZone: history.zone,
      ...(year.format(date) === year.format(begins(count - 1)) ? {} : { year: "numeric" }),
    }).format(date);

  const span = {
    first: weekDay(0),
    last: weekDay(count - 1),
    from: number.format(all[0] ?? 0),
    to: number.format(all[count - 1] ?? 0),
  };
  const lines = [
    chosen === undefined || areaName === undefined
      ? words.text("cognitive.chart-span-all", span)
      : words.text("cognitive.chart-span", {
          ...span,
          area: areaName,
          areaFrom: number.format(chosen[0] ?? 0),
          areaTo: number.format(chosen[count - 1] ?? 0),
        }),
    ...marks.map((mark) =>
      words.text("cognitive.chart-goals", {
        count: mark.items.length,
        items: listFormat(language, { type: "conjunction" }).format(mark.items.map(String)),
        date: weekDay(mark.week),
      }),
    ),
    words.text("cognitive.chart-chosen", { date: weekDay(index) }),
  ];

  return (
    <>
      <div className="nt-prog-plot" role="img" aria-label={lines.join(" ")}>
        {Array.from({ length: top / step + 1 }, (_, at) => at * step).map((value) => (
          <Fragment key={value}>
            <span className="nt-prog-grid" style={up(value, top)} />
            <span className="nt-prog-yl" style={up(value, top)}>
              {number.format(value)}
            </span>
          </Fragment>
        ))}
        <div className="nt-prog-plot-in">
          {axisWeeks(count).map((at) => (
            <span key={at} className="nt-prog-xl" style={{ left: across(at, count) }}>
              {short.format(begins(at))}
            </span>
          ))}
          {marks.map((mark) => (
            <Fragment key={mark.week}>
              <span className="nt-prog-vline" style={{ left: across(mark.week, count) }} />
              <span className="nt-prog-mark" style={{ left: across(mark.week, count) }}>
                {mark.items.join(" ")}
              </span>
            </Fragment>
          ))}
          <span className="nt-prog-vline nt-prog-cursor" style={{ left: across(index, count) }} />
          <svg
            className="nt-prog-lines"
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            {others.map((code) => (
              <path key={code} className="nt-prog-line" data-line="other" d={path(of(code), top)} />
            ))}
            <path className="nt-prog-line" data-line="all" d={path(all, top)} />
            {chosen === undefined ? null : (
              <path className="nt-prog-line" data-line="area" d={path(chosen, top)} />
            )}
          </svg>
          <span
            className="nt-prog-dot"
            data-line="all"
            style={{ left: across(index, count), ...up(week.mastered, top) }}
          />
          {chosen === undefined ? null : (
            <span
              className="nt-prog-dot"
              data-line="area"
              style={{ left: across(index, count), ...up(chosen[index] ?? 0, top) }}
            />
          )}
        </div>
      </div>
      <p className="nt-prog-sum">
        {chosen === undefined || areaName === undefined
          ? words.text("cognitive.chart-week-all", {
              mastered: number.format(week.mastered),
              count: week.graded,
            })
          : words.text("cognitive.chart-week", {
              mastered: number.format(week.mastered),
              count: week.graded,
              area: areaName,
              inArea: number.format(chosen[index] ?? 0),
            })}
      </p>
      {effect === null ? null : (
        <p className="nt-prog-effect">{effectText(effect, words, language, dayOf, weekDay)}</p>
      )}
    </>
  );
}
