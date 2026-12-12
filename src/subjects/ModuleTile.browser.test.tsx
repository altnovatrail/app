import ICONS_FILE from "@altnovatrail/spec/format/icons.json" with { type: "json" };
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import "../theme/theme.css";
import { inLanguage } from "../test/language.tsx";
import { GradeTile } from "./GradeTile.tsx";
import { ModuleTile } from "./ModuleTile.tsx";

afterEach(cleanup);

/** The colour the browser computes for a colour of the list, as `rgb(r, g, b)`. */
function rgb(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

describe("a module's tile", () => {
  it("draws its icon's glyph white on its colour's gradient, with no letter", () => {
    const { container } = render(
      <ModuleTile
        moduleId="m/one"
        title="Olympiad Maths"
        icon={{ glyph: "star", colour: "blue" }}
      />,
    );
    const tile = container.querySelector<HTMLElement>(".nt-module-tile");
    expect(tile?.getAttribute("aria-hidden")).toBe("true");
    expect(tile?.hasAttribute("data-glyph")).toBe(false);
    expect(tile?.querySelector("path")?.getAttribute("d")).toBe(ICONS_FILE.glyphs.star.stroke);
    const style = getComputedStyle(tile as HTMLElement);
    expect(style.backgroundImage).toContain(rgb(ICONS_FILE.colours.blue.from));
    expect(style.backgroundImage).toContain(rgb(ICONS_FILE.colours.blue.to));
    expect(style.color).toBe("rgb(255, 255, 255)");
    expect(getComputedStyle(tile as HTMLElement, "::before").content).toBe("none");
  });

  it("fills the filled parts of a glyph that has them", () => {
    const { container } = render(
      <ModuleTile
        moduleId="m/six"
        title="Grade 6"
        icon={{ glyph: "checkerboard", colour: "purple" }}
      />,
    );
    const paths = container.querySelectorAll("path");
    expect(paths).toHaveLength(2);
    expect(paths[1]?.getAttribute("d")).toBe(ICONS_FILE.glyphs.checkerboard.fill);
    expect(paths[1]?.getAttribute("fill")).toBe("currentColor");
  });

  it("keeps the letter of its title for no icon, and for codes this build's list lacks", () => {
    for (const icon of [undefined, { glyph: "rocket", colour: "blue" }]) {
      const { container } = render(<ModuleTile moduleId="m/o" title="olympiad" icon={icon} />);
      const tile = container.querySelector(".nt-module-tile");
      expect(tile?.getAttribute("data-glyph")).toBe("O");
      expect(tile?.querySelector("svg")).toBeNull();
      cleanup();
    }
  });
});

describe("a grade's tile of a course", () => {
  const grade = (connected: boolean) =>
    inLanguage(
      <ul>
        <GradeTile
          grade={{
            grade: 2,
            moduleId: "novatrail/olympiad-tasks-2",
            connected,
            card: {
              moduleId: "novatrail/olympiad-tasks-2",
              title: "Olympiad Maths, grade 2",
              icon: { glyph: "die", colour: "orange" },
            },
          }}
        />
      </ul>,
    );

  it("shows its module's icon on its colour where it is connected", () => {
    const { container } = render(grade(true));
    const num = container.querySelector<HTMLElement>(".nt-course-num");
    expect(num?.textContent).toBe("");
    expect(num?.querySelector("path")?.getAttribute("d")).toBe(ICONS_FILE.glyphs.die.stroke);
    expect(getComputedStyle(num as HTMLElement).backgroundImage).toContain(
      rgb(ICONS_FILE.colours.orange.to),
    );
  });

  it("shows it on white with a dashed edge, both in the colour's ink, where it is not", () => {
    const { container } = render(grade(false));
    const style = getComputedStyle(container.querySelector(".nt-course-num") as HTMLElement);
    const ink = rgb(ICONS_FILE.colours.orange.ink);
    expect(style.backgroundImage).toBe("none");
    expect(style.borderTopStyle).toBe("dashed");
    expect(style.borderTopColor).toBe(ink);
    expect(style.color).toBe(ink);
  });
});
