// The module page: its header, facts and blocks as the module has data for them, the module's own
// texts in its language, its shapes while it is read, a failure with a retry, a module with no
// current version, the ways back — the pill and a swipe from the left edge —, and Connect, which
// gives way to Continue with the focus.
import type * as open from "@altnovatrail/spec/formatv0/open";
import { cleanup, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page as browser, userEvent } from "vitest/browser";
import { WORDS } from "../i18n/words.ts";
import { inLanguage } from "../test/language.tsx";
import { expectLoaded, expectLoading } from "../test/loading.ts";
import "../theme/theme.css";
import { ModulePage, type ModulePageProps } from "./ModulePage.tsx";
import type { ModuleCard } from "./modules.ts";
import type { SkillCounts } from "./states.ts";
import type { PageParts, PageRead } from "./useModulePage.ts";

const M = "example/number-puzzles";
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

const MANIFEST = {
  module_format_version: "0.6",
  id: M,
  title: "Олимпиадная математика",
  tagline: "Задачи на смекалку",
  description: ["Первый абзац.", "Второй абзац."],
  subject: "mathematics",
  audience: { age_categories: ["under_13"], grades: [1, 2] },
  version: "1.0.0",
  languages: { explanation: "ru" },
  authors: [{ name: "Ann" }],
  license: "Apache-2.0",
  bands: [
    { id: "easy", title: "Лёгкие" },
    { id: "hard", title: "Трудные" },
  ],
  dependencies: ["core.multiplication-table"],
} as unknown as open.Manifest;

function task(id: string, text: string): open.Task {
  return {
    id,
    statement: [{ text }],
    canvas: { kind: "handwriting" },
    items: [],
  } as unknown as open.Task;
}

const READ: PageParts = {
  manifest: MANIFEST,
  counts: { tasks: 9, bySkill: { gaps: 5, pairs: 4 } },
  graph: {
    view: {
      tiers: ["Разминка"],
      skills: { gaps: { title: "Промежутки" }, pairs: { title: "Пары" } },
    } as unknown as open.SkillGraph,
    skillTiers: { gaps: 1, pairs: 1 },
  },
  techniques: {
    techniques: Object.fromEntries(
      ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З"].map((title) => [title, { title }]),
    ),
  } as unknown as open.Techniques,
  examples: [
    { task: task("t1", "Сколько столбиков?"), bandId: "easy", difficulty: 2, skillIds: ["gaps"] },
  ],
  lessons: 3,
};

const CARD: ModuleCard = {
  moduleId: M,
  digest: D1,
  title: "Олимпиадная математика",
  language: "ru",
  skills: { ...NONE, mastered: 1, "time-to-review": 1 },
  picks: {
    suggested: [],
    tiers: [
      {
        skills: [
          { skill: `${M}/skill/gaps`, title: "Промежутки", status: "time-to-review" },
          { skill: `${M}/skill/pairs`, title: "Пары", status: "mastered" },
        ],
      },
    ],
  },
};

function draw(props: Partial<ModulePageProps> = {}) {
  const on = {
    onBack: vi.fn(),
    onMap: vi.fn(),
    onContinue: vi.fn(),
    onConnect: vi.fn(),
    onDisconnect: vi.fn(),
    onRetry: vi.fn(),
  };
  render(
    inLanguage(
      <ModulePage card={CARD} own page={{ status: "done", read: READ }} {...on} {...props} />,
    ),
  );
  const card = props.card ?? CARD;
  return { on, page: screen.getByRole("region", { name: card.title || card.moduleId }) };
}

/** A module not connected, which Connect connects. */
function Unconnected() {
  const [own, setOwn] = useState(false);
  return (
    <ModulePage
      card={CARD}
      own={own}
      page={{ status: "done", read: READ }}
      onBack={() => {}}
      onMap={() => {}}
      onContinue={() => {}}
      onConnect={() => setOwn(true)}
      onDisconnect={() => {}}
      onRetry={() => {}}
    />
  );
}

afterEach(() => cleanup());

describe("the module page", () => {
  it("shows a connected module whole, its own texts in its language, and goes on by each button", async () => {
    const { on, page } = draw();
    const at = within(page);
    const heading = at.getByRole("heading", { level: 1, name: "Олимпиадная математика" });
    expect(heading).toHaveAttribute("lang", "ru");
    await vi.waitFor(() => expect(document.activeElement).toBe(heading));
    expect(document.title).toContain("Олимпиадная математика");
    expect(at.getByText("Задачи на смекалку")).toHaveAttribute("lang", "ru");
    expect(at.getByText("Mathematics · Grades 1–2 · Russian")).toBeVisible();
    expect(at.getByText("Connected")).toBeVisible();
    expect(at.getByText("Mastered 2 of 2")).toBeVisible();

    const facts = within(at.getByRole("list", { name: "The module in short" }));
    expect(facts.getAllByRole("listitem").map((fact) => fact.textContent)).toEqual([
      "Bands2Лёгкие · Трудные",
      "Skills2in 1 tier",
      "Tasks9difficulty 1–5",
      expect.stringMatching(/^Lessons3/),
      "ForGrades 1–2",
      "LanguageRURussian",
    ]);

    // Six techniques, and the rest behind a chip.
    expect(at.getAllByText(/^[А-З]$/)).toHaveLength(6);
    await userEvent.click(at.getByRole("button", { name: "+2 more" }));
    expect(at.getAllByText(/^[А-З]$/)).toHaveLength(8);
    expect(at.getByText("Второй абзац.")).toHaveAttribute("lang", "ru");

    // An example on its sheet, with its skill, band and difficulty.
    expect(at.getByText("Сколько столбиков?")).toBeVisible();
    const difficulty = at.getByRole("img", { name: "Difficulty 2 of 5" });
    expect(difficulty).toBeVisible();
    // The dots are named by a word beside them, which a screen reader does not say twice.
    const word = difficulty.previousElementSibling;
    expect(word).toHaveTextContent("Difficulty");
    expect(word).toBeVisible();
    expect(word).toHaveAttribute("aria-hidden", "true");
    expect(at.getByText("Лёгкие", { selector: ".nt-mp-ex-words span" })).toBeVisible();

    // The skills by tier, each with its state and count.
    const tier = within(at.getByRole("region", { name: "Разминка" }));
    expect(tier.getByText("Tier 1")).toBeVisible();
    expect(tier.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Пары, Mastered44 tasks",
      "Промежутки, Time to review55 tasks",
    ]);
    expect(at.getByText("The number is the skill’s count of tasks")).toBeVisible();

    expect(at.queryByText("Multiplication table")).toBeNull();
    expect(at.getByText("Apache-2.0")).toHaveAttribute("lang", "en");

    await userEvent.click(at.getByRole("button", { name: "Continue" }));
    expect(on.onContinue).toHaveBeenCalledOnce();
    await userEvent.click(at.getByRole("button", { name: "Skill map" }));
    await userEvent.click(at.getByRole("button", { name: "Open the skill map" }));
    expect(on.onMap).toHaveBeenCalledTimes(2);
    await userEvent.click(at.getByRole("button", { name: "Disconnect the module" }));
    expect(on.onDisconnect).toHaveBeenCalledOnce();
    await userEvent.click(at.getByRole("button", { name: "Subjects" }));
    expect(on.onBack).toHaveBeenCalledOnce();
  });

  it.each(["needs-tutor", "no-tasks"] as const)(
    "shuts Continue while the learner's own skill has no tasks for the profile, as Home's Solve, and says why: %s",
    async (why) => {
      const tiers = [
        {
          skills: [
            {
              skill: `${M}/skill/gaps`,
              title: "Промежутки",
              status: "ready-to-start" as const,
              noTasks: why,
            },
            { skill: `${M}/skill/pairs`, title: "Пары", status: "mastered" as const },
          ],
        },
      ];
      const shut = { ...CARD, taskSkill: `${M}/skill/gaps`, picks: { suggested: [], tiers } };
      const { on, page } = draw({ card: shut });
      const go = within(page).getByRole("button", { name: "Continue" });
      expect(go).toBeDisabled();
      expect(go).toHaveAccessibleDescription(WORDS.en.text(`home.dots-${why}`));
      expect(within(page).getByText(WORDS.en.text(`home.dots-${why}`))).toBeVisible();
      go.click();
      expect(on.onContinue).not.toHaveBeenCalled();
      cleanup();

      // Another skill of the learner's own, or the tutor's choice, goes on.
      const { taskSkill: _, ...tutor } = shut;
      for (const card of [{ ...shut, taskSkill: `${M}/skill/pairs` }, tutor]) {
        const { page: other } = draw({ card });
        const open = within(other).getByRole("button", { name: "Continue" });
        expect(open).toBeEnabled();
        expect(open).not.toHaveAccessibleDescription();
        cleanup();
      }
    },
  );

  it("gives a module not connected no map, no states and no Disconnect, and Connect gives way to Continue", async () => {
    render(inLanguage(<Unconnected />));
    const at = within(screen.getByRole("region", { name: CARD.title }));
    expect(at.queryByRole("button", { name: "Skill map" })).toBeNull();
    expect(at.queryByRole("button", { name: "Open the skill map" })).toBeNull();
    expect(at.queryByRole("button", { name: "Disconnect the module" })).toBeNull();
    expect(at.queryByText(/^Mastered \d/)).toBeNull();
    expect(at.queryByText("Mastered")).toBeNull();
    // The lessons are the package's, the same for every viewer.
    expect(at.getByText("Lessons")).toBeVisible();
    await userEvent.click(at.getByRole("button", { name: "Connect" }));
    const go = at.getByRole("button", { name: "Continue" });
    await vi.waitFor(() => expect(document.activeElement).toBe(go));
  });

  it("leads from the license's name to its text, and names it alone with none to open", async () => {
    const onLicense = vi.fn();
    const { page: shown } = draw({ onLicense });
    await userEvent.click(within(shown).getByRole("button", { name: MANIFEST.license }));
    expect(onLicense).toHaveBeenCalledOnce();
    cleanup();
    const { page: plain } = draw();
    expect(within(plain).queryByRole("button", { name: MANIFEST.license })).toBeNull();
    expect(within(plain).getByText(MANIFEST.license)).toBeVisible();
  });

  it("does not press Connect or Disconnect again while one is under way", async () => {
    // Pressed by the DOM: the browser's driver waits for a button marked disabled.
    const { on, page } = draw({ own: false, pending: true });
    within(page).getByRole("button", { name: "Connect" }).click();
    expect(on.onConnect).not.toHaveBeenCalled();
    cleanup();
    const again = draw({ pending: true });
    within(again.page).getByRole("button", { name: "Disconnect the module" }).click();
    expect(again.on.onDisconnect).not.toHaveBeenCalled();
    cleanup();
    const gone: ModuleCard = { moduleId: "novatrail/gone", title: "novatrail/gone" };
    const last = draw({ card: gone, pending: true, page: { status: "loading" } });
    within(last.page).getByRole("button", { name: "Disconnect the module" }).click();
    expect(last.on.onDisconnect).not.toHaveBeenCalled();
  });

  it("lays its description across the whole width of its block", async () => {
    // On the iPad, where a measure in characters would leave the right of the block empty.
    await browser.viewport(1194, 834);
    try {
      const { page } = draw();
      const paragraph = within(page).getByText("Первый абзац.");
      const block = paragraph.closest("section");
      expect(block).not.toBeNull();
      expect(paragraph.getBoundingClientRect().width).toBeCloseTo(
        (block as HTMLElement).getBoundingClientRect().width,
        0,
      );
    } finally {
      await browser.viewport(414, 896);
    }
  });

  it("lays its examples and tiers as many to a row as fit, each foot and head one line under another", async () => {
    const ids = ["a", "b", "c", "d"];
    const read: PageParts = {
      ...READ,
      counts: { tasks: 12, bySkill: Object.fromEntries(ids.map((id) => [id, 3])) },
      graph: {
        view: {
          tiers: ["Разминка", "Правила", "Трудные задачи", "Олимпиада"],
          skills: Object.fromEntries(ids.map((id, n) => [id, { title: `Навык ${n + 1}` }])),
        } as unknown as open.SkillGraph,
        skillTiers: Object.fromEntries(ids.map((id, n) => [id, n + 1])),
      },
      examples: ids.slice(0, 3).map((id, n) => ({
        task: task(`t${n}`, "Сколько столбиков?"),
        bandId: n === 0 ? "easy" : "hard",
        difficulty: 2,
        skillIds: [id],
      })),
    };
    const columns = (grid: Element) =>
      getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
    // The iPad in landscape, in portrait, and a phone: the examples from 280 px, the tiers from 240.
    for (const [width, height, examples, tiers] of [
      [1194, 834, 3, 4],
      [834, 1194, 2, 2],
      [414, 896, 1, 1],
    ] as const) {
      await browser.viewport(width, height);
      const { page } = draw({ page: { status: "done", read } });
      const exGrid = page.querySelector(".nt-mp-examples") as HTMLElement;
      const tierGrid = page.querySelector(".nt-mp-tiers") as HTMLElement;
      expect([width, columns(exGrid), columns(tierGrid)]).toEqual([width, examples, tiers]);
      // The skill and the band above the difficulty, and a tier's number above its name.
      const foot = exGrid.querySelector(".nt-mp-ex-foot") as HTMLElement;
      const words = (foot.querySelector(".nt-mp-ex-words") as HTMLElement).getBoundingClientRect();
      const difficulty = (
        foot.querySelector(".nt-mp-diff-at") as HTMLElement
      ).getBoundingClientRect();
      expect(difficulty.top).toBeGreaterThanOrEqual(words.bottom);
      const tier = within(tierGrid).getByRole("region", { name: "Трудные задачи" });
      const number = within(tier).getByText("Tier 3").getBoundingClientRect();
      expect(
        within(tier).getByText("Трудные задачи").getBoundingClientRect().top,
      ).toBeGreaterThanOrEqual(number.bottom);
      cleanup();
    }
  });

  it("says by a globe under its line that the module has no translation into the screen's language", () => {
    const { page } = draw();
    const note = page.querySelector(".nt-mp-lang");
    expect(note?.textContent).toBe("Explanation language: Russian · no English translation");
    const translated: PageParts = {
      ...READ,
      manifest: { ...MANIFEST, languages: { explanation: "ru", translations: ["en"] } },
      textLanguage: "en",
    };
    cleanup();
    const other = draw({ page: { status: "done", read: translated } });
    expect(other.page.querySelector(".nt-mp-lang")).toBeNull();
    expect(other.page.querySelector(".nt-mp-line")?.textContent).toMatch(/ · Russian, English$/);
  });

  it("draws no block the module has no data for, and one band as no scale", () => {
    const bare: PageParts = {
      manifest: {
        ...MANIFEST,
        tagline: undefined,
        description: undefined,
        bands: [{ id: "easy", title: "Лёгкие" }],
      } as unknown as open.Manifest,
      examples: [{ task: task("t1", "Сколько?"), bandId: "easy", difficulty: 1, skillIds: [] }],
    };
    const { page } = draw({ own: false, page: { status: "done", read: bare } });
    const at = within(page);
    expect(at.queryByRole("heading", { name: "About the module" })).toBeNull();
    expect(at.queryByRole("heading", { name: /skills/i })).toBeNull();
    expect(at.queryByText("Bands")).toBeNull();
    expect(at.queryByText("Лёгкие")).toBeNull();
    expect(at.getByRole("heading", { name: "Example tasks" })).toBeVisible();
    expect(at.getByRole("heading", { name: "Information" })).toBeVisible();
  });

  it("gives a module on the sheet its tile of a course's grade, its progress in tasks, and no map", () => {
    const sheet: ModuleCard = { ...CARD, sheet: true, sheetSolved: [true, false] };
    const { page } = draw({ card: sheet, grade: { courseId: "novatrail/olympiad", grade: 2 } });
    const at = within(page);
    expect(page.querySelector(".nt-mp-tile")?.getAttribute("data-glyph")).toBe("2");
    expect(at.getByText("Solved 1 of 2")).toBeVisible();
    expect(at.queryByRole("button", { name: "Skill map" })).toBeNull();
    expect(at.queryByText("Mastered")).toBeNull();
  });

  it("stands as shapes while it is read, and says a failure with a retry", async () => {
    const { page } = draw({ page: { status: "loading" } });
    expectLoading(page, 3);
    expect(within(page).getByRole("heading", { level: 1, hidden: true })).toBeTruthy();
    cleanup();
    const failed: PageRead = { status: "failed", failure: { kind: "offline" } };
    const { on, page: again } = draw({ page: failed });
    expectLoaded(again);
    expect(within(again).getByRole("alert")).toBeVisible();
    await userEvent.click(within(again).getByRole("button", { name: "Try again" }));
    expect(on.onRetry).toHaveBeenCalledOnce();
  });

  it("stands as shapes, named by the ID, while the module's card has not come", () => {
    const { page } = draw({
      card: { moduleId: M, title: "" },
      page: { status: "loading" },
      reading: true,
    });
    expect(screen.getByRole("region", { name: M })).toBe(page);
    expectLoading(page, 3);
    expect(within(page).queryByText("Not available now")).toBeNull();
  });

  it("says a picture of an example by its words where the package's media are not there", () => {
    const pictured: PageParts = {
      ...READ,
      examples: [
        {
          task: {
            ...task("p1", ""),
            statement: [{ picture: "rows.png", alt: "Три ряда точек" }],
          } as unknown as open.Task,
          bandId: "easy",
          difficulty: 1,
          skillIds: [],
        },
      ],
    };
    const { page } = draw({ page: { status: "done", read: pictured } });
    expect(within(page).getByText("Три ряда точек")).toBeVisible();
  });

  it("names a module with no current version, and disconnects a connected one", async () => {
    const gone: ModuleCard = { moduleId: "novatrail/gone", title: "novatrail/gone" };
    const { on, page } = draw({ card: gone, page: { status: "loading" } });
    expectLoaded(page);
    expect(within(page).getByText("Not available now")).toBeVisible();
    await userEvent.click(within(page).getByRole("button", { name: "Disconnect the module" }));
    expect(on.onDisconnect).toHaveBeenCalledOnce();
    cleanup();
    const other = draw({ card: gone, own: false, page: { status: "loading" } });
    expect(within(other.page).queryByRole("button", { name: "Disconnect the module" })).toBeNull();
  });

  it("goes back by a swipe from the left edge, and by no other", async () => {
    const { on, page } = draw();
    const left = page.getBoundingClientRect().left;
    const swipe = (from: number, to: number) => {
      page.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: left + from }));
      page.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: left + to }));
    };
    swipe(200, 400);
    swipe(8, 40);
    page.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: left + 8 }));
    page.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
    page.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: left + 200 }));
    expect(on.onBack).not.toHaveBeenCalled();
    swipe(8, 120);
    expect(on.onBack).toHaveBeenCalledOnce();
  });
});
