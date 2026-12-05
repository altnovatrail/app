// The tab Progress of the cognitive map, as the mockup's `cog-progress`: how the map grew week by
// week. Its history, `GetMapHistory` (history.ts), is read the first time the tab opens and kept
// while the tab is not shown, for the profile it was read for; a change of the goal reads it again,
// for since when each item has stood in the goal, and so does Try again. Three cards: the week bar —
// Play by week, Pause while it plays, a week back and forward, the slider over the weeks of the
// history with their numbers, and what the week gave, "+N this week" and the skills' names, or
// "Nothing new this week", by `weekCounts` of skill-map —; the chart "Skills mastered" at the
// week chosen, the area chosen in the accent (ProgressChart.tsx); and the map of the week chosen,
// <novatrail-skill-week> of skill-map, whose row pressed chooses the area the chart draws. Play
// steps a week every 0.8 s from the week chosen — from the first where the last is chosen — and
// stops at the last; a tap on Pause, the slider, a week back or forward or an area's row pauses it
// where it is, and so does leaving the tab. The weeks step with no transition of app's own: the
// map of a week holds its cells still under reduced motion. On the phone the week bar comes first,
// a card with the week's title, then the chart, then the rows; from 600 the map and the chart side
// by side, the week bar under them; each layout puts its parts in the order it shows them. While
// the history is worked out, the cards stand, their buttons taking no press, and what the read
// brings is a shape — the rows' initials and names, from the map, stand —; a failure says so in
// their place with Try again; a profile younger than a week, whose history is its current week
// alone, has "No history yet" and "Open Skills".
import "./jsx.ts";
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { AreaCounts } from "@altnovatrail/skill-map/mosaic-counts";
import { weekCounts } from "@altnovatrail/skill-map/mosaic-counts";
import type { AreaSelectEvent, NovatrailSkillWeek } from "@altnovatrail/skill-map/week";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { useNarrow } from "../app/narrow.ts";
import { Sk } from "../app/Skeleton.tsx";
import { dateTimeFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { areaTitle, goalArea, initials, itemKey } from "./goal.ts";
import { hasHistory, type MapHistory, readMapHistory } from "./history.ts";
import { ProgressChart } from "./ProgressChart.tsx";
import type { CognitiveMap } from "./read.ts";

/** How long Play stays on a week before the next. */
export const PLAY_STEP_MS = 800;

/** The week chosen, as the week bar shows it. */
interface WeekShown {
  /** Its place in the history, from 0. */
  readonly index: number;
  /** How many weeks the history has. */
  readonly count: number;
  /** "Week from {date}", the current week "— now". */
  readonly title: string;
  /** Its Monday, in the screen's language. */
  readonly date: string;
  /** The skills mastered in it by full ID, or null for the history's first week, which has none. */
  readonly gained: readonly string[] | null;
}

/** "Play by week" or "Pause", its icon beside its words, which are its name. */
function PlayButton({
  playing,
  busy,
  onPress,
}: {
  readonly playing: boolean;
  readonly busy: boolean;
  readonly onPress: () => void;
}) {
  const { words } = useLanguage();
  return (
    <button
      type="button"
      className="nt-prog-play"
      aria-disabled={busy ? "true" : undefined}
      onClick={busy ? undefined : onPress}
    >
      <Icon value={playing ? "pause" : "play-week"} chosen />
      {words.text(playing ? "cognitive.pause" : "cognitive.play")}
    </button>
  );
}

/** What the week gave: "+N this week", or that it gave nothing; none for the first week. */
function Gain({ week }: { readonly week: WeekShown }) {
  const { words } = useLanguage();
  if (week.gained === null) return null;
  return (
    <span className="nt-prog-gain" data-none={week.gained.length === 0 ? "" : undefined}>
      {week.gained.length === 0
        ? words.text("cognitive.week-quiet")
        : words.text("cognitive.week-gain", { count: week.gained.length })}
    </span>
  );
}

/** The names of the skills the week gave, two lines at most, three on the phone. */
function Names({ week, title }: { readonly week: WeekShown; readonly title: TitleOf }) {
  if (week.gained === null || week.gained.length === 0) return null;
  return <p className="nt-prog-names">{week.gained.map(title).join(", ")}</p>;
}

/** A skill's title by its full ID, else the last part of the ID. */
type TitleOf = (skill: string) => string;

/**
 * The week bar: on the phone a card with the week's title and what it gave over its buttons; from
 * 600 its buttons, the slider and what the week gave in one row.
 */
function WeekBar({
  narrow,
  week,
  title,
  playing,
  onPlay,
  onWeek,
}: {
  readonly narrow: boolean;
  /** None while the history is worked out. */
  readonly week: WeekShown | undefined;
  readonly title: TitleOf;
  readonly playing: boolean;
  readonly onPlay: () => void;
  readonly onWeek: (index: number) => void;
}) {
  const { words } = useLanguage();
  const slider = useId();
  const busy = week === undefined;
  const first = busy || week.index === 0;
  const last = busy || week.index === week.count - 1;
  return (
    <section className="nt-prog-card nt-prog-bar" aria-label={words.text("cognitive.week-bar")}>
      {narrow ? (
        <>
          <div className="nt-prog-bar-head">
            {busy ? (
              <>
                <span className="nt-prog-title">
                  <Sk width="62%" height="0.9375rem" />
                </span>
                <Sk width="5.5rem" height="1.375rem" radius="0.6875rem" />
              </>
            ) : (
              <>
                <h2 className="nt-prog-title">{week.title}</h2>
                <Gain week={week} />
              </>
            )}
          </div>
          {busy ? (
            <Sk width="70%" height="0.75rem" className="nt-prog-sk-names" />
          ) : (
            <Names week={week} title={title} />
          )}
        </>
      ) : null}
      <div className="nt-prog-bar-row">
        <PlayButton playing={playing} busy={busy} onPress={onPlay} />
        <IconButton
          value="week-back"
          className="nt-prog-step nt-prog-back"
          aria-disabled={first ? "true" : undefined}
          onClick={first ? undefined : () => onWeek(week.index - 1)}
        />
        <IconButton
          value="week-forward"
          className="nt-prog-step"
          aria-disabled={last ? "true" : undefined}
          onClick={last ? undefined : () => onWeek(week.index + 1)}
        />
        <div className="nt-prog-slider">
          {busy ? (
            <>
              <span className="nt-prog-sk-label">
                <Sk width="6rem" height="0.75rem" />
              </span>
              <span className="nt-prog-sk-range">
                <Sk width="100%" height="0.375rem" radius="0.1875rem" />
              </span>
              <span className="nt-prog-sk-ticks">
                <Sk width="100%" height="0.5625rem" />
              </span>
            </>
          ) : (
            <>
              <label htmlFor={slider}>
                {words.text("cognitive.week-of", { n: week.index + 1, count: week.count })}
              </label>
              <input
                id={slider}
                className="nt-prog-range"
                type="range"
                min={1}
                max={week.count}
                step={1}
                value={week.index + 1}
                aria-valuetext={words.text("cognitive.week-text", {
                  n: week.index + 1,
                  count: week.count,
                  date: week.date,
                })}
                onChange={(event) => onWeek(Number(event.currentTarget.value) - 1)}
              />
              <div className="nt-prog-ticks" aria-hidden="true">
                {Array.from({ length: week.count }, (_, n) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a week's number is its place.
                  <span key={n}>{n + 1}</span>
                ))}
              </div>
            </>
          )}
        </div>
        {narrow ? null : (
          <div className="nt-prog-bar-gain">
            {busy ? (
              <>
                <Sk width="6rem" height="1.5rem" radius="0.75rem" />
                <Sk width="80%" height="0.75rem" className="nt-prog-sk-names" />
              </>
            ) : (
              <>
                <Gain week={week} />
                <Names week={week} title={title} />
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * The areas' rows while the history is worked out, as the map of a week draws them: each its
 * initial, or the goal's star, and its title, from the map; its count and as many cells as the map
 * has a shape.
 */
function RowsLoading({
  areas,
  goal,
  area: chosen,
}: {
  readonly areas: readonly AreaCounts[];
  /** The goal's area, whose row has the star. */
  readonly goal: string | null;
  /** The area the chart draws, whose row is pressed. */
  readonly area: string | null;
}) {
  const { language } = useLanguage();
  const titles = areas.map((area) => areaTitle(area.code, language));
  const marks = initials(titles);
  return (
    <ul className="nt-prog-rows" aria-hidden="true">
      {areas.map((area, n) => (
        <li key={area.code} className="nt-prog-row" data-on={area.code === chosen ? "" : undefined}>
          <span className="nt-prog-row-top">
            <span className="nt-prog-ini" data-goal={area.code === goal ? "" : undefined}>
              {area.code === goal ? "★" : marks[n]}
            </span>
            <span className="nt-prog-words">
              <span className="nt-prog-name">{titles[n]}</span>
              <span className="nt-prog-count">
                <Sk width="5.5rem" height="0.6875rem" />
              </span>
            </span>
          </span>
          <span className="nt-prog-cells">
            {Array.from({ length: area.graded + area.byCriteria + area.notAssessed }, (_, cell) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the shapes never move.
              <Sk key={cell} className="nt-prog-cell" height="var(--nt-prog-cell)" />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A card in place of the three: why there is no history, or that it was not read. */
function Card({
  label,
  labelledBy,
  children,
  failed = false,
}: {
  readonly label?: string;
  readonly labelledBy?: string;
  readonly children: ReactNode;
  readonly failed?: boolean;
}) {
  return (
    <section
      className={failed ? "nt-prog-card nt-prog-empty nt-prog-fail" : "nt-prog-card nt-prog-empty"}
      aria-label={label}
      aria-labelledby={labelledBy}
    >
      {children}
    </section>
  );
}

/** A profile younger than a week: no history yet, and the way to Skills. */
function NoHistory({ onSkills }: { readonly onSkills: () => void }) {
  const { words } = useLanguage();
  const title = useId();
  return (
    <Card labelledBy={title}>
      <span className="nt-cog-empty-icon" aria-hidden="true">
        <svg
          className="nt-cog-empty-svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 19h16" />
          <path d="M7 15v1M12 11v5M17 7v9" />
        </svg>
      </span>
      <h2 id={title} className="nt-prog-title">
        {words.text("cognitive.history-none-title")}
      </h2>
      <p className="nt-cog-empty-text">{words.text("cognitive.history-none-text")}</p>
      <button type="button" className="nt-cog-open" onClick={onSkills}>
        {words.text("cognitive.history-open")}
      </button>
    </Card>
  );
}

export interface ProgressTabProps {
  readonly profileId: string;
  /** The goal for the tutor as the screen draws it: the areas' numbers on the rows. */
  readonly goal: readonly GoalItem[];
  /** The map read, whose modules the map of a week draws. */
  readonly map: CognitiveMap;
  /** The map's areas, in its order, for the rows' shapes while the history is read. */
  readonly areas: readonly AreaCounts[];
  /** A skill's title by its full ID. */
  readonly titleOf: (skill: string) => string | undefined;
  /** Whether the tab is the one shown: Play stops when it is not. */
  readonly shown: boolean;
  /** Open Skills: the tab Skills. */
  readonly onSkills: () => void;
}

/** The tab Progress: the history read, its week bar, the chart's card and the map of the week. */
export function ProgressTab({
  profileId,
  goal,
  map,
  areas,
  titleOf,
  shown,
  onSkills,
}: ProgressTabProps) {
  const { language, words } = useLanguage();
  const narrow = useNarrow();
  // The goal changed reads the history again: since when each of its items has stood in it.
  const goalKey = goal.map(itemKey).join(" ");
  const read = useRequest(
    // biome-ignore lint/correctness/useExhaustiveDependencies: a new goal asks the same again.
    useCallback((api: Api) => readMapHistory(api, profileId), [profileId, goalKey]),
  );
  const history = read.status === "done" ? read.value : undefined;

  // The week chosen, with the history it was chosen in: a new read shows its last week.
  const [chosen, setChosen] = useState<{ readonly on: MapHistory; readonly index: number }>();
  const [playing, setPlaying] = useState(false);
  // The area the chart draws: the row pressed, else the first.
  const [picked, setPicked] = useState<string | null>(null);
  const area =
    picked !== null && areas.some((each) => each.code === picked)
      ? picked
      : (areas[0]?.code ?? null);
  // The element marks a row on its own press, and React sets the property only when its own value
  // changes: a press the tab does not take would leave the element on another area than the chart's.
  const element = useRef<NovatrailSkillWeek>(null);
  useLayoutEffect(() => {
    const week = element.current;
    if (week !== null && week.area !== area) week.area = area;
  });

  const codes = useMemo(() => areas.map((each) => each.code), [areas]);
  const weeks = history?.answer.weeks ?? [];
  const index =
    history === undefined
      ? 0
      : chosen?.on === history
        ? Math.min(chosen.index, weeks.length - 1)
        : weeks.length - 1;

  const choose = useCallback(
    (next: number) => {
      if (history === undefined) return;
      setChosen({ on: history, index: Math.max(0, Math.min(weeks.length - 1, next)) });
    },
    [history, weeks.length],
  );

  // Play: a week each step, from the one chosen, till the last, where it stops; not while the tab
  // is not shown.
  useEffect(() => {
    if (!playing || !shown || history === undefined) return;
    if (index >= weeks.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setChosen({ on: history, index: index + 1 }), PLAY_STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, shown, index, history, weeks.length]);

  // Leaving the tab, or a new read, pauses it.
  useEffect(() => {
    if (!shown || history === undefined) setPlaying(false);
  }, [shown, history]);

  const week = useMemo((): WeekShown | undefined => {
    const drawn = weeks[index];
    if (history === undefined || drawn === undefined) return undefined;
    const previous = index > 0 ? (weeks[index - 1] ?? null) : null;
    const counts = weekCounts(map.modules, drawn, previous, goalArea(goal), history.at);
    const begins = drawn.beginsAt === undefined ? history.at : timestampDate(drawn.beginsAt);
    const date = dateTimeFormat(language, {
      day: "numeric",
      month: "long",
      timeZone: history.zone,
    }).format(begins);
    return {
      index,
      count: weeks.length,
      title: words.text(index === weeks.length - 1 ? "cognitive.week-now" : "cognitive.week-from", {
        date,
      }),
      date,
      gained: counts.gained,
    };
  }, [history, weeks, index, map.modules, goal, language, words]);

  const title = useCallback(
    (skill: string) => titleOf(skill) ?? skill.slice(skill.lastIndexOf("/") + 1),
    [titleOf],
  );

  if (read.status === "failed") {
    return (
      <div className="nt-prog">
        <Card label={words.text("cognitive.history")} failed>
          <ReadFailure failure={read.failure} onRetry={read.retry} />
        </Card>
      </div>
    );
  }
  if (history !== undefined && !hasHistory(history)) {
    return (
      <div className="nt-prog">
        <NoHistory onSkills={onSkills} />
      </div>
    );
  }

  const busy = week === undefined;
  const drawn = busy ? undefined : weeks[index];
  const bar = (
    <WeekBar
      key="bar"
      narrow={narrow}
      week={week}
      title={title}
      playing={playing}
      onPlay={() => {
        if (playing) {
          setPlaying(false);
          return;
        }
        if (index >= weeks.length - 1) choose(0);
        setPlaying(true);
      }}
      onWeek={(next) => {
        setPlaying(false);
        choose(next);
      }}
    />
  );
  const mapCard = (
    <WeekMap
      key="map"
      narrow={narrow}
      title={week?.title}
      areas={areas}
      goal={goalArea(goal)}
      area={area}
      element={
        drawn === undefined ? undefined : (
          <novatrail-skill-week
            ref={element}
            lang={language}
            modules={map.modules}
            week={drawn}
            previousWeek={index > 0 ? (weeks[index - 1] ?? null) : null}
            goal={goalArea(goal)}
            area={area}
            onareaselect={(event: AreaSelectEvent) => {
              setPlaying(false);
              setPicked(event.detail.area);
            }}
          />
        )
      }
    />
  );
  const chart = (
    <ProgressChart
      key="chart"
      history={busy ? undefined : history}
      index={index}
      area={area}
      areas={codes}
      modules={map.modules}
      goal={goal}
    />
  );
  return (
    <div className="nt-prog" aria-busy={busy ? "true" : undefined}>
      {busy ? (
        <span role="status" className="nt-hidden-label">
          {words.text("cognitive.history-loading")}
        </span>
      ) : null}
      {narrow ? [bar, chart, mapCard] : [mapCard, chart, bar]}
    </div>
  );
}

/**
 * The map of the week's card: its title — the week's from 600, while it is worked out a shape read
 * out as the map in the week chosen; on the phone what a row does — over the element, or the rows'
 * shapes.
 */
function WeekMap({
  narrow,
  title,
  areas,
  goal,
  area,
  element,
}: {
  readonly narrow: boolean;
  readonly title: string | undefined;
  readonly areas: readonly AreaCounts[];
  readonly goal: string | null;
  readonly area: string | null;
  readonly element: ReactNode;
}) {
  const { words } = useLanguage();
  const heading = useId();
  return (
    <section className="nt-prog-card nt-prog-map" aria-labelledby={heading}>
      <div className="nt-prog-map-head">
        <h2 id={heading} className="nt-prog-title">
          {narrow ? (
            words.text("cognitive.week-areas")
          ) : title === undefined ? (
            <>
              <span className="nt-hidden-label">{words.text("cognitive.week-map")}</span>
              <Sk width="15rem" height="0.9375rem" />
            </>
          ) : (
            title
          )}
        </h2>
      </div>
      {element ?? <RowsLoading areas={areas} goal={goal} area={area} />}
    </section>
  );
}
