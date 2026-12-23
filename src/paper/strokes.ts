// The strokes a request of grown-up mode names, as the contract's `SheetStroke` has them: the points
// of what the crop shows, and nothing of how it was written. An ID of the sheet grows with each
// stroke, and the points of a stroke run as the pen did, so both would tell the order and the
// direction of writing, which make a child's points data of their hand. So the strokes go in the
// order of their place, numbered by it from 1, each in one direction whichever way it was drawn,
// and the sheet's IDs stay here, by which the numbers of the answer are read. The rule is that of a
// sample's final geometry. No DOM.
import type { CropStroke } from "@altnovatrail/spec/canvas";

/** A stroke as a request names it: its number in the request, and its points in the crop's pixels. */
export interface NumberedStroke {
  readonly id: number;
  readonly points: number[];
}

/** The strokes of a request, and the way back from its numbers to the sheet's IDs. */
export interface NumberedStrokes {
  readonly strokes: NumberedStroke[];
  /** The IDs on the sheet of the strokes of these numbers; a number of no stroke is left out. */
  readonly idsOf: (numbers: readonly number[]) => number[];
}

/** The strokes a crop shows, numbered from 1 by their place on it, each in its canonical direction. */
export function numbered(strokes: readonly CropStroke[]): NumberedStrokes {
  const placed = strokes
    .map(({ id, points }) => {
      const along = canonical(points);
      return { id, points: along, box: boxOf(along) };
    })
    .sort((a, b) => order(a.box, b.box) || byPoints(a.points, b.points));
  return {
    strokes: placed.map(({ points }, at) => ({ id: at + 1, points })),
    idsOf: (numbers) =>
      numbers.flatMap((number) => {
        const stroke = placed[number - 1];
        return stroke === undefined ? [] : [stroke.id];
      }),
  };
}

/**
 * The points of a stroke, x1, y1, x2, y2, …, in its canonical direction: of them and their reverse
 * the one that comes first, compared point by point, down and then across.
 */
function canonical(points: readonly number[]): number[] {
  const forward = [...points];
  const backward: number[] = [];
  for (let at = points.length - 2; at >= 0; at -= 2) backward.push(...points.slice(at, at + 2));
  return byPoints(backward, forward) < 0 ? backward : forward;
}

/** Which of two runs of points comes first: point by point, down and then across. */
function byPoints(a: readonly number[], b: readonly number[]): number {
  const turned = (points: readonly number[]) =>
    points.map((_, at) => points[at % 2 === 0 ? at + 1 : at - 1] ?? 0);
  return order(turned(a), turned(b));
}

/** Which of two runs of numbers comes first: by the first that differ, then the shorter. */
function order(a: readonly number[], b: readonly number[]): number {
  for (let at = 0; at < Math.min(a.length, b.length); at++) {
    const apart = (a[at] ?? 0) - (b[at] ?? 0);
    if (apart !== 0) return apart;
  }
  return a.length - b.length;
}

/** The box of a stroke's points: its top, its left, its bottom and its right. */
function boxOf(points: readonly number[]): readonly number[] {
  const box = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ] as [number, number, number, number];
  for (let at = 0; at + 1 < points.length; at += 2) {
    const x = points[at] ?? 0;
    const y = points[at + 1] ?? 0;
    box[0] = Math.min(box[0], y);
    box[1] = Math.min(box[1], x);
    box[2] = Math.max(box[2], y);
    box[3] = Math.max(box[3], x);
  }
  return box;
}
