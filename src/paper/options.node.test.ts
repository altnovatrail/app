// The options of a module's picture: whether its words name them, where they are cut from the row
// they stand in, a picture drawn otherwise left alone, and how they are laid out larger.
import { describe, expect, it } from "vitest";
import { layOptions, namesOptions, optionsIn, type Pixels } from "./options.ts";

type Rect = readonly [left: number, top: number, width: number, height: number];

/** A picture, clear but for black rectangles. */
function drawing(width: number, height: number, rects: readonly Rect[], ground = 0): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  // White, with as little of the ground's opacity as told.
  data.fill(255);
  for (let at = 3; at < data.length; at += 4) data[at] = ground;
  for (const [left, top, w, h] of rects)
    for (let y = top; y < top + h; y++)
      for (let x = left; x < left + w; x++) data.set([0, 0, 0, 255], (y * width + x) * 4);
  return { width, height, data };
}

/** A letter in its brackets, three marks 12 wide and 8 tall, in the middle of a cell of 40. */
const letter = (cell: number, top = 4): readonly Rect[] =>
  [0, 5, 10].map((x) => [cell * 40 + 14 + x, top, 2, 8] as const);

describe("namesOptions", () => {
  it("takes the words that name every option in its order, from the first word", () => {
    const five = ["A", "B", "C", "D", "E"];
    expect(namesOptions("(A) One. (B) Two. (C) Three. (D) Four. (E) Five.", five)).toBe(true);
    expect(namesOptions("(А) Раз. (Б) Два.", ["А", "Б"])).toBe(true);
    expect(namesOptions("(A) One. (C) Three. (B) Two.", ["A", "B", "C"])).toBe(false);
    expect(namesOptions("Boxes (A) and (B).", ["A", "B"])).toBe(false);
    expect(namesOptions("2 pictures. Picture A: a cat. Picture B: a dog.", ["A", "B"])).toBe(true);
    expect(namesOptions("2 рисунка. Рисунок A: кот. Рисунок B: пёс.", ["A", "B"])).toBe(true);
    expect(namesOptions("2 pictures. Picture B: a dog. Picture A: a cat.", ["A", "B"])).toBe(false);
    expect(namesOptions("", ["A", "B"])).toBe(false);
    expect(namesOptions("(A) One.", ["A"])).toBe(false);
  });
});

describe("optionsIn", () => {
  // An option of two parts with a clear space between them as wide as that between two options.
  const parts = (cell: number): readonly Rect[] => [
    [cell * 40 + 5, 20, 10, 30],
    [cell * 40 + 25, 24, 10, 20],
  ];
  const row = [0, 1, 2].flatMap((cell) => [...letter(cell), ...parts(cell)]);

  it("cuts each option with its letter, on clear ground and on white", () => {
    const cuts = [0, 1, 2].map((cell) => ({
      left: cell * 40 + 5,
      right: cell * 40 + 35,
      top: 4,
      bottom: 50,
    }));
    expect(optionsIn(drawing(120, 60, row), 3)).toEqual(cuts);
    expect(optionsIn(drawing(120, 60, row, 255), 3)).toEqual(cuts);
  });

  it("cuts options that stand over their letters", () => {
    const flags = [0, 1, 2].flatMap((cell): Rect[] => [
      [cell * 40 + 5, 4, 30, 24],
      ...letter(cell, 40),
    ]);
    expect(optionsIn(drawing(120, 60, flags), 3)).toEqual(
      [0, 1, 2].map((cell) => ({
        left: cell * 40 + 5,
        right: cell * 40 + 35,
        top: 4,
        bottom: 48,
      })),
    );
  });

  it("leaves a picture that is no row of options, each by its letter", () => {
    const picture = (...rects: Rect[]) => optionsIn(drawing(120, 120, rects), 3);
    // Nothing drawn, and letters alone.
    expect(picture()).toBeUndefined();
    expect(picture(...[0, 1, 2].flatMap((cell) => letter(cell)))).toBeUndefined();
    // Two rows of options.
    expect(picture(...letter(0), ...parts(0), ...letter(1), ...parts(1), ...letter(0, 60))).toBe(
      undefined,
    );
    // Letters not as far from one another, as of cells each as wide as its option.
    expect(
      picture(...letter(0), ...parts(0), ...letter(1.6), ...parts(1.5), ...letter(2), ...parts(2)),
    ).toBeUndefined();
    // One scene under all the letters.
    expect(picture(...row, [10, 40, 100, 4])).toBeUndefined();
  });
});

describe("layOptions", () => {
  const cut = (width: number, height = 100) => ({ left: 0, right: width, top: 0, bottom: height });
  const five = (width: number) => Array.from({ length: 5 }, () => cut(width));

  it("lays them in two rows where they are larger so, the last row in the middle", () => {
    const { columns, scale, height, options } = layOptions(five(100), 320, 2, 10);
    expect([columns, scale, height]).toEqual([3, 1, 220]);
    expect(options.map(({ y }) => y)).toEqual([0, 0, 0, 120, 120]);
    const middles = options.map(({ x }) => Math.round(x + 50));
    expect(middles).toEqual([53, 160, 267, 107, 213]);
  });

  it("keeps them in one row where two would draw them no larger", () => {
    const { columns, scale, height, options } = layOptions(five(20), 320, 1, 10);
    expect([columns, scale, height]).toEqual([5, 1, 100]);
    // No further apart than half their width more.
    expect(options.map(({ x }) => x)).toEqual([70, 110, 150, 190, 230]);
  });

  it("puts four two to a row, and a narrower one in the middle of its cell", () => {
    const cuts = [cut(100), cut(60), cut(100), cut(100)];
    const { columns, scale, options } = layOptions(cuts, 210, 1, 10);
    expect([columns, scale]).toEqual([2, 1]);
    expect(options.map(({ x, y }) => [x, y])).toEqual([
      [2.5, 0],
      [127.5, 0],
      [2.5, 120],
      [107.5, 120],
    ]);
  });
});
