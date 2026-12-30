// The dialogs of the profile of abilities: what hangs at a corner of the profile's card — an
// ability's window and the filter's list of modules — and the sheet of an ability's skills. Each is
// a modal <dialog>: the screen under it is inert, Escape and a tap outside it close it, the focus
// goes into it and, once it closes, back to what the screen names. From 600 CSS px what hangs at
// the card's corner stands inside the card's top right, as far from its edges as the mockup has it,
// and stays there as the page scrolls; below 600 it is a sheet from the bottom, as every pop-over
// is.
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { MARGIN } from "../app/hang.ts";
import { viewNow } from "../app/view.ts";

/**
 * Where a dialog hangs inside the card from 600 CSS px: from its right and top edges, and how wide
 * at most.
 */
export interface Corner {
  readonly right: number;
  readonly top: number;
  readonly width: number;
}

/**
 * A modal dialog shown while it stands: `close` on Escape and on a tap outside it — a press and a
 * release both on its backdrop, not a drag from inside —, and the focus given to `back` when it
 * goes, where `back` still stands.
 */
function useModal(
  dialog: RefObject<HTMLDialogElement | null>,
  close: () => void,
  back: () => HTMLElement | null,
): void {
  const closed = useRef(close);
  closed.current = close;
  const backTo = useRef(back);
  backTo.current = back;
  useLayoutEffect(() => {
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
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
      if (pressed && beyond(event)) closed.current();
      pressed = false;
    };
    shown.addEventListener("pointerdown", press);
    shown.addEventListener("click", outside);
    shown.scrollTop = 0;
    return () => {
      shown.removeEventListener("pointerdown", press);
      shown.removeEventListener("click", outside);
      shown.close();
      // Safari does not focus a button on a tap: the dialog has no focus of its own to give back.
      const to = backTo.current();
      if (to?.isConnected === true) to.focus({ preventScroll: true });
    };
  }, [dialog]);
}

/** The dialog's handlers of Escape and of a close the browser makes on its own. */
function closers(dialog: RefObject<HTMLDialogElement | null>, close: () => void) {
  return {
    onCancel: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      close();
    },
    // Only a close the browser made itself: the close of an unmount is not one.
    onClose: () => {
      if (dialog.current !== null && !dialog.current.open) close();
    },
  };
}

/**
 * Places a dialog inside the card's top right, from 600 CSS px, within the window by its margin.
 */
function place(shown: HTMLDialogElement, card: HTMLElement, corner: Corner): void {
  if (document.documentElement.clientWidth < 600) return;
  const view = viewNow();
  const box = card.getBoundingClientRect();
  const width = Math.min(corner.width, box.width - 2 * corner.right);
  shown.style.setProperty("--nt-pop-width", `${width}px`);
  const top = Math.min(box.top + corner.top, view.height - MARGIN - shown.offsetHeight);
  shown.style.setProperty("--nt-pop-left", `${box.right - corner.right - width}px`);
  shown.style.setProperty("--nt-pop-top", `${Math.max(view.top + MARGIN, top)}px`);
}

/**
 * A dialog at the card's corner: an ability's window, the filter's list. It is named by its heading,
 * `labelledBy`, or by `label`; `className` gives it its look beside the pop-over's.
 */
export function CornerDialog({
  card,
  corner,
  className,
  label,
  labelledBy,
  onClose,
  back,
  children,
}: {
  readonly card: RefObject<HTMLElement | null>;
  readonly corner: Corner;
  readonly className: string;
  readonly label?: string;
  readonly labelledBy?: string;
  readonly onClose: () => void;
  readonly back: () => HTMLElement | null;
  readonly children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useModal(dialog, onClose, back);
  const { right, top, width } = corner;
  useLayoutEffect(() => {
    const shown = dialog.current;
    const of = card.current;
    if (shown === null || of === null) return;
    const put = (event?: Event) => {
      // Not when the dialog scrolls inside itself.
      if (event?.target instanceof Node && shown.contains(event.target)) return;
      place(shown, of, { right, top, width });
    };
    put();
    const grown = new ResizeObserver(() => put());
    grown.observe(shown);
    grown.observe(of);
    // The first of its controls takes the focus: showModal's own may scroll the page.
    shown.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    window.addEventListener("resize", put);
    window.addEventListener("scroll", put, true);
    return () => {
      grown.disconnect();
      window.removeEventListener("resize", put);
      window.removeEventListener("scroll", put, true);
    };
  }, [card, right, top, width]);
  return (
    <dialog
      ref={dialog}
      className={`nt-pop nt-glass nt-glass-panel nt-cog-pop ${className}`}
      aria-label={label}
      aria-labelledby={labelledBy}
      {...closers(dialog, onClose)}
    >
      {children}
    </dialog>
  );
}

/**
 * The sheet of an ability's skills: in the middle of the window, from the bottom below 600 CSS px.
 */
export function SheetDialog({
  labelledBy,
  describedBy,
  onClose,
  back,
  children,
}: {
  readonly labelledBy: string;
  readonly describedBy: string;
  readonly onClose: () => void;
  readonly back: () => HTMLElement | null;
  readonly children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useModal(dialog, onClose, back);
  return (
    <dialog
      ref={dialog}
      className="nt-cog-sheet"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      {...closers(dialog, onClose)}
    >
      {children}
    </dialog>
  );
}
