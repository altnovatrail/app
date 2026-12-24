// Where the tutor's plaque of a lesson's step stands: in the middle of the window's foot while it
// clears the tracing paper and the widget's panel under it, else beside their column, in the room
// the sheet leaves at its start — the element lays the paper at the top right of the sheet in sight
// —, as wide as that room within its bounds. Where that room is too narrow, it stays in the middle.
// The element is told the plaque in the middle is its consumer's bar over its foot, so that it lays
// a new task's paper above it, as much smaller as it must, and the sheet scrolls past it.

import { isNarrow } from "../../app/narrow.ts";
import { type Aside, standWhole } from "../../paper/aside.ts";

/** Between the plaque and what it must clear, and between it and the bar of tools, CSS px. */
const GAP = 12;
/**
 * The least and the most a plaque beside the column is wide, in rem: at the least, its padding, the
 * sign and lines 200 wide, the switch and the buttons going under them.
 */
const LEAST = 17.5;
const MOST = 44;

/**
 * The box of the tracing paper and the widget's panel together, client px, read from the canvas
 * element's own parts as the line marker's place is: none while neither is laid.
 */
export function columnOf(sheet: Element | null): DOMRect | undefined {
  const root = sheet?.shadowRoot;
  if (root === undefined || root === null) return undefined;
  const boxes = [root.querySelector(".tracing-frame"), root.querySelector(".widget-panel")]
    .map((part) => part?.getBoundingClientRect())
    .filter((box): box is DOMRect => box !== undefined && box.width > 0 && box.height > 0);
  if (boxes.length === 0) return undefined;
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

/** Where the sheet's room begins at its start: past the element's bar of tools, if it shows one. */
function startOf(sheet: Element): number {
  const bar = sheet.shadowRoot?.querySelector(".tools")?.getBoundingClientRect();
  const from = sheet.getBoundingClientRect().left;
  return (bar === undefined || bar.width === 0 ? from : Math.max(from, bar.right)) + GAP;
}

/**
 * Places the plaque, `data-at` "middle" or "side": it is measured in the middle first, at the
 * height its words take there, and goes beside the column only if it would cover it there and the
 * room beside is wide enough. Read anew whenever what it says, the window or the column changes.
 */
export function placePlaque(plaque: HTMLElement, sheet: Element | null): void {
  plaque.dataset.at = "middle";
  plaque.style.removeProperty("--nt-plaque-start");
  plaque.style.removeProperty("--nt-plaque-size");
  if (!(sheet instanceof HTMLElement)) return;
  // Its box with no transform: it comes in scaled and shifted, and a fixed box's offsets are the
  // window's.
  const foot = `${Math.ceil(document.documentElement.clientHeight - plaque.offsetTop + GAP)}px`;
  if (sheet.style.getPropertyValue("--novatrail-canvas-pad-bottom") !== foot) {
    sheet.style.setProperty("--novatrail-canvas-pad-bottom", foot);
  }
  const column = columnOf(sheet);
  if (column === undefined) return;
  const left = plaque.offsetLeft;
  const clear =
    plaque.offsetTop >= column.bottom + GAP ||
    left + plaque.offsetWidth + GAP <= column.left ||
    left >= column.right + GAP;
  if (clear) return;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const start = startOf(sheet);
  const room = column.left - GAP - start;
  if (room < LEAST * rem) return;
  plaque.dataset.at = "side";
  plaque.style.setProperty("--nt-plaque-start", `${start}px`);
  plaque.style.setProperty("--nt-plaque-size", `${Math.min(room, MOST * rem)}px`);
}

/** The parts of the sheet its scroll goes by, client px; none without the element's viewport. */
function sightOf(plaque: HTMLElement, sheet: Element | null) {
  const root = sheet?.shadowRoot;
  const viewport = root?.querySelector(".viewport");
  if (!(viewport instanceof HTMLElement)) return undefined;
  const boxOf = (part: string) => {
    const box = root?.querySelector(part)?.getBoundingClientRect();
    return box === undefined || box.height === 0 ? undefined : box;
  };
  const port = viewport.getBoundingClientRect();
  return {
    viewport,
    panel: boxOf(".widget-panel"),
    // The picture's box: the element shows its frame, round the widget too, only on a paper chosen.
    paper: boxOf(".tracing-cover"),
    // The rail sticks under the consumer's bar; the bar of buttons in it stands in its middle.
    top: boxOf(".rail")?.top ?? port.top,
    foot:
      plaque.dataset.at === "middle"
        ? plaque.offsetTop
        : Math.min(port.bottom, document.documentElement.clientHeight),
  };
}

/** Where a round left a viewport, and how far down the rounds have brought it there, px. */
const brought = new WeakMap<Element, { readonly at: number; readonly by: number }>();

/** How far down a viewport stands by the rounds alone: nothing once the learner scrolled it. */
function heldBy(viewport: Element): number {
  const last = brought.get(viewport);
  return last?.at === viewport.scrollTop ? last.by : 0;
}

/** Scrolls a viewport, up where `by` is negative; whether it moved. */
function scrollBy(viewport: Element, by: number): boolean {
  if (by === 0) return false;
  const held = heldBy(viewport);
  const from = viewport.scrollTop;
  viewport.scrollTop += by;
  const moved = viewport.scrollTop - from;
  brought.set(viewport, { at: viewport.scrollTop, by: Math.max(0, held + moved) });
  return moved !== 0;
}

/**
 * Keeps in sight the statement of a step that brings a new one, which the learner has not read yet:
 * the top of its paper stays at or below the top of the rail of tools, clear of the consumer's bar
 * and of the learner's chip, and only as far as that allows is the widget's panel brought above the
 * plaque in the middle or the viewport's foot. A sheet the step before left scrolled comes back, and
 * a panel that shrinks as it settles gives back what it no longer needs. Says whether it scrolled: the
 * element lays its parts anew only in the frame after the scroll's event, and till then their boxes
 * are the old ones, by which a second scroll would go twice as far.
 */
export function showStatement(plaque: HTMLElement, sheet: Element | null): boolean {
  const sight = sightOf(plaque, sheet);
  if (sight?.paper === undefined) return false;
  const room = sight.paper.top - sight.top;
  const over = sight.panel === undefined ? 0 : sight.panel.bottom + GAP - sight.foot;
  if (room < 0) return scrollBy(sight.viewport, room);
  const by = over > 0 ? Math.min(over, room) : Math.max(over, -heldBy(sight.viewport));
  return scrollBy(sight.viewport, by);
}

/**
 * Scrolls the sheet so that the widget's panel, where its taps and the row of options are, ends a gap above
 * a plaque in the middle that covers its foot — as on a phone, where a verdict grows the plaque over
 * a line of copies —, or, with the plaque beside the column, above the foot of the sheet's viewport
 * — as on an iPad, where a step's panel taller than the room under the paper would keep the line
 * under it, where the widget says a refusal, out of sight —, as far as the panel's top stays at or
 * below the top of the element's rail of tools, under the consumer's bar. A step whose taps are the
 * panel's own, `tapped`, gives way at the top instead, over a plaque in the middle: on a phone a
 * verdict leaves less room than the panel is tall, and what is tapped next, the row of options, is at
 * its foot; a fork's options are the plaque's. Beside the column it
 * answers only `panelChanged`, the panel laid or changed in height, never the plaque's words: a
 * plaque there covers nothing, and a verdict must not scroll away the statement the child scrolled
 * up to read. A panel the sheet has scrolled wholly under the plaque or past the viewport's foot is
 * left there: that is the child's own scroll. While the step's panel is `settling`, laid and not yet
 * touched, a panel beside the column that shrinks gives back what of this scroll it no longer needs,
 * so that the statement is cut no more than the panel asks; not after a scroll of the child's. Says
 * whether it scrolled, as `showStatement` does.
 */
export function clearPanel(
  plaque: HTMLElement,
  sheet: Element | null,
  panelChanged: boolean,
  settling = false,
  tapped = false,
): boolean {
  const middle = plaque.dataset.at === "middle";
  if (!middle && !panelChanged) return false;
  const sight = sightOf(plaque, sheet);
  if (sight?.panel === undefined) return false;
  const { viewport, panel, top, foot } = sight;
  const over = panel.bottom + GAP - foot;
  if (panel.top >= foot) return false;
  const by =
    over > 0
      ? tapped && middle
        ? over
        : Math.max(0, Math.min(over, panel.top - top))
      : settling && !middle
        ? Math.max(over, -heldBy(viewport))
        : 0;
  return scrollBy(viewport, by);
}

/**
 * On a phone, stands the step's card whole — its paper and the widget's panel — between the bar at
 * the top and a plaque in the middle that would cover its foot, drawn back from the learner's zoom as
 * little as fits it, so that a verdict hides neither the panel nor the statement; one drawn back
 * already, `was`, stays so as the plaque shrinks. An act `answered` brings back a statement an
 * answer too long before it pushed under the bar. None where nothing asks for it — the plaque covers
 * nothing, or the child has scrolled the panel away — or the card is too tall for it: `clearPanel`
 * says what gives way then.
 */
export function clearCard(
  plaque: HTMLElement,
  sheet: HTMLElement | null,
  was?: Aside,
  answered = false,
): Aside | undefined {
  if (sheet === null || !isNarrow() || plaque.dataset.at !== "middle") return undefined;
  const sight = sightOf(plaque, sheet);
  if (sight?.panel === undefined || sight.panel.top >= sight.foot) return undefined;
  const pushed =
    answered &&
    sight.paper !== undefined &&
    sight.paper.top < sight.top &&
    heldBy(sight.viewport) > 0;
  if (sight.panel.bottom + GAP <= sight.foot && !pushed) return undefined;
  return standWhole(sheet, sight.foot, was);
}

/** A part's size as a round of a ResizeObserver tells it. */
export interface Resized {
  readonly target: Element;
  readonly contentRect: { readonly width: number; readonly height: number };
}

/**
 * Whether a round of the observer is one `clearPanel` answers: one of `parts` — the plaque and the
 * widget's panel — laid, or grown or shrunk in height at the width it had: a verdict, a hint, a
 * step's words, a new line of copies. A change of width — the window, the plaque going beside the
 * column — is none, so that what the child looks at stays where it is. `seen` keeps each target's
 * last size.
 */
export function heightChanged(
  entries: readonly Resized[],
  parts: readonly Element[],
  seen: WeakMap<Element, Resized["contentRect"]>,
): boolean {
  let changed = false;
  for (const { target, contentRect } of entries) {
    const { width, height } = contentRect;
    const was = seen.get(target);
    seen.set(target, { width, height });
    if (!parts.includes(target) || width === 0) continue;
    if (was === undefined || was.width === 0 || (was.width === width && was.height !== height)) {
      changed = true;
    }
  }
  return changed;
}
