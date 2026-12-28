// The pop-over of the line marker of "Show where", as the mockup's `module-task-marker`: the rung's
// words at the marker the learner pressed. In its head "Tutor", the ladder's dots and "Hint 1 of 3",
// the flag of "Report a problem", off the head while words come,
// and the close; what a report sent came to stands under the head; then the words — "In other words
// ·" before those "Explain differently" gave —, or while words come the tutor's sign of writing,
// with no skeleton and no cover; under them "Explain differently", off once it was asked on the
// rung, or "Ask again" in its place, and "More hint", none on the last rung. From 600 CSS px it hangs under the marker, or above
// it where below has no room, 300 px wide, its arrow at the marker, and follows the marker as the
// sheet scrolls under it; below 600 it is a sheet from the bottom, as every pop-over. It is a modal
// dialog: Escape, the close and a tap outside it — on the marker too — close it, and the focus goes
// back to where it was.
import type { CanvasElement, PictureBox } from "@altnovatrail/spec/canvas";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { hang } from "../app/hang.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { ExplainButton, type ExplainParts } from "../solving/TutorWords.tsx";
import { heldText } from "./statement.ts";

export interface MarkerHintProps {
  /** Where the marker stood in the viewport when it was pressed, in CSS px. */
  readonly at: PictureBox;
  /** The sheet the marker is on: the pop-over follows it as the sheet scrolls. */
  readonly sheet: RefObject<CanvasElement | null>;
  /** The rung the words are, and how many the ladder has. */
  readonly rung: number;
  readonly of: number;
  /** The rung's words; none while none came. */
  readonly words: string | undefined;
  /** The words are "Explain differently"'s: the same rung put another way. */
  readonly other: boolean;
  /** The language of the words, their `lang`. */
  readonly language: string | undefined;
  /** Words are on their way — More hint's or Explain differently's: the tutor is writing. */
  readonly writing: boolean;
  /** What a request of words came to when it gave none, or why platform AI gave none of its own. */
  readonly note?: string | undefined;
  /** "Explain differently", while the rung has the right to it; none, and its button is off. */
  readonly onExplain?: ExplainParts["onExplain"];
  /** "Ask again" in its place, on a rung whose words came without the own key. */
  readonly onAskAgain?: ExplainParts["onAskAgain"];
  readonly againWaits?: boolean;
  /** "More hint"; none on the last rung, and its button is not drawn. */
  readonly onMore?: (() => void) | undefined;
  /** The flag of "Report a problem" with the words. */
  readonly report?: ReactNode;
  readonly onClose: () => void;
}

/** The pop-over's width from 600 CSS px, as the mockup's. */
const WIDTH = 300;
/** Between the marker and the pop-over, CSS px: the mockup's 10. */
const GAP = 10;
/** The arrow's side, how far past the marker's start it stands, and the least it keeps from either end. */
const ARROW = { size: 12, at: 28, inset: 16 };

export function MarkerHint({
  at,
  sheet,
  rung,
  of,
  words: text,
  other,
  language,
  writing,
  note,
  onExplain,
  onAskAgain,
  againWaits,
  onMore,
  report,
  onClose,
}: MarkerHintProps) {
  const { words } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closed = useRef(onClose);
  closed.current = onClose;
  const pressed = useRef(at);
  pressed.current = at;

  useLayoutEffect(() => {
    const shown = dialog.current;
    if (shown === null) return;
    // The focus before it opened, inside the sheet's own tree too: the marker pressed by a key.
    let before: Element | null = document.activeElement;
    while (before?.shadowRoot?.activeElement != null) before = before.shadowRoot.activeElement;
    shown.showModal();
    body.current?.focus({ preventScroll: true });
    // Placed at the marker where it stands now: it moves as the sheet scrolls, and is gone from the
    // sheet's tree while none stands.
    const place = () => {
      const marker = sheet.current?.shadowRoot?.querySelector("g.marker")?.getBoundingClientRect();
      const { x, y, width, height } =
        marker === undefined || marker.width === 0 ? pressed.current : marker;
      const view = {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      };
      const wide = Math.min(WIDTH, shown.offsetWidth);
      const hung = hang(
        { left: x, top: y, right: x + width, bottom: y + height },
        wide,
        shown.offsetHeight,
        view,
        false,
        GAP,
      );
      shown.style.setProperty("--nt-pop-left", `${hung.left}px`);
      shown.style.setProperty("--nt-pop-top", `${hung.top}px`);
      shown.style.setProperty("--nt-pop-origin", hung.origin);
      const arrow = Math.min(x + ARROW.at - hung.left, wide - ARROW.inset - ARROW.size);
      shown.style.setProperty("--nt-pop-arrow", `${Math.max(ARROW.inset, arrow)}px`);
      shown.dataset.side = hung.origin.startsWith("top") ? "below" : "above";
    };
    place();
    const grown = new ResizeObserver(place);
    grown.observe(shown);
    const root = sheet.current?.shadowRoot;
    // The sheet scrolls inside its own tree, whose scroll reaches no listener outside it.
    root?.addEventListener("scroll", place, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    // A tap outside is a press and a release both on its backdrop, outside its box.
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
    let down = false;
    const press = (event: PointerEvent) => {
      down = beyond(event);
    };
    const outside = (event: MouseEvent) => {
      if (down && beyond(event)) closed.current();
      down = false;
    };
    shown.addEventListener("pointerdown", press);
    shown.addEventListener("click", outside);
    return () => {
      grown.disconnect();
      root?.removeEventListener("scroll", place, true);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      shown.removeEventListener("pointerdown", press);
      shown.removeEventListener("click", outside);
      shown.close();
      if (before instanceof HTMLElement || before instanceof SVGElement) {
        if (before.isConnected) before.focus({ preventScroll: true });
      }
    };
  }, [sheet]);

  const step = words.text("task.marker-step", { n: rung, of });
  return (
    <dialog
      ref={dialog}
      className="nt-pop nt-glass nt-glass-panel nt-pop-marker"
      aria-label={words.text("task.marker-hint", { n: rung, of })}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // A dialog closed by the browser, which skipped its cancel. The close of one taken down
        // comes after it is gone, or open again where React's development mode mounted it twice.
        const shown = event.currentTarget;
        if (shown.isConnected && !shown.open) closed.current();
      }}
    >
      <span className="nt-marker-arrow" aria-hidden="true" />
      <div ref={body} className="nt-marker" tabIndex={-1}>
        <div className="nt-marker-head">
          <div className="nt-marker-rung">
            <span className="nt-marker-who">{words.text("task.marker-tutor")}</span>
            <span className="nt-marker-dots" role="img" aria-label={step}>
              {Array.from({ length: of }, (_, n) => n).map((n) => (
                <i key={n} className="nt-marker-dot" data-on={n < rung ? "" : undefined} />
              ))}
            </span>
            <span className="nt-marker-step" aria-hidden="true">
              {step}
            </span>
          </div>
          {writing || text === undefined ? null : report}
          <IconButton value="close" className="nt-marker-close" onClick={onClose} />
        </div>
        {writing ? (
          <p className="nt-marker-writing" aria-live="polite">
            <span className="nt-marker-typing" aria-hidden="true">
              <i className="nt-marker-pulse" />
              <i className="nt-marker-pulse" />
              <i className="nt-marker-pulse" />
            </span>
            {words.text("task.words-waiting")}
          </p>
        ) : (
          <p className="nt-marker-words" aria-live="polite">
            {other ? (
              <span className="nt-marker-other">{words.text("task.other-words")} </span>
            ) : null}
            <span {...(language === undefined ? {} : { lang: language })}>
              {text === undefined ? null : heldText(text)}
            </span>
          </p>
        )}
        {note === undefined ? null : <p className="nt-talk-note">{note}</p>}
        <div className="nt-marker-acts">
          <ExplainButton
            explaining={writing}
            onExplain={onExplain}
            onAskAgain={onAskAgain}
            {...(againWaits === undefined ? {} : { againWaits })}
          />
          {onMore === undefined ? null : (
            <button
              type="button"
              className="nt-act nt-marker-more"
              aria-disabled={writing}
              onClick={() => {
                if (!writing) onMore();
              }}
            >
              <Icon value="hint" />
              {words.text("task.more-hint")}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
