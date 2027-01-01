// Where a pop-over hangs from its button in the tablet's layout: below the button, or above
// it where below has no room and above has, or more of it where neither has; at the button's left
// edge, or at its right where the left would leave the window — or, centred, below the button's
// middle, as the mockup hangs the avatars from their button in the middle of the owner's column —;
// inside the window by its margin, where what does not fit scrolls inside the pop-over. It grows
// from the corner nearest the button, or from the middle of its edge. Or beside a box — the square
// under the pointer —, on the side asked where it fits, else on the other. Without DOM.

/** The window, CSS px: its far edges and, where the system keeps something there, its near ones. */
export interface View {
  readonly width: number;
  readonly height: number;
  readonly left?: number;
  readonly top?: number;
}

/** A box in CSS px of the viewport, as `getBoundingClientRect` gives it. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The place of a pop-over, and the corner it grows from as a `transform-origin`. */
export interface Hung {
  readonly left: number;
  readonly top: number;
  readonly origin: string;
}

/** Between the button and the pop-over, CSS px: the mockup's 12 under its top bar. */
export const GAP = 12;
/** Between the home's bar and a pop-over hung from it, CSS px: the mockup's 6. */
export const BELOW_BAR = 6;
/** Between the pop-over and the edge of the window, CSS px: the mockup's 16. */
export const MARGIN = 16;

/**
 * The place of a pop-over of `width` × `height` hung from `button` in a window of `view`, `gap`
 * from it: GAP, or the home's 6 below its bar.
 */
export function hang(
  button: Box,
  width: number,
  height: number,
  view: View,
  centred = false,
  gap = GAP,
): Hung {
  const fitsBelow = button.bottom + gap + height <= view.height - MARGIN;
  const [near, high] = [(view.left ?? 0) + MARGIN, (view.top ?? 0) + MARGIN];
  const fitsAbove = button.top - gap - height >= high;
  const below = fitsBelow || (!fitsAbove && view.height - button.bottom >= button.top);
  const start = button.left + width <= view.width - MARGIN;
  const top = below ? button.bottom + gap : button.top - gap - height;
  const left = centred
    ? (button.left + button.right - width) / 2
    : start
      ? button.left
      : button.right - width;
  const side = centred ? "center" : start ? "left" : "right";
  return {
    left: Math.max(near, Math.min(left, view.width - MARGIN - width)),
    top: Math.max(high, Math.min(top, view.height - MARGIN - height)),
    origin: `${below ? "top" : "bottom"} ${side}`,
  };
}

/** The side of what it hangs beside that a pop-over takes. */
export type Side = "left" | "right";

/**
 * The place of a pop-over of `width` × `height` beside `box`, GAP from it: on the `side` asked where
 * it fits the window, else on the other, else none — the caller hangs it from its button then. Its
 * top is at the box's top, inside the window by its margin; it grows from its corner nearest the
 * box. A pop-over so placed beside the square under the pointer never covers that square; given
 * `clear`, the room of a square and the space between two, it keeps the next square on either side
 * clear too, which a pointer that jumps one square toward it lands on, not on the pop-over.
 */
export function beside(
  box: Box,
  width: number,
  height: number,
  view: View,
  side: Side,
  clear = 0,
): Hung | undefined {
  const start = box.left - clear - GAP;
  const end = box.right + clear + GAP;
  const fits = {
    left: start - width >= (view.left ?? 0) + MARGIN,
    right: end + width <= view.width - MARGIN,
  };
  const other: Side = side === "left" ? "right" : "left";
  const taken = fits[side] ? side : fits[other] ? other : undefined;
  if (taken === undefined) return undefined;
  return {
    left: taken === "left" ? start - width : end,
    top: Math.max((view.top ?? 0) + MARGIN, Math.min(box.top, view.height - MARGIN - height)),
    origin: `top ${taken === "left" ? "right" : "left"}`,
  };
}
