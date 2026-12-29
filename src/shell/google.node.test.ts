// The page's side of Google's sign-in in the native shell, on a stand-in for Capacitor's bridge.
import { afterEach, describe, expect, it, vi } from "vitest";
import { askGoogle } from "./google.ts";

const bridge = (answer: () => Promise<unknown>) => {
  const nativePromise = vi.fn(answer);
  vi.stubGlobal("Capacitor", { nativePromise });
  return nativePromise;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("askGoogle", () => {
  it("opens the shell's window in the language of the screen and gives Google's tokens alone", async () => {
    const call = bridge(async () => ({ idToken: "id", accessToken: "access", more: "x" }));
    expect(await askGoogle("ru")).toEqual({ idToken: "id", accessToken: "access" });
    expect(call).toHaveBeenLastCalledWith("GoogleSignIn", "open", { language: "ru" });
    await askGoogle(null);
    expect(call).toHaveBeenLastCalledWith("GoogleSignIn", "open", {});
  });

  it("passes on the code the shell refuses with", async () => {
    bridge(() => Promise.reject(Object.assign(new Error("closed"), { code: "window-closed" })));
    await expect(askGoogle("en")).rejects.toMatchObject({ code: "window-closed" });
  });

  it("opens no window with no network", async () => {
    const call = bridge(async () => ({ idToken: "id", accessToken: "access" }));
    vi.stubGlobal("navigator", { onLine: false });
    await expect(askGoogle("en")).rejects.toMatchObject({ code: "no-network" });
    expect(call).not.toHaveBeenCalled();
  });

  it("takes an answer with no tokens, and a page with no bridge, for a failure", async () => {
    for (const answer of [
      undefined,
      null,
      {},
      { idToken: "id" },
      { idToken: 1, accessToken: "a" },
    ]) {
      bridge(async () => answer);
      await expect(askGoogle("en")).rejects.toMatchObject({ code: "no-tokens" });
    }
    vi.unstubAllGlobals();
    await expect(askGoogle("en")).rejects.toMatchObject({ code: "no-bridge" });
    vi.stubGlobal("Capacitor", {});
    await expect(askGoogle("en")).rejects.toMatchObject({ code: "no-bridge" });
  });
});
