// A PIN set: four digits, then the same four again; two that differ go back to the first with why.
// The steps of adding a learner, a new PIN past a forgotten one and the PIN of grown-up mode on the
// sheet share it, each with its own screen or dialog and the step in its hands.
import { useEffect, useRef, useState } from "react";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { PIN_LENGTH } from "./children.ts";

export interface PinStepsOf {
  /** The second step stands: the same four again. */
  readonly again: boolean;
  readonly onFirst: () => void;
  readonly onDiffer: () => void;
  /** The PIN to set: what failed, if anything did. */
  readonly onSet: (pin: string) => Promise<Failure | undefined>;
}

/** The digits typed, what was said of them, and the keys. */
export interface PinTyped {
  readonly typed: string;
  readonly said: string | undefined;
  readonly digit: (value: string) => void;
  readonly back: () => void;
}

export function usePinSteps({ again, onFirst, onDiffer, onSet }: PinStepsOf): PinTyped {
  const { words } = useLanguage();
  const [typed, setTyped] = useState("");
  const [said, setSaid] = useState<string | undefined>(undefined);
  const first = useRef("");
  const entered = useRef("");
  const busy = useRef(false);
  const set = (next: string) => {
    entered.current = next;
    setTyped(next);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a step's digits start afresh.
  useEffect(() => set(""), [again]);
  const full = async (pin: string) => {
    if (!again) {
      first.current = pin;
      onFirst();
      return;
    }
    if (pin !== first.current) {
      first.current = "";
      setSaid(words.text("pin.differ"));
      onDiffer();
      return;
    }
    busy.current = true;
    const failure = await onSet(pin);
    busy.current = false;
    first.current = "";
    set("");
    if (failure !== undefined) setSaid(failureText(failure, words));
  };
  const digit = (value: string) => {
    if (busy.current || entered.current.length >= PIN_LENGTH) return;
    const next = entered.current + value;
    set(next);
    setSaid(undefined);
    if (next.length === PIN_LENGTH) void full(next);
  };
  const back = () => {
    if (!busy.current) set(entered.current.slice(0, -1));
  };
  return { typed, said, digit, back };
}
