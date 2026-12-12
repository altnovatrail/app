// What a lesson that goes by stages gives at its end, on the sheet's place, as the mockup's
// `signs-box-card`, `signs-end` and `signs-end-techniques`: the technique's card — "New technique",
// how many techniques the box holds now, its title, what it does, its picture, when it helps, by the
// lesson's class, and an example where the catalog has one —; and the end — "Lesson complete", the lesson's
// title and its stages ticked, the new technique in the box, and two pop-overs, the techniques of
// the box, each with its picture, this lesson's marked new and those of the lessons passed, and the grown-up's card of the
// lesson, its parts in a fixed order with the class's signals, and the module's memo behind a link.

import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type ReactNode, useState } from "react";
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
  readonly lesson: open.Lesson;
  readonly stages: readonly Stage[];
  readonly technique: open.Technique | undefined;
  /** The box of techniques, this lesson's first; none while the lessons passed come. */
  readonly box: readonly BoxEntry[] | undefined;
  /** The module's title, under the box's heading. */
  readonly module: string | undefined;
  readonly kind: open.Class | undefined;
  readonly memo: open.Memo | undefined;
  readonly language: string | undefined;
  readonly media: Media;
}

/** The end of the lesson, on the sheet's place. */
export function WalkEnd({
  lesson,
  stages,
  technique,
  box,
  module,
  kind,
  memo,
  language,
  media,
}: WalkEndProps) {
  const { words } = useLanguage();
  const lang = langOf(language);
  return (
    <section className="nt-walk-end" aria-labelledby="nt-walk-end-title">
      <span className="nt-walk-end-tick" aria-hidden="true">
        <Icon value="ticked" />
      </span>
      <h2 id="nt-walk-end-title">{words.text("lesson.complete")}</h2>
      <p className="nt-walk-end-sub">
        <span {...lang}>{lesson.title}</span>
        {" · "}
        {words.text("walk.all-stages", { n: stages.length })}
      </p>
      <div className="nt-walk-end-buttons">
        {technique === undefined && (box === undefined || box.length === 0) ? null : (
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
        )}
        {lesson.for_adult === undefined ? null : (
          <PopOver
            label={words.text("walk.for-adult")}
            caption={words.text("walk.for-adult")}
            className="nt-walk-end-button"
            popClassName="nt-pop-walk"
          >
            <ForAdult
              lesson={lesson}
              adult={lesson.for_adult}
              kind={kind}
              memo={memo}
              language={language}
              media={media}
            />
          </PopOver>
        )}
      </div>
      <ul className="nt-walk-end-stages">
        {stages.map((stage) => (
          <li key={stage.key}>
            <Icon value="ticked" />
            {words.text(STAGE_KEYS[stage.key])}
          </li>
        ))}
      </ul>
      {technique === undefined ? null : (
        <p className="nt-walk-end-box">
          {words.text("walk.box-line")} <b {...lang}>{technique.title}</b>
        </p>
      )}
    </section>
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
