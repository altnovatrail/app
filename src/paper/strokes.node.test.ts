// The strokes a request of grown-up mode names: neither the order nor the direction of writing.
import { expect, it } from "vitest";
import { numbered } from "./strokes.ts";

it("numbers the strokes by their place, whatever their order on the sheet, and reads the numbers back", () => {
  const low = { id: 2, points: [10, 200, 40, 200] };
  const right = { id: 5, points: [90, 20, 120, 60] };
  const left = { id: 9, points: [10, 20, 40, 60] };
  const sent = numbered([low, right, left]);
  expect(sent.strokes).toEqual([
    { id: 1, points: left.points },
    { id: 2, points: right.points },
    { id: 3, points: low.points },
  ]);
  expect(sent.idsOf([3, 1])).toEqual([2, 9]);
  // A number of no stroke is nothing to take off.
  expect(sent.idsOf([0, 4, 2])).toEqual([5]);
  expect(numbered([left, low, right]).strokes).toEqual(sent.strokes);
});

it("sends a stroke in one direction, whichever way it was drawn", () => {
  const down = [30, 10, 32, 25.5, 28, 40];
  const up = [28, 40, 32, 25.5, 30, 10];
  expect(numbered([{ id: 1, points: up }]).strokes).toEqual([{ id: 1, points: down }]);
  expect(numbered([{ id: 1, points: down }]).strokes).toEqual([{ id: 1, points: down }]);
  // Of one height, from its left; closed, by the smaller of its second points; a dot as it is.
  expect(numbered([{ id: 1, points: [60, 5, 10, 5] }]).strokes[0]?.points).toEqual([10, 5, 60, 5]);
  const ring = [10, 10, 20, 30, 0, 30, 10, 10];
  expect(numbered([{ id: 1, points: ring }]).strokes[0]?.points).toEqual([
    10, 10, 0, 30, 20, 30, 10, 10,
  ]);
  expect(numbered([{ id: 4, points: [7, 8] }]).strokes).toEqual([{ id: 1, points: [7, 8] }]);
});

it("tells strokes of one box apart by their points, not by which came first", () => {
  const rise = { id: 1, points: [0, 10, 10, 0] };
  const fall = { id: 2, points: [0, 0, 10, 10] };
  const both = [
    { id: 1, points: [0, 0, 10, 10] },
    { id: 2, points: [10, 0, 0, 10] },
  ];
  expect(numbered([rise, fall]).strokes).toEqual(both);
  expect(numbered([fall, rise]).strokes).toEqual(both);
  // A run that another goes on from comes first.
  const short = { id: 3, points: [0, 0, 10, 10] };
  const long = { id: 4, points: [0, 0, 10, 10, 5, 5] };
  expect(numbered([long, short]).idsOf([1, 2])).toEqual([3, 4]);
});
