// What the shell is told of the screen, on a stand-in for Capacitor's bridge.
import { afterEach, expect, it, vi } from "vitest";
import { showScreen } from "./screen.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("tells the shell of each screen once it stands, and of nothing between two", async () => {
  const nativePromise = vi.fn(async (): Promise<unknown> => undefined);
  vi.stubGlobal("Capacitor", { nativePromise });
  const told = async () => {
    await Promise.resolve();
    const calls = nativePromise.mock.calls.splice(0) as unknown[][];
    return calls.map(([plugin, method, screen]) => [`${plugin}.${method}`, screen]);
  };
  const page = { sky: false, sheet: false };

  let gone = showScreen("page");
  expect(await told()).toEqual([["ShellScreen.shown", page]]);
  // Another screen of the same kind.
  gone();
  gone = showScreen("page");
  expect(await told()).toEqual([]);
  // The last screen goes and the next is still on its way.
  gone();
  expect(await told()).toEqual([]);
  gone = showScreen("sheet");
  expect(await told()).toEqual([["ShellScreen.shown", { sky: false, sheet: true }]]);
  // The end of a lesson over its sheet.
  const end = showScreen("sky", true);
  expect(await told()).toEqual([["ShellScreen.shown", { sky: true, sheet: false }]]);
  // The sheet draws again under it.
  gone();
  gone = showScreen("sheet");
  expect(await told()).toEqual([]);
  end();
  expect(await told()).toEqual([["ShellScreen.shown", { sky: false, sheet: true }]]);
  gone();
  showScreen("page");
  // A refusal of the shell reaches nobody.
  nativePromise.mockRejectedValueOnce(new Error("refused"));
  expect(await told()).toEqual([["ShellScreen.shown", page]]);
});
