// Who hears first of a page laid out anew: what asked by onWindow, before any observer of a part of the
// page made since app loaded, though it asked later.
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { layoutOf, onWindow } from "./view.ts";

/** Whether the window's own events are kept from all that asked for them, since before any did. */
let muted = false;
let told = () => {};
window.addEventListener(
  "resize",
  (event) => {
    if (!muted) return;
    event.stopImmediatePropagation();
    told();
  },
  true,
);

/** The page in a window of this size, whose event no one hears; over once the window has sent it. */
async function laidOut(width: number, height: number): Promise<void> {
  const sent = new Promise<void>((done) => {
    told = done;
  });
  muted = true;
  await page.viewport(width, height);
  await sent;
  await vi.waitFor(() => expect(layoutOf()[0]).toBe(width));
  await frames();
  muted = false;
}

const frames = async () => {
  for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
};

afterEach(() => laidOut(1194, 834));

it("tells of a new layout before an observer made earlier than the call hears of it", async () => {
  await laidOut(820, 1180);
  const heard: string[] = [];
  const part = new ResizeObserver(() => heard.push("a part"));
  part.observe(document.body);
  await frames();
  heard.length = 0;
  const off = onWindow(() => heard.push("app"));
  await laidOut(1180, 820);
  expect(heard).toEqual(["app", "a part"]);
  off();
  await laidOut(820, 1180);
  expect(heard).toEqual(["app", "a part", "a part"]);
  part.disconnect();
});

it("tells of a change the window tells of, and not again as the page is laid out as it was", async () => {
  await laidOut(820, 1180);
  const call = vi.fn();
  const off = onWindow(call);
  window.dispatchEvent(new Event("resize"));
  expect(call).toHaveBeenCalledTimes(1);
  await frames();
  expect(call).toHaveBeenCalledTimes(1);
  off();
  window.dispatchEvent(new Event("resize"));
  expect(call).toHaveBeenCalledTimes(1);
});
