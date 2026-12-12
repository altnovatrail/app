// What a lesson that goes by stages gives at its end, as the mockup's `signs-box-card`, `signs-end`,
// `signs-end-techniques` and `signs-end-adult`: the technique's card on the sheet's place — "New
// technique", how many techniques the box holds now, its title, what it does, its picture, when it
// helps, by the lesson's class, and an example where the catalog has one —; the end over the whole
// screen — "Lesson complete" and the stages ticked on the sky, the technique rising out of the box
// with what it does, and Back to Home —; and two pop-overs, each behind its button: the techniques
// of the box, each with its picture, this lesson's marked new and those of the lessons passed, and
// the grown-up's card of the lesson, its parts in a fixed order with the class's signals, and the
// module's memo behind a link.

import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "../../app/Icon.tsx";
import { PopOver } from "../../app/PopOver.tsx";
import { Sk } from "../../app/Skeleton.tsx";
import { useLanguage } from "../../i18n/LanguageContext.tsx";
import { TechniquePicture } from "../../solving/TechniquePicture.tsx";
import { Explanation } from "../Explanation.tsx";
import { STAGE_KEYS } from "./StageBar.tsx";
import type { BoxEntry, Stage } from "./walk.ts";

/** The text's language, where the module names one. */
function langOf(language: string | undefined) {
  return language === undefined ? {} : { lang: language };
}

/** The technique's card, after the Box. */
export function TechniqueCard({
  technique,
  kind,
  count,
  language,
  media,
}: {
  readonly technique: open.Technique;
  readonly kind: open.Class | undefined;
  /** How many techniques the box holds with this one; none while the lessons passed come. */
  readonly count: number | undefined;
  readonly language: string | undefined;
  readonly media: Media;
}) {
  const { words } = useLanguage();
  const lang = langOf(language);
  return (
    <section className="nt-technique" aria-labelledby="nt-technique-title">
      <div className="nt-technique-head">
        <span className="nt-technique-chip">{words.text("walk.new-technique")}</span>
        {count === undefined ? (
          <Sk width="7rem" height="1rem" radius="0.3125rem" />
        ) : (
          <span className="nt-technique-count">{words.text("walk.box-count", { count })}</span>
        )}
      </div>
      <h2 id="nt-technique-title" className="nt-technique-title" {...lang}>
        {technique.title}
      </h2>
      {technique.description === undefined ? null : (
        <p className="nt-technique-text" {...lang}>
          {technique.description}
        </p>
      )}
      <TechniquePicture
        picture={technique.picture}
        media={media}
        language={language}
        className="nt-technique-card-pic"
      />
      {kind?.description === undefined ? null : (
        <div className="nt-technique-part">
          <h3>{words.text("walk.when")}</h3>
          <p {...lang}>{kind.description}</p>
        </div>
      )}
      {technique.example === undefined ? null : (
        <div className="nt-technique-part">
          <h3>{words.text("walk.example")}</h3>
          <p {...lang}>{technique.example}</p>
        </div>
      )}
    </section>
  );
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
  const lang = langOf(language);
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
      <button type="button" className="nt-main nt-walk-end-home" onClick={onHome}>
        {words.text("walk.home")}
      </button>
    </section>
  );
}

/** The box of techniques of the lessons passed, this lesson's first, behind its button. */
export function TechniquesPop({
  box,
  module,
  language,
  media,
}: {
  /** The box of techniques, this lesson's first; none while the lessons passed come. */
  readonly box: readonly BoxEntry[] | undefined;
  /** The module's title, under the box's heading. */
  readonly module: string | undefined;
  readonly language: string | undefined;
  readonly media: Media;
}) {
  const { words } = useLanguage();
  const lang = langOf(language);
  return (
    <PopOver
      label={words.text("walk.techniques")}
      caption={words.text("walk.techniques")}
      className="nt-walk-end-button"
      popClassName="nt-pop-walk"
    >
      <div className="nt-pop-walk-head">
        <span className="nt-segments-title">{words.text("walk.techniques")}</span>
        {module === undefined || box === undefined ? null : (
          <span className="nt-segments-module">
            {words.text("walk.techniques-count", { module, count: box.length })}
          </span>
        )}
      </div>
      {box === undefined ? (
        <Sk height="5.5rem" radius="0.875rem" />
      ) : (
        <ul className="nt-box">
          {box.map((entry) => (
            <li
              key={entry.id}
              className={entry.fresh ? "nt-box-technique nt-box-fresh" : "nt-box-technique"}
            >
              <TechniquePicture
                picture={entry.technique.picture}
                media={media}
                language={language}
                className="nt-technique-thumb"
              />
              <div>
                <p className="nt-box-technique-title">
                  <span {...lang}>{entry.technique.title}</span>
                  {entry.fresh ? (
                    <span className="nt-box-new">{words.text("walk.new")}</span>
                  ) : null}
                </p>
                {entry.technique.description === undefined ? null : (
                  <p {...lang}>{entry.technique.description}</p>
                )}
                <p className="nt-box-from">
                  {words.text(entry.fresh ? "walk.techniques-today" : "walk.techniques-sub", {
                    title: entry.from,
                  })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PopOver>
  );
}

/** The grown-up's card of the lesson behind its button. */
export function GrownUpPop({
  lesson,
  adult,
  kind,
  memo,
  language,
  media,
}: {
  readonly lesson: open.Lesson;
  readonly adult: open.ForAdult;
  readonly kind: open.Class | undefined;
  readonly memo: open.Memo | undefined;
  readonly language: string | undefined;
  readonly media: Media;
}) {
  const { words } = useLanguage();
  return (
    <PopOver
      label={words.text("walk.for-adult")}
      caption={words.text("walk.for-adult")}
      className="nt-walk-end-button"
      popClassName="nt-pop-walk"
    >
      <ForAdult
        lesson={lesson}
        adult={adult}
        kind={kind}
        memo={memo}
        language={language}
        media={media}
      />
    </PopOver>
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

/** The grown-up's card of the lesson, and the module's memo behind its link. */
function ForAdult({
  lesson,
  adult,
  kind,
  memo,
  language,
  media,
}: {
  readonly lesson: open.Lesson;
  readonly adult: open.ForAdult;
  readonly kind: open.Class | undefined;
  readonly memo: open.Memo | undefined;
  readonly language: string | undefined;
  readonly media: Media;
}) {
  const { words } = useLanguage();
  const [memoOpen, setMemoOpen] = useState(false);
  const lang = langOf(language);
  return (
    <>
      <div className="nt-pop-walk-head">
        <span className="nt-segments-title">{words.text("walk.for-adult")}</span>
        <span className="nt-segments-module">
          {words.text("walk.adult-sub", { title: lesson.title })}
        </span>
      </div>
      <Part title={words.text("walk.adult.idea")}>
        <p {...lang}>{adult.idea}</p>
      </Part>
      <Part title={words.text("walk.adult.drawing")}>
        <p {...lang}>{adult.drawing.text}</p>
      </Part>
      {kind === undefined || kind.signals.length === 0 ? null : (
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
      {memo === undefined ? null : (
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
