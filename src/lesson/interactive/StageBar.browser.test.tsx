// The line of a lesson's stages: where it has none to show it names no stage and counts none; in its
// pop-over the stages passed and the one reached open, and one after it is shut, its press said in
// the screen's line.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { inLanguage } from "../../test/language.tsx";
import { StageBar } from "./StageBar.tsx";
import type { Stage } from "./walk.ts";

const STAGES: readonly Stage[] = [
  { key: "riddle", first: 0, last: 0 },
  { key: "key", first: 1, last: 4 },
  { key: "fork", first: 5, last: 5 },
  { key: "practice", first: 6, last: 8 },
  { key: "recognize", first: 9, last: 9 },
  { key: "box", first: 10, last: 10 },
];

async function stagesOpen(props: { shown: number; passed: number; done?: boolean }) {
  const onGoTo = vi.fn();
  const onClosed = vi.fn();
  render(
    inLanguage(
      <StageBar
        stages={STAGES}
        shown={props.shown}
        passed={props.passed}
        done={props.done ?? false}
        onGoTo={onGoTo}
        onClosed={onClosed}
      />,
    ),
  );
  await userEvent.click(screen.getByRole("button", { name: /^The stages of the lesson: now/ }));
  return { onGoTo, onClosed };
}

const stage = (name: RegExp) => screen.getByRole("button", { name });

describe("the line of a lesson's stages", () => {
  it("names no stage where the place shown has none", () => {
    render(
      inLanguage(
        <StageBar
          stages={[]}
          shown={0}
          passed={0}
          done={false}
          onGoTo={() => {}}
          onClosed={() => {}}
        />,
      ),
    );
    expect(
      screen.getByRole("button", { name: /^The stages of the lesson: now\s*$/ }),
    ).toBeVisible();
  });

  it("opens the stages passed and the one reached, and shuts those after it", async () => {
    // Fork reached, Riddle shown again.
    const { onGoTo } = await stagesOpen({ shown: 0, passed: 2 });
    for (const name of [/^Riddle/, /^Key/, /^Fork/]) {
      expect(stage(name)).not.toHaveAttribute("aria-disabled");
    }
    for (const name of [/^On your own/, /^Recognize/, /^Box/]) {
      expect(stage(name)).toHaveAttribute("aria-disabled", "true");
    }
    await userEvent.click(stage(/^Fork/));
    expect(onGoTo).toHaveBeenCalledWith(2);
  });

  it("says a shut stage is not open yet, and does not go to it", async () => {
    const { onGoTo, onClosed } = await stagesOpen({ shown: 0, passed: 0 });
    // Playwright presses no aria-disabled button: the press is the page's own.
    stage(/^Box/).click();
    expect(onClosed).toHaveBeenCalledWith("The stage Box is not open yet");
    expect(onGoTo).not.toHaveBeenCalled();
  });

  it("opens every stage once the lesson is complete", async () => {
    await stagesOpen({ shown: 5, passed: 6, done: true });
    for (const button of screen.getAllByRole("button").filter((b) => b.matches(".nt-stage"))) {
      expect(button).not.toHaveAttribute("aria-disabled");
    }
  });
});
