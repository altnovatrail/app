// The line of a lesson's stages where it has none to show: it names no stage, and counts none.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { inLanguage } from "../../test/language.tsx";
import { StageBar } from "./StageBar.tsx";

describe("the line of a lesson's stages", () => {
  it("names no stage where the place shown has none", () => {
    render(
      inLanguage(<StageBar stages={[]} shown={0} passed={0} done={false} onGoTo={() => {}} />),
    );
    expect(
      screen.getByRole("button", { name: /^The stages of the lesson: now\s*$/ }),
    ).toBeVisible();
  });
});
