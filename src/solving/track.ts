// The steps of a reading's track, a step a model of the Check: named by its place, the same for
// every account, so that no model is named to the learner. Each step shows the icon of its place;
// only the one that reads says its word, so that the track keeps to one row of the card.

/** A step by its place: the model asked first, the last, or one between. */
export type Step = "quick" | "closer" | "closest";

/** The step of a place among as many models: with two there is no step between. */
export function stepOf(place: number, models: number): Step {
  if (place === 0) return "quick";
  return place === models - 1 ? "closest" : "closer";
}

/** The word of a step by its place among as many models. */
export function stepWord(place: number, models: number): TrackWord {
  return WORDS[stepOf(place, models)];
}

/** The icon of a step: a quick look an eye, a closer one a lens, the closest a microscope. */
export const STEP_ICONS = {
  quick: "look-quick",
  closer: "look-closer",
  closest: "look-closest",
} as const satisfies Record<Step, string>;

const WORDS = {
  quick: "task.track-quick",
  closer: "task.track-closer",
  closest: "task.track-closest",
} as const satisfies Record<Step, string>;

type TrackWord = (typeof WORDS)[Step];
