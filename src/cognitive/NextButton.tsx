// Next on the cognitive map, as the mockup's `cog-next`, `cog-next-empty` and `cog-next-none`: from
// 600 CSS px a button of the head, between the tabs and "?", below 600 the goal card's last row,
// "Next: " and the first skill toward the goal; either opens "Next from the tutor", hung from it, a
// sheet from the bottom on the phone. With a goal: the goal it is toward, the preview of the
// profile's goal and the rule of two tasks of three — over a preview read with no skill in it the
// goal alone, with no list to promise; with none, that the tutor leads every subject evenly. Start
// asks the engine's choice across all the subjects, and names no skill. While the map is read it
// stands and takes no press.
import type { ReactNode } from "react";
import { PopOver } from "../app/PopOver.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { NextCaption, type NextRow } from "./GoalBar.tsx";
import { areaTitle, type MapSkill } from "./goal.ts";
import { PreviewList } from "./PreviewList.tsx";
import type { CognitiveMap } from "./read.ts";
import type { Preview } from "./usePreview.ts";

/** The chevron after Next's word: down at the head's button, toward the end on the card. */
function Chevron({ down }: { readonly down: boolean }) {
  return (
    <svg
      className="nt-cog-next-chev"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={down ? 2.2 : 2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={down ? "m6 9 6 6 6-6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

/** What Next shows once the map is read. */
export interface NextShown {
  readonly read: CognitiveMap;
  readonly skills: ReadonlyMap<string, MapSkill>;
}

export interface NextButtonProps {
  /** The goal card's row on the phone, else the head's button. */
  readonly row: NextRow | undefined;
  /** The map as read; none while it is read, when Next takes no press. */
  readonly shown: NextShown | undefined;
  /** The goal's area, or none. */
  readonly goal: string | null;
  readonly preview: Preview;
  readonly onStart: () => void;
}

export function NextButton({ row, shown, goal, preview, onStart }: NextButtonProps) {
  const { language, words } = useLanguage();
  const caption: ReactNode =
    row === undefined ? (
      <>
        {words.text("cognitive.next-button")}
        <Chevron down />
      </>
    ) : (
      <>
        <NextCaption next={row} />
        <Chevron down={false} />
      </>
    );
  const className = row === undefined ? "nt-cog-next" : "nt-goal-next";
  // The words of a list stand while it is read and where its read failed, which Try again may
  // still bring: only a preview read empty has none to come.
  const by =
    preview.status === "done" && preview.skills.length === 0
      ? "cognitive.next-by-nothing"
      : "cognitive.next-by";
  if (shown === undefined) {
    return (
      <button type="button" className={className} aria-haspopup="dialog" aria-disabled="true">
        {caption}
      </button>
    );
  }
  return (
    <PopOver
      label={words.text("cognitive.next-title")}
      caption={caption}
      className={className}
      popClassName="nt-cog-queue"
      gap={8}
    >
      {(close) => (
        <>
          <div className="nt-cog-queue-head">
            <h2 className="nt-cog-queue-title">{words.text("cognitive.next-title")}</h2>
            {goal === null ? null : (
              <p className="nt-cog-queue-sub">
                {words.text(by, { area: areaTitle(goal, language) })}
              </p>
            )}
          </div>
          {goal === null ? (
            <p className="nt-goal-empty">{words.text("cognitive.goal-none")}</p>
          ) : (
            <PreviewList read={shown.read} skills={shown.skills} preview={preview} />
          )}
          <div className="nt-cog-queue-acts">
            <button
              type="button"
              className="nt-cog-go"
              onClick={() => {
                close();
                onStart();
              }}
            >
              {words.text("cognitive.next-start")}
            </button>
          </div>
          <p className="nt-goal-fine">
            {words.text(goal === null ? "cognitive.next-note-even" : "cognitive.next-note-goal")}
          </p>
        </>
      )}
    </PopOver>
  );
}
