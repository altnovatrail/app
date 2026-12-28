// The picture of a module's task solved on the sheet: its statement's text, drawn in the screen's
// own sans-serif, dark on white, left-aligned and wrapped — in a narrower column on a phone, so that
// the paper as wide as its screen shows letters a child reads —, as the tracing paper shows it and the
// Check takes it — the same picture on the screen and for the model, so neither reads another
// text —, with the module's pictures of the task under the paragraphs they follow, each centred
// across; a row of the answer's options that a phone's paper would leave too small is drawn larger,
// in two rows. The open view's statement is the module format's: its parts of text are the statement,
// in their order, and an engine's task adds its items' text and lines, a box drawn as a blank.

import { pngOf } from "../canvas/png.ts";
import type { StatementPiece } from "./moduleTask.ts";
import { layOptions, type OptionsLaid, optionsIn } from "./options.ts";

/**
 * The picture's width, px, at most and at least, and its padding: a statement of a line or two on a
 * tablet or a computer, read at any scale.
 */
export const WIDEST = 1200;
const NARROWEST = 640;
const PAD = 48;
/** The letters' size and the lines' height, px. */
const SIZE = 44;
const LINE = Math.round(SIZE * 1.4);
const FONT = `${SIZE}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
const INK = "#1D1D1F";

/** The text of a task's open view, the JSON of the format: its statement's parts of text, joined. */
export function statementText(json: Uint8Array): string {
  const task: unknown = JSON.parse(new TextDecoder().decode(json));
  const parts =
    typeof task === "object" && task !== null && "statement" in task ? task.statement : [];
  return (Array.isArray(parts) ? parts : [])
    .flatMap((part: unknown) =>
      typeof part === "object" && part !== null && "text" in part && typeof part.text === "string"
        ? [part.text.trim()]
        : [],
    )
    .filter((text) => text !== "")
    .join(" ");
}

/**
 * The letters' size a phone's paper shows the statement at, CSS px, and how much of the screen's
 * width is not the paper's: the bar of tools at the left and the gaps on both sides of the paper.
 */
const READ = 16;
const BESIDE = 100;

/**
 * The style property by which the sheet learns the size of the statement's letters on the tracing
 * paper, in 400ths of its width, and draws the options' letters as large.
 */
export const PAPER_LETTERS = "--novatrail-canvas-paper-letters";

/**
 * The width the statement is drawn at on a device whose narrower side is `side` CSS px: on a phone
 * as narrow as puts its letters at `READ` px on a paper across the rest of the screen, else the
 * widest. The narrower side, not the window's width, so that a turn of the device leaves it.
 */
export function statementWidth(side: number = Math.min(screen.width, screen.height)): number {
  const fits = ((side - BESIDE) * SIZE) / READ;
  return Math.round(Math.min(WIDEST, Math.max(NARROWEST, fits)));
}

/** The statement's letters on a paper drawn `width` px wide, in 400ths of its width. */
export function statementLetters(width: number): number {
  return Math.round(((SIZE * 400) / width) * 100) / 100;
}

/** The least size of a paper's letters on the screen, CSS px, which the canvas lays none under. */
export const LEAST_LETTERS = 12;
/**
 * The least size of a lesson's step's statement, CSS px: the instruction under it, in letters of 30 to
 * its 44, is of 9 then, and the words of its widget are near that.
 */
export const STEP_LETTERS = 13.2;

/**
 * The letters a step's paper `width` px wide is told by, in 400ths of its width: as much smaller than
 * its own as the canvas's least is than a step's, so that by that least the canvas lays it no smaller.
 */
export function stepLetters(width: number): number {
  return Math.round(((statementLetters(width) * LEAST_LETTERS) / STEP_LETTERS) * 100) / 100;
}

/** The spaces a line may break at: every one but those that hold a formula, or a number and its unit, together. */
export const BREAKS = /[^\S\u00a0\u2007\u202f\ufeff]+/;
const HOLDS = /[\u00a0\u2007\u202f\ufeff]+/;

/** What tells the seconds of Russian, "5 с", from its word "с", "with", as in "5 с мамой": no word they go with. */
const SECONDS = String.raw`с(?=\.|\s*(?:$|[,;:!?)\]»”"…=<>+−–—×·÷/])|\s+(?:и|или|а|но|в|на|за|до|от|по|после)\s)`;
/** The short units of a number, the squares and cubes of a length and its speeds. */
const UNIT = String.raw`(?:(?:km|cm|mm|m|км|см|мм|м)(?:[²³]|\/(?:h|min|s|ч|мин|с))?|kg|g|ml|l|min|h|s|кг|г|мл|л|мин|ч|р\.|°[CС]|${SECONDS})(?![\p{L}\p{N}])`;
/** A number, its thousands apart or not, a digit of them hidden by a star or not, and one with its unit. */
const NUMBER = String.raw`(?:\d[\d*\p{So}]{0,2}(?:\s[\d*\p{So}]{3})+|\d+)(?:[.,/]\d+)*(?!\d)`;
const MEASURE = String.raw`${NUMBER}(?:\s+${UNIT}|\s*%)?`;
/** What stands on a side of a sign: a number, letters or signs for digits, "A" and "★3", or a blank, in brackets or not. */
const VALUE = String.raw`(?<![\p{L}\p{N}.,/])\(*(?:${MEASURE}|\p{Lu}{1,3}|\p{L}|\d*[?…*\p{So}][\d?…*\p{So}]*)(?![\p{L}\p{N}])\)*`;
const MEASURES = new RegExp(String.raw`(?<![\p{L}\p{N}.,/])${MEASURE}`, "gu");
const SUMS = new RegExp(String.raw`${VALUE}(?:\s+[-+−–×·÷:=<>≤≥≈]\s+${VALUE})+`, "gu");
/** The space after a sign, and after one with no number before it, as in a sentence. */
const SIGNED = /(?<=(?:^|\s)[-+−–×·÷:=<>≤≥≈])\s+/g;
const LOOSE = new RegExp(String.raw`(?<=(?:^|\s)[+−×÷=])\s+(?=${VALUE})`, "gu");
/** The longest sum or equality that stands whole on one line, characters: half a line of a phone. */
const SHORT = 16;

/** The text with the spaces a pattern finds made no-break ones, as many as they were; those that are, stay. */
const hold = (text: string, spaces: RegExp = /\s+/g): string =>
  text.replace(spaces, (found) => found.replace(/[^\S\u00a0\u2007\u202f\ufeff]/g, "\u00a0"));

/** Holds each part of a sum on one line, a long one as `long` does; the spaces between, a group of `at`, stay. */
const heldParts = (sum: string, at: RegExp, long: (part: string) => string): string =>
  sum
    .split(at)
    .map((part, i) => (i % 2 === 1 ? part : part.length <= SHORT ? hold(part) : long(part)))
    .join("");

/**
 * A short sum held whole; a long one breaks before its "=", a long side of it before each "+" and "−",
 * and a long product before each sign.
 */
const heldSum = (sum: string): string =>
  sum.length <= SHORT
    ? hold(sum)
    : heldParts(sum, /(\s)(?=[=<>≤≥≈]\s)/, (side) =>
        heldParts(side, /(\s)(?=[-+−–]\s)/, (product) => hold(product, SIGNED)),
      );

/**
 * The text with what is read as one held on one line, its spaces made no-break ones: a "%" and a short
 * unit to their number, the thousands of a number, a ratio, a short sum or equality, and a sign to the
 * number after it. As long as it was, and for the eye alone: an answer is sent, and words are read
 * aloud, as they came.
 */
export const heldText = (text: string): string =>
  hold(
    hold(text, /(?<=\S)\s+(?=%)/g)
      .replace(MEASURES, (measure) => hold(measure))
      .replace(SUMS, heldSum),
    LOOSE,
  );

/**
 * A word as a line takes it: whole, or where it is too wide for any, cut at the spaces that hold it, a
 * part empty where one stands at its end.
 */
export const partsOf = (word: string, fits: (line: string) => boolean): readonly string[] =>
  fits(word) ? [word] : word.split(HOLDS);

/** The lines of text as wide as `fits` lets them be, word by word; a word too wide stands alone. */
export function wrapped(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  let line = "";
  const words = heldText(text)
    .split(BREAKS)
    .flatMap((each) => partsOf(each, fits));
  for (const word of words.filter((each) => each !== "")) {
    const longer = line === "" ? word : `${line} ${word}`;
    if (line !== "" && !fits(longer)) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  if (line !== "") lines.push(line);
  return lines.length === 0 ? [""] : lines;
}

/** How many of the picture's px a CSS px of a module's picture takes, as its text is to the screen's. */
const PX = SIZE / 20;
/** The room above a picture, under the paragraph before it. */
const GAP = Math.round(LINE / 3);

/** The statement drawn as a PNG `width` px wide, as tall as its lines. */
export function statementPicture(text: string, width?: number): Promise<Blob> {
  return statementPictureOf([{ text }], width);
}

/** A picture of the module decoded, or none when it cannot be: the statement goes on without it. */
async function decoded(picture: Blob): Promise<HTMLImageElement | undefined> {
  const image = new Image();
  image.src = URL.createObjectURL(picture);
  try {
    await image.decode();
    return image;
  } catch {
    URL.revokeObjectURL(image.src);
    return undefined;
  }
}

/** A piece laid out: its lines of text, or its picture at the size it is drawn, its options apart. */
type Laid =
  | { readonly lines: readonly string[] }
  | {
      readonly image: HTMLImageElement;
      readonly width: number;
      readonly height: number;
      readonly options?: OptionsLaid;
    };

/**
 * The room an option of a picture has at least before its row is drawn as it is, px: some 72 CSS px
 * of a phone, of which an option fills two thirds.
 */
const OPTION = 4.5 * SIZE;

/**
 * The `count` options a picture shows in one row, laid out larger, at `most` of its pixel, where the
 * row squeezed into the `room` would leave each too little: none where it does not, or the picture is
 * no such row.
 */
function optionsLaid(
  image: HTMLImageElement,
  count: number,
  room: number,
  most: number,
): OptionsLaid | undefined {
  if (image.naturalWidth * most <= room || room / count >= OPTION) return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) return undefined;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const cuts = optionsIn(context.getImageData(0, 0, canvas.width, canvas.height), count);
  return cuts === undefined ? undefined : layOptions(cuts, room, most, GAP);
}

/** Draws a picture at its place: whole, or its options each at its own. */
function drawn(
  context: CanvasRenderingContext2D,
  { image, width, height, options }: Exclude<Laid, { readonly lines: readonly string[] }>,
  left: number,
  top: number,
): void {
  if (options === undefined) {
    context.drawImage(image, left, top, width, height);
    return;
  }
  for (const { cut, x, y } of options.options) {
    const [across, down] = [cut.right - cut.left, cut.bottom - cut.top];
    const to = [left + x, top + y, across * options.scale, down * options.scale] as const;
    context.drawImage(image, cut.left, cut.top, across, down, ...to);
  }
}

/**
 * The statement's pieces drawn as one PNG `width` px wide, the device's by default, each under the
 * one before, as tall as they are.
 */
export async function statementPictureOf(
  pieces: readonly StatementPiece[],
  width: number = statementWidth(),
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context to draw the statement");
  context.font = FONT;
  const room = width - 2 * PAD;
  const laid = await Promise.all(
    pieces.map(async (piece): Promise<Laid | undefined> => {
      if ("text" in piece)
        return { lines: wrapped(piece.text, (line) => context.measureText(line).width <= room) };
      const image = await decoded(piece.picture);
      if (image === undefined || image.naturalWidth === 0 || image.naturalHeight === 0)
        return undefined;
      const own = (piece.width ?? image.naturalWidth) * PX;
      const across = Math.min(room, own);
      const options =
        piece.options === undefined
          ? undefined
          : optionsLaid(image, piece.options, room, own / image.naturalWidth);
      if (options !== undefined) return { image, width: room, height: options.height, options };
      return { image, width: across, height: (across * image.naturalHeight) / image.naturalWidth };
    }),
  );
  const shown = laid.filter((piece) => piece !== undefined);
  const heightOf = (piece: Laid) =>
    "lines" in piece ? piece.lines.length * LINE : GAP + piece.height;
  canvas.width = width;
  canvas.height = Math.ceil(2 * PAD + shown.reduce((sum, piece) => sum + heightOf(piece), 0));
  // A size set resets the context's state: the font and the colours again.
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = FONT;
  context.fillStyle = INK;
  context.textBaseline = "middle";
  let top = PAD;
  for (const piece of shown) {
    if ("lines" in piece) {
      for (const [i, line] of piece.lines.entries())
        context.fillText(line, PAD, top + (i + 0.5) * LINE);
    } else {
      drawn(context, piece, (width - piece.width) / 2, top + GAP);
      URL.revokeObjectURL(piece.image.src);
    }
    top += heightOf(piece);
  }
  return pngOf(canvas);
}
