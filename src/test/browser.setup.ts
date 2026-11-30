// What every test in the browser needs: React told that it runs outside act() but for Testing
// Library's render and act, and every rendered tree unmounted after its test, the pens a test chose
// forgotten with it. The tests click and type through Vitest's userEvent, real events of the
// browser that no act() wraps: with the flag on, React warned of every update they caused, 10 958
// times in one run of CI. Testing Library's render and act turn the flag on for their own time, so
// React still flushes inside them. Testing Library registers its cleanup itself only with Vitest's
// globals, which this repository does not turn on. Every wait for a condition gets the limit of
// ./wait.ts: Testing Library's here, vi.waitFor's here as its default, since Vitest has no setting
// for it, and expect.poll's in vitest.config.ts. Each file starts with the pointer at the top left
// corner, over nothing: the browser keeps it where the file before left it, and a part that opens on
// hover — the legend of a card's squares in Firefox — would open under it.
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeAll, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { forgetPens } from "../canvas/pens.ts";
import { WAIT_LIMIT_MS } from "./wait.ts";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = false;

configure({ asyncUtilTimeout: WAIT_LIMIT_MS });

const waitFor = vi.waitFor;
vi.waitFor = ((callback, options) =>
  waitFor(
    callback,
    typeof options === "number" ? options : { timeout: WAIT_LIMIT_MS, ...options },
  )) as typeof vi.waitFor;

beforeAll(async () => {
  const corner = document.createElement("div");
  corner.style.cssText =
    "position: fixed; inset: 0 auto auto 0; inline-size: 2px; block-size: 2px; z-index: 2147483647";
  document.body.append(corner);
  try {
    await userEvent.hover(corner);
  } finally {
    corner.remove();
  }
});

afterEach(() => {
  cleanup();
  forgetPens();
});
