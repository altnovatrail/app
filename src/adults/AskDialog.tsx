// A question of the account, as the mockup's `settings-delete`: a modal <dialog> over the dimmed
// screen, as the grown-ups' PIN is drawn — a profile's avatar greyed above it where the question is
// a deactivated profile's own, its question, its line, its buttons one under another, each in its
// colour, and Cancel last. The screen under it is inert; the
// focus opens on Cancel, so that a press again by habit deletes nothing; Escape is Cancel, and the
// focus goes back to what was pressed. An action that waits on api stands under the cover in the
// dialog, which nothing closes meanwhile, and what failed is said in it.
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { OpeningWindow, type WaitWords } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";

/**
 * A button of the question: its words, and its colour — red for one that deletes, orange for one
 * that pauses, the accent's for one that returns, and on the grey the accent's words for one that
 * leads further or orange words for one that deletes past a question of its own.
 */
export interface AskAction {
  readonly label: string;
  readonly tone: "danger" | "pause" | "main" | "link" | "caution";
  readonly onPress: () => void;
}

export function AskDialog({
  lead,
  title,
  line,
  actions,
  onCancel,
  waiting,
  said,
}: {
  /** What stands above the question: a deactivated profile's avatar. */
  readonly lead?: ReactNode;
  readonly title: string;
  readonly line: string;
  readonly actions: readonly AskAction[];
  readonly onCancel: () => void;
  /** What the cover says while an action waits on api: no press and no Escape goes meanwhile. */
  readonly waiting?: WaitWords | undefined;
  /** What an action came to that did not go through. */
  readonly said?: string | undefined;
}) {
  const { words } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current = document.activeElement;
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    cancel.current?.focus();
    // Back to what was pressed as the window goes, before a window that follows it in the same
    // commit takes the focus as its own opener.
    return () => {
      shown.close();
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin nt-ask"
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={`${id}-line`}
      onCancel={(event) => {
        event.preventDefault();
        if (waiting === undefined) onCancel();
      }}
    >
      {lead}
      <h2 id={id} className="nt-pin-title">
        {title}
      </h2>
      <p id={`${id}-line`} className="nt-pin-line">
        {line}
      </p>
      {said === undefined ? null : (
        <p role="alert" className="nt-error nt-ask-said">
          {said}
        </p>
      )}
      <div className="nt-ask-actions">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            className="nt-ask-act"
            data-tone={action.tone}
            onClick={() => {
              if (waiting === undefined) action.onPress();
            }}
          >
            {action.label}
          </button>
        ))}
        <button
          ref={cancel}
          type="button"
          className="nt-ask-plain"
          onClick={() => {
            if (waiting === undefined) onCancel();
          }}
        >
          {words.text("common.cancel")}
        </button>
      </div>
      {waiting === undefined ? null : <OpeningWindow words={waiting} />}
    </dialog>,
    document.body,
  );
}
