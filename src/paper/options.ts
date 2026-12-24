// A module's picture of the options of an answer, A to E drawn in one row as a booklet does,
// where that row is too small: on a phone's paper each would be some 30 CSS px wide. The options are
// found in the picture itself, by the row of their letters and the clear columns between them, and
// drawn again larger, in two rows where that serves them, each option cut whole. Which picture is
// one of options its words say: they name every option of the slot in its order. A picture read as
// anything else — rows of its own, a letter at an option's side, cells of many widths — stays as the
// module drew it. No DOM.

/** The pixels of a picture, as `ImageData` has them. */
export interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly data: ArrayLike<number>;
}

/** A piece of a picture, in its pixels: from `left` and `top`, `right` and `bottom` past it. */
export interface Cut {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** How the options stand: how many to a row, the scale of the picture's pixels, and each one's place. */
export interface OptionsLaid {
  readonly columns: number;
  readonly scale: number;
  readonly height: number;
  /** Each option's cut, and where its top left corner is drawn. */
  readonly options: readonly { readonly cut: Cut; readonly x: number; readonly y: number }[];
}

/**
 * Whether a picture's words tell of the options, to the last, in their order: "(A) …", "(B) …" from
 * the first word on, or "Picture A: …", "Picture B: …", whatever the language calls a picture.
 */
export function namesOptions(alt: string, options: readonly string[]): boolean {
  if (options.length < 2) return false;
  const bracketed = alt.startsWith(`(${options[0]})`);
  let from = 0;
  return options.every((option) => {
    from = alt.indexOf(bracketed ? `(${option})` : ` ${option}:`, from) + 1;
    return from > 0;
  });
}

/** A run of what is inked, `end` past it. */
interface Run {
  readonly start: number;
  readonly end: number;
}

/** The runs of the inked among `length`, those less than `apart` from one another as one. */
function runsOf(length: number, inked: (at: number) => boolean, apart = 1): Run[] {
  const runs: { start: number; end: number }[] = [];
  for (let at = 0; at < length; at++) {
    if (!inked(at)) continue;
    const last = runs.at(-1);
    if (last !== undefined && at - last.end < apart) last.end = at + 1;
    else runs.push({ start: at, end: at + 1 });
  }
  return runs;
}

/** Neither clear nor all but white: a pixel of the drawing, past what a browser blurs in a reading. */
function inkOf({ width, data }: Pixels): (x: number, y: number) => boolean {
  return (x, y) => {
    const at = (y * width + x) * 4;
    const opaque = data[at + 3] ?? 0;
    return opaque > 24 && Math.min(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0) < 255 - 24;
  };
}

/**
 * The `count` options of a picture that stand in one row, each under its own letter or over it, cut
 * where the columns between them are clear; none for a picture drawn otherwise.
 */
export function optionsIn(pixels: Pixels, count: number): readonly Cut[] | undefined {
  const { width, height } = pixels;
  const ink = inkOf(pixels);
  const across = Array.from({ length: width }, (_, x) => x);
  const rows = runsOf(height, (y) => across.some((x) => ink(x, y)));
  const [first] = rows;
  const last = rows.at(-1);
  // The letters are a line of their own over the options, or under them.
  if (first === undefined || last === undefined || first === last) return undefined;
  const drawn = (x: number) => {
    for (let y = first.start; y < last.end; y++) if (ink(x, y)) return true;
    return false;
  };
  const edges = edgesBy(first, count, width, ink, drawn) ?? edgesBy(last, count, width, ink, drawn);
  return edges?.map((edge, n) => {
    const cut = across.slice(edge, edges[n + 1] ?? width).filter(drawn);
    return {
      left: cut[0] as number,
      right: (cut.at(-1) as number) + 1,
      top: first.start,
      bottom: last.end,
    };
  });
}

/** Where each of the `count` options begins, by the line their `letters` stand in; none by another. */
function edgesBy(
  letters: Run,
  count: number,
  width: number,
  ink: (x: number, y: number) => boolean,
  drawn: (x: number) => boolean,
): readonly number[] | undefined {
  const tall = letters.end - letters.start;
  const down = Array.from({ length: tall }, (_, n) => letters.start + n);
  const named = runsOf(width, (x) => down.some((y) => ink(x, y)), tall / 2);
  if (named.length !== count) return undefined;
  // Cells of one width, a letter in the middle of each: half way between two letters is the clear
  // space between their options, whatever clear columns an option has of its own. Cells each as wide
  // as its option hold options drawn at the size of the task's own picture, which stay at it.
  const middles = named.map(({ start, end }) => (start + end) / 2);
  const first = middles[0] as number;
  const cell = ((middles.at(-1) as number) - first) / (count - 1);
  if (middles.some((at, n) => Math.abs(at - first - n * cell) >= tall / 2)) return undefined;
  const edges = middles.map((at, n) => (n === 0 ? 0 : Math.round(at - cell / 2)));
  return edges.some((edge) => edge > 0 && drawn(edge)) ? undefined : edges;
}

/** How much larger two rows have to draw the options than one, for the height they take. */
const WORTH = 1.25;

/**
 * The options laid `room` wide with `gap` between them, twice that between rows, at no more than
 * `most` of a picture's pixel: in one row, or in two where they are a quarter larger so, the last
 * row in the middle.
 */
export function layOptions(
  cuts: readonly Cut[],
  room: number,
  most: number,
  gap: number,
): OptionsLaid {
  const widest = Math.max(...cuts.map(({ left, right }) => right - left));
  const tall = Math.max(...cuts.map(({ top, bottom }) => bottom - top));
  const scaleOf = (columns: number) =>
    Math.min(most, (room - (columns - 1) * gap) / (columns * widest));
  const half = Math.ceil(cuts.length / 2);
  const columns = scaleOf(half) >= WORTH * scaleOf(cuts.length) ? half : cuts.length;
  const scale = scaleOf(columns);
  const down = tall * scale + 2 * gap;
  // Each in the middle of a cell of its own, the cells as far apart as the room lets them be.
  const cell = Math.min(room / columns, 1.5 * widest * scale + gap);
  return {
    columns,
    scale,
    height: Math.ceil(cuts.length / columns) * down - 2 * gap,
    options: cuts.map((cut, n) => {
      const row = Math.floor(n / columns);
      const inRow = Math.min(columns, cuts.length - row * columns);
      const left = (room - inRow * cell) / 2;
      return {
        cut,
        x: left + (n - row * columns) * cell + (cell - (cut.right - cut.left) * scale) / 2,
        y: row * down,
      };
    }),
  };
}
