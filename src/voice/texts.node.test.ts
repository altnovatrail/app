// What a speaker button reads: the open texts of a synthetic module in the order the learner
// sees them, the pictures and the empty texts left out.
import type * as open from "@altnovatrail/spec/formatv0/open";
import { describe, expect, it } from "vitest";
import { examplePhrases, explanationPhrases, hintPhrases } from "./texts.ts";

const texts = (phrases: readonly { text: string }[]) => phrases.map(({ text }) => text);

/** The picture every technique has, which no phrase reads. */
const PICTURE = { picture: "techniques/a.png", alt: "Dots in a row.", width: 2, height: 1 };

const CATALOG: open.Techniques = {
  techniques: {
    "count-up": {
      title: "Count up",
      description: "Say the table up to the product.",
      picture: PICTURE,
    },
    halve: { title: "Halve", picture: PICTURE },
  },
};

describe("a hint", () => {
  it("reads the givens, the unknown, the cards of its techniques and its question", () => {
    const task = {
      id: "t",
      statement: [],
      canvas: { kind: "sheet" },
      items: [],
      givens: ["There are 6 bags.", "Each has 7 apples."],
      unknown: "How many apples in all?",
    } as unknown as open.Task;
    expect(
      texts(hintPhrases(task, ["count-up", "missing", "halve"], "What is 6 × 7?", CATALOG, "en")),
    ).toEqual([
      "There are 6 bags.",
      "Each has 7 apples.",
      "How many apples in all?",
      "Count up",
      "Say the table up to the product.",
      "Halve",
      "What is 6 × 7?",
    ]);
  });

  it("reads nothing a task does not have, nor cards with no catalog", () => {
    const task = {
      id: "t",
      statement: [],
      canvas: { kind: "sheet" },
      items: [],
    } as unknown as open.Task;
    expect(hintPhrases(task, ["count-up"], undefined, undefined, "en")).toEqual([]);
  });
});

describe("an explanation", () => {
  it("reads its paragraphs and the items of its lists, its pictures left out", () => {
    const parts: open.ExplanationPart[] = [
      { text: "A fraction is a part of a whole." },
      { picture: "media/pie.png", alt: "A pie cut in four" },
      { numbered_list: ["Cut the whole.", "Count the parts."] },
    ] as open.ExplanationPart[];
    expect(texts(explanationPhrases(parts, "en"))).toEqual([
      "A fraction is a part of a whole.",
      "Cut the whole.",
      "Count the parts.",
    ]);
  });
});

describe("a worked example", () => {
  const example = {
    statement: [{ text: "Halve 8." }, { picture: "media/rows.png" }],
    canvas: { kind: "handwriting_sheet" },
    demo: [
      { text: "8 is 4 and 4." },
      { picture: "media/arrow.png", alt: "An arrow" },
      { text: "Half of 8 is 4." },
    ],
  } as unknown as open.WorkedExample;

  it("reads its statement before the demo opens, its pictures left out", () => {
    expect(texts(examplePhrases(example, 0, false, "en"))).toEqual(["Halve 8."]);
  });

  it("reads the opened parts' texts after the statement", () => {
    expect(texts(examplePhrases(example, 1, false, "en"))).toEqual(["Halve 8.", "8 is 4 and 4."]);
    expect(texts(examplePhrases(example, 3, false, "en"))).toEqual([
      "Halve 8.",
      "8 is 4 and 4.",
      "Half of 8 is 4.",
    ]);
  });

  it("reads no part of a demo the learner hid", () => {
    expect(texts(examplePhrases(example, 3, true, "en"))).toEqual(["Halve 8."]);
  });
});
