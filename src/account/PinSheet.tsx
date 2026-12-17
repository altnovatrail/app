// The grown-ups' PIN on "Who is learning?", as the mockup's `who-pin` and `who-add-pin`: a white
// card over the sky dimmed — the lock, "Enter your PIN", what it opens, four dots and the keypad.
// Four digits go to api, which keeps the counter of wrong ones: the cover stands at once while it
// checks, a wrong PIN clears the dots and says in red, in place of what it opens, how many tries
// are left, and a closed input says when it opens. The digits come by the keys, the keyboard and a
// paste. It is a modal <dialog>: the screen under it is inert, Escape, a tap outside it and, on a
// phone, its × close it, and the focus goes back to the card that opened it.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApi } from "../api/ApiContext.tsx";
import { idempotencyKey } from "../api/keys.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { dateTimeFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { PIN_LENGTH, type PinResult, verifyPin } from "./children.ts";
import { keyOfPad, PinPad } from "./PinPad.tsx";

export interface PinSheetProps {
  /** What the PIN opens, under its heading. */
  readonly why: string;
  readonly onRight: () => void;
  readonly onClose: () => void;
}

export function PinSheet({ why, onRight, onClose }: PinSheetProps) {
  const { language, words } = useLanguage();
  const api = useApi();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pin, setPin] = useState("");
  const [said, setSaid] = useState<string | undefined>(undefined);
  const [checking, setChecking] = useState(false);
  // The digits as they stand between two renders: keys pressed fast each see the one before.
  const entered = useRef("");
  const done = useRef({ onRight, onClose });
  done.current = { onRight, onClose };
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current = document.activeElement;
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    // A tap outside is a press and a release both on the backdrop.
    const beyond = (event: MouseEvent) => {
      const box = shown.getBoundingClientRect();
      return (
        event.target === shown &&
        (event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom)
      );
    };
    let pressed = false;
    const press = (event: PointerEvent) => {
      pressed = beyond(event);
    };
    const outside = (event: MouseEvent) => {
      if (pressed && beyond(event)) done.current.onClose();
      pressed = false;
    };
    shown.addEventListener("pointerdown", press);
    shown.addEventListener("click", outside);
    return () => {
      shown.removeEventListener("pointerdown", press);
      shown.removeEventListener("click", outside);
      shown.close();
    };
  }, []);
  // A check that answers once the sheet is closed opens nothing: the owner closed it.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);

  const set = (next: string) => {
    entered.current = next;
    setPin(next);
  };
  const told = (result: PinResult): string | undefined => {
    switch (result.kind) {
      case "wrong":
        return words.text("pin.wrong", { count: result.left });
      case "locked":
        return result.until === undefined
          ? words.text("pin.locked-later")
          : words.text("pin.locked", {
              time: dateTimeFormat(language, { timeStyle: "short" }).format(result.until),
            });
      case "failed":
        return failureText(result.failure, words);
      default:
        return undefined;
    }
  };
  const check = async (typed: string) => {
    setChecking(true);
    const result = await verifyPin(api, typed, idempotencyKey());
    if (!mounted.current) return;
    setChecking(false);
    set("");
    if (result.kind === "right") done.current.onRight();
    else setSaid(told(result));
  };
  const digit = (value: string) => {
    if (checking || entered.current.length >= PIN_LENGTH) return;
    const next = entered.current + value;
    set(next);
    setSaid(undefined);
    if (next.length === PIN_LENGTH) void check(next);
  };
  const back = () => {
    if (!checking) set(entered.current.slice(0, -1));
  };

  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin-sheet"
      aria-labelledby="nt-pin-sheet-title"
      onCancel={(event) => {
        event.preventDefault();
        done.current.onClose();
      }}
      onKeyDown={(event) => {
        const key = keyOfPad(event.key);
        if (key === undefined) return;
        event.preventDefault();
        if (key === "delete") back();
        else digit(key);
      }}
      onPaste={(event) => {
        // A PIN kept elsewhere may be pasted: there is no field, so the sheet takes its digits.
        const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
        if (pasted === "") return;
        event.preventDefault();
        for (const each of pasted) digit(each);
      }}
    >
      <IconButton value="close" className="nt-pin-sheet-x" onClick={() => done.current.onClose()} />
      <span className="nt-pin-sheet-lock" aria-hidden="true">
        <Icon value="pin-lock" />
      </span>
      <h2 id="nt-pin-sheet-title">{words.text("pin.enter")}</h2>
      {said === undefined ? (
        <p className="nt-pin-sheet-why">{why}</p>
      ) : (
        <p className="nt-pin-sheet-why" data-wrong="true" role="alert">
          {said}
        </p>
      )}
      <PinPad entered={pin.length} onDigit={digit} onDelete={back} />
      {checking ? <OpeningWindow words="pin.checking" /> : null}
    </dialog>,
    document.body,
  );
}
