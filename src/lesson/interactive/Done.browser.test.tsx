// The technique's card and the lesson's end, bare where the module gives none of their optional
// parts — no description, class, example or language, and a technique with no picture, as a package
// of a format before 0.7 may give one —; and the two pop-overs: the box with and without the
// module's title, and the grown-up's card with and without
// the class's signals and the memo.
import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { inLanguage } from "../../test/language.tsx";
import { SIGNS, SIGNS_CLASSES, SIGNS_MEMO, SIGNS_TECHNIQUES } from "../../test/lesson.ts";
import { GrownUpPop, TechniqueCard, TechniquesPop, WalkEnd } from "./Done.tsx";
import { stagesOf, stopsOf } from "./walk.ts";

const media: Media = () => Promise.reject(new Error("no files"));

/** A technique of a package before format 0.7: its title alone, and no picture. */
const bare = (title: string, more: Partial<open.Technique> = {}) =>
  ({ title, ...more }) as unknown as open.Technique;

describe("the end of a lesson by stages, bare", () => {
  it("shows a technique by its title alone", () => {
    render(
      inLanguage(
        <TechniqueCard
          technique={bare("Count")}
          kind={undefined}
          count={1}
          language={undefined}
          media={media}
        />,
      ),
    );
    expect(screen.getByRole("heading", { level: 2, name: "Count" })).not.toHaveAttribute("lang");
    expect(screen.getByText("1 in your box now")).toBeVisible();
    expect(screen.queryByText("When it helps")).toBeNull();
    expect(screen.queryByText("Example")).toBeNull();
    expect(document.querySelector(".nt-technique-pic")).toBeNull();
  });

  it("holds the box's count and its techniques in skeletons while the lessons passed come", async () => {
    render(
      inLanguage(
        <TechniqueCard
          technique={bare("Count")}
          kind={undefined}
          count={undefined}
          language={undefined}
          media={media}
        />,
      ),
    );
    expect(screen.queryByText(/in your box now/)).toBeNull();
    expect(document.querySelector(".nt-technique-head .nt-sk")).not.toBeNull();
    render(
      inLanguage(
        <TechniquesPop
          box={undefined}
          module="Olympiad Maths"
          language={undefined}
          media={media}
        />,
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Techniques" }));
    const box = await screen.findByRole("dialog", { name: "Techniques" });
    expect(within(box).queryByRole("listitem")).toBeNull();
    expect(within(box).queryByText(/techniques?$/)).toBeNull();
    expect(box.querySelector(".nt-sk")).not.toBeNull();
  });

  it("gives a technique's example where the catalog has one", () => {
    render(
      inLanguage(
        <TechniqueCard
          technique={bare("Count", { example: "Three legs, not four." })}
          kind={undefined}
          count={3}
          language="en"
          media={media}
        />,
      ),
    );
    expect(screen.getByText("Example")).toBeVisible();
    expect(screen.getByText("Three legs, not four.")).toHaveAttribute("lang", "en");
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

  it("gives the box's techniques, this lesson's new, with and without the module's title", async () => {
    const box = [
      { id: "count", technique: bare("Count"), from: SIGNS.title, fresh: true },
      { id: "swap", technique: bare("Swap it"), from: "Which is heavier", fresh: false },
    ];
    const { unmount } = render(
      inLanguage(<TechniquesPop box={box} module={undefined} language={undefined} media={media} />),
    );
    await userEvent.click(screen.getByRole("button", { name: "Techniques" }));
    const pop = await screen.findByRole("dialog", { name: "Techniques" });
    const [fresh, passed] = within(pop).getAllByRole("listitem");
    expect(fresh?.textContent).toBe(`Countnewfrom the lesson ${SIGNS.title} · today`);
    expect(passed?.textContent).toBe("Swap itfrom the lesson Which is heavier");
    expect(pop.querySelector(".nt-technique-pic")).toBeNull();
    expect(within(pop).queryByText(/techniques$/)).toBeNull();
    unmount();
    render(
      inLanguage(
        <TechniquesPop
          box={[
            {
              id: "mark-off",
              technique: SIGNS_TECHNIQUES.techniques["mark-off"] as open.Technique,
              from: SIGNS.title,
              fresh: true,
            },
            ...box.slice(1),
          ]}
          module="Olympiad Maths"
          language="en"
          media={media}
        />,
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Techniques" }));
    const named = await screen.findByRole("dialog", { name: "Techniques" });
    expect(within(named).getByText("Olympiad Maths · 2 techniques")).toBeVisible();
    expect(within(named).getByText(/^Tick or cross out each thing/)).toHaveAttribute("lang", "en");
  });

  it("gives the grown-up's card with and without the class's signals and the memo", async () => {
    const adult = SIGNS.for_adult as open.ForAdult;
    const { unmount } = render(
      inLanguage(
        <GrownUpPop
          lesson={SIGNS}
          adult={adult}
          kind={undefined}
          memo={undefined}
          language={undefined}
          media={media}
        />,
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "For the grown-up" }));
    const plain = await screen.findByRole("dialog", { name: "For the grown-up" });
    expect(within(plain).queryByText("How to spot such a task")).toBeNull();
    expect(within(plain).queryByRole("button", { name: /The memo/ })).toBeNull();
    unmount();
    render(
      inLanguage(
        <GrownUpPop
          lesson={SIGNS}
          adult={adult}
          kind={SIGNS_CLASSES.classes["find-by-signs"]}
          memo={SIGNS_MEMO}
          language="en"
          media={media}
        />,
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "For the grown-up" }));
    const card = await screen.findByRole("dialog", { name: "For the grown-up" });
    expect(within(card).getByText("How to spot such a task")).toBeVisible();
    expect(within(card).getByText("several signs at once")).toBeVisible();
    expect(within(card).getByText("One sign checked — “Horns, yes. And the hat?”")).toBeVisible();
    const memo = within(card).getByRole("button", {
      name: "The memo: how to help with any task ›",
    });
    await userEvent.click(memo);
    expect(memo).toHaveAttribute("aria-expanded", "true");
    expect(within(card).getByText(/Sit beside the child/)).toBeVisible();
  });
});
