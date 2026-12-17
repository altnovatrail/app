import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../theme/theme.css";
import { Gist } from "./Gist.tsx";

function gist(summary: string, language = "") {
  render(<Gist label="In short" caption="IN SHORT" language={language} summary={summary} />);
  return screen.getByRole("region", { name: "In short" });
}

describe("a consent's gist", () => {
  it("is a stop of Tab while its text runs past the frame's height", async () => {
    const frame = gist(Array.from({ length: 200 }, (_, i) => `Sentence ${i + 1}.`).join(" "));
    await expect.poll(() => frame.getAttribute("tabindex")).toBe("0");
    expect(frame.scrollHeight).toBeGreaterThan(frame.clientHeight);
  });

  it("is no stop when it does not scroll, its summary in its own language or in English", async () => {
    const frame = gist("In short.");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(frame).not.toHaveAttribute("tabindex");
    expect(screen.getByText("In short.")).toHaveAttribute("lang", "en");
    expect(screen.getByText("IN SHORT")).toBeVisible();
  });

  it("says its summary in the language it was written in", () => {
    gist("Kurz gesagt.", "de");
    expect(screen.getByText("Kurz gesagt.")).toHaveAttribute("lang", "de");
  });
});
