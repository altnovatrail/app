// A module's tile, and a course's: its icon — the glyph of what it teaches, white on its icon
// colour's gradient —, or, for one without an icon or whose codes this build's list lacks, the first
// letter of its title on one of the mockup's gradients, by its ID, so that it has the same tile on
// every screen and device — its card on Home and in Subjects, its page and the end of its lesson.
import type { CSSProperties } from "react";
import { type IconCodes, type IconLook, iconLook } from "./icons.ts";

/** The gradients of the mockup's tiles of modules, one by the module's ID. */
const TONES = 3;

/** The tone of a module's tile: the same for a module on every screen and device. */
function toneOf(moduleId: string): number {
  let hash = 0;
  for (const char of moduleId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1_000_003;
  return hash % TONES;
}

/** The colours of an icon's tile, which the theme's rules of `[data-icon]` draw it by. */
export function iconStyle(look: IconLook): CSSProperties {
  return {
    "--nt-icon-from": look.from,
    "--nt-icon-to": look.to,
    "--nt-icon-ink": look.ink,
  } as CSSProperties;
}

/** An icon's glyph, in its tile's text colour: white on the gradient, the ink on white. */
export function IconGlyph({ look }: { readonly look: IconLook }) {
  return (
    <svg
      className="nt-glyph"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={look.stroke} />
      {look.fill === undefined ? null : <path d={look.fill} fill="currentColor" stroke="none" />}
    </svg>
  );
}

/**
 * A grade's sign of a course: its module's icon, or, where it has none, its number — on its tile in
 * Subjects (`nt-course-num`) and in the list of grades of Home's card (`nt-grade-num`). A grade not
 * connected draws the icon on white with a dashed edge, both in its colour's ink.
 */
export function GradeSign({
  className,
  grade,
  icon,
  off,
}: {
  readonly className: "nt-course-num" | "nt-grade-num";
  readonly grade: number;
  readonly icon?: IconCodes | undefined;
  readonly off: boolean;
}) {
  const look = iconLook(icon);
  return look === undefined ? (
    <span className={className} data-off={String(off)} aria-hidden="true">
      {grade}
    </span>
  ) : (
    <span
      className={className}
      data-off={String(off)}
      data-icon=""
      aria-hidden="true"
      style={iconStyle(look)}
    >
      <IconGlyph look={look} />
    </span>
  );
}

/**
 * A module's or a course's tile: decoration alone, which 1.4.3 excepts, hidden from assistive
 * technology, since the title beside it names the module. Its icon is drawn as an inline SVG; its
 * letter by CSS from `data-glyph`.
 */
export function ModuleTile({
  moduleId,
  title,
  className,
  glyph: given,
  icon,
}: {
  readonly moduleId: string;
  readonly title: string;
  /** What it shows in place of the title's first letter where it has no icon: a grade's number. */
  readonly glyph?: string;
  /** Its icon, as the manifest or the course names it. */
  readonly icon?: IconCodes | undefined;
  /** Its own size beside the card's: the end of a lesson's. */
  readonly className?: string;
}) {
  const classes = className === undefined ? "nt-module-tile" : `nt-module-tile ${className}`;
  const look = iconLook(icon);
  if (look !== undefined) {
    return (
      <span className={classes} aria-hidden="true" data-icon="" style={iconStyle(look)}>
        <IconGlyph look={look} />
      </span>
    );
  }
  const glyph = given ?? Array.from(title)[0]?.toUpperCase() ?? "";
  return (
    <span className={classes} aria-hidden="true" data-tone={toneOf(moduleId)} data-glyph={glyph} />
  );
}
