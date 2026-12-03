// The pointer at the top left corner of the page, over nothing. The browser keeps it where the last
// test left it, and a card drawn under it opens the legend of its squares on hover — in Firefox even
// with no move —, a pop-over that stays over the rest of the card while the pointer does not move.
import { userEvent } from "vitest/browser";

/** Moves the pointer to the top left corner of the page, over nothing. */
export async function restPointer(): Promise<void> {
  const corner = document.createElement("div");
  corner.style.cssText =
    "position: fixed; inset: 0 auto auto 0; inline-size: 2px; block-size: 2px; z-index: 2147483647";
  document.body.append(corner);
  try {
    await userEvent.hover(corner);
  } finally {
    corner.remove();
  }
}
