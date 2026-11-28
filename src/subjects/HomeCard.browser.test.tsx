// A module's card on Home: its kind, how many are mastered, its map described by its title, a
// square for each skill, and its two ways in — the tile of its lesson, shut while the lessons are
// remade, and the tile of its tasks, with Solve and the choice of their skill: the
// tutor's, the skills suggested and each tier's, a locked one shut, and the learner's own, given
// back by the tutor's in the pick. A module with no lessons has the tile of its tasks alone, one on the sheet no choice,
// the tiles are shapes while the map or the lessons come, and a module with no current version has
// no way in.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { HomeCard, type HomeCardProps } from "./HomeCard.tsx";
import type { LessonTile, ModuleCard, SkillPicks } from "./modules.ts";
import type { SkillCounts } from "./states.ts";

const D1 = `sha256:${"1".repeat(64)}`;
const NONE: SkillCounts = {
  mastered: 0,
  "time-to-review": 0,
  "in-progress": 0,
  "ready-to-start": 0,
  locked: 0,
  "feedback-by-criteria": 0,
  "not-assessed": 0,
};
const M = "novatrail/olympiad-math";
const PICKS: SkillPicks = {
  suggested: [{ skill: `${M}/skill/gaps`, title: "Counting gaps", status: "time-to-review" }],
  tiers: [
    {
      name: "Warm-up",
      skills: [
        { skill: `${M}/skill/gaps`, title: "Counting gaps", status: "time-to-review" },
        { skill: `${M}/skill/pairs`, title: "Pairs", status: "mastered" },
      ],
    },
    { skills: [{ skill: `${M}/skill/towers`, title: "Towers", status: "locked" }] },
  ],
};
const LESSON: LessonTile = {
  lesson: `${M}/lesson/patterns`,
  title: "Patterns that grow",
  step: 2,
  segments: 5,
  open: true,
};
const MATH: ModuleCard = {
  moduleId: M,
  digest: D1,
  title: "Olympiad maths",
  language: "en",
  skills: { ...NONE, mastered: 3, "time-to-review": 2, locked: 5 },
  picks: PICKS,
  lesson: LESSON,
};

function card(value: ModuleCard, props: Partial<Omit<HomeCardProps, "card">> = {}) {
  render(
    inLanguage(
      <ul>
        <HomeCard card={value} onSolve={() => {}} onTaskSkill={() => {}} {...props} />
      </ul>,
    ),
  );
  return screen.getByRole("article", { name: value.title });
}

afterEach(() => {
  window.location.hash = "";
});

describe("a module's card on Home", () => {
  it("names the module, its skills and its lesson, shut, and goes on by each of its other buttons", async () => {
    const onSolve = vi.fn();
    const article = card(MATH, { onSolve });
    expect(within(article).getByText("Adaptive")).toBeVisible();
    expect(within(article).getByText("3 of 10 mastered")).toBeVisible();
    expect(
      within(article)
        .getByRole("button", { name: "All the skills: Mastered: 3, Time to review: 2, Locked: 5" })
        .querySelectorAll("i"),
    ).toHaveLength(10);
    const lesson = within(article).getByRole("region", { name: "Lesson" });
    expect(within(lesson).getByText(/^Patterns that grow/)).toHaveAttribute("lang", "en");
    expect(lesson).toHaveAttribute("data-locked", "true");
    expect(within(lesson).getByText("Lesson · Soon")).toBeVisible();
    expect(within(lesson).getByText("The lessons are being remade")).toBeVisible();
    expect(
      within(lesson).getByRole("button", { name: "Continue", description: "Patterns that grow" }),
    ).toBeDisabled();
    expect(
      within(lesson).getByRole("button", {
        name: "Lesson · Soon Patterns that grow",
        description: "Every lesson of Olympiad maths",
      }),
    ).toBeDisabled();
    const tasks = within(article).getByRole("region", { name: "Tasks" });
    expect(within(tasks).getByText(/^The tutor picks the skill/)).toBeVisible();
    expect(within(tasks).getByText("As the work goes, by your progress")).toBeVisible();
    await userEvent.click(
      within(tasks).getByRole("button", { name: "Solve", description: "Olympiad maths" }),
    );
    expect(onSolve).toHaveBeenCalledOnce();
    const map = within(article).getByRole("button", { name: "Skill map" });
    expect(map).toHaveAccessibleDescription("Olympiad maths");
    await userEvent.click(map);
    expect(window.location.hash).toContain("novatrail");
  });

  it("offers the tutor's choice, the skills suggested and each tier's, a locked one shut", async () => {
    const onTaskSkill = vi.fn();
    card({ ...MATH, sequential: true }, { onTaskSkill });
    expect(screen.getByText("Sequential")).toBeVisible();
    const row = () =>
      screen.getByRole("button", {
        name: "Tasks The tutor picks the skill",
        description: "Choose which tasks to solve",
      });
    await userEvent.click(row());
    const pick = screen.getByRole("dialog", { name: "Which tasks to solve?" });
    expect(within(pick).getByRole("button", { name: /The tutor chooses/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // The tutor's choice is told by its tick, with no underline.
    const tutor = within(pick).getByRole("button", { name: /The tutor chooses/ });
    expect(getComputedStyle(tutor).textDecorationLine).toBe("none");
    expect(tutor.querySelector("svg")).not.toBeNull();
    const suggested = within(pick).getByRole("group", { name: "Suggested" });
    expect(within(suggested).getByRole("button", { name: "Counting gaps" })).toBeEnabled();
    expect(within(pick).getByRole("group", { name: "Warm-up" })).toBeVisible();
    // A tier the graph gives no name is named by its number.
    const second = within(pick).getByRole("group", { name: "Tier 2" });
    expect(
      within(second).getByRole("button", { name: "Towers, locked until the skills it builds on" }),
    ).toBeDisabled();
    // The tutor's choice again changes nothing.
    await userEvent.click(within(pick).getByRole("button", { name: /The tutor chooses/ }));
    expect(onTaskSkill).not.toHaveBeenCalled();
    await userEvent.click(row());
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Pairs" }),
    );
    expect(onTaskSkill).toHaveBeenCalledWith(`${M}/skill/pairs`);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("names the learner's own skill, and gives the choice back to the tutor", async () => {
    const onTaskSkill = vi.fn();
    card({ ...MATH, taskSkill: `${M}/skill/pairs` }, { onTaskSkill });
    const tasks = screen.getByRole("region", { name: "Tasks" });
    expect(within(tasks).getByText("Tasks · your skill")).toBeVisible();
    expect(within(tasks).getByText(/^Pairs/)).toHaveAttribute("lang", "en");
    expect(within(tasks).getByText("Tasks on this skill alone")).toBeVisible();
    await userEvent.click(
      within(tasks).getByRole("button", {
        name: "Tasks · your skill Pairs",
        description: "Choose which tasks to solve",
      }),
    );
    const pick = screen.getByRole("dialog");
    expect(within(pick).getByRole("button", { name: "Pairs" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // The choice is told by its bold words, with no underline.
    const chosen = getComputedStyle(within(pick).getByRole("button", { name: "Pairs" }));
    expect(chosen.textDecorationLine).toBe("none");
    expect(Number(chosen.fontWeight)).toBeGreaterThan(400);
    await userEvent.click(within(pick).getByRole("button", { name: /The tutor chooses/ }));
    expect(onTaskSkill).toHaveBeenCalledExactlyOnceWith("");
    // The tile has no button of its own to give the choice back: the pick holds it.
    expect(within(tasks).getAllByRole("button")).toHaveLength(2);
  });

  it("names a task skill its graph has not by its ID, and with no graph offers no choice", () => {
    const { picks: _, ...bare } = MATH;
    card({ ...bare, taskSkill: `${M}/skill/gone` });
    expect(screen.getByText(/^gone/)).toBeVisible();
    expect(screen.queryByRole("button", { description: "Choose which tasks to solve" })).toBeNull();
  });

  it("has the tile of its tasks alone with no lessons, and no choice on the sheet", () => {
    card({
      ...MATH,
      lesson: null,
      sheet: true,
      taskSkill: `${M}/skill/pairs`,
      sheetSolved: [true, true, false, true, false],
    });
    expect(screen.queryByRole("region", { name: "Lesson" })).toBeNull();
    expect(screen.getByText("Ready-made tasks, in order")).toBeVisible();
    expect(screen.getByText("Solved 3 of 5 · next, task 3")).toBeVisible();
    expect(screen.queryByRole("button", { description: "Choose which tasks to solve" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Solve", description: "Olympiad maths" }),
    ).toBeVisible();
  });

  it("counts the tasks of a module on the sheet, not its skills", () => {
    const article = card({ ...MATH, sheet: true, sheetSolved: [true, false, false] });
    // Its kind is the fixed set, in yellow, never Adaptive, and its line names no skill mastered.
    const kind = within(article).getByText("Fixed set");
    expect(getComputedStyle(kind).backgroundColor).toBe("rgb(255, 244, 204)");
    expect(within(article).queryByText("Adaptive")).toBeNull();
    expect(within(article).getByText("3 tasks · checked by AI")).toBeVisible();
    expect(within(article).queryByText(/mastered/)).toBeNull();
    // A square for each task, in the page's order: solved green, the rest not yet.
    const dots = within(article).getByRole("button", { name: "Tasks: 1 solved, 2 not yet" });
    expect([...dots.querySelectorAll("i")].map((i) => i.getAttribute("data-state"))).toEqual([
      "solved",
      "not-yet",
      "not-yet",
    ]);
    // Every task solved: nothing is next.
    cleanup();
    card({ ...MATH, sheet: true, sheetSolved: [true, true] });
    expect(screen.getByText("Solved 2 of 2")).toBeVisible();
  });

  it("explains its kind in a pop-over on hover and on a click, Adaptive and the fixed set", async () => {
    card(MATH);
    const adaptive = screen.getByRole("button", { name: "Adaptive: what it means" });
    await userEvent.hover(adaptive);
    const shown = await screen.findByRole("dialog", { name: "Adaptive" });
    expect(within(shown).getByText("The module adapts to the learner")).toBeVisible();
    expect(within(shown).getByText(/^The tutor picks the next task/)).toBeVisible();
    expect(within(shown).getByText(/^Whether a solution is right, a program checks/)).toBeVisible();
    // On hover it is not modal: the rest of the page is not inert.
    expect(shown.matches(":modal")).toBe(false);
    await userEvent.unhover(adaptive);
    await userEvent.hover(document.body);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    cleanup();

    card({ ...MATH, sheet: true, sheetSolved: [true, false] });
    await userEvent.click(screen.getByRole("button", { name: "Fixed set: what it means" }));
    const fixed = await screen.findByRole("dialog", { name: "Fixed set" });
    expect(fixed.matches(":modal")).toBe(true);
    for (const line of [
      "The tasks of this module are the same for everyone and never change",
      "The squares under the title are tasks: green solved, grey not yet",
      "AI checks the solution",
      "Solved tasks mark no skill mastered",
    ]) {
      expect(within(fixed).getByText(line)).toBeVisible();
    }
    // Its squares in the colours of their states, as the card's.
    expect(
      [...fixed.querySelectorAll(".nt-kind-dots i")].map(
        (i) => getComputedStyle(i).backgroundColor,
      ),
    ).toEqual(["rgb(48, 161, 78)", "rgb(48, 161, 78)", "rgb(229, 229, 234)"]);
    // The pop-over names no number of tasks.
    expect(within(fixed).queryByText(/\d/)).toBeNull();
    await userEvent.click(within(fixed).getByRole("button", { name: "Got it" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("tells its squares of skills on hover, the skill under the pointer, and opens the map", async () => {
    card({
      ...MATH,
      skills: { ...NONE, mastered: 1, "in-progress": 1, locked: 1, "not-assessed": 1 },
      skillDots: [
        { title: "Pairs", status: "mastered" },
        { title: "Counting gaps", status: "in-progress" },
        { title: "Towers", status: "locked" },
        { title: "A proof", status: "not-assessed" },
      ],
    });
    const squares = screen.getByRole("button", { name: /^All the skills: / });
    await userEvent.hover(squares.querySelectorAll("i")[1] as Element);
    const legend = await screen.findByRole("dialog", { name: "The module's skills" });
    expect(legend.matches(":modal")).toBe(false);
    expect(within(legend).getByText("Each square is one skill, 4 in all")).toBeVisible();
    // The skill under the pointer, by its title and state, and no count of its tasks.
    expect(within(legend).getByText("Counting gaps")).toBeVisible();
    await userEvent.hover(squares.querySelectorAll("i")[2] as Element);
    await vi.waitFor(() => expect(within(legend).getByText("Towers")).toBeVisible());
    expect(within(legend).queryByText("Counting gaps")).toBeNull();
    // Each of the five states with its count and what it means; a mark only when a skill has it.
    const rows = within(legend).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector(".nt-key-word")?.textContent)).toEqual([
      "Mastered",
      "Time to review",
      "In progress",
      "Ready to start",
      "Locked",
      "Not assessed",
    ]);
    expect(within(rows[0] as HTMLElement).getByText("1")).toBeVisible();
    expect(within(rows[3] as HTMLElement).getByText("0")).toBeVisible();
    expect(
      within(rows[4] as HTMLElement).getByText("The skills it builds on come first"),
    ).toBeVisible();
    expect(within(legend).getByText("The squares go from mastered to locked.")).toBeVisible();
    await userEvent.click(within(legend).getByRole("button", { name: "Skill map" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.hash).toContain("novatrail");
  });

  it("tells its squares of tasks, the next task by the keyboard, the one tapped, and solves", async () => {
    const onSolve = vi.fn();
    card({ ...MATH, sheet: true, sheetSolved: [true, false, false] }, { onSolve });
    const squares = screen.getByRole("button", { name: "Tasks: 1 solved, 2 not yet" });
    squares.focus();
    await userEvent.keyboard("{Enter}");
    const legend = await screen.findByRole("dialog", { name: "The module's tasks" });
    expect(legend.matches(":modal")).toBe(true);
    expect(within(legend).getByText("Each square is one task, 3 in order")).toBeVisible();
    // With no square under the pointer, the task named is the next one.
    expect(within(legend).getByText("Task 2 · next")).toBeVisible();
    const rows = within(legend).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector(".nt-key-count")?.textContent)).toEqual(["1", "2"]);
    // Each row's square in the colour of its state, as the card's: solved green, not yet grey.
    expect(
      rows.map((row) => getComputedStyle(row.querySelector("i") as Element).backgroundColor),
    ).toEqual(["rgb(48, 161, 78)", "rgb(229, 229, 234)"]);
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // A tap on a square names that task.
    await userEvent.click(squares.querySelectorAll("i")[0] as Element);
    const tapped = await screen.findByRole("dialog", { name: "The module's tasks" });
    expect(within(tapped).getByText("Task 1")).toBeVisible();
    // The button is Solve alone, with no number of a task.
    expect(within(tapped).queryByRole("button", { name: /Solve task/ })).toBeNull();
    await userEvent.click(within(tapped).getByRole("button", { name: "Solve" }));
    expect(onSolve).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("shapes its tiles while its lessons come", () => {
    const { lesson: _, ...coming } = MATH;
    card(coming);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("button", { name: /Solve/ })).toBeNull();
  });

  it("has no way in, nor a map, with no current version", () => {
    const { digest: _, ...unversioned } = MATH;
    const article = card({ ...unversioned, skills: { ...NONE, "feedback-by-criteria": 4 } });
    expect(within(article).getByText("Feedback by criteria")).toBeVisible();
    expect(within(article).getByText(/Not available now/)).toBeVisible();
    expect(within(article).queryByRole("button")).toBeNull();
  });
});
