// A pop-over: a list or a choice behind a small button, opened over the screen. From 600 CSS
// px it hangs from its button and grows from the button's corner; below 600 it is a sheet from the
// bottom with a button "Close", ×, which shows its icon alone. It is a modal <dialog>: the
// rest of the page is inert while it is open, Escape and a tap outside it close it, the focus goes
// into it, and comes back to its button when it closes. One that opens on hover too opens so for a
// mouse or a stylus that stays on its button, as a tooltip does: not modal, in the top layer, the
// focus where it was, and it closes once the pointer has left both the button and it, or on Escape;
// a click, or a finger's tap, which has no hover, opens it modal, and a click while it is open on
// hover makes it modal. Given what it hangs beside — the square under the pointer —, it hangs at that
// square's side from 600 CSS px, and moves as that changes; a tap outside it that its owner takes —
// on another square — leaves it open.
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { beside as besideOf, hang, type Side } from "./hang.ts";
import { type Captionless, IconButton } from "./IconButton.tsx";
import { TIP_DELAY_MS, useTooltip } from "./Tooltip.tsx";

/** How long the pointer may be off both the button and a pop-over opened on hover before it closes. */
const LEAVE_MS = 200;

/** What takes the focus in a pop-over that opens: the first of these, or the pop-over itself. */
const FOCUSABLE =
  "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

export interface PopOverProps {
  /** The words of the button, which name the pop-over too, as the mockup's do. */
  readonly label: string;
  /**
   * What the button shows in place of the label, whose text is then its name: a row of a form with
   * its field's name and value, as the owner's country.
   */
  readonly caption?: ReactNode;
  /**
   * The button's name, where its caption is not all of it: the profile's pill, whose name says what
   * it opens beside the pseudonym it shows.
   */
  readonly buttonLabel?: string;
  /**
   * A button of the closed list in place of the words: its icon alone, filled while the
   * pop-over is open, and its caption its name — Help.
   */
  readonly icon?: Captionless;
  /** On a button of the closed list, what stands on its icon's corner (`IconButton`'s `mark`). */
  readonly mark?: ReactNode;
  /**
   * A tooltip of these words on the button where `needed` says its caption does not show: a place
   * of the row of places, from 600 CSS px to 72em.
   */
  readonly tip?: {
    readonly words: string;
    readonly needed: (button: HTMLButtonElement) => boolean;
  };
  /** The button's class, as `nt-secondary`. */
  readonly className?: string;
  /** The button, for a form that puts the focus on it. */
  readonly buttonRef?: RefObject<HTMLButtonElement | null>;
  /** What describes the button: the ID of a hint or an error. */
  readonly describedBy?: string | undefined;
  /** Hung below the middle of its button, from 600 CSS px, not from its edge. */
  readonly centred?: boolean;
  /**
   * Between the button and the pop-over hung from it, CSS px, where it is not GAP of hang.ts: the
   * home's pop-overs hang 6 below its bar, as the mockup's do.
   */
  readonly gap?: number;
  /**
   * What it hangs from in place of its button, from 600 CSS px: the closest ancestor of the button
   * this selector finds — a lesson's segments hang from the bar's pill, as the mockup's.
   */
  readonly anchor?: string;
  /**
   * As wide as what it hangs from, in `--nt-pop-width`, which its own class takes from 600 CSS px:
   * the choice of a module's task skill, as wide as the tile of its tasks.
   */
  readonly fitAnchor?: boolean;
  /**
   * What it hangs beside, from 600 CSS px, in place of below its button, and the side asked: the
   * square under the pointer, whose hint is never over it, and `clear`, CSS px it keeps clear
   * beyond the square on either side — the next square. It moves when this changes; where neither
   * side has room, it hangs from its button.
   */
  readonly beside?:
    | { readonly element: Element; readonly side: Side; readonly clear?: number }
    | undefined;
  /** The pop-over's own class, beside `nt-pop`: a look of its own, as the avatars'. */
  readonly popClassName?: string;
  /**
   * Nothing closes it while this holds — not Escape, ×, a tap outside nor its own content —: a
   * report under way, whose failure the pop-over has to show.
   */
  readonly holds?: boolean;
  /** Told when it closes, by whatever closed it. */
  readonly onClosed?: () => void;
  /**
   * Stands before it: a press opens nothing itself and gives the opening to this, which calls it
   * once it may — the grown-ups' PIN entered.
   */
  readonly gate?: ((open: () => void) => void) | undefined;
  /**
   * Opens it, modal, with no press of its button, each time this becomes another value but none: the
   * profile's menu asked for the grown-ups' PIN by a screen.
   */
  readonly asked?: unknown;
  /**
   * It opens on the hover of a mouse or a stylus too, not modal: a mark's explanation. "wide" opens
   * it so only from 600 CSS px, where it hangs: below, it is a sheet, which a tap alone opens.
   */
  readonly hover?: boolean | "wide";
  /**
   * Asked of a tap outside it, before the tap closes it: true where the tap is taken, and it stays
   * open — a tap on another square, which moves a skill's hint there.
   */
  readonly takes?: (tap: { readonly clientX: number; readonly clientY: number }) => boolean;
  /** The button's data attributes, as the kind a mark's style takes. */
  readonly buttonData?: Readonly<Record<`data-${string}`, string>>;
  /** What the pop-over holds; given `close`, a choice can close it once it is made. */
  readonly children: ReactNode | ((close: () => void) => ReactNode);
}

export function PopOver({
  label,
  caption,
  buttonLabel,
  icon,
  mark,
  tip,
  className,
  buttonRef,
  describedBy,
  centred = false,
  gap,
  anchor,
  fitAnchor = false,
  popClassName,
  holds = false,
  onClosed,
  gate,
  asked,
  hover = false,
  takes,
  buttonData,
  beside,
  children,
}: PopOverProps) {
  const [open, setOpen] = useState(false);
  // Opened on hover: not modal, until a click makes it so.
  const [hovered, setHovered] = useState(false);
  const pointer = useHoverOpen(hover, open && hovered, (on) => {
    if (on) {
      setHovered(true);
      setOpen(true);
    } else {
      setOpen(false);
      closed.current?.();
    }
  });
  // Opened by a tap or a click, not by a key: WebKit draws the focus ring on what the pop-over then
  // focuses, which Chromium and Firefox do not, so the pop-over hides it until a key is pressed.
  const [tapped, setTapped] = useState(false);
  const own = useRef<HTMLButtonElement>(null);
  const button = buttonRef ?? own;
  const tooltip = useTooltip<HTMLButtonElement>(tip?.words ?? "", {
    open,
    needed: (shown) => tip?.needed(shown) ?? false,
  });
  // The button the pop-over hangs from and gives the focus back to, and the one its tooltip names.
  const setButton = useCallback(
    (node: HTMLButtonElement | null) => {
      button.current = node;
      tooltip.host.current = node;
    },
    [button, tooltip.host],
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const held = useRef(holds);
  held.current = holds;
  const closed = useRef(onClosed);
  closed.current = onClosed;
  const taken = useRef(takes);
  taken.current = takes;
  const next = useRef(beside);
  next.current = beside;
  // Places it again where it is shown: set while it is open.
  const again = useRef<(() => void) | undefined>(undefined);
  const close = useCallback(() => {
    if (held.current) return;
    setOpen(false);
    closed.current?.();
  }, []);

  useLayoutEffect(() => {
    if (asked === undefined) return;
    setHovered(false);
    setOpen(true);
  }, [asked]);

  // Opened on hover, in the top layer and not modal: nothing else of the page changes.
  useLayoutEffect(() => {
    const shown = dialog.current;
    if (!open || !hovered || shown === null) return;
    // A dialog shown as a pop-over takes the focus into itself, which a hover must not move.
    const before = document.activeElement;
    shown.showPopover();
    if (before instanceof HTMLElement && before !== document.body)
      before.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const put = () => place(shown, button.current, { anchor, fitAnchor, centred, gap, next });
    put();
    again.current = put;
    const grown = placedOnResize(shown, put);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", dismiss);
    return () => {
      again.current = undefined;
      grown.disconnect();
      window.removeEventListener("keydown", dismiss);
      if (shown.matches(":popover-open")) shown.hidePopover();
    };
  }, [open, hovered, close, centred, gap, anchor, fitAnchor, button]);

  useLayoutEffect(() => {
    const shown = dialog.current;
    if (!open || hovered || shown === null) return;
    shown.showModal();
    // Placed again when the window or what holds the button moves, not when the pop-over scrolls.
    const put = (event?: Event) => {
      if (event?.target instanceof Node && shown.contains(event.target)) return;
      place(shown, button.current, { anchor, fitAnchor, centred, gap, next });
    };
    put();
    again.current = put;
    const grown = placedOnResize(shown, () => put());
    // A tap outside is a press and a release both outside the dialog's box, on its backdrop: not a
    // drag from inside that ends outside, nor a press on its own edge or scroll bar. The keyboard
    // closes it by Escape, the dialog's own cancel.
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
      if (pressed && beyond(event) && taken.current?.(event) !== true) close();
      pressed = false;
    };
    shown.addEventListener("pointerdown", press);
    shown.addEventListener("click", outside);
    const inside = content.current;
    (inside?.querySelector<HTMLElement>(FOCUSABLE) ?? inside)?.focus({ preventScroll: true });
    // Opened at its top: showModal focuses on its own, and that focus scrolls a pop-over that
    // scrolls to the edge of its padding, its heading cut.
    shown.scrollTop = 0;
    window.addEventListener("resize", put);
    window.addEventListener("scroll", put, true);
    return () => {
      again.current = undefined;
      grown.disconnect();
      shown.removeEventListener("pointerdown", press);
      shown.removeEventListener("click", outside);
      window.removeEventListener("resize", put);
      window.removeEventListener("scroll", put, true);
      shown.close();
      // Safari does not focus a button on a click, so the dialog has no focus of its own to give
      // back: the button takes it, while it is still on the page.
      if (button.current?.isConnected === true) button.current.focus();
    };
  }, [open, hovered, close, centred, gap, anchor, fitAnchor, button]);

  // Moved with the square it hangs beside, or its side.
  const element = beside?.element;
  const side = beside?.side;
  useLayoutEffect(() => {
    if (element !== undefined && side !== undefined) again.current?.();
  }, [element, side]);

  const opens = {
    className,
    ...buttonData,
    // Given the focus back after a tap, it draws no ring either until a key is pressed on it.
    "data-tapped": tapped ? "" : undefined,
    "aria-describedby": describedBy,
    "aria-haspopup": "dialog",
    "aria-expanded": open,
    onPointerEnter: pointer.onPointerEnter,
    onPointerLeave: pointer.onPointerLeave,
    onKeyDown: () => setTapped(false),
    onClick: (event: { readonly detail: number }) => {
      setTapped(event.detail > 0);
      // A click before the hover opened it leaves the hover nothing to open: its timer would turn the
      // modal back into a hover's, or open again what a key has closed since.
      pointer.stay?.();
      // A click on a pop-over opened on hover keeps it, modal now.
      if (open && hovered) setHovered(false);
      else if (gate !== undefined && !open) {
        gate(() => {
          setHovered(false);
          setOpen(true);
        });
      } else {
        setHovered(false);
        setOpen((was) => !was);
      }
    },
  } as const;
  return (
    <>
      {icon !== undefined ? (
        <IconButton ref={button} value={icon} chosen={open} mark={mark} {...opens} />
      ) : tip === undefined ? (
        <button ref={button} type="button" aria-label={buttonLabel} {...opens}>
          {caption ?? label}
        </button>
      ) : (
        tooltip.wrap(
          <button
            ref={setButton}
            type="button"
            aria-label={buttonLabel}
            onFocus={tooltip.onFocus}
            onBlur={tooltip.onBlur}
            {...opens}
          >
            {caption ?? label}
          </button>,
        )
      )}
      {open ? (
        <dialog
          // A click makes the pop-over opened on hover modal in a dialog of its own: the close of
          // the one before, which the engine tells later, reaches no handler.
          key={hovered ? "hover" : "modal"}
          ref={dialog}
          className={`nt-pop nt-glass nt-glass-panel${popClassName === undefined ? "" : ` ${popClassName}`}`}
          aria-label={label}
          data-tapped={tapped ? "" : undefined}
          data-hover={hovered ? "" : undefined}
          popover={hovered ? "manual" : undefined}
          onPointerEnter={pointer.stay}
          onPointerLeave={pointer.onPointerLeave}
          onKeyDown={() => setTapped(false)}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onClose={() => {
            // A browser may close a modal dialog on a second Escape whatever its cancel says.
            if (held.current) dialog.current?.showModal();
            else close();
          }}
        >
          <div className="nt-pop-body">
            <IconButton value="close" className="nt-pop-close" onClick={close} />
            <div ref={content} className="nt-pop-content" tabIndex={-1}>
              {typeof children === "function" ? children(close) : children}
            </div>
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** Where a pop-over hangs: from its button, or from the anchor that holds it, by hang.ts. */
/**
 * Places a pop-over again each time its size changes: one hung above its button grows upward, its
 * bottom where it was, and does not come down over the button as what it holds grows.
 */
function placedOnResize(shown: HTMLDialogElement, again: () => void): ResizeObserver {
  const watch = new ResizeObserver(() => again());
  watch.observe(shown);
  return watch;
}

function place(
  shown: HTMLDialogElement,
  own: HTMLButtonElement | null,
  {
    anchor,
    fitAnchor,
    centred,
    gap,
    next,
  }: {
    readonly anchor: string | undefined;
    readonly fitAnchor: boolean;
    readonly centred: boolean;
    readonly gap: number | undefined;
    readonly next: { readonly current: PopOverProps["beside"] };
  },
) {
  if (own === null) return;
  const view = {
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };
  const by = next.current;
  // Below 600 CSS px it is the sheet, whatever it would hang beside.
  const side =
    by === undefined || !by.element.isConnected || view.width < 600
      ? undefined
      : besideOf(
          by.element.getBoundingClientRect(),
          shown.offsetWidth,
          shown.offsetHeight,
          view,
          by.side,
          by.clear,
        );
  if (side !== undefined) {
    shown.style.setProperty("--nt-pop-left", `${side.left}px`);
    shown.style.setProperty("--nt-pop-top", `${side.top}px`);
    shown.style.setProperty("--nt-pop-origin", side.origin);
    return;
  }
  const from = (anchor === undefined ? null : own.closest(anchor)) ?? own;
  const box = from.getBoundingClientRect();
  if (fitAnchor) shown.style.setProperty("--nt-pop-width", `${box.width}px`);
  const at = hang(box, shown.offsetWidth, shown.offsetHeight, view, centred, gap);
  shown.style.setProperty("--nt-pop-left", `${at.left}px`);
  shown.style.setProperty("--nt-pop-top", `${at.top}px`);
  shown.style.setProperty("--nt-pop-origin", at.origin);
}

/**
 * The hover of a pop-over that opens on it: the pointer of a mouse or a stylus that stays
 * TIP_DELAY_MS on the button opens it, and one that has left both the button and it for LEAVE_MS
 * closes it, while it is `shown` on hover. A finger has no hover, nor has a window under 600 CSS px
 * where `on` is "wide". The button takes the enter and the leave; the pop-over takes the leave too,
 * and `stay` for its enter, which keeps it open and opens nothing.
 */
function useHoverOpen(
  on: boolean | "wide",
  shown: boolean,
  toggle: (open: boolean) => void,
): {
  readonly onPointerEnter?: (event: ReactPointerEvent) => void;
  readonly onPointerLeave?: () => void;
  readonly stay?: () => void;
} {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = useRef(shown);
  now.current = shown;
  const then = useRef(toggle);
  then.current = toggle;
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!on) return {};
  return {
    onPointerEnter: (event) => {
      clearTimeout(timer.current);
      if (event.pointerType === "touch" || now.current) return;
      if (on === "wide" && document.documentElement.clientWidth < 600) return;
      timer.current = setTimeout(() => then.current(true), TIP_DELAY_MS);
    },
    onPointerLeave: () => {
      clearTimeout(timer.current);
      if (now.current) timer.current = setTimeout(() => then.current(false), LEAVE_MS);
    },
    stay: () => clearTimeout(timer.current),
  };
}
