// Where the tutor's plaque of a lesson's step stands: in the middle of the window's foot while it
// clears the tracing paper and the widget's panel under it, else beside their column, in the room
// the sheet leaves at its start — the element lays the paper at the top right of the sheet in sight
// —, as wide as that room within its bounds. Where that room is too narrow, it stays in the middle.
// The element is told the plaque in the middle is its consumer's bar over its foot, so that it lays
// a new task's paper above it, as much smaller as it must, and the sheet scrolls past it.

import { isNarrow } from "../../app/narrow.ts";
import { viewNow } from "../../app/view.ts";
import {
  type Aside,
  barOf,
  type Drawing,
  hasWork,
  leastHeight,
  type Sheet,
  shareOf,
  shrinkPaper,
  standWhole,
  standWidget,
} from "../../paper/aside.ts";

/** Between the plaque and what it must clear, and between it and the bar of tools, CSS px. */
const GAP = 12;
/**
 * The least and the most a plaque beside the column is wide, in rem: at the least, its padding, the
 * sign and lines some 200 wide, the switch and the buttons going under them, as an iPad of 1180 has
 * beside a paper of its own width.
 */
const LEAST = 17;
const MOST = 44;
/** How far under the rail's top the element lays a new paper, for the room of its grip and its sign, CSS px. */
const LAID = 34;
/** How far under the consumer's bar at the top the rail of tools begins, CSS px. */
const RAIL = 6;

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
  if (room < LEAST * rem - 0.5) return;
  plaque.dataset.at = "side";
  plaque.style.setProperty("--nt-plaque-start", `${start}px`);
  plaque.style.setProperty("--nt-plaque-size", `${Math.min(room, MOST * rem)}px`);
}

/**
 * The least a phone's plaque shows, where there is more, CSS px: of what stands over its row, a title
 * with four lines or two options under theirs, a line less where the card's first lines are hidden
 * else; and of the lines in it, four.
 */
const LEAST_OVER = 148;
const LOWEST_OVER = 120;
const LEAST_LINES = 84;

/** The parts of the plaque that scroll: what stands over its row, and the lines in it. */
const scrolled = (plaque: HTMLElement) => ({
  over: plaque.querySelector<HTMLElement>(".nt-plaque-over"),
  lines: plaque.querySelector<HTMLElement>(".nt-plaque-lines"),
});

/** How much of a part its box does not show, px. */
const foldOf = (part: HTMLElement | null) =>
  part === null ? 0 : part.scrollHeight - part.clientHeight;

/** How much of a part's edge fades where more is past it, CSS px, as the style draws it. */
const FADE = 16;

/**
 * Whether more of either part is below its fold, told by `data-more`, and above it, by `data-gone`: there
 * the edge fades no further than to where a line begins, so that the first words of it are read.
 */
export function tellMore(plaque: HTMLElement): void {
  for (const part of Object.values(scrolled(plaque))) {
    if (part === null) continue;
    const begins = [...part.querySelectorAll(":scope > .nt-bubble")]
      .map((line) => within(part, line)[0] - part.scrollTop)
      .find((top) => top > -1);
    if (begins === undefined || begins >= FADE) part.style.removeProperty("--nt-fold-above");
    else part.style.setProperty("--nt-fold-above", `${Math.max(0, begins)}px`);
    const fold = foldOf(part);
    part.toggleAttribute("data-more", fold - part.scrollTop > 1);
    part.toggleAttribute("data-gone", fold > 1 && part.scrollTop > 1);
    // Words alone, with nothing in them to take the focus, are scrolled by the keys all the same.
    if (fold > 1 && part.querySelector("button") === null) part.tabIndex = 0;
    else part.removeAttribute("tabindex");
  }
}

/** The least of a choice under the fold where the fold cuts it, CSS px. */
const CUT = 10;

/** The line of each plaque said last, which it shows where its lines are held. */
const saidLast = new WeakMap<HTMLElement, Element>();

/** Where a part's child begins and ends in all the part scrolls, CSS px: the plaque comes in scaled. */
function within(part: HTMLElement, child: Element): readonly [number, number] {
  const [box, room] = [child.getBoundingClientRect(), part.getBoundingClientRect()];
  const by = room.height === 0 ? 1 : part.offsetHeight / room.height;
  const top = (box.top - room.top) * by + part.scrollTop;
  return [top, top + box.height * by];
}

/**
 * How tall choices held to `height` stand, so that the fold cuts one of them: at a gap between two, a
 * child would take those in sight for all there are.
 */
function cutting(over: HTMLElement, height: number): number {
  let cut = height;
  let end = 0;
  for (const choice of over.querySelectorAll("button")) {
    const [top, bottom] = within(over, choice);
    if (top + FADE > height) return cut;
    end = bottom;
    cut = Math.min(height, Math.floor(bottom - CUT));
  }
  // With all of them in sight, the margin under them alone is past the fold.
  return end > height ? cut : height;
}

/**
 * Brings a line of the plaque's row into what is in sight of them: whole where it fits, to the last word,
 * else its beginning, the edge under it fading over what follows.
 */
function toLine(lines: HTMLElement, line: Element): void {
  const [top, bottom] = within(lines, line);
  lines.scrollTop = Math.max(0, Math.min(Math.floor(top), Math.ceil(bottom - lines.clientHeight)));
}

/**
 * The plaque says something new: what stands over its row, `over`, is read from its beginning, and its
 * lines from the last, or the `first` of them, as a hint's question.
 */
export function readNew(
  plaque: HTMLElement | null,
  { over: anew = false, first = false }: { readonly over?: boolean; readonly first?: boolean },
): void {
  if (plaque === null) return;
  const { over, lines } = scrolled(plaque);
  if (anew && over !== null) over.scrollTop = 0;
  const all = lines?.querySelectorAll(".nt-bubble");
  const line = all?.[first ? 0 : all.length - 1];
  if (lines === null || line === undefined) saidLast.delete(plaque);
  else {
    saidLast.set(plaque, line);
    toLine(lines, line);
  }
  tellMore(plaque);
}

/**
 * Holds a phone's plaque as low as leaves the step's card whole over it where the card is drawn back no
 * further than its letters are read: what stands over the plaque's row, a verdict or the options of a
 * fork, scrolls within it then, and once little of that is in sight, the lines in the row. Says
 * whether the plaque has another height now.
 */
export function holdPlaque(
  plaque: HTMLElement,
  sheet: Sheet | null,
  was: Aside | undefined,
  step: Drawing,
): boolean {
  const before = plaque.offsetHeight;
  const { over, lines } = scrolled(plaque);
  const card = sheet === null || !isNarrow() ? undefined : leastHeight(sheet, was, step);
  if (sheet === null || card === undefined || over === null || lines === null) {
    // A sheet the learner has zoomed since is theirs, and the plaque stays as it was.
    const theirs = was !== undefined && sheet?.zoom !== was.to.zoom;
    if (theirs && isNarrow()) return false;
    plaque.style.removeProperty("--nt-plaque-over");
    plaque.style.removeProperty("--nt-plaque-lines");
  } else {
    const [overAll, linesAll] = [over.scrollHeight, lines.scrollHeight];
    const all = before + foldOf(over) + foldOf(lines);
    const free = plaque.offsetTop + before - 2 * GAP - barOf(sheet);
    const room = Math.floor(free - card);
    const low = all - Math.max(0, overAll - LEAST_OVER) - Math.max(0, linesAll - LEAST_LINES);
    const far = leastHeight(sheet, was, { ...step, far: true }) ?? card;
    const least = Math.min(overAll, low > free - far ? LOWEST_OVER : LEAST_OVER);
    const tall = Math.max(least, overAll - Math.max(0, all - room));
    const held = tall < overAll ? cutting(over, tall) : tall;
    const left = Math.max(0, all - room - (overAll - held));
    const kept = Math.max(Math.min(linesAll, LEAST_LINES), linesAll - left);
    plaque.style.setProperty("--nt-plaque-over", held < overAll ? `${held}px` : "none");
    const height = lines.clientHeight;
    plaque.style.setProperty("--nt-plaque-lines", kept < linesAll ? `${kept}px` : "none");
    const line = saidLast.get(plaque);
    if (line?.isConnected && lines.clientHeight !== height) toLine(lines, line);
  }
  tellMore(plaque);
  return plaque.offsetHeight !== before;
}

/** Where a plaque in the middle would begin, client px, as the round that placed it told the element. */
function middleOf(sheet: HTMLElement): number {
  const pad = Number.parseFloat(sheet.style.getPropertyValue("--novatrail-canvas-pad-bottom")) || 0;
  return document.documentElement.clientHeight - pad + GAP;
}

/** Where the sheet in sight ends with no plaque over it, client px. */
function footOf(viewport: Element): number {
  return Math.min(viewport.getBoundingClientRect().bottom, viewNow().height);
}

/** The parts of the sheet its scroll goes by, client px; none without the element's viewport. */
function sightOf(plaque: HTMLElement, sheet: Element | null) {
  const root = sheet?.shadowRoot;
  const viewport = root?.querySelector(".viewport");
  if (sheet === null || !(viewport instanceof HTMLElement)) return undefined;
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
    top: boxOf(".rail")?.top ?? Math.max(port.top, barOf(sheet) + RAIL),
    foot: plaque.dataset.at === "middle" ? plaque.offsetTop : footOf(viewport),
  };
}

/** Where a round left a viewport, and how far down the rounds have brought it there, px. */
const brought = new WeakMap<Element, { readonly at: number; readonly by: number }>();

/** How far down a viewport stands by the rounds alone: nothing once the learner scrolled it. */
function heldBy(viewport: Element): number {
  const last = brought.get(viewport);
  return last?.at === viewport.scrollTop ? last.by : 0;
}

/** Scrolls a viewport, up where `by` is negative; whether it moved. A pixel is no reason to. */
function scrollBy(viewport: Element, by: number): boolean {
  if (Math.abs(by) < 1) return false;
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
 * a panel that shrinks as it settles gives back what it no longer needs, up to where the element lays
 * a new paper. Says whether it scrolled: the element lays its parts anew only in the frame after the
 * scroll's event, and till then their boxes are the old ones, by which a second scroll would go twice
 * as far.
 */
export function showStatement(plaque: HTMLElement, sheet: Element | null): boolean {
  const sight = sightOf(plaque, sheet);
  if (sight?.paper === undefined) return false;
  const room = sight.paper.top - sight.top;
  // A step whose widget has not come has its paper alone to show.
  const over = (sight.panel ?? sight.paper).bottom + GAP - sight.foot;
  if (room < 0) return scrollBy(sight.viewport, room);
  const by =
    over > 0
      ? Math.min(over, room)
      : Math.min(0, Math.max(over, room - LAID, -heldBy(sight.viewport)));
  return scrollBy(sight.viewport, by);
}

/** How much of the step's card is in sight between the rail's top and the plaque or the foot, of the whole. */
export function cardSeen(plaque: HTMLElement, sheet: Element | null): number {
  const sight = sightOf(plaque, sheet);
  const card = columnOf(sheet);
  if (sight === undefined || card === undefined) return 0;
  const { left, right } = sight.viewport.getBoundingClientRect();
  return shareOf(card, { left, top: sight.top, right, bottom: sight.foot });
}

/**
 * Whether the step's card, its paper and the widget's panel, fits whole between the top of the rail of
 * tools and the plaque in the middle or the viewport's foot, wherever the sheet is scrolled.
 */
export function fitsWhole(plaque: HTMLElement, sheet: Element | null): boolean {
  const sight = sightOf(plaque, sheet);
  if (sight?.paper === undefined || sight.panel === undefined) return false;
  return sight.panel.bottom - sight.paper.top + GAP <= sight.foot - sight.top;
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
 * left there: that is the child's own scroll; but an act `answered` brings it back, as a tall verdict's
 * plaque may cover it whole. While the step's panel is `settling`, laid and not yet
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
  answered = false,
): boolean {
  const middle = plaque.dataset.at === "middle";
  if (!middle && !panelChanged) return false;
  const sight = sightOf(plaque, sheet);
  if (sight?.panel === undefined) return false;
  const { viewport, panel, top, foot } = sight;
  const over = panel.bottom + GAP - foot;
  if (panel.top >= foot && !answered) return false;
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

/** How a step's card was drawn back before a round, and what the round answers. */
export interface CardRound extends Pick<Drawing, "tapped" | "letters" | "wordless"> {
  /** The step opens: the learner has not touched it yet. */
  readonly opening?: boolean;
  /** The room made for it already. */
  readonly was?: Aside | undefined;
  /** An act of the learner's is answered. */
  readonly answered?: boolean;
  /** The step's statement is new, and not read yet. */
  readonly unread?: boolean;
}

/**
 * Stands the step's card whole — its paper and the widget's panel — between the bar at the top and a
 * plaque in the middle that would cover its foot, or as the step opens the foot of the window, drawn
 * back from the learner's zoom as little as fits it, and past what its instruction is read at only where
 * it fits no other way, so that neither the panel nor the statement is
 * hidden: as the step opens and as an act is `answered`, by the learner's zoom whatever a round before
 * left, and as the plaque grows with no act; one drawn back already, `was`, stays so as the plaque
 * shrinks. A plaque that has its room beside the card as the step opens keeps it: over it in the
 * middle the card would have less to stand in than it gained, so it is drawn back past that room only
 * where it stands whole then, and beside it the paper itself is made smaller. An act `answered` brings
 * back a statement an answer too long before it pushed under the bar, and a panel the plaque covers
 * whole. A card too tall for it is drawn back as far as it may be, and shows its panel, or as it opens
 * a statement `unread` from the top. None where nothing asks for it: the plaque covers nothing, or the child has scrolled the panel away.
 */
export function clearCard(
  plaque: HTMLElement,
  sheet: HTMLElement | null,
  { was, answered = false, unread = false, opening = false, ...words }: CardRound,
): Aside | undefined {
  if (sheet === null) return undefined;
  if (!opening && plaque.dataset.at !== "middle") return undefined;
  const sight = sightOf(plaque, sheet);
  if (sight?.panel === undefined) return undefined;
  if (sight.panel.top >= sight.foot && !answered && !opening) return undefined;
  const pushed =
    answered &&
    sight.paper !== undefined &&
    sight.paper.top < sight.top &&
    heldBy(sight.viewport) > 0;
  const anew = opening || answered;
  const covered = anew
    ? was !== undefined || !fitsWhole(plaque, sheet)
    : sight.panel.bottom + GAP > sight.foot;
  if (!covered && !pushed) return undefined;
  let { foot } = sight;
  const least = opening && !isNarrow() ? leastBeside(sheet, was) : undefined;
  if (least !== undefined) foot = footOf(sight.viewport);
  const step = { ...words, instructed: true, anew };
  const whole = (how: Drawing) =>
    standWhole(sheet, foot, was, least === undefined ? how : { ...how, least }) ??
    (least === undefined ? undefined : standWhole(sheet, middleOf(sheet), was, how));
  const far = { ...step, far: true };
  // Beside the plaque a paper left large by the step before is made smaller where it lies, but with
  // work beside it, which would not go with it.
  const alone = !hasWork(sheet);
  const card =
    whole(step) ??
    whole(far) ??
    (least === undefined || !covered || !alone ? undefined : shrinkPaper(sheet, foot, was, step));
  if (card !== undefined || !covered) return card;
  const beside = least === undefined ? far : { ...far, least };
  const part = standWidget(sheet, foot, was, beside, opening && unread);
  // The statement gave way: the next answer brings it back if it has the room.
  if (part !== undefined) brought.set(sight.viewport, { at: part.to.top, by: part.to.top });
  return part;
}

/**
 * How far back the card may be drawn, of the learner's zoom, for a plaque beside it to have its room
 * still: drawn back, the card comes nearer the sheet's start. None where the plaque has no such room
 * at the learner's zoom either.
 */
function leastBeside(sheet: Sheet, was: Aside | undefined): number | undefined {
  const viewport = sheet.shadowRoot?.querySelector(".viewport");
  const column = columnOf(sheet);
  const own = sheet.zoom;
  if (!viewport || column === undefined || own === undefined) return undefined;
  const learner = was?.from.zoom ?? own;
  const from = viewport.getBoundingClientRect().left;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const need = startOf(sheet) + LEAST * rem + GAP - from;
  const left = ((column.left - from + viewport.scrollLeft) * learner) / own;
  if (left - (was?.from.left ?? viewport.scrollLeft) < need - 0.5) return undefined;
  // The zoom is kept to the thousandth: a hair more, so that it is not cut under what the plaque needs.
  return Math.min(1, need / left + 0.002);
}

/** Where each sheet's tools ended across, client px, while they were in sight. */
const toolsEnd = new WeakMap<Element, number>();

/**
 * Hides the sheet's tools while a phone's card `drawn` back runs under them, as under the tutor's
 * panel: the sheet has nothing to scroll that way, and they would cover the picture's edge.
 */
export function clearTools(sheet: HTMLElement, drawn: boolean): void {
  const tools = sheet.shadowRoot?.querySelector(".tools")?.getBoundingClientRect();
  if (tools !== undefined && tools.width > 0) toolsEnd.set(sheet, tools.right);
  const left = columnOf(sheet)?.left ?? Number.POSITIVE_INFINITY;
  sheet.toggleAttribute("tools-hidden", drawn && isNarrow() && left < (toolsEnd.get(sheet) ?? 0));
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
