// The goal for the tutor over the cognitive map, as the mockup's `cog` and `cog-goal-none`: its
// mark and name, the goal's area as a chip with its star, and beside it its level over every module
// and the day its month ends, "58 of 100 · until 3 January"; "No goal — …" with none; and at the
// right Remove the goal, which on a child's map bears the lock of the grown-ups' PIN, as the goal is
// "Set by a grown-up", said under its name. Below 600 CSS px a card, the chip
// under its name and its last row Next, which names the first skill toward the goal the preview
// gives, or that nothing leads toward it now. While the map is read the chip, its words and the
// button are shapes; while a change of the goal is on its way the button takes no press; once the
// goal is gone with it, the focus moves to the line that stands in its place.
import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { Locked } from "../app/grownUps.tsx";
import { Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { areaTitle, goalDay } from "./goal.ts";

/** The star of the goal, in a 24 × 24 box. */
export const STAR = "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z";

/** The star of the goal, beside its area's name. */
export function GoalStar({ className }: { readonly className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} />
    </svg>
  );
}

/** The target of the goal for the tutor: its bar's sign, and the bell's of the goal's ends. */
export function GoalMark() {
  return (
    <svg
      className="nt-goal-mark"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The first skill toward the goal, Next on the phone's card: as its preview stands. */
export type NextRow =
  | { readonly status: "loading" }
  | { readonly status: "even" }
  /** A goal, and nothing toward it now. */
  | { readonly status: "nothing" }
  | { readonly status: "failed" }
  | { readonly status: "skill"; readonly title: string; readonly module: string };

/**
 * The words of Next on the phone's card: "Next:", and the first skill toward the goal, every subject
 * evenly with no goal, or nothing toward the goal now where its preview is empty.
 */
export function NextCaption({ next }: { readonly next: NextRow }) {
  const { words } = useLanguage();
  return (
    <>
      <span className="nt-goal-next-k">{words.text("cognitive.next")}</span>{" "}
      <span className="nt-goal-next-what">
        {next.status === "loading" ? (
          <Sk width="60%" height="0.8125rem" />
        ) : next.status === "even" ? (
          <b>{words.text("cognitive.next-even")}</b>
        ) : next.status === "failed" ? (
          words.text("cognitive.next-failed")
        ) : next.status === "nothing" ? (
          words.text("cognitive.next-goal-nothing")
        ) : (
          <>
            <b>{next.title}</b>
            <span className="nt-goal-next-why">{` · ${next.module}`}</span>
          </>
        )}
      </span>
    </>
  );
}

/** The goal as the bar shows it. */
export interface BarGoal {
  readonly area: string;
  /** Its level over every module; none where it has no task. */
  readonly level: number | null;
  /** The moment its month ends; none where api gave none. */
  readonly until: Date | null;
}

export interface GoalBarProps {
  /** The goal; null with none, undefined while the map is read. */
  readonly goal: BarGoal | null | undefined;
  /** Whether a grown-up sets it, behind the PIN: a child's goal, not the learner's own. */
  readonly byGrownUp: boolean;
  /** Whether a change of the goal is on its way: Remove the goal waits for it. */
  readonly busy?: boolean;
  readonly onRemove: () => void;
  /** Next, the phone card's last row, which names the first skill toward the goal: none from 600 CSS px. */
  readonly next?: ReactNode;
}

export function GoalBar({ goal, byGrownUp, busy = false, onRemove, next }: GoalBarProps) {
  const { language, words } = useLanguage();
  const label = useId();
  const none = useRef<HTMLParagraphElement>(null);
  // Remove the goal pressed here, until its change is through: gone, the button would leave the
  // focus on nothing.
  const removing = useRef(false);
  useEffect(() => {
    if (goal === null && removing.current) {
      removing.current = false;
      none.current?.focus();
    } else if (!busy) removing.current = false;
  }, [goal, busy]);
  const meta =
    goal === undefined || goal === null
      ? ""
      : [
          ...(goal.level === null ? [] : [words.text("cognitive.of-100", { level: goal.level })]),
          ...(goal.until === null
            ? []
            : [words.text("cognitive.goal-until", { day: goalDay(goal.until, language) })]),
        ].join(" · ");
  return (
    <section className="nt-goal" aria-labelledby={label}>
      <span className="nt-goal-icon" aria-hidden="true">
        <GoalMark />
      </span>
      <div className="nt-goal-label">
        <span id={label}>{words.text("cognitive.goal")}</span>
        {byGrownUp && goal !== undefined && goal !== null ? (
          <span className="nt-goal-by">{words.text("cognitive.goal-by")}</span>
        ) : null}
      </div>
      <div className="nt-goal-chips">
        {goal === undefined ? (
          <>
            <Sk className="nt-goal-sk" height="var(--nt-goal-chip)" />
            <Sk className="nt-goal-sk" height="0.8125rem" />
          </>
        ) : goal === null ? (
          <p className="nt-goal-none" ref={none} tabIndex={-1}>
            {words.text("cognitive.goal-none")}
          </p>
        ) : (
          <>
            <span className="nt-goal-chip">
              <GoalStar className="nt-goal-star" />
              <span className="nt-goal-n">{areaTitle(goal.area, language)}</span>
            </span>
            {meta === "" ? null : <span className="nt-goal-meta">{meta}</span>}
          </>
        )}
      </div>
      {goal === undefined ? (
        <Sk className="nt-goal-sk-change" height="2.75rem" />
      ) : goal === null ? null : (
        <button
          type="button"
          className="nt-goal-change"
          aria-disabled={busy ? true : undefined}
          onClick={() => {
            if (busy) return;
            removing.current = true;
            onRemove();
          }}
        >
          {byGrownUp ? (
            <Locked>{words.text("cognitive.goal-remove")}</Locked>
          ) : (
            words.text("cognitive.goal-remove")
          )}
        </button>
      )}
      {next}
    </section>
  );
}
