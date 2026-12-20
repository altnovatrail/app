// Where the tutor's plaque of a lesson's step stands: in the middle of the window's foot while it
// clears the tracing paper and the widget's panel under it, else beside their column, in the room
// the sheet leaves at its start — the element lays the paper at the top right of the sheet in sight
// —, as wide as that room within its bounds. Where that room is too narrow, it stays in the middle.
// The element is told the plaque in the middle is its consumer's bar over its foot, so that it lays
// a new task's paper above it, as much smaller as it must, and the sheet scrolls past it.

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

/**
 * Scrolls the sheet so that the widget's panel, where its taps and the row of options are, ends a gap above
 * a plaque in the middle that covers its foot — as on a phone, where a verdict grows the plaque over
 * a line of copies —, or, with the plaque beside the column, above the foot of the sheet's viewport
 * — as on an iPad, where a step's panel taller than the room under the paper would keep the line
 * under it, where the widget says a refusal, out of sight —, as far as the panel's top stays at or
 * below the top of the element's rail of tools, under the consumer's bar. Beside the column it
 * answers only `panelChanged`, the panel laid or changed in height, never the plaque's words: a
 * plaque there covers nothing, and a verdict must not scroll away the statement the child scrolled
 * up to read. A panel the sheet has scrolled wholly under the plaque or past the viewport's foot is
 * left there: that is the child's own scroll.
 */
export function clearPanel(
  plaque: HTMLElement,
  sheet: Element | null,
  panelChanged: boolean,
): void {
  const middle = plaque.dataset.at === "middle";
  if (!middle && !panelChanged) return;
  const root = sheet?.shadowRoot;
  const panel = root?.querySelector(".widget-panel")?.getBoundingClientRect();
  const viewport = root?.querySelector(".viewport");
  if (panel === undefined || panel.height === 0 || !(viewport instanceof HTMLElement)) return;
  const foot = middle
    ? plaque.offsetTop
    : Math.min(viewport.getBoundingClientRect().bottom, document.documentElement.clientHeight);
  const over = panel.bottom + GAP - foot;
  if (over <= 0 || panel.top >= foot) return;
  // The rail sticks under the consumer's bar; the bar of buttons in it stands in its middle.
  const rail = root?.querySelector(".rail")?.getBoundingClientRect();
  const top =
    rail === undefined || rail.height === 0 ? viewport.getBoundingClientRect().top : rail.top;
  const by = Math.min(over, panel.top - top);
  if (by > 0) viewport.scrollTop += by;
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
