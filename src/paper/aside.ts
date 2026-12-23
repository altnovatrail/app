// The sheet of a task beside the tutor's open panel, from 600 CSS px: the panel lies over the
// canvas's right part, which is where the canvas lays the task's paper, its picture and its options.
// So the sheet is scrolled sideways under the panel, as a finger would: the canvas keeps its width
// and lays nothing anew, and the paper stands clear of the panel, as far as its left stays clear of
// the bar of tools. A window held upright has no room for both, and the paper stays where it is.

/** Between the paper and what it must clear, CSS px. */
const GAP = 12;

/** How far sideways the sheet was moved for the panel: from where, and to where. */
export interface Aside {
  readonly viewport: HTMLElement;
  readonly from: number;
  readonly to: number;
}

/** Where a sheet on its way back stops, for as long as it may still move. */
const returning = new WeakMap<Element, number>();
/** Longer than any browser's smooth scroll, ms. */
const RETURN = 1000;

const behavior = (): ScrollBehavior =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";

/** The task's paper with its widget's panel: their left and right, client px; none while not laid. */
function paperOf(root: ShadowRoot): { left: number; right: number } | undefined {
  const boxes = [".tracing-cover", ".widget-panel"]
    .map((part) => root.querySelector(part)?.getBoundingClientRect())
    .filter((box) => box !== undefined && box.width > 0 && box.height > 0) as DOMRect[];
  if (boxes.length === 0) return undefined;
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    right: Math.max(...boxes.map((box) => box.right)),
  };
}

/**
 * Moves the sheet so that the task's paper clears the tutor's panel; none where it clears it
 * already, or has no room worth a move to give.
 */
export function moveAside(sheet: Element, panel: HTMLElement): Aside | undefined {
  const root = sheet.shadowRoot;
  const viewport = root?.querySelector(".viewport");
  if (root === null || !(viewport instanceof HTMLElement)) return undefined;
  // Opened again as the sheet still goes back: it is measured where it stands when it rests.
  const rest = returning.get(viewport);
  if (rest !== undefined) viewport.scrollTo({ left: rest, behavior: "instant" });
  returning.delete(viewport);
  const paper = paperOf(root);
  if (paper === undefined) return undefined;
  const tools = root.querySelector(".tools")?.getBoundingClientRect();
  const start = Math.max(viewport.getBoundingClientRect().left, tools?.right ?? 0) + GAP;
  // The panel's place with no transform: it slides in.
  const over = paper.right + GAP - panel.offsetLeft;
  const by = Math.floor(Math.min(over, paper.left - start));
  if (over <= 0 || by < GAP) return undefined;
  const from = viewport.scrollLeft;
  viewport.scrollTo({ left: from + by, behavior: behavior() });
  return { viewport, from, to: from + by };
}

/** Moves the sheet back as the panel closes, unless the learner has scrolled it elsewhere since. */
export function moveBack({ viewport, from, to }: Aside): void {
  const at = viewport.scrollLeft;
  if (at < from - 1 || at > to + 1) return;
  returning.set(viewport, from);
  setTimeout(() => returning.delete(viewport), RETURN);
  viewport.scrollTo({ left: from, behavior: behavior() });
}
