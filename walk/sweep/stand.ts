// What the sweep's page measures and how it is asked, for both sides: the page in the browser and the
// run in Node. Neither the DOM's types nor Node's stand here.

/** A box on the screen, client px. */
export type Box = readonly [left: number, top: number, right: number, bottom: number];

/** Where the parts of a step's card stand, as the page measured them once they were still. */
export interface Stand {
  /** The step the widget lays, by its place in its segment, from 0; none without a widget. */
  readonly step: number | null;
  readonly zoom: number;
  /** The picture of the step's words, and the widget's panel under it; none where one is not laid. */
  readonly paper: Box | null;
  readonly panel: Box | null;
  /** The pills of the top bar, the lesson's and the learner's, and the tutor's plaque. */
  readonly pills: readonly Box[];
  readonly plaque: Box | null;
  /** The plaque stands in the middle, over the sheet's foot, and not beside the card. */
  readonly over: boolean;
  /** The choices over the plaque's row, in their order: how much of each is in sight, of its height, px. */
  readonly choices: readonly (readonly [seen: number, height: number])[];
  /** Where the first line of the statement begins, and how tall its letters are drawn. */
  readonly line: readonly [left: number, top: number];
  readonly letters: number;
}

/** The tags by the parts a hint shows, as the widget laid them. */
export interface Tagged {
  readonly tags: number;
  /** What the widget has written under a tag. */
  readonly words: readonly string[];
}

/** The card in one frame: its picture and its panel, each "" while it is out of sight. */
export type Shown = readonly [paper: string, panel: string];

/** What the sheet is made to answer a check of marks by. */
export type Judgement =
  | { readonly verdict: "right" }
  | { readonly verdict: "not_yet"; readonly text: string; readonly trap: boolean };

/** What a step shows as it opens, after a wrong answer, after Hint and after the right one. */
export type Moment = "opening" | "wrong" | "hint" | "right";

/** One thing done at a step, and the moment it leads to. */
export type Act =
  /** An option of the plaque pressed. */
  | { readonly do: "choose"; readonly option: number; readonly to: "wrong" | "right" }
  /** A state told as the learner's, and Check where the step waits for it. */
  | {
      readonly do: "tell";
      readonly state: unknown;
      readonly move?: unknown;
      readonly check: boolean;
      readonly to: "wrong" | "right";
    }
  /** The marks judged, by Check or, where the step is a single choice, at the tap. */
  | {
      readonly do: "judge";
      readonly judgement: Judgement;
      readonly check: boolean;
      readonly to: "wrong" | "right";
    }
  | { readonly do: "unsure"; readonly to: "right" }
  | { readonly do: "hint"; readonly to: "hint" };

/** The page's own hand on the sheet, `sweep` of its window. */
export interface SweepPage {
  /** How many strokes the learner's sheet has. */
  readonly strokes: () => number;
  /** Where the card stands once it is still; refused where it never is, or its widget failed. */
  readonly still: () => Promise<Stand>;
  /** Does an act, and says where the card stands after it; null where the step has none such. */
  readonly play: (act: Act) => Promise<Stand | null>;
  /** Goes on to the next step: where its card stands, and what the screen showed on the way. */
  readonly next: () => Promise<{ readonly stand: Stand; readonly shown: readonly Shown[] }>;
}

/** What the page draws: a lesson with its texts in one language, and its widgets' files. */
export interface Setup {
  readonly lesson: unknown;
  readonly classes?: unknown;
  readonly files: Readonly<Record<string, string>>;
}
