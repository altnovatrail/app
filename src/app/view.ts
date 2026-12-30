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

/** The room of the window that is app's own now. */
export function viewNow(): Required<View> {
  const { clientWidth, clientHeight } = document.documentElement;
  const { top, right, foot, left, keys } = insets();
  return { left, top, width: clientWidth - right, height: clientHeight - Math.max(foot, keys) };
}
