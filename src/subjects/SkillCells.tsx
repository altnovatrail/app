// The cells of a module's skills on its card on Home (the mockup's `home`): a cell for each skill in
// its state's fill with its state's icon, as the cognitive map draws its cells, grouped by the tiers
// of the skill map, each tier's name and how many of its skills are mastered under its cells. While
// all the cells fit one line they stand in one; where they do not, each tier takes a line of its own,
// its name and count at its start and its cells wrapping after them. The tasks of a module solved on
// the sheet are cells too, in the page's order: solved green with a tick, not yet grey with the task's
// number, the next one ringed.
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { LessonSquare } from "./modules.ts";
import { type DotTier, doneOf, type SkillStatus } from "./states.ts";

/** The shut lock under the icons of a locked skill and of one ready to start, in a 12 × 12 box. */
const LOCK = "M4 5.6h4a1 1 0 0 1 1 1v2.4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6.6a1 1 0 0 1 1-1z";

/** Each state's icon in a 12 × 12 box, the cognitive map's: its stroke, its part filled, its width. */
const TICK = { d: "M3 6.3l2 2 4-4.6", width: 1.6 };
const ICONS: Partial<Record<SkillStatus | "solved", { d: string; fill?: string; width: number }>> =
  {
    mastered: TICK,
    solved: TICK,
    "time-to-review": { d: "M9.6 6.2A3.6 3.6 0 1 1 8.4 3.3M8.8 1.6v2.1H6.7", width: 1.5 },
    "in-progress": {
      d: "M9.6 6a3.6 3.6 0 1 1-7.2 0a3.6 3.6 0 1 1 7.2 0",
      fill: "M6 2.4a3.6 3.6 0 0 1 0 7.2z",
      width: 1.4,
    },
    "ready-to-start": { d: `${LOCK}M4.5 5.6V4.1a1.5 1.5 0 0 1 2.9-.6`, width: 1.3 },
    locked: { d: `${LOCK}M4.5 5.6V4.1a1.5 1.5 0 0 1 3 0v1.5`, width: 1.3 },
    "no-tasks": {
      d: "M3.25 1.75h5.5M3.25 10.25h5.5M4 1.75v1.5a2 2 0 0 0 4 0v-1.5M4 10.25v-1.5a2 2 0 0 1 4 0v1.5",
      width: 1.3,
    },
    "feedback-by-criteria": { d: "M2.4 2.8h7.2v5H5.4L3.4 9.4V7.8h-1z", width: 1.3 },
  };

/** The icons of a lesson's square, by its state: passed, begun and not begun. */
const LESSON_ICONS: Record<string, { d: string; fill?: string; width: number }> = {
  "lesson-passed": TICK,
  "lesson-begun": {
    d: "M9.6 6a3.6 3.6 0 1 1-7.2 0a3.6 3.6 0 1 1 7.2 0",
    fill: "M6 2.4a3.6 3.6 0 0 1 0 7.2z",
    width: 1.4,
  },
  "lesson-new": {
    d: "M6 3.4C4.9 2.6 3.5 2.4 2.2 2.6v6.2c1.3-.2 2.7 0 3.8.8 1.1-.8 2.5-1 3.8-.8V2.6C8.5 2.4 7.1 2.6 6 3.4zM6 3.4v6.2",
    width: 1.2,
  },
};

/**
 * A cell: its state's fill and icon, or else its label, as a task's number; `n` is its place, which
 * its pop-over reads under the pointer, and `next` rings the next task.
 */
export function Cell({
  status,
  n,
  label,
  next = false,
}: {
  readonly status: string;
  readonly n?: number;
  readonly label?: string;
  readonly next?: boolean;
}) {
  const icon = ICONS[status as SkillStatus] ?? LESSON_ICONS[status];
  return (
    <i
      className="nt-cell"
      data-state={status}
      {...(n === undefined ? {} : { "data-n": n })}
      {...(next ? { "data-next": "" } : {})}
    >
      {icon === undefined ? (
        label === undefined ? null : (
          <span className="nt-cell-num">{label}</span>
        )
      ) : (
        <svg className="nt-cell-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d={icon.d}
            fill="none"
            stroke="currentColor"
            strokeWidth={icon.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {icon.fill === undefined ? null : <path d={icon.fill} fill="currentColor" />}
        </svg>
      )}
    </i>
  );
}

/** A tier's name and its count, "Foundations · 4/5": its name, its number, or none without a tier. */
function TierName({ tier }: { readonly tier: DotTier }) {
  const { words } = useLanguage();
  const { done, judged } = doneOf(tier.dots);
  const name =
    tier.name ??
    (tier.tier === undefined
      ? words.text("module.tier-none")
      : words.text("subjects.tier", { tier: tier.tier }));
  return (
    <span className="nt-cells-name">
      <span>{name}</span>
      {judged === 0 ? null : (
        <span className="nt-cells-count">
          <b>{done}</b>/{judged}
        </span>
      )}
    </span>
  );
}

/** What the cells tell of the pointer over them: what it is on, and where across. */
export interface Pointed {
  readonly target: EventTarget;
  readonly clientX: number;
}

/**
 * The cells by tier, in one line while it fits the card and a line a tier where it does not: the
 * line's width is measured once in one line, then the card's width alone decides, so that a card that
 * grows takes its one line back.
 */
export function SkillCells({
  tiers,
  onPoint,
}: {
  readonly tiers: readonly DotTier[];
  readonly onPoint?: (event: Pointed) => void;
}) {
  // With no tiers to name, the cells simply wrap.
  const named = tiers.length > 1 || tiers.some((tier) => tier.tier !== undefined);
  const box = useRef<HTMLSpanElement>(null);
  // The width of the one line, for the tiers' shape it was measured at.
  const line = useRef<{ readonly shape: string; readonly width: number } | undefined>(undefined);
  const [rows, setRows] = useState(false);
  // The tiers' shape, not their states: a new state changes no width.
  const shape = tiers
    .map((tier) => `${tier.name ?? tier.tier ?? ""}:${tier.dots.length}`)
    .join(",");
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    // A new shape is measured anew, in one line.
    if (line.current?.shape !== shape) setRows(false);
    const decide = () => {
      if (line.current?.shape !== shape) {
        if (el.dataset.layout !== "line") return;
        line.current = { shape, width: el.scrollWidth };
      }
      setRows(line.current.width > el.clientWidth);
    };
    decide();
    const observer = new ResizeObserver(decide);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shape]);
  let n = 0;
  return (
    <span
      ref={box}
      className="nt-cells"
      data-layout={named ? (rows ? "rows" : "line") : "wrap"}
      onPointerMove={onPoint}
      onPointerDown={onPoint}
    >
      {tiers.map(
        (tier): ReactNode => (
          <span key={tier.tier ?? "none"} className="nt-cells-tier">
            {named ? <TierName tier={tier} /> : null}
            <span className="nt-cells-row">
              {tier.dots.map((dot) => {
                const at = n++;
                return <Cell key={at} status={dot.status} n={at} />;
              })}
            </span>
          </span>
        ),
      )}
    </span>
  );
}

/** A tier's name and its count of lessons passed, as a tier of skills names its count mastered. */
function LessonTierName({
  name,
  done,
  all,
}: {
  readonly name: string;
  readonly done: number;
  readonly all: number;
}) {
  return (
    <span className="nt-cells-name">
      <span>{name}</span>
      <span className="nt-cells-count">
        <b>{done}</b>/{all}
      </span>
    </span>
  );
}

/** A tier of a module's lessons: its name and its squares, each with its place among all. */
export interface LessonTier {
  /** Its number on the skill map, 0 for the lessons with no tier. */
  readonly tier: number;
  readonly name: string;
  readonly squares: readonly { readonly square: LessonSquare; readonly n: number }[];
}

/**
 * The squares of a module's lessons by the tiers of the skill map, in the order of the lessons,
 * each tier named with how many of its lessons are passed: one passed graphite with a tick, one
 * begun white in a graphite frame with half a circle, one not begun white in a grey frame with a
 * book, and the lesson of the tile ringed as next.
 */
export function LessonCells({
  tiers,
  next,
  onPoint,
}: {
  readonly tiers: readonly LessonTier[];
  /** The place of the lesson of the tile. */
  readonly next: number;
  readonly onPoint?: (event: Pointed) => void;
}) {
  return (
    <span className="nt-cells" data-layout="rows" onPointerMove={onPoint} onPointerDown={onPoint}>
      {tiers.map((tier) => (
        <span key={tier.tier} className="nt-cells-tier">
          <LessonTierName
            name={tier.name}
            done={tier.squares.filter(({ square }) => square.state === "passed").length}
            all={tier.squares.length}
          />
          <span className="nt-cells-row">
            {tier.squares.map(({ square, n }) => (
              <Cell key={square.lesson} status={`lesson-${square.state}`} n={n} next={n === next} />
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

/** The tasks of a module solved on the sheet as cells, in the page's order, wrapping. */
export function TaskCells({
  solved,
  onPoint,
}: {
  readonly solved: readonly boolean[];
  readonly onPoint?: (event: Pointed) => void;
}) {
  const next = solved.indexOf(false);
  return (
    <span className="nt-cells" data-layout="wrap" onPointerMove={onPoint} onPointerDown={onPoint}>
      <span className="nt-cells-tier">
        <span className="nt-cells-row">
          {solved.map((yes, n) => (
            <Cell
              // The cells stand in the page's order and never move: the place is the key.
              // biome-ignore lint/suspicious/noArrayIndexKey: the place is the task
              key={n}
              status={yes ? "solved" : "not-yet"}
              n={n}
              label={String(n + 1)}
              next={n === next}
            />
          ))}
        </span>
      </span>
    </span>
  );
}
