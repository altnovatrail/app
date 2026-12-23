// A new grown-ups' PIN past a forgotten one, or the first one of an account that holds a child and
// has none, as the mockup's `who-pin-new`: on the sky of "Who is
// learning?", the dark card of adding a learner — its bar, "A new PIN" between Back and Close, the
// lock —, four digits and the same four again, then `ResetPin` under the cover, which also opens
// the input if wrong PINs had closed it. It comes right after a fresh sign-in, which `ResetPin`
// checks last: a sign-in api finds too old by then asks it again, and any other failure is said on
// the first step. Close goes back with the PIN as it was, or as an answer still awaited sets it: a
// screen closed hears no answer.
import { useEffect, useRef, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { idempotencyKey } from "../api/keys.ts";
import { Brand } from "../app/Brand.tsx";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { Screen } from "../app/Screen.tsx";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { PinSteps } from "./AddLearner.tsx";
import { resetPin } from "./children.ts";
import { Stars } from "./Stars.tsx";

export interface NewPinProps {
  /** The account has no PIN yet: nothing of an old one is said. */
  readonly first?: boolean;
  /** The new PIN is set. */
  readonly onSet: () => void;
  /** api found the sign-in too old for it: it is asked again. */
  readonly onSignInAgain: () => void;
  readonly onClose: () => void;
}

export function NewPin({ first = false, onSet, onSignInAgain, onClose }: NewPinProps) {
  const api = useApi();
  const { words } = useLanguage();
  const [again, setAgain] = useState(false);
  const [setting, setSetting] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return (
    <Screen
      title={words.text(again ? "pin.again" : first ? "pin.set" : "pin.new")}
      layout="profiles"
      before={
        <>
          <Stars />
          <div className="nt-profiles-top">
            <Brand className="nt-brand" />
          </div>
        </>
      }
      lead={
        <>
          <div className="nt-add-bar">
            {again ? (
              <button type="button" className="nt-link nt-back" onClick={() => setAgain(false)}>
                <Icon value="back" />
                {words.text("icon.back")}
              </button>
            ) : (
              <span />
            )}
            <span className="nt-add-step">{words.text("pin.new-step")}</span>
            <IconButton value="close" onClick={onClose} />
          </div>
          <span className="nt-add-lock" aria-hidden="true">
            <Icon value="pin-lock" />
          </span>
        </>
      }
    >
      <PinSteps
        line={words.text(first ? "pin.set-line" : "pin.new-line")}
        again={again}
        onFirst={() => setAgain(true)}
        onDiffer={() => setAgain(false)}
        onSet={async (pin) => {
          setSetting(true);
          const failure = await resetPin(api, pin, idempotencyKey());
          if (!mounted.current) return undefined;
          setSetting(false);
          if (failure === undefined) {
            onSet();
            return undefined;
          }
          setAgain(false);
          if (failure.kind === "fresh-sign-in") {
            onSignInAgain();
            return undefined;
          }
          return failure;
        }}
      />
      {setting ? <OpeningWindow words="pin.setting" /> : null}
    </Screen>
  );
}
