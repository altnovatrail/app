// A question of the account in Settings, as the mockup's `settings-delete`: a modal <dialog> over
// the dimmed screen, as the grown-ups' PIN is drawn — its question, its line, its buttons one under
// another, the first the action in its colour, and Cancel last. The screen under it is inert; the
// focus opens on Cancel, so that a press again by habit deletes nothing; Escape is Cancel, and the
// focus goes back to what was pressed.
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../i18n/LanguageContext.tsx";

/** A button of the question: its words, and its colour — red for one that deletes. */
export interface AskAction {
  readonly label: string;
  readonly tone: "danger";
  readonly onPress: () => void;
}

export function AskDialog({
  title,
  line,
  actions,
  onCancel,
}: {
  readonly title: string;
  readonly line: string;
  readonly actions: readonly AskAction[];
  readonly onCancel: () => void;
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
    return () => shown.close();
  }, []);
  useEffect(
    () => () => {
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    },
    [],
  );
  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin nt-ask"
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={`${id}-line`}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id={id} className="nt-pin-title">
        {title}
      </h2>
      <p id={`${id}-line`} className="nt-pin-line">
        {line}
      </p>
      <div className="nt-ask-actions">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            className="nt-ask-act"
            data-tone={action.tone}
            onClick={action.onPress}
          >
            {action.label}
          </button>
        ))}
        <button ref={cancel} type="button" className="nt-ask-plain" onClick={onCancel}>
          {words.text("common.cancel")}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
