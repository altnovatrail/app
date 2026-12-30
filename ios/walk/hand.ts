// The hand of the walk on a simulator: each thing it is to do goes to XCTest's test by the door, and
// what it says of it comes back.
import type { Door, Hand } from "./walker.ts";

/** What a launch, a picture or a window of the system may take on a machine loaded many times over. */
const LONG = 6 * 60_000;

export function machineHand(door: Door): Hand {
  const ask = <T>(what: string, wanted: object = {}, limit = LONG) =>
    door.ask<T>(what, wanted, limit);
  return {
    async launch(language) {
      await ask("launch", { language });
    },
    async tap([x, y]) {
      await ask("tap", { x, y });
    },
    // XCTest draws one straight line in a press.
    async drag(points) {
      const [from, to] = [points[0], points.at(-1)];
      if (from === undefined || to === undefined) return;
      await ask("drag", { from, to });
    },
    async type(text) {
      await ask("type", { text });
    },
    async shot(name) {
      return (await ask<{ asked?: string }>("shot", { name, tree: name.endsWith("FAILED") })).asked;
    },
    async turn(side) {
      await ask("turn", { side });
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
