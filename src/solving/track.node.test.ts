// The words of a reading's track: a step is named by its place among the models, never by a model.
import { describe, expect, it } from "vitest";
import { stepWord } from "./track.ts";

const track = (models: number) =>
  Array.from({ length: models }, (_, place) => stepWord(place, models));

describe("the words of the track", () => {
  it("are a quick, a closer and the closest look for three models", () => {
    expect(track(3)).toEqual(["task.track-quick", "task.track-closer", "task.track-closest"]);
  });

  it("have no step between for two models, and a closer look each between for four", () => {
    expect(track(2)).toEqual(["task.track-quick", "task.track-closest"]);
    expect(track(4)).toEqual([
      "task.track-quick",
      "task.track-closer",
      "task.track-closer",
      "task.track-closest",
    ]);
  });
});
