// The fresh sign-in that an action of the account asks before api takes it, as the mockup's
// `settings-delete-signin`: a modal <dialog> over the dimmed screen — "Sign in again", why, Google's
// own button and Cancel. A press opens Google's window for the user signed in here, the cover
// standing at once; once signed in again, the action goes under the cover with its own words, and
// what it came to closes the dialog or says why in it: a window closed says nothing, another
// Google account, a blocked window, a sign-in api still finds too old, and a failure of the action
// each say so, and the button is there to press again. Escape and Cancel close it, and the focus
// goes back to what opened it.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { OpeningWindow, type WaitWords } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import googleG from "./google-g.svg";
import { useSignIn } from "./SignInContext.tsx";
import type { SignInResult } from "./service.ts";

export interface FreshSignInProps {
  /** Why it is asked, under its heading. */
  readonly why: string;
  /** What the cover says while the action goes. */
  readonly waiting: WaitWords;
  /**
   * The action, once signed in again, with Google's access token where the window gave one: none
   * when it is done, else what it came to.
   */
  readonly act: (accessToken: string | undefined) => Promise<Failure | undefined>;
  /** The action is done. */
  readonly onDone: () => void;
  readonly onClose: () => void;
}

/** What a window of the fresh sign-in that did not sign in says; one closed says nothing. */
function windowText(result: SignInResult, words: Words): string | undefined {
  switch (result.kind) {
    case "done":
    case "closed":
      return undefined;
    case "mismatch":
      return words.text("signin.mismatch");
    case "blocked":
      return words.text("signin.blocked");
    case "offline":
      return words.text("boot.offline");
    default:
      return words.text("signin.failed");
  }
}

export function FreshSignIn({ why, waiting, act, onDone, onClose }: FreshSignInProps) {
  const { words } = useLanguage();
  const service = useSignIn();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [wait, setWait] = useState<WaitWords | undefined>(undefined);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const done = useRef({ onDone, onClose });
  done.current = { onDone, onClose };
  const opener = useRef<Element | null>(null);
  const mounted = useRef(true);
  useLayoutEffect(() => {
    opener.current = document.activeElement;
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    return () => shown.close();
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);

  const press = async () => {
    if (wait !== undefined) return;
    setSaid(undefined);
    // The window opens within the press itself, before anything is awaited, or the browser blocks it.
    setWait("signin.signing");
    const result = await service.reauthenticate();
    if (!mounted.current) return;
    if (result.kind !== "done") {
      setWait(undefined);
      setSaid(windowText(result, words));
      return;
    }
    setWait(waiting);
    const failure = await act(result.accessToken);
    if (!mounted.current) return;
    setWait(undefined);
    if (failure === undefined) {
      done.current.onDone();
      return;
    }
    setSaid(
      failure.kind === "fresh-sign-in"
        ? words.text("signin.not-fresh")
        : failureText(failure, words),
    );
  };

  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin nt-ask"
      role="alertdialog"
      aria-labelledby={title}
      aria-describedby={`${title}-line`}
      onCancel={(event) => {
        event.preventDefault();
        if (wait === undefined) done.current.onClose();
      }}
    >
      <h2 id={title} className="nt-pin-title">
        {words.text("signin.again")}
      </h2>
      <p id={`${title}-line`} className="nt-pin-line">
        {why}
      </p>
      {said === undefined ? null : (
        <p role="alert" className="nt-error nt-ask-said">
          {said}
        </p>
      )}
      <div className="nt-ask-actions">
        <button type="button" className="nt-ask-google" onClick={() => void press()}>
          <img src={googleG} alt="" width="20" height="20" />
          {words.text("signin.google")}
        </button>
        <button
          type="button"
          className="nt-ask-plain"
          onClick={() => {
            if (wait === undefined) done.current.onClose();
          }}
        >
          {words.text("common.cancel")}
        </button>
      </div>
      {wait === undefined ? null : <OpeningWindow words={wait} />}
    </dialog>,
    document.body,
  );
}
