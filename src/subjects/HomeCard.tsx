// A module's card on Home (the mockup's `home`): each module connected a card of
// its own — its tile, its title in its own explanation language, its kind, how many of its skills
// are mastered, the way to its skill map —, under them a square for each skill in the colour of its
// state, and the module's two ways in. The kind is "Fixed set" for a module solved on the sheet,
// "Sequential" where its skills go in a chain, "Feedback by criteria" where no skill has a
// verdict, and "Adaptive" otherwise; the line
// under the title names the explanation language when it is not the screen's, and a module not
// available, which has no way in. The tile of its lesson names the lesson `ListLessons` gives for
// it, shut while the lessons are remade — grey under "Lesson · Soon", its row and Continue
// disabled —; a module with no lessons has none. The tile of its tasks, green, names the skill they train — the tutor's
// choice, or the learner's own, the module's task skill —, its row opens the choice of it, where
// the tutor's gives the choice back, and Solve gives a task of the module alone. A module solved on
// the sheet counts its tasks, not its skills: the line names how many its page holds, a square
// stands for each, solved or not yet, and it has the tile of its tasks alone, with no choice, which
// names how many are solved and which is next: Solve opens its page of tasks. While
// its map or its lessons are on their way, the card's kind, counts, squares and tiles are shapes.
import { type ReactNode, useId, useState } from "react";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import type { IconValue } from "../app/icons.ts";
import { PopOver } from "../app/PopOver.tsx";
import { navigate } from "../app/router.ts";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { listFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Key } from "../i18n/words.ts";
import { moduleMapRoute } from "../skills/SkillMapScreen.tsx";
import { isScreenLanguage, nameOf } from "./CardHeading.tsx";
import { ModuleTile } from "./ModuleTile.tsx";
import type { LessonTile, ModuleCard } from "./modules.ts";
import { Picker, skillTitle } from "./SkillPick.tsx";
import { judged, MARKS, type SkillCounts, STATES } from "./states.ts";

/** The state of each square of a module's skills, in the order of the legend's states and marks. */
function statesOf(counts: SkillCounts): string[] {
  return [...STATES, ...MARKS].flatMap((status) =>
    Array.from({ length: counts[status] }, () => status),
  );
}

/** The squares of a module's skills, in the order of the legend's states and marks. */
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

/** The place of the square under the pointer, by its `data-n`, or none off the squares. */
function squareAt(target: EventTarget): number | undefined {
  const square = target instanceof Element ? target.closest<HTMLElement>("i[data-n]") : null;
  return square === null ? undefined : Number(square.dataset.n);
}

/**
 * The squares of a card as a button whose pop-over, on hover and on a click or a tap, is their
 * legend: `name` names the button by what the squares hold, and the content is given the place of
 * the square last under the pointer.
 */
function SquaresLegend({
  name,
  label,
  squares,
  children,
}: {
  readonly name: string;
  readonly label: string;
  readonly squares: readonly string[];
  readonly children: (at: number | undefined, close: () => void) => ReactNode;
}) {
  const [at, setAt] = useState<number | undefined>(undefined);
  const point = (event: { readonly target: EventTarget }) => {
    const n = squareAt(event.target);
    if (n !== undefined) setAt(n);
  };
  return (
    <PopOver
      label={label}
      buttonLabel={name}
      caption={
        <span className="nt-dots" onPointerMove={point} onPointerDown={point}>
          {squares.map((state, n) => (
            // The squares stand in their order and never move: the place is the key.
            // biome-ignore lint/suspicious/noArrayIndexKey: the place is the square
            <i key={n} data-n={n} data-state={state} />
          ))}
        </span>
      }
      className="nt-dots-open"
      popClassName="nt-kind-pop nt-dots-pop"
      hover
      onClosed={() => setAt(undefined)}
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
  readonly line?: string;
}) {
  return (
    <li>
      <span className="nt-dots nt-key-sw" aria-hidden="true">
        <i data-state={state} />
      </span>
      <span className="nt-key-word">{word}</span>
      <span className="nt-key-count">{count}</span>
      {line === undefined ? null : <span className="nt-key-line">{line}</span>}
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
      <span className="nt-dots nt-key-sw" aria-hidden="true">
        <i data-state={state} />
      </span>
      <div>
        <b>{name}</b>
        <span>{word}</span>
      </div>
    </div>
  );
}

/**
 * The squares of a module's skills on Home, and their legend: how many skills, the skill under the
 * pointer by its title and state, each state and mark with its count and what it means, the skill
 * map and "Got it".
 */
function SkillLegend({
  card,
  counts,
}: {
  readonly card: ModuleCard;
  readonly counts: SkillCounts;
}) {
  const { language, words } = useLanguage();
  const dots = card.skillDots;
  const squares = dots?.map((dot) => dot.status) ?? statesOf(counts);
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
  const title = words.text("home.dots-skills");
  return (
    <SquaresLegend
      name={words.text("subjects.skills", { list: named })}
      label={title}
      squares={squares}
    >
      {(at, close) => {
        const here = at === undefined ? undefined : dots?.[at];
        return (
          <>
            <div className="nt-kind-top">
              <div>
                <h2 className="nt-kind-name">{title}</h2>
                <p className="nt-kind-sub">
                  {words.text("home.dots-skills-sub", { count: squares.length })}
                </p>
              </div>
            </div>
            {here === undefined ? null : (
              <KeyHere
                state={here.status}
                name={here.title}
                word={words.text(`skill-state.${here.status}`)}
              />
            )}
            <ul className="nt-key">
              {STATES.map((status) => (
                <KeyRow
                  key={status}
                  state={status}
                  word={words.text(`skill-state.${status}`)}
                  count={counts[status]}
                  line={words.text(`home.dots-${status}`)}
                />
              ))}
              {MARKS.filter((status) => counts[status] > 0).map((status) => (
                <KeyRow
                  key={status}
                  state={status}
                  word={words.text(`skill-state.${status}`)}
                  count={counts[status]}
                />
              ))}
            </ul>
            <p className="nt-key-hint">{words.text("home.dots-skills-hint")}</p>
            <div className="nt-key-acts">
              <button
                type="button"
                className="nt-kind-ok"
                onClick={() => {
                  close();
                  navigate(moduleMapRoute(card.moduleId));
                }}
              >
                {words.text("skillmap.title")}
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
      label={title}
      squares={solved.map((yes) => (yes ? "solved" : "not-yet"))}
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

/** The lines of the pop-over of a kind's mark: an icon or squares, and the words. */
type KindLine = readonly [icon: IconValue | readonly string[], key: Key];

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
} as const satisfies Record<string, { readonly sub: Key; readonly lines: readonly KindLine[] }>;

/**
 * A kind's mark that explains itself: a button whose pop-over, on the hover of a mouse or a stylus
 * and on a click or a tap, says what the kind means, with "Got it".
 */
function KindMark({
  kind,
  icon,
}: {
  readonly kind: keyof typeof KIND_LINES;
  readonly icon: IconValue;
}) {
  const { words } = useLanguage();
  const name = words.text(`home.${kind}`);
  const { sub, lines } = KIND_LINES[kind];
  return (
    <PopOver
      label={name}
      buttonLabel={words.text("home.kind-what", { kind: name })}
      caption={
        <>
          <Icon value={icon} />
          {name}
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
              <Icon value={icon} />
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
                  <span className="nt-kind-sign" aria-hidden="true">
                    <Icon value={sign} />
                  </span>
                ) : (
                  <span className="nt-dots nt-kind-dots" aria-hidden="true">
                    {sign.map((state, n) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: the squares of a line never move
                      <i key={n} data-state={state} />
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

/** The `lang` of a module's text, where its explanation language is known. */
function langOf(language: string | undefined): { lang?: string } {
  return language === undefined ? {} : { lang: language };
}

/**
 * The tile of a module's lesson, shut while the lessons are remade: grey, "Lesson · Soon" over the
 * lesson's title, its row and Continue disabled, and in place of its step that the lessons are
 * being remade.
 */
function LessonMode({ card, lesson }: { readonly card: ModuleCard; readonly lesson: LessonTile }) {
  const { words } = useLanguage();
  const titleId = useId();
  const allId = useId();
  return (
    <section
      className="nt-way"
      data-mode="lesson"
      data-locked="true"
      aria-label={words.text("home.lesson")}
    >
      {/* Each button is named by its words and described by what it would lead to. */}
      <span id={allId} hidden>
        {words.text("home.lessons-all", { module: card.title })}
      </span>
      <button type="button" className="nt-way-row" aria-describedby={allId} disabled>
        <span className="nt-way-sign" aria-hidden="true">
          <Icon value="lesson" />
        </span>
        <span className="nt-way-words">
          <span className="nt-way-eyebrow">{words.text("home.lesson-soon")}</span>
          <span id={titleId} className="nt-way-title" {...langOf(card.language)}>
            {lesson.title}
          </span>
        </span>
        <span className="nt-way-chev" aria-hidden="true">
          <Icon value="more" />
        </span>
      </button>
      <div className="nt-way-foot">
        <div className="nt-way-note">{words.text("home.lessons-remade")}</div>
        <button type="button" className="nt-way-go" aria-describedby={titleId} disabled>
          <span className="nt-go-sign" aria-hidden="true">
            <Icon value="play" />
          </span>
          {words.text("home.continue")}
        </button>
      </div>
    </section>
  );
}

/** The tile of a module's tasks: its row to the choice of their skill, the way back to the tutor's, Solve. */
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
  const note =
    card.sheet === true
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
        <div className="nt-way-note">{note}</div>
        <button type="button" className="nt-way-go" aria-describedby={titleId} onClick={onSolve}>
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

export interface HomeCardProps {
  readonly card: ModuleCard;
  /** Solve: a task of the module alone, or its page of tasks on the sheet. */
  readonly onSolve: () => void;
  /** Sets the module's task skill, "" giving the choice back to the tutor. */
  readonly onTaskSkill: (skill: string) => void;
  /** What a way in came to, under the tiles: a question, nothing to offer, a failure. */
  readonly note?: ReactNode;
}

export function HomeCard({ card, onSolve, onTaskSkill, note }: HomeCardProps) {
  const { language, words } = useLanguage();
  const id = useId();
  const counts = card.skills;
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
  const stat = [
    ...(card.sheet === true
      ? tasks === undefined || tasks.length === 0
        ? []
        : [words.text("home.sheet-stat", { count: tasks.length })]
      : counts === undefined
        ? []
        : all === 0
          ? [words.text("subjects.rubric", { count: counts["feedback-by-criteria"] })]
          : [words.text("subjects.mastered", { mastered: counts.mastered, count: all })]),
    ...(explanation === undefined || isScreenLanguage(explanation, language)
      ? []
      : [
          words.text("subjects.explanation-language", {
            language: nameOf(explanation, language),
          }),
        ]),
    ...(card.digest === undefined ? [words.text("subjects.unavailable")] : []),
  ];
  const lesson = card.lesson;
  const waiting = card.counting === true || lesson === undefined;
  return (
    <li className="nt-subject">
      <article aria-labelledby={id}>
        <div className="nt-subject-head">
          <ModuleTile moduleId={card.moduleId} title={card.title} />
          <div className="nt-subject-words">
            <div className="nt-subject-name">
              <h3 id={id} {...langOf(explanation)}>
                {card.title}
              </h3>
              {card.counting === true ? (
                <Sk width="6.5rem" height="1.5rem" radius="999px" />
              ) : kind === "adaptive" || kind === "sheet" ? (
                <KindMark kind={kind} icon={kind === "adaptive" ? "engine" : "sheet"} />
              ) : (
                <span className="nt-subject-kind" data-kind={kind}>
                  {kind === "rubric" ? null : <Icon value="chain" />}
                  {words.text(
                    kind === "rubric" ? "skill-state.feedback-by-criteria" : `home.${kind}`,
                  )}
                </span>
              )}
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
            <Sk width="9.375rem" height="8px" radius="2px" />
          </Loading>
        ) : null}
        {card.sheet === true ? (
          tasks === undefined || tasks.length === 0 ? null : (
            <TaskLegend solved={tasks} onSolve={onSolve} />
          )
        ) : counts === undefined ||
          Object.values(counts).every((n) => n === 0) ? null : card.digest === undefined ? (
          // With no current version there is no map to open: the squares stand alone.
          <SkillDots counts={counts} />
        ) : (
          <SkillLegend card={card} counts={counts} />
        )}
        {card.digest === undefined ? null : waiting ? (
          <Loading className="nt-ways">
            <ModeShapes />
          </Loading>
        ) : (
          <div className="nt-ways">
            {lesson === null ? null : <LessonMode card={card} lesson={lesson} />}
            <TasksMode card={card} titleId={id} onSolve={onSolve} onTaskSkill={onTaskSkill} />
          </div>
        )}
        {note}
      </article>
    </li>
  );
}
