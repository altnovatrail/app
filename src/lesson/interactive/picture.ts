// The picture of a step of a lesson on the tracing paper, which app draws and canvas lays as the
// paper of the source "lesson": the stage's chip at the top, the step's statement in the screen's
// own bold sans-serif with each word that is a place at the box it is drawn in — the box canvas
// reads a mark against —, and under it the instruction in blue after a pen. A step
// is drawn as tall as the tallest of the steps it is given with, its stage's, so that the widget's
// panel under the paper does not move under the learner's strokes from step to step. The layout is apart from the drawing, so that it
// is held without a canvas.
import type { StatementWord } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { pngOf } from "../../canvas/png.ts";
import { BREAKS, heldText, partsOf, statementWidth, wrapped } from "../../paper/statement.ts";

/** The picture's padding, the chip's height and room, and the gaps between its parts, px. */
const PAD = 40;
const CHIP_HEIGHT = 46;
const CHIP_ROOM = 20;
const GAP = 18;
/** The statement's letters and lines, and the instruction's, px. */
const SIZE = 44;
const LINE = 55;
/**
 * How far under the middle of its line the box of a word has its own. Canvas gives a stroke to the word
 * whose middle is nearest: so the gap between two lines, down to the capitals of the lower, is the word's
 * above it, as a word is far more often underlined than overlined, and a stroke on the letters is theirs.
 */
const UNDER = 5;
const INSTRUCTION = 30;
const INSTRUCTION_LINE = 41;
const PEN = 32;
const FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONTS = {
  chip: `700 22px ${FAMILY}`,
  statement: `700 ${SIZE}px ${FAMILY}`,
  instruction: `600 ${INSTRUCTION}px ${FAMILY}`,
} as const;
const INK = "#1D1D1F";
const BLUE = "#0066CC";

/** How wide a text is in a font, px. */
export type Measure = (text: string, font: string) => number;

/** A piece of the statement as it flows: its text, its place's ID, and whether a space comes before it. */
export interface Token {
  readonly text: string;
  readonly word?: string;
  readonly space: boolean;
}

/** The statement's pieces as tokens: a place's piece whole, a piece of text word by word. */
export function tokensOf(pieces: readonly open.StepStatementPart[]): readonly Token[] {
  const tokens: Token[] = [];
  let spaced = false;
  // Held as one text: a number may be a place, and its "%" the piece after it.
  const held = heldText(pieces.map((piece) => piece.text).join(""));
  let from = 0;
  for (const piece of pieces) {
    const own = held.slice(from, from + piece.text.length);
    from += piece.text.length;
    // Between two parts, and beside an empty one at either end, stands a space.
    const parts = own.split(BREAKS);
    if (piece.word !== undefined) {
      const text = parts.filter((part) => part !== "").join(" ");
      if (text !== "") {
        tokens.push({ text, word: piece.word, space: spaced || parts[0] === "" });
      }
      spaced = parts.at(-1) === "" && piece.text !== "";
      continue;
    }
    for (const [i, part] of parts.entries()) {
      if (i > 0) spaced = true;
      if (part === "") continue;
      tokens.push({ text: part, space: spaced });
      spaced = false;
    }
  }
  return tokens;
}

/** A token at its place: its line from 0 and its x on it, and its width. */
export interface Placed extends Token {
  readonly line: number;
  readonly x: number;
  readonly width: number;
}

/**
 * The tokens in lines no wider than `room`, greedily, broken where a space is, so that a place keeps
 * the sign after it; a token too wide stands alone.
 */
export function flowed(tokens: readonly Token[], width: (text: string) => number, room: number) {
  const placed: Placed[] = [];
  const space = width(" ");
  const flow: Token[] = [];
  let spaced = false;
  for (const token of tokens) {
    const { text, word } = token;
    const parts = word === undefined ? partsOf(text, (part) => width(part) <= room) : [text];
    spaced ||= token.space;
    for (const [i, part] of parts.entries()) {
      if (i > 0) spaced = true;
      if (part === "") continue;
      flow.push({ ...token, text: part, space: spaced });
      spaced = false;
    }
  }
  // How wide each is with all that no space parts from it, its own width where they fit no line.
  const needs = flow.map((token) => width(token.text));
  for (let i = flow.length - 2; i >= 0; i -= 1) {
    const whole = (needs[i] ?? 0) + (needs[i + 1] ?? 0);
    if (flow[i + 1]?.space === false && whole <= room) needs[i] = whole;
  }
  let line = 0;
  let x = 0;
  for (const [i, token] of flow.entries()) {
    const across = width(token.text);
    let gap = token.space && x > 0 ? space : 0;
    if (x > 0 && x + gap + (needs[i] ?? across) > room) {
      line += 1;
      x = 0;
      gap = 0;
    }
    placed.push({ ...token, line, x: x + gap, width: across });
    x += gap + across;
  }
  return { placed, lines: placed.length === 0 ? 0 : line + 1 };
}

/** A step laid out: the picture's size, the chip's box, the statement's tokens and the instruction's lines. */
export interface Laid {
  readonly width: number;
  readonly height: number;
  readonly chip: { readonly text: string; readonly width: number };
  readonly tokens: readonly Placed[];
  /** The top of the statement's first line, and of the instruction's. */
  readonly statementTop: number;
  readonly instructionTop: number;
  readonly instruction: readonly string[];
  readonly words: readonly StatementWord[];
}

/** The lines of a step's statement and instruction at a width, as `lay` counts them. */
function linesOf(step: open.WalkthroughStep, measure: Measure, width: number) {
  const room = width - 2 * PAD;
  const statement = flowed(
    tokensOf(step.statement ?? []),
    (text) => measure(text, FONTS.statement),
    room,
  );
  const instruction =
    step.instruction === undefined
      ? []
      : wrapped(step.instruction, (line) => measure(line, FONTS.instruction) <= room - PEN - 12);
  return { statement, instruction };
}

/**
 * A step laid out `width` px wide under its stage's chip, as tall as the tallest of `stage`, the
 * steps of its stage; the boxes of its words, by the format's pattern of a place's ID, in the
 * picture's px.
 */
export function lay(
  step: open.WalkthroughStep,
  stage: readonly open.WalkthroughStep[],
  chip: string,
  measure: Measure,
  width: number,
): Laid {
  const own = linesOf(step, measure, width);
  const all = stage.map((each) => linesOf(each, measure, width));
  const statementLines = Math.max(own.statement.lines, ...all.map((each) => each.statement.lines));
  const instructionLines = Math.max(
    own.instruction.length,
    ...all.map((each) => each.instruction.length),
  );
  const statementTop = PAD + CHIP_HEIGHT + GAP;
  const instructionTop = statementTop + statementLines * LINE + (statementLines > 0 ? GAP : 0);
  const height = Math.ceil(instructionTop + instructionLines * INSTRUCTION_LINE + PAD);
  const words = own.statement.placed.flatMap((token) =>
    token.word === undefined
      ? []
      : [
          {
            id: token.word,
            box: {
              x: PAD + token.x,
              y: statementTop + (token.line + 0.5) * LINE + UNDER - SIZE / 2,
              width: Math.max(1, token.width),
              height: SIZE,
            },
          },
        ],
  );
  return {
    width,
    height,
    chip: { text: chip, width: measure(chip, FONTS.chip) + 2 * CHIP_ROOM },
    tokens: own.statement.placed,
    statementTop,
    instructionTop,
    instruction: own.instruction,
    words,
  };
}

/** The colours of a stage's chip, its background and its text. */
export type Chip = readonly [background: string, text: string];

/** A step's picture and its words, as canvas takes them. */
export interface StepPicture {
  readonly statement: Blob;
  readonly words: readonly StatementWord[];
}

/** A step drawn as a PNG, the device's statement width by default. */
export async function stepPicture(
  step: open.WalkthroughStep,
  stage: readonly open.WalkthroughStep[],
  chip: { readonly text: string; readonly colours: Chip },
  width: number = statementWidth(),
): Promise<StepPicture> {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context to draw the step");
  const measure: Measure = (text, font) => {
    context.font = font;
    return context.measureText(text).width;
  };
  const laid = lay(step, stage, chip.text, measure, width);
  canvas.width = laid.width;
  canvas.height = laid.height;
  // A size set resets the context's state.
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = chip.colours[0];
  context.beginPath();
  context.roundRect(PAD, PAD, laid.chip.width, CHIP_HEIGHT, CHIP_HEIGHT / 2);
  context.fill();
  context.textBaseline = "middle";
  context.font = FONTS.chip;
  context.fillStyle = chip.colours[1];
  context.fillText(laid.chip.text, PAD + CHIP_ROOM, PAD + CHIP_HEIGHT / 2);
  context.font = FONTS.statement;
  context.fillStyle = INK;
  for (const token of laid.tokens) {
    context.fillText(token.text, PAD + token.x, laid.statementTop + (token.line + 0.5) * LINE);
  }
  if (laid.instruction.length > 0) {
    context.save();
    context.translate(PAD, laid.instructionTop + (INSTRUCTION_LINE - PEN) / 2);
    context.scale(PEN / 24, PEN / 24);
    context.strokeStyle = BLUE;
    context.lineWidth = 2;
    context.lineJoin = "round";
    context.stroke(new Path2D("M4 20l4.5-1 10.5-10.5-3.5-3.5-10.5 10.5z"));
    context.restore();
    context.font = FONTS.instruction;
    context.fillStyle = BLUE;
    for (const [i, line] of laid.instruction.entries()) {
      context.fillText(line, PAD + PEN + 12, laid.instructionTop + (i + 0.5) * INSTRUCTION_LINE);
    }
  }
  return { statement: pngOf(canvas), words: laid.words };
}
