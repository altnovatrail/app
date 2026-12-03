// The goal's sheet of the cognitive map, as the mockup's `cog-goal-sheet`: a draft of the goal for
// the tutor, kept here until Save — its items in order, each its number, name, kind and how far,
// with ↑ ↓ ×, and why where it leads to no skill now; the map's areas as toggles; a skill's search,
// with three examples while nothing is typed; and "The tutor will start with", the preview of the
// draft, read again a while after each change, the adult's action. Save sets the whole goal at
// once, by SetGoal, and gives the profile it answers to the session; a draft the goal already is
// sends nothing; while it is on its way, the wait of the task's opening covers the sheet, "Saving
// the goal…" after 0.3 s. Cancel, ×, Escape and a tap outside let the draft go, but not while the save is on
// its way: it would set the goal after the sheet said nothing changed. A failed save keeps the
// sheet and its draft, the failure over the buttons, Save again; a failed preview says so in its
// place, with Try again, and takes nothing from Save. In the middle of the window from 600 CSS px,
// from the bottom below. A modal <dialog>: the screen under it is inert, and the focus comes back
// to what opened it, or, where that takes none — a skill's window gone with the sheet's opening —,
// to the place given.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { AreaCounts } from "@altnovatrail/skill-map/mosaic-counts";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { IconButton } from "../app/IconButton.tsx";
import { COGNITIVE_MAP } from "../app/router.ts";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { GoalStar, itemName } from "./GoalBar.tsx";
import {
  areaItem,
  areaTitle,
  examples,
  GOAL_ITEMS,
  goalViews,
  type ItemView,
  initials,
  itemKey,
  type MapSkill,
  type Offer,
  sameGoal,
  search,
  skillItem,
} from "./goal.ts";
import type { CognitiveMap } from "./read.ts";
import { usePreview } from "./usePreview.ts";

/** How long after the draft's last change its preview is asked, in ms. */
export const PREVIEW_DELAY_MS = 300;

/** The skills of a preview while it is read, before any count of them is known. */
const PREVIEW_ROWS = 5;

export interface GoalSheetProps {
  readonly profileId: string;
  readonly read: CognitiveMap;
  /** The goal the profile has, which the draft begins as. */
  readonly goal: readonly GoalItem[];
  readonly skills: ReadonlyMap<string, MapSkill>;
  /** Every skill the goal may take, with its steps. */
  readonly offers: readonly Offer[];
  /** The areas of the map with their counts, in the mosaic's order. */
  readonly areas: readonly AreaCounts[];
  /** The time the map's counts are of. */
  readonly now: Date;
  /** What the search holds at first: the skill the sheet was opened on, or nothing. */
  readonly query?: string;
  readonly onClose: () => void;
  /** api set the goal: the goal sent, and the profile it answered with. */
  readonly onSaved: (goal: readonly GoalItem[], profile: Profile | undefined) => void;
  /** Where the focus goes on closing when what opened the sheet takes none. */
  readonly back?: RefObject<HTMLElement | null>;
  /** What opened the sheet closes with its opening, a skill's window: the focus goes to `back`. */
  readonly openerGone?: boolean;
}

/** The title of a skill of the preview: by the map, else by its module's graph, else its ID. */
function previewTitle(
  read: CognitiveMap,
  skills: ReadonlyMap<string, MapSkill>,
  skill: string,
  moduleId: string,
) {
  const known = skills.get(skill);
  if (known !== undefined) return known.title;
  const module = read.modules.find((each) => each.manifest.id === moduleId);
  const id = skill.startsWith(`${moduleId}/skill/`) ? skill.slice(moduleId.length + 7) : skill;
  return module?.graph.skills[id]?.title ?? skill;
}

/** A module's title by its current version on the map, else its ID. */
function moduleTitle(read: CognitiveMap, moduleId: string): string {
  return read.modules.find((each) => each.manifest.id === moduleId)?.manifest.title ?? moduleId;
}

export function GoalSheet({
  profileId,
  read,
  goal,
  skills,
  offers,
  areas,
  now,
  query = "",
  onClose,
  onSaved,
  back,
  openerGone = false,
}: GoalSheetProps) {
  const api = useApi();
  const opening = useTaskOpening();
  const { language, words } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const sub = useId();
  const inGoal = useId();
  const areasTitle = useId();
  const searchId = useId();
  const previewId = useId();
  const [draft, setDraft] = useState<readonly GoalItem[]>(goal);
  const [typed, setTyped] = useState(query);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  const leave = () => {
    if (!saving) onClose();
  };
  const closed = useRef(leave);
  closed.current = leave;
  const inGoalHeading = useRef<HTMLHeadingElement>(null);
  // What opened the sheet, which the focus goes back to.
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current = openerGone ? (back?.current ?? null) : document.activeElement;
  }, [openerGone, back]);

  useLayoutEffect(() => {
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    // A tap outside is a press and a release both on the backdrop.
    const beyond = (event: MouseEvent) => {
      const box = shown.getBoundingClientRect();
      return (
        event.target === shown &&
        (event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom)
      );
    };
    let pressed = false;
    const press = (event: PointerEvent) => {
      pressed = beyond(event);
    };
    const outside = (event: MouseEvent) => {
      if (pressed && beyond(event)) closed.current();
      pressed = false;
    };
    shown.addEventListener("pointerdown", press);
    shown.addEventListener("click", outside);
    return () => {
      shown.removeEventListener("pointerdown", press);
      shown.removeEventListener("click", outside);
      shown.close();
    };
  }, []);
  const fallback = useRef(back);
  fallback.current = back;
  useEffect(
    () => () => {
      const to = opener.current;
      if (to instanceof HTMLElement && to.isConnected) to.focus();
      if (document.activeElement === null || document.activeElement === document.body) {
        fallback.current?.current?.focus();
      }
    },
    [],
  );

  const views = useMemo(() => goalViews(read, draft, skills, now), [read, draft, skills, now]);
  const full = draft.length >= GOAL_ITEMS;
  const keys = new Set(draft.map(itemKey));
  const preview = usePreview({
    profileId,
    action: Action.ADULT,
    goal: draft,
    draft: true,
    delay: PREVIEW_DELAY_MS,
  });
  // As many shapes while the preview is read as it last held, so that the sheet holds its height.
  const lastCount = useRef(PREVIEW_ROWS);
  if (preview.status === "done" && preview.skills.length > 0) {
    lastCount.current = preview.skills.length;
  }
  const titles = useMemo(
    () => initials(areas.map((area) => areaTitle(area.code, language))),
    [areas, language],
  );
  const found = typed.trim() === "" ? undefined : search(typed, offers, skills, draft);
  const shownOffers = found === undefined ? examples(offers, draft) : found.offers;

  // While the save is on its way the draft is the one sent: the keyboard reaches what the wait's
  // cover hides from a tap.
  const change = (next: readonly GoalItem[]) => {
    if (saving) return;
    setDraft(next);
    setFailure(undefined);
  };
  // A control the change took away or shut held the focus: it goes to the draft's heading, not
  // out of the sheet.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new draft is a change to look after.
  useEffect(() => {
    const now = document.activeElement;
    if (dialog.current?.open === true && (now === null || now === document.body)) {
      inGoalHeading.current?.focus();
    }
  }, [draft]);
  const move = (index: number, by: number) => {
    const next = [...draft];
    const [item] = next.splice(index, 1);
    if (item === undefined) return;
    next.splice(index + by, 0, item);
    change(next);
  };
  const toggle = (code: string) => {
    const item = areaItem(code);
    if (keys.has(itemKey(item))) change(draft.filter((each) => itemKey(each) !== itemKey(item)));
    else if (!full) change([...draft, item]);
  };
  const save = () => {
    if (saving) return;
    if (sameGoal(draft, goal)) {
      onClose();
      return;
    }
    setSaving(true);
    setFailure(undefined);
    // The press is taken at once: the wait of the task's opening, over the sheet.
    const wait = opening.begin(COGNITIVE_MAP.screen, {
      words: "cognitive.goal-saving",
      within: dialog.current,
    });
    api.account.setGoal({ profileId, goal: { items: [...draft] } }).then(
      (answer) => {
        opening.end(wait);
        onSaved(draft, answer.profile);
        onClose();
      },
      (reason: unknown) => {
        opening.end(wait);
        setSaving(false);
        setFailure(parseFailure(reason));
      },
    );
  };

  const skips = views.filter((view) => view.none !== null).map((view) => view.at + 1);
  const skipNote =
    skips.length === 0
      ? ""
      : skips.length === 1
        ? words.text("cognitive.preview-skip-one", { n: skips[0] as number })
        : words.text("cognitive.preview-skip-many", {
            items: new Intl.ListFormat(language, { type: "conjunction" }).format(skips.map(String)),
          });

  let previewBody: ReactNode;
  if (draft.length === 0) {
    previewBody = <p className="nt-goal-empty">{words.text("cognitive.preview-empty")}</p>;
  } else if (preview.status === "loading") {
    previewBody = (
      <Loading className="nt-goal-qs">
        {Array.from({ length: lastCount.current }, (_, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the shapes never move.
          <div key={n} className="nt-goal-qi">
            <Sk width="0.75rem" height="0.8125rem" />
            <Sk className="nt-goal-qi-sw" height="var(--nt-goal-qi-sw)" />
            <span className="nt-goal-qi-w">
              <Sk width={`${50 + ((n * 17) % 35)}%`} height="0.875rem" />
              <Sk width="45%" height="0.75rem" style={{ marginBlockStart: "0.25rem" }} />
            </span>
          </div>
        ))}
      </Loading>
    );
  } else if (preview.status === "failed") {
    previewBody = <ReadFailure failure={preview.failure} onRetry={preview.retry} />;
  } else if (preview.skills.length === 0) {
    previewBody = <p className="nt-goal-empty">{words.text("cognitive.preview-nothing")}</p>;
  } else {
    previewBody = (
      <>
        <ol className="nt-goal-qs">
          {preview.skills.map((each, n) => (
            <li key={each.skill} className="nt-goal-qi">
              <span className="nt-goal-qi-i" aria-hidden="true">
                {n + 1}
              </span>
              <i
                className="nt-cell nt-goal-qi-sw"
                data-state={skills.get(each.skill)?.status ?? "locked"}
                aria-hidden="true"
              />
              <span className="nt-goal-qi-w">
                <span className="nt-goal-qi-n">
                  {previewTitle(read, skills, each.skill, each.moduleId)}
                </span>{" "}
                <span className="nt-goal-qi-why">
                  {words.text("cognitive.preview-item", {
                    n: each.goalItem,
                    module: moduleTitle(read, each.moduleId),
                  })}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {skipNote === "" ? null : <p className="nt-goal-fine">{skipNote}</p>}
        <p className="nt-goal-fine">{words.text("cognitive.turns")}</p>
      </>
    );
  }

  const row = (view: ItemView) => {
    const name = itemName(view, language);
    const nameId = `${inGoal}-${view.at}`;
    let how: string;
    if (view.kind === "area") {
      how = words.text("cognitive.sheet-area", { mastered: view.mastered, graded: view.graded });
    } else {
      const area = view.found === undefined ? "" : areaTitle(view.found.area, language);
      const far =
        view.none !== null
          ? words.text(`cognitive.cause-${view.none}`)
          : words.text("cognitive.steps-to", { count: view.steps });
      how =
        area === ""
          ? words.text("cognitive.sheet-skill-alone", { how: far })
          : words.text("cognitive.sheet-skill", { area, how: far });
    }
    return (
      <li key={view.key} className="nt-goal-item" data-none={view.none === null ? undefined : ""}>
        <span className="nt-goal-k" aria-hidden="true">
          {view.at + 1}
        </span>
        <span className="nt-goal-item-w">
          <span className="nt-goal-item-n" id={nameId}>
            {view.kind === "skill" ? <GoalStar className="nt-goal-star" /> : null}
            <span>{name}</span>
          </span>
          <span className="nt-goal-item-sub">{how}</span>
          {view.none === null ? null : (
            <span className="nt-goal-item-why">{words.text("cognitive.sheet-why")}</span>
          )}
        </span>
        <IconButton
          value="goal-up"
          aria-describedby={nameId}
          disabled={view.at === 0}
          onClick={() => move(view.at, -1)}
        />
        <IconButton
          value="goal-down"
          aria-describedby={nameId}
          disabled={view.at === draft.length - 1}
          onClick={() => move(view.at, 1)}
        />
        <IconButton
          value="goal-remove"
          className="nt-goal-x"
          aria-describedby={nameId}
          onClick={() => change(draft.filter((_, at) => at !== view.at))}
        />
      </li>
    );
  };

  const removeGoal = (
    <button
      type="button"
      className="nt-goal-clear"
      disabled={draft.length === 0}
      onClick={() => change([])}
    >
      {words.text("cognitive.remove-goal")}
    </button>
  );

  return createPortal(
    <dialog
      ref={dialog}
      className="nt-goal-sheet"
      aria-labelledby={title}
      aria-describedby={sub}
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      // Only a close the browser made itself: the close of an unmount is not one.
      onClose={() => {
        const shown = dialog.current;
        if (shown === null || shown.open) return;
        // A browser closes a modal dialog on a second Escape whatever its cancel says: while the
        // save is on its way the sheet stands, with its wait and what the save comes to.
        if (saving) shown.showModal();
        else onClose();
      }}
    >
      <div className="nt-goal-sheet-head">
        <div className="nt-goal-sheet-words">
          <h2 id={title} className="nt-goal-sheet-title">
            {words.text("cognitive.goal")}
          </h2>
          <p id={sub} className="nt-goal-sheet-sub">
            {words.text("cognitive.sheet-sub")}
          </p>
        </div>
        <IconButton value="close" className="nt-goal-sheet-close" onClick={leave} />
      </div>
      <div className="nt-goal-sheet-body">
        <div className="nt-goal-sheet-main">
          <section className="nt-goal-sub" aria-labelledby={inGoal}>
            <div className="nt-goal-sub-row">
              <h3 id={inGoal} ref={inGoalHeading} tabIndex={-1} className="nt-goal-sub-title">
                {words.text("cognitive.sheet-count", { count: draft.length })}
              </h3>
              <span className="nt-goal-clear-phone">{removeGoal}</span>
            </div>
            {views.length === 0 ? (
              <p className="nt-goal-empty">{words.text("cognitive.sheet-empty")}</p>
            ) : (
              <ol className="nt-goal-items">{views.map(row)}</ol>
            )}
          </section>
          <section className="nt-goal-sub" aria-labelledby={areasTitle}>
            <h3 id={areasTitle} className="nt-goal-sub-title">
              {words.text("cognitive.sheet-areas")}
            </h3>
            <div className="nt-goal-tgls">
              {areas.map((area, index) => {
                const at = draft.findIndex(
                  (each) => itemKey(each) === itemKey(areaItem(area.code)),
                );
                const on = at >= 0;
                const name = areaTitle(area.code, language);
                const share =
                  area.graded === 0 ? 0 : Math.round((area.mastered / area.graded) * 100);
                // The initial or number lies over the button, not in it: no word of its name.
                return (
                  <div key={area.code} className="nt-goal-tgl-at">
                    <button
                      type="button"
                      className="nt-goal-tgl"
                      aria-pressed={on}
                      disabled={!on && full}
                      onClick={() => toggle(area.code)}
                    >
                      <span className="nt-goal-tgl-w">
                        <span className="nt-goal-tgl-n">
                          {name}
                          <span className="nt-hidden-label">
                            {on ? `, ${words.text("cognitive.goal-item", { n: at + 1 })},` : ","}
                          </span>
                        </span>
                        <span className="nt-goal-tgl-m">
                          <span className="nt-goal-tgl-bar" aria-hidden="true">
                            <span style={{ inlineSize: `${share}%` }} />
                          </span>
                          <span>
                            {words.text("cognitive.goal-of", {
                              mastered: area.mastered,
                              graded: area.graded,
                            })}
                            <span className="nt-hidden-label">
                              {" "}
                              {words.text("cognitive.area-mastered")}
                            </span>
                          </span>
                        </span>
                      </span>
                    </button>
                    <span className="nt-goal-tgl-k" aria-hidden="true">
                      {on ? at + 1 : titles[index]}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="nt-goal-sub">
            <label htmlFor={searchId} className="nt-goal-sub-title">
              {words.text("cognitive.sheet-search")}
            </label>
            <input
              id={searchId}
              className="nt-goal-search"
              type="search"
              value={typed}
              placeholder={words.text("cognitive.sheet-search-hint")}
              autoComplete="off"
              onChange={(event) => setTyped(event.target.value)}
            />
            <p className="nt-goal-res-title" role="status">
              {words.text(
                found === undefined ? "cognitive.found-examples" : `cognitive.found-${found.found}`,
              )}
            </p>
            <ul className="nt-goal-res">
              {shownOffers.map(({ skill, steps }) => (
                <li key={skill.skill} className="nt-goal-offer">
                  <i
                    className="nt-cell nt-goal-offer-sw"
                    data-state={skill.status}
                    aria-hidden="true"
                  />
                  <span className="nt-goal-offer-w">
                    <span className="nt-goal-offer-n">{skill.title}</span>{" "}
                    <span className="nt-goal-offer-sub">
                      {words.text("cognitive.offer", {
                        area: areaTitle(skill.area, language),
                        how: words.text("cognitive.steps-to", { count: steps }),
                      })}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="nt-goal-add"
                    disabled={full}
                    aria-label={words.text("cognitive.add-label", { skill: skill.title })}
                    onClick={() => {
                      if (!full) change([...draft, skillItem(skill.skill)]);
                    }}
                  >
                    <span>
                      <GoalStar className="nt-goal-add-star" />
                      {words.text("cognitive.add")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="nt-goal-preview" aria-labelledby={previewId}>
          <h3 id={previewId} className="nt-goal-preview-title">
            {words.text("cognitive.preview")}
          </h3>
          <p className="nt-goal-preview-sub">{words.text("cognitive.preview-sub")}</p>
          {previewBody}
        </section>
      </div>
      <div className="nt-goal-sheet-foot">
        {failure === undefined ? null : (
          <p role="alert" className="nt-error nt-goal-save-failed">
            {words.text("cognitive.goal-failed")}. {failureText(failure, words)}
          </p>
        )}
        <span className="nt-goal-clear-wide">{removeGoal}</span>
        <button type="button" className="nt-goal-cancel" onClick={leave}>
          {words.text("common.cancel")}
        </button>
        <button
          type="button"
          className="nt-goal-save"
          aria-disabled={saving ? true : undefined}
          onClick={save}
        >
          {words.text("adults.save")}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
