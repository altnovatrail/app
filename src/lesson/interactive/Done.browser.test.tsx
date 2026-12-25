// The lesson's end, bare where the module gives none of its optional parts — no description or
// language, and a technique with no picture, as a package of a format before 0.7 may give one —;
// the module's box behind Techniques, empty, bare and with its pictures; and the grown-up's card
// with and without the class's signals, the memo and the drawing's picture, and its skeletons while
// they are read.
import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Packages } from "../../packages/PackagesContext.tsx";
import { PackagesProvider } from "../../packages/PackagesContext.tsx";
import { inLanguage } from "../../test/language.tsx";
import "../../theme/theme.css";
import { SIGNS, SIGNS_CLASSES, SIGNS_MEMO, SIGNS_TECHNIQUES } from "../../test/lesson.ts";
import { ForAdult, TechniquesPop, WalkEnd } from "./Done.tsx";
import { stagesOf, stopsOf } from "./walk.ts";

const media: Media = () => Promise.reject(new Error("no files"));

/** A technique of a package before format 0.7: its title alone, and no picture. */
const bare = (title: string, more: Partial<open.Technique> = {}) =>
  ({ title, ...more }) as unknown as open.Technique;

describe("the end of a lesson with a tall picture", () => {
  afterEach(async () => {
    await page.viewport(1194, 834);
  });

  const TALL = { width: 240, height: 210 };
  const drawn: Media = () =>
    Promise.resolve(
      new Blob(
        [
          `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="210"><rect width="240" height="210" fill="navy"/></svg>`,
        ],
        { type: "image/svg+xml" },
      ),
    );
  const boxOf = (part: string) =>
    (document.querySelector(part) as HTMLElement).getBoundingClientRect();

  /** The end on the lesson's screen, with a line at its foot where one is given. */
  async function end(language: "en" | "ru", foot = "") {
    render(
      inLanguage(
        <main className="nt-task-screen" style={{ margin: 0 }}>
          <div className="nt-top" />
          <WalkEnd
            stages={stagesOf(stopsOf(SIGNS))}
            technique={{
              title: "Записывай каждый ход",
              description:
                "После каждого хода записывай, сколько у каждого кувшина или ребёнка, — строка на ход. Если такая строка уже была, попробуй другой ход.",
              picture: { picture: "tall.png", alt: "A list of moves.", ...TALL },
            }}
            reading={false}
            language="ru"
            media={drawn}
            onHome={() => undefined}
          />
          <div className="nt-task-foot">
            <p className="nt-error">{foot}</p>
          </div>
        </main>,
        language,
      ),
    );
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLImageElement>(".nt-walk-end-pic > img")?.complete).toBe(
        true,
      ),
    );
  }

  it.each([
    ["ru", 390, 844],
    ["en", 390, 844],
    ["ru", 1180, 820],
    ["en", 1180, 820],
    ["ru", 1024, 768],
  ] as const)(
    "shows it whole with Back to Home under it, nothing to scroll: %s, %i by %i",
    async (language, width, height) => {
      await page.viewport(width, height);
      await end(language);
      const whole = document.querySelector(".nt-walk-end") as HTMLElement;
      expect(whole.scrollHeight).toBe(whole.clientHeight);
      const [front, home] = [boxOf(".nt-walk-end-front"), boxOf(".nt-walk-end-home")];
      expect(home.top).toBeGreaterThanOrEqual(front.bottom + 19);
      expect(home.bottom).toBeLessThanOrEqual(height - 15);
      // The gaps give way before the picture: it keeps most of the card's width.
      const picture = document.querySelector(".nt-walk-end-pic") as HTMLElement;
      const drawnWide = (picture.clientHeight * TALL.width) / TALL.height;
      expect(drawnWide).toBeGreaterThan(picture.clientWidth * 0.6);
    },
  );

  it("keeps Back to Home at the foot of a window too short for it all, which scrolls under it", async () => {
    await page.viewport(320, 568);
    await end("ru");
    const whole = document.querySelector(".nt-walk-end") as HTMLElement;
    expect(whole.scrollHeight).toBeGreaterThan(whole.clientHeight);
    expect(Math.round(boxOf(".nt-walk-end-home").bottom)).toBe(568 - 16);
    // The picture is drawn smaller, whole, never cut.
    const image = document.querySelector(".nt-walk-end-pic > img") as HTMLImageElement;
    expect(getComputedStyle(image).objectFit).toBe("contain");
    expect(image.clientHeight).toBe(112);
    whole.scrollTop = whole.scrollHeight;
    await vi.waitFor(() =>
      expect(boxOf(".nt-walk-end-front").bottom).toBeLessThan(boxOf(".nt-walk-end-home").top),
    );
    expect(Math.round(boxOf(".nt-walk-end-home").bottom)).toBe(568 - 16);
  });

  it("stands Back to Home over a line at the screen's foot", async () => {
    await page.viewport(390, 664);
    await end("ru", "Ответ не сохранён");
    expect(boxOf(".nt-walk-end-home").bottom).toBeLessThanOrEqual(boxOf(".nt-error").top);
  });

  it("changes nowhere in a step as the window grows", async () => {
    await page.viewport(390, 844);
    await end("ru");
    // From a phone to an iPad, and down in height: no two windows 8 px apart differ by a jump.
    const sizes = [
      ...Array.from({ length: 12 }, (_, i) => [560 + i * 8, 844] as const),
      ...Array.from({ length: 30 }, (_, i) => [1180, 560 + i * 8] as const),
    ];
    let before: { readonly at: readonly [number, number]; readonly picture: number } | undefined;
    for (const [width, height] of sizes) {
      await page.viewport(width, height);
      const picture = (document.querySelector(".nt-walk-end-pic") as HTMLElement).clientHeight;
      if (before !== undefined && (before.at[0] === width || before.at[1] === height)) {
        expect(Math.abs(picture - before.picture), `${width} by ${height}`).toBeLessThanOrEqual(9);
      }
      before = { at: [width, height], picture };
    }
  });
});

describe("the end of a lesson by stages, bare", () => {
  it("says the box is empty where no lesson passed gave a technique", async () => {
    render(
      inLanguage(
        <TechniquesPop box={[]} module="Olympiad Maths" language={undefined} digest={undefined} />,
      ),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Techniques 0 in the box of Olympiad Maths" }),
    );
    const box = await screen.findByRole("dialog", { name: "Techniques" });
    expect(within(box).queryByRole("listitem")).toBeNull();
    expect(within(box).getByText("Olympiad Maths · 0 techniques")).toBeVisible();
    expect(
      within(box).getByText("No techniques yet: each lesson passed puts its technique in the box."),
    ).toBeVisible();
  });

  it("ends with a bare technique: its title and the box's front with no words of its own, and Home", async () => {
    let home = 0;
    render(
      inLanguage(
        <WalkEnd
          stages={stagesOf(stopsOf(SIGNS))}
          technique={bare("Count")}
          reading={false}
          language={undefined}
          media={media}
          onHome={() => home++}
        />,
      ),
    );
    // The panel whose button ended the lesson is gone: the heading has the focus.
    expect(screen.getByRole("heading", { level: 2, name: "Lesson complete" })).toHaveFocus();
    expect(screen.getByText("Count")).not.toHaveAttribute("lang");
    expect(screen.getByText("In your box of techniques")).toBeVisible();
    expect(document.querySelectorAll(".nt-walk-end-front > p")).toHaveLength(1);
    expect(document.querySelector(".nt-technique-pic")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Back to Home" }));
    expect(home).toBe(1);
  });

  it("ends with no box where the lesson names no technique of the catalog", () => {
    render(
      inLanguage(
        <WalkEnd
          stages={stagesOf(stopsOf(SIGNS))}
          technique={undefined}
          reading={false}
          language="en"
          media={media}
          onHome={() => undefined}
        />,
      ),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    expect(screen.queryByText("In your box of techniques")).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Home" })).toBeVisible();
  });

  it("ends with the box a skeleton while the technique is read", () => {
    render(
      inLanguage(
        <WalkEnd
          stages={stagesOf(stopsOf(SIGNS))}
          technique={undefined}
          reading
          language="en"
          media={media}
          onHome={() => undefined}
        />,
      ),
    );
    const box = document.querySelector(".nt-walk-end-box");
    expect(box).toHaveAttribute("aria-hidden", "true");
    expect(box?.querySelectorAll(".nt-sk")).toHaveLength(4);
    expect(screen.queryByText("In your box of techniques")).toBeNull();
  });

  it("ends with the technique's words and picture in the module's language", () => {
    const technique = SIGNS_TECHNIQUES.techniques["mark-off"] as open.Technique;
    render(
      inLanguage(
        <WalkEnd
          stages={stagesOf(stopsOf(SIGNS))}
          technique={technique}
          reading={false}
          language="en"
          media={media}
          onHome={() => undefined}
        />,
      ),
    );
    expect(screen.getByText("Tick them off")).toHaveAttribute("lang", "en");
    expect(screen.getByText(/^Tick or cross out each thing/)).toHaveAttribute("lang", "en");
    expect(document.querySelector(".nt-walk-end-pic")).not.toBeNull();
  });

  it("gives the box's techniques, none new, bare and with their pictures in the module's language", async () => {
    const box = [
      { id: "count", technique: bare("Count"), from: SIGNS.title },
      { id: "swap", technique: bare("Swap it"), from: "Which is heavier" },
    ];
    const { unmount } = render(
      inLanguage(
        <PackagesProvider value={{} as Packages}>
          <TechniquesPop
            box={box}
            module="Olympiad Maths"
            language={undefined}
            digest={undefined}
          />
        </PackagesProvider>,
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: /^Techniques 2 in the box/ }));
    const pop = await screen.findByRole("dialog", { name: "Techniques" });
    const [first, second] = within(pop).getAllByRole("listitem");
    expect(first?.textContent).toBe(`Countfrom the lesson ${SIGNS.title}`);
    expect(second?.textContent).toBe("Swap itfrom the lesson Which is heavier");
    expect(pop.querySelector(".nt-technique-pic")).toBeNull();
    expect(within(pop).queryByText("new")).toBeNull();
    unmount();
    const asked: string[] = [];
    const packages = {
      files: {
        media: (digest: string) => (path: string) => {
          asked.push(`${digest} ${path}`);
          return Promise.reject(new Error("no files"));
        },
      },
    } as unknown as Packages;
    render(
      inLanguage(
        <PackagesProvider value={packages}>
          <TechniquesPop
            box={[
              {
                id: "mark-off",
                technique: SIGNS_TECHNIQUES.techniques["mark-off"] as open.Technique,
                from: SIGNS.title,
              },
            ]}
            module="Olympiad Maths"
            language="en"
            digest="sha256:1"
          />
        </PackagesProvider>,
      ),
    );
    // The pictures are read only once the box is open.
    expect(asked).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: /^Techniques 1 in the box/ }));
    const named = await screen.findByRole("dialog", { name: "Techniques" });
    expect(within(named).getByText("Olympiad Maths · 1 technique")).toBeVisible();
    expect(within(named).getByText(/^Tick or cross out each thing/)).toHaveAttribute("lang", "en");
    await expect.poll(() => asked).toHaveLength(1);
    expect(named.querySelector(".nt-technique-pic-alt")).not.toBeNull();
  });

  it("gives the grown-up's card with and without the class's signals, the memo and the drawing's picture", async () => {
    const adult = SIGNS.for_adult as open.ForAdult;
    const { unmount } = render(
      inLanguage(
        <ForAdult
          lesson={SIGNS}
          adult={adult}
          kind={undefined}
          memo={undefined}
          reading={false}
          language={undefined}
          media={media}
        />,
      ),
    );
    // Opened in the place of the stages, its heading takes the focus.
    expect(screen.getByRole("heading", { level: 2, name: /^For the grown-up/ })).toHaveFocus();
    expect(screen.queryByText("How to spot such a task")).toBeNull();
    expect(screen.queryByRole("button", { name: /The memo/ })).toBeNull();
    // How to draw it on paper: its words alone where the lesson gives no picture.
    expect(document.querySelector(".nt-adult-pic")).toBeNull();
    unmount();
    const drawing = {
      picture: "drawing.png",
      alt: "A table: the cards down the side, the signs on top",
      width: 320,
      height: 160,
    } as open.Picture;
    const asked: string[] = [];
    render(
      inLanguage(
        <ForAdult
          lesson={SIGNS}
          adult={{ ...adult, drawing: { ...adult.drawing, picture: drawing } }}
          kind={SIGNS_CLASSES.classes["find-by-signs"]}
          memo={SIGNS_MEMO}
          reading={false}
          language="en"
          media={async (path) => {
            asked.push(path);
            return new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
          }}
        />,
      ),
    );
    // The lesson's title in the module's language, the words around it in the screen's.
    const sub = document.querySelector(".nt-pop-walk-sub") as HTMLElement;
    expect(sub).toHaveTextContent(`${SIGNS.title} · a 2-minute read`);
    expect(sub).not.toHaveAttribute("lang");
    expect(within(sub).getByText(SIGNS.title)).toHaveAttribute("lang", "en");
    // Its picture under the words, from the package's files, in the module's language, at the
    // width the format gives it.
    const pic = document.querySelector(".nt-adult-pic") as HTMLElement;
    expect(pic).toHaveAttribute("lang", "en");
    const img = await within(pic).findByRole("img", {
      name: "A table: the cards down the side, the signs on top",
    });
    expect(img.getAttribute("src")).toMatch(/^blob:/);
    expect(asked).toEqual(["drawing.png"]);
    expect(pic.getBoundingClientRect().width).toBe(320);
    expect(screen.getByText("How to spot such a task")).toBeVisible();
    expect(screen.getByText("several signs at once")).toBeVisible();
    expect(screen.getByText("One sign checked — “Horns, yes. And the hat?”")).toBeVisible();
    const memo = screen.getByRole("button", { name: "The memo: how to help with any task ›" });
    await userEvent.click(memo);
    expect(memo).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Sit beside the child/)).toBeVisible();
  });

  it("holds the class's signals and the memo in skeletons while they are read", () => {
    render(
      inLanguage(
        <ForAdult
          lesson={SIGNS}
          adult={SIGNS.for_adult as open.ForAdult}
          kind={SIGNS_CLASSES.classes["find-by-signs"]}
          memo={SIGNS_MEMO}
          reading
          language="en"
          media={media}
        />,
      ),
    );
    expect(screen.getByText("Today’s idea")).toBeVisible();
    expect(screen.queryByText("How to spot such a task")).toBeNull();
    expect(screen.queryByRole("button", { name: /The memo/ })).toBeNull();
    expect(document.querySelectorAll(".nt-sk")).toHaveLength(3);
  });
});
