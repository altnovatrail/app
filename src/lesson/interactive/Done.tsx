// What a lesson that goes by stages gives at its end, as the mockup's `signs-end`: the end over the
// whole screen, straight after Box — "Lesson complete" and the stages ticked on the sky, the
// technique rising out of the box with what it does, and Back to Home. Beside it, two cards that
// stand elsewhere: the module's box of techniques, `lessons-box`, behind Techniques on the page
// of its lessons — the technique of each lesson passed, each with its picture —; and the grown-up's
// card of a lesson, `signs-adult`, in the place of its stages — its parts in a fixed order with the
// class's signals, and the module's memo behind a link.

import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { BELOW_BAR } from "../../app/hang.ts";
import { Icon } from "../../app/Icon.tsx";
import { PopOver } from "../../app/PopOver.tsx";
import { Sk } from "../../app/Skeleton.tsx";
import { useLanguage } from "../../i18n/LanguageContext.tsx";
import { Phrase } from "../../i18n/Phrase.tsx";
import { usePackages } from "../../packages/PackagesContext.tsx";
import { useShellScreen } from "../../shell/useShellScreen.ts";
import { TechniquePicture } from "../../solving/TechniquePicture.tsx";
import { Explanation } from "../Explanation.tsx";
import { STAGE_KEYS } from "./StageBar.tsx";
import type { BoxEntry, Stage } from "./walk.ts";

/** The text's language, where the module names one. */
function langOf(language: string | undefined) {
  return language === undefined ? {} : { lang: language };
}

export interface WalkEndProps {
  readonly stages: readonly Stage[];
  readonly technique: open.Technique | undefined;
  /** Whether the technique is still being read: the box is a skeleton meanwhile. */
  readonly reading: boolean;
  readonly language: string | undefined;
  readonly media: Media;
  /** Back to Home. */
  readonly onHome: () => void;
}

/** The stars of the end's sky, each its centre in the sky's share, its radius and opacity. */
const STARS: readonly (readonly [string, string, number, number])[] = [
  ["13%", "23%", 1.6, 0.8],
  ["19%", "63%", 1.2, 0.6],
  ["26%", "40%", 1, 0.5],
  ["9%", "77%", 1.4, 0.7],
  ["77%", "19%", 1.6, 0.75],
  ["86%", "46%", 1.1, 0.6],
  ["90%", "71%", 1.4, 0.7],
  ["71%", "63%", 1, 0.5],
  ["33%", "17%", 0.9, 0.6],
  ["66%", "33%", 1.2, 0.55],
  ["95%", "29%", 1, 0.5],
  ["5%", "44%", 1.1, 0.6],
];

/**
 * The end of the lesson, over the whole screen under the top bar: the sky of the way in with
 * "Lesson complete" and the stages ticked, the technique rising out of the box — its title, "new"
 * and its picture — with what it does on the box's front, and Back to Home.
 */
export function WalkEnd({ stages, technique, reading, language, media, onHome }: WalkEndProps) {
  const { words } = useLanguage();
  useShellScreen("sky", true);
  const lang = langOf(language);
  const boxed = reading || technique !== undefined;
  // The panel whose button ended the lesson is gone: the heading takes the focus and is read.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <section className="nt-walk-end" aria-labelledby="nt-walk-end-title">
      <div className="nt-walk-end-sky" aria-hidden="true">
        <svg className="nt-walk-end-stars" aria-hidden="true" focusable="false">
          {STARS.map(([x, y, r, a]) => (
            <circle key={`${x} ${y}`} cx={x} cy={y} r={r} opacity={a} />
          ))}
        </svg>
      </div>
      <h2 id="nt-walk-end-title" className="nt-walk-end-title" tabIndex={-1} ref={title}>
        {words.text("lesson.complete")}
      </h2>
      <ul className="nt-walk-end-stages">
        {stages.map((stage) => (
          <li key={stage.key} className="nt-walk-end-stage">
            <span className="nt-walk-end-tick">
              <Icon value="ticked" />
            </span>
            {words.text(STAGE_KEYS[stage.key])}
          </li>
        ))}
      </ul>
      {boxed ? <Gap over="box" /> : null}
      {reading ? (
        <div className="nt-walk-end-box" aria-hidden="true">
          <div className="nt-walk-end-card">
            <Sk width="60%" height="1.5rem" />
            <Sk width="100%" height="7rem" className="nt-walk-end-pic" />
          </div>
          <div className="nt-walk-end-front">
            <Sk width="70%" height="1.25rem" />
            <Sk width="90%" height="2.5rem" />
          </div>
        </div>
      ) : technique === undefined ? null : (
        <div className="nt-walk-end-box">
          <div className="nt-walk-end-card">
            <p className="nt-walk-end-card-title">
              <span {...lang}>{technique.title}</span>
              <span className="nt-walk-end-new">{words.text("walk.new")}</span>
            </p>
            <TechniquePicture
              picture={technique.picture}
              media={media}
              language={language}
              className="nt-walk-end-pic"
            />
          </div>
          <div className="nt-walk-end-front">
            <p className="nt-walk-end-front-title">{words.text("walk.in-box")}</p>
            {technique.description === undefined ? null : (
              <p className="nt-walk-end-front-text" {...lang}>
                {technique.description}
              </p>
            )}
          </div>
        </div>
      )}
      <Gap over="home" />
      <button type="button" className="nt-main nt-walk-end-home" onClick={onHome}>
        {words.text("walk.home")}
      </button>
      <Gap over="foot" />
    </section>
  );
}

/** A gap of the end, over what it names: a part of its own, as a margin does not close by itself. */
function Gap({ over }: { readonly over: "box" | "home" | "foot" }) {
  return <span className="nt-walk-end-gap" data-over={over} aria-hidden="true" />;
}

/**
 * Techniques on the page of a module's lessons, with how many the box holds, and behind it the box:
 * the technique of each lesson passed, in the order of the lessons, none marked new, as the page
 * does not know which came last.
 */
export function TechniquesPop({
  box,
  module,
  language,
  digest,
}: {
  readonly box: readonly BoxEntry[];
  /** The module's title, under the box's heading and in the button's name. */
  readonly module: string;
  readonly language: string | undefined;
  /** The package whose files the pictures come from; none where the module has no current version. */
  readonly digest: string | undefined;
}) {
  const { words } = useLanguage();
  return (
    <PopOver
      label={words.text("walk.techniques")}
      caption={
        <>
          <Icon value="techniques" />
          {words.text("walk.techniques")} <span className="nt-box-count">{box.length}</span>
          {/* Its name says whose box, which the row of the page shows already. */}
          <span className="nt-hidden-label"> {words.text("walk.techniques-of", { module })}</span>
        </>
      }
      className="nt-box-open"
      gap={BELOW_BAR}
      popClassName="nt-pop-walk nt-pop-box"
    >
      <p className="nt-pop-walk-head">
        <span className="nt-pop-walk-title">{words.text("walk.techniques")}</span>
        <span className="nt-pop-walk-sub">
          {words.text("walk.techniques-count", { module, count: box.length })}
        </span>
      </p>
      {box.length === 0 ? (
        <p className="nt-box-none">{words.text("walk.techniques-none")}</p>
      ) : (
        <Box box={box} language={language} digest={digest} />
      )}
    </PopOver>
  );
}

/** The box's techniques, drawn once it is open: only then are the pictures read. */
function Box({
  box,
  language,
  digest,
}: {
  readonly box: readonly BoxEntry[];
  readonly language: string | undefined;
  readonly digest: string | undefined;
}) {
  const { words } = useLanguage();
  const { files } = usePackages();
  const media = useMemo(
    () => (digest === undefined ? undefined : files.media(digest)),
    [files, digest],
  );
  const lang = langOf(language);
  return (
    <ul className="nt-box">
      {box.map((entry) => (
        <li key={entry.id} className="nt-box-technique">
          <TechniquePicture
            picture={entry.technique.picture}
            media={media}
            language={language}
            className="nt-technique-thumb"
          />
          <div>
            <p className="nt-box-technique-title" {...lang}>
              {entry.technique.title}
            </p>
            {entry.technique.description === undefined ? null : (
              <p {...lang}>{entry.technique.description}</p>
            )}
            <p className="nt-box-from">
              {words.text("walk.techniques-sub", { title: entry.from })}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One part of the grown-up's card: its heading and what it holds. */
function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <div className="nt-adult-part">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Items({
  items,
  language,
}: {
  readonly items: readonly string[];
  readonly language: string | undefined;
}) {
  return (
    <ul className="nt-adult-items" {...langOf(language)}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * The grown-up's card of a lesson, and the module's memo behind its link: its heading takes the
 * focus as it opens in the place of the stages; while the class and the memo are read, its parts are
 * skeletons.
 */
export function ForAdult({
  lesson,
  adult,
  kind,
  memo,
  reading,
  language,
  media,
}: {
  readonly lesson: open.Lesson;
  readonly adult: open.ForAdult;
  readonly kind: open.Class | undefined;
  readonly memo: open.Memo | undefined;
  /** Whether the class and the memo are still being read. */
  readonly reading: boolean;
  readonly language: string | undefined;
  readonly media: Media;
}) {
  const { words } = useLanguage();
  const [memoOpen, setMemoOpen] = useState(false);
  const lang = langOf(language);
  const heading = useRef<HTMLHeadingElement>(null);
  // In the place of the stages, scrolled down to their foot: the card opens at its top.
  useEffect(() => {
    const dialog = heading.current?.closest("dialog");
    if (dialog !== null && dialog !== undefined) dialog.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <h2 className="nt-pop-walk-head" tabIndex={-1} ref={heading}>
        <span className="nt-pop-walk-title">{words.text("walk.for-adult")}</span>
        <span className="nt-pop-walk-sub">
          <Phrase id="walk.adult-sub" values={{ title: <span {...lang}>{lesson.title}</span> }} />
        </span>
      </h2>
      <Part title={words.text("walk.adult.idea")}>
        <p {...lang}>{adult.idea}</p>
      </Part>
      <Part title={words.text("walk.adult.drawing")}>
        <p {...lang}>{adult.drawing.text}</p>
        <TechniquePicture
          picture={adult.drawing.picture}
          media={media}
          language={language}
          className="nt-adult-pic"
        />
      </Part>
      {reading && lesson.class !== undefined ? (
        <div className="nt-adult-part" aria-hidden="true">
          <Sk width="40%" height="0.8125rem" />
          <Sk width="90%" height="2.5rem" />
        </div>
      ) : kind === undefined || kind.signals.length === 0 ? null : (
        <Part title={words.text("walk.adult.spot")}>
          <Items items={kind.signals} language={language} />
        </Part>
      )}
      <Part title={words.text("walk.adult.ask")}>
        <Items items={adult.ask} language={language} />
      </Part>
      <Part title={words.text("walk.adult.mistakes")}>
        <Items
          items={adult.mistakes.map((each) =>
            words.text("walk.mistake", { mistake: each.mistake, say: each.say }),
          )}
          language={language}
        />
      </Part>
      <Part title={words.text("walk.adult.avoid")}>
        <Items items={adult.avoid} language={language} />
      </Part>
      <Part title={words.text("walk.adult.game")}>
        <p {...lang}>{adult.game}</p>
      </Part>
      <Part title={words.text("walk.adult.praise")}>
        <p {...lang}>{adult.praise}</p>
      </Part>
      {reading ? (
        <Sk width="70%" height="1.25rem" />
      ) : memo === undefined ? null : (
        <>
          <button
            type="button"
            className="nt-adult-memo"
            aria-expanded={memoOpen}
            onClick={() => setMemoOpen((was) => !was)}
          >
            {words.text("walk.memo")} ›
          </button>
          {memoOpen ? (
            <div className="nt-adult-memo-text">
              <Explanation parts={memo.parts} language={language} media={media} />
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
