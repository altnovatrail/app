// The keypad of the grown-ups' PIN on the way in, as the mockup's: four dots, filled as the digits
// come, and round keys of 3 × 4 — the digits, a blank, 0 and the delete key. The digits come by
// the keyboard too, by the screen it stands on. On the sky's dark card the keys are of glass, on
// the PIN's white card grey; the screen's own class says which.
import type { ReactNode } from "react";
import { IconButton } from "../app/IconButton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { PIN_LENGTH } from "./children.ts";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export interface PinPadProps {
  /** How many digits are entered. */
  readonly entered: number;
  /** What stands between the dots and the keys: the line of a PIN that differs. */
  readonly between?: ReactNode;
  readonly onDigit: (digit: string) => void;
  readonly onDelete: () => void;
}

export function PinPad({ entered, between, onDigit, onDelete }: PinPadProps) {
  const { words } = useLanguage();
  return (
    <>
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
      {between}
      <div className="nt-pinpad">
        {DIGITS.map((digit) => (
          <button
            key={digit}
            type="button"
            className="nt-pinpad-key"
            onClick={() => onDigit(digit)}
          >
            {digit}
          </button>
        ))}
        <span aria-hidden="true" />
        <button type="button" className="nt-pinpad-key" onClick={() => onDigit("0")}>
          0
        </button>
        <IconButton value="pin-delete" className="nt-pinpad-delete" onClick={onDelete} />
      </div>
    </>
  );
}

/** A key of the keyboard as the keypad's: a digit, the delete key, or nothing of it. */
export function keyOfPad(key: string): string | "delete" | undefined {
  if (/^[0-9]$/.test(key)) return key;
  return key === "Backspace" ? "delete" : undefined;
}
