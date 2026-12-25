// The grown-ups' PIN of grown-up mode, as the mockup's `solve-grown-*`: a modal <dialog> over the
// dimmed screen — the padlock, its name, its line, four dots and a keypad of 3 × 4 with Cancel and
// the delete key. The account's PIN is asked and api checks it, the cover standing at once: a wrong
// one clears the dots and says in red how many tries are left, the right one turns the mode on. On
// an account with no PIN and no child the dialog sets one, four digits and the same four again; with
// a child on it a fresh sign-in comes first, so that no child sets the PIN of the grown-ups. The
// screen under the dialog is inert, Escape and Cancel close it, the digits come by the keyboard too,
// and the focus goes back to the key that opened it.
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLearner } from "../account/AccountGate.tsx";
import { PIN_LENGTH, resetPin, setPin } from "../account/children.ts";
import { keyOfPad } from "../account/PinPad.tsx";
import { usePinCheck } from "../account/PinSheet.tsx";
import { usePinSteps } from "../account/usePinSteps.ts";
import { useApi } from "../api/ApiContext.tsx";
import type { Failure } from "../api/failure.ts";
import { idempotencyKey } from "../api/keys.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { OpeningWindow, type WaitWords } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { FreshSignIn } from "../signin/FreshSignIn.tsx";
import { ReadAloud } from "../voice/ReadAloud.tsx";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

interface PadProps {
  readonly title: string;
  /** Over the line, to the child who pressed what only an adult may: read aloud too. */
  readonly call?: string | undefined;
  readonly line: string;
  /** In place of the line, in red: what was wrong. */
  readonly said: string | undefined;
  readonly entered: number;
  /** A request of the PIN is under way: the cover, with these words. */
  readonly waiting: WaitWords | undefined;
  readonly onDigit: (digit: string) => void;
  readonly onDelete: () => void;
  readonly onCancel: () => void;
}

/** The dialog itself, with its keypad. */
function Pad({
  title,
  call,
  line,
  said,
  entered,
  waiting,
  onDigit,
  onDelete,
  onCancel,
}: PadProps): ReactNode {
  const { language, words } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    return () => shown.close();
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onKeyDown={(event) => {
        const key = keyOfPad(event.key);
        if (key === undefined) return;
        event.preventDefault();
        if (key === "delete") onDelete();
        else onDigit(key);
      }}
    >
      <span className="nt-pin-lock" aria-hidden="true">
        <Icon value="pin-lock" />
      </span>
      <h2 id={id} className="nt-pin-title">
        {title}
      </h2>
      {call === undefined ? null : (
        <div className="nt-pin-call">
          <p>{call}</p>
          <ReadAloud phrases={[{ text: `${call}.`, language }]} language={language} />
        </div>
      )}
      {said === undefined ? (
        <p className="nt-pin-line">{line}</p>
      ) : (
        <p className="nt-pin-line" data-wrong="true" role="alert">
          {said}
        </p>
      )}
      <span
        className="nt-pin-dots"
        role="img"
        aria-label={words.text("grown.pin-dots", { n: entered })}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the dots are the PIN's places.
          <span key={i} data-on={i < entered} />
        ))}
      </span>
      <div className="nt-pin-keys">
        {KEYS.map((digit) => (
          <button
            key={digit}
            type="button"
            className="nt-pin-key nt-pin-digit"
            onClick={() => onDigit(digit)}
          >
            {digit}
          </button>
        ))}
        <button type="button" className="nt-pin-key nt-pin-cancel" onClick={onCancel}>
          {words.text("grown.pin-cancel")}
        </button>
        <button type="button" className="nt-pin-key nt-pin-digit" onClick={() => onDigit("0")}>
          0
        </button>
        <IconButton value="pin-delete" className="nt-pin-key nt-pin-delete" onClick={onDelete} />
      </div>
      {waiting === undefined ? null : <OpeningWindow words={waiting} />}
    </dialog>,
    document.body,
  );
}

/** What the PIN opens, over its line: grown-up mode, unless another part of the screen asks it. */
export interface PinWords {
  readonly title: string;
  readonly call?: string;
  readonly line: string;
}

interface PinProps {
  /** What the PIN is asked for, where it is not grown-up mode. */
  readonly of?: PinWords | undefined;
  /** The PIN entered, or set: the mode is on. */
  readonly onRight: () => void;
  readonly onCancel: () => void;
}

/** The account's PIN asked. */
function AskPin({ of, onRight, onCancel }: PinProps) {
  const { words } = useLanguage();
  const { pin, said, checking, digit, back } = usePinCheck(onRight);
  return (
    <Pad
      title={of?.title ?? words.text("grown.mode")}
      call={of?.call}
      line={of?.line ?? words.text("grown.pin-line")}
      said={said}
      entered={pin.length}
      waiting={checking ? "pin.checking" : undefined}
      onDigit={digit}
      onDelete={back}
      onCancel={onCancel}
    />
  );
}

/** The account's first PIN set: by `SetPin`, or by `ResetPin` past a fresh sign-in. */
function SetPin({
  signedIn,
  onSet,
  onRight,
  onCancel,
  onElsewhere,
  onSignInAgain,
}: PinProps & {
  readonly signedIn: boolean;
  /** api set the PIN, whether or not the dialog still stands. */
  readonly onSet: () => void;
  /** The PIN was set meanwhile on another device: it is asked instead. */
  readonly onElsewhere: () => void;
  /** api found the sign-in too old for it. */
  readonly onSignInAgain: () => void;
}) {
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
  const send = async (pin: string): Promise<Failure | undefined> => {
    if (signedIn) {
      const failure = await resetPin(api, pin, idempotencyKey());
      if (failure === undefined) onSet();
      if (!mounted.current) return undefined;
      if (failure === undefined) onRight();
      else if (failure.kind === "fresh-sign-in") onSignInAgain();
      else return failure;
      return undefined;
    }
    const result = await setPin(api, pin, idempotencyKey());
    if (result.kind === "right" || result.kind === "set-already") onSet();
    if (!mounted.current) return undefined;
    if (result.kind === "right") onRight();
    else if (result.kind === "set-already") onElsewhere();
    return result.kind === "failed" ? result.failure : undefined;
  };
  const { typed, said, digit, back } = usePinSteps({
    again,
    onFirst: () => setAgain(true),
    onDiffer: () => setAgain(false),
    onSet: async (pin) => {
      setSetting(true);
      const failure = await send(pin);
      if (mounted.current) {
        setSetting(false);
        setAgain(false);
      }
      return failure;
    },
  });
  return (
    <Pad
      title={words.text(again ? "pin.again" : "pin.set")}
      line={words.text("grown.set-line")}
      said={said}
      entered={typed.length}
      waiting={setting ? "pin.setting" : undefined}
      onDigit={digit}
      onDelete={back}
      onCancel={() => {
        // A PIN on its way to api is not taken back by Escape.
        if (!setting) onCancel();
      }}
    />
  );
}

/**
 * What stands between grown-up mode's key and the mode: `onRight` once the account's PIN is entered,
 * or set where it had none. With no learner, as in a screen's own test, the PIN is asked.
 */
export function GrownPin({ of, onRight, onCancel }: PinProps) {
  const { words } = useLanguage();
  const held = useLearner()?.grownUpsPin;
  const [step, setStep] = useState(held?.state ?? "set");
  const [signedIn, setSignedIn] = useState(false);
  // The key that opened it all, whichever dialogs came between: the focus goes back to it.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    },
    [opener],
  );
  if (step === "set") return <AskPin of={of} onRight={onRight} onCancel={onCancel} />;
  if (step === "sign-in") {
    return (
      <FreshSignIn
        why={words.text("pin.none")}
        waiting="signin.signing"
        act={async () => undefined}
        onDone={() => {
          setSignedIn(true);
          setStep("none");
        }}
        onClose={onCancel}
      />
    );
  }
  return (
    <SetPin
      signedIn={signedIn}
      onSet={() => held?.onSet()}
      onRight={onRight}
      onElsewhere={() => setStep("set")}
      onSignInAgain={() => setStep("sign-in")}
      onCancel={onCancel}
    />
  );
}
