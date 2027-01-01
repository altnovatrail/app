// What of the window is app's own: in the native shell the system keeps the clock's strip, the
// cutout's side and the bar of its gesture for itself, and its keyboard covers the foot. The styles
// hold each of them in a property of the page's root, and what a script places reads them here. On
// the site they are nothing, and the room is the whole window.

import type { View } from "./hang.ts";

/** A length of the page's root, as the styles hold it, CSS px. */
function heldBy(style: CSSStyleDeclaration, name: string): number {
  return Number.parseFloat(style.getPropertyValue(name)) || 0;
}

/** What the system keeps at each edge of the window, CSS px, and how much its keyboard covers. */
export function insets() {
  const style = getComputedStyle(document.documentElement);
  return {
    top: heldBy(style, "--nt-in-top"),
    right: heldBy(style, "--nt-in-right"),
    foot: heldBy(style, "--nt-in-foot"),
    left: heldBy(style, "--nt-in-left"),
    keys: heldBy(style, "--nt-in-keys"),
  };
}

/**
 * The window's height as the page is laid out in it. In the shell `innerHeight` is shorter by as much
 * as WebKit has the page slid up for the keyboard; on the site it is the height.
 */
export function windowHeight(): number {
  const root = document.documentElement;
  return root.dataset.shell === undefined ? innerHeight : root.clientHeight;
}

/** The window's width and height as the page is laid out in it, which no keyboard changes. */
export function layoutOf(): readonly [number, number] {
  const { clientWidth, clientHeight } = document.documentElement;
  return [clientWidth, clientHeight];
}

/** What hears of the page laid out anew, in the order it asked. */
const laidOut = new Set<() => void>();

// A browser tells its observers of a size in the order they were made. This one is made as app loads,
// before any canvas: a canvas that heard first would lay its sheet for the new window while the sheet
// still stands aside for what was open in the old one. Node has no page to watch.
if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(() => {
    for (const call of [...laidOut]) call();
  }).observe(document.documentElement);
}

/**
 * Calls `call` as the window changes, before the parts of the page hear of it, and again as the page is
 * laid out in it: a device turned may tell of its new size before the page has it, or give it the page
 * and tell nothing.
 */
export function onWindow(call: () => void): () => void {
  let of = layoutOf().join();
  const told = () => {
    of = layoutOf().join();
    call();
  };
  const laid = () => {
    if (of !== layoutOf().join()) told();
  };
  laidOut.add(laid);
  window.addEventListener("resize", told, true);
  return () => {
    laidOut.delete(laid);
    window.removeEventListener("resize", told, true);
  };
}

/** Whether the system's keyboard stands over the window, or the page has gone up for it. */
export function slidUp(): boolean {
  const { offsetTop = 0, scale = 1 } = visualViewport ?? {};
  // In a page zoomed what is seen is moved by the reader.
  return insets().keys > 0 || scrollY > 0 || (scale <= 1.01 && offsetTop > 0);
}

/** The room of the window that is app's own now. */
export function viewNow(): Required<View> {
  const { clientWidth, clientHeight } = document.documentElement;
  const { top, right, foot, left, keys } = insets();
  return { left, top, width: clientWidth - right, height: clientHeight - Math.max(foot, keys) };
}
