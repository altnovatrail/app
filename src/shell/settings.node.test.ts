// The page's side of the way to the system's Settings, on a stand-in for Capacitor's bridge.
import { afterEach, expect, it, vi } from "vitest";
import { openSettings } from "./settings.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("asks the shell, and minds neither its refusal nor its absence", async () => {
  const nativePromise = vi.fn(async (): Promise<unknown> => undefined);
  vi.stubGlobal("Capacitor", { nativePromise });
  await openSettings();
  expect(nativePromise).toHaveBeenCalledExactlyOnceWith("SystemSettings", "open", {});
  nativePromise.mockRejectedValueOnce(new Error("refused"));
  await openSettings();
  vi.unstubAllGlobals();
  await openSettings();
});
