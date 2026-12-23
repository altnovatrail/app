// The sign-in screen: the mockup's `signin`, in the frame of the way in, in the
// language of the device, whose pill is in its corner, and Google's window on a press, the button
// Google's own — its light theme and its "G", as Google's rules ask — saying so while
// the window is open. What came of the last window is a line below its button; a project that does
// not take this copy has the line for whoever deployed it. Below, the line that accounts are for
// grown-ups alone, and at the card's foot the way to the legal texts, by a button that holds the
// word "privacy": the privacy policy's sheet over the screen, as the mockup's, whose foot leads
// to its page and from there to the rest.
import { useState } from "react";
import { Spark } from "../app/Brand.tsx";
import type { Route } from "../app/router.ts";
import { operatorLine } from "../boot/Screens.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LanguagePill } from "../i18n/LanguagePill.tsx";
import type { Words } from "../i18n/words.ts";
import { ReadLegalSheet } from "../legal/LegalSheet.tsx";
import googleG from "./google-g.svg";
import type { SignInResult } from "./service.ts";
import { WelcomeScreen } from "./Welcome.tsx";

export interface SignInScreenProps {
  /** Opens the window; the screen stays until the account comes. */
  readonly onSignIn: () => Promise<SignInResult>;
  /** What came of the last window. */
  readonly result?: SignInResult;
  /** The last sign-out did not erase all of the account. */
  readonly left?: boolean;
  /** The account was deleted, and its link with Google may have stayed in the Google Account. */
  readonly linked?: boolean;
  /** Opens a legal page, from the privacy policy's sheet. */
  readonly onLegal: (page: Route) => void;
}

function resultText(result: SignInResult, words: Words): string | undefined {
  switch (result.kind) {
    case "blocked":
      return words.text("signin.blocked");
    case "offline":
      return words.text("boot.offline");
    case "unconfigured":
      return words.text("boot.unconfigured");
    case "unknown":
      return words.text("signin.failed");
    default:
      return undefined;
  }
}

export function SignInScreen({
  onSignIn,
  result,
  left = false,
  linked = false,
  onLegal,
}: SignInScreenProps) {
  const { words } = useLanguage();
  const [pending, setPending] = useState(false);
  const [sheet, setSheet] = useState(false);
  const line = result === undefined ? undefined : resultText(result, words);
  return (
    <WelcomeScreen
      title={words.text("signin.title")}
      first
      lead={
        <span className="nt-welcome-mark" aria-hidden="true">
          <Spark />
        </span>
      }
      corner={<LanguagePill />}
      onLegal={() => setSheet(true)}
      over={
        sheet ? (
          <ReadLegalSheet id="privacy-policy" onClose={() => setSheet(false)} onPage={onLegal} />
        ) : null
      }
    >
      <p className="nt-lead">{words.text("signin.intro")}</p>
      {left ? <p role="status">{words.text("signout.left")}</p> : null}
      {linked ? <p role="status">{words.text("account.link-left")}</p> : null}
      <button
        type="button"
        className="nt-main nt-google"
        disabled={pending}
        onClick={() => {
          setPending(true);
          void onSignIn().finally(() => setPending(false));
        }}
      >
        {pending ? (
          <>
            <span className="nt-spin" aria-hidden="true" />
            {words.text("signin.signing")}
          </>
        ) : (
          <>
            <img src={googleG} alt="" width="20" height="20" />
            {words.text("signin.google")}
          </>
        )}
      </button>
      {line === undefined ? null : (
        <div role="alert" className="nt-welcome-alert">
          <p className="nt-error">{line}</p>
          {result?.kind === "unconfigured" ? (
            <p lang="en" data-operator="">
              {operatorLine(`the sign-in service refused this copy: auth/${result.code}`)}
            </p>
          ) : null}
        </div>
      )}
      <p className="nt-note">
        <span className="nt-note-age" aria-hidden="true">
          18
        </span>
        <span>{words.text("signin.grown-ups")}</span>
      </p>
    </WelcomeScreen>
  );
}
