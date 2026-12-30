// The system's keyboard over the shell's window. The window keeps its size under it, so the page is
// told how much of its foot is covered, in a property of its root the styles read: the tutor's
// window, the pop-overs and the sheets rise above it by themselves. WebKit also slides the whole page
// up to show the field, by where it stood before that: with a field that has risen itself the page
// is put back, else its top would be out of the window. A page whose field would be under the keys
// again, and one the learner scrolls, are left to WebKit. The slide may come first, before a word of
// the keyboard, and past the page's own foot: `innerHeight` and what is seen then end where the page
// does, so the window's height is that of the layout, which no slide changes, and the keyboard is
// reckoned anew at every move.

/** What of the browser this reads and moves. */
export interface KeyboardWindow extends EventTarget {
  readonly document: Document;
  readonly visualViewport: VisualViewport | null;
  readonly scrollX: number;
  readonly scrollY: number;
  scrollTo(x: number, y: number): void;
  requestAnimationFrame(call: () => void): number;
}

/** What rises above the keyboard by itself, with the fields in it. */
const RISES = "dialog, .nt-tutor-panel, .nt-debug-panel, main.nt-welcome";

/** How long after the focus or the keyboard has moved a scroll of the page may be the system's, ms. */
const SLIDES_MS = 1000;

/**
 * How much of the window's foot the keyboard covers, CSS px. The visible part is given in the px of a
 * page zoomed, and a zoom alone covers nothing.
 */
export function coveredBy(
  windowHeight: number,
  { height, scale }: Pick<VisualViewport, "height" | "scale">,
): number {
  const covered = Math.round(windowHeight - height * scale);
  // What is left of rounding is no keyboard.
  return covered > 2 ? covered : 0;
}

/** Follows the keyboard from now on; the call ends it. */
export function followKeyboard(on: KeyboardWindow = window): () => void {
  const seen = on.visualViewport;
  const root = on.document.documentElement;
  if (seen === null) return () => {};
  let keys = 0;
  let stood = on.scrollY;
  let waits = false;
  let movedAt = Number.NEGATIVE_INFINITY;

  const putBack = () => {
    waits = false;
    const field = on.document.activeElement;
    // Once the page is zoomed, where it stands is the reader's.
    if (keys === 0 || seen.scale > 1.01 || field === null) return;
    const still = root.scrollHeight <= root.clientHeight + 1;
    const risen = field.closest(RISES) !== null;
    // A field that has not risen may need the slide: where the page stands at its top, it would be
    // under the keys. What is seen may have gone up alone, and the layout stayed.
    const foot = field.getBoundingClientRect().bottom + on.scrollY - seen.offsetTop;
    if (!risen && !(still && foot <= root.clientHeight - keys)) return;
    if (!still && performance.now() - movedAt > SLIDES_MS) return;
    const top = still ? 0 : stood;
    if (seen.offsetTop > 0 || on.scrollY !== top) on.scrollTo(on.scrollX, top);
  };
  const soon = () => {
    if (waits) return;
    waits = true;
    // After the page is laid out by the new height.
    on.requestAnimationFrame(() => on.requestAnimationFrame(putBack));
  };
  const moved = () => {
    const now = coveredBy(root.clientHeight, seen);
    // Past the page's foot this is the most the keyboard may be: one already counted is no higher.
    const past = on.scrollY + seen.height * seen.scale >= root.scrollHeight - 1;
    if (now !== keys && !(past && keys > 0 && now > keys)) {
      keys = now;
      movedAt = performance.now();
      root.style.setProperty("--nt-in-keys", `${keys}px`);
      // What a script has placed in the window is placed anew.
      on.dispatchEvent(new Event("resize"));
    }
    soon();
  };
  const focused = () => {
    movedAt = performance.now();
    if (keys === 0) stood = on.scrollY;
  };
  const scrolled = () => {
    // WebKit may slide the page before it tells of the keyboard: with a field in the focus the page
    // stood where the focus found it.
    if (keys > 0) soon();
    else if (!on.document.activeElement?.matches("input, textarea, select")) stood = on.scrollY;
  };

  seen.addEventListener("resize", moved);
  seen.addEventListener("scroll", moved);
  on.addEventListener("scroll", scrolled);
  on.document.addEventListener("focusin", focused);
  moved();
  return () => {
    seen.removeEventListener("resize", moved);
    seen.removeEventListener("scroll", moved);
    on.removeEventListener("scroll", scrolled);
    on.document.removeEventListener("focusin", focused);
    root.style.removeProperty("--nt-in-keys");
  };
}
