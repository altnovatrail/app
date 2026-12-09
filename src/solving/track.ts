// The words of a reading's track, a step a model of the Check: named by its place, the same for
// every account, so that no model is named to the learner.

/** The word of a step by its place among as many models: with two there is no step between. */
export function stepWord(place: number, models: number): TrackWord {
  if (place === 0) return "task.track-quick";
  return place === models - 1 ? "task.track-closest" : "task.track-closer";
}

type TrackWord = "task.track-quick" | "task.track-closer" | "task.track-closest";
