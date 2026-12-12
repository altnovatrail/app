// The icons of modules and courses: a glyph and an icon colour of the module format's closed list,
// which `@altnovatrail/spec` gives as `format/icons.json`. A manifest or a course names them by their
// codes; a code this build's list does not hold — one a later version of the format brought — is
// no icon, and the tile keeps its letter. No DOM.

import ICONS_FILE from "@altnovatrail/spec/format/icons.json" with { type: "json" };
import type { Icons } from "@altnovatrail/spec/formatv0";

const ICONS: Icons = ICONS_FILE as Icons;

/** An icon by its codes, as a manifest's open view and `ListCourses` give it. */
export interface IconCodes {
  readonly glyph: string;
  readonly colour: string;
}

/** How an icon is drawn: its glyph's paths in a box of 24, and its colour's gradient and ink. */
export interface IconLook {
  /** The glyph's lines, drawn with a stroke of 2. */
  readonly stroke: string;
  /** The glyph's filled parts; none for a glyph of lines alone. */
  readonly fill?: string;
  /** The gradient the glyph stands on, from its top left to its bottom right. */
  readonly from: string;
  readonly to: string;
  /** The colour's ink on white: the glyph and the dashed edge of a tile not connected. */
  readonly ink: string;
}

/** The look of an icon; none for no icon, or for a glyph or a colour the list does not hold. */
export function iconLook(icon: IconCodes | undefined): IconLook | undefined {
  if (icon === undefined) return undefined;
  const glyph = Object.hasOwn(ICONS.glyphs, icon.glyph)
    ? ICONS.glyphs[icon.glyph as keyof Icons["glyphs"]]
    : undefined;
  const colour = Object.hasOwn(ICONS.colours, icon.colour)
    ? ICONS.colours[icon.colour as keyof Icons["colours"]]
    : undefined;
  if (glyph === undefined || colour === undefined) return undefined;
  return {
    stroke: glyph.stroke,
    ...(glyph.fill === undefined ? {} : { fill: glyph.fill }),
    from: colour.from,
    to: colour.to,
    ink: colour.ink,
  };
}

/** An icon of the answer of `ListCourses`, or none where the course has none: a message unset. */
export function iconOfMessage(
  icon: { readonly glyph: string; readonly colour: string } | undefined,
): IconCodes | undefined {
  return icon === undefined || icon.glyph === ""
    ? undefined
    : { glyph: icon.glyph, colour: icon.colour };
}
