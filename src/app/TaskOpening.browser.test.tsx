// The wait between Solve and the task (the mockup's `task-opening`): a clear cover at once, the
// window with the spark and its words once the wait passes 0.3 s, and gone as the task is drawn, as
// the route leaves for a screen other than the one waited for, the task's by default, or as nothing
// comes; and a change written to api, in words of its own, over the modal dialog it was pressed in.
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { HOME, LESSON, PAPER, TASK } from "./hash.ts";
import { navigate } from "./router.ts";
import { type TaskOpening, TaskOpeningProvider, useTaskOpening } from "./TaskOpening.tsx";

afterEach(() => navigate(HOME));

/** The wait as the last drawing gave it. */
const hand: { current: TaskOpening | undefined } = { current: undefined };
function Hand() {
  hand.current = useTaskOpening();
  return null;
}

/** The provider with a hand on its wait, as it is now. */
function opened(language: "en" | "ru" = "en") {
  hand.current = undefined;
  render(
    inLanguage(
      <TaskOpeningProvider>
        <Hand />
      </TaskOpeningProvider>,
      language,
    ),
  );
  return () => {
    const now = hand.current;
    if (now === undefined) throw new Error("no wait");
    return now;
  };
}

describe("the wait between Solve and the task", () => {
  it("covers the screen at once, and shows the spark and its words once the wait passes 0.3 s, till it ends", async () => {
    navigate(HOME);
    const wait = opened("ru");
    expect(document.querySelector(".nt-opening")).toBeNull();
    act(() => wait().begin());
    const cover = document.querySelector(".nt-opening");
    expect(cover).not.toBeNull();
    // The live region is there before its words, so that a screen reader reads them as they come.
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.getByRole("status").closest("[aria-busy]")).toBeNull();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Готовим задачу…"));
    expect(document.querySelector(".nt-opening-card")).toHaveAttribute("aria-hidden", "true");
    expect(document.querySelector(".nt-opening-words")).toHaveTextContent("Готовим задачу…");
    expect(getComputedStyle(cover as Element).backgroundColor).toBe("rgba(15, 18, 40, 0.28)");
    expect(document.querySelector(".nt-opening-spark svg")).toHaveAttribute("aria-hidden", "true");
    expect(getComputedStyle(document.querySelector(".nt-opening-halo") as Element).color).toBe(
      "rgb(91, 95, 224)",
    );
    act(() => wait().end());
    expect(document.querySelector(".nt-opening")).toBeNull();
  });

  it("stays as the route goes to the task, and goes as it leaves it or goes elsewhere", async () => {
    navigate(HOME);
    const wait = opened();
    act(() => wait().begin());
    act(() => navigate(TASK));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Getting the task ready…"),
    );
    // Sent back home from the task: nothing to wait for.
    act(() => navigate(HOME));
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    act(() => wait().begin());
    act(() => navigate(LESSON));
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
  });

  it("waits for the screen it was begun for, and goes as the route leaves for another", async () => {
    navigate(HOME);
    const wait = opened();
    act(() => wait().begin(PAPER.screen));
    act(() => navigate(PAPER));
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    act(() => navigate(TASK));
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
  });

  it("says a change of its own in its words, over the modal dialog it was pressed in", async () => {
    navigate(HOME);
    const wait = opened();
    const sheet = document.createElement("dialog");
    document.body.append(sheet);
    sheet.showModal();
    try {
      act(() => wait().begin(HOME.screen, { words: "cognitive.goal-saving", within: sheet }));
      const cover = sheet.querySelector(".nt-opening");
      expect(cover).not.toBeNull();
      await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saving the goal…"));
      expect(sheet.querySelector(".nt-opening-words")).toHaveTextContent("Saving the goal…");
      // The window lies over the dialog, all of the screen: the top layer holds it there.
      const box = (cover as Element).getBoundingClientRect();
      expect([box.left, box.top, box.width]).toEqual([0, 0, window.innerWidth]);
      act(() => wait().end());
      expect(sheet.querySelector(".nt-opening")).toBeNull();
    } finally {
      sheet.remove();
    }
  });

  it("ends only the wait it is given, so that one ended late takes no newer one", () => {
    navigate(HOME);
    const wait = opened();
    let first = 0;
    let second = 0;
    act(() => {
      first = wait().begin(HOME.screen, { words: "cognitive.goal-saving" });
    });
    act(() => {
      second = wait().begin();
    });
    act(() => wait().end(first));
    expect(document.querySelector(".nt-opening")).not.toBeNull();
    act(() => wait().end(second));
    expect(document.querySelector(".nt-opening")).toBeNull();
  });

  it("does nothing outside a provider", () => {
    render(<Hand />);
    act(() => hand.current?.begin());
    expect(document.querySelector(".nt-opening")).toBeNull();
  });
});
