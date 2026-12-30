// The camera's screen with no camera: the photos are the way in, and in the native shell a camera
// refused has a button to the system's Settings. The camera itself is in the tests of the paper's
// screen.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { Language } from "../i18n/language.ts";
import { overflows, settledViolations, smallTargets } from "../test/a11y.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { Camera } from "./Camera.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The screen once the camera did not come, for the reason named. */
async function without(reason: string, shell: boolean, language: Language = "en") {
  const asked = vi
    .spyOn(navigator.mediaDevices, "getUserMedia")
    .mockRejectedValue(new DOMException("no camera", reason));
  render(inLanguage(<Camera onPhoto={() => {}} onClose={() => {}} shell={shell} />, language));
  const line = { en: /^The camera isn't available here/, ru: /^Камера здесь недоступна/ }[language];
  await screen.findByText(line);
  expect(asked).toHaveBeenCalledOnce();
}

describe("the camera's screen without a camera", () => {
  it("in the shell leads to the system's Settings where the camera was refused", async () => {
    const nativePromise = vi.fn(async () => {});
    vi.stubGlobal("Capacitor", { nativePromise });
    await without("NotAllowedError", true);
    expect(screen.queryByRole("button", { name: "Take photo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Choose from photos" })).toBeVisible();
    expect(await settledViolations()).toEqual([]);
    expect(smallTargets()).toEqual([]);
    expect(overflows()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Open Settings" }));
    expect(nativePromise).toHaveBeenCalledExactlyOnceWith("SystemSettings", "open", {});
  });

  it("says so in Russian", async () => {
    await without("NotAllowedError", true, "ru");
    expect(screen.getByRole("button", { name: "Открыть Настройки" })).toBeVisible();
  });

  it("offers no Settings where there is no camera, nor on the site", async () => {
    await without("NotFoundError", true);
    expect(screen.queryByRole("button", { name: "Open Settings" })).toBeNull();
    cleanup();
    vi.restoreAllMocks();
    await without("NotAllowedError", false);
    expect(screen.queryByRole("button", { name: "Open Settings" })).toBeNull();
  });
});
