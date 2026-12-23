import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "../theme/theme.css";
import { inLanguage } from "../test/language.tsx";
import { LessonCells, type LessonTier, SkillCells } from "./SkillCells.tsx";
import type { DotTier, SkillStatus } from "./states.ts";

/** A tier of `n` skills, the first `done` of them mastered and the rest locked. */
const tier = (t: number, name: string, n: number, done: number): DotTier => ({
  tier: t,
  name,
  dots: Array.from({ length: n }, (_, i) => ({
    title: `${name} ${i + 1}`,
    status: (i < done ? "mastered" : "locked") as SkillStatus,
  })),
});

/** Grade 1 as it grows: 10 foundations, 13 rules and 7 hard problems. */
const GRADE_1 = [
  tier(1, "Foundations", 10, 4),
  tier(2, "Rules", 13, 1),
  tier(3, "Hard problems", 7, 0),
];

function cellsIn(width: number, tiers: readonly DotTier[]) {
  const { container } = render(
    inLanguage(
      <div style={{ width: `${width}px` }}>
        <SkillCells tiers={tiers} />
      </div>,
    ),
  );
  const box = container.firstElementChild as HTMLElement;
  return { box, cells: box.querySelector(".nt-cells") as HTMLElement };
}

describe("the cells of a module's skills by tier", () => {
  it("stand in one line while they fit, each tier's name and count under its cells", () => {
    const { cells } = cellsIn(900, [tier(1, "Foundations", 5, 4), tier(2, "Rules", 11, 1)]);
    expect(cells.dataset.layout).toBe("line");
    const [first] = [...cells.querySelectorAll<HTMLElement>(".nt-cells-tier")];
    const name = first?.querySelector(".nt-cells-name") as HTMLElement;
    const row = first?.querySelector(".nt-cells-row") as HTMLElement;
    expect(name.getBoundingClientRect().top).toBeGreaterThan(row.getBoundingClientRect().bottom);
    expect(name).toHaveTextContent("Foundations4/5");
    // "Foundations · 4/5": the dot is the line's own.
    const count = name.querySelector(".nt-cells-count") as Element;
    expect(getComputedStyle(count, "::before").content).toBe('"· "');
  });

  it("take a line a tier where one line does not fit, the names in a column at their start", async () => {
    const { cells } = cellsIn(776, GRADE_1);
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("rows"));
    const names = [...cells.querySelectorAll<HTMLElement>(".nt-cells-name")];
    const rows = [...cells.querySelectorAll<HTMLElement>(".nt-cells-row")];
    // Each tier's cells start after the widest name, level with its own name.
    const starts = rows.map((row) => Math.round(row.getBoundingClientRect().left));
    expect(new Set(starts).size).toBe(1);
    for (const [i, name] of names.entries()) {
      expect(Math.round(name.getBoundingClientRect().top)).toBe(
        Math.round((rows[i] as HTMLElement).getBoundingClientRect().top),
      );
      expect(name.getBoundingClientRect().right).toBeLessThan(starts[0] as number);
    }
    expect(names[1]).toHaveTextContent("Rules1/13");
    // No cell goes past the card's edge: a long tier wraps under itself.
    const right = cells.getBoundingClientRect().right;
    for (const cell of cells.querySelectorAll(".nt-cell")) {
      expect(cell.getBoundingClientRect().right).toBeLessThanOrEqual(right + 0.5);
    }
  });

  it("take their one line back when the card grows, and lose it again when it shrinks", async () => {
    const { box, cells } = cellsIn(600, GRADE_1);
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("rows"));
    box.style.width = "1400px";
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("line"));
    box.style.width = "600px";
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("rows"));
  });

  it("only wrap where no tier names them", () => {
    const { cells } = cellsIn(200, [{ dots: GRADE_1[0]?.dots ?? [] }]);
    expect(cells.dataset.layout).toBe("wrap");
    expect(cells.querySelector(".nt-cells-name")).toBeNull();
    expect(cells.getBoundingClientRect().width).toBeLessThanOrEqual(200);
  });

  it("marks a tier's own name with the language of the module's texts, and a number by none", () => {
    const { container } = render(
      inLanguage(
        <SkillCells
          tiers={[GRADE_1[0] as DotTier, { tier: 2, dots: GRADE_1[1]?.dots ?? [] }]}
          lang="ru"
        />,
      ),
    );
    const names = [...container.querySelectorAll(".nt-cells-name > span:first-child")];
    expect(names.map((name) => name.getAttribute("lang"))).toEqual(["ru", null]);
  });

  it("draws each state's icon, and none for a skill not assessed", () => {
    const states = [
      "mastered",
      "time-to-review",
      "in-progress",
      "ready-to-start",
      "locked",
      "needs-tutor",
      "no-tasks",
      "not-assessed",
    ] as const;
    const { cells } = cellsIn(900, [
      { tier: 1, dots: states.map((status) => ({ title: status, status })) },
    ]);
    const drawn = [...cells.querySelectorAll(".nt-cell")].map(
      (cell) => cell.querySelector("svg") !== null,
    );
    expect(drawn).toEqual([true, true, true, true, true, true, true, false]);
    // A tier the graph does not name goes by its number; its count is of the seven with a verdict.
    expect(cells.querySelector(".nt-cells-name")).toHaveTextContent("Tier 12/7");
  });
});

/** A tier of `n` lessons from place `from`, the first `passed` of them passed and the next begun. */
const lessons = (
  tier: number,
  name: string,
  n: number,
  from: number,
  passed: number,
): LessonTier => ({
  tier,
  name,
  squares: Array.from({ length: n }, (_, i) => ({
    n: from + i,
    square: {
      lesson: `m/lesson/${from + i}`,
      title: `Lesson ${from + i + 1}`,
      state: i < passed ? "passed" : i === passed ? "begun" : "new",
      tier,
      step: 1,
      segments: 4,
    },
  })),
});

function lessonCellsIn(width: number, tiers: readonly LessonTier[], next: number) {
  const { container } = render(
    inLanguage(
      <div style={{ width: `${width}px` }}>
        <LessonCells tiers={tiers} next={next} />
      </div>,
    ),
  );
  const box = container.firstElementChild as HTMLElement;
  return { box, cells: box.querySelector(".nt-cells") as HTMLElement };
}

describe("the squares of a module's lessons by tier", () => {
  it("stand as the skills do, in one line while they fit, the tier's name and count under its squares", () => {
    const { cells } = lessonCellsIn(900, [lessons(1, "Foundations", 1, 0, 0)], 0);
    expect(cells.dataset.layout).toBe("line");
    const name = cells.querySelector(".nt-cells-name") as HTMLElement;
    const row = cells.querySelector(".nt-cells-row") as HTMLElement;
    expect(name.getBoundingClientRect().top).toBeGreaterThan(row.getBoundingClientRect().bottom);
    expect(name).toHaveTextContent("Foundations0/1");
    const count = name.querySelector(".nt-cells-count") as Element;
    expect(getComputedStyle(count, "::before").content).toBe('"· "');
    expect(cells.querySelector(".nt-cell")).toHaveAttribute("data-next");
  });

  it("take a line a tier where one line does not fit, and their one line back when the card grows", async () => {
    const tiers = [
      lessons(1, "Foundations", 10, 0, 6),
      lessons(2, "Rules", 13, 10, 0),
      lessons(3, "Hard problems", 7, 23, 0),
    ];
    const { box, cells } = lessonCellsIn(600, tiers, 6);
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("rows"));
    const starts = [...cells.querySelectorAll(".nt-cells-row")].map((row) =>
      Math.round(row.getBoundingClientRect().left),
    );
    expect(new Set(starts).size).toBe(1);
    box.style.width = "1400px";
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("line"));
  });
});

describe("the line of tiers, measured", () => {
  const thirty = () => [
    lessons(1, "Foundations", 10, 0, 6),
    lessons(2, "Rules", 13, 10, 0),
    lessons(3, "Hard problems", 7, 23, 0),
  ];

  it("is measured once it shows, not while it is hidden", async () => {
    const { container } = render(
      inLanguage(
        <div style={{ width: "600px", display: "none" }}>
          <LessonCells tiers={thirty()} next={6} />
        </div>,
      ),
    );
    const box = container.firstElementChild as HTMLElement;
    const cells = box.querySelector(".nt-cells") as HTMLElement;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    box.style.display = "block";
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("rows"));
  });

  it("is measured anew once a font has loaded, which widens the names", async () => {
    const { cells } = lessonCellsIn(300, [lessons(1, "Foundations", 1, 0, 0)], 0);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(cells.dataset.layout).toBe("line");
    for (const name of cells.querySelectorAll<HTMLElement>(".nt-cells-name")) {
      name.style.letterSpacing = "40px";
    }
    document.fonts.dispatchEvent(new Event("loadingdone"));
    await vi.waitFor(() => expect(cells.dataset.layout).toBe("rows"));
  });
});
