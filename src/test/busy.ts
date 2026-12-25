// A page with no idle time, as a slow tablet's is while a screen opens: a chain of tasks, each
// holding the main thread and asking for the next, till the test ends. Chromium then puts the
// pictures of `toBlob` and `convertToBlob` off for a second at least.
import { onTestFinished } from "vitest";

/** How long each task of the busy page holds the main thread, ms. */
const HELD = 8;

/** Keeps the page busy till the test ends, and counts the tasks it has run since. */
export function busyPage(): { readonly tasks: () => number } {
  const { port1, port2 } = new MessageChannel();
  let tasks = 0;
  port1.onmessage = () => {
    tasks += 1;
    const from = performance.now();
    while (performance.now() - from < HELD);
    port2.postMessage(undefined);
  };
  port2.postMessage(undefined);
  onTestFinished(() => port1.close());
  return { tasks: () => tasks };
}
