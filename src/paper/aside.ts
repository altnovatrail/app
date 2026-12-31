// Where the tutor's open window stands over the sheet of a task, and how the sheet makes room for
// it. One rule, by the room and not by a width: beside the task's card — its paper, with the picture,
// the widget and the options — wherever both fit side by side, and from below wherever they do not.
// The canvas keeps its size and lays nothing anew: beside the window the sheet is scrolled sideways,
// as a finger would, and drawn back in scale where the card is wider than the room, as little as fits
// it; above the window from below the card lies whole, drawn back as little as fits it, and one too
// tall for that has its beginning in sight. As the window closes the sheet goes back, but for what
// the learner has changed of it since.
import { replay } from "@altnovatrail/canvas/core";
import type { CanvasElement, TracingChangeEvent } from "@altnovatrail/spec/canvas";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { HALF } from "../app/grabber.ts";
import { isNarrow } from "../app/narrow.ts";
import { insets, layoutOf, onWindow, slidUp, windowHeight } from "../app/view.ts";
import { CARD_ROOM } from "../solving/parts.tsx";
import { LEAST_LETTERS, PAPER_LETTERS, STEP_LETTERS } from "./statement.ts";

/** Where the tutor's window stands: at the right of the card, or from below under it. */
export type Place = "beside" | "below";

/** Between the card and what it must clear, CSS px. */
const GAP = 12;
/** The canvas's bar of tools with its gap at the left, CSS px: it is hidden over a window from below. */
const TOOLS = 68;
/** The window beside the card: its width, rem, as the style's; its gap at the right is 1 at least. */
const WIDE = 25;
/** The least height a window from below is of use at, its head, field and a few lines, rem. */
const LOW = 20;
/** How far the sheet is drawn back at most, of the learner's own scale. */
const LEAST = 0.85;
/**
 * The letters a card over a window from below may be drawn back to further, CSS px, as a phone's
 * paper has them: smaller than the learner had them, but with no part of the card hidden.
 */
const READ_LETTERS = 16;
/** The least an option of the answer is drawn back to so, CSS px: a tap on it answers at once. */
const TARGET = 44;
/**
 * How far a lesson's step whose options are the plaque's is drawn back, of the learner's own scale:
 * nothing on it is tapped, and its picture is what is spoken of.
 */
const LEAST_SEEN = 0.6;
/** And one tapped on the sheet, where its statement's letters stay a phone's 16 CSS px. */
const LEAST_TAPPED = 0.8;
/** The statement's letters of a card drawn back `far`, CSS px: a little larger where the widget is tapped. */
const SEEN_LETTERS = 9;
const SEEN_TAPPED = 10;
/** The least zoom the canvas takes: it draws a sheet asked for less at this one. */
const LEAST_ZOOM = 0.5;
/** The least scale of a paper the canvas takes: it refuses one asked for less. */
const LEAST_SCALE = 0.4;
/** How long the sheet goes, ms. */
const GOING = 260;

/** The sheet, with the page's zoom where its canvas has it. */
export type Sheet = HTMLElement &
  Partial<Pick<CanvasElement, "tracing" | "optionTries" | "history" | "paper">> & { zoom?: number };

/** How the sheet stands: its zoom, and how far it is scrolled. */
interface Stand {
  readonly zoom: number | undefined;
  readonly left: number;
  readonly top: number;
}

/** The room made for the window: how the sheet stood before it, and how it stands for it. */
export interface Aside {
  readonly from: Stand;
  readonly to: Stand;
}

/**
 * Whether the sheet has work on it: strokes that are there now, whatever was written and taken off
 * since, as a lesson's step takes off those on its words.
 */
export const hasWork = ({ history = [] }: Sheet): boolean => replay(history).length > 0;

const viewportOf = (sheet: Sheet): HTMLElement | undefined =>
  sheet.shadowRoot?.querySelector<HTMLElement>(".viewport") ?? undefined;

const standOf = (sheet: Sheet, viewport: HTMLElement): Stand => ({
  zoom: sheet.zoom,
  left: viewport.scrollLeft,
  top: viewport.scrollTop,
});

function stand(sheet: Sheet, viewport: HTMLElement, { zoom, left, top }: Stand): void {
  if (zoom !== undefined && sheet.zoom !== zoom) sheet.zoom = zoom;
  viewport.scrollTo({ left, top, behavior: "instant" });
}

const sameZoom = (a: Stand, b: Stand) => a.zoom === b.zoom;
/** Within a pixel: a browser keeps a scroll to its own fraction. */
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const same = (a: Stand, b: Stand) => sameZoom(a, b) && near(a.left, b.left) && near(a.top, b.top);

/** The sheets on their way: what stops each where it stands, and what takes it there at once. */
const going = new WeakMap<
  Sheet,
  {
    readonly stop: () => void;
    readonly arrive: () => void;
    /** It goes to what the learner asked for, where it stays, and not for a room it gives back. */
    readonly kept: boolean;
  }
>();

/** Takes the sheet to `to`: smoothly, and at once with reduced motion or as the learner touches it. */
function go(sheet: Sheet, viewport: HTMLElement, to: Stand, kept = false): void {
  going.get(sheet)?.stop();
  const from = standOf(sheet, viewport);
  if (same(from, to)) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stand(sheet, viewport, to);
    return;
  }
  const between = (a: number, b: number, t: number) => a + (b - a) * t;
  let began: number | undefined;
  let frame = 0;
  const arrive = () => {
    stop();
    stand(sheet, viewport, to);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    sheet.removeEventListener("pointerdown", arrive, true);
    going.delete(sheet);
  };
  const step = (now: number) => {
    began ??= now;
    const gone = (now - began) / GOING;
    if (gone >= 1) {
      arrive();
      return;
    }
    const t = 1 - (1 - gone) ** 3;
    stand(sheet, viewport, {
      zoom:
        from.zoom === undefined || to.zoom === undefined
          ? undefined
          : between(from.zoom, to.zoom, t),
      left: between(from.left, to.left, t),
      top: between(from.top, to.top, t),
    });
    frame = requestAnimationFrame(step);
  };
  going.set(sheet, { stop, arrive, kept });
  // Before the canvas hears of the press: a stroke begins on a sheet that stands.
  sheet.addEventListener("pointerdown", arrive, true);
  frame = requestAnimationFrame(step);
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * Whether the sheet of the task has its size, by which the canvas lays the paper: till then its options
 * are not to open by themselves. The canvas would open them in its first frame before it lays the paper,
 * where the picture was read first, as on a busy device, and size them for a paper not laid: twice as
 * large on a phone, and smaller than a finger in a wide window.
 */
export function useSized(
  element: RefObject<CanvasElement | null>,
  taskId: string | undefined,
): boolean {
  // Each task has a sheet of its own.
  const [sized, setSized] = useState<string | undefined>(undefined);
  useLayoutEffect(() => {
    const sheet = element.current;
    if (sheet === null || taskId === undefined) return;
    // Told after the canvas, which has observed itself since it was made.
    const observer = new ResizeObserver(() => {
      if (sheet.clientWidth === 0) return;
      observer.disconnect();
      setSized(taskId);
    });
    observer.observe(sheet);
    return () => {
      observer.disconnect();
      setSized(undefined);
    };
  }, [element, taskId]);
  return sized !== undefined && sized === taskId;
}

/** The box round the parts of the sheet laid, client px; none while none is. */
function boxOf(sheet: Sheet, ...parts: string[]): Box | undefined {
  const boxes = parts
    .map((part) => sheet.shadowRoot?.querySelector(part)?.getBoundingClientRect())
    .filter((box) => box !== undefined && box.width > 0 && box.height > 0) as DOMRect[];
  if (boxes.length === 0) return undefined;
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    right: Math.max(...boxes.map((box) => box.right)),
    top: Math.min(...boxes.map((box) => box.top)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

const PAPER = ".tracing-cover";
const WIDGET = ".widget-panel";
const REVEAL = ".tracing-choices .reveal";
/** The task as it lies on the sheet: its paper, a widget on it and the band of options. */
export const cardOf = (sheet: Sheet) => boxOf(sheet, PAPER, WIDGET, ".tracing-choices");
const OPTION = ".tracing-choices .options button";
const optionsOf = (sheet: Sheet) => boxOf(sheet, ".tracing-choices .options");

const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize);

/** The room beside the window: from the bar of tools to the window's left, less a gap at each. */
function roomBeside(viewport: HTMLElement): { start: number; end: number } {
  const right = Math.max(rem(), insets().right);
  return {
    start: viewport.getBoundingClientRect().left + TOOLS + GAP,
    end: document.documentElement.clientWidth - right - WIDE * rem() - GAP,
  };
}

/**
 * How far back the sheet may be drawn from the learner's `own` zoom, as a part of it: not past
 * `LEAST`, nor so far that a statement's letters, whose size on the paper its style names, are smaller
 * than a child reads. Over a window from below larger letters go back further, to those of a phone,
 * while each option is still a finger's target: what of the card does not fit there is hidden.
 */
function leastOf(sheet: Sheet, own = sheet.zoom, place: Place = "beside"): number {
  if (sheet.zoom === undefined || own === undefined) return 1;
  const letters = Number.parseFloat(getComputedStyle(sheet).getPropertyValue(PAPER_LETTERS));
  const paper = boxOf(sheet, PAPER);
  if (!(letters > 0) || paper === undefined) return LEAST;
  const size = (((paper.right - paper.left) * letters) / 400) * (own / sheet.zoom);
  const least = Math.min(1, Math.max(LEAST, LEAST_LETTERS / size));
  if (place === "beside") return least;
  const sides = [...(sheet.shadowRoot?.querySelectorAll(OPTION) ?? [])]
    .map((option) => option.getBoundingClientRect())
    .flatMap(({ width, height }) => (width > 0 && height > 0 ? [width, height] : []));
  const target = (Math.min(...sides) * own) / sheet.zoom;
  return Math.min(least, Math.max(READ_LETTERS / size, TARGET / target));
}

/**
 * Where the window goes over the sheet as it stands; none while its card is not laid yet. A sheet
 * whose paper the learner has hidden has the window beside it where what is left of it is as wide as
 * the window. A window too low for one from below, as a phone's on its side, has it beside unless it is
 * narrow too: from below, neither the words nor the task would have a line to themselves. By the
 * `learner`'s zoom, though the sheet is drawn back from it.
 */
export function placeOver(sheet: Sheet, learner = sheet.zoom): Place | undefined {
  const viewport = viewportOf(sheet);
  if (viewport === undefined) return undefined;
  const card = cardOf(sheet);
  if (card === undefined && sheet.tracing?.hidden !== true) return undefined;
  if (!isNarrow() && innerWidth > windowHeight() && windowHeight() * HALF < LOW * rem())
    return "beside";
  const { start, end } = roomBeside(viewport);
  const by = learner === undefined || sheet.zoom === undefined ? 1 : learner / sheet.zoom;
  const least =
    card === undefined
      ? WIDE * rem()
      : Math.floor((card.right - card.left) * by * leastOf(sheet, learner));
  return least <= end - start ? "beside" : "below";
}

/**
 * Stands the sheet for the window beside it: the card drawn back if it must be, from the learner's
 * `own` zoom, and clear of it.
 */
function standBeside(sheet: Sheet, viewport: HTMLElement, card: Box, own?: number): void {
  const { start, end } = roomBeside(viewport);
  if (card.right <= end) return;
  const fits = Math.floor(((end - start) / (card.right - card.left)) * 1000) / 1000;
  if (fits < 1 && sheet.zoom !== undefined && own !== undefined) {
    const least = Math.min(sheet.zoom, own * leastOf(sheet, own));
    sheet.zoom = Math.max(sheet.zoom * fits, least);
  }
  const now = cardOf(sheet) ?? card;
  viewport.scrollTo({
    // Whole: a browser that keeps whole pixels cuts the rest.
    left: Math.ceil(viewport.scrollLeft + Math.max(0, Math.min(now.right - end, now.left - start))),
    top: viewport.scrollTop + now.top - card.top,
    behavior: "instant",
  });
}

/** Where the bar at the top of the screen ends, client px. */
export const barOf = (sheet: Element) =>
  sheet.closest("main")?.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;

/** What a lesson's step asks of its card: how far it may be drawn back, and from where. */
export interface Drawing {
  /** Its taps are the widget's, not the plaque's: drawn back less, for a finger. */
  readonly tapped: boolean;
  /**
   * The step opens, or an act is answered: the card is laid from the learner's zoom, not from where a
   * round before left it, so it may grow again; else it goes no larger, as a finger may be on it.
   */
  readonly anew?: boolean;
  /** No further back than this, of the learner's zoom, whatever its letters allow. */
  readonly least?: number;
  /** How large a step's statement has its letters on the paper, in 400ths of its width. */
  readonly letters?: number | undefined;
  /** Its paper has no words, as the Box's why: its picture and its widget alone. */
  readonly wordless?: boolean | undefined;
  /** Under its statement stands an instruction in smaller letters, as on every step; none on a task. */
  readonly instructed?: boolean;
  /** Further than its instruction is read at: a card too tall for that is seen whole all the same. */
  readonly far?: boolean;
}

/** How far a step's card is drawn back at most, of the `learner`'s zoom. */
function leastOfStep(
  sheet: Sheet,
  learner: number,
  { tapped, least: kept = 0, letters, wordless = false, instructed = false, far = false }: Drawing,
): number {
  const paper = boxOf(sheet, PAPER);
  if (letters === undefined || paper === undefined || sheet.zoom === undefined) {
    return Math.max(kept, tapped ? LEAST : LEAST_SEEN);
  }
  const size = (((paper.right - paper.left) * letters) / 400) * (learner / sheet.zoom);
  const seen = far ? (wordless ? 0 : SEEN_LETTERS) : STEP_LETTERS;
  const [least, read] = tapped
    ? [LEAST_TAPPED, far ? SEEN_TAPPED : READ_LETTERS]
    : [LEAST_SEEN, seen];
  // A paper laid small already goes no further back than its instruction is read at.
  const small = instructed && !far ? Math.min(1, STEP_LETTERS / size) : 0;
  return Math.max(kept, small, Math.min(LEAST, Math.max(least, read / size)));
}

/**
 * How tall a lesson's step's card is on the screen drawn back as far as the `step` allows, client px;
 * none before its widget is laid, or where the learner has zoomed since the room made for it, `was`.
 */
export function leastHeight(
  sheet: Sheet,
  was: Aside | undefined,
  step: Drawing,
): number | undefined {
  const card = boxOf(sheet, PAPER, WIDGET);
  const own = sheet.zoom;
  if (card === undefined || boxOf(sheet, WIDGET) === undefined || own === undefined)
    return undefined;
  if (was !== undefined && own !== was.to.zoom) return undefined;
  const learner = was?.from.zoom ?? own;
  const least = Math.max(
    LEAST_ZOOM,
    learner * leastOfStep(sheet, learner, { ...step, instructed: true }),
  );
  return ((card.bottom - card.top) * least) / own;
}

/**
 * Stands the card whole between the bar at the top and the `floor`, client px, a gap from either,
 * drawn back from the `learner`'s zoom if it must be. One too tall for that keeps their scale and
 * has its beginning in sight, or its `options` where they are given; a lesson's `step` leaves the
 * sheet as it stood. One too tall may be drawn as far `back` all the same, to show more of it. Says
 * whether the card is whole.
 */
function standOver(
  sheet: Sheet,
  viewport: HTMLElement,
  card: Box,
  learner: number | undefined,
  {
    floor,
    options,
    step,
    back = false,
  }: {
    readonly back?: boolean;
    readonly floor: number;
    readonly options?: Box | undefined;
    readonly step?: Drawing;
  },
): boolean {
  const ceiling = barOf(sheet) + GAP;
  const own = sheet.zoom;
  // Worked out, not measured: the canvas draws its parts where a new zoom and a scroll put them only
  // in its next frame. How far below the sheet's own top the card begins and ends, not scrolled.
  const port = viewport.getBoundingClientRect();
  const { scrollLeft, scrollTop } = viewport;
  const fromTop = (y: number) => y - port.top + scrollTop;
  const least =
    own === undefined
      ? 1
      : Math.max(
          LEAST_ZOOM,
          (learner ?? own) *
            (step === undefined
              ? leastOf(sheet, learner, "below")
              : leastOfStep(sheet, learner ?? own, step)),
        ) / own;
  // A hundredth more is no reason to move it.
  const most =
    step?.anew === true && own !== undefined && (learner ?? own) > own * 1.01
      ? (learner ?? own) / own
      : 1;
  let by = 1;
  let whole = false;
  for (let next = Math.min(most, (floor - ceiling) / (card.bottom - card.top)); next >= least; ) {
    by = next === most ? most : Math.floor(next * 1000) / 1000;
    if (by > 1 && by < 1.01) by = 1;
    if (own !== undefined && by !== 1) sheet.zoom = by === most ? learner : own * by;
    // Drawn back the sheet may have less to scroll, and the card ends lower than under the bar.
    const reach = floor - port.top + viewport.scrollHeight - viewport.clientHeight;
    const end = fromTop(card.bottom) * by;
    whole = end <= reach;
    if (whole) break;
    next = Math.min((by * reach) / end, by - 0.001);
  }
  if (!whole && step !== undefined) {
    if (own !== undefined && sheet.zoom !== own) sheet.zoom = own;
    viewport.scrollTo({ left: scrollLeft, top: scrollTop, behavior: "instant" });
    return false;
  }
  if (!whole && back && own !== undefined) {
    by = Math.min(1, Math.ceil(least * 1000) / 1000);
    if (by !== 1) sheet.zoom = own * by;
  } else if (!whole) {
    // Drawn back for the window before its options opened, it has the learner's scale again.
    if (learner !== undefined && sheet.zoom !== learner) sheet.zoom = learner;
    by = learner !== undefined && own !== undefined ? learner / own : 1;
  }
  const shown = (whole ? undefined : options) ?? card;
  const top = scrollTop * by;
  const under = Math.max(0, fromTop(shown.bottom) * by - top - (floor - port.top));
  const over = fromTop(shown.top) * by - top - (ceiling - port.top);
  const middle = (card.left + card.right) / 2 - port.left;
  const to = top + Math.min(under, over);
  viewport.scrollTo({
    left: (middle + scrollLeft) * by - middle,
    // Whole: a browser that keeps whole pixels cuts the rest. A pixel alone is no reason to move it.
    top: by === 1 && Math.abs(to - scrollTop) <= 1 ? scrollTop : Math.ceil(to),
    behavior: "instant",
  });
  return whole;
}

/**
 * Stands the sheet for the window from below, its options in sight where the learner has just
 * `opened` them. A card scrolled away above the bar is not called back.
 */
function standAbove(
  sheet: Sheet,
  viewport: HTMLElement,
  card: Box,
  learner: number | undefined,
  opened: boolean,
): void {
  if (card.bottom <= barOf(sheet)) return;
  const floor = windowHeight() * (1 - HALF) - GAP;
  const options = opened ? optionsOf(sheet) : undefined;
  standOver(sheet, viewport, card, learner, { floor, options });
}

/**
 * How the sheet goes back from `now`: how it stood, but for a scroll of the learner's down or across,
 * which stays on what it shows, as the sheet's left and top grow with the zoom. `ours`: it is on its
 * way still, and no learner has scrolled it.
 */
function backOf(now: Stand, { from, to }: Aside, ours = false): Stand {
  const by = (from.zoom ?? 1) / (now.zoom ?? 1);
  return {
    zoom: from.zoom,
    left: ours || near(now.left, to.left) ? from.left : now.left * by,
    top: ours || near(now.top, to.top) ? from.top : now.top * by,
  };
}

/**
 * Makes room on the sheet for the window at `place`; for one it has made room for already, `was`, as
 * the options open, it goes on from there, and still goes back to where the learner had it. A sheet
 * the learner has zoomed since is theirs, and one whose card is out of sight stays as it stands.
 * `opened`: the learner opened the options over the window themselves.
 */
export function makeRoom(
  sheet: Sheet,
  place: Place,
  was?: Aside,
  opened = false,
): Aside | undefined {
  const viewport = viewportOf(sheet);
  const card = cardOf(sheet);
  if (viewport === undefined || card === undefined) return was;
  const now = standOf(sheet, viewport);
  if (was !== undefined && !sameZoom(now, was.to)) return was;
  const from = was === undefined ? now : backOf(now, was);
  if (place === "beside") standBeside(sheet, viewport, card, from.zoom);
  else standAbove(sheet, viewport, card, from.zoom, opened);
  const to = standOf(sheet, viewport);
  stand(sheet, viewport, now);
  go(sheet, viewport, to);
  return { from, to };
}

/**
 * Keeps the paper where it lies: the canvas lays one the learner has not touched anew by the page's
 * zoom, as large on the screen as before, and would take back what the zoom has given.
 */
function holdPaper(sheet: Sheet): void {
  const { tracing } = sheet;
  if (tracing !== undefined && !unlaid(sheet, tracing)) sheet.tracing = { ...tracing };
}

/**
 * Stands the card of a lesson's `step` whole, at once, above what covers the sheet from `foot` down,
 * client px, as the lesson's plaque does; drawn back for it already, `was`, it goes no larger under
 * the learner's finger, and goes back to where they had it. None where the card is too tall for that,
 * or the learner has zoomed since: the sheet stays as it stood.
 */
export function standWhole(
  sheet: Sheet,
  foot: number,
  was: Aside | undefined,
  step: Drawing,
): Aside | undefined {
  const viewport = viewportOf(sheet);
  const card = cardOf(sheet);
  if (viewport === undefined || card === undefined) return undefined;
  const now = standOf(sheet, viewport);
  if (was !== undefined && !sameZoom(now, was.to)) return undefined;
  const from = was === undefined ? now : backOf(now, was);
  const room = { floor: foot - GAP, step };
  if (!standOver(sheet, viewport, card, from.zoom, room)) return undefined;
  if (sheet.zoom !== from.zoom) holdPaper(sheet);
  // Grown again to the learner's zoom, it lies across where they had it.
  if (sheet.zoom === from.zoom) viewport.scrollTo({ left: from.left, behavior: "instant" });
  return { from, to: standOf(sheet, viewport) };
}

/** A paper as the canvas has it on its sheet. */
type Tracing = NonNullable<Sheet["tracing"]>;

/** Where a paper has been laid from here last, which the canvas tells nobody of. */
const laidFor = new WeakMap<Sheet, Tracing>();

/** The papers made smaller for a step: how each lay before that, and as it was left, in what window. */
const shrunk = new WeakMap<
  Sheet,
  { readonly before: Tracing; readonly now: Tracing; readonly wide: number }
>();

const scaleOf = ({ tracing }: { readonly tracing: Tracing }): number => tracing.scale ?? 1;

/** Where every paper is till the canvas lays it, at scale 1: a place of its rule's, and no lay to keep. */
const UNLAID = [180, 60] as const;

/**
 * Whether the canvas has yet to lay the paper, with no work beside it. Given back that place, the canvas
 * takes it for the learner's, and never lays the paper: a window that tells of its size late, or a
 * keyboard on its way as the task opens, would leave it small and aside.
 */
const unlaid = (sheet: Sheet, { at, scale }: Tracing): boolean =>
  at[0] === UNLAID[0] && at[1] === UNLAID[1] && (scale ?? 1) === 1 && !hasWork(sheet);

/** Whether the sheet's paper lies as `left`. */
function liesAs({ tracing }: Sheet, left: Tracing): boolean {
  const { at, scale = 1 } = tracing ?? {};
  if (!at || Math.abs(scale - (left.scale ?? 1)) > 0.001) return false;
  return near(at[0], left.at[0]) && near(at[1], left.at[1]);
}

/** How a paper made smaller lay before; none where it was not, or lies where the learner has put it since. */
function laidBefore(sheet: Sheet): Tracing | undefined {
  const { before, now } = shrunk.get(sheet) ?? {};
  return now !== undefined && liesAs(sheet, now) ? before : undefined;
}

/**
 * Makes the paper of a lesson's `step` as much smaller as stands its card whole over the `foot`, client
 * px, about its top right corner, as the canvas does for its options: what stands beside it at the
 * sheet's start keeps its room, which a sheet drawn back would take. A paper the learner has written on
 * the canvas lays by no new step, and one laid by a low card is too large for a tall one. None where it
 * would be smaller than the step allows of how it lay at the learner's zoom, however many steps made it
 * so, or the learner has zoomed since.
 */
export function shrinkPaper(
  sheet: Sheet,
  foot: number,
  was: Aside | undefined,
  step: Drawing,
): Aside | undefined {
  const viewport = viewportOf(sheet);
  const card = cardOf(sheet);
  const paper = boxOf(sheet, PAPER);
  const { tracing, zoom } = sheet;
  if (!viewport || !card || !paper || !tracing || zoom === undefined) return undefined;
  const now = standOf(sheet, viewport);
  if (was !== undefined && !sameZoom(now, was.to)) return undefined;
  const { scale = 1, at } = tracing;
  const room = foot - barOf(sheet) - 2 * GAP;
  const smaller = Math.floor(((scale * room) / (card.bottom - card.top)) * 100) / 100;
  const by = smaller / scale;
  const before = laidBefore(sheet) ?? tracing;
  const own = was?.from.zoom ?? zoom;
  // The paper as it lay at the learner's zoom, by which its letters and its parts are measured.
  const whole = (before.scale ?? 1) / scale;
  const least = leastOfStep(sheet, own * whole, step);
  const left = paper.left - viewport.getBoundingClientRect().left + viewport.scrollLeft;
  if (by >= 1 || smaller < LEAST_SCALE || (by * zoom) / (own * whole) < least || left <= 0) {
    return undefined;
  }
  const right = left + (paper.right - paper.left) * (1 - by);
  const small: Tracing = { ...tracing, at: [(at[0] * right) / left, at[1]], scale: smaller };
  sheet.tracing = small;
  laidFor.set(sheet, small);
  shrunk.set(sheet, { before, now: small, wide: layoutOf()[0] });
  return { from: was === undefined ? now : backOf(now, was), to: now };
}

/**
 * Where the card is too tall for `standWhole`: draws the sheet back as far as the step allows, so that
 * as little of the statement as may be gives way, and ends the module's widget a gap above the `foot` —
 * what the tutor speaks of is there, as often the button at its top as the row at its foot —, or, its
 * statement not read yet, `first`, begins the card under the bar at the top. None where it is drawn
 * back so already, or the learner has zoomed since: the sheet stays as it stood.
 */
export function standWidget(
  sheet: Sheet,
  foot: number,
  was: Aside | undefined,
  step: Drawing,
  first = false,
): Aside | undefined {
  const viewport = viewportOf(sheet);
  const widget = boxOf(sheet, WIDGET);
  const card = cardOf(sheet);
  const own = sheet.zoom;
  if (!viewport || !widget || !card || own === undefined) return undefined;
  const now = standOf(sheet, viewport);
  if (was !== undefined && !sameZoom(now, was.to)) return undefined;
  const from = was === undefined ? now : backOf(now, was);
  const floor = foot - GAP;
  const learner = from.zoom ?? own;
  const least = Math.max(LEAST_ZOOM, learner * leastOfStep(sheet, learner, step)) / own;
  const ceiling = barOf(sheet) + GAP;
  const most = step.anew === true ? learner / own : 1;
  const to = least >= most ? most : Math.floor(least * 1000) / 1000;
  const by = Math.abs(to - 1) < 0.01 ? 1 : to;
  if (by === 1 && step.least !== undefined) return undefined;
  const port = viewport.getBoundingClientRect();
  const middle = (widget.left + widget.right) / 2 - port.left;
  const { scrollLeft, scrollTop } = viewport;
  if (by !== 1) {
    holdPaper(sheet);
    sheet.zoom = own * by;
  }
  const top = first
    ? Math.floor((card.top - port.top + scrollTop) * by - (ceiling - port.top))
    : Math.ceil((widget.bottom - port.top + scrollTop) * by - (floor - port.top));
  viewport.scrollTo({
    left: by === learner / own ? from.left : (middle + scrollLeft) * by - middle,
    top: by === 1 && Math.abs(top - scrollTop) <= 1 ? scrollTop : top,
    behavior: "instant",
  });
  return { from, to: standOf(sheet, viewport) };
}

/**
 * Gives the sheet back as the window goes: how it stood, but for what the learner has changed since —
 * its zoom, with which the scroll is theirs too, or a scroll down or across —, and a paper made smaller as it lay,
 * unless there is work beside it now: then it stays, and in the same window lies as it did once the work
 * is off; `atOnce` before the canvas lays its paper anew, by its own zoom.
 */
export function giveBack(sheet: Sheet, aside: Aside, atOnce = false): void {
  const viewport = viewportOf(sheet);
  if (viewport === undefined) return;
  if (going.get(sheet)?.kept) going.get(sheet)?.arrive();
  const way = going.get(sheet);
  way?.stop();
  const before = laidBefore(sheet);
  const stays = before !== undefined && hasWork(sheet);
  if (before !== undefined && !stays && sheet.tracing !== undefined) {
    const own: Tracing = { ...sheet.tracing, at: before.at, scale: before.scale ?? 1 };
    sheet.tracing = own;
    laidFor.set(sheet, own);
  }
  if (!stays || shrunk.get(sheet)?.wide !== layoutOf()[0]) shrunk.delete(sheet);
  const now = standOf(sheet, viewport);
  // On its way still, it is nobody's but ours.
  if (way === undefined && !sameZoom(now, aside.to)) return;
  const back = backOf(now, aside, way !== undefined);
  // The zoom is the page's: the next task's sheet has it too.
  if (atOnce || !viewport.isConnected) stand(sheet, viewport, back);
  else go(sheet, viewport, back);
  if (atOnce) tellScroll(viewport);
}

/**
 * Tells the canvas of a scroll at once: it lays the sheet of a new size by the one it last heard of, and
 * the browser would tell it of this one too late.
 */
function tellScroll(viewport: HTMLElement): void {
  viewport.dispatchEvent(new Event("scroll"));
}

/**
 * The room made on a task's sheet, one for all that make it, so that what gives it back gives back
 * the learner's own zoom, whichever of them made it first and whichever goes first.
 */
interface Room extends Aside {
  /** Where the tutor's window stands, while it is open. */
  readonly place?: Place;
  /** How the sheet stands again as that window closes, where its options' button needs a room too. */
  readonly under?: Stand | undefined;
}

const rooms = new WeakMap<Sheet, Room>();

/** A sheet come back to a window it stood in with the tutor's open, and how it stood under that one there. */
interface Under {
  readonly stand: Stand;
  readonly room: Room;
}
const unders = new WeakMap<Sheet, { readonly over: Stand; readonly under: Under }>();

/** What brings the card into sight in a window turned, before any room is made on the sheet there. */
const follows = new WeakMap<Sheet, () => void>();

/** Brings the card into sight first, where that waits: the canvas draws it there in its next frame. */
function followed(sheet: Sheet): boolean {
  const follow = follows.get(sheet);
  follow?.();
  return follow !== undefined;
}

/** The room the sheet stands in; none once the learner has zoomed out of one with no window over it. */
function roomOf(sheet: Sheet): Room | undefined {
  const room = rooms.get(sheet);
  if (room === undefined || room.place !== undefined || going.has(sheet)) return room;
  if (sheet.zoom === room.to.zoom) return room;
  rooms.delete(sheet);
  return undefined;
}

/** Gives the sheet back to the learner at once, whatever room was made on it. */
function leaveRoom(sheet: Sheet): void {
  const room = rooms.get(sheet);
  rooms.delete(sheet);
  if (room !== undefined) giveBack(sheet, room, true);
}

/** Gives back the room of the tutor's window as it closes, down to the one its options' button needs. */
function closeRoom(sheet: Sheet, atOnce = false): void {
  const room = rooms.get(sheet);
  if (room?.place === undefined) return;
  const { from, to, under } = room;
  if (under === undefined) rooms.delete(sheet);
  else rooms.set(sheet, { from, to: under });
  giveBack(sheet, { from: under ?? from, to }, atOnce);
}

/**
 * Does `act` once the canvas has drawn its paper where a new size or a scroll puts it: it does so
 * from a timer of its own and in the frame after it. What it gives back calls it off.
 */
function onceDrawn(act: () => void): () => void {
  let frame = 0;
  const timer = setTimeout(() => {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(act);
    });
  });
  return () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
}

/** What waits for the learner's hand to leave each sheet: a sheet does not move under a pen. */
const hands = new WeakMap<
  Sheet,
  { readonly free: () => boolean; readonly waits: (() => void)[] }
>();

/** Does `act` now, or as soon as the last pointer down on the sheet is lifted, in turn. */
function whenFree(sheet: Sheet, act: () => void): void {
  const hand = hands.get(sheet);
  if (hand === undefined || (hand.free() && hand.waits.length === 0)) act();
  else hand.waits.push(act);
}

/** Follows the pointers down on the sheet; what it gives back ends that, once nothing waits. */
function watchHands(sheet: Sheet): () => void {
  const down = new Map<number, string>();
  const waits: (() => void)[] = [];
  let left = false;
  const press = ({ pointerId, pointerType, isPrimary }: PointerEvent) => {
    // The first of its kind: one before it whose lift was never told is gone.
    if (isPrimary) for (const [id, type] of down) if (type === pointerType) down.delete(id);
    down.set(pointerId, pointerType);
  };
  const lift = ({ pointerId }: PointerEvent) => {
    if (!down.delete(pointerId)) return;
    // The canvas hears of it after the window, and only then takes a zoom.
    setTimeout(() => {
      if (down.size > 0) return;
      for (const act of waits.splice(0)) act();
      if (left) end();
    });
  };
  const end = () => {
    sheet.removeEventListener("pointerdown", press, true);
    window.removeEventListener("pointerup", lift, true);
    window.removeEventListener("pointercancel", lift, true);
    hands.delete(sheet);
  };
  sheet.addEventListener("pointerdown", press, true);
  window.addEventListener("pointerup", lift, true);
  window.addEventListener("pointercancel", lift, true);
  hands.set(sheet, { free: () => down.size === 0, waits });
  return () => {
    left = true;
    if (waits.length === 0) end();
  };
}

/** The room of the cards that a sheet's statement has the use of till a card comes. */
interface Loan {
  /** How far above the sheet's foot that room begins, CSS px: a card that comes has the options above it. */
  readonly room: number;
  /** The way the sheet has gone for a card that came, while no hand was on it since. */
  readonly gone?: Aside;
}

const loans = new WeakMap<Sheet, Loan>();

/**
 * Brings the statement back into sight, where the sheet has gone from it for a card that is no more,
 * as far as the options stay above the `row` and the lines over it, as one that says why a Check
 * failed. The tutor's window has a room of its own, and a sheet the learner has moved since is theirs.
 */
function comeBack(sheet: Sheet, row: HTMLElement | null): void {
  const loan = loans.get(sheet);
  const viewport = viewportOf(sheet);
  const options = optionsOf(sheet);
  if (loan?.gone === undefined || viewport === undefined || options === undefined) return;
  const foot = row?.parentElement;
  if (!foot || rooms.get(sheet)?.place !== undefined) return;
  const { from, to } = loan.gone;
  loans.set(sheet, { room: loan.room });
  const now = standOf(sheet, viewport);
  if (!same(now, to)) return;
  const room = floorOf(foot, undefined) - options.bottom;
  const top = Math.max(from.top, now.top - Math.max(0, Math.floor(room)));
  go(sheet, viewport, { ...now, top }, true);
}

/**
 * Brings the options up from under the line that says why a tap on one of them failed, which stands over
 * the `row` with no card, as far as they stay under the bar at the top; the statement comes back after
 * the next card, as from one.
 */
function clearLine(sheet: Sheet, row: HTMLElement | null): void {
  const viewport = viewportOf(sheet);
  const options = optionsOf(sheet);
  const line = row?.parentElement?.querySelector(":scope > .nt-error")?.getBoundingClientRect();
  if (!line || !viewport || !options || rooms.get(sheet)?.place !== undefined) return;
  if (options.right <= line.left || options.left >= line.right) return;
  const by = Math.min(options.bottom - line.top, options.top - barOf(sheet) - GAP);
  if (by <= 1) return;
  const from = standOf(sheet, viewport);
  const to = { ...from, top: from.top + Math.ceil(by) };
  const loan = loans.get(sheet);
  if (loan !== undefined) loans.set(sheet, { room: loan.room, gone: { from, to } });
  go(sheet, viewport, to, true);
}

/**
 * Keeps the options of the answer clear of the `card` over the foot of the screen, once as it comes:
 * the paper stood above its room, but the band has grown down under it by the line of the last
 * answer. The sheet scrolls up by what is hidden, at once, so that the options stand where they
 * stood, as far as they stay under the bar at the top; not past the learner's next touch. Where the
 * statement was lent the card's room, the sheet goes there in sight instead, clear of all of that room,
 * so that it goes once whatever cards follow, and comes back to the statement as the last of them leaves.
 */
export function useClearOptions(
  element: RefObject<CanvasElement | null>,
  row: RefObject<HTMLElement | null>,
  /** What the card says, another for each that comes; none while none stands. */
  card: object | undefined,
  /** An option tapped is on its way: the card of its answer comes next, and the sheet waits for it. */
  answering: boolean,
  /** The tutor's window is open: it says what the card would, and the sheet is by its room. */
  told: boolean,
): void {
  const answered = useRef(false);
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    const failed = answered.current && !answering;
    answered.current = answering;
    const over = row.current?.parentElement?.querySelector(":scope > .nt-card-verdict");
    const band = sheet?.shadowRoot?.querySelector(".tracing-choices");
    if (sheet === null || told) return;
    let frame = 0;
    let ended = false;
    if (card === undefined && !over) {
      if (answering) return;
      // The way it is on, as from the window's room, is gone to its end first.
      const back = () => {
        if (going.has(sheet)) frame = requestAnimationFrame(back);
        else {
          comeBack(sheet, row.current);
          if (!failed) return;
          whenFree(sheet, () => {
            if (!ended && !going.has(sheet)) clearLine(sheet, row.current);
          });
        }
      };
      back();
      return () => {
        ended = true;
        cancelAnimationFrame(frame);
      };
    }
    if (card === undefined || !over || !band) return;
    const clear = () => {
      const viewport = viewportOf(sheet);
      if (ended) return;
      // The tutor's window closed under the card: the sheet is measured where it comes to rest.
      if (going.has(sheet)) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(clear);
        return;
      }
      const options = optionsOf(sheet);
      if (viewport === undefined || options === undefined) return;
      const { left, right, top } = over.getBoundingClientRect();
      if (options.right <= left || options.left >= right) return;
      const loan = loans.get(sheet);
      const foot = sheet.getBoundingClientRect().bottom;
      const floor = Math.min(top, foot - (loan?.room ?? 0));
      const by = Math.min(options.bottom - floor, options.top - barOf(sheet) - GAP);
      if (by <= 1) return;
      if (loan === undefined) {
        viewport.scrollBy({ top: Math.ceil(by), behavior: "instant" });
        return;
      }
      const from = standOf(sheet, viewport);
      const to = { ...from, top: from.top + Math.ceil(by) };
      // Moved since the card before, as by a drag begun on an option, it stands where the learner has it.
      const own = loan.gone !== undefined && same(from, loan.gone.to) ? loan.gone.from : from;
      loans.set(sheet, { room: loan.room, gone: { from: own, to } });
      go(sheet, viewport, to, true);
    };
    const observer = new ResizeObserver(() => whenFree(sheet, clear));
    const end = () => {
      ended = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
    observer.observe(band);
    observer.observe(over);
    const touched = (event: Event) => {
      end();
      // A press on an option answers the task, and is no hand on the sheet: another card comes of it.
      const answers =
        event.type === "pointerdown" &&
        event.composedPath().some((part) => part instanceof Element && part.matches(OPTION));
      if (answers) return;
      // A sheet the learner has a hand on stays where they have it.
      const loan = loans.get(sheet);
      if (loan !== undefined) loans.set(sheet, { room: loan.room });
    };
    for (const kind of ["pointerdown", "wheel"]) {
      sheet.addEventListener(kind, touched, { capture: true, passive: true });
    }
    return () => {
      end();
      for (const kind of ["pointerdown", "wheel"]) {
        sheet.removeEventListener(kind, touched, { capture: true });
      }
    };
  }, [element, row, card, answering, told]);
}

/** What stands over the sheet at the foot of the screen, from the first line down, client px. */
function floorOf(foot: Element, place: Place | undefined): number {
  const tops = [...foot.children]
    .filter((part) => !part.matches(".nt-hidden-label, .nt-card-room"))
    .map((part) => part.getBoundingClientRect())
    .flatMap(({ top, height }) => (height > 0 ? [top] : []));
  return Math.min(windowHeight() * (place === "below" ? 1 - HALF : 1), ...tops);
}

/** How far a part from `min` to `max` is from its room: none in sight, or while it fills the room. */
function offRoom(min: number, max: number, from: number, to: number): number {
  // A pixel is no reason to move the sheet.
  if ((min >= from - 1 && max <= to + 1) || (min <= from && max >= to)) return 0;
  const start = min - from - GAP;
  // Its beginning first, where the room is too small for it.
  return min < from ? start : Math.min(max - to + GAP, Math.max(0, start));
}

/**
 * Brings the answers of a task into sight as a Check asks for one, `asks` another number each time
 * and none while no card says so: the button of the options, or the options open, between the bar at
 * the top and that card, or a line above it, clear of the tools and of the tutor's window. A child
 * who does not know that a sheet taller than the screen goes on would look for the button in vain.
 * By the least scroll, at the learner's own zoom, once, and once more in a window turned: where they
 * go from there is theirs.
 */
export function useAnswersInSight(
  element: RefObject<CanvasElement | null>,
  row: RefObject<HTMLElement | null>,
  asks: number | undefined,
): void {
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    if (asks === undefined || sheet === null) return;
    let waits: (() => void) | undefined;
    let ended = false;
    let touched = false;
    let [width] = layoutOf();
    /** The window's width as it was last told, and whether the page is laid out in one not told yet. */
    let heard = innerWidth;
    let untold = false;
    /** How far across the sheet stood before the answers were brought. */
    let across: number | undefined;
    const bring = () => {
      // Of a new width already, and its paper laid by the old one still: the change is yet to be told.
      if (untold || layoutOf()[0] !== width) return;
      const viewport = viewportOf(sheet);
      const answers = optionsOf(sheet) ?? boxOf(sheet, REVEAL);
      const foot = row.current?.parentElement;
      if (ended || viewport === undefined || answers === undefined || !foot) return;
      const way = going.get(sheet);
      if (way !== undefined) {
        way.arrive();
        later();
        return;
      }
      const place = rooms.get(sheet)?.place;
      const { start, end } = roomBeside(viewport);
      const right = place === "beside" ? end + GAP : viewport.getBoundingClientRect().right;
      const now = standOf(sheet, viewport);
      const aside = offRoom(answers.left, answers.right, start - GAP, right);
      const down = offRoom(answers.top, answers.bottom, barOf(sheet), floorOf(foot, place));
      if (aside === 0 && down === 0) return;
      across = now.left;
      const left = now.left + Math.ceil(aside);
      go(sheet, viewport, { ...now, left, top: now.top + Math.ceil(down) }, true);
    };
    // An attempt begun anew may have just given the canvas its options.
    const later = () => {
      waits?.();
      waits = onceDrawn(() => whenFree(sheet, bring));
    };
    // The paper is laid anew by the new width, and a sheet left to the side for the old one would cut it.
    const turned = () => {
      const [now] = layoutOf();
      const waited = untold;
      untold = innerWidth !== heard;
      if (now === width && !waited) return;
      width = now;
      if (touched) return;
      const viewport = viewportOf(sheet);
      if (across !== undefined && viewport !== undefined) {
        going.get(sheet)?.arrive();
        viewport.scrollTo({ left: across, behavior: "instant" });
        across = undefined;
      }
      later();
    };
    const touch = () => {
      touched = true;
    };
    const hear = () => {
      heard = innerWidth;
    };
    later();
    window.addEventListener("resize", hear, true);
    const off = onWindow(turned);
    for (const kind of ["pointerdown", "wheel"]) {
      sheet.addEventListener(kind, touch, { capture: true, passive: true });
    }
    return () => {
      ended = true;
      waits?.();
      window.removeEventListener("resize", hear, true);
      off();
      for (const kind of ["pointerdown", "wheel"]) {
        sheet.removeEventListener(kind, touch, { capture: true });
      }
    };
  }, [element, row, asks]);
}

/** What gives a sheet the room of its cards again, till the canvas has laid the options by a lesser one. */
const lent = new WeakMap<Sheet, () => void>();

/**
 * Lends a statement the room the sheet keeps over the row at its foot for a card that may come, as the
 * options open under it: by that room the canvas would scroll the first lines of a tall one under the
 * bar at the top with nothing but clear sheet below. No more of it than the statement asks for once the
 * canvas has drawn the paper back as far as its letters allow, which it does first. `by` is how much
 * larger the sheet is drawn than its parts still stand. The room is the sheet's again once the canvas
 * has laid the options: it scrolls for none after that. A card that stands there already keeps it.
 */
function lendRoom(sheet: Sheet, foot: Element | null | undefined, by: number): void {
  const place = foot?.querySelector(":scope > .nt-card-room");
  const kept = Number.parseFloat(sheet.style.getPropertyValue(CARD_ROOM));
  const card = cardOf(sheet);
  const paper = boxOf(sheet, PAPER);
  if (!place || !(kept > 0) || card === undefined || paper === undefined) return;
  if (foot?.querySelector(":scope > .nt-card-verdict")) return;
  // The sheet's bars at its bottom, resolved as the sheet resolves them.
  const bars = Number.parseFloat(getComputedStyle(place).paddingBlockEnd) || 0;
  const letters = Number.parseFloat(getComputedStyle(sheet).getPropertyValue(PAPER_LETTERS));
  const size = ((paper.right - paper.left) * by * letters) / 400;
  const least = size > LEAST_LETTERS ? LEAST_LETTERS / size : 1;
  const tall = (card.bottom - card.top) * by * least;
  const floor = sheet.getBoundingClientRect().bottom - bars;
  const left = Math.floor(Math.min(kept, Math.max(0, floor - barOf(sheet) - tall)));
  if (left >= kept) return;
  sheet.style.setProperty(CARD_ROOM, `${left}px`);
  loans.set(sheet, { room: bars + kept });
  const back = () => {
    lent.delete(sheet);
    // Told anew meanwhile, it is the sheet's already.
    if (sheet.style.getPropertyValue(CARD_ROOM) === `${left}px`) {
      sheet.style.setProperty(CARD_ROOM, `${kept}px`);
    }
  };
  const waits = onceDrawn(back);
  lent.set(sheet, () => {
    waits();
    back();
  });
}

/**
 * Stands a task's card whole over the `row` at the foot of the screen as it opens, and as a window
 * turned lays it anew, where the button of its options would lie under the row, and a child would not
 * know it has any: drawn back as a step of a lesson is, till the learner's first touch. The options
 * open at the learner's own zoom, no smaller than a finger's target, and another task has it too.
 * Under the tutor's window from below, the window's room is the card's.
 */
export function useOptionsInSight(
  element: RefObject<CanvasElement | null>,
  row: RefObject<HTMLElement | null>,
  taskId: string | undefined,
): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: each task has a sheet of its own.
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    const root = sheet?.shadowRoot;
    const choices = root?.querySelector(".tracing-choices");
    if (sheet === null || !root || !choices) return;
    let touched = false;
    let stood = false;
    let frame = 0;
    let waits: (() => void) | undefined;
    let [width] = layoutOf();
    const stand = () => {
      const button = boxOf(sheet, REVEAL);
      const foot = row.current?.getBoundingClientRect().top;
      if (touched || stood || waits !== undefined) return;
      if (followed(sheet)) return later();
      if (button === undefined || foot === undefined) return;
      // On its way for the window, it is measured where it rests.
      if (going.has(sheet)) return again();
      const was = roomOf(sheet);
      if (button.bottom <= foot || was?.place === "below") return;
      const told = Number.parseFloat(getComputedStyle(sheet).getPropertyValue(PAPER_LETTERS));
      const letters = told > 0 ? told : undefined;
      const aside = standWhole(sheet, foot, was, { tapped: true, letters });
      if (aside === undefined) return;
      stood = true;
      // As the window beside it closes, it goes back across alone.
      const under = { ...aside.to, left: aside.from.left };
      rooms.set(sheet, was?.place === undefined ? aside : { ...aside, place: was.place, under });
    };
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(stand);
    };
    const touch = () => {
      touched = true;
    };
    const later = () => {
      waits?.();
      waits = onceDrawn(() => {
        waits = undefined;
        stand();
      });
    };
    // Before the canvas fits the paper its options have grown.
    let shut = !choices.classList.contains("open");
    const opened = new MutationObserver(() => {
      const opens = shut && choices.classList.contains("open");
      shut = !choices.classList.contains("open");
      if (!opens) return;
      const { zoom = 1 } = sheet;
      const room = rooms.get(sheet);
      if (stood || (room !== undefined && room.place === undefined)) {
        stood = false;
        touched = true;
        leaveRoom(sheet);
      }
      // Over the tutor's window from below, that window's room is the card's.
      if (rooms.get(sheet)?.place === "below") return;
      lendRoom(sheet, row.current?.parentElement, (sheet.zoom ?? zoom) / zoom);
    });
    // Before the canvas hears of the new size; one of another height alone, as a phone's browser folds
    // its bars, lays no paper anew.
    const turned = () => {
      const [now] = layoutOf();
      if (now === width) return;
      width = now;
      loans.delete(sheet);
      if (stood) {
        whenFree(sheet, () => leaveRoom(sheet));
        touched = false;
      }
      stood = false;
      later();
    };
    const observer = new ResizeObserver(again);
    for (const part of [PAPER, WIDGET, ".tracing-choices"]) {
      const laid = root.querySelector(part);
      if (laid !== null) observer.observe(laid);
    }
    opened.observe(choices, { attributes: true, attributeFilter: ["class"] });
    sheet.addEventListener("tracingchange", again);
    addEventListener("pointerdown", touch, true);
    const off = onWindow(turned);
    return () => {
      cancelAnimationFrame(frame);
      waits?.();
      observer.disconnect();
      opened.disconnect();
      lent.get(sheet)?.();
      loans.delete(sheet);
      sheet.removeEventListener("tracingchange", again);
      removeEventListener("pointerdown", touch, true);
      off();
      leaveRoom(sheet);
    };
  }, [element, row, taskId]);
}

/**
 * Holds the paper of a task or of a lesson's step where it lies beside the learner's work, whatever
 * becomes of the window. In one turned, halved or slid up for the keyboard the canvas brings into sight a
 * paper it no longer lays by itself: moved and made smaller, it would leave the work written beside it,
 * or come under it. The paper stays, and `onHeld` says so, and whether the window is another one, where
 * the sheet is to go to it instead; the marks, which the canvas has put away with the paper moved, are to
 * be given again. A paper with no work beside it is held under the keyboard alone, whose window is the
 * same; else it gets its size back as the window has the room for it again, and `onBack` tells of its
 * place: the canvas never makes one larger, and on a phone turned back it would stay at half its size.
 */
export function useSizeBack(
  element: RefObject<CanvasElement | null>,
  taskId: string | undefined,
  on: {
    readonly onBack?: (tracing: Tracing) => void;
    readonly onHeld?: (turned: boolean) => void;
  } = {},
): void {
  const told = useRef(on);
  told.current = on;
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    if (taskId === undefined || sheet === null) return;
    /** How the paper lay in each window it has been in, while nobody but the canvas has laid it anew. */
    let lays: { readonly wide: number; readonly high: number; readonly tracing: Tracing }[] = [];
    // As it was left last, beside how many acts of the learner's, and in what window.
    let last = sheet.tracing;
    let work = sheet.history?.length ?? 0;
    let [wide, high] = layoutOf();
    // Whether a change of the paper is by the window: the learner's own follows their touch or key.
    let turned = false;
    // A pointer is being lifted: a paper it has moved is told of now, whatever the window did meanwhile.
    let lifts = false;
    // The statement then: one laid anew for the next step of a lesson has no place from before. Other
    // options, or the same ones open, come in another paper of the same statement.
    let statement = sheet.paper?.statement;
    let waits: (() => void) | undefined;
    // On the way to another window: a turn comes as several changes of size.
    let going = false;
    /**
     * Notes how the paper lay in the window it has left. In the window it has come to, a change of
     * size tells nothing yet: the canvas may be about to lay the paper there.
     */
    const leave = () => {
      const [nowWide, nowHigh] = layoutOf();
      if (going || (nowWide === wide && nowHigh === high)) return;
      going = true;
      const acts = sheet.history?.length ?? 0;
      if (acts !== work || sheet.paper?.statement !== statement) lays = [];
      lays = lays.filter((lay) => lay.wide !== wide || lay.high !== high);
      if (last !== undefined && !unlaid(sheet, last)) lays.push({ wide, high, tracing: last });
      work = acts;
      statement = sheet.paper?.statement;
      turned = true;
    };
    const back = () => {
      waits = undefined;
      going = false;
      [wide, high] = layoutOf();
      const own = lays.find((lay) => lay.wide === wide && lay.high === high);
      const fit = lays.filter((lay) => lay.wide <= wide && lay.high <= high);
      const { tracing: lay } =
        own ?? fit.sort((one, other) => scaleOf(other) - scaleOf(one))[0] ?? {};
      const now = sheet.tracing;
      if (now === undefined || lay === undefined || last === undefined || !liesAs(sheet, last))
        return;
      if (sheet.history?.length !== work || (now.scale ?? 1) >= (lay.scale ?? 1)) return;
      last = { ...now, at: lay.at, scale: lay.scale ?? 1 };
      laidFor.delete(sheet);
      sheet.tracing = last;
      told.current.onBack?.(last);
    };
    const resized = () => {
      if (!going) {
        if (last === undefined || !liesAs(sheet, last)) lays = [];
        last = sheet.tracing;
      }
      leave();
      turned = true;
      waits?.();
      waits = onceDrawn(() => whenFree(sheet, back));
    };
    const changed = (event: TracingChangeEvent) => {
      // The canvas may hear of the window first.
      leave();
      const { detail } = event;
      const lay = laidFor.get(sheet) ?? last;
      laidFor.delete(sheet);
      const own = !turned || lifts;
      const same = sheet.paper?.statement === statement;
      // Where the page is laid out as before, the window tells of a size it has not come to yet, or of
      // less for the keyboard.
      const ahead = innerWidth !== wide || innerHeight !== high;
      const laid = lay !== undefined && !unlaid(sheet, lay);
      const held = laid && (hasWork(sheet) || (!going && (ahead || slidUp())));
      // One hidden or shown, or made opaque, lies as it did.
      if (!own && same && held && !liesAs(sheet, lay)) {
        // Nobody else hears of it: the paper has not moved.
        event.stopImmediatePropagation();
        last = { ...detail, at: lay.at, scale: lay.scale ?? 1 };
        sheet.tracing = last;
        told.current.onHeld?.(going);
        return;
      }
      if (own || !same) lays = [];
      last = detail;
    };
    const touched = () => {
      turned = false;
    };
    const lifted = () => {
      lifts = true;
      setTimeout(() => {
        lifts = false;
      });
    };
    const kinds = ["pointerdown", "wheel", "keydown", "click"];
    const off = onWindow(resized);
    window.addEventListener("pointerup", lifted, true);
    sheet.addEventListener("tracingchange", changed as EventListener, true);
    for (const kind of kinds) {
      sheet.addEventListener(kind, touched, { capture: true, passive: true });
    }
    return () => {
      waits?.();
      off();
      window.removeEventListener("pointerup", lifted, true);
      sheet.removeEventListener("tracingchange", changed as EventListener, true);
      for (const kind of kinds) sheet.removeEventListener(kind, touched, { capture: true });
    };
  }, [element, taskId]);
}

/** How much of a box is within a room, of the whole of it. */
export function shareOf(
  box: { left: number; top: number; right: number; bottom: number },
  room: { left: number; top: number; right: number; bottom: number },
): number {
  const across = Math.min(box.right, room.right) - Math.max(box.left, room.left);
  const down = Math.min(box.bottom, room.bottom) - Math.max(box.top, room.top);
  if (across <= 0 || down <= 0) return 0;
  return (across * down) / ((box.right - box.left) * (box.bottom - box.top));
}

/**
 * Whether less of a card is in sight in a window of another width than the learner had, by their shares: a
 * whole one is whole no more, or one they had scrolled partly away has lost more than a hair. Else the sheet
 * stays where they have it.
 */
export const lessSeen = (now: number, before: number): boolean =>
  before > 0 && now < 0.99 && (before >= 0.99 || now < before - 0.05);

/** How a sheet stood in a window, beside what work, with its paper where. */
interface Stood {
  readonly stand: Stand;
  /** The room made on it then, but for the tutor's window. */
  readonly room?: Aside | undefined;
  /** How it stood under that window, if open. */
  readonly under?: Under;
  /** How much of the card the learner had before their eyes, of the whole of it. */
  readonly seen: number;
  /** How much of the sheet was in sight, CSS px. */
  readonly tall: number;
  readonly acts: number;
  readonly tracing: Tracing | undefined;
}

/**
 * Takes the sheet to its card in a window turned or halved, as the card stays by the work: whole over the
 * `row` at the foot of the screen, drawn back as far as its letters and its options allow, or else its
 * beginning. A window the sheet has stood in before has it as it stood there, with the same work. Not
 * where as much of the card is in sight as before, as in a window dragged a little narrower, nor where the learner has scrolled away from the card to write, nor in a window of another height alone,
 * as a browser folds its bars. Till their first touch, as the window may come to its size in several steps.
 */
export function useCardInSight(
  element: RefObject<CanvasElement | null>,
  row: RefObject<HTMLElement | null>,
  taskId: string | undefined,
): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: each task has a sheet of its own.
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    const viewport = sheet === null ? undefined : viewportOf(sheet);
    if (sheet === null || viewport === undefined) return;
    // By the window's width: one of another height alone moves nothing.
    const stands = new Map<number, Stood>();
    const windowNow = () => layoutOf()[0];
    let at = windowNow();
    let waits: (() => void) | undefined;
    // Since the window has come to its size, the learner has had no hand on the sheet.
    let free = false;
    const acts = () => sheet.history?.length ?? 0;
    /** How much of the card is in sight, of the whole of it. */
    const seenNow = (): number => {
      const card = cardOf(sheet);
      if (card === undefined) return 0;
      const { left, right, bottom } = viewport.getBoundingClientRect();
      return shareOf(card, { left, top: barOf(sheet), right, bottom: bottom - high });
    };
    /** How the sheet stands for the learner, as the tutor's window leaves it when it closes now. */
    const own = (): Stood => {
      const now = standOf(sheet, viewport);
      const room = rooms.get(sheet);
      const as = {
        seen: seenNow(),
        tall: viewport.clientHeight,
        acts: acts(),
        tracing: sheet.tracing,
      };
      if (room?.place === undefined) return { ...as, stand: now, room };
      const { from, to, under } = room;
      // One the learner has zoomed in that window is theirs.
      const open = { ...as, under: { stand: now, room } };
      if (!sameZoom(now, to)) return { ...open, stand: now };
      const stand = backOf(now, { from: under ?? from, to });
      return { ...open, stand, room: under === undefined ? undefined : { from, to: stand } };
    };
    // How far over the sheet's foot the row begins: the tutor's window from below hides it.
    let high = 0;
    const measureRow = () => {
      const box = row.current?.getBoundingClientRect();
      if (box !== undefined && box.height > 0) {
        high = viewport.getBoundingClientRect().bottom - box.top;
      }
    };
    measureRow();
    let stood = own();
    const take = () => {
      if (waits === undefined && !going.has(sheet) && windowNow() === at) stood = own();
    };
    let drawn = 0;
    const note = () => {
      take();
      // The canvas draws its card by a scroll in its next frame.
      cancelAnimationFrame(drawn);
      drawn = requestAnimationFrame(() => {
        drawn = requestAnimationFrame(take);
      });
    };
    const follow = () => {
      waits?.();
      waits = undefined;
      follows.delete(sheet);
      unders.delete(sheet);
      at = windowNow();
      const work = acts();
      if (!hasWork(sheet)) return note();
      if (rooms.get(sheet)?.place !== undefined) return;
      const before = stands.get(at);
      const same = before?.acts === work && Math.abs(before.tall - viewport.clientHeight) <= 1;
      if (same && before.tracing !== undefined && liesAs(sheet, before.tracing)) {
        leaveRoom(sheet);
        stand(sheet, viewport, before.stand);
        if (before.room !== undefined) rooms.set(sheet, before.room);
        const { under } = before;
        if (under !== undefined) unders.set(sheet, { over: standOf(sheet, viewport), under });
      } else if (lessSeen(seenNow(), stood.seen)) {
        leaveRoom(sheet);
        toCard();
      }
      tellScroll(viewport);
      note();
    };
    const toCard = () => {
      const card = cardOf(sheet);
      if (card === undefined) return;
      measureRow();
      const foot = viewport.getBoundingClientRect().bottom - high;
      const from = standOf(sheet, viewport);
      const { left } = viewport.getBoundingClientRect();
      standOver(sheet, viewport, card, from.zoom, { floor: foot - GAP, back: true });
      // Worked out: the canvas draws the card where it is now in its next frame.
      const by = (sheet.zoom ?? 1) / (from.zoom ?? 1);
      const lies = (x: number) => (x - left + from.left) * by - viewport.scrollLeft + left;
      const { start } = roomBeside(viewport);
      const right = viewport.getBoundingClientRect().right;
      const aside = offRoom(lies(card.left), lies(card.right), start - GAP, right);
      if (aside !== 0) viewport.scrollBy({ left: Math.ceil(aside), behavior: "instant" });
      const to = standOf(sheet, viewport);
      // The zoom is the page's: the next task has the learner's own.
      if (!sameZoom(from, to)) rooms.set(sheet, { from, to });
    };
    const again = () => {
      waits?.();
      waits = onceDrawn(() => whenFree(sheet, follow));
      follows.set(sheet, follow);
    };
    const turned = () => {
      if (windowNow() === at) return;
      stands.set(at, { ...stood, acts: acts(), tracing: sheet.tracing });
      free = true;
      again();
    };
    const observer = new ResizeObserver(() => {
      if (free) again();
    });
    const touch = () => {
      if (waits === undefined) free = false;
    };
    const kinds = ["pointerdown", "wheel", "keydown"];
    observer.observe(viewport);
    const off = onWindow(turned);
    viewport.addEventListener("scroll", note, { passive: true });
    for (const kind of kinds) {
      sheet.addEventListener(kind, touch, { capture: true, passive: true });
      window.addEventListener(kind, note, { capture: true, passive: true });
    }
    return () => {
      waits?.();
      cancelAnimationFrame(drawn);
      follows.delete(sheet);
      observer.disconnect();
      off();
      viewport.removeEventListener("scroll", note);
      for (const kind of kinds) {
        sheet.removeEventListener(kind, touch, { capture: true });
        window.removeEventListener(kind, note, { capture: true });
      }
    };
  }, [element, row, taskId]);
}

/**
 * Where the tutor's window stands over the sheet of a task while it is `open`, and the room the sheet
 * makes for it: as soon as the canvas has laid the card, again as its options open or a paper hidden is
 * shown, and anew as the window of the browser is turned or takes another size; never under a pointer
 * that is down on the sheet.
 */
export function useTutorPlace(
  element: RefObject<CanvasElement | null>,
  taskId: string | undefined,
  open: boolean,
): Place {
  // Till a card is laid, by the layout of the screen.
  const [place, setPlace] = useState<Place>(() => (isNarrow() ? "below" : "beside"));
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    const paper = sheet?.shadowRoot?.querySelector(PAPER);
    if (taskId === undefined || !open || sheet === null || !(paper instanceof Element)) return;
    let at: Place | undefined;
    // Of the card as it was measured last: whether it was laid, and its options stood open.
    let laid = false;
    let answered = false;
    // Its options stood behind their button.
    let shut = false;
    // How the band of its options stood on the last answer: the line it says so in makes the band taller.
    let tries: string | undefined;
    let gone = false;
    // What the sheet waits for after a new size or a scroll.
    let waits: (() => void) | undefined;
    const afterDrawn = (act: () => void) => {
      waits?.();
      waits = onceDrawn(() => {
        waits = undefined;
        act();
      });
    };
    const measure = (drawn = false) => {
      if (gone || waits !== undefined) return;
      if (at === undefined && followed(sheet)) return afterDrawn(lay);
      const card = cardOf(sheet) !== undefined;
      const answers = optionsOf(sheet) !== undefined;
      const last = sheet.optionTries?.state;
      const lined = answers && laid && last !== undefined && tries === undefined;
      if (at !== undefined && card === laid && answers === answered && !lined) return;
      // Options that open with the paper had no button: those are opened by nobody's press.
      const opened = answers && (shut || lined);
      // On its way still, for the window or back as it closed, it is measured where it rests, and so
      // it is as the canvas itself scrolls to the options opened: once the paper is drawn there.
      const way = going.get(sheet);
      if (!drawn && (way !== undefined || opened)) {
        way?.arrive();
        afterDrawn(() => whenFree(sheet, () => measure(true)));
        return;
      }
      // A place chosen over a hidden paper is chosen anew by the card, as it is shown.
      const was = roomOf(sheet);
      if (at === undefined || (card && was?.place === undefined)) {
        at = placeOver(sheet, was?.from.zoom);
      }
      if (at === undefined) return;
      shut = boxOf(sheet, REVEAL) !== undefined;
      laid = card;
      answered = answers;
      tries = last;
      setPlace(at);
      const viewport = viewportOf(sheet);
      if (viewport === undefined) return;
      const back = unders.get(sheet);
      unders.delete(sheet);
      if (back?.under.room.place === at && same(back.over, standOf(sheet, viewport))) {
        stand(sheet, viewport, back.under.stand);
        tellScroll(viewport);
        rooms.set(sheet, back.under.room);
        return;
      }
      const under = was?.place === undefined ? was && standOf(sheet, viewport) : was.under;
      const aside = makeRoom(sheet, at, was, opened);
      if (aside !== undefined) rooms.set(sheet, { ...aside, place: at, under });
    };
    const lay = () => whenFree(sheet, () => measure());
    // Before the canvas hears of the new size and lays its paper by it: by the learner's own zoom.
    const anew = () => {
      if (gone) return;
      closeRoom(sheet, true);
      at = undefined;
      afterDrawn(lay);
    };
    // The keyboard covers a part of the same window: nothing on the sheet goes for it.
    const windowNow = () => {
      const { top, right, foot, left } = insets();
      return [...layoutOf(), top, right, foot, left].join();
    };
    let of = windowNow();
    const resized = () => {
      const now = windowNow();
      if (now === of) return;
      of = now;
      whenFree(sheet, anew);
    };
    const observer = new ResizeObserver(lay);
    observer.observe(paper);
    const choices = sheet.shadowRoot?.querySelector(".tracing-choices");
    if (choices) observer.observe(choices);
    const off = onWindow(resized);
    lay();
    return () => {
      waits?.();
      observer.disconnect();
      off();
      gone = true;
      whenFree(sheet, () => closeRoom(sheet));
    };
  }, [element, taskId, open]);
  // A sheet that leaves on its way back is there at once: the zoom is the page's, and the sheet of
  // the next task lays its paper by it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each task has a sheet of its own.
  useLayoutEffect(() => {
    const sheet: Sheet | null = element.current;
    if (sheet === null) return;
    const end = watchHands(sheet);
    return () => {
      going.get(sheet)?.arrive();
      end();
    };
  }, [element, taskId]);
  return place;
}
