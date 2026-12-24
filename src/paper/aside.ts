// Where the tutor's open window stands over the sheet of a task, and how the sheet makes room for
// it. One rule, by the room and not by a width: beside the task's card — its paper, with the picture,
// the widget and the options — wherever both fit side by side, and from below wherever they do not.
// The canvas keeps its size and lays nothing anew: beside the window the sheet is scrolled sideways,
// as a finger would, and drawn back in scale where the card is wider than the room, as little as fits
// it; above the window from below the card lies whole, drawn back as little as fits it, and one too
// tall for that has its beginning in sight. As the window closes the sheet goes back, but for what
// the learner has changed of it since.
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { type RefObject, useLayoutEffect, useState } from "react";
import { HALF } from "../app/grabber.ts";
import { isNarrow } from "../app/narrow.ts";
import { PAPER_LETTERS } from "./statement.ts";

/** Where the tutor's window stands: at the right of the card, or from below under it. */
export type Place = "beside" | "below";

/** Between the card and what it must clear, CSS px. */
const GAP = 12;
/** The canvas's bar of tools with its gap at the left, CSS px: it is hidden over a window from below. */
const TOOLS = 68;
/** The window beside the card: its width, and with it its gap at the right, rem, as the style's. */
const WIDE = 25;
const TAKEN = WIDE + 1;
/** The least height a window from below is of use at, its head, field and a few lines, rem. */
const LOW = 20;
/** How far the sheet is drawn back at most, of the learner's own scale. */
const LEAST = 0.85;
/** The least size of the statement's letters on the screen, CSS px, as the canvas's own. */
const LEAST_LETTERS = 12;
/**
 * The letters a card over a window from below may be drawn back to further, CSS px, as a phone's
 * paper has them: smaller than the learner had them, but with no part of the card hidden.
 */
const READ_LETTERS = 16;
/** The least an option of the answer is drawn back to so, CSS px: a tap on it answers at once. */
const TARGET = 44;
/** The least zoom the canvas takes: it draws a sheet asked for less at this one. */
const LEAST_ZOOM = 0.5;
/** How long the sheet goes, ms. */
const GOING = 260;

/** The sheet, with the page's zoom where its canvas has it. */
type Sheet = HTMLElement & Partial<Pick<CanvasElement, "tracing">> & { zoom?: number };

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
const going = new WeakMap<Sheet, { readonly stop: () => void; readonly arrive: () => void }>();

/** Takes the sheet to `to`: smoothly, and at once with reduced motion or as the learner touches it. */
function go(sheet: Sheet, viewport: HTMLElement, to: Stand): void {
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
  going.set(sheet, { stop, arrive });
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
/** The task as it lies on the sheet: its paper, a widget on it and the band of options. */
export const cardOf = (sheet: Sheet) => boxOf(sheet, PAPER, ".widget-panel", ".tracing-choices");
const OPTION = ".tracing-choices .options button";
const optionsOf = (sheet: Sheet) => boxOf(sheet, ".tracing-choices .options");

const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize);

/** The room beside the window: from the bar of tools to the window's left, less a gap at each. */
function roomBeside(viewport: HTMLElement): { start: number; end: number } {
  return {
    start: viewport.getBoundingClientRect().left + TOOLS + GAP,
    end: document.documentElement.clientWidth - TAKEN * rem() - GAP,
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
 * narrow too: from below, neither the words nor the task would have a line to themselves.
 */
export function placeOver(sheet: Sheet): Place | undefined {
  const viewport = viewportOf(sheet);
  if (viewport === undefined) return undefined;
  const card = cardOf(sheet);
  if (card === undefined && sheet.tracing?.hidden !== true) return undefined;
  if (!isNarrow() && innerWidth > innerHeight && innerHeight * HALF < LOW * rem()) return "beside";
  const { start, end } = roomBeside(viewport);
  const least =
    card === undefined ? WIDE * rem() : Math.floor((card.right - card.left) * leastOf(sheet));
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
const barOf = (sheet: Sheet) =>
  sheet.closest("main")?.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;

/**
 * Stands the card whole between the bar at the top and the `floor`, client px, a gap from either,
 * drawn back from the `learner`'s zoom if it must be. One too tall for that keeps their scale and
 * has its beginning in sight, or its `options` where they are given; `orNone`, it leaves the sheet
 * as it stood. Says whether the card is whole.
 */
function standOver(
  sheet: Sheet,
  viewport: HTMLElement,
  card: Box,
  learner: number | undefined,
  {
    floor,
    options,
    orNone = false,
  }: {
    readonly floor: number;
    readonly options?: Box | undefined;
    readonly orNone?: boolean;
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
      : Math.max(LEAST_ZOOM, (learner ?? own) * leastOf(sheet, learner, "below")) / own;
  let by = 1;
  let whole = false;
  for (let next = Math.min(1, (floor - ceiling) / (card.bottom - card.top)); next >= least; ) {
    by = next < 1 ? Math.floor(next * 1000) / 1000 : 1;
    if (own !== undefined && by < 1) sheet.zoom = own * by;
    // Drawn back the sheet may have less to scroll, and the card ends lower than under the bar.
    const reach = floor - port.top + viewport.scrollHeight - viewport.clientHeight;
    const end = fromTop(card.bottom) * by;
    whole = end <= reach;
    if (whole) break;
    next = Math.min((by * reach) / end, by - 0.001);
  }
  if (!whole && orNone) {
    if (own !== undefined && sheet.zoom !== own) sheet.zoom = own;
    viewport.scrollTo({ left: scrollLeft, top: scrollTop, behavior: "instant" });
    return false;
  }
  if (!whole) {
    // Drawn back for the window before its options opened, it has the learner's scale again.
    if (learner !== undefined && sheet.zoom !== learner) sheet.zoom = learner;
    by = learner !== undefined && own !== undefined ? learner / own : 1;
  }
  const shown = (whole ? undefined : options) ?? card;
  const top = scrollTop * by;
  const under = Math.max(0, fromTop(shown.bottom) * by - top - (floor - port.top));
  const over = fromTop(shown.top) * by - top - (ceiling - port.top);
  const middle = (card.left + card.right) / 2 - port.left;
  viewport.scrollTo({
    left: (middle + scrollLeft) * by - middle,
    // Whole: a browser that keeps whole pixels cuts the rest.
    top: Math.ceil(top + Math.min(under, over)),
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
  const floor = innerHeight * (1 - HALF) - GAP;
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
 * Stands the card whole, at once, above what covers the sheet from `foot` down, client px, as a
 * lesson's plaque does, by the rule of the window from below; drawn back for it already, `was`, it
 * goes no larger under the learner's finger, and goes back to where they had it. None where the card
 * is too tall for that, or the learner has zoomed since: the sheet stays as it stood.
 */
export function standWhole(sheet: Sheet, foot: number, was?: Aside): Aside | undefined {
  const viewport = viewportOf(sheet);
  const card = cardOf(sheet);
  if (viewport === undefined || card === undefined) return undefined;
  const now = standOf(sheet, viewport);
  if (was !== undefined && !sameZoom(now, was.to)) return undefined;
  const from = was === undefined ? now : backOf(now, was);
  const room = { floor: foot - GAP, orNone: true };
  if (!standOver(sheet, viewport, card, from.zoom, room)) return undefined;
  return { from, to: standOf(sheet, viewport) };
}

/**
 * Gives the sheet back as the window goes: how it stood, but for what the learner has changed since —
 * its zoom, with which the scroll is theirs too, or a scroll down or across; `atOnce` before the
 * canvas lays its paper anew, by its own zoom.
 */
export function giveBack(sheet: Sheet, aside: Aside, atOnce = false): void {
  const viewport = viewportOf(sheet);
  if (viewport === undefined) return;
  const way = going.get(sheet);
  way?.stop();
  const now = standOf(sheet, viewport);
  // On its way still, it is nobody's but ours.
  if (way === undefined && !sameZoom(now, aside.to)) return;
  const back = backOf(now, aside, way !== undefined);
  // The zoom is the page's: the next task's sheet has it too.
  if (atOnce || !viewport.isConnected) stand(sheet, viewport, back);
  else go(sheet, viewport, back);
  // The canvas lays the sheet of a new size by the scroll it last heard of, and the browser would
  // tell it of this one too late.
  if (atOnce) viewport.dispatchEvent(new Event("scroll"));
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
    let aside: Aside | undefined;
    // Of the card as it was measured last: whether it was laid, and its options stood open.
    let laid = false;
    let answered = false;
    // Its options stood behind their button.
    let shut = false;
    let gone = false;
    // What the sheet waits for after a new size or a scroll: a timer, and then two frames.
    let waits: (() => void) | undefined;
    /** Does `act` once the canvas has drawn its paper where the size and the scroll put it. */
    const onceDrawn = (act: () => void) => {
      waits?.();
      let frame = 0;
      const timer = setTimeout(() => {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            waits = undefined;
            act();
          });
        });
      });
      waits = () => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
      };
    };
    const measure = (drawn = false) => {
      if (gone || waits !== undefined) return;
      const card = cardOf(sheet) !== undefined;
      const answers = optionsOf(sheet) !== undefined;
      if (at !== undefined && card === laid && answers === answered) return;
      // Options that open with the paper had no button: those are opened by nobody's press.
      const opened = answers && shut;
      // On its way still, for the window or back as it closed, it is measured where it rests, and so
      // it is as the canvas itself scrolls to the options opened: once the paper is drawn there.
      const way = going.get(sheet);
      if (!drawn && (way !== undefined || opened)) {
        way?.arrive();
        onceDrawn(() => whenFree(sheet, () => measure(true)));
        return;
      }
      // A place chosen over a hidden paper is chosen anew by the card, as it is shown.
      if (at === undefined || (card && aside === undefined)) at = placeOver(sheet);
      if (at === undefined) return;
      shut = boxOf(sheet, ".tracing-choices .reveal") !== undefined;
      laid = card;
      answered = answers;
      setPlace(at);
      aside = makeRoom(sheet, at, aside, opened);
    };
    const lay = () => whenFree(sheet, () => measure());
    const release = (atOnce: boolean) => {
      if (aside !== undefined) giveBack(sheet, aside, atOnce);
      aside = undefined;
    };
    // Before the canvas hears of the new size and lays its paper by it: by the learner's own zoom.
    const anew = () => {
      if (gone) return;
      release(true);
      at = undefined;
      // The canvas lays its paper by the new size from a timer of its own and in the frame after it.
      onceDrawn(lay);
    };
    const resized = () => whenFree(sheet, anew);
    const observer = new ResizeObserver(lay);
    observer.observe(paper);
    const choices = sheet.shadowRoot?.querySelector(".tracing-choices");
    if (choices) observer.observe(choices);
    window.addEventListener("resize", resized, true);
    lay();
    return () => {
      waits?.();
      observer.disconnect();
      window.removeEventListener("resize", resized, true);
      gone = true;
      whenFree(sheet, () => release(false));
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
