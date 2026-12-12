// The picture of a technique in each of its cards: the card after Box, and a hint's cards.
import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TechniqueCard } from "../lesson/interactive/Done.tsx";
import { inLanguage } from "../test/language.tsx";
import { TechniqueCards } from "./TechniqueCards.tsx";
import { TechniquePicture } from "./TechniquePicture.tsx";

const PICTURE: open.Picture = {
  picture: "techniques/mark-off.png",
  alt: "A row of apples; a tick over each apple counted.",
  width: 350,
  height: 112,
};

// The smallest PNG there is: one white pixel.
const PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
  ),
  (char) => char.charCodeAt(0),
);

/** The package's files, each read only when the test lets it come. */
function slowMedia() {
  const asked: string[] = [];
  let come: (() => void) | undefined;
  const media: Media = (path) => {
    asked.push(path);
    return new Promise((resolve) => {
      come = () => resolve(new Blob([PNG], { type: "image/png" }));
    });
  };
  return { media, asked, come: () => come?.() };
}

describe("the picture of a technique", () => {
  it("holds a skeleton of the picture's proportions until its file comes, then shows it", async () => {
    const files = slowMedia();
    render(<TechniquePicture picture={PICTURE} media={files.media} language="en" className="x" />);
    const box = document.querySelector(".nt-technique-pic.x") as HTMLElement;
    expect(box.style.aspectRatio).toBe("350 / 112");
    expect(box.querySelector(".nt-sk")).not.toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(files.asked).toEqual(["techniques/mark-off.png"]);
    files.come();
    const img = await screen.findByRole("img", { name: PICTURE.alt });
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toMatch(/^blob:/);
    expect(box.querySelector(".nt-sk")).toBeNull();
    expect(box).toHaveAttribute("lang", "en");
  });

  it("given another technique, holds a skeleton in the new box, never the last file", async () => {
    const files = slowMedia();
    const other: open.Picture = { ...PICTURE, picture: "techniques/point.png", width: 380 };
    const { rerender } = render(
      <TechniquePicture picture={PICTURE} media={files.media} language="en" className="x" />,
    );
    files.come();
    await screen.findByRole("img", { name: PICTURE.alt });
    rerender(<TechniquePicture picture={other} media={files.media} language="en" className="x" />);
    const box = document.querySelector(".nt-technique-pic.x") as HTMLElement;
    expect(box.style.aspectRatio).toBe("380 / 112");
    expect(box.querySelector("img")).toBeNull();
    expect(box.querySelector(".nt-sk")).not.toBeNull();
    expect(files.asked).toEqual(["techniques/mark-off.png", "techniques/point.png"]);
    files.come();
    expect((await screen.findByRole("img", { name: PICTURE.alt })).tagName).toBe("IMG");
  });

  it("leaves a plain shape that says its alt where the file never comes, or there are no files", async () => {
    const { unmount } = render(
      <TechniquePicture
        picture={PICTURE}
        media={() => Promise.reject(new Error("404"))}
        language="en"
        className="x"
      />,
    );
    const shape = await screen.findByRole("img", { name: PICTURE.alt });
    expect(shape.tagName).toBe("SPAN");
    unmount();
    render(
      <TechniquePicture picture={PICTURE} media={undefined} language={undefined} className="x" />,
    );
    expect((await screen.findByRole("img", { name: PICTURE.alt })).tagName).toBe("SPAN");
  });

  it("is not there for a technique with none, as a package before format 0.7 may give", () => {
    const { container } = render(
      <TechniquePicture
        picture={undefined}
        media={slowMedia().media}
        language="en"
        className="x"
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("stands in the card after Box under what the technique does, as wide as the card", async () => {
    const files = slowMedia();
    render(
      inLanguage(
        <TechniqueCard
          technique={{ title: "Tick them off", description: "Tick each thing.", picture: PICTURE }}
          kind={undefined}
          count={1}
          language="en"
          media={files.media}
        />,
      ),
    );
    files.come();
    const img = await screen.findByRole("img", { name: PICTURE.alt });
    const box = img.parentElement as HTMLElement;
    expect(box).toHaveClass("nt-technique-card-pic");
    expect(box.previousElementSibling?.textContent).toBe("Tick each thing.");
  });

  it("stands at the left of each card of a hint, a card for each technique the catalog names", async () => {
    const files = slowMedia();
    const catalog: open.Techniques = {
      techniques: { "mark-off": { title: "Tick them off", picture: PICTURE } },
    };
    render(
      inLanguage(
        <TechniqueCards
          ids={["mark-off", "unknown"]}
          catalog={catalog}
          language="en"
          media={files.media}
        />,
      ),
    );
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.firstElementChild).toHaveClass("nt-technique-thumb");
    files.come();
    expect(await screen.findByRole("img", { name: PICTURE.alt })).toBeVisible();
  });
});
