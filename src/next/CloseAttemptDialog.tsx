// The warning before a press that asks the engine's choice while an attempt is open outside a
// lesson: the choice closes that attempt for good, and its work cannot be gone back to. A modal
// <dialog> over the dimmed screen, as the profile page's question is drawn — its question, its line,
// and Start and Cancel. Escape is Cancel, and the focus goes back to what was pressed, inside an
// element's shadow root too, where the document's own active element is only the element.
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../i18n/LanguageContext.tsx";

/** The element the focus is on, through the shadow roots it is inside. */
function focused(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
  return active;
}

export function CloseAttemptDialog({
  onStart,
  onCancel,
}: {
  readonly onStart: () => void;
  readonly onCancel: () => void;
}) {
  const { words } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current = focused();
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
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
      className="nt-pin nt-unsaved"
      role="alertdialog"
      aria-labelledby={title}
      aria-describedby={`${title}-line`}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id={title} className="nt-pin-title">
        {words.text("next.leave-title")}
      </h2>
      <p id={`${title}-line`} className="nt-pin-line">
        {words.text("next.leave-line")}
      </p>
      <div className="nt-unsaved-actions">
        <button type="button" className="nt-unsaved-save" onClick={onStart}>
          {words.text("next.leave-start")}
        </button>
        <button type="button" className="nt-unsaved-cancel" onClick={onCancel}>
          {words.text("common.cancel")}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
