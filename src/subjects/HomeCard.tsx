// A module's card on Home (the mockup's `home`): each module connected a card of
// its own — its tile, its title in its own explanation language, its kind, how many of its skills
// are mastered, those to review among them, the way to its skill map —, under them a square for each skill in the colour of its
// state, which opens the hint of that one skill, and the module's two ways in. The kind is "Fixed set" for a module solved on the sheet,
// "Sequential" where its skills go in a chain, "Feedback by criteria" where no skill has a
// verdict, and "Adaptive" otherwise; the line
// under the title names the explanation language when it is not the screen's, and a module not
// available, which has no way in. The tile of its lesson names the lesson `ListLessons` gives for
// it, shut while the lessons are remade — grey under "Lesson · Soon", its row and Continue
// disabled —, or, open by lessonsOpen.ts, with the ring of the lessons passed, its step and Continue; a module with no lessons has none, but a course's grade, whose lessons are still to
// come, has the same tile, shut, named by the first skill of its graph. The tile of its tasks, green, names the skill they train — the tutor's
// choice, or the learner's own, the module's task skill —, its row opens the choice of it, where
// the tutor's gives the choice back, and Solve gives a task of the module alone. A module solved on
// the sheet counts its tasks, not its skills: the line names how many its page holds, a square
// stands for each, solved or not yet, and it has the tile of its tasks alone, with no choice, which
// names how many are solved and which is next: Solve opens its page of tasks. While
// its map or its lessons are on their way, the card's kind, counts, squares and tiles are shapes.
// A course's card is the card of the module of one grade under the course's title: the pill of
// the grade beside it opens the course's grades — those connected, each with how much of it is
// mastered, and those not, which lead to Subjects —, the mark Evolving of a course AI runs says
// what that means, and the line counts the grade's mastered skills, those to review among them,
// and how many more grades are connected.
import {
  type ReactNode,
  type RefCallback,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Side } from "../app/hang.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import type { IconValue } from "../app/icons.ts";
import { ICONS, VALUES } from "../app/icons.ts";
import { PopOver } from "../app/PopOver.tsx";
import { LESSON, navigate, SUBJECTS } from "../app/router.ts";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useTooltip } from "../app/Tooltip.tsx";
import { listFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Key, Words } from "../i18n/words.ts";
import { useLessons } from "../lesson/LessonContext.tsx";
import { moduleMapRoute } from "../skills/SkillMapScreen.tsx";
import type { Kind } from "./audience.ts";
import { isScreenLanguage, nameOf } from "./CardHeading.tsx";
import type { CourseInfo } from "./courses.ts";
import { lessonsRoute } from "./LessonsScreen.tsx";
import { lessonsOpen as lessonsOpenNow } from "./lessonsOpen.ts";
import { ModuleTile } from "./ModuleTile.tsx";
import type { LessonSquare, LessonTile, ModuleCard } from "./modules.ts";
import {
  Cell,
  LessonCells,
  type LessonTier,
  type Pointed,
  SkillCells,
  TaskCells,
} from "./SkillCells.tsx";
import { ownHasNoTasks, Picker, skillTitle } from "./SkillPick.tsx";
import {
  type DotTier,
  judged,
  MARKS,
  type SkillCounts,
  type SkillDot,
  STATES,
  tileTasksOf,
} from "./states.ts";

/** A module's skills with no map to group them: one group, in the order of the states and marks. */
function tiersOf(counts: SkillCounts): DotTier[] {
  return [
    {
      dots: [...STATES, ...MARKS].flatMap((status) =>
        Array.from({ length: counts[status] }, () => ({ title: "", status })),
      ),
    },
  ];
}

/** The squares of a module's skills, in the order of the states and marks. */
function squaresOf(counts: SkillCounts): ReactNode[] {
  const squares: ReactNode[] = [];
  for (const status of [...STATES, ...MARKS]) {
    for (let n = 1; n <= counts[status]; n++) {
      squares.push(<i key={`${status} ${n}`} data-state={status} />);
    }
  }
  return squares;
}

/** A square for each skill, named by every state and mark with its count: Home's card and Subjects'. */
export function SkillDots({ counts }: { readonly counts: SkillCounts }) {
  const { language, words } = useLanguage();
  const named = listFormat(language, { type: "unit" }).format(
    [...STATES, ...MARKS]
      .filter((status) => counts[status] > 0)
      .map((status) =>
        words.text("subjects.skill-count", {
          state: words.text(`skill-state.${status}`),
          count: counts[status],
        }),
      ),
  );
  return (
    <div className="nt-dots" role="img" aria-label={words.text("subjects.skills", { list: named })}>
      {squaresOf(counts)}
    </div>
  );
}

/** The square under the pointer, by its `data-n`, or none off the squares. */
function squareAt(target: EventTarget): HTMLElement | undefined {
  return (target instanceof Element ? target.closest<HTMLElement>("i[data-n]") : null) ?? undefined;
}

/** The square of a button whose box holds a point of the window, or none. */
function squareUnder(
  button: HTMLElement | null,
  point: { readonly clientX: number; readonly clientY: number },
): HTMLElement | undefined {
  return [...(button?.querySelectorAll<HTMLElement>("i[data-n]") ?? [])].find((square) => {
    const box = square.getBoundingClientRect();
    return (
      point.clientX >= box.left &&
      point.clientX <= box.right &&
      point.clientY >= box.top &&
      point.clientY <= box.bottom
    );
  });
}

/**
 * How far across, CSS px, the pointer goes toward the pop-over before the pop-over moves to the
 * other side: a hand that stays on a square does not throw it from side to side.
 */
const TURN = 8;

/**
 * The room of a square and the space after it in its row, CSS px: what the pop-over keeps clear on
 * either side of the square under the pointer, so that the next square is never under it.
 */
function pitchOf(square: HTMLElement): number {
  const row = square.parentElement;
  const space = row === null ? 0 : Number.parseFloat(getComputedStyle(row).columnGap);
  return square.getBoundingClientRect().width + (Number.isNaN(space) ? 0 : space);
}

/**
 * The squares of a card as a button whose pop-over, on hover and on a click or a tap, tells them:
 * `name` names the button by what the squares hold, `caption` draws them, given what tells the
 * pop-over the square under the pointer, and the content and the pop-over's name are given the place
 * of the square last under the pointer. From 600 CSS px the pop-over hangs beside that square, behind
 * the pointer — left of it at first, on the other side once the pointer goes toward it —, or on the
 * side that has room, the next square clear: the pointer passes along the squares and never meets it.
 * With `first`, the square it tells while none is under a pointer, it is the hint of one square: it
 * hangs beside that one, the hover opens it only where it hangs, and kept by a click or a tap it
 * moves to another square tapped, where a tap anywhere else closes it.
 */
function SquaresLegend({
  name,
  label,
  caption,
  className = "nt-dots-open",
  popClassName = "nt-kind-pop nt-dots-pop",
  first,
  children,
}: {
  readonly name: string;
  readonly label: (at: number | undefined) => string;
  readonly caption: (point: (event: Pointed) => void) => ReactNode;
  readonly className?: string;
  readonly popClassName?: string;
  readonly first?: number;
  readonly children: (at: number | undefined, close: () => void) => ReactNode;
}) {
  const [square, setSquare] = useState<HTMLElement | undefined>(undefined);
  const [side, setSide] = useState<Side>("left");
  // Where across the pointer went farthest from the pop-over since it last changed sides.
  const from = useRef<number | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  // The square of `first`, found once the squares are drawn.
  const [told, setTold] = useState<HTMLElement | undefined>(undefined);
  useLayoutEffect(() => {
    setTold(
      first === undefined
        ? undefined
        : (button.current?.querySelector<HTMLElement>(`i[data-n="${first}"]`) ?? undefined),
    );
  });
  const point = (event: Pointed) => {
    const x = event.clientX;
    const was = from.current;
    if (was === undefined || (side === "left" ? x > was : x < was)) from.current = x;
    else if (Math.abs(x - was) >= TURN) {
      from.current = x;
      setSide(side === "left" ? "right" : "left");
    }
    const under = squareAt(event.target);
    if (under !== undefined) setSquare(under);
  };
  const at = square === undefined ? undefined : Number(square.dataset.n);
  const by = square ?? told;
  return (
    <PopOver
      label={label(at)}
      buttonLabel={name}
      buttonRef={button}
      caption={caption(point)}
      className={className}
      popClassName={popClassName}
      hover={first === undefined ? true : "wide"}
      beside={by === undefined ? undefined : { element: by, side, clear: pitchOf(by) }}
      {...(first === undefined
        ? {}
        : {
            takes: (tap) => {
              const tapped = squareUnder(button.current, tap);
              if (tapped === undefined || tapped === by) return false;
              setSquare(tapped);
              return true;
            },
          })}
      onClosed={() => {
        setSquare(undefined);
        setSide("left");
        from.current = undefined;
      }}
    >
      {(close) => children(at, close)}
    </PopOver>
  );
}

/** A row of the legend of the squares: its square, its word, its count and what it means. */
function KeyRow({
  state,
  word,
  count,
  line,
}: {
  readonly state: string;
  readonly word: string;
  readonly count: number;
  readonly line: string;
}) {
  return (
    <li>
      <span className="nt-cell-sw" aria-hidden="true">
        <Cell status={state} />
      </span>
      <span className="nt-key-word">{word}</span>
      <span className="nt-key-count">{count}</span>
      <span className="nt-key-line">{line}</span>
    </li>
  );
}

/** What is under the pointer: its square, its name and its state. */
function KeyHere({
  state,
  name,
  word,
}: {
  readonly state: string;
  readonly name: string;
  readonly word: string;
}) {
  return (
    <div className="nt-key-here">
      <span className="nt-cell-sw" aria-hidden="true">
        <Cell status={state} />
      </span>
      <div>
        <b>{name}</b>
        <span>{word}</span>
      </div>
    </div>
  );
}

/**
 * The place of the skill a hint tells while no cell is under a pointer, as when the keyboard opens
 * it: the first in progress, else the first ready to start, else the first.
 */
function firstTold(dots: readonly SkillDot[]): number {
  for (const status of ["in-progress", "ready-to-start"] as const) {
    const at = dots.findIndex((dot) => dot.status === status);
    if (at >= 0) return at;
  }
  return 0;
}

/** The states whose hint has a line of what the state means for the skill; a mark has none. */
const LINED = new Set<string>(STATES);

/**
 * The cells of a module's skills on Home, and the hint of one skill, the one under the pointer: the
 * cell of its state beside its title, in the module's explanation language, and the state's word;
 * what the state means for it; and "Tasks done", how many tasks of its pool the learner has solved of
 * how many the pool holds, over a bar as wide as that share. A skill with no tasks for the profile,
 * or whose pool the card was not told, has its line and no count; a skill with a mark its title and
 * mark alone. The states have no legend here.
 */
function SkillHint({ card, counts }: { readonly card: ModuleCard; readonly counts: SkillCounts }) {
  const { language, words } = useLanguage();
  const tiers = card.skillDots ?? tiersOf(counts);
  const dots = tiers.flatMap((tier) => tier.dots);
  const first = firstTold(dots);
  const named = listFormat(language, { type: "unit" }).format(
    [...STATES, ...MARKS]
      .filter((status) => counts[status] > 0)
      .map((status) =>
        words.text("subjects.skill-count", {
          state: words.text(`skill-state.${status}`),
          count: counts[status],
        }),
      ),
  );
  const toldAt = (at: number | undefined) => dots[at ?? first] ?? dots[first];
  const wordOf = (dot: SkillDot) => words.text(`skill-state.${dot.status}`);
  return (
    <SquaresLegend
      name={words.text("subjects.skills", { list: named })}
      label={(at) => {
        const dot = toldAt(at);
        if (dot === undefined) return "";
        // With no map to name its skills, a cell is told by its state alone.
        return dot.title === ""
          ? wordOf(dot)
          : words.text("home.dots-name", { skill: dot.title, state: wordOf(dot) });
      }}
      caption={(point) => <SkillCells tiers={tiers} onPoint={point} />}
      className="nt-dots-open nt-cells-open"
      popClassName="nt-skill-hint"
      first={first}
    >
      {(at) => {
        const dot = toldAt(at);
        if (dot === undefined) return null;
        const done = dot.tasks;
        return (
          <div className="nt-hint-parts">
            <div className="nt-hint-head">
              <span className="nt-cell-sw" aria-hidden="true">
                <Cell status={dot.status} />
              </span>
              <div className="nt-hint-words">
                {dot.title === "" ? (
                  <b className="nt-hint-title">{wordOf(dot)}</b>
                ) : (
                  <>
                    <b className="nt-hint-title" {...langOf(card.language)}>
                      {dot.title}
                    </b>
                    <span className="nt-hint-state">{wordOf(dot)}</span>
                  </>
                )}
              </div>
            </div>
            {LINED.has(dot.status) ? (
              <p className="nt-hint-line">
                {words.text(`home.dots-${dot.status as (typeof STATES)[number]}`)}
              </p>
            ) : null}
            {done === undefined ? null : (
              <>
                <div className="nt-hint-count">
                  <span>{words.text("home.dots-done")}</span>
                  <b className="nt-hint-done">
                    {words.text("home.dots-done-count", { done: done.done, all: done.all })}
                  </b>
                </div>
                <div className="nt-hint-bar" aria-hidden="true">
                  <i
                    className="nt-hint-fill"
                    style={{ inlineSize: `${Math.round((done.done / done.all) * 100)}%` }}
                  />
                </div>
              </>
            )}
          </div>
        );
      }}
    </SquaresLegend>
  );
}

/**
 * A square for each task of a module solved on the sheet, in the page's order, solved or not yet,
 * and their legend: how many tasks, the task under the pointer — the next one until the pointer is
 * on another —, the two states with their counts, Solve and "Got it".
 */
function TaskLegend({
  solved,
  onSolve,
}: {
  readonly solved: readonly boolean[];
  readonly onSolve: () => void;
}) {
  const { words } = useLanguage();
  const done = solved.filter(Boolean).length;
  const next = solved.indexOf(false);
  const title = words.text("home.dots-tasks");
  return (
    <SquaresLegend
      name={words.text("home.sheet-dots", { solved: done, left: solved.length - done })}
      label={() => title}
      caption={(point) => <TaskCells solved={solved} onPoint={point} />}
      className="nt-dots-open nt-cells-open"
    >
      {(at, close) => {
        const n = at ?? (next < 0 ? undefined : next);
        return (
          <>
            <div className="nt-kind-top">
              <div>
                <h2 className="nt-kind-name">{title}</h2>
                <p className="nt-kind-sub">
                  {words.text("home.dots-tasks-sub", { count: solved.length })}
                </p>
              </div>
            </div>
            {n === undefined ? null : (
              <KeyHere
                state={solved[n] === true ? "solved" : "not-yet"}
                name={words.text(n === next ? "home.dots-task-next" : "home.dots-task", {
                  n: n + 1,
                })}
                word={words.text(solved[n] === true ? "home.dots-solved" : "home.dots-not-yet")}
              />
            )}
            <ul className="nt-key">
              <KeyRow
                state="solved"
                word={words.text("home.dots-solved")}
                count={done}
                line={words.text("home.dots-solved-line")}
              />
              <KeyRow
                state="not-yet"
                word={words.text("home.dots-not-yet")}
                count={solved.length - done}
                line={words.text("home.dots-not-yet-line")}
              />
            </ul>
            <p className="nt-key-hint">{words.text("home.dots-tasks-hint")}</p>
            <div className="nt-key-acts">
              <button
                type="button"
                className="nt-kind-ok"
                onClick={() => {
                  close();
                  onSolve();
                }}
              >
                {words.text("home.solve")}
              </button>
              <button type="button" className="nt-kind-ok nt-key-quiet" onClick={close}>
                {words.text("home.kind-ok")}
              </button>
            </div>
          </>
        );
      }}
    </SquaresLegend>
  );
}

/** The tiers of a module's lessons, by the names its skill map gives its tiers; no tier last. */
function lessonTiers(
  squares: readonly LessonSquare[],
  names: ReadonlyMap<number, string>,
  words: Words,
): readonly LessonTier[] {
  const placed = squares.map((square, n) => ({ square, n }));
  const numbers = [...new Set(squares.map((square) => square.tier))].sort(
    (a, b) => (a === 0 ? Number.MAX_SAFE_INTEGER : a) - (b === 0 ? Number.MAX_SAFE_INTEGER : b),
  );
  return numbers.map((tier) => ({
    tier,
    name:
      tier === 0
        ? words.text("module.tier-none")
        : (names.get(tier) ?? words.text("subjects.tier", { tier })),
    squares: placed.filter(({ square }) => square.tier === tier),
  }));
}

/** The word of a lesson's state, "next" on the tile's. */
function lessonWord(square: LessonSquare, next: boolean, words: Words): string {
  const state = words.text(`home.lesson-${square.state}`);
  return next ? words.text("home.lesson-is-next", { state }) : state;
}

/**
 * What a lesson's state means for it: passed, every step behind; begun, the step it opens at; new,
 * not opened yet; and on the tile's, that Continue opens it.
 */
function lessonLine(square: LessonSquare, next: boolean, words: Words): string {
  if (square.state === "passed") {
    return words.text(next ? "home.lesson-passed-line-next" : "home.lesson-passed-line");
  }
  if (square.state === "begun") {
    return words.text(next ? "home.lesson-begun-line-next" : "home.lesson-begun-line", {
      step: square.step,
    });
  }
  return words.text(next ? "home.lesson-new-line-next" : "home.lesson-new-line");
}

/**
 * How many steps of a lesson are passed: all of a passed one; of a begun one those before the step
 * it goes on with; none of a new one.
 */
function stepsPassed(square: LessonSquare): number {
  if (square.state === "passed") return square.segments;
  if (square.state === "begun") return Math.min(Math.max(square.step - 1, 0), square.segments);
  return 0;
}

/**
 * The squares of a module's lessons on Home, by the tiers of its skill map, and the hint of one
 * lesson, the one under the pointer — the tile's, next, while none is —, as a skill's: the cell of
 * its state beside its title, in the module's explanation language, and the state's word, "next" on
 * the tile's; what the state means for it; and "Steps passed", how many of its steps of how many,
 * over a bar of a segment a step, those passed filled and the one a begun lesson opens at framed.
 * The states have no legend here, and All lessons stays on the tile.
 */
function LessonHint({ card, lesson }: { readonly card: ModuleCard; readonly lesson: LessonTile }) {
  const { words } = useLanguage();
  const squares = lesson.squares ?? [];
  const names = new Map(
    (card.skillDots ?? []).flatMap((tier) =>
      tier.tier === undefined || tier.name === undefined ? [] : [[tier.tier, tier.name] as const],
    ),
  );
  const tiers = lessonTiers(squares, names, words);
  const next = Math.max(
    0,
    squares.findIndex((square) => square.lesson === lesson.lesson),
  );
  const count = (state: LessonSquare["state"]) =>
    squares.filter((square) => square.state === state).length;
  const named = (["passed", "begun", "new"] as const)
    .map((state) =>
      words.text("home.lessons-count", {
        state: words.text(`home.lesson-${state}`),
        count: count(state),
      }),
    )
    .join(", ");
  return (
    <SquaresLegend
      name={words.text("home.lessons-squares", { list: named })}
      label={(at) => {
        const n = at ?? next;
        const square = squares[n];
        return square === undefined
          ? ""
          : words.text("home.lesson-name", {
              lesson: square.title,
              state: lessonWord(square, n === next, words),
            });
      }}
      caption={(point) => <LessonCells tiers={tiers} next={next} onPoint={point} />}
      className="nt-dots-open nt-cells-open"
      popClassName="nt-skill-hint"
      first={next}
    >
      {(at) => {
        const n = at ?? next;
        const square = squares[n];
        if (square === undefined) return null;
        const done = stepsPassed(square);
        // The step a begun lesson opens at, from 1.
        const here = square.state === "begun" ? done + 1 : 0;
        return (
          <div className="nt-hint-parts">
            <div className="nt-hint-head">
              <span className="nt-cell-sw" aria-hidden="true">
                <Cell status={`lesson-${square.state}`} next={n === next} />
              </span>
              <div className="nt-hint-words">
                <b className="nt-hint-title" {...langOf(card.language)}>
                  {square.title}
                </b>
                <span className="nt-hint-state">{lessonWord(square, n === next, words)}</span>
              </div>
            </div>
            <p className="nt-hint-line">{lessonLine(square, n === next, words)}</p>
            {square.segments > 0 ? (
              <>
                <div className="nt-hint-count">
                  <span>{words.text("home.lesson-steps-passed")}</span>
                  <b className="nt-hint-done">
                    {words.text("home.dots-done-count", { done, all: square.segments })}
                  </b>
                </div>
                <div className="nt-hint-bar nt-hint-steps" aria-hidden="true">
                  {Array.from({ length: square.segments }, (_, i) => i + 1).map((step) => (
                    <i
                      key={step}
                      className="nt-hint-step"
                      {...(step <= done
                        ? { "data-done": "" }
                        : step === here
                          ? { "data-here": "" }
                          : {})}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </div>
        );
      }}
    </SquaresLegend>
  );
}

/** The lines of the pop-over of a kind's mark: an icon or squares, and the words. */
type KindLine = readonly [icon: IconValue | readonly string[], key: Key];

/**
 * The sparkle of the mark Evolving, filled in the mark's gradient, whose stops theme.css colours;
 * in forced colours, the text's colour.
 */
export function Sparkle() {
  // An ID of React's is no plain name, and url(#…) takes one.
  const id = `nt-evo-${useId().replace(/[^\w-]/g, "")}`;
  const { viewBox, paths } = ICONS[VALUES.evolving.filled];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={viewBox}
      width="1em"
      height="1em"
      className="nt-sparkle"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="nt-evo-from" />
          <stop offset="1" className="nt-evo-to" />
        </linearGradient>
      </defs>
      {paths.map((d) => (
        <path key={d} d={d} fill={`url(#${id})`} />
      ))}
    </svg>
  );
}

/** The sign of a line or a badge: the sparkle of Evolving, or an icon. */
function Sign({ value }: { readonly value: IconValue }) {
  return value === "evolving" ? <Sparkle /> : <Icon value={value} />;
}

/** What a kind means, the pop-over of its mark: its subtitle and four lines, as the course's canvas. */
const KIND_LINES = {
  adaptive: {
    sub: "home.adaptive-sub",
    lines: [
      ["engine", "home.adaptive-pick"],
      [["mastered", "time-to-review", "in-progress"], "home.adaptive-dots"],
      ["state-time-to-review", "home.adaptive-review"],
      ["state-mastered", "home.adaptive-check"],
    ],
  },
  sheet: {
    sub: "home.sheet-sub",
    lines: [
      ["sheet", "home.sheet-order"],
      [["solved", "solved", "not-yet"], "home.sheet-squares"],
      ["quota-fresh", "home.sheet-ai"],
      ["state-not-assessed", "home.sheet-skills"],
    ],
  },
  // What changed in a grade has no place yet, so no line names it.
  evolving: {
    sub: "home.evolving-sub",
    what: "home.evolving-what",
    lines: [
      ["evolving", "home.evolving-tasks"],
      ["improves", "home.evolving-improves"],
      ["state-mastered", "home.evolving-check"],
    ],
  },
} as const satisfies Record<
  string,
  { readonly sub: Key; readonly what?: Key; readonly lines: readonly KindLine[] }
>;

/**
 * A kind's mark that explains itself: a button whose pop-over, on the hover of a mouse or a stylus
 * and on a click or a tap, says what the kind means, with "Got it".
 */
export function KindMark({
  kind,
  icon,
}: {
  readonly kind: keyof typeof KIND_LINES;
  readonly icon: IconValue;
}) {
  const { words } = useLanguage();
  const name = words.text(`home.${kind}`);
  const entry = KIND_LINES[kind];
  const { sub, lines } = entry;
  return (
    <PopOver
      label={name}
      buttonLabel={words.text("what" in entry ? entry.what : "home.kind-what", { kind: name })}
      caption={
        <>
          <Sign value={icon} />
          <span className="nt-kind-word">{name}</span>
        </>
      }
      className="nt-subject-kind"
      buttonData={{ "data-kind": kind }}
      popClassName="nt-kind-pop"
      hover
    >
      {(close) => (
        <>
          <div className="nt-kind-top">
            <span className="nt-kind-badge" data-kind={kind} aria-hidden="true">
              <Sign value={icon} />
            </span>
            <div>
              <h2 className="nt-kind-name">{name}</h2>
              <p className="nt-kind-sub">{words.text(sub)}</p>
            </div>
          </div>
          <ul className="nt-kind-lines">
            {lines.map(([sign, key]) => (
              <li key={key}>
                {typeof sign === "string" ? (
                  <span
                    className="nt-kind-sign"
                    aria-hidden="true"
                    {...(sign === "evolving" ? { "data-kind": "evolving" } : {})}
                  >
                    <Sign value={sign} />
                  </span>
                ) : (
                  <span className="nt-kind-cells" aria-hidden="true">
                    {sign.map((state, n) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: the cells of a line never move
                      <Cell key={n} status={state} />
                    ))}
                  </span>
                )}
                {words.text(key)}
              </li>
            ))}
          </ul>
          <button type="button" className="nt-kind-ok" onClick={close}>
            {words.text("home.kind-ok")}
          </button>
        </>
      )}
    </PopOver>
  );
}

/**
 * The pill of a kind beside a title: Adaptive and the fixed set explain themselves in a pop-over,
 * a chain and feedback by criteria are words alone. Its word is `nt-kind-word`, which a row too
 * narrow for its marks hides from the eye, never from a screen reader (`useTightMarks`).
 */
export function KindPill({ kind }: { readonly kind: Kind }) {
  const { words } = useLanguage();
  if (kind === "adaptive" || kind === "sheet") {
    return <KindMark kind={kind} icon={kind === "adaptive" ? "engine" : "sheet"} />;
  }
  const name = words.text(kind === "rubric" ? "skill-state.feedback-by-criteria" : `home.${kind}`);
  return (
    <span className="nt-subject-kind" data-kind={kind} title={kind === "rubric" ? undefined : name}>
      {kind === "rubric" ? null : <Icon value="chain" />}
      <span className="nt-kind-word">{name}</span>
    </span>
  );
}

/**
 * A row of a title and its marks, `nt-kind-marks`, which go to a line of their own together, never
 * one by one: where the marks with their words would not stand beside the title, each mark with an
 * icon shows its icon alone, beside it where the icons fit and else on the next line. It measures
 * the row with the words shown at each change of its size, and marks it `data-tight` where they
 * would not fit.
 */
export function useTightMarks<T extends HTMLElement>(): RefCallback<T> {
  return useCallback((row: T | null) => {
    if (row === null) return;
    const measure = () => {
      row.removeAttribute("data-tight");
      if (!oneLine(row)) row.setAttribute("data-tight", "");
    };
    // Measured in the next frame, not in the observer's callback: a change of the row's height
    // there would be one more change for the observer in the same frame, which the browser reports
    // as a loop.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    measure();
    observer.observe(row);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
}

/**
 * Whether every child of a row stands on its first line: the middle of each above the first's
 * bottom. By the middle, as a mark's box reaches above its line by the edge of its target.
 */
function oneLine(row: HTMLElement): boolean {
  const [first, ...rest] = Array.from(row.children);
  if (first === undefined) return true;
  const bottom = first.getBoundingClientRect().bottom;
  return rest.every((child) => {
    const box = child.getBoundingClientRect();
    return (box.top + box.bottom) / 2 < bottom;
  });
}

/** The `lang` of a module's text, where its explanation language is known. */
function langOf(language: string | undefined): { lang?: string } {
  return language === undefined ? {} : { lang: language };
}

/**
 * What the cells show, the skills or the lessons, before the skill map: once the lessons are open
 * and the module has some, either, pressed; else Skills shown, and Lessons shut under its lock —
 * in the keyboard's order still, described and its tooltip saying why; it opens nothing.
 */
function CellsChoice({
  lessons,
}: {
  /** The lessons may be shown: which is, and the choice. */
  readonly lessons?: { readonly shown: boolean; readonly onShow: (lessons: boolean) => void };
}) {
  const { words } = useLanguage();
  const tooltip = useTooltip<HTMLButtonElement>(words.text("home.lessons-remade"));
  const whyId = useId();
  if (lessons !== undefined) {
    return (
      <fieldset className="nt-seg" aria-label={words.text("home.cells-choice")}>
        <button type="button" aria-pressed={!lessons.shown} onClick={() => lessons.onShow(false)}>
          <span className="nt-seg-face">{words.text("home.cells-skills")}</span>
        </button>
        <button type="button" aria-pressed={lessons.shown} onClick={() => lessons.onShow(true)}>
          <span className="nt-seg-face">{words.text("home.cells-lessons")}</span>
        </button>
      </fieldset>
    );
  }
  return (
    <fieldset className="nt-seg" aria-label={words.text("home.cells-choice")}>
      <button type="button" aria-pressed="true">
        <span className="nt-seg-face">{words.text("home.cells-skills")}</span>
      </button>
      {tooltip.wrap(
        <button
          ref={tooltip.host}
          type="button"
          aria-pressed="false"
          aria-disabled="true"
          aria-describedby={whyId}
          onFocus={tooltip.onFocus}
          onBlur={tooltip.onBlur}
        >
          <span className="nt-seg-face">
            <span className="nt-seg-lock" aria-hidden="true">
              <Icon value="state-locked" />
            </span>
            {words.text("home.cells-lessons")}
          </span>
        </button>,
      )}
      <span id={whyId} hidden>
        {words.text("home.lessons-remade")}
      </span>
    </fieldset>
  );
}

/**
 * The tile of a module's lesson, shut while the lessons are remade: grey, "Lesson · Soon" over the
 * lesson's title, its row and Continue disabled, and in place of its step that the lessons are
 * being remade. Open — once they are back, or on the stand by its address —, "Lesson · Next" over
 * it, its row to the page of the module's lessons, "All lessons" before its chevron, the ring of the
 * module's lessons passed with how many in words and the step of this one — "step N of M" in its
 * open run, else how many steps it has —, and Continue: its open run, or a new run of it.
 */
function LessonMode({
  card,
  title,
  lesson,
}: {
  readonly card: ModuleCard;
  readonly title: string;
  /** The lesson of an open tile; none while it is shut. */
  readonly lesson?: LessonTile | undefined;
}) {
  const { words } = useLanguage();
  const lessons = useLessons();
  const titleId = useId();
  const allId = useId();
  const go = () => {
    if (lesson === undefined) return;
    const held = lessons?.runs.find((each) => each.lesson === lesson.lesson);
    lessons?.choose(
      held === undefined ? { kind: "lesson", lesson: lesson.lesson } : { kind: "run", run: held },
    );
    navigate(LESSON);
  };
  return (
    <section
      className="nt-way"
      data-mode="lesson"
      data-locked={lesson === undefined ? "true" : undefined}
      aria-label={words.text("home.lesson")}
    >
      {/* Each button is named by its words and described by what it leads to. */}
      <span id={allId} hidden>
        {words.text("home.lessons-all", { module: card.title })}
      </span>
      <button
        type="button"
        className="nt-way-row"
        aria-describedby={allId}
        disabled={lesson === undefined}
        onClick={() => navigate(lessonsRoute(card.moduleId))}
      >
        <span className="nt-way-sign" aria-hidden="true">
          <Icon value="lesson" />
        </span>
        <span className="nt-way-words">
          <span className="nt-way-eyebrow">
            {words.text(lesson === undefined ? "home.lesson-soon" : "home.lesson-next")}
          </span>
          <span id={titleId} className="nt-way-title" {...langOf(card.language)}>
            {title}
          </span>
        </span>
        <span className="nt-way-chev" aria-hidden="true">
          {lesson === undefined ? null : (
            <span className="nt-way-all">{words.text("home.lessons-all-short")}</span>
          )}
          <Icon value="more" />
        </span>
      </button>
      <div className="nt-way-foot">
        {lesson === undefined ? (
          <div className="nt-way-note">{words.text("home.lessons-remade")}</div>
        ) : (
          <LessonRing lesson={lesson} />
        )}
        <button
          type="button"
          className="nt-way-go"
          aria-describedby={titleId}
          disabled={lesson === undefined}
          onClick={go}
        >
          <span className="nt-go-sign" aria-hidden="true">
            <Icon value="play" />
          </span>
          {words.text("home.continue")}
        </button>
      </div>
    </section>
  );
}

/** The ring of a module's lessons passed, with how many in words and the step of the tile's lesson. */
function LessonRing({ lesson }: { readonly lesson: LessonTile }) {
  const { words } = useLanguage();
  return (
    <WayRing
      done={lesson.passed}
      all={lesson.lessons}
      line={words.text("home.lessons-passed", { count: lesson.passed, total: lesson.lessons })}
      sub={
        lesson.open
          ? words.text("home.lesson-step-of", { step: lesson.step, steps: lesson.segments })
          : words.text("home.lesson-steps", { count: lesson.segments })
      }
    />
  );
}

/**
 * The ring of the tasks solved, of the learner's own skill or of the whole module, with how many
 * in words and, under them, how many are left on the skill or that they are the module's.
 */
function TasksRing({ tasks, scope }: NonNullable<ReturnType<typeof tileTasksOf>>) {
  const { words } = useLanguage();
  const all = tasks.done >= tasks.all;
  return (
    <WayRing
      done={tasks.done}
      all={tasks.all}
      line={words.text("home.tasks-solved", { count: tasks.done, total: tasks.all })}
      sub={
        scope === "skill"
          ? all
            ? words.text("home.tasks-all-own")
            : words.text("home.tasks-left-own", { count: tasks.all - tasks.done })
          : words.text(all ? "home.tasks-all-module" : "home.tasks-module")
      }
    />
  );
}

/**
 * A tile's ring, "3/30", an arc of the share done, with its words beside it: the line that names
 * the ring and the one under it.
 */
function WayRing({
  done,
  all,
  line,
  sub,
}: {
  readonly done: number;
  readonly all: number;
  readonly line: string;
  readonly sub: string;
}) {
  // The circumference of the ring's radius of 15 in its box of 36.
  const round = 2 * Math.PI * 15;
  const arc = all === 0 ? 0 : (done / all) * round;
  const text = `${done}/${all}`;
  return (
    <div className="nt-way-prog">
      <span
        className="nt-lesson-ring"
        role="img"
        aria-label={line}
        // Past four characters the count no longer fits the ring at its own size.
        data-small={text.length > 4 ? "true" : undefined}
      >
        <svg className="nt-lesson-ring-svg" viewBox="0 0 36 36" aria-hidden="true">
          <circle className="nt-lesson-ring-track" cx="18" cy="18" r="15" />
          {arc > 0 ? (
            <circle
              className="nt-lesson-ring-arc"
              cx="18"
              cy="18"
              r="15"
              strokeDasharray={`${arc.toFixed(1)} ${round.toFixed(1)}`}
              transform="rotate(-90 18 18)"
            />
          ) : null}
        </svg>
        <b aria-hidden="true">{text}</b>
      </span>
      <span className="nt-way-prog-words">
        <strong>{line}</strong>
        <span>{sub}</span>
      </span>
    </div>
  );
}

/**
 * The title of the lesson still to come of a course's grade, which has none yet: its first skill
 * by the tiers of its graph, or the grade's own title before its graph has come.
 */
function comingLesson(card: ModuleCard): string {
  return card.picks?.tiers[0]?.skills[0]?.title ?? card.title;
}

/**
 * The tile of a module's tasks: its row to the choice of their skill, the way back to the tutor's,
 * the ring of the tasks solved where their pool is counted, else a line, and Solve.
 */
function TasksMode({
  card,
  titleId,
  onSolve,
  onTaskSkill,
}: {
  readonly card: ModuleCard;
  /** The ID of the card's title, which describes Solve. */
  readonly titleId: string;
  readonly onSolve: () => void;
  readonly onTaskSkill: (skill: string) => void;
}) {
  const { words } = useLanguage();
  const pickId = useId();
  const own = card.sheet === true ? undefined : card.taskSkill;
  // A module solved on the sheet begins its tasks all at once: there is no skill to choose.
  const picks = card.sheet === true ? undefined : card.picks;
  const title = card.sheet === true ? words.text("home.sheet-tasks") : skillTitle(card, own);
  const solved = card.sheet === true ? card.sheetSolved : undefined;
  const next = solved?.indexOf(false) ?? -1;
  // The learner's own skill, chosen before the deployment stopped giving its tasks: why, and no Solve.
  const shut = ownHasNoTasks(card, own);
  const counted = shut ? undefined : tileTasksOf(card);
  const note = shut
    ? words.text("home.dots-no-tasks")
    : card.sheet === true
      ? solved === undefined || solved.length === 0
        ? undefined
        : [
            words.text("home.sheet-solved", {
              solved: solved.filter(Boolean).length,
              count: solved.length,
            }),
            ...(next < 0 ? [] : [words.text("home.sheet-next", { next: next + 1 })]),
          ].join(" · ")
      : words.text(own === undefined ? "home.tasks-sub-tutor" : "home.tasks-sub-own");
  const row = (
    <>
      <span className="nt-way-sign" aria-hidden="true">
        <Icon value="task-skill" />
      </span>
      <span className="nt-way-words">
        <span className="nt-way-eyebrow">
          {words.text(own === undefined ? "home.tasks" : "home.tasks-own")}
        </span>
        <span
          className="nt-way-title"
          {...(title === undefined || card.sheet === true ? {} : langOf(card.language))}
        >
          {title ?? words.text("home.tasks-tutor")}
        </span>
      </span>
    </>
  );
  return (
    <section
      className="nt-way"
      data-mode="tasks"
      data-own={own !== undefined}
      aria-label={words.text("home.tasks")}
    >
      {picks === undefined ? (
        <div className="nt-way-row">{row}</div>
      ) : (
        <PopOver
          label={words.text("home.pick")}
          describedBy={pickId}
          caption={
            <>
              {row}
              <span className="nt-way-chev" aria-hidden="true">
                <Icon value="more" />
              </span>
            </>
          }
          className="nt-way-row"
          popClassName="nt-pick"
          anchor=".nt-way"
          fitAnchor
        >
          {(close) => (
            <Picker card={card} picks={picks} own={own} onTaskSkill={onTaskSkill} close={close} />
          )}
        </PopOver>
      )}
      {picks === undefined ? null : (
        <span id={pickId} hidden>
          {words.text("home.tasks-pick")}
        </span>
      )}
      <div className="nt-way-foot">
        {counted === undefined ? (
          <div className="nt-way-note">{note}</div>
        ) : (
          <TasksRing {...counted} />
        )}
        <button
          type="button"
          className="nt-way-go"
          aria-describedby={titleId}
          disabled={shut}
          onClick={onSolve}
        >
          <span className="nt-go-sign" aria-hidden="true">
            <Icon value="play" />
          </span>
          {words.text("home.solve")}
        </button>
      </div>
    </section>
  );
}

/** The shapes of a card's two tiles, inside a part being read. */
export function ModeShapes() {
  return [0, 1].map((n) => (
    <div key={n} className="nt-way nt-way-loading" aria-hidden="true">
      <span className="nt-way-shape">
        <Sk width="2.25rem" height="2.25rem" radius="50%" />
        <span className="nt-way-words nt-loading">
          <Sk width="4rem" height="0.625rem" radius="0.25rem" />
          <Sk width="11rem" height="0.875rem" radius="0.3125rem" />
        </span>
      </span>
      <span className="nt-way-foot">
        <span className="nt-way-note nt-loading">
          <Sk width="70%" height="0.625rem" radius="0.25rem" />
        </span>
        <Sk width="7.5rem" height="2.75rem" radius="999px" />
      </span>
    </div>
  ));
}

/** The course whose card shows one grade: its grades, the one shown, and the choice of another. */
export interface CourseFrame {
  readonly course: CourseInfo;
  /** The grade shown: the card is its module's. */
  readonly grade: number;
  /** The grades connected, each with its module's card, from the lowest. */
  readonly connected: readonly { readonly grade: number; readonly card: ModuleCard }[];
  /** The grades not connected, from the lowest: Subjects connects them. */
  readonly offered: readonly number[];
  /** The profile's own grade, which its row names. */
  readonly profileGrade?: number;
  /** Another grade chosen to be shown. */
  readonly onGrade: (grade: number) => void;
}

/** How many of a module's skills are mastered, those to review among them, of those with a verdict. */
export function masteredOf(counts: SkillCounts): {
  readonly mastered: number;
  readonly count: number;
} {
  return { mastered: counts.mastered + counts["time-to-review"], count: judged(counts) };
}

/**
 * The pill of the grade a course's card shows, and its pop-over: the grades connected, each with
 * how much of it is mastered and the profile's own named, the one shown ticked; the others, which
 * lead to Subjects, where they connect; and the way to Subjects.
 */
function GradePill({ frame }: { readonly frame: CourseFrame }) {
  const { words } = useLanguage();
  // The button's name begins with its caption.
  const name = words.text("subjects.grade", { grade: frame.grade });
  // A grade not connected is described by where it leads: Subjects, which connects it.
  const linkId = useId();
  const toSubjects = (close: () => void) => {
    close();
    navigate(SUBJECTS);
  };
  return (
    <PopOver
      label={words.text("home.grades", { course: frame.course.title })}
      buttonLabel={words.text("home.grade-pick", { grade: name })}
      caption={
        <>
          {name}
          <span className="nt-grade-chev">
            <Icon value="menu-open" />
          </span>
        </>
      }
      className="nt-grade-pill"
      popClassName="nt-grades"
    >
      {(close) => (
        <>
          <div className="nt-grades-list">
            {frame.connected.map(({ grade, card }) => {
              const counts = card.skills;
              const shown = grade === frame.grade;
              const sub = [
                ...(counts === undefined
                  ? []
                  : [words.text("subjects.mastered", masteredOf(counts))]),
                ...(grade === frame.profileGrade ? [words.text("home.grade-yours")] : []),
              ].join(" · ");
              return (
                <button
                  key={grade}
                  type="button"
                  className="nt-grade-opt"
                  aria-pressed={shown}
                  onClick={() => {
                    close();
                    if (!shown) frame.onGrade(grade);
                  }}
                >
                  <span className="nt-grade-num">{grade}</span>
                  <span className="nt-grade-words">
                    <span className="nt-grade-name">{words.text("subjects.grade", { grade })}</span>
                    {sub === "" ? null : <span className="nt-grade-sub">{sub}</span>}
                  </span>
                  {shown ? (
                    <span className="nt-grade-tick">
                      <Icon value="ticked" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {frame.offered.length === 0 ? null : (
            <>
              <hr className="nt-grades-sep" />
              <div className="nt-grades-list">
                {frame.offered.map((grade) => (
                  <button
                    key={grade}
                    type="button"
                    className="nt-grade-opt"
                    aria-describedby={linkId}
                    onClick={() => toSubjects(close)}
                  >
                    <span className="nt-grade-num" data-off="true">
                      {grade}
                    </span>
                    <span className="nt-grade-words">
                      <span className="nt-grade-name">
                        {words.text("subjects.grade", { grade })}
                      </span>
                      <span className="nt-grade-sub">{words.text("home.grade-off")}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          <hr className="nt-grades-sep" />
          <button
            id={linkId}
            type="button"
            className="nt-grades-link"
            onClick={() => toSubjects(close)}
          >
            {words.text("home.grades-link")}
            <span className="nt-grades-chev">
              <Icon value="more" />
            </span>
          </button>
        </>
      )}
    </PopOver>
  );
}

export interface HomeCardProps {
  readonly card: ModuleCard;
  /** The course the card is of, which shows its module as one of its grades. */
  readonly course?: CourseFrame;
  /** Solve: a task of the module alone, or its page of tasks on the sheet. */
  readonly onSolve: () => void;
  /** Sets the module's task skill, "" giving the choice back to the tutor. */
  readonly onTaskSkill: (skill: string) => void;
  /** What a way in came to, under the tiles: a question, nothing to offer, a failure. */
  readonly note?: ReactNode;
  /** Whether the lesson's tile is open: by `lessonsOpen`, shut while the lessons are remade. */
  readonly lessonsOpen?: boolean;
}

export function HomeCard({
  card,
  course,
  onSolve,
  onTaskSkill,
  note,
  lessonsOpen = lessonsOpenNow(),
}: HomeCardProps) {
  const { language, words } = useLanguage();
  const id = useId();
  const counts = card.skills;
  const lesson = card.lesson;
  // The lessons' squares may be shown once the lessons are open and the module has some.
  const lessonSquares =
    lessonsOpen && lesson && (lesson.squares?.length ?? 0) > 0 ? lesson : undefined;
  const [lessonsShown, setLessonsShown] = useState(false);
  const showLessons = lessonsShown && lessonSquares !== undefined;
  const all = counts === undefined ? 0 : judged(counts);
  const kind =
    card.sheet === true
      ? "sheet"
      : counts !== undefined && all === 0
        ? "rubric"
        : card.sequential === true
          ? "sequential"
          : "adaptive";
  // A module solved on the sheet counts its tasks, not its skills: its solved tasks master none.
  const tasks = card.sheet === true ? card.sheetSolved : undefined;
  const explanation = card.language;
  const more = course === undefined ? 0 : course.connected.length - 1;
  const stat = [
    ...(card.sheet === true
      ? tasks === undefined || tasks.length === 0
        ? []
        : [words.text("home.sheet-stat", { count: tasks.length })]
      : counts === undefined
        ? []
        : showLessons && lesson
          ? [words.text("home.lessons-passed", { count: lesson.passed, total: lesson.lessons })]
          : all === 0
            ? [words.text("subjects.rubric", { count: counts["feedback-by-criteria"] })]
            : [words.text("subjects.mastered", masteredOf(counts))]),
    ...(more > 0 ? [words.text("home.course-more", { count: more })] : []),
    ...(explanation === undefined || isScreenLanguage(explanation, language)
      ? []
      : [
          words.text("subjects.explanation-language", {
            language: nameOf(explanation, language),
          }),
        ]),
    ...(card.digest === undefined ? [words.text("subjects.unavailable")] : []),
  ];
  const lessonTitle = lesson ? lesson.title : course === undefined ? undefined : comingLesson(card);
  const waiting = card.counting === true || lesson === undefined;
  const nameRow = useTightMarks<HTMLDivElement>();
  return (
    <li className="nt-subject">
      <article aria-labelledby={id}>
        <div className="nt-subject-head">
          <ModuleTile
            moduleId={course?.course.courseId ?? card.moduleId}
            title={course?.course.title ?? card.title}
          />
          <div className="nt-subject-words">
            <div className="nt-subject-name" ref={nameRow}>
              <h3 id={id} {...langOf(course === undefined ? explanation : course.course.language)}>
                {course?.course.title ?? card.title}
              </h3>
              {course === undefined ? null : <GradePill frame={course} />}
              <span className="nt-kind-marks">
                {card.counting === true ? (
                  <Sk width="6.5rem" height="1.5rem" radius="999px" />
                ) : (
                  <KindPill kind={kind} />
                )}
                {course?.course.evolving === true ? (
                  <KindMark kind="evolving" icon="evolving" />
                ) : null}
              </span>
            </div>
            {card.counting === true && stat.length === 0 ? (
              <p className="nt-subject-stat">
                <Sk width="9rem" height="0.8125rem" radius="0.25rem" />
              </p>
            ) : stat.length === 0 ? null : (
              <p className="nt-subject-stat">{stat.join(" · ")}</p>
            )}
          </div>
          {/* A module with a current version has its map, and its ways in. */}
          {card.digest === undefined ? null : (
            <div className="nt-subject-acts">
              {card.sheet === true ? null : (
                <CellsChoice
                  {...(lessonSquares === undefined
                    ? {}
                    : { lessons: { shown: showLessons, onShow: setLessonsShown } })}
                />
              )}
              <IconButton
                value="skill-map"
                className="nt-subject-map"
                aria-describedby={id}
                onClick={() => navigate(moduleMapRoute(card.moduleId))}
              />
            </div>
          )}
        </div>
        {card.counting === true ? (
          <Loading className="nt-counting">
            <Sk width="9.375rem" height="1.875rem" radius="0.5rem" />
          </Loading>
        ) : null}
        {showLessons && lessonSquares !== undefined ? (
          <LessonHint card={card} lesson={lessonSquares} />
        ) : card.sheet === true ? (
          tasks === undefined || tasks.length === 0 ? null : (
            <TaskLegend solved={tasks} onSolve={onSolve} />
          )
        ) : counts === undefined ||
          Object.values(counts).every((n) => n === 0) ? null : card.digest === undefined ? (
          // With no current version there is no map to open: the squares stand alone.
          <SkillDots counts={counts} />
        ) : (
          <SkillHint card={card} counts={counts} />
        )}
        {card.digest === undefined ? null : waiting ? (
          <Loading className="nt-ways">
            <ModeShapes />
          </Loading>
        ) : (
          <div className="nt-ways">
            {lessonTitle === undefined ? null : (
              <LessonMode
                card={card}
                title={lessonTitle}
                lesson={lessonsOpen && lesson ? lesson : undefined}
              />
            )}
            <TasksMode card={card} titleId={id} onSolve={onSolve} onTaskSkill={onTaskSkill} />
          </div>
        )}
        {note}
      </article>
    </li>
  );
}
