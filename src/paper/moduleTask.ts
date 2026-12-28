// A task of a module solved on the sheet of a task from paper, one at a time, as the engine gives
// them: its statement in pieces for the picture of statement.ts — its paragraphs and its pictures
// from the module's media, in their order —, the options of the answer api gives with the attempt,
// which canvas keeps behind "Answer options" on the tracing paper, whether the statement asks for one
// of "these" and they stand open, the option tapped as `SubmitWork` takes it, and the handwriting as the crop of the strokes without the tracing paper.
// Options stand on a task of one answer slot alone. No DOM.
import type {
  ItemVerdict,
  LastAnswer,
  WorkSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { ExportedWork, Media, OptionTries, OptionVerdict } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { MessageInitShape } from "@bufbuild/protobuf";
import type { Words } from "../i18n/words.ts";
import type { Tapped } from "../solving/attempt.ts";
import { namesOptions } from "./options.ts";
import type { LastTry, PaperVerdict } from "./solve.ts";

/**
 * A piece of a statement: a paragraph, or a picture of the module with its width in CSS px, and how
 * many options of the answer it shows, each under its letter.
 */
export type StatementPiece =
  | { readonly text: string }
  | { readonly picture: Blob; readonly width?: number; readonly options?: number };

/**
 * The one answer slot of a task and the options of its answer, which stand behind "Answer options"
 * on the tracing paper or stand open; `bound` when an option alone is its answer: the slot is bound
 * `choice`, or the attempt goes by a tap.
 */
export interface AnswerOptions {
  readonly item: number;
  readonly slot: number;
  readonly options: readonly string[];
  readonly bound: boolean;
}

/**
 * The options api gave with the attempt, on the task's one answer slot, the answer by one alone when
 * api says so, `byTap`: none with fewer than two, or on a task of another number of slots.
 */
export function answerOptionsOf(
  task: open.Task,
  options: readonly string[],
  byTap = false,
): AnswerOptions | undefined {
  const slots = task.items.flatMap((item, i) =>
    (item.answer_slots ?? []).map((slot, s) => ({
      item: i + 1,
      slot: s + 1,
      bound: byTap || slot.binding === "choice",
    })),
  );
  const [one] = slots;
  return slots.length !== 1 || one === undefined || options.length < 2
    ? undefined
    : { ...one, options };
}

/** A question that picks one of "these", in the words each language of the modules asks it by. */
const OF_THESE = [
  /\bwhich of these\b[^.?!]*\?/i,
  /(?<!\p{L})как\p{L}+ из этих(?!\p{L})[^.?!]*\?/iu,
];

/** Its words alone, a space round each: a word is looked for whole, and "1" is not in "15". */
const wordsOf = (text: string) => ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/**
 * Whether the statement asks to pick one of "these", and these are the options of its answer: a child
 * would look on the sheet for numbers that stand behind a button. A statement that names every option
 * itself has them in sight.
 */
export function asksOfThese(task: open.Task, options: readonly string[]): boolean {
  const text = [...task.statement, ...task.items].map((part) => part.text ?? "").join("\n");
  if (!OF_THESE.some((asks) => asks.test(text))) return false;
  const said = wordsOf(text);
  return !options.every((option) => said.includes(wordsOf(option)));
}

/** The last answer api gave, as the task keeps it: none when api gave none. */
export function lastTryOf(last: LastAnswer | undefined): LastTry | undefined {
  return last === undefined || last.answerOptions.length === 0
    ? undefined
    : { options: [...last.answerOptions], removed: last.removedOption };
}

/** The options the tracing paper shows: on the last answer the options left, in their order. */
export function shownOf(
  options: AnswerOptions | undefined,
  last: LastTry | undefined,
): AnswerOptions | undefined {
  return options === undefined || last === undefined
    ? options
    : { ...options, options: last.options };
}

/**
 * How the band of options stands: on the last answer, blue under two pips and its words, while it
 * is not solved; once the answers are used up, grey — one pip where the first wrong option used
 * them up, a choice of two, two after a last answer —; of a task taken away, grey too, with the
 * words that it is closed; else as always.
 */
export function triesOf(
  task: {
    readonly lastAnswer?: LastTry;
    readonly usedUp?: true;
    readonly stopped?: true;
    readonly solved?: true;
  },
  words: Words,
): OptionTries | undefined {
  if (task.stopped === true) return { state: "spent", tries: 1, line: words.text("task.stopped") };
  if (task.usedUp === true) {
    return {
      state: "spent",
      tries: task.lastAnswer === undefined ? 1 : 2,
      line: words.text("task.no-tries"),
    };
  }
  if (task.lastAnswer === undefined || task.solved === true) return undefined;
  return { state: "last", tries: 2, line: words.text("task.last-try") };
}

/** Whether the task asks for writing too: an answer slot not bound `choice`. */
export function writesOn(task: open.Task): boolean {
  return task.items.some((item) =>
    (item.answer_slots ?? []).some((slot) => slot.binding !== "choice"),
  );
}

/**
 * The options as the attempt left them, by the verdicts of its last submission: the option its one
 * slot was answered with, by its index, and what it came to; nothing when that answer is none of
 * the options.
 */
export function judgedOf(
  options: AnswerOptions | undefined,
  items: readonly ItemVerdict[],
): { chosen?: number; optionVerdicts?: readonly (OptionVerdict | null)[] } {
  if (options === undefined) return {};
  const slot = items
    .flatMap((item) => item.answerSlots)
    .find((one) => one.answerSlot?.item === options.item && one.answerSlot.slot === options.slot);
  const at = slot?.value === undefined ? -1 : options.options.indexOf(slot.value);
  if (at < 0) return {};
  const came = optionVerdictOf(slot?.verdict);
  return {
    chosen: at,
    ...(came === null
      ? {}
      : { optionVerdicts: options.options.map((_, i) => (i === at ? came : null)) }),
  };
}

/** What an option came to, by the verdict of its slot: none but correct and not yet. */
export function optionVerdictOf(verdict: string | undefined): OptionVerdict | null {
  return verdict === "correct" ? "correct" : verdict === "not_yet" ? "not_yet" : null;
}

/** The options with what the one tapped came to: the others as they were. */
export function withVerdict(
  verdicts: readonly (OptionVerdict | null)[] | undefined,
  count: number,
  at: number,
  came: OptionVerdict | null,
): readonly (OptionVerdict | null)[] {
  const all =
    verdicts?.length === count ? [...verdicts] : Array.from({ length: count }, () => null);
  if (came !== null) all[at] = came;
  return all;
}

/** The option tapped as `SubmitWork` takes it: none with no option. */
export function tappedOf(options: AnswerOptions | undefined, at: number | undefined): Tapped[] {
  const value = at === undefined ? undefined : options?.options[at];
  return options === undefined || value === undefined
    ? []
    : [{ answerSlot: { item: options.item, slot: options.slot }, value }];
}

/** The verdict of an option tapped: what the card says was read is the option. */
export function choseOf(verdict: PaperVerdict, option: string | undefined): PaperVerdict {
  if (option === undefined) return verdict;
  if (verdict.kind !== "correct" && verdict.kind !== "not-yet" && verdict.kind !== "so-far")
    return verdict;
  return { ...verdict, read: option, chose: true };
}

/**
 * The crop of the strokes alone, without the tracing paper, a PNG: the handwriting of a task of a
 * module, which `SubmitWork` takes as `SheetWork.crop`; none with no stroke.
 */
async function strokesCropOf(work: ExportedWork | null): Promise<Uint8Array | undefined> {
  if (work === null || !("strokes" in work) || work.strokes === undefined) return undefined;
  return new Uint8Array(await work.strokes.arrayBuffer());
}

/** The handwriting of a task of a module for `SubmitWork`: none with no stroke. */
export async function sheetWorkOf(
  work: ExportedWork | null,
): Promise<MessageInitShape<typeof WorkSchema> | undefined> {
  const crop = await strokesCropOf(work);
  return crop === undefined ? undefined : { surface: { case: "sheet", value: { crop } } };
}

/**
 * The statement's pieces, in its order: each paragraph, and each picture from the module's media
 * with its width, a picture that does not come the words of what it shows, or nothing; then each
 * item's question, numbered when there are more than one.
 */
export async function statementPiecesOf(
  task: open.Task,
  media: Media,
): Promise<readonly StatementPiece[]> {
  const slots = task.items.flatMap((item) => item.answer_slots ?? []);
  const options = (slots.length === 1 ? slots[0]?.options : undefined) ?? [];
  const pieces = await Promise.all(
    task.statement.map(async (part): Promise<StatementPiece | undefined> => {
      if (part.text !== undefined && part.text.trim() !== "") return { text: part.text.trim() };
      if (part.picture === undefined) return undefined;
      const alt = part.alt?.trim() ?? "";
      try {
        const picture = await media(part.picture);
        return {
          picture,
          ...(part.width === undefined ? {} : { width: part.width }),
          ...(namesOptions(alt, options) ? { options: options.length } : {}),
        };
      } catch {
        return alt === "" ? undefined : { text: alt };
      }
    }),
  );
  const many = task.items.length > 1;
  const items = task.items.flatMap((item, i) => {
    const text = item.text?.trim() ?? "";
    return text === "" ? [] : [{ text: many ? `${i + 1}. ${text}` : text }];
  });
  return [...pieces.filter((piece) => piece !== undefined), ...items];
}
