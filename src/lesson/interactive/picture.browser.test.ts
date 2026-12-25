// A step's picture laid out: its statement in tokens, a place's piece whole; lines no wider than
// the room; the boxes of its words where they are drawn; and one height for every step of a stage.
import type * as open from "@altnovatrail/spec/formatv0/open";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { SIGNS } from "../../test/lesson.ts";
import { flowed, lay, type Measure, stepPicture, tokensOf } from "./picture.ts";

/** Ten px a letter, whatever the font: a layout to count by hand. */
const measure: Measure = (text) => text.length * 10;

const key = SIGNS.segments[0]?.interactive?.walkthrough.steps.filter(
  (step) => step.stage === "key",
) as readonly open.WalkthroughStep[];

describe("a step's picture", () => {
  it("cuts the statement into tokens, a place whole and its spaces kept", () => {
    expect(
      tokensOf([{ text: "Which has " }, { text: "no hat", word: "no-hat" }, { text: "?" }]),
    ).toEqual([
      { text: "Which", space: false },
      { text: "has", space: true },
      { text: "no hat", word: "no-hat", space: true },
      { text: "?", space: false },
    ]);
    expect(tokensOf([{ text: "a" }, { text: " b ", word: "b" }, { text: " c" }])).toEqual([
      { text: "a", space: false },
      { text: "b", word: "b", space: true },
      { text: "c", space: true },
    ]);
    expect(tokensOf([{ text: "   " }, { text: "", word: "x" }])).toEqual([]);
  });

  it("flows the tokens in lines no wider than the room, one too wide alone", () => {
    const width = (text: string) => text.length * 10;
    const { placed, lines } = flowed(tokensOf([{ text: "aa bb cc dddddddddd" }]), width, 60);
    expect(lines).toBe(3);
    expect(placed.map((token) => [token.text, token.line, token.x])).toEqual([
      ["aa", 0, 0],
      ["bb", 0, 30],
      ["cc", 1, 0],
      ["dddddddddd", 2, 0],
    ]);
    expect(flowed([], width, 60).lines).toBe(0);
  });

  it("boxes the words where they are drawn, and gives a stage one height", () => {
    const [notice, , , record] = key;
    if (notice === undefined || record === undefined) throw new Error("no steps of Key");
    const laid = lay(notice, key, "Key", measure, 1200);
    expect(laid.words.map((word) => word.id)).toEqual(["horns", "no-hat"]);
    const [horns] = laid.words;
    expect(horns?.box).toEqual({ x: 40 + 190, y: laid.statementTop, width: 50, height: 55 });
    expect(laid.chip).toEqual({ text: "Key", width: 70 });
    expect(lay(record, key, "Key", measure, 1200).height).toBe(laid.height);
    // On a narrow picture the statement takes more lines, and the stage is taller.
    expect(lay(notice, key, "Key", measure, 400).height).toBeGreaterThan(laid.height);
    const bare: open.WalkthroughStep = {
      stage: "box",
      lines: ["x"],
      view: { scene: "box", moves: [] },
    };
    const plain = lay(bare, [bare], "Box", measure, 1200);
    expect(plain.words).toEqual([]);
    expect(plain.instruction).toEqual([]);
    expect(plain.height).toBe(plain.statementTop + 40);
    // Apart from its stage it is as tall as its own words alone; with it, as tall as the stage.
    expect(lay(bare, [], "Box", measure, 1200).height).toBe(plain.height);
    expect(lay(bare, key, "Box", measure, 1200).height).toBe(laid.height);
  });

  it("draws a step as a PNG of the width asked, its words within it", async () => {
    const [notice] = key;
    if (notice === undefined) throw new Error("no steps of Key");
    const picture = await stepPicture(
      notice,
      key,
      { text: "Key", colours: ["#E5F0FF", "#0058B8"] },
      900,
    );
    expect(picture.statement.type).toBe("image/png");
    const image = await createImageBitmap(picture.statement);
    expect(image.width).toBe(900);
    expect(picture.words.map((word) => word.id)).toEqual(["horns", "no-hat"]);
    for (const { box } of picture.words) {
      expect(box.x + box.width).toBeLessThanOrEqual(900);
      expect(box.y + box.height).toBeLessThanOrEqual(image.height);
    }
  });

  it("draws a step at once, on a page with no idle time to encode it in", async () => {
    const [notice] = key;
    if (notice === undefined) throw new Error("no steps of Key");
    // As in Chromium where the page has no idle time: it comes seconds later.
    const late = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(() => {});
    onTestFinished(() => late.mockRestore());
    const chip = { text: "Key", colours: ["#E5F0FF", "#0058B8"] as const };
    const { statement } = await stepPicture(notice, key, chip, 900);
    expect((await createImageBitmap(statement)).width).toBe(900);
  });
});
