// The stages of a lesson that goes by stages, under its title in the top bar, as the mockup's
// `signs-stages`: the line of the stage shown — its name, its place and how many there are —, a
// dot for each stage, and behind the line a pop-over of the stages, each a button with what it asks
// and about how long it takes. A stage passed and the one reached open afresh, so the lesson's order
// holds and a passed one can be gone through again; a stage after the one reached is
// `aria-disabled`, a lock in place of its number, and a press says so in the line of the screen.
// The one shown is `aria-current`; a stage passed has a tick in place of its number. At the end,
// `signs-end-stages`, the run is over: the stages are a list with no action, each ticked, and the
// way to go through one again is the lesson repeated from the page of its module's lessons. At
// their foot, at every stage and at the end, For the grown-up opens the lesson's card for the adult
// in their place, `signs-adult`; it closes with the pop-over, the focus back on the line.
import { type ReactNode, useState } from "react";
import { BELOW_BAR } from "../../app/hang.ts";
import { Icon } from "../../app/Icon.tsx";
import { PopOver } from "../../app/PopOver.tsx";
import { useLanguage } from "../../i18n/LanguageContext.tsx";
import { MINUTES, type Stage, type StageKey } from "./walk.ts";

/** The name of each stage. */
export const STAGE_KEYS = {
  riddle: "walk.stage.riddle",
  key: "walk.stage.key",
  fork: "walk.stage.fork",
  practice: "walk.stage.practice",
  recognize: "walk.stage.recognize",
  box: "walk.stage.box",
} as const satisfies Record<StageKey, string>;

/** What each stage asks. */
const ABOUT_KEYS = {
  riddle: "walk.about.riddle",
  key: "walk.about.key",
  fork: "walk.about.fork",
  practice: "walk.about.practice",
  recognize: "walk.about.recognize",
  box: "walk.about.box",
} as const satisfies Record<StageKey, string>;

export interface StageBarProps {
  readonly stages: readonly Stage[];
  /** The stage shown, by its place among the stages. */
  readonly shown: number;
  /** The stages the learner has passed: those before the one reached, or all at the end. */
  readonly passed: number;
  /** Every stage is passed: the line says the lesson is complete, and no stage opens. */
  readonly done: boolean;
  /** A stage opened afresh; none at the end. */
  readonly onGoTo?: (stage: number) => void;
  /** A stage not open yet was pressed: why, in words. */
  readonly onClosed: (why: string) => void;
  /** The lesson's card for the grown-up, where the lesson has one: For the grown-up opens it. */
  readonly grownUp?: ReactNode;
}

export function StageBar({
  stages,
  shown,
  passed,
  done,
  onGoTo,
  onClosed,
  grownUp,
}: StageBarProps) {
  const { words } = useLanguage();
  // The pop-over holds the stages, or the grown-up's card in their place.
  const [adult, setAdult] = useState(false);
  const total = stages.length;
  const now = stages[shown];
  const name = now === undefined ? "" : words.text(STAGE_KEYS[now.key]);
  const line = done
    ? words.text("walk.where-done", { total })
    : words.text("walk.where", { stage: name, n: shown + 1, total });
  const card = adult && grownUp !== undefined;
  return (
    <span className="nt-stage-bar">
      <PopOver
        label={card ? words.text("walk.for-adult") : words.text("walk.stages")}
        buttonLabel={
          done ? words.text("walk.stages-done") : words.text("walk.stages-open", { stage: name })
        }
        caption={
          <>
            {line}
            <Icon value="menu-open" />
          </>
        }
        className="nt-segments-open"
        anchor=".nt-top-pill"
        gap={BELOW_BAR}
        popClassName={`nt-pop-segments nt-pop-stages${card ? " nt-pop-adult" : ""}`}
        onClosed={() => setAdult(false)}
      >
        {(close) =>
          card ? (
            grownUp
          ) : (
            <>
              <p className="nt-pop-walk-head">
                <span className="nt-pop-walk-title">{words.text("walk.stages")}</span>
                <span className="nt-pop-walk-sub">
                  {words.text(done ? "walk.stages-done-sub" : "walk.stages-sub")}
                </span>
              </p>
              {done ? (
                <>
                  <ul className="nt-stage-list" aria-label={words.text("walk.stages-all")}>
                    {stages.map((stage, i) => (
                      <li key={stage.key} className="nt-stage" data-state="passed">
                        <StageWords stage={stage} n={i + 1} mark={<Icon value="ticked" />} />
                      </li>
                    ))}
                  </ul>
                  <p className="nt-stage-again">{words.text("walk.stages-again")}</p>
                </>
              ) : (
                <ol className="nt-stage-list">
                  {stages.map((stage, i) => {
                    const ticked = i < passed && i !== shown;
                    const shut = i > passed;
                    const stageName = words.text(STAGE_KEYS[stage.key]);
                    return (
                      <li key={stage.key} {...(i === shown ? { "aria-current": "step" } : {})}>
                        {/* Not disabled when shut: a disabled button would drop the focus. */}
                        <button
                          type="button"
                          className="nt-stage"
                          data-state={
                            i === shown ? "now" : ticked ? "passed" : shut ? "locked" : "later"
                          }
                          {...(shut ? { "aria-disabled": true } : {})}
                          onClick={() => {
                            close();
                            if (shut) onClosed(words.text("walk.stage-shut", { stage: stageName }));
                            else onGoTo?.(i);
                          }}
                        >
                          <StageWords
                            stage={stage}
                            n={i + 1}
                            mark={
                              ticked ? (
                                <Icon value="ticked" />
                              ) : shut ? (
                                <Icon value="state-locked" />
                              ) : (
                                i + 1
                              )
                            }
                          />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
              {grownUp === undefined ? null : (
                <button
                  type="button"
                  className="nt-stage-adult"
                  aria-haspopup="dialog"
                  onClick={() => setAdult(true)}
                >
                  <span className="nt-stage-adult-mark" aria-hidden="true">
                    <Icon value="for-adult" />
                  </span>
                  <span className="nt-stage-words">
                    <span className="nt-stage-name">{words.text("walk.for-adult")}</span>
                    <span className="nt-stage-about">{words.text("walk.adult-row")}</span>
                  </span>
                  <span className="nt-stage-adult-more" aria-hidden="true">
                    <Icon value="more" />
                  </span>
                </button>
              )}
            </>
          )
        }
      </PopOver>
      <span className="nt-stage-dots" aria-hidden="true">
        {stages.map((stage, i) => (
          <span
            key={stage.key}
            data-state={
              done || (i < passed && i !== shown) ? "passed" : i === shown ? "now" : "later"
            }
          />
        ))}
      </span>
    </span>
  );
}

/** A stage's row: its mark, its name after its place `n` over what it asks, and its minutes. */
function StageWords({
  stage,
  n,
  mark,
}: {
  readonly stage: Stage;
  readonly n: number;
  readonly mark: ReactNode;
}) {
  const { words } = useLanguage();
  return (
    <>
      <span className="nt-stage-mark" aria-hidden="true">
        {mark}
      </span>
      <span className="nt-stage-words">
        <span className="nt-stage-name">
          {words.text("walk.stage-numbered", { n, stage: words.text(STAGE_KEYS[stage.key]) })}
        </span>
        <span className="nt-stage-about">{words.text(ABOUT_KEYS[stage.key])}</span>
      </span>
      <span className="nt-stage-minutes">
        {words.text("walk.minutes", { n: MINUTES[stage.key] })}
      </span>
    </>
  );
}
