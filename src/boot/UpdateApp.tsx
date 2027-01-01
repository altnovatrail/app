// "Update the app": what the native shell shows where a page offers a reload, which there opens the
// same build again. A window over whatever is shown, which stays as it was: nothing under it closes,
// and the work goes on being kept. The service is rolled out without waiting for the build of the
// app, so the window says that the update may not be there yet, and may be put off: an old build
// still does all that the service has not changed. It may not where a newer build has opened the
// storage: this one could keep none of the work done after.
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { openTestFlight } from "../shell/testflight.ts";

/** The press that opens TestFlight, and whether the last one opened nothing. */
export function useTestFlight(): { readonly open: () => void; readonly unopened: boolean } {
  const [unopened, setUnopened] = useState(false);
  const open = useCallback(() => {
    setUnopened(false);
    void openTestFlight().then((opened) => setUnopened(!opened));
  }, []);
  return { open, unopened };
}

/** Why the build is too old: the service refused it, or the storage is a newer build's. */
export type Outdated = "refused" | "storage";

export function UpdateApp({
  why = "refused",
  onLater,
}: {
  readonly why?: Outdated;
  readonly onLater: () => void;
}) {
  const { language, words } = useLanguage();
  const { open, unopened } = useTestFlight();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const window_ = dialog.current;
    window_?.showModal();
    // The window comes by itself, maybe in the middle of typing: a Space or an Enter meant for the
    // field must press nothing here.
    heading.current?.focus();
    return () => {
      window_?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      lang={language}
      className="nt-pin nt-ask"
      aria-labelledby={id}
      aria-describedby={`${id}-line`}
      onCancel={(event) => {
        event.preventDefault();
        if (why === "refused") onLater();
      }}
    >
      <h2 id={id} ref={heading} tabIndex={-1} className="nt-pin-title">
        {words.text("boot.update")}
      </h2>
      <p id={`${id}-line`} className="nt-pin-line">
        {words.text(why === "storage" ? "boot.update-storage" : "boot.update-line")}
      </p>
      <p role="status" className="nt-ask-said">
        {unopened ? words.text("boot.update-unopened") : null}
      </p>
      <div className="nt-ask-actions">
        <button type="button" className="nt-ask-act" data-tone="main" onClick={open}>
          {words.text("boot.update-open")}
        </button>
        {why === "refused" ? (
          <button type="button" className="nt-ask-plain" onClick={onLater}>
            {words.text("boot.update-later")}
          </button>
        ) : null}
      </div>
    </dialog>
  );
}
