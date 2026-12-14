// The line of a lesson's stages: where it has none to show it names no stage and counts none; in its
// pop-over the stages passed and the one reached open, and one after it is shut, its press said in
// the screen's line; at the end the stages are a list with no action; and For the grown-up at their
// foot, where the lesson has a card, opens it in their place.
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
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

async function stagesOpen(props: {
  shown: number;
  passed: number;
  done?: boolean;
  grownUp?: ReactNode;
}) {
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
        grownUp={props.grownUp}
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
    // Each named after its place among the stages, as the mockup has it.
    for (const name of [/^1 · Riddle /, /^2 · Key /, /^3 · Fork /]) {
      expect(stage(name)).not.toHaveAttribute("aria-disabled");
    }
    for (const name of [/^4 · On your own /, /^5 · Recognize /, /^6 · Box /]) {
      expect(stage(name)).toHaveAttribute("aria-disabled", "true");
    }
    await userEvent.click(stage(/^3 · Fork/));
    expect(onGoTo).toHaveBeenCalledWith(2);
  });

  it("says a shut stage is not open yet, and does not go to it", async () => {
    const { onGoTo, onClosed } = await stagesOpen({ shown: 0, passed: 0 });
    // Playwright presses no aria-disabled button: the press is the page's own.
    stage(/^6 · Box/).click();
    expect(onClosed).toHaveBeenCalledWith("The stage Box is not open yet");
    expect(onGoTo).not.toHaveBeenCalled();
  });

  it("lists the stages with no action once the lesson is complete", async () => {
    const { onGoTo } = await stagesOpen({ shown: 5, passed: 6, done: true });
    const pop = screen.getByRole("dialog", { name: "The stages of the lesson" });
    expect(within(pop).queryByRole("button", { name: /Riddle|Box/ })).toBeNull();
    const list = within(pop).getByRole("list", { name: "The stages of the lesson, all passed" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.dataset.state),
    ).toEqual(STAGES.map(() => "passed"));
    expect(within(list).getAllByRole("listitem")[0]?.textContent).toMatch(/^1 · Riddle/);
    expect(within(pop).getByText("about 15 minutes · all passed")).toBeVisible();
    expect(
      within(pop).getByText(
        "To go through a stage again, repeat the lesson from the lessons of its module.",
      ),
    ).toBeVisible();
    // A lesson with no card for the grown-up has no row for it.
    expect(within(pop).queryByRole("button", { name: /^For the grown-up/ })).toBeNull();
    expect(onGoTo).not.toHaveBeenCalled();
  });

  it("opens the grown-up's card in the place of the stages, and the stages again once it closes", async () => {
    await stagesOpen({ shown: 1, passed: 1, grownUp: <h2 tabIndex={-1}>The card</h2> });
    const line = screen.getByRole("button", { name: /^The stages of the lesson: now Key/ });
    const pop = screen.getByRole("dialog", { name: "The stages of the lesson" });
    const row = within(pop).getByRole("button", {
      name: "For the grown-up How to help with this lesson · a 2-minute read",
    });
    expect(row).toHaveAttribute("aria-haspopup", "dialog");
    await userEvent.click(row);
    const card = screen.getByRole("dialog", { name: "For the grown-up" });
    expect(card).toHaveClass("nt-pop-adult");
    expect(within(card).getByRole("heading", { name: "The card" })).toBeVisible();
    expect(within(card).queryByRole("button", { name: /Riddle/ })).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(line).toHaveFocus();
    await userEvent.click(line);
    expect(screen.getByRole("dialog", { name: "The stages of the lesson" })).toBeVisible();
  });
});
