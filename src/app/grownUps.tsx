// The grown-ups' PIN before one act on a screen of a child's profile, asked in the profile's menu,
// where the PIN of Settings stands: what the act is stands under "Enter the PIN", and the PIN opens
// that act alone, each time anew. The menu listens for it, LearnerMenu.tsx.
import { type ReactNode, useEffect, useRef } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { Icon } from "./Icon.tsx";

/** The words of a button behind the PIN: a lock before them, and after them its words to a reader. */
export function Locked({ children }: { readonly children: ReactNode }) {
  const { words } = useLanguage();
  return (
    <>
      <Icon value="pin-lock" />
      {children}
      <span className="nt-hidden-label">{words.text("learner.behind-pin")}</span>
    </>
  );
}

/** One act of a grown-up's, for which the menu asks the PIN. */
export interface GrownUpsAct {
  /** What the PIN opens: "To set the goal for the tutor". */
  readonly why: string;
  /** What the grown-up should know of the act before it, behind the PIN alone. */
  readonly note?: string | undefined;
  /** The PIN entered: the act. */
  readonly onRight: () => void;
  /** The menu closed, or left for its rows, with no PIN. */
  readonly onCancel?: (() => void) | undefined;
  /** What takes the focus once the menu closes with no PIN, or has nothing else to give it to. */
  readonly back?: (() => HTMLElement | null) | undefined;
}

/** What the profile's menu listens for to open on the PIN. */
export const GROWN_UPS_ASKED = "novatrail-grown-ups-asked";

/** Opens the profile's menu on the PIN, for this act. */
export function askGrownUps(act: GrownUpsAct): void {
  window.dispatchEvent(new CustomEvent<GrownUpsAct>(GROWN_UPS_ASKED, { detail: act }));
}

/** The PIN asked in the menu while this stands, for what takes a PIN as a part of its screen. */
export function GrownUpsAsked(act: GrownUpsAct) {
  const now = useRef(act);
  now.current = act;
  useEffect(() => {
    askGrownUps({
      why: now.current.why,
      note: now.current.note,
      onRight: () => now.current.onRight(),
      onCancel: () => now.current.onCancel?.(),
      back: () => now.current.back?.() ?? null,
    });
  }, []);
  return null;
}
