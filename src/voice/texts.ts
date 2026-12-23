// What a speaker button reads: the open texts of a module that the learner reads anyway, each
// a phrase in the module's text language — what a hint gives; a lesson's explanation; and a
// worked example's statement and the parts of its demo that are open. Pictures are not read, nor
// their `alt`: a screen reader reads that. No DOM.
import type * as open from "@altnovatrail/spec/formatv0/open";

/** A text spoken in a language of its own: the voice is the language's. */
export interface Phrase {
  readonly text: string;
  /** A tag of BCP 47; none when the module does not say, and then nothing speaks it. */
  readonly language: string | undefined;
}

/** The phrases of texts in one language, the empty ones left out. */
function phrases(texts: readonly (string | undefined)[], language: string | undefined): Phrase[] {
  return texts.flatMap((text) =>
    text === undefined || text.trim() === "" ? [] : [{ text, language }],
  );
}

/** The texts of a statement's paragraphs, its pictures left out. */
function paragraphs(parts: readonly open.StatementPart[]): (string | undefined)[] {
  return parts.map((part) => (part.picture === undefined ? part.text : undefined));
}

/** What a hint gives before the first wrong answer: the givens, the unknown, the cards, the question. */
export function hintPhrases(
  task: open.Task,
  techniques: readonly string[],
  question: string | undefined,
  catalog: open.Techniques | undefined,
  language: string | undefined,
): Phrase[] {
  return phrases(
    [...(task.givens ?? []), task.unknown, ...cardTexts(techniques, catalog), question],
    language,
  );
}

/** The title and description of each card of techniques the catalog names. */
function cardTexts(
  ids: readonly string[],
  catalog: open.Techniques | undefined,
): (string | undefined)[] {
  return ids.flatMap((id) => {
    const technique = catalog?.techniques[id];
    return technique === undefined ? [] : [technique.title, technique.description];
  });
}

/** An explanation of a lesson: its paragraphs and the items of its lists, its pictures left out. */
export function explanationPhrases(
  parts: readonly open.ExplanationPart[],
  language: string | undefined,
): Phrase[] {
  return phrases(
    parts.flatMap((part): readonly (string | undefined)[] =>
      part.numbered_list !== undefined
        ? part.numbered_list
        : part.picture === undefined
          ? [part.text]
          : [],
    ),
    language,
  );
}

/**
 * A worked example: its statement and the parts of its demo the learner opened, from the first. A
 * hidden demo is out of sight, and none of it is read.
 */
export function examplePhrases(
  example: open.WorkedExample,
  opened: number,
  hidden: boolean,
  language: string | undefined,
): Phrase[] {
  const shown = hidden ? [] : example.demo.slice(0, opened);
  const demo = shown.map((part) => (part.picture === undefined ? part.text : undefined));
  return phrases([...paragraphs(example.statement), ...demo], language);
}
