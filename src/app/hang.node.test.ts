// Where a pop-over hangs from its button: below it and at its left, or centred below its
// middle, above it where below has no room, at its right where the left would leave the window,
// and inside the window's margin whatever the button's place.
// Beside a box — the square under the pointer —: on the side asked, else the other, else none.
import { describe, expect, it } from "vitest";
import { beside, GAP, hang, MARGIN } from "./hang.ts";

const VIEW = { width: 1194, height: 834 };
const button = (left: number, top: number) => ({
  left,
  top,
  right: left + 44,
  bottom: top + 44,
});

describe("hang", () => {
  it("hangs below the button at its left, growing from the top left", () => {
    expect(hang(button(16, 12), 300, 200, VIEW)).toEqual({
      left: 16,
      top: 56 + GAP,
      origin: "top left",
    });
  });

  it("hangs the gap it is given below the button, as the home's 6 below its bar", () => {
    expect(hang(button(16, 14), 270, 140, VIEW, false, 6)).toMatchObject({ left: 16, top: 64 });
    expect(hang(button(16, 700), 270, 140, VIEW, false, 6)).toMatchObject({ top: 700 - 6 - 140 });
  });

  it("hangs centred below the button's middle, growing from the middle of its top, when asked", () => {
    expect(hang(button(500, 300), 300, 200, VIEW, true)).toEqual({
      left: 522 - 150,
      top: 344 + GAP,
      origin: "top center",
    });
    // Centred, still inside the margin.
    expect(hang(button(0, 300), 300, 200, VIEW, true).left).toBe(MARGIN);
  });

  it("hangs at the button's right where its left would leave the window", () => {
    expect(hang(button(1134, 12), 300, 200, VIEW)).toEqual({
      left: 1178 - 300,
      top: 56 + GAP,
      origin: "top right",
    });
  });

  it("opens above a button near the bottom, growing from the bottom", () => {
    expect(hang(button(400, 760), 300, 200, VIEW)).toEqual({
      left: 400,
      top: 760 - GAP - 200,
      origin: "bottom left",
    });
  });

  it("takes the side with more room where neither has enough, inside the margin", () => {
    expect(hang(button(4, 300), 300, 700, VIEW)).toEqual({
      left: MARGIN,
      top: 834 - MARGIN - 700,
      origin: "top left",
    });
    expect(hang(button(400, 500), 300, 700, VIEW)).toEqual({
      left: 400,
      top: MARGIN,
      origin: "bottom left",
    });
  });

  it("keeps a pop-over wider than the window's room at the margin", () => {
    expect(hang(button(100, 12), 700, 200, { width: 600, height: 834 }).left).toBe(MARGIN);
  });
});

describe("beside", () => {
  const cell = (left: number, top: number) => ({ left, top, right: left + 30, bottom: top + 30 });

  it("hangs left of the box where it fits, its top at the box's, growing from its top right", () => {
    expect(beside(cell(600, 200), 400, 300, VIEW, "left")).toEqual({
      left: 600 - GAP - 400,
      top: 200,
      origin: "top right",
    });
  });

  it("hangs right of the box when asked, growing from its top left", () => {
    expect(beside(cell(600, 200), 400, 300, VIEW, "right")).toEqual({
      left: 630 + GAP,
      top: 200,
      origin: "top left",
    });
  });

  it("takes the other side where the side asked has no room", () => {
    expect(beside(cell(100, 200), 400, 300, VIEW, "left")).toMatchObject({
      left: 130 + GAP,
      origin: "top left",
    });
    expect(beside(cell(1000, 200), 400, 300, VIEW, "right")).toMatchObject({
      left: 1000 - GAP - 400,
      origin: "top right",
    });
  });

  it("keeps the next square on either side clear by the room it is given", () => {
    expect(beside(cell(600, 200), 400, 300, VIEW, "left", 34)?.left).toBe(600 - 34 - GAP - 400);
    expect(beside(cell(600, 200), 400, 300, VIEW, "right", 34)?.left).toBe(630 + 34 + GAP);
    expect(beside(cell(450, 200), 400, 300, VIEW, "left", 34)).toMatchObject({
      left: 480 + 34 + GAP,
      origin: "top left",
    });
  });

  it("is none where neither side has room", () => {
    expect(beside(cell(500, 200), 800, 300, VIEW, "left")).toBeUndefined();
  });

  it("keeps a tall pop-over inside the window's margin", () => {
    expect(beside(cell(600, 700), 400, 600, VIEW, "left")?.top).toBe(834 - MARGIN - 600);
    expect(beside(cell(600, 200), 400, 900, VIEW, "left")?.top).toBe(MARGIN);
  });
});

describe("in a window the system keeps a part of", () => {
  // A phone on its side: the cutout at the left, a keyboard over the foot.
  const KEPT = { left: 62, top: 20, width: 812, height: 402 };

  it("hangs clear of the near edges as of the far ones", () => {
    expect(hang(button(62, 60), 300, 700, KEPT)).toMatchObject({
      left: 62 + MARGIN,
      top: 20 + MARGIN,
    });
    // Above the button it would run under the clock: it stands inside the margin over it.
    expect(hang(button(62, 210), 300, 180, KEPT).top).toBe(20 + MARGIN);
  });

  it("goes beside a box only where the side is free of them", () => {
    const box = { left: 400, top: 100, right: 440, bottom: 140 };
    expect(beside(box, 300, 200, KEPT, "left")).toMatchObject({ left: 400 - GAP - 300 });
    expect(beside({ ...box, left: 380 }, 300, 200, KEPT, "left")).toMatchObject({
      left: 440 + GAP,
    });
    expect(beside({ ...box, top: 0 }, 300, 200, KEPT, "left")?.top).toBe(20 + MARGIN);
  });
});
