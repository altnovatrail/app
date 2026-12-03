// The goal for the tutor over the cognitive map, as the mockup's `cog` and `cog-goal-none`: its
// mark and name, each item a chip — its number, a skill's star, its name and how far it is, or, an
// item that leads to no skill now, a dashed chip that says why —, "No goal — …" with none, and at
// the right Change or Set a goal, which open the goal's sheet, for a profile whose goal its viewer
// may change. Below 600 CSS px a card, its chips one under another and its last row Next, which
// names the first skill toward the goal the preview gives. While the map is read its chips and that skill
// are shapes, its button stands and takes no press, as it does while a change of the goal is on
// its way.
import type { ReactNode, Ref } from "react";
import { useId } from "react";
import { Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import { areaTitle, type ItemView } from "./goal.ts";

/** The star of a skill in the goal, in a 24 × 24 box, the mosaic's. */
export const STAR = "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z";

/** The star of a skill item, beside its name. */
export function GoalStar({ className }: { readonly className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} />
    </svg>
  );
}

/** The first skill toward the goal, Next on the phone's card: as its preview stands. */
export type NextRow =
  | { readonly status: "loading" }
  | { readonly status: "even" }
  | { readonly status: "failed" }
  | {
      readonly status: "skill";
      readonly title: string;
      readonly item: number;
      readonly module: string;
    };

/** The words of Next on the phone's card: "Next:", and the first skill toward the goal, or none. */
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
        ) : (
          <>
            <b>{next.title}</b>
            <span className="nt-goal-next-why">
              {" · "}
              {words.text("cognitive.preview-item", { n: next.item, module: next.module })}
            </span>
          </>
        )}
      </span>
    </>
  );
}

/** An item's name: an area's title, a skill's by the map, else its full ID. */
export function itemName(view: ItemView, language: Parameters<typeof areaTitle>[1]): string {
  return view.kind === "area" ? areaTitle(view.code, language) : (view.found?.title ?? view.skill);
}

/** How far an item is, or why it leads to no skill now: the chip's grey words. */
function chipMeta(view: ItemView, words: Words): string {
  if (view.none !== null) {
    return words.text("cognitive.goal-no-skill", {
      cause: words.text(`cognitive.cause-${view.none}`),
    });
  }
  return view.kind === "area"
    ? words.text("cognitive.goal-of", { mastered: view.mastered, graded: view.graded })
    : words.text("cognitive.goal-steps", { count: view.steps });
}

export interface GoalBarProps {
  /** The items with how far each is; none while the map is read. */
  readonly views: readonly ItemView[] | undefined;
  /** Whether the viewer may change the goal: then Change or Set a goal opens the sheet. */
  readonly editable: boolean;
  /** Whether the sheet is open. */
  readonly open: boolean;
  /** Whether a change of the goal is on its way: Change waits for it. */
  readonly busy?: boolean;
  readonly onEdit: () => void;
  /** Next, the phone card's last row, which names the first skill toward the goal: none from 600 CSS px. */
  readonly next?: ReactNode;
  /** The button that opens the sheet, which the focus comes back to. */
  readonly buttonRef?: Ref<HTMLButtonElement>;
}

export function GoalBar({
  views,
  editable,
  open,
  busy = false,
  onEdit,
  next,
  buttonRef,
}: GoalBarProps) {
  const { language, words } = useLanguage();
  const label = useId();
  const loading = views === undefined;
  const shut = loading || busy;
  return (
    <section className="nt-goal" aria-labelledby={label}>
      <span className="nt-goal-icon" aria-hidden="true">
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
      </span>
      <span id={label} className="nt-goal-label">
        {words.text("cognitive.goal")}
      </span>
      <div className="nt-goal-chips">
        {loading ? (
          <>
            <Sk className="nt-goal-sk" height="var(--nt-goal-chip)" />
            <Sk className="nt-goal-sk" height="var(--nt-goal-chip)" />
          </>
        ) : views.length === 0 ? (
          <p className="nt-goal-none">{words.text("cognitive.goal-none")}</p>
        ) : (
          <ul className="nt-goal-list">
            {views.map((view) => (
              <li
                key={view.key}
                className="nt-goal-chip"
                data-none={view.none === null ? undefined : ""}
              >
                <span className="nt-goal-k" aria-hidden="true">
                  {view.at + 1}
                </span>
                <span className="nt-hidden-label">
                  {words.text("cognitive.goal-item", { n: view.at + 1 })}:{" "}
                </span>
                {view.kind === "skill" ? <GoalStar className="nt-goal-star" /> : null}
                <span className="nt-goal-n">{itemName(view, language)}</span>{" "}
                <span className="nt-goal-meta">{chipMeta(view, words)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editable ? (
        <button
          ref={buttonRef}
          type="button"
          className="nt-goal-change"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-disabled={shut ? true : undefined}
          onClick={() => {
            if (!shut) onEdit();
          }}
        >
          {words.text(
            !loading && views.length === 0 ? "cognitive.goal-set" : "cognitive.goal-change",
          )}
        </button>
      ) : null}
      {next}
    </section>
  );
}
