// The tab Portrait of the cognitive map, as the mockup's `cog-portrait`: five indicators over the
// window of the last 28 days, and under them, for the letter's adult reader alone, the tutor's
// letter (PortraitLetter.tsx); nothing under them for anyone else. Its indicators, `GetIndicators`
// (indicators.ts), are read the first time the tab opens and kept while the tab is not shown, for
// the profile they were read for; Try again reads them again. Each indicator is its name, its value,
// a sparkline over the weeks of the history — none for a history of one week — and its change over
// the month, what it counts since where the profile is younger than the window, or of practice the
// minutes a day; a screen reader hears each as one phrase, the sparkline a picture of no words of
// its own. From 600 they stand as many to a row as fit, all five on the iPad; on the phone two to a
// row, the first across. While they are read, their names stand and the rest is shapes; a failure
// says so in one card as large as their rows, with Try again. The learner sees them, a child too:
// no streak, norm, reminder, ranking or comparison.
import { useCallback } from "react";
import { useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { type Kind, portraitTiles, readIndicators, type Tile } from "./indicators.ts";
import { PortraitLetter, type PortraitLetterProps } from "./PortraitLetter.tsx";

/** The indicators in their order. */
const KINDS: readonly Kind[] = ["mastered", "first-try", "hint", "practice", "due"];

/** The shapes' widths of each indicator's value and change while they are read, as the mockup's. */
const SHAPES: Readonly<Record<Kind, { readonly value: string; readonly line: string }>> = {
  mastered: { value: "58%", line: "62%" },
  "first-try": { value: "44%", line: "80%" },
  hint: { value: "64%", line: "52%" },
  practice: { value: "78%", line: "88%" },
  due: { value: "60%", line: "76%" },
};

/** An indicator: its name, its value and sparkline, its change; read out as one phrase. */
function Indicator({ tile }: { readonly tile: Tile }) {
  return (
    <li className="nt-port-tile" data-kind={tile.kind}>
      <span className="nt-hidden-label">{tile.said}</span>
      <span className="nt-port-name" aria-hidden="true">
        {tile.name}
      </span>
      <span className="nt-port-row" aria-hidden="true">
        <span className="nt-port-value">
          {tile.value}
          {tile.unit === "" ? null : <span className="nt-port-unit"> {tile.unit}</span>}
        </span>
        <svg className="nt-port-spark" viewBox="0 0 64 26" aria-hidden="true">
          {tile.spark === undefined ? null : (
            <path
              d={tile.spark}
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </span>
      <span className="nt-port-line" data-tone={tile.tone} aria-hidden="true">
        {tile.line}
      </span>
    </li>
  );
}

/** An indicator while it is read: its name, and shapes where its value, sparkline and change will be. */
function IndicatorLoading({ kind }: { readonly kind: Kind }) {
  const { words } = useLanguage();
  const shape = SHAPES[kind];
  return (
    <li className="nt-port-tile" data-kind={kind}>
      <span className="nt-port-name">{words.text(`cognitive.ind-${kind}`)}</span>
      <span className="nt-port-row" aria-hidden="true">
        <span className="nt-port-value">
          <Sk width={shape.value} height="var(--nt-port-sk)" className="nt-port-sk-value" />
        </span>
        <Sk className="nt-port-spark" height="var(--nt-port-spark-h)" />
      </span>
      <span className="nt-port-line" aria-hidden="true">
        <Sk width={shape.line} height="0.6875rem" className="nt-port-sk-line" />
      </span>
    </li>
  );
}

export interface PortraitTabProps {
  readonly profileId: string;
  /** The skills of the map that can be mastered, as its line of counts has them. */
  readonly graded: number;
  /** The letter, where the profile's learner is its adult reader; none for anyone else. */
  readonly letter?: PortraitLetterProps | undefined;
}

/** The tab Portrait: the indicators read, or their shapes, or their failure. */
export function PortraitTab({ profileId, graded, letter }: PortraitTabProps) {
  const { words } = useLanguage();
  const read = useRequest(useCallback((api: Api) => readIndicators(api, profileId), [profileId]));
  const label = words.text("cognitive.portrait");

  // One frame for every state, so that the letter under the indicators stays as it is while they
  // are read, fail or come.
  return (
    <div className="nt-port" aria-busy={read.status === "loading" ? "true" : undefined}>
      <span role="status" className="nt-hidden-label">
        {read.status === "loading" ? words.text("cognitive.portrait-loading") : ""}
      </span>
      {read.status === "failed" ? (
        <div className="nt-port-tiles nt-port-failed">
          {KINDS.map((kind) => (
            <span key={kind} className="nt-port-tile" aria-hidden="true" />
          ))}
          <section className="nt-port-fail nt-prog-fail" aria-label={label}>
            <ReadFailure failure={read.failure} onRetry={read.retry} />
          </section>
        </div>
      ) : (
        <ul className="nt-port-tiles" aria-label={label}>
          {read.status === "loading"
            ? KINDS.map((kind) => <IndicatorLoading key={kind} kind={kind} />)
            : portraitTiles(read.value, graded, words).map((tile) => (
                <Indicator key={tile.kind} tile={tile} />
              ))}
        </ul>
      )}
      {letter === undefined ? null : <PortraitLetter key={letter.profileId} {...letter} />}
    </div>
  );
}
