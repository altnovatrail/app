// The page's side of the way to TestFlight, on a stand-in for Capacitor's bridge.
import { afterEach, describe, expect, it, vi } from "vitest";
import { openTestFlight } from "./testflight.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("openTestFlight", () => {
  it("asks the shell, and says whether anything opened", async () => {
    const nativePromise = vi.fn(async (): Promise<unknown> => ({ opened: true }));
    vi.stubGlobal("Capacitor", { nativePromise });
    expect(await openTestFlight()).toBe(true);
    expect(nativePromise).toHaveBeenCalledExactlyOnceWith("TestFlight", "open", {});
    for (const answer of [{ opened: false }, {}, null, undefined, { opened: "yes" }]) {
      nativePromise.mockResolvedValueOnce(answer);
      expect(await openTestFlight()).toBe(false);
    }
  });

  it("opens nothing where the shell refuses, or where there is no shell", async () => {
    vi.stubGlobal("Capacitor", { nativePromise: () => Promise.reject(new Error("refused")) });
    expect(await openTestFlight()).toBe(false);
    vi.unstubAllGlobals();
    expect(await openTestFlight()).toBe(false);
  });
});
