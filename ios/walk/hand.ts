// The hand of the walk on a simulator: each thing it is to do goes to XCTest's test by the door, and
// what it says of it comes back.
import type { Door, Hand } from "./walker.ts";

/** What a launch, a picture or a window of the system may take on a machine loaded many times over. */
const LONG = 6 * 60_000;

/**
 * XCTest waits up to a minute for the screen to go still before a press and after a turn. A simulator
 * whose own screen, SpringBoard's, never does takes that minute each time, and neither a turn, nor
 * the way home and back, nor the app launched anew has mended it: after this many in a row no more
 * presses are made.
 */
const MINUTE = 55_000;
const IN_A_ROW = 4;
/** A press that takes longer, ms, waits for a screen that is not still: what the app does then is looked at. */
const HELD = 20_000;

/** What XCTest says of an app that the system did not open in time: it is asked once more. */
const NOT_OPENED = /Failed to launch|Timed out while launching/;

/** The hand, and why it has given up, once it has. */
export interface MachineHand extends Hand {
  readonly stuck: string | undefined;
}

/** `held` is called while a press is still being waited for, once it has taken long. */
export function machineHand(
  door: Door,
  held: (what: string) => void = () => {},
  now: () => number = Date.now,
): MachineHand {
  let slow = 0;
  let stuck: string | undefined;
  const ask = <T>(what: string, wanted: object = {}, limit = LONG): Promise<T> =>
    stuck === undefined ? door.ask<T>(what, wanted, limit) : Promise.reject(new Error(stuck));
  /** A press or a turn, which is a moment's on a simulator that is well, however loaded. */
  const act = async (what: string, wanted: object) => {
    const began = now();
    const long = setTimeout(() => held(what), HELD);
    await ask(what, wanted).finally(() => clearTimeout(long));
    slow = now() - began < MINUTE ? 0 : slow + 1;
    if (slow < IN_A_ROW) return;
    stuck = `each of the last ${IN_A_ROW} presses took a minute, for a screen that never goes still`;
    throw new Error(stuck);
  };
  return {
    get stuck() {
      return stuck;
    },
    async launch(language) {
      await ask("launch", { language }).catch((reason: unknown) => {
        if (!NOT_OPENED.test(String(reason))) throw reason;
        console.log("  the app was not opened in time, once more");
        return ask("launch", { language });
      });
    },
    async tap([x, y]) {
      await act("tap", { x, y });
    },
    // XCTest draws one straight line in a press.
    async drag(points) {
      const [from, to] = [points[0], points.at(-1)];
      if (from === undefined || to === undefined) return;
      await act("drag", { from, to });
    },
    async type(text) {
      await act("type", { text });
    },
    async shot(name) {
      return (await ask<{ asked?: string }>("shot", { name, tree: name.endsWith("FAILED") })).asked;
    },
    async turn(side) {
      await act("turn", { side });
    },
    async away(seconds) {
      await ask("away", { seconds }, LONG + seconds * 1000);
    },
    async photo() {
      await ask("photo", {}, 2 * LONG);
    },
    async share() {
      await ask("share", {}, 2 * LONG);
    },
    async half() {
      return (await ask<{ done: boolean }>("half", {}, 2 * LONG)).done;
    },
  };
}
