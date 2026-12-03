// Next on the cognitive map, as the mockup's `cog-next` and `cog-next-none`: from 600 CSS px a
// button of the head, between the tabs and "?", below 600 the goal card's last row, "Next: " and
// the first skill toward the goal; either opens "Next from the tutor", hung from it, a sheet from
// the bottom on the phone. With a goal: what it is by, and the preview of the profile's goal — a
// skill pressed opens its window on the map —, the items that lead to no skill now and the rule of
// two tasks of three; with none, that the tutor leads every subject evenly, and Set a goal beside
// Start for a viewer who may set it. Start asks the engine's choice across all the subjects, and
// names no skill. While the map is read it stands and takes no press.
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { ReactNode } from "react";
import { PopOver } from "../app/PopOver.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { itemName, NextCaption, type NextRow } from "./GoalBar.tsx";
import type { ItemView, MapSkill } from "./goal.ts";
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
  readonly views: readonly ItemView[];
}

export interface NextButtonProps {
  /** The goal card's row on the phone, else the head's button. */
  readonly row: NextRow | undefined;
  /** The map as read; none while it is read, when Next takes no press. */
  readonly shown: NextShown | undefined;
  readonly goal: readonly GoalItem[];
  readonly preview: Preview;
  /** Whether the viewer may set the goal: Set a goal beside Start with none. */
  readonly editable: boolean;
  readonly onStart: () => void;
  readonly onSetGoal: () => void;
  /** A skill of the preview pressed: its window opens on the map. */
  readonly onPick: (skill: string) => void;
}

export function NextButton({
  row,
  shown,
  goal,
  preview,
  editable,
  onStart,
  onSetGoal,
  onPick,
}: NextButtonProps) {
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
  if (shown === undefined) {
    return (
      <button type="button" className={className} aria-haspopup="dialog" aria-disabled="true">
        {caption}
      </button>
    );
  }
  const none = goal.length === 0;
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
            {none ? null : (
              <p className="nt-cog-queue-sub">
                {words.text("cognitive.next-by", {
                  items: shown.views
                    .map(
                      (view) => `${view.kind === "skill" ? "★ " : ""}${itemName(view, language)}`,
                    )
                    .join(", "),
                })}
              </p>
            )}
          </div>
          {none ? (
            <p className="nt-goal-empty">{words.text("cognitive.goal-none")}</p>
          ) : (
            <PreviewList
              read={shown.read}
              skills={shown.skills}
              preview={preview}
              views={shown.views}
              nothing="cognitive.next-nothing"
              onPick={(skill) => {
                close();
                onPick(skill);
              }}
            />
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
            {none && editable ? (
              <button
                type="button"
                className="nt-cog-go nt-cog-go-2"
                aria-haspopup="dialog"
                onClick={() => {
                  close();
                  onSetGoal();
                }}
              >
                {words.text("cognitive.goal-set")}
              </button>
            ) : null}
          </div>
          <p className="nt-goal-fine">
            {words.text(none ? "cognitive.next-note-even" : "cognitive.next-note-goal")}
          </p>
        </>
      )}
    </PopOver>
  );
}
