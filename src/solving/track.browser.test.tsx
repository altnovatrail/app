// The track of a reading gone on to a later model keeps to one row of the card at any width, in
// Russian too, whose words are the longest: only the step that reads says its word, the others an
// icon each.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../theme/theme.css";
import { inLanguage } from "../test/language.tsx";
import { VerdictCard } from "./parts.tsx";

/** The card of a closer reading in Russian, in a column as wide as the room it has. */
function track(width: number, model: number, models: number): HTMLElement {
  const { container } = render(
    inLanguage(
      <div style={{ inlineSize: `${width}px` }}>
        <VerdictCard
          kind="reading"
          title="Смотрим внимательнее…"
          line="С первого взгляда не вышло — смотрим ещё раз."
          track={{ model, models }}
        />
      </div>,
      "ru",
    ),
  );
  return container.querySelector(".nt-track") as HTMLElement;
}

/** The rows the track's parts take, by the middle of each, as the row centres them. */
function rows(element: HTMLElement): number {
  const middle = (child: Element) => {
    const { top, bottom } = child.getBoundingClientRect();
    return Math.round((top + bottom) / 2);
  };
  return new Set([...element.children].map(middle)).size;
}

describe("the track of a closer reading", () => {
  // The card on the iPad, on a phone of 375 between its margins, and on a phone of 320.
  for (const width of [460, 335, 288]) {
    for (const [model, models] of [
      [1, 3],
      [2, 3],
      [1, 4],
      [3, 4],
    ] as const) {
      it(`keeps to one row at ${width}, the step ${model + 1} of ${models} reading`, () => {
        const steps = track(width, model, models);
        expect(rows(steps)).toBe(1);
        expect(steps.scrollWidth).toBeLessThanOrEqual(steps.clientWidth);
      });
    }
  }

  it("shows the whole word of the step that reads on a phone of 375, three models", () => {
    for (const model of [1, 2]) {
      const word = track(335, model, 3).querySelector(".nt-track-word") as HTMLElement;
      expect(word.scrollWidth).toBeLessThanOrEqual(word.clientWidth);
    }
  });

  it("says the word of the step that reads alone, each step an icon", () => {
    const steps = track(460, 1, 3);
    expect(steps.textContent).toBe("Внимательнее");
    expect(
      [...steps.querySelectorAll<HTMLElement>("[data-at]:not(.nt-track-sep)")].map((step) => [
        step.dataset.at,
        step.dataset.step,
        step.querySelector("svg") !== null,
      ]),
    ).toEqual([
      ["done", "quick", true],
      ["now", "closer", true],
      ["ahead", "closest", true],
    ]);
  });
});
