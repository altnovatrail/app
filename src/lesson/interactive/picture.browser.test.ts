// A step's picture laid out: its statement in tokens, a place's piece whole; lines no wider than
// the room; the boxes of its words where they are drawn; and one height for every step of a stage.
// The package exports no reading of a mark, and only its own says which word a line is given to.

import type * as open from "@altnovatrail/spec/formatv0/open";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { readMarks } from "../../../node_modules/@altnovatrail/canvas/lib/core/places.js";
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
    // A no-break space at a place's edge is drawn with it.
    expect(tokensOf([{ text: "5" }, { text: "\u00a0kg ", word: "unit" }, { text: "in" }])).toEqual([
      { text: "5", space: false },
      { text: "\u00a0kg", word: "unit", space: false },
      { text: "in", space: true },
    ]);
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

  it("holds on one line what no-break spaces join, and what no space parts from a place", () => {
    const linesOf = (...pieces: Parameters<typeof tokensOf>[0]) => {
      const lines: string[] = [];
      const width = (text: string) => text.length * 10;
      for (const { text, line } of flowed(tokensOf(pieces), width, 60).placed) {
        lines[line] = [...(lines[line] === undefined ? [] : [lines[line]]), text].join("|");
      }
      return lines;
    };
    expect(linesOf({ text: "aa 5\u00a0kg b" })).toEqual(["aa", "5\u00a0kg|b"]);
    // Round a place too, whose own piece begins or ends with one.
    expect(
      linesOf({ text: "aa x\u00a0" }, { text: "+", word: "sign" }, { text: "\u00a0y" }),
    ).toEqual(["aa", "x\u00a0|+|\u00a0y"]);
    expect(linesOf({ text: "aa bb" }, { text: " cat", word: "cat" }, { text: "? d" })).toEqual([
      "aa|bb",
      "cat|?|d",
    ]);
    // A number keeps its "%" over a plain space too, where the number is a place as well.
    expect(linesOf({ text: "aaa 20 % b" })).toEqual(["aaa", "20\u00a0%|b"]);
    expect(linesOf({ text: "aaa " }, { text: "20", word: "part" }, { text: " % b" })).toEqual([
      "aaa",
      "20|\u00a0%|b",
    ]);
    // One wider than the paper breaks all the same.
    expect(linesOf({ text: "11\u00a0+\u00a022\u00a0=\u00a033" })).toEqual(["11|+", "22|=", "33"]);
    expect(linesOf({ text: "abcd", word: "a" }, { text: "efg" })).toEqual(["abcd", "efg"]);
    // Cut so, it keeps the space on either side of it.
    const cut = tokensOf([
      { text: "x", word: "x" },
      { text: "\u00a0=\u00a012\u00a0+\u00a0" },
      { text: "y", word: "y" },
    ]);
    const { placed } = flowed(cut, (text) => text.length * 10, 60);
    expect(placed.map(({ text, line, x }) => [text, line, x])).toEqual([
      ["x", 0, 0],
      ["=", 0, 20],
      ["12", 0, 40],
      ["+", 1, 0],
      ["y", 1, 20],
    ]);
  });

  it("boxes the words where they are drawn, and gives a stage one height", () => {
    const [notice, , , record] = key;
    if (notice === undefined || record === undefined) throw new Error("no steps of Key");
    const laid = lay(notice, key, "Key", measure, 1200);
    expect(laid.words.map((word) => word.id)).toEqual(["horns", "no-hat"]);
    const [horns] = laid.words;
    expect(horns?.box).toEqual({ x: 40 + 190, y: laid.statementTop + 10.5, width: 50, height: 44 });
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

  it("gives a line drawn under a word to that word, not to the one beneath it", () => {
    const step: open.WalkthroughStep = {
      stage: "key",
      lines: ["x"],
      statement: [
        { text: "above", word: "above" },
        { text: " " },
        { text: "under", word: "under" },
      ],
      view: { scene: "key", moves: [] },
    };
    const { words, statementTop } = lay(step, [step], "Key", measure, 150);
    const [above, under] = words;
    expect((under?.box.y ?? 0) - (above?.box.y ?? 0)).toBe(55);
    const line = (y: number) => [0, 20, 40].map((x) => [44 + x, y] as const);
    // From the foot of its letters to the capitals of the next line, which begin 5 px down it.
    for (const y of [44, 50, 55, 59]) {
      expect(readMarks(words, [line(statementTop + y)]), `${y} px`).toEqual(["above"]);
    }
    expect(readMarks(words, [line(statementTop + 27)])).toEqual(["above"]);
    // A line on the tops of the letters is theirs.
    for (const y of [6, 8, 27]) {
      expect(readMarks(words, [line(statementTop + 55 + y)]), `${y} px`).toEqual(["under"]);
    }
    expect(readMarks(words, [line(statementTop + 55 + 50)])).toEqual(["under"]);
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
