// The stages of a lesson that goes by stages, under its title in the top bar, as the mockup's
// `signs-stages`: the line of the stage shown — its name, its place and how many there are —, a
// dot for each stage, and behind the line a pop-over of the stages, each a button with what it asks
// and about how long it takes. A stage passed and the one reached open afresh, so the lesson's order
// holds and a passed one can be gone through again; a stage after the one reached is
// `aria-disabled`, a lock in place of its number, and a press says so in the line of the screen.
// The one shown is `aria-current`; a stage passed has a tick in place of its number.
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
  /** Every stage is passed: the line says the lesson is complete. */
  readonly done: boolean;
  readonly onGoTo: (stage: number) => void;
  /** A stage not open yet was pressed: why, in words. */
  readonly onClosed: (why: string) => void;
}

export function StageBar({ stages, shown, passed, done, onGoTo, onClosed }: StageBarProps) {
  const { words } = useLanguage();
  const total = stages.length;
  const now = stages[shown];
  const name = now === undefined ? "" : words.text(STAGE_KEYS[now.key]);
  const line = done
    ? words.text("walk.where-done", { total })
    : words.text("walk.where", { stage: name, n: shown + 1, total });
  return (
    <span className="nt-stage-bar">
      <PopOver
        label={words.text("walk.stages")}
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
        popClassName="nt-pop-segments nt-pop-stages"
      >
        {(close) => (
          <>
            <p className="nt-segments-head">
              <span className="nt-segments-title">{words.text("walk.stages")}</span>
              <span className="nt-segments-module">{words.text("walk.stages-sub")}</span>
            </p>
            <ol className="nt-stage-list">
              {stages.map((stage, i) => {
                const ticked = i < passed && i !== shown;
                const shut = !done && i > passed;
                const stageName = words.text(STAGE_KEYS[stage.key]);
                return (
                  <li key={stage.key} {...(i === shown && !done ? { "aria-current": "step" } : {})}>
                    {/* Not disabled when shut: a disabled button would drop the focus. */}
                    <button
                      type="button"
                      className="nt-stage"
                      data-state={
                        i === shown && !done ? "now" : ticked ? "passed" : shut ? "locked" : "later"
                      }
                      {...(shut ? { "aria-disabled": true } : {})}
                      onClick={() => {
                        close();
                        if (shut) onClosed(words.text("walk.stage-shut", { stage: stageName }));
                        else onGoTo(i);
                      }}
                    >
                      <span className="nt-stage-mark" aria-hidden="true">
                        {ticked ? (
                          <Icon value="ticked" />
                        ) : shut ? (
                          <Icon value="state-locked" />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <span className="nt-stage-words">
                        <span className="nt-stage-name">{stageName}</span>
                        <span className="nt-stage-about">{words.text(ABOUT_KEYS[stage.key])}</span>
                      </span>
                      <span className="nt-stage-minutes">
                        {words.text("walk.minutes", { n: MINUTES[stage.key] })}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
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
