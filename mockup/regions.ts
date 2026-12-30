// What a compared state of the interface mockup is made of: its regions, each a pair of
// places — one in the mockup, one in app's screen —, the sizes of the mockup and the differences
// the comparison reports. Types and constants alone, which both the screen test in the browser and
// scripts/mockup.ts in Node take.

/**
 * The sizes of the mockup, in CSS px (its README, "How to open it"): the iPad and the phone of every
 * state, and the computer's window of the states that list it, at 1920 × 1080.
 */
export const SIZES = { ipad: [1194, 834], phone: [390, 844], desktop: [1920, 1080] } as const;

export type Device = keyof typeof SIZES;

/** The sizes of every state: the computer's only where an entry names it. */
export const DEVICES: readonly Device[] = ["ipad", "phone"];

/**
 * The boards of the app for iOS: the mockup of a size above in a window the system stands over,
 * with what of it the mockup says the system keeps, and the height of its keyboard. The mockup of
 * an earlier spec has none.
 */
export const SHELL = {
  "app-ipad": { of: "ipad", kept: { top: 32, right: 0, foot: 20, left: 0 }, keys: 400 },
  "app-phone": { of: "phone", kept: { top: 47, right: 0, foot: 34, left: 0 }, keys: 336 },
} as const satisfies Record<
  string,
  { readonly of: Device; readonly kept: object; readonly keys: number }
>;

export type ShellDevice = keyof typeof SHELL;

/** A board of the mockup: a size of it, or one of the app for iOS. */
export type Board = Device | ShellDevice;

/** The size of a board, CSS px. */
export function sizeOf(board: Board): readonly [number, number] {
  return SIZES[board in SHELL ? SHELL[board as ShellDevice].of : (board as Device)];
}

/**
 * How a region is found on its side: by its ARIA role and its accessible name, whole; by a part of
 * its text, which a line break does not part; or by CSS.
 */
export type Find =
  | { readonly role: string; readonly name: string }
  | { readonly text: string }
  | { readonly css: string };

/** A property of a region that the comparison reads. */
export type Property =
  | "box"
  | "background"
  | "border"
  | "radius"
  | "colour"
  | "font-size"
  | "font-weight";

/** A number of a region's box: its x — of the edge `followsText` names —, y, width and height. */
export type BoxNumber = "x" | "y" | "width" | "height";

/** The properties that hold a colour. */
export type ColourProperty = "background" | "border" | "colour";

/** One region of a compared state: the pair of places, in the mockup and in app, and how to read it. */
export interface Region {
  /** What it is, as the report names it. */
  readonly name: string;
  readonly mockup: Find;
  readonly app: Find;
  /**
   * The width follows the caption: the region is compared by its height, its y and the x of this
   * edge alone.
   */
  readonly followsText?: "start" | "centre" | "end";
  /**
   * A colour of the mockup that app draws otherwise by the README's «Contrast»: the mockup has to
   * show the first and app the second.
   */
  readonly contrast?: readonly {
    readonly property: ColourProperty;
    readonly mockup: string;
    readonly app: string;
  }[];
  /**
   * What app draws otherwise by a row of the README's «Where it differs from the documents» or by
   * a decision, which `by` names: a difference of these properties is reported, not held. A
   * number of the box named alone leaves the others held: the box's difference is reported only
   * when no other number of it is beyond the threshold.
   */
  readonly differs?: {
    readonly what: readonly (Property | BoxNumber | "missing")[];
    readonly by: string;
  };
}

/** One difference of a region: what differs, and the two sides' values. */
export interface Difference {
  readonly region: string;
  readonly what: Property | "missing";
  readonly mockup: string;
  readonly app: string;
  /** The row or decision under which app draws it otherwise: a difference reported, not held. */
  readonly by?: string;
}
