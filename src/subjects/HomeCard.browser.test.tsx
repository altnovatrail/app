// A module's card on Home: its kind, how many are mastered, its map described by its title, a
// square for each skill, and its two ways in — the tile of its lesson, the choice of what its squares
// show where its lesson has them, and the tile of its
// tasks, with Solve, the ring of the tasks solved of the learner's own skill or of the whole
// module — its share in percent, a tick once all are, never the count its words say —, and the
// choice of their skill: the
// tutor's, the skills suggested and each tier's, a locked one shut, and the learner's own, given
// back by the tutor's in the pick. A module with no lessons, a course grade too, has the tile of its tasks alone, one on the sheet no choice,
// the tiles are shapes while the map or the lessons come, and a module with no current version has
// no way in. A course's card shows one grade under the course's title, its other grades behind the
// pill of the grade, and explains its mark Evolving. The
// choice on a tile, counted from a map by skill-map's rule, offers a skill whose prerequisite has
// its tasks passed though not mastered, and keeps it shut while they are not; a skill the deployment
// gives the profile no task of is a grey square with a ring, and
// shut on the tile by an hourglass with why, mastered or not, while the skill after it is offered.
// A skill's cell opens the hint of that one skill — its state, the state's line and the tasks of its
// pool done —, beside the cell on hover, kept by a click or a tap, a sheet on a phone; the states
// have no legend on the card.
import {
  GetSkillMapResponseSchema,
  NoTasksReason,
  type SkillStateSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Api } from "../api/client.ts";
import { ICONS } from "../app/icons.ts";
import { TIP_DELAY_MS } from "../app/Tooltip.tsx";
import type { Language } from "../i18n/language.ts";
import type { OpenViews } from "../packages/views.ts";
import { inLanguage } from "../test/language.tsx";
import { restPointer } from "../test/pointer.ts";
import "../theme/theme.css";
import type { CourseInfo } from "./courses.ts";
import { type CourseFrame, HomeCard, type HomeCardProps, SkillDots } from "./HomeCard.tsx";
import type { LessonTile, ModuleCard, SkillPicks } from "./modules.ts";
import { connectAsked } from "./pageRoute.ts";
import type { SkillCounts } from "./states.ts";
import { countsOfModule } from "./useSkillCounts.ts";

beforeEach(restPointer);

const D1 = `sha256:${"1".repeat(64)}`;
const NONE: SkillCounts = {
  mastered: 0,
  "time-to-review": 0,
  "in-progress": 0,
  "ready-to-start": 0,
  locked: 0,
  "needs-tutor": 0,
  "no-tasks": 0,
  "not-assessed": 0,
};
/** The frame of a skill not assessed: #8e8e93, 3.26:1 on white. */
const FRAME = "rgb(142, 142, 147)";
const M = "example/number-puzzles";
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
  steps: 5,
  open: true,
  passed: 3,
  lessons: 30,
};
const MATH: ModuleCard = {
  moduleId: M,
  digest: D1,
  title: "Number puzzles",
  language: "en",
  skills: { ...NONE, mastered: 3, "time-to-review": 2, locked: 5 },
  picks: PICKS,
  lesson: LESSON,
};

/** The ring of a tile: hidden from assistive technology, so found by its class. */
function ringOf(tile: HTMLElement): HTMLElement {
  return tile.querySelector(".nt-lesson-ring") as HTMLElement;
}

function card(
  value: ModuleCard,
  props: Partial<Omit<HomeCardProps, "card">> = {},
  language: Language = "en",
) {
  render(
    inLanguage(
      <ul>
        <HomeCard card={value} onSolve={() => {}} onTaskSkill={() => {}} {...props} />
      </ul>,
      language,
    ),
  );
  return screen.getByRole("article", { name: value.title });
}

/** The iPad's window, where a hint hangs beside its cell. */
const IPAD = [1194, 834] as const;

/** A module whose map names its skills, each with the tasks of its pool done; a mark has none. */
const TOLD: ModuleCard = {
  ...MATH,
  skills: {
    ...NONE,
    mastered: 1,
    "time-to-review": 1,
    "in-progress": 1,
    "ready-to-start": 1,
    locked: 1,
    "not-assessed": 1,
  },
  skillDots: [
    {
      tier: 1,
      name: "Foundations",
      dots: [
        { title: "Pairs", status: "mastered", tasks: { done: 5, all: 5 } },
        { title: "Coins", status: "time-to-review", tasks: { done: 7, all: 7 } },
        { title: "Counting gaps", status: "in-progress", tasks: { done: 4, all: 8 } },
      ],
    },
    {
      tier: 2,
      name: "Rules",
      dots: [
        { title: "Halves", status: "ready-to-start", tasks: { done: 0, all: 6 } },
        { title: "Towers", status: "locked", tasks: { done: 0, all: 9 } },
        { title: "A proof", status: "not-assessed" },
      ],
    },
  ],
};
const DOTS = (TOLD.skillDots ?? []).flatMap((tier) => tier.dots);

/** The cells of a card's skills, the button of a skill's hint. */
const skillCells = () => screen.getByRole("button", { name: /^(All the skills|Все навыки): / });
const cellsOf = (squares: HTMLElement) => [...squares.querySelectorAll<HTMLElement>("i[data-n]")];
const topOf = (cell: Element | undefined) => (cell as Element).getBoundingClientRect().top;

/** Where a hint stands against a cell: left of it, right of it, or over it. */
function against(hint: Element, cell: Element): "left" | "right" | "over" {
  const shown = hint.getBoundingClientRect();
  const under = cell.getBoundingClientRect();
  return shown.right <= under.left ? "left" : shown.left >= under.right ? "right" : "over";
}

/**
 * What a hint tells: the skill's title, its state, the state's line, the row of its tasks, their
 * count and the share of the bar filled, in percent; null for a part it has not.
 */
function told(hint: HTMLElement): (string | number | null)[] {
  const text = (part: string) => hint.querySelector(`.nt-hint-${part}`)?.textContent ?? null;
  const bar = hint.querySelector(".nt-hint-bar");
  const fill = bar?.querySelector(".nt-hint-fill");
  return [
    text("title"),
    text("state"),
    text("line"),
    text("count > span"),
    text("done"),
    bar == null || fill == null
      ? null
      : Math.round((fill.getBoundingClientRect().width / bar.getBoundingClientRect().width) * 100),
  ];
}

/** The pointer on each cell in turn, and what the hint then tells of that cell's skill. */
async function toldEach(): Promise<(string | number | null)[][]> {
  const all: (string | number | null)[][] = [];
  for (const [n, cell] of cellsOf(skillCells()).entries()) {
    await userEvent.hover(cell);
    const hint = await screen.findByRole("dialog");
    await vi.waitFor(() => expect(told(hint)[0]).toBe(DOTS[n]?.title));
    all.push(told(hint));
  }
  return all;
}

/** The sizes of a hint's parts, CSS px, the same in the sheet and beside a cell. */
const SIZES = {
  cell: "20px",
  icon: "12px",
  title: "15px",
  state: "13px",
  line: "13px",
  count: "13px",
  bar: "6px",
  gap: "10px",
  beside: "10px",
};

function sizesOf(hint: HTMLElement): typeof SIZES {
  const style = (part: string) => getComputedStyle(hint.querySelector(part) as Element);
  return {
    cell: style(".nt-hint-head .nt-cell").width,
    icon: style(".nt-hint-head .nt-cell-icon").width,
    title: style(".nt-hint-title").fontSize,
    state: style(".nt-hint-state").fontSize,
    line: style(".nt-hint-line").fontSize,
    count: style(".nt-hint-count").fontSize,
    bar: style(".nt-hint-bar").height,
    gap: style(".nt-hint-parts").rowGap,
    beside: style(".nt-hint-head").columnGap,
  };
}

/**
 * What a lesson's hint tells: its title, its state, the state's line, the row of its steps, their
 * count, and its steps, "d" passed, "h" where a begun one opens, "-" ahead.
 */
function toldLesson(hint: HTMLElement): (string | null)[] {
  const text = (part: string) => hint.querySelector(`.nt-hint-${part}`)?.textContent ?? null;
  const steps = [...hint.querySelectorAll(".nt-hint-step")]
    .map((step) =>
      step.hasAttribute("data-done") ? "d" : step.hasAttribute("data-here") ? "h" : "-",
    )
    .join("");
  return [text("title"), text("state"), text("line"), text("count > span"), text("done"), steps];
}

/**
 * Each lesson's square hovered in turn, what its hint tells, beside the square; the pointer goes
 * to `away` between them, which closes it, so that no hint lies over the next square.
 */
async function toldLessons(open: HTMLElement, away: Element): Promise<(string | null)[][]> {
  const all: (string | null)[][] = [];
  for (const cell of open.querySelectorAll("i.nt-cell")) {
    await userEvent.hover(cell);
    const hint = await screen.findByRole("dialog");
    await vi.waitFor(() => expect(against(hint, cell)).not.toBe("over"));
    all.push(toldLesson(hint));
    await userEvent.hover(away);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  }
  return all;
}

/** A module's card with four lessons: passed, begun and next, and two new, by three tiers. */
const FOUR: ModuleCard = {
  ...MATH,
  skillDots: [{ tier: 1, name: "Basics", dots: [] }],
  lesson: {
    ...LESSON,
    lesson: "m/lesson/b",
    passed: 1,
    lessons: 4,
    squares: [
      { lesson: "m/lesson/a", title: "Alpha", state: "passed", tier: 1, step: 1, steps: 3 },
      { lesson: "m/lesson/b", title: "Bravo", state: "begun", tier: 1, step: 2, steps: 4 },
      { lesson: "m/lesson/c", title: "Charlie", state: "new", tier: 2, step: 1, steps: 5 },
      { lesson: "m/lesson/d", title: "Delta", state: "new", tier: 0, step: 1, steps: 2 },
    ],
  },
};

/**
 * A tap at the middle of a cell while its hint is kept: the hint is modal, the page under it out
 * of reach, so the tap lands on the hint's backdrop, at the cell's place.
 */
async function tapOn(hint: HTMLElement, cell: Element) {
  await Promise.all(hint.getAnimations().map((animation) => animation.finished));
  const from = hint.getBoundingClientRect();
  const box = cell.getBoundingClientRect();
  await userEvent.click(hint, {
    position: {
      x: box.left + box.width / 2 - from.left,
      y: box.top + box.height / 2 - from.top,
    },
  });
}

afterEach(() => {
  window.location.hash = "";
});

describe("a module's card on Home", () => {
  it("names the module, its skills and its lesson, and goes on by each of its other buttons", async () => {
    const onSolve = vi.fn();
    const article = card(MATH, { onSolve });
    expect(within(article).getByText("Adaptive")).toBeVisible();
    expect(within(article).getByText("5 of 10 mastered")).toBeVisible();
    expect(
      within(article)
        .getByRole("button", { name: "All the skills: Mastered: 3, Time to review: 2, Locked: 5" })
        .querySelectorAll("i"),
    ).toHaveLength(10);
    const lesson = within(article).getByRole("region", { name: "Lesson" });
    expect(within(lesson).getByText(/^Patterns that grow/)).toHaveAttribute("lang", "en");
    const tasks = within(article).getByRole("region", { name: "Tasks" });
    expect(within(tasks).getByText(/^The tutor picks the skill/)).toBeVisible();
    expect(within(tasks).getByText("As the work goes, by your progress")).toBeVisible();
    await userEvent.click(
      within(tasks).getByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    expect(onSolve).toHaveBeenCalledOnce();
    const map = within(article).getByRole("button", { name: "Skill map" });
    expect(map).toHaveAccessibleDescription("Number puzzles");
    await userEvent.click(map);
    expect(window.location.hash).toBe("#/skill-map/example%2Fnumber-puzzles");
  });

  it("opens its lesson's tile: the ring of the lessons passed, the step, All lessons and Continue", async () => {
    const article = card(MATH);
    const lesson = within(article).getByRole("region", { name: "Lesson" });
    expect(within(lesson).getByText("Lesson · Next")).toBeVisible();
    expect(within(lesson).getByRole("button", { name: "Continue" })).toBeEnabled();
    // The ring of the lessons passed, its share, hidden: its words say how many; and the step of
    // this lesson's open run.
    const ring = ringOf(lesson);
    expect(ring).toHaveAttribute("aria-hidden", "true");
    expect(ring).toHaveTextContent("10%");
    expect(ring.querySelector(".nt-lesson-ring-arc")).not.toBeNull();
    expect(within(lesson).getByText("3 of 30 lessons passed")).toBeVisible();
    expect(within(lesson).getByText("This lesson: step 2 of 5")).toBeVisible();
    expect(within(lesson).getByText("All lessons")).toBeVisible();
    await userEvent.click(
      within(lesson).getByRole("button", { name: "Continue", description: "Patterns that grow" }),
    );
    expect(window.location.hash).toBe("#/lesson");
    await userEvent.click(
      within(lesson).getByRole("button", {
        name: "Lesson · Next Patterns that grow",
        description: "Every lesson of Number puzzles",
      }),
    );
    expect(window.location.hash).toContain("#/lessons/");
  });

  it("shows its lessons in the squares: by tier, the tile's next, and its hint", async () => {
    const article = card(FOUR);
    const choice = within(article).getByRole("group", { name: "What the squares show" });
    const skills = within(choice).getByRole("button", { name: "Skills" });
    expect(skills).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(within(choice).getByRole("button", { name: "Lessons" }));
    expect(skills).toHaveAttribute("aria-pressed", "false");
    expect(article.querySelector(".nt-subject-stat")).toHaveTextContent("1 of 4 lessons passed");
    const open = within(article).getByRole("button", {
      name: "All the lessons: Passed: 1, Begun: 1, Not begun: 2",
    });
    const cells = [...open.querySelectorAll("i.nt-cell")];
    expect(cells.map((cell) => cell.getAttribute("data-state"))).toEqual([
      "lesson-passed",
      "lesson-begun",
      "lesson-new",
      "lesson-new",
    ]);
    expect(cells[1]).toHaveAttribute("data-next");
    // Each tier named by the skill map, or by its number, and the lessons with no tier last.
    expect(
      [...open.querySelectorAll(".nt-cells-name > span:first-child")].map(
        (each) => each.textContent,
      ),
    ).toEqual(["Basics", "Tier 2", expect.any(String)]);
    // The keyboard opens the hint on the tile's lesson.
    open.focus();
    await userEvent.keyboard("{Enter}");
    const next = await screen.findByRole("dialog", { name: "Bravo, Begun · next" });
    expect(toldLesson(next)[0]).toBe("Bravo");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(within(choice).getByRole("button", { name: "Skills" }));
    expect(within(article).queryByRole("button", { name: /^All the lessons/ })).toBeNull();
  });

  it("names a lesson not begun New, by its steps, with no arc while none is passed, and speaks Russian", async () => {
    const article = card({
      ...MATH,
      lesson: { ...LESSON, open: false, step: 1, passed: 0, lessons: 30 },
    });
    const ring = ringOf(within(article).getByRole("region", { name: "Lesson" }));
    expect(ring).toHaveTextContent("0%");
    expect(ring.querySelector(".nt-lesson-ring-arc")).toBeNull();
    expect(within(article).getByText("0 of 30 lessons passed")).toBeVisible();
    expect(within(article).getByText("This lesson: 5 steps")).toBeVisible();
    expect(within(article).getByText("Lesson · New")).toBeVisible();
    expect(within(article).queryByText("Lesson · Next")).toBeNull();
    cleanup();
    render(
      inLanguage(
        <ul>
          <HomeCard card={MATH} onSolve={() => {}} onTaskSkill={() => {}} />
        </ul>,
        "ru",
      ),
    );
    expect(screen.getByText("Пройдено 3 урока из 30")).toBeVisible();
    // The share with its sign against the number, though Intl puts a space between them in Russian.
    expect(ringOf(screen.getByRole("region", { name: "Урок" }))).toHaveTextContent("10%");
    expect(screen.getByText("Этот урок: шаг 2 из 5")).toBeVisible();
    expect(screen.getByText("Урок · Следующий")).toBeVisible();
    expect(screen.getByText("Все уроки")).toBeVisible();
  });

  it("with every lesson passed opens none: All lessons passed, the full ring, no Continue, no cell next", async () => {
    const passed = (FOUR.lesson as LessonTile).squares?.map((square) => ({
      ...square,
      state: "passed" as const,
    }));
    const done: ModuleCard = {
      ...FOUR,
      lesson: {
        ...(FOUR.lesson as LessonTile),
        lesson: "m/lesson/a",
        title: "Alpha",
        open: false,
        done: true,
        passed: 4,
        squares: passed,
      },
    };
    const article = card(done);
    const lesson = within(article).getByRole("region", { name: "Lesson" });
    expect(within(lesson).getByText("Lessons")).toBeVisible();
    expect(within(lesson).getByText("All lessons passed")).toBeVisible();
    expect(within(lesson).queryByText("Alpha")).toBeNull();
    expect(within(lesson).queryByText("Lesson · New")).toBeNull();
    expect(within(lesson).getByText("4 of 4 lessons passed")).toBeVisible();
    expect(within(lesson).getByText("Repeat a lesson from the list")).toBeVisible();
    expect(ringOf(lesson).querySelector(".nt-lesson-ring-tick")).not.toBeNull();
    expect(within(lesson).queryByRole("button", { name: "Continue" })).toBeNull();
    await userEvent.click(within(article).getByRole("button", { name: "Lessons" }));
    const open = within(article).getByRole("button", { name: /^All the lessons/ });
    expect([...open.querySelectorAll("i.nt-cell[data-next]")]).toHaveLength(0);
    await userEvent.click(
      within(lesson).getByRole("button", { name: "Lessons All lessons passed" }),
    );
    expect(window.location.hash).toContain("#/lessons/");
    cleanup();
    render(
      inLanguage(
        <ul>
          <HomeCard card={done} onSolve={() => {}} onTaskSkill={() => {}} />
        </ul>,
        "ru",
      ),
    );
    expect(screen.getByText("Все уроки пройдены")).toBeVisible();
    expect(screen.getByText("Повторить урок можно в списке")).toBeVisible();
  });

  it("names a lesson repeated Repeat, its step, and Continue goes on with it", () => {
    const article = card({ ...MATH, lesson: { ...LESSON, repeat: true } });
    const lesson = within(article).getByRole("region", { name: "Lesson" });
    expect(within(lesson).getByText("Lesson · Repeat")).toBeVisible();
    expect(within(lesson).getByText("This lesson: step 2 of 5")).toBeVisible();
    expect(within(lesson).getByRole("button", { name: "Continue" })).toBeEnabled();
  });

  it("shows its skills in the squares at first, and has no choice of them where its lesson has no squares", async () => {
    const article = card(FOUR);
    const choice = within(article).getByRole("group", { name: "What the squares show" });
    const skills = within(choice).getByRole("button", { name: "Skills", pressed: true });
    expect(skills).toBeVisible();
    // The segment shown is told by its white face, not underlined; the track is as tall as the map.
    expect(getComputedStyle(skills).textDecorationLine).toBe("none");
    expect(getComputedStyle(skills.firstElementChild as Element).backgroundColor).toBe(
      "rgb(255, 255, 255)",
    );
    expect(choice.getBoundingClientRect().height).toBe(
      within(article).getByRole("button", { name: "Skill map" }).getBoundingClientRect().height,
    );
    const lessons = within(choice).getByRole("button", { name: "Lessons", pressed: false });
    expect(lessons).not.toHaveAttribute("aria-disabled");
    expect(within(article).getByRole("button", { name: /^All the skills/ })).toBeVisible();
    cleanup();
    const plain = card(MATH);
    expect(within(plain).queryByRole("group", { name: "What the squares show" })).toBeNull();
    expect(within(plain).getByRole("button", { name: /^All the skills/ })).toBeVisible();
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

  it("rings the tasks solved of the learner's own skill, with how many are left, and every one solved", () => {
    const own = { ...MATH, taskSkill: `${M}/skill/pairs`, tasks: { done: 14, all: 186 } };
    card({ ...own, skillTasks: new Map([["pairs", { done: 2, all: 8 }]]) });
    const tasks = screen.getByRole("region", { name: "Tasks" });
    const ring = ringOf(tasks);
    expect(ring).toHaveTextContent("25%");
    expect(within(tasks).getByText("2 of 8 tasks solved")).toBeVisible();
    // In the greens of the green tile: its track tinted, its arc Solve's, its share the eyebrow's.
    expect(getComputedStyle(ring.querySelector(".nt-lesson-ring-track") as Element).stroke).toBe(
      "rgb(207, 229, 214)",
    );
    expect(getComputedStyle(ring.querySelector(".nt-lesson-ring-arc") as Element).stroke).toBe(
      "rgb(30, 126, 52)",
    );
    expect(getComputedStyle(ring.querySelector("b") as Element).color).toBe("rgb(29, 107, 48)");
    expect(within(tasks).getByText("6 left · on this skill alone")).toBeVisible();
    expect(within(tasks).queryByText("Tasks on this skill alone")).toBeNull();
    cleanup();
    card({ ...own, skillTasks: new Map([["pairs", { done: 8, all: 8 }]]) });
    // All solved: a tick in place of the share.
    expect(screen.getByText("8 of 8 tasks solved")).toBeVisible();
    const whole = ringOf(screen.getByRole("region", { name: "Tasks" }));
    expect(whole.querySelector(".nt-lesson-ring-tick svg")).not.toBeNull();
    expect(whole.querySelector("b")).toBeNull();
    expect(screen.getByText("Every task of the skill solved")).toBeVisible();
    // An own skill with no pool counted keeps its line, the module's count notwithstanding.
    cleanup();
    card({ ...own, skillTasks: new Map() });
    const bare = screen.getByRole("region", { name: "Tasks" });
    expect(ringOf(bare)).toBeNull();
    expect(within(bare).getByText("Tasks on this skill alone")).toBeVisible();
  });

  it("rings the module's tasks solved while the tutor picks, and none on the sheet", () => {
    card({ ...MATH, tasks: { done: 14, all: 186 } });
    const tasks = screen.getByRole("region", { name: "Tasks" });
    const ring = ringOf(tasks);
    expect(ring).toHaveTextContent("7%");
    expect(getComputedStyle(ring.querySelector("b") as Element).fontSize).toBe("11px");
    expect(within(tasks).getByText("14 of 186 tasks solved")).toBeVisible();
    expect(within(tasks).getByText("In the whole module · as the work goes")).toBeVisible();
    expect(within(tasks).queryByText("As the work goes, by your progress")).toBeNull();
    cleanup();
    card({ ...MATH, tasks: { done: 186, all: 186 } });
    expect(screen.getByText("Every task of the module solved")).toBeVisible();
    // A module on the sheet counts its page, not its pool.
    cleanup();
    card({ ...MATH, sheet: true, sheetSolved: [true, false], tasks: { done: 1, all: 2 } });
    const sheet = screen.getByRole("region", { name: "Tasks" });
    expect(ringOf(sheet)).toBeNull();
    expect(within(sheet).getByText("Solved 1 of 2 · next, task 2")).toBeVisible();
  });

  it("keeps a long count out of the ring: 118 of 650 its words alone, its share inside the hole", () => {
    card({ ...MATH, tasks: { done: 118, all: 650 } });
    const tasks = screen.getByRole("region", { name: "Tasks" });
    expect(within(tasks).getByText("118 of 650 tasks solved")).toBeVisible();
    const ring = ringOf(tasks);
    expect(ring).toHaveTextContent("18%");
    expect(ring).not.toHaveTextContent("650");
    // The share's letters inside the ring's hole, 26 of its 36 across.
    const letters = document.createRange();
    letters.selectNodeContents(ring.querySelector("b") as Element);
    const box = ring.getBoundingClientRect();
    const hole = (box.width * 26) / 36;
    const at = letters.getBoundingClientRect();
    expect(at.width).toBeLessThanOrEqual(hole);
    expect(at.left).toBeGreaterThanOrEqual(box.left + (box.width - hole) / 2);
    expect(at.right).toBeLessThanOrEqual(box.right - (box.width - hole) / 2);
  });

  it("says the tasks solved in Russian, by the forms of the number", () => {
    const say = (value: ModuleCard) => {
      cleanup();
      card(value, {}, "ru");
      return screen.getByRole("region", { name: "Задачи" });
    };
    const own = (done: number): ModuleCard => ({
      ...MATH,
      taskSkill: `${M}/skill/pairs`,
      skillTasks: new Map([["pairs", { done, all: 8 }]]),
    });
    let tile = say(own(1));
    expect(within(tile).getByText("Решена 1 задача из 8")).toBeVisible();
    expect(within(tile).getByText("Осталось 7 · только на этот навык")).toBeVisible();
    tile = say(own(2));
    expect(within(tile).getByText("Решено 2 задачи из 8")).toBeVisible();
    tile = say(own(7));
    expect(within(tile).getByText("Осталась 1 · только на этот навык")).toBeVisible();
    tile = say(own(8));
    expect(within(tile).getByText("Все задачи навыка решены")).toBeVisible();
    tile = say({ ...MATH, tasks: { done: 14, all: 186 } });
    expect(within(tile).getByText("Решено 14 задач из 186")).toBeVisible();
    expect(within(tile).getByText("Во всём модуле · по ходу работы")).toBeVisible();
    tile = say({ ...MATH, tasks: { done: 186, all: 186 } });
    expect(within(tile).getByText("Все задачи модуля решены")).toBeVisible();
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
      screen.getByRole("button", { name: "Solve", description: "Number puzzles" }),
    ).toBeVisible();
  });

  it("counts the tasks of a module on the sheet, not its skills", () => {
    const article = card({ ...MATH, sheet: true, sheetSolved: [true, false, false] });
    // Its kind is the fixed set, in yellow, never Adaptive, and its line names no skill mastered.
    const kind = within(article).getByText("Fixed set").closest(".nt-subject-kind") as HTMLElement;
    expect(getComputedStyle(kind).backgroundColor).toBe("rgb(255, 244, 204)");
    expect(within(article).queryByText("Adaptive")).toBeNull();
    expect(within(article).getByText("3 tasks · checked by AI")).toBeVisible();
    expect(within(article).queryByText(/mastered/)).toBeNull();
    // Its squares are tasks, with no choice of skills or lessons.
    expect(within(article).queryByRole("group", { name: "What the squares show" })).toBeNull();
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

  it("selects nothing, by a long press or a drag, and its squares keep no ring once a tap's legend closes", async () => {
    const article = card({ ...MATH, sheet: true, sheetSolved: [true, false, false] });
    expect(getComputedStyle(article.closest("li") as Element).userSelect).toBe("none");
    // Clicks held on the words select none of them.
    await userEvent.tripleClick(within(article).getByText("Number puzzles"));
    expect(document.getSelection()?.toString()).toBe("");
    // A tap on a square opens its legend; closed by a tap, the squares take the focus back unringed.
    const squares = within(article).getByRole("button", { name: "Tasks: 1 solved, 2 not yet" });
    await userEvent.click(squares.querySelectorAll("i")[1] as Element);
    const legend = await screen.findByRole("dialog", { name: "The module's tasks" });
    await userEvent.click(legend.querySelector(".nt-pop-close") as Element);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(squares);
    expect(getComputedStyle(squares).outlineStyle).toBe("none");
  });

  it("draws its kind as a small pill in a target of 44", () => {
    card(MATH);
    const mark = screen.getByRole("button", { name: "Adaptive: what it means" });
    const style = getComputedStyle(mark);
    const height = mark.getBoundingClientRect().height;
    const fill =
      height - Number.parseFloat(style.borderTopWidth) - Number.parseFloat(style.borderBottomWidth);
    expect(height).toBeGreaterThanOrEqual(44);
    expect(fill).toBeLessThanOrEqual(30);
    expect(style.backgroundClip).toBe("padding-box");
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
      [...fixed.querySelectorAll(".nt-kind-cells .nt-cell")].map(
        (i) => getComputedStyle(i).backgroundColor,
      ),
    ).toEqual(["rgb(48, 161, 78)", "rgb(48, 161, 78)", "rgb(229, 229, 234)"]);
    // The pop-over names no number of tasks.
    expect(within(fixed).queryByText(/\d/)).toBeNull();
    await userEvent.click(within(fixed).getByRole("button", { name: "Got it" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("draws a cell a skill by tier, each tier's name and count under its cells", () => {
    card(TOLD);
    const squares = skillCells();
    // A cell a skill, with its state's icon, by tier, each tier's name and its mastered of those
    // with a verdict under its cells, in one line while it fits.
    const cells = squares.querySelector(".nt-cells") as HTMLElement;
    expect(cells.dataset.layout).toBe("line");
    expect([...squares.querySelectorAll(".nt-cells-name")].map((n) => n.textContent)).toEqual([
      "Foundations2/3",
      "Rules0/2",
    ]);
    expect(getComputedStyle(squares.querySelector(".nt-cell") as Element).width).toBe("30px");
    expect(squares.querySelectorAll(".nt-cell svg")).toHaveLength(5);
    // A skill not assessed is white in a frame of 3:1 on white, #8e8e93.
    const unassessed = getComputedStyle(
      squares.querySelector('.nt-cell[data-state="not-assessed"]') as Element,
    );
    expect(unassessed.borderTopColor).toBe(FRAME);
    expect(unassessed.backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("tells the one skill under the pointer in a hint on hover: its cell, title and state, the state's line, its tasks done and their bar, and nothing of the other states", async () => {
    await page.viewport(...IPAD);
    card(TOLD);
    await userEvent.hover(cellsOf(skillCells())[2] as Element);
    const hint = await screen.findByRole("dialog", { name: "Counting gaps, In progress" });
    expect(hint.matches(":modal")).toBe(false);
    expect(told(hint)).toEqual([
      "Counting gaps",
      "In progress",
      "The tutor gives tasks on this skill now",
      "Tasks done",
      "4 of 8",
      50,
    ]);
    // The cell of the skill's state at 20 beside its title, which is in the module's language.
    const cell = hint.querySelector(".nt-hint-head .nt-cell") as HTMLElement;
    expect(cell).toHaveAttribute("data-state", "in-progress");
    expect(hint.querySelector(".nt-hint-title")).toHaveAttribute("lang", "en");
    expect(sizesOf(hint)).toEqual(SIZES);
    expect(hint.offsetWidth).toBe(268);
    const done = getComputedStyle(hint.querySelector(".nt-hint-done") as Element);
    expect(done.fontVariantNumeric).toBe("tabular-nums");
    expect(Number(done.fontWeight)).toBeGreaterThanOrEqual(600);
    expect(getComputedStyle(hint.querySelector(".nt-hint-fill") as Element).backgroundColor).toBe(
      "rgb(48, 161, 78)",
    );
    // No legend of the states, no "Skill map", no "Got it", and where it hangs no "Close".
    expect(within(hint).queryAllByRole("listitem")).toHaveLength(0);
    expect(within(hint).queryAllByRole("button")).toHaveLength(0);
    expect(within(hint).queryAllByRole("heading")).toHaveLength(0);
    expect(hint.textContent).not.toMatch(/Mastered|Locked|Skill map|Got it|Each square/);
    // The skill map opens from its own button in the card's head, as before.
    expect(screen.getByRole("button", { name: "Skill map" })).toBeVisible();
  });

  it("tells the lesson under the pointer beside its square: its state, what it means and its steps passed", async () => {
    await page.viewport(...IPAD);
    const article = card(FOUR);
    const choice = within(article).getByRole("group", { name: "What the squares show" });
    await userEvent.click(within(choice).getByRole("button", { name: "Lessons" }));
    const open = within(article).getByRole("button", { name: /^All the lessons: / });
    const away = within(article).getByRole("heading", { name: "Number puzzles" });
    // Each square hovered tells its lesson beside it: no legend of the states.
    const told = await toldLessons(open, away);
    const sub = (title: string, state: string, line: string, done: string, steps: string) => [
      title,
      state,
      line,
      "Steps passed",
      done,
      steps,
    ];
    expect(told).toEqual([
      sub(
        "Alpha",
        "Passed",
        "Every step of the lesson is behind; the tasks of its skill keep it",
        "3 of 3",
        "ddd",
      ),
      sub(
        "Bravo",
        "Begun · next",
        "It opens at step 2, where it stopped. Continue opens it",
        "1 of 4",
        "dh--",
      ),
      sub("Charlie", "Not begun", "Not opened yet", "0 of 5", "-----"),
      sub("Delta", "Not begun", "Not opened yet", "0 of 2", "--"),
    ]);
    // Named by its lesson and state, with no button: All lessons stays on the tile.
    await userEvent.hover(open.querySelectorAll("i.nt-cell")[3] as Element);
    const last = await screen.findByRole("dialog", { name: "Delta, Not begun" });
    expect(within(last).queryByRole("button", { name: "All lessons" })).toBeNull();
    // The tile's lesson repeated or not begun: "next", and Continue in its line; a passed lesson
    // is next no more, as Continue would only begin it again.
    const repeated = (FOUR.lesson as LessonTile).squares?.map((square) =>
      square.lesson === "m/lesson/a" ? { ...square, repeat: true as const, step: 2 } : square,
    );
    for (const [at, state, line] of [
      [0, "Passed · repeat · next", "Passed. The repeat opens at step 2. Continue opens it"],
      [2, "Not begun · next", "Not opened yet. Continue opens it"],
    ] as const) {
      cleanup();
      const other = card({
        ...FOUR,
        lesson: {
          ...(FOUR.lesson as LessonTile),
          lesson: `m/lesson/${"abcd"[at]}`,
          ...(at === 0 ? { squares: repeated } : {}),
        },
      });
      await userEvent.click(within(other).getByRole("button", { name: "Lessons" }));
      const cells = within(other).getByRole("button", { name: /^All the lessons: / });
      await userEvent.hover(cells.querySelectorAll("i.nt-cell")[at] as Element);
      const hint = await screen.findByRole("dialog");
      expect(toldLesson(hint).slice(1, 3)).toEqual([state, line]);
    }
    // In Russian.
    cleanup();
    const ru = card(FOUR, {}, "ru");
    await userEvent.click(within(ru).getByRole("button", { name: "Уроки" }));
    const shown = within(ru).getByRole("button", { name: /^Все уроки: / });
    expect(
      (await toldLessons(shown, within(ru).getByRole("heading", { name: "Number puzzles" })))[1],
    ).toEqual([
      "Bravo",
      "Начат · следующий",
      "Откроется на шаге 2, где остановка. Его открывает «Продолжить»",
      "Пройдено шагов",
      "1 из 4",
      "dh--",
    ]);
    // Each square hovered in turn, in two languages: some 7 s alone, and Firefox beside the other
    // engines takes twice that.
  }, 30_000);

  it("follows the pointer from cell to cell, each state its line for the one skill, and a mark its title and mark alone", async () => {
    await page.viewport(...IPAD);
    card(TOLD);
    expect(await toldEach()).toEqual([
      [
        "Pairs",
        "Mastered",
        "The learner solves such tasks with confidence",
        "Tasks done",
        "5 of 5",
        100,
      ],
      [
        "Coins",
        "Time to review",
        "Mastered, but not met for a while: the tutor will give a task soon",
        "Tasks done",
        "7 of 7",
        100,
      ],
      [
        "Counting gaps",
        "In progress",
        "The tutor gives tasks on this skill now",
        "Tasks done",
        "4 of 8",
        50,
      ],
      ["Halves", "Ready to start", "The skills it builds on are done", "Tasks done", "0 of 6", 0],
      ["Towers", "Locked", "The skills it builds on come first", "Tasks done", "0 of 9", 0],
      ["A proof", "Not assessed", null, null, null, null],
    ]);
    // It is named by the skill it tells, and is never over that skill's cell.
    const hint = screen.getByRole("dialog", { name: "A proof, Not assessed" });
    expect(against(hint, cellsOf(skillCells())[5] as Element)).not.toBe("over");
    // The pointer off the cells closes it.
    await userEvent.hover(screen.getByRole("heading", { name: "Number puzzles" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("says the lines of the states, the tasks done and their count in Russian", async () => {
    await page.viewport(...IPAD);
    card(TOLD, {}, "ru");
    expect((await toldEach()).map((each) => each.slice(1, 5))).toEqual([
      ["Освоено", "Ученик решает такие задачи уверенно", "Сделано задач", "5 из 5"],
      [
        "Пора повторить",
        "Освоен, но давно не встречался: наставник скоро даст задачу",
        "Сделано задач",
        "7 из 7",
      ],
      ["В работе", "Наставник даёт задачи на этот навык сейчас", "Сделано задач", "4 из 8"],
      ["Можно начинать", "Навыки, на которых он держится, пройдены", "Сделано задач", "0 из 6"],
      ["Ещё закрыт", "Сначала — навыки, на которых он держится", "Сделано задач", "0 из 9"],
      ["Без оценки", null, null, null],
    ]);
    expect(screen.getByRole("dialog", { name: "A proof, Без оценки" })).toBeVisible();
  });

  it("keeps the hint on a click, moves it to another cell tapped, and closes on a tap on its own cell or elsewhere", async () => {
    await page.viewport(...IPAD);
    card(TOLD);
    const cells = cellsOf(skillCells());
    // Hovered first, a click keeps it, modal now.
    await userEvent.hover(cells[0] as Element);
    await screen.findByRole("dialog", { name: "Pairs, Mastered" });
    await userEvent.click(cells[0] as Element);
    await vi.waitFor(() => expect(screen.getByRole("dialog").matches(":modal")).toBe(true));
    const hint = screen.getByRole("dialog", { name: "Pairs, Mastered" });
    // A tap on the next cell, which the hint keeps clear, moves it there, still kept.
    await tapOn(hint, cells[1] as Element);
    await vi.waitFor(() => expect(hint).toHaveAccessibleName("Coins, Time to review"));
    expect(told(hint).slice(0, 2)).toEqual(["Coins", "Time to review"]);
    expect(hint.matches(":modal")).toBe(true);
    await vi.waitFor(() => expect(against(hint, cells[1] as Element)).not.toBe("over"));
    expect(Math.abs(hint.getBoundingClientRect().top - topOf(cells[1]))).toBeLessThanOrEqual(1);
    // A tap on the cell it tells closes it, and the cells take the focus back.
    await tapOn(hint, cells[1] as Element);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(skillCells());
    // A tap opens it kept, and a tap anywhere else closes it.
    await userEvent.click(cells[3] as Element);
    const tapped = await screen.findByRole("dialog", { name: "Halves, Ready to start" });
    expect(tapped.matches(":modal")).toBe(true);
    await userEvent.click(tapped, { position: { x: tapped.offsetWidth / 2, y: 600 } });
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opened from the keyboard, tells the first skill in progress, else the first ready to start, else the first, beside its cell", async () => {
    await page.viewport(...IPAD);
    const dots = DOTS;
    for (const [left, name, at] of [
      [dots, "Counting gaps, In progress", 2],
      [dots.filter((dot) => dot.status !== "in-progress"), "Halves, Ready to start", 2],
      [
        dots.filter((dot) => !["in-progress", "ready-to-start"].includes(dot.status)),
        "Pairs, Mastered",
        0,
      ],
    ] as const) {
      card({ ...TOLD, skillDots: [{ dots: left }] });
      const squares = skillCells();
      squares.focus();
      await userEvent.keyboard("{Enter}");
      const hint = await screen.findByRole("dialog", { name });
      expect(hint.matches(":modal")).toBe(true);
      // The button's name still counts the states.
      expect(squares).toHaveAccessibleName(
        "All the skills: Mastered: 1, Time to review: 1, In progress: 1, Ready to start: 1, Locked: 1, Not assessed: 1",
      );
      const cell = cellsOf(squares)[at] as HTMLElement;
      await vi.waitFor(() => expect(against(hint, cell)).not.toBe("over"));
      expect(Math.abs(hint.getBoundingClientRect().top - topOf(cell))).toBeLessThanOrEqual(1);
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      cleanup();
    }
  });

  it("is the sheet with Close on a phone, which no hover opens, and keeps its sizes at every width", async () => {
    await page.viewport(390, 844);
    card(TOLD);
    const cells = cellsOf(skillCells());
    await userEvent.hover(cells[2] as Element);
    await new Promise((done) => setTimeout(done, TIP_DELAY_MS + 300));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(cells[2] as Element);
    const hint = await screen.findByRole("dialog", { name: "Counting gaps, In progress" });
    expect(hint.matches(":modal")).toBe(true);
    expect(told(hint).slice(3)).toEqual(["Tasks done", "4 of 8", 50]);
    expect(within(hint).getByRole("button", { name: "Close" })).toBeVisible();
    // The widths of a phone, of the sheet's last and the hung hint's first, of the iPad and of a
    // computer: the sheet is as wide as the window, the hung hint 268, and nothing in it changes.
    for (const width of [320, 390, 480, 599, 600, 601, 768, 1024, 1194, 1440, 1920]) {
      await page.viewport(width, 844);
      await vi.waitFor(() =>
        expect(hint.offsetWidth).toBe(width < 600 ? document.documentElement.clientWidth : 268),
      );
      expect(sizesOf(hint), `at ${width}`).toEqual(SIZES);
      expect(told(hint), `at ${width}`).toEqual([
        "Counting gaps",
        "In progress",
        "The tutor gives tasks on this skill now",
        "Tasks done",
        "4 of 8",
        50,
      ]);
    }
    await page.viewport(390, 844);
    await userEvent.click(within(hint).getByRole("button", { name: "Close" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the ring of the tasks and its words inside their tile at every width, the tiles stacked on a phone", async () => {
    card({ ...MATH, tasks: { done: 14, all: 186 } });
    const tasks = screen.getByRole("region", { name: "Tasks" });
    const foot = tasks.querySelector(".nt-way-foot") as HTMLElement;
    for (const width of [320, 390, 599, 600, 768, 1194]) {
      await page.viewport(width, 844);
      const box = tasks.getBoundingClientRect();
      for (const part of foot.querySelectorAll(".nt-lesson-ring, strong, .nt-way-go")) {
        const at = part.getBoundingClientRect();
        expect(at.left, `at ${width}`).toBeGreaterThanOrEqual(box.left);
        expect(at.right, `at ${width}`).toBeLessThanOrEqual(box.right);
      }
      expect(foot.scrollWidth, `at ${width}`).toBeLessThanOrEqual(foot.clientWidth);
    }
    await page.viewport(390, 844);
  });

  it("breaks no word beside a tile's ring at any width, in both languages, Continue under it where it must", async () => {
    // The words of a line, each in the row or rows it is drawn in.
    const broken = (line: Element) => {
      const text = line.firstChild as Text;
      const cut: string[] = [];
      for (const word of text.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map((box) => box.top)).size > 1) cut.push(word[0]);
      }
      return cut;
    };
    for (const language of ["ru", "en"] as const) {
      // Home gives its cards the window less 16 on each side.
      render(
        inLanguage(
          <ul style={{ margin: 0, padding: "0 1rem" }}>
            <HomeCard
              card={{
                ...MATH,
                lesson: { ...LESSON, open: false, step: 1, steps: 6, passed: 6, lessons: 36 },
                tasks: { done: 24, all: 1080 },
              }}
              onSolve={() => {}}
              onTaskSkill={() => {}}
            />
          </ul>,
          language,
        ),
      );
      const lesson = document.querySelector('.nt-way[data-mode="lesson"]') as HTMLElement;
      const under = () => {
        const [ring, go] = [".nt-way-prog", ".nt-way-go"].map((part) =>
          (lesson.querySelector(part) as Element).getBoundingClientRect(),
        );
        return (go as DOMRect).top >= (ring as DOMRect).bottom;
      };
      for (const width of [320, 360, 390, 430, 600, 768, 1180, 1194]) {
        await page.viewport(width, 844);
        for (const line of document.querySelectorAll(".nt-way-prog-words > *")) {
          expect(broken(line), `${language} at ${width}`).toEqual([]);
        }
      }
      // Russian's Continue is the longer, and goes under the ring on a phone.
      await page.viewport(390, 844);
      expect(under(), language).toBe(language === "ru");
      await page.viewport(1180, 820);
      expect(under(), language).toBe(false);
      cleanup();
    }
    await page.viewport(390, 844);
  });

  it("names a card's squares by their states, parted by commas in both languages", () => {
    const counts = { ...NONE, mastered: 3, locked: 2 };
    render(inLanguage(<SkillDots counts={counts} />, "ru"));
    expect(
      screen.getByRole("img", { name: "Все навыки: Освоено: 3, Ещё закрыт: 2" }),
    ).toBeInTheDocument();
    cleanup();
    render(inLanguage(<SkillDots counts={counts} />));
    expect(
      screen.getByRole("img", { name: "All the skills: Mastered: 3, Locked: 2" }),
    ).toBeInTheDocument();
    cleanup();
    card({ ...MATH, skills: counts }, {}, "ru");
    expect(skillCells()).toHaveAccessibleName("Все навыки: Освоено: 3, Ещё закрыт: 2");
  });

  it("tells a cell by its state alone where no map names the module's skills", async () => {
    card(MATH);
    const squares = skillCells();
    squares.focus();
    await userEvent.keyboard("{Enter}");
    // None in progress or ready to start: the first, mastered.
    const hint = await screen.findByRole("dialog", { name: "Mastered" });
    expect(told(hint)).toEqual([
      "Mastered",
      null,
      "The learner solves such tasks with confidence",
      null,
      null,
      null,
    ]);
  });

  it("frames the square of a skill not assessed as its cell, where Subjects counts it", () => {
    render(inLanguage(<SkillDots counts={{ ...NONE, mastered: 1, "not-assessed": 1 }} />));
    const square = getComputedStyle(
      document.querySelector('.nt-dots i[data-state="not-assessed"]') as Element,
    );
    expect(square.borderTopColor).toBe(FRAME);
    expect(square.borderTopWidth).toBe("1px");
  });

  it("hangs its hint beside the cell under the pointer, behind it, never over it", async () => {
    await page.viewport(...IPAD);
    card({
      ...MATH,
      skills: { ...NONE, "ready-to-start": 30 },
      skillDots: [
        {
          tier: 1,
          name: "Foundations",
          dots: Array.from({ length: 30 }, (_, n) => ({
            title: `Skill ${n + 1}`,
            status: "ready-to-start" as const,
          })),
        },
      ],
    });
    const cells = cellsOf(skillCells());
    // In the middle of the line the hint has room on either side.
    await userEvent.hover(cells[14] as Element);
    const legend = await screen.findByRole("dialog", { name: "Skill 15, Ready to start" });
    // Left of the square at first.
    expect(against(legend, cells[14] as Element)).toBe("left");
    // Going right, it stays behind the pointer, at the left.
    for (const n of [15, 16]) {
      await userEvent.hover(cells[n] as Element);
      await vi.waitFor(() => expect(against(legend, cells[n] as Element)).toBe("left"));
    }
    // Going back, it moves to the right, behind the pointer again.
    for (const n of [15, 14, 13]) {
      await userEvent.hover(cells[n] as Element);
      await vi.waitFor(() => expect(against(legend, cells[n] as Element)).toBe("right"));
    }
    // At the right end, where it has no room at the right, at the left.
    await userEvent.hover(cells[29] as Element);
    await vi.waitFor(() => expect(within(legend).getByText("Skill 30")).toBeVisible());
    expect(against(legend, cells[29] as Element)).toBe("left");
    // At the left end, where it has no room at the left, at the right.
    await userEvent.hover(cells[0] as Element);
    await vi.waitFor(() => expect(within(legend).getByText("Skill 1")).toBeVisible());
    expect(against(legend, cells[0] as Element)).toBe("right");
  });

  it("tells its squares of tasks, the next task by the keyboard, the one tapped, and solves", async () => {
    const onSolve = vi.fn();
    card({ ...MATH, sheet: true, sheetSolved: [true, false, false] }, { onSolve });
    const squares = screen.getByRole("button", { name: "Tasks: 1 solved, 2 not yet" });
    // A cell a task, in the page's order: solved with a tick, not yet by its number, the next ringed.
    const cells = [...squares.querySelectorAll<HTMLElement>(".nt-cell")];
    expect(cells.map((cell) => cell.textContent)).toEqual(["", "2", "3"]);
    expect(getComputedStyle(cells[1] as Element).fontStyle).toBe("normal");
    expect(cells[0]?.querySelector("svg")).not.toBeNull();
    expect(cells.map((cell) => cell.hasAttribute("data-next"))).toEqual([false, true, false]);
    expect(getComputedStyle(cells[1] as Element).boxShadow).toContain("rgb(0, 113, 227)");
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
    // In order: its kind is words alone, no button of what it means.
    const article = card({ ...unversioned, sequential: true });
    expect(within(article).getByText("Sequential")).toBeVisible();
    expect(within(article).getByText(/Not available now/)).toBeVisible();
    expect(within(article).queryByRole("button")).toBeNull();
  });
});

describe("the choice on a module's tile, by its map", () => {
  const GRADE_1 = "novatrail/olympiad-tasks-1";
  /** Count objects, then Posts and gaps built on it, then Taking turns built on that. */
  const GRAPH = {
    skills: {
      "count-objects": { title: "Count objects", assessability: "verdict" },
      "posts-and-gaps": {
        title: "Posts and gaps",
        assessability: "verdict",
        prerequisites: ["count-objects"],
      },
      "taking-turns": {
        title: "Taking turns",
        assessability: "verdict",
        prerequisites: ["posts-and-gaps"],
      },
    },
  };
  const TIERS = { "count-objects": 1, "posts-and-gaps": 2, "taking-turns": 3 };
  /** Count objects begun and not mastered, its tasks passed or not. */
  const counted = (tasksPassed: boolean) =>
    countedFrom([{ skill: "count-objects", evidenceCount: 43, tasksPassed }]);
  /** The card of the module by the records of the answer of GetSkillMap. */
  async function countedFrom(
    skills: readonly MessageInitShape<typeof SkillStateSchema>[],
  ): Promise<ModuleCard> {
    const api = {
      progress: {
        getSkillMap: async () =>
          create(GetSkillMapResponseSchema, { packageDigest: D1, skills: [...skills] }),
      },
    } as unknown as Api;
    const views = {
      get: async (_digest: string, kind: string) =>
        kind === "skill-graph" ? { view: GRAPH, skillTiers: TIERS } : undefined,
    } as unknown as OpenViews;
    const got = await countsOfModule(api, views, "p1", GRADE_1);
    if (got === undefined) throw new Error("no map counted");
    return {
      moduleId: GRADE_1,
      digest: D1,
      title: "Olympiad Maths, grade 1",
      language: "en",
      lesson: null,
      skills: got.counts,
      picks: got.picks,
      skillDots: got.dots,
    };
  }
  const openPick = async () => {
    await userEvent.click(
      screen.getByRole("button", { name: /^Tasks/, description: "Choose which tasks to solve" }),
    );
    return within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
  };

  it("offers a skill whose prerequisite has its tasks passed, though not mastered", async () => {
    const onTaskSkill = vi.fn();
    card(await counted(true), { onTaskSkill });
    const pick = await openPick();
    await userEvent.click(pick.getAllByRole("button", { name: "Posts and gaps" })[0] as Element);
    expect(onTaskSkill).toHaveBeenCalledExactlyOnceWith(`${GRADE_1}/skill/posts-and-gaps`);
  });

  it("counts a skill's tasks done by the pool the answer names, and tells no count where it names none", async () => {
    // Count objects with a pool of 8 and 3 of them tried; an older api names no pool of Posts and gaps.
    card(
      await countedFrom([
        {
          skill: "count-objects",
          evidenceCount: 43,
          tasksPassed: true,
          poolTasks: 8,
          solvedTasks: 3,
        },
        { skill: "posts-and-gaps" },
      ]),
    );
    const cells = cellsOf(skillCells());
    await userEvent.click(cells[0] as Element);
    const hint = await screen.findByRole("dialog", { name: "Count objects, In progress" });
    expect(told(hint).slice(3)).toEqual(["Tasks done", "3 of 8", 38]);
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(cells[1] as Element);
    const bare = await screen.findByRole("dialog", { name: "Posts and gaps, Ready to start" });
    expect(told(bare)).toEqual([
      "Posts and gaps",
      "Ready to start",
      "The skills it builds on are done",
      null,
      null,
      null,
    ]);
  });

  it("keeps it shut while its prerequisite's tasks are not passed", async () => {
    card(await counted(false));
    const pick = await openPick();
    expect(
      pick.getByRole("button", { name: "Posts and gaps, locked until the skills it builds on" }),
    ).toBeDisabled();
  });

  describe("a skill the deployment gives the profile no task of", () => {
    /** Posts and gaps with no tasks, Count objects mastered with none either. */
    const noTasks = () =>
      countedFrom([
        { skill: "count-objects", masteryBand: "b2", evidenceCount: 20, noTasks: true },
        { skill: "posts-and-gaps", noTasks: true },
      ]);
    const WHY = "Its tasks need the tutor, not open for this profile yet";

    it("is shut on the tile by an hourglass with why, mastered or not; the skill after it is offered", async () => {
      const onTaskSkill = vi.fn();
      card(await noTasks(), { onTaskSkill });
      const pick = await openPick();
      for (const title of ["Posts and gaps", "Count objects"]) {
        const chip = pick.getByRole("button", {
          name: `${title}, its tasks need the tutor, not open for this profile yet`,
        });
        expect(chip).toBeDisabled();
        expect(chip.querySelector("svg path")?.getAttribute("d")).toBe(
          ICONS["hourglass-empty-outline-rounded"].paths[0],
        );
      }
      // Why, under each tier that has such a skill, and under no other.
      const why = pick.getAllByText(WHY);
      expect(why).toHaveLength(2);
      for (const line of why) expect(line).toBeVisible();
      expect(
        why.map((line) => line.closest("fieldset")?.querySelector("legend")?.textContent),
      ).toEqual(["Tier 1", "Tier 2"]);
      // The tutor suggests neither; Taking turns, after them, is ready to start and offered.
      const suggested = within(pick.getByRole("group", { name: "Suggested" }));
      expect(suggested.getAllByRole("button").map((chip) => chip.textContent)).toEqual([
        "Taking turns",
      ]);
      await userEvent.click(pick.getAllByRole("button", { name: "Taking turns" })[1] as Element);
      expect(onTaskSkill).toHaveBeenCalledExactlyOnceWith(`${GRADE_1}/skill/taking-turns`);
    });

    it("is a grey cell with a ring and an hourglass, whose hint says why, with no count of tasks and no bar", async () => {
      card(await noTasks());
      const squares = skillCells();
      expect(squares).toHaveAccessibleName(
        "All the skills: Mastered: 1, Ready to start: 1, Needs the tutor: 1",
      );
      const square = squares.querySelector('i[data-state="needs-tutor"]') as HTMLElement;
      const style = getComputedStyle(square);
      expect(style.backgroundColor).toBe("rgb(229, 229, 234)");
      expect(style.borderTopColor).toBe("rgb(174, 174, 178)");
      expect(square.querySelector("svg")).not.toBeNull();
      // By tier: Count objects, Posts and gaps, Taking turns, as the map stands them.
      expect(
        [...squares.querySelectorAll(".nt-cell")].map((i) => i.getAttribute("data-state")),
      ).toEqual(["mastered", "needs-tutor", "ready-to-start"]);
      await userEvent.click(square);
      const hint = await screen.findByRole("dialog", { name: "Posts and gaps, Needs the tutor" });
      expect(told(hint)).toEqual(["Posts and gaps", "Needs the tutor", WHY, null, null, null]);
      expect(hint.querySelector(".nt-hint-head .nt-cell")).toHaveAttribute(
        "data-state",
        "needs-tutor",
      );
    });

    it("says there are none yet where no tutor would help, each reason under its own skills", async () => {
      card(
        await countedFrom([
          { skill: "count-objects", noTasks: true, noTasksReason: NoTasksReason.NEEDS_AI },
          { skill: "posts-and-gaps", noTasks: true, noTasksReason: NoTasksReason.NONE_FITS },
        ]),
      );
      expect(skillCells()).toHaveAccessibleName(/Needs the tutor: 1, No tasks yet: 1$/);
      const square = skillCells().querySelector('i[data-state="no-tasks"]') as HTMLElement;
      await userEvent.click(square);
      const hint = await screen.findByRole("dialog", { name: "Posts and gaps, No tasks yet" });
      expect(told(hint).slice(0, 3)).toEqual([
        "Posts and gaps",
        "No tasks yet",
        "No tasks here for this age yet",
      ]);
      await userEvent.keyboard("{Escape}");
      const pick = await openPick();
      const chip = pick.getByRole("button", {
        name: "Posts and gaps, no tasks here for this age yet",
      });
      expect(chip).toBeDisabled();
      const tierOf = (text: string) =>
        pick.getAllByText(text).map((line) => line.closest("fieldset")?.textContent);
      expect(tierOf(WHY)).toEqual([expect.stringContaining("Count objects")]);
      expect(tierOf("No tasks here for this age yet")).toEqual([
        expect.stringContaining("Posts and gaps"),
      ]);
    });

    it("says why under the tile and shuts Solve while it is the learner's own, until another is chosen", async () => {
      const onSolve = vi.fn();
      const onTaskSkill = vi.fn();
      card(
        { ...(await noTasks()), taskSkill: `${GRADE_1}/skill/posts-and-gaps` },
        { onSolve, onTaskSkill },
      );
      const tile = screen.getByRole("region", { name: "Tasks" });
      expect(within(tile).getByText("Posts and gaps")).toBeVisible();
      expect(within(tile).getByText(WHY)).toBeVisible();
      expect(within(tile).getByRole("button", { name: /^Solve/ })).toBeDisabled();
      const pick = await openPick();
      const own = pick.getByRole("button", { name: /^Posts and gaps,/ });
      expect(own).toHaveAttribute("aria-pressed", "false");
      await userEvent.click(pick.getByRole("button", { name: /^The tutor chooses/ }));
      expect(onTaskSkill).toHaveBeenCalledExactlyOnceWith("");
      expect(onSolve).not.toHaveBeenCalled();
    });

    it("says so in Russian", async () => {
      render(
        inLanguage(
          <ul>
            <HomeCard card={await noTasks()} onSolve={() => {}} onTaskSkill={() => {}} />
          </ul>,
          "ru",
        ),
      );
      await userEvent.click(
        screen.getByRole("button", { description: "Выбрать, какие задачи решать" }),
      );
      const pick = within(screen.getByRole("dialog", { name: "Какие задачи решать?" }));
      expect(
        pick.getByRole("button", {
          name: "Posts and gaps: задачи этого навыка читает наставник — для этого профиля он пока недоступен",
        }),
      ).toBeDisabled();
      expect(
        pick.getAllByText(
          "Задачи этого навыка читает наставник — для этого профиля он пока недоступен",
        ),
      ).toHaveLength(2);
    });
  });
});

const COURSE: CourseInfo = {
  courseId: "novatrail/olympiad-tasks",
  version: "1.0.0",
  title: "Olympiad Maths",
  description: "Tasks of olympiads, a module a grade.",
  subject: "mathematics",
  language: "en",
  languages: { explanation: "en", translations: [] },
  evolving: true,
  grades: [1, 2, 3].map((grade) => ({ grade, moduleId: `novatrail/olympiad-tasks-${grade}` })),
};
const GRADE = (grade: number, skills: Partial<SkillCounts>): ModuleCard => ({
  moduleId: `novatrail/olympiad-tasks-${grade}`,
  digest: D1,
  title: `Olympiad Maths, grade ${grade}`,
  language: "en",
  skills: { ...NONE, ...skills },
  lesson: null,
});
const ONE = GRADE(1, { mastered: 14 });
const THREE = GRADE(3, { mastered: 2, "time-to-review": 1, "in-progress": 4, locked: 11 });

function course(frame: Partial<CourseFrame> = {}) {
  const onGrade = vi.fn();
  const value: CourseFrame = {
    course: COURSE,
    grade: 3,
    connected: [
      { grade: 1, card: ONE },
      { grade: 3, card: THREE },
    ],
    offered: [{ grade: 2, moduleId: "novatrail/olympiad-tasks/grade-2" }],
    onGrade,
    ...frame,
  };
  const shown = value.connected.find((each) => each.grade === value.grade)?.card ?? THREE;
  render(
    inLanguage(
      <ul>
        <HomeCard card={shown} course={value} onSolve={() => {}} onTaskSkill={() => {}} />
      </ul>,
    ),
  );
  return { article: screen.getByRole("article", { name: "Olympiad Maths" }), onGrade };
}

describe("a course's card on Home", () => {
  it("shows one grade under the course's title: its pill, its kind, Evolving, its mastered and the grades beside it", () => {
    const { article } = course();
    expect(within(article).getByRole("heading", { name: "Olympiad Maths" })).toHaveAttribute(
      "lang",
      "en",
    );
    expect(
      within(article).getByRole("button", { name: "Grade 3: choose the grade" }),
    ).toBeVisible();
    expect(within(article).getByRole("button", { name: "Adaptive: what it means" })).toBeVisible();
    expect(
      within(article).getByRole("button", {
        name: "Evolving: AI runs this course. What it means",
      }),
    ).toBeVisible();
    // Those to review are mastered too; the other grade connected is counted.
    expect(within(article).getByText("3 of 18 mastered · 1 more grade")).toBeVisible();
    expect(within(article).getByRole("button", { name: /^All the skills/ })).toBeVisible();
    // A grade alone has no line of more grades, and a course AI does not run no mark Evolving.
    cleanup();
    const alone = course({
      course: { ...COURSE, evolving: false },
      connected: [{ grade: 3, card: THREE }],
    }).article;
    expect(within(alone).getByText("3 of 18 mastered")).toBeVisible();
    expect(within(alone).queryByRole("button", { name: /^Evolving/ })).toBeNull();
  });

  it("has neither the tile of a lesson nor the choice of the squares on a grade with no lessons", () => {
    const { article } = course();
    expect(within(article).queryByRole("region", { name: "Lesson" })).toBeNull();
    expect(within(article).queryByRole("group", { name: "What the squares show" })).toBeNull();
    expect(within(article).getByRole("region", { name: "Tasks" })).toBeVisible();
  });

  it("lists the grades connected under its pill, the one shown ticked and the profile's named, and shows another", async () => {
    const { article, onGrade } = course({ profileGrade: 1 });
    await userEvent.click(
      within(article).getByRole("button", { name: "Grade 3: choose the grade" }),
    );
    const grades = await screen.findByRole("dialog", { name: "Grades of Olympiad Maths" });
    const one = within(grades).getByRole("button", { name: /^Grade 1/ });
    const three = within(grades).getByRole("button", { name: /^Grade 3/ });
    expect(within(one).getByText("14 of 14 mastered · your grade")).toBeVisible();
    expect(within(three).getByText("3 of 18 mastered")).toBeVisible();
    expect(three).toHaveAttribute("aria-pressed", "true");
    expect(one).toHaveAttribute("aria-pressed", "false");
    // The grade shown again closes the list and changes nothing.
    await userEvent.click(three);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onGrade).not.toHaveBeenCalled();
    await userEvent.click(
      within(article).getByRole("button", { name: "Grade 3: choose the grade" }),
    );
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: /^Grade 1/ }),
    );
    expect(onGrade).toHaveBeenCalledWith(1);
  });

  it("signs each grade of its list by its module's icon, one not connected dashed, else by its number", async () => {
    const { article } = course({
      connected: [
        { grade: 1, card: ONE },
        { grade: 3, card: { ...THREE, icon: { glyph: "clock", colour: "green" } } },
      ],
      offered: [
        {
          grade: 2,
          moduleId: "novatrail/olympiad-tasks/grade-2",
          icon: { glyph: "die", colour: "orange" },
        },
      ],
    });
    await userEvent.click(
      within(article).getByRole("button", { name: "Grade 3: choose the grade" }),
    );
    const grades = await screen.findByRole("dialog", { name: "Grades of Olympiad Maths" });
    const sign = (name: RegExp) =>
      within(grades).getByRole("button", { name }).querySelector<HTMLElement>(".nt-grade-num");
    expect(sign(/^Grade 1/)?.textContent).toBe("1");
    expect(sign(/^Grade 3/)?.querySelector("svg")).not.toBeNull();
    expect(getComputedStyle(sign(/^Grade 3/) as HTMLElement).color).toBe("rgb(255, 255, 255)");
    const two = sign(/^Grade 2/) as HTMLElement;
    expect(two.getAttribute("aria-hidden")).toBe("true");
    expect(two.querySelector("svg")).not.toBeNull();
    expect(getComputedStyle(two).borderTopStyle).toBe("dashed");
    expect(getComputedStyle(two).borderTopColor).toBe("rgb(179, 95, 0)");
  });

  it("leads from a grade not connected to its Connect in Subjects, and from its link to Subjects", async () => {
    const { article } = course();
    for (const [name, asked] of [
      [/Grade 2/, "novatrail/olympiad-tasks/grade-2"],
      ["Connect grades in Subjects", undefined],
    ] as const) {
      window.location.hash = "";
      await userEvent.click(
        within(article).getByRole("button", { name: "Grade 3: choose the grade" }),
      );
      const grades = await screen.findByRole("dialog", { name: "Grades of Olympiad Maths" });
      await userEvent.click(within(grades).getByRole("button", { name }));
      await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(window.location.hash).toBe("#/subjects");
      expect(connectAsked()).toBe(asked);
    }
    cleanup();
    course({ offered: [] });
    await userEvent.click(screen.getByRole("button", { name: "Grade 3: choose the grade" }));
    const grades = await screen.findByRole("dialog");
    expect(within(grades).queryByText("Not connected")).toBeNull();
    expect(within(grades).getAllByRole("separator")).toHaveLength(1);
  });

  it("explains Evolving in a pop-over, its sparkle in the gradient", async () => {
    const { article } = course();
    const mark = within(article).getByRole("button", {
      name: "Evolving: AI runs this course. What it means",
    });
    expect(getComputedStyle(mark).color).toBe("rgb(91, 47, 176)");
    expect(getComputedStyle(mark).backgroundColor).toBe("rgb(241, 235, 253)");
    const stops = [...mark.querySelectorAll("stop")].map(
      (stop) => getComputedStyle(stop).stopColor,
    );
    expect(stops).toEqual(["rgb(139, 92, 246)", "rgb(47, 123, 246)"]);
    const fill = mark.querySelector("path")?.getAttribute("fill");
    expect(fill).toBe(`url(#${mark.querySelector("linearGradient")?.id})`);
    await userEvent.click(mark);
    const shown = await screen.findByRole("dialog", { name: "Evolving" });
    // Open, the mark keeps its look: no ring around it.
    expect(mark).toHaveAttribute("aria-expanded", "true");
    expect(getComputedStyle(mark).boxShadow).toBe("none");
    for (const line of [
      "AI runs this course, and it changes over time",
      "AI writes the tasks from the idea of each topic",
      "The course changes: its author and AI fix unclear tasks and add new topics",
      "Whether a solution is right, a program checks, not AI",
    ]) {
      expect(within(shown).getByText(line)).toBeVisible();
    }
    // What changed in a grade has no place yet.
    expect(within(shown).queryByText(/What's new/)).toBeNull();
    await userEvent.click(within(shown).getByRole("button", { name: "Got it" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("tells a skill of its grade in the hint of its cell, as a module's card", async () => {
    const { article } = course({
      connected: [{ grade: 3, card: { ...THREE, skillDots: TOLD.skillDots ?? [] } }],
    });
    const squares = within(article).getByRole("button", { name: /^All the skills/ });
    squares.focus();
    await userEvent.keyboard("{Enter}");
    const hint = await screen.findByRole("dialog", { name: "Counting gaps, In progress" });
    expect(told(hint).slice(2)).toEqual([
      "The tutor gives tasks on this skill now",
      "Tasks done",
      "4 of 8",
      50,
    ]);
  });

  it("shows its marks by their icons alone where the row is too narrow for their words", async () => {
    const { article } = course();
    const row = article.querySelector(".nt-subject-name") as HTMLElement;
    const list = article.closest("ul") as HTMLElement;
    const word = (name: RegExp) =>
      within(article).getByRole("button", { name }).querySelector(".nt-kind-word") as HTMLElement;
    list.style.inlineSize = "32rem";
    await vi.waitFor(() => expect(row).toHaveAttribute("data-tight"));
    for (const name of [/^Adaptive/, /^Evolving/]) {
      expect(word(name).getBoundingClientRect().width).toBeLessThanOrEqual(1);
      expect(within(article).getByRole("button", { name })).toBeVisible();
    }
    // The marks stand beside the title, on its line.
    const title = within(article).getByRole("heading", { name: "Olympiad Maths" });
    const mark = within(article).getByRole("button", { name: /^Evolving/ });
    expect(mark.getBoundingClientRect().top).toBeLessThan(title.getBoundingClientRect().bottom);
    // Narrower still, the icons go to the next line together, never one by one. The choice and the
    // map have gone to a row of their own by then, which gives the title its row whole.
    list.style.inlineSize = "26rem";
    await vi.waitFor(() =>
      expect(
        within(article)
          .getByRole("button", { name: /^Adaptive/ })
          .getBoundingClientRect().top,
      ).toBeGreaterThan(title.getBoundingClientRect().bottom - 10),
    );
    const adaptive = within(article).getByRole("button", { name: /^Adaptive/ });
    expect(adaptive.getBoundingClientRect().top).toBe(mark.getBoundingClientRect().top);
    expect(row).toHaveAttribute("data-tight");
    expect(word(/^Evolving/).getBoundingClientRect().width).toBeLessThanOrEqual(1);
    list.style.inlineSize = "60rem";
    await vi.waitFor(() => expect(row).not.toHaveAttribute("data-tight"));
    expect(word(/^Adaptive/).getBoundingClientRect().width).toBeGreaterThan(30);
  });

  it("fills its marks as tall as the pill of its grade, and keeps their icons on the row's gap", async () => {
    const { article } = course();
    const row = article.querySelector(".nt-subject-name") as HTMLElement;
    const list = article.closest("ul") as HTMLElement;
    const pill = within(article).getByRole("button", { name: "Grade 3: choose the grade" });
    const marks = [/^Adaptive/, /^Evolving/].map((name) =>
      within(article).getByRole("button", { name }),
    );
    // The fill is the box inside its transparent edge, which makes up the target of 44.
    const fill = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const edge = (side: string) =>
        Number.parseFloat(style.getPropertyValue(`border-${side}-width`));
      return {
        start: box.left + edge("left"),
        end: box.right - edge("right"),
        height: box.height - edge("top") - edge("bottom"),
      };
    };
    const asTall = () => {
      for (const mark of marks) {
        expect(Math.abs(fill(mark).height - fill(pill).height)).toBeLessThanOrEqual(0.5);
        expect(mark.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      }
    };
    list.style.inlineSize = "60rem";
    await vi.waitFor(() => expect(row).not.toHaveAttribute("data-tight"));
    asTall();
    list.style.inlineSize = "32rem";
    await vi.waitFor(() => expect(row).toHaveAttribute("data-tight"));
    asTall();
    const [adaptive, evolving] = marks as [HTMLElement, HTMLElement];
    const gap = Number.parseFloat(getComputedStyle(adaptive.parentElement as Element).columnGap);
    expect(Math.abs(fill(evolving).start - fill(adaptive).end - gap)).toBeLessThanOrEqual(0.5);
    // Each target is 44 wide and its own to its edges: no neighbour covers any of it.
    for (const mark of marks) {
      const box = mark.getBoundingClientRect();
      expect(box.width).toBeGreaterThanOrEqual(44);
      const middle = box.top + box.height / 2;
      for (const x of [box.left + 0.5, box.right - 0.5]) {
        expect(mark.contains(document.elementFromPoint(x, middle))).toBe(true);
      }
    }
  });

  /** The course's card in a row too narrow for the words of its marks, and the two marks. */
  const tight = async () => {
    const { article } = course();
    const row = article.querySelector(".nt-subject-name") as HTMLElement;
    (article.closest("ul") as HTMLElement).style.inlineSize = "32rem";
    await vi.waitFor(() => expect(row).toHaveAttribute("data-tight"));
    return [/^Adaptive/, /^Evolving/].map((name) =>
      within(article).getByRole("button", { name }),
    ) as [HTMLElement, HTMLElement];
  };

  it("fills each mark shown by its icon alone as a circle", async () => {
    const marks = await tight();
    // The fill is the box inside the transparent edge, and its corner's radius the button's less
    // that edge: a circle is as wide as tall, each radius half of it.
    for (const mark of marks) {
      const style = getComputedStyle(mark);
      const px = (name: string) => Number.parseFloat(style.getPropertyValue(name));
      const box = mark.getBoundingClientRect();
      const width = box.width - px("border-left-width") - px("border-right-width");
      const height = box.height - px("border-top-width") - px("border-bottom-width");
      expect(Math.abs(width - height)).toBeLessThanOrEqual(0.5);
      for (const down of ["top", "bottom"]) {
        for (const across of ["left", "right"]) {
          const [x = 0, y = x] = style
            .getPropertyValue(`border-${down}-${across}-radius`)
            .split(" ")
            .map(Number.parseFloat);
          expect(Math.abs(x - px(`border-${across}-width`) - width / 2)).toBeLessThanOrEqual(0.5);
          expect(Math.abs(y - px(`border-${down}-width`) - height / 2)).toBeLessThanOrEqual(0.5);
        }
      }
    }
  });

  it("moves no mark shown by its icon alone while the pop-over of one is open", async () => {
    const [adaptive, evolving] = await tight();
    // The pop-over of a mark stands in the page between it and the next one. A mark's fill starts
    // inside its transparent edge.
    const places = () =>
      [adaptive, evolving].map(
        (mark) =>
          mark.getBoundingClientRect().left +
          Number.parseFloat(getComputedStyle(mark).borderLeftWidth),
      );
    const before = places();
    await userEvent.hover(adaptive);
    await screen.findByRole("dialog", { name: "Adaptive" });
    expect(places()).toEqual(before);
    await userEvent.click(adaptive);
    await vi.waitFor(() => expect(screen.getByRole("dialog").matches(":modal")).toBe(true));
    expect(places()).toEqual(before);
  });

  it("speaks Russian: the grade, the grades beside it, and Evolving", async () => {
    render(
      inLanguage(
        <ul>
          <HomeCard
            card={THREE}
            course={{
              course: COURSE,
              grade: 3,
              connected: [1, 2, 3, 4, 5].map((grade) => ({ grade, card: { ...THREE } })),
              offered: [],
              onGrade: () => {},
            }}
            onSolve={() => {}}
            onTaskSkill={() => {}}
          />
        </ul>,
        "ru",
      ),
    );
    expect(screen.getByRole("button", { name: "3 класс: выбрать класс" })).toHaveTextContent(
      "3 класс",
    );
    // The course's grade is in English, which its line names after the grades.
    expect(
      screen.getByText("Освоено 3 из 18 · ещё 4 класса · Язык объяснений: английский"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /^Эволюционирует/ })).toHaveTextContent(
      "Эволюционирует",
    );
  });
});
