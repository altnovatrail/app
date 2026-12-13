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
