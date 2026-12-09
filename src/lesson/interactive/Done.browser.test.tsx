// The technique's card and the lesson's end where the module gives none of their optional parts:
// no description, class, example or language, the box with no module's title, and the grown-up's
// card with no signals or memo.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { inLanguage } from "../../test/language.tsx";
import { SIGNS } from "../../test/lesson.ts";
import { TechniqueCard, WalkEnd } from "./Done.tsx";
import { stagesOf, stopsOf } from "./walk.ts";

const media = { url: async () => undefined } as unknown as Parameters<typeof WalkEnd>[0]["media"];

describe("the end of a lesson by stages, bare", () => {
  it("shows a technique by its title alone", () => {
    render(
      inLanguage(
        <TechniqueCard
          technique={{ title: "Count" }}
          kind={undefined}
          count={1}
          language={undefined}
        />,
      ),
    );
    expect(screen.getByRole("heading", { level: 2, name: "Count" })).not.toHaveAttribute("lang");
    expect(screen.getByText("1 in your box now")).toBeVisible();
    expect(screen.queryByText("When it helps")).toBeNull();
    expect(screen.queryByText("Example")).toBeNull();
  });

  it("holds the box's count and its techniques in skeletons while the lessons passed come", async () => {
    render(
      inLanguage(
        <TechniqueCard
          technique={{ title: "Count" }}
          kind={undefined}
          count={undefined}
          language={undefined}
        />,
      ),
    );
    expect(screen.queryByText(/in your box now/)).toBeNull();
    expect(document.querySelector(".nt-technique-head .nt-sk")).not.toBeNull();
    render(
      inLanguage(
        <WalkEnd
          lesson={SIGNS}
          stages={stagesOf(stopsOf(SIGNS))}
          technique={{ title: "Count" }}
          box={undefined}
          module="Olympiad tasks"
          kind={undefined}
          memo={undefined}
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
          technique={{ title: "Count", example: "Three legs, not four." }}
          kind={undefined}
          count={3}
          language="en"
        />,
      ),
    );
    expect(screen.getByText("Example")).toBeVisible();
    expect(screen.getByText("Three legs, not four.")).toHaveAttribute("lang", "en");
  });

  it("ends with a bare technique and the grown-up's card without the class's signals or the memo", async () => {
    const { for_adult: adult, ...plain } = SIGNS;
    render(
      inLanguage(
        <WalkEnd
          lesson={plain}
          stages={stagesOf(stopsOf(SIGNS))}
          technique={undefined}
          box={[]}
          module={undefined}
          kind={undefined}
          memo={undefined}
          language={undefined}
          media={media}
        />,
      ),
    );
    expect(screen.queryByRole("button", { name: "For the grown-up" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Techniques" })).toBeNull();
    render(
      inLanguage(
        <WalkEnd
          lesson={{ ...plain, ...(adult === undefined ? {} : { for_adult: adult }) }}
          stages={stagesOf(stopsOf(SIGNS))}
          technique={{ title: "Count" }}
          box={[
            { id: "count", technique: { title: "Count" }, from: plain.title, fresh: true },
            { id: "swap", technique: { title: "Swap it" }, from: "Which is heavier", fresh: false },
          ]}
          module={undefined}
          kind={undefined}
          memo={undefined}
          language={undefined}
          media={media}
        />,
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Techniques" }));
    const box = await screen.findByRole("dialog", { name: "Techniques" });
    const [fresh, passed] = within(box).getAllByRole("listitem");
    expect(fresh?.textContent).toBe(`Countnewfrom the lesson ${plain.title} · today`);
    expect(passed?.textContent).toBe("Swap itfrom the lesson Which is heavier");
    expect(within(box).queryByText(/techniques$/)).toBeNull();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "For the grown-up" }));
    const card = await screen.findByRole("dialog", { name: "For the grown-up" });
    expect(within(card).queryByText("How to spot such a task")).toBeNull();
    expect(within(card).queryByRole("button", { name: /The memo/ })).toBeNull();
  });
});
