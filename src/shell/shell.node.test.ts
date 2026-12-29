import { afterEach, describe, expect, it, vi } from "vitest";
import { inShell, SHELL_ORIGIN } from "./shell.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("inShell", () => {
  it("knows the shell by its address alone, and no site by its host", () => {
    expect(inShell(SHELL_ORIGIN)).toBe(true);
    for (const origin of ["https://localhost", "http://localhost:5173", "capacitor://other", ""]) {
      expect(inShell(origin), origin).toBe(false);
    }
  });

  it("asks the page where it is open, and is no shell where there is no page", () => {
    expect(inShell()).toBe(false);
    vi.stubGlobal("location", { origin: SHELL_ORIGIN });
    expect(inShell()).toBe(true);
    vi.stubGlobal("location", { origin: "https://app.example.org" });
    expect(inShell()).toBe(false);
  });
});
