import ICONS_FILE from "@altnovatrail/spec/format/icons.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { iconLook, iconOfMessage } from "./icons.ts";

describe("an icon's look", () => {
  it("is its glyph's paths and its colour's gradient and ink, as the format's list draws them", () => {
    expect(iconLook({ glyph: "star", colour: "blue" })).toEqual({
      stroke: ICONS_FILE.glyphs.star.stroke,
      from: ICONS_FILE.colours.blue.from,
      to: ICONS_FILE.colours.blue.to,
      ink: ICONS_FILE.colours.blue.ink,
    });
  });

  it("has the filled parts of a glyph that has them", () => {
    expect(iconLook({ glyph: "checkerboard", colour: "purple" })?.fill).toBe(
      ICONS_FILE.glyphs.checkerboard.fill,
    );
  });

  it("is none for no icon, or for a glyph or a colour the list does not hold: the tile's letter", () => {
    expect(iconLook(undefined)).toBeUndefined();
    expect(iconLook({ glyph: "rocket", colour: "blue" })).toBeUndefined();
    expect(iconLook({ glyph: "star", colour: "gold" })).toBeUndefined();
    // A name of Object's prototype is no code of the list.
    expect(iconLook({ glyph: "toString", colour: "constructor" })).toBeUndefined();
  });
});

describe("a course's icon from the answer", () => {
  it("is its codes, and none for a message unset or empty", () => {
    expect(iconOfMessage({ glyph: "star", colour: "blue" })).toEqual({
      glyph: "star",
      colour: "blue",
    });
    expect(iconOfMessage(undefined)).toBeUndefined();
    expect(iconOfMessage({ glyph: "", colour: "" })).toBeUndefined();
  });
});
