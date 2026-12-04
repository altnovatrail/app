// The cognitive map, a place of the row of places, as the mockup's `cog`: every skill of the
// learner's modules by areas, for the learner of the profile, in the language of the learner's
// screens. Its heading, "Cognitive map", has under it the line of counts — "m of n mastered", "+N
// this month" where the answer gives the start of the month, and "k due for review" where any is
// due —, the same counts skill-map's mosaic draws, and beside it the tabs Skills, Progress and
// Portrait, Next (NextButton.tsx) — on the phone the goal card's last row —, and "?", the legend in
// a pop-over. Progress (ProgressTab.tsx) and Portrait (PortraitTab.tsx) open once the map is read,
// and the panel of each stands from its first opening, hidden while another tab is shown, till the
// profile changes: a profile shown, a new one or one come back to, opens on Skills. The
// tab Skills is <novatrail-skill-mosaic> of skill-map, its areas' headings at level 2, and under it
// the key of the cells' marks; a module connected that is not on the map is not named. Under
// Portrait's indicators the tutor's letter stands for its adult reader alone, the learner of a
// profile of the category `adult`, its chips opening Skills, its "★ Add to goal" the star of its
// skill's window, and its "Review N skills" the window of the skill due the longest. A skill's
// window opens in the mosaic; its Practise makes the skill its module's task
// skill and asks the next task of that module, as the module's skill map does, after a warning
// where an attempt is open outside a lesson, which the choice closes; Next's Start asks the
// engine's choice across all the modules after the same warning, its press taken at once as
// Practise's, and a task either begins leads Back to the map. The preview of the goal, Next's,
// is asked once the map is drawn and again only when the goal changes. The goal for the tutor stands
// over the map, its bar, and is drawn over the cells as the profile has it; in the owner's profile
// Change opens the goal's sheet, and a skill's window has its star: "Make it the goal" and "Remove
// from the goal" set the goal at once — the press taken at once, as Practise's, the window giving
// way to the wait of the task's opening, "Saving the goal…", and back once the goal is set —, and
// with a goal full "The goal is full — change" opens the sheet, its search on the skill. A star
// that did not go through says so over the map, with Try again. While the map is read, the areas' shapes; a
// failure, with Try again, in their place; with no module to show, a card that leads to Subjects,
// "No subjects yet" or, where some are connected, "No skills on the map yet".
import "./jsx.ts";
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { EngineChoice, GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { NovatrailSkillMosaic, SkillGoalEvent } from "@altnovatrail/skill-map/mosaic";
import { type MosaicCounts, mosaicCounts } from "@altnovatrail/skill-map/mosaic-counts";
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure } from "../api/failure.ts";
import { outcomeOf } from "../api/outcome.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText, outcomeText } from "../api/words.ts";
import { useNarrow } from "../app/narrow.ts";
import { PopOver } from "../app/PopOver.tsx";
import { COGNITIVE_MAP, navigate, type Route, redirect, SUBJECTS } from "../app/router.ts";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { CloseAttemptDialog } from "../next/CloseAttemptDialog.tsx";
import { givenOf } from "../next/choice.ts";
import { attemptGoalOf } from "../next/origin.ts";
import { useEngine } from "../next/useEngine.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import type { Device } from "../storage/device.ts";
import { Cell } from "../subjects/SkillCells.tsx";
import { MARKS, STATES } from "../subjects/states.ts";
import { useAttempt } from "../task/AttemptContext.tsx";
import { GoalBar, type NextRow, STAR } from "./GoalBar.tsx";
import { GoalSheet } from "./GoalSheet.tsx";
import {
  GOAL_ITEMS,
  goalTakes,
  itemKey,
  itemViews,
  longestDue,
  type MapSkill,
  mapSkills,
  offers,
  skillItem,
} from "./goal.ts";
import { NextButton } from "./NextButton.tsx";
import type { LetterGoal } from "./PortraitLetter.tsx";
import { PortraitTab } from "./PortraitTab.tsx";
import { moduleTitle, previewTitle } from "./PreviewList.tsx";
import { ProgressTab } from "./ProgressTab.tsx";
import { type CognitiveMap, readCognitiveMap } from "./read.ts";
import { type Preview, usePreview } from "./usePreview.ts";

/** What a press asks the engine for: a task of a skill's module on it, or one across all the modules. */
type Target = { readonly skill: string } | { readonly across: true };

/** The tabs of the map. */
const TABS = ["skills", "progress", "portrait"] as const;

/** A tab: its panel shows. */
type Tab = (typeof TABS)[number];

/** A tab's own ID and its panel's, each tab with its own. */
interface TabIds {
  readonly tab: string;
  readonly panel: string;
}

/** The line of counts under the heading: mastered, the month's gain where known, those due. */
function Counts({ counts }: { readonly counts: MosaicCounts }) {
  const { words } = useLanguage();
  const parts = [
    words.text("cognitive.mastered", { mastered: counts.mastered, graded: counts.graded }),
    ...(counts.gain === null ? [] : [words.text("cognitive.gain", { count: counts.gain })]),
    ...(counts.due > 0 ? [words.text("cognitive.due", { count: counts.due })] : []),
  ];
  return <>{parts.join(" · ")}</>;
}

/**
 * The tabs, a tab list whose arrows move the focus among them and whose Enter or tap shows one, the
 * one shown selected and in the order of Tab. While the map is read, Progress and Portrait, drawn
 * from it, take no press.
 */
function Tabs({
  ids,
  shown,
  opened,
  busy,
  onShow,
}: {
  readonly ids: Readonly<Record<Tab, TabIds>>;
  readonly shown: Tab;
  /** The tabs whose panel stands, hidden or not: a tab controls its panel only once it does. */
  readonly opened: readonly Tab[];
  /** The map is read: Progress and Portrait, drawn from it, wait; Skills shows the shapes meanwhile. */
  readonly busy: boolean;
  readonly onShow: (tab: Tab) => void;
}) {
  const { words } = useLanguage();
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const tabs = [...(list.current?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])];
    const at = tabs.indexOf(document.activeElement as HTMLElement);
    // Right and left go the way the line reads.
    const ahead = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const steps: Readonly<Record<string, number>> = {
      ArrowRight: ahead,
      ArrowLeft: -ahead,
      ArrowDown: 1,
      ArrowUp: -1,
    };
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else {
      const step = steps[event.key];
      if (step === undefined) return;
      next = (at + step + tabs.length) % tabs.length;
    }
    event.preventDefault();
    tabs[next]?.focus();
  };
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={words.text("cognitive.tabs")}
      className="nt-cog-tabs"
    >
      {TABS.map((name) => {
        const waits = busy && name !== "skills" && name !== shown;
        return (
          <button
            key={name}
            id={ids[name].tab}
            type="button"
            role="tab"
            className="nt-cog-tab"
            onKeyDown={move}
            aria-selected={name === shown ? "true" : "false"}
            aria-controls={opened.includes(name) ? ids[name].panel : undefined}
            aria-disabled={waits ? "true" : undefined}
            tabIndex={name === shown ? 0 : -1}
            onClick={waits ? undefined : () => onShow(name)}
          >
            <span className="nt-cog-tab-face">{words.text(`cognitive.tab-${name}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * A mark of the key and the legend, as the mosaic draws it: a skill's cell, the gap before a tier,
 * an area in the goal by its number, a skill in the goal by its star, the ring of the path to the
 * goal, an anchor skill's diamond.
 */
function KeyCell({ mark }: { readonly mark: string }) {
  let drawn: ReactNode = <i className="nt-cog-dot" />;
  if (mark === "skill") drawn = <Cell status="mastered" />;
  else if (mark === "gap") drawn = [0, 1, 2].map((n) => <i key={n} className="nt-cog-dot" />);
  else if (mark === "goal-skill") {
    drawn = (
      <i className="nt-cog-dot">
        <svg className="nt-cog-star" viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR} />
        </svg>
      </i>
    );
  }
  return (
    // A drawing, its star past its corner as the mosaic's cell has it: nothing in it to cut.
    <span className="nt-cog-mark nt-deco" data-mark={mark} aria-hidden="true">
      {drawn}
    </span>
  );
}

/** The marks of the goal and the anchor skill, then the gap of a tier: the legend's last rows. */
const MARK_ROWS = ["goal-area", "goal-skill", "path", "anchor", "gap"] as const;

/**
 * "?" and the legend it opens: the states, a skill that needs the tutor and one not assessed only
 * where the map has one, the rubric's mark, then the marks of the goal, the anchor skill and the
 * gap of a tier.
 */
function Legend({
  noTasks,
  notAssessed,
}: {
  readonly noTasks: boolean;
  readonly notAssessed: boolean;
}) {
  const { words } = useLanguage();
  const name = words.text("cognitive.legend");
  const open = words.text("cognitive.legend-open");
  const states = [
    ...STATES.filter((status) => status !== "no-tasks" || noTasks),
    ...MARKS.filter((status) => status !== "not-assessed" || notAssessed),
  ];
  return (
    <PopOver
      label={name}
      buttonLabel={open}
      caption={<span aria-hidden="true">?</span>}
      tip={{ words: open, needed: () => true }}
      className="nt-cog-q"
      popClassName="nt-cog-legend"
    >
      <h2 className="nt-cog-legend-title">{name}</h2>
      <ul className="nt-cog-legend-rows">
        {states.map((status) => (
          <li key={status} className="nt-cog-legend-row">
            <span className="nt-cell-sw" aria-hidden="true">
              <Cell status={status} />
            </span>
            <span>
              {words.text(`skill-state.${status}`)}
              {status === "no-tasks" ? (
                <span className="nt-cog-legend-sub">{words.text("home.dots-no-tasks")}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      <ul className="nt-cog-legend-rows nt-cog-legend-marks">
        {MARK_ROWS.map((mark) => (
          <li key={mark} className="nt-cog-legend-row">
            <KeyCell mark={mark} />
            <span>{words.text(`cognitive.legend-${mark}`)}</span>
          </li>
        ))}
      </ul>
    </PopOver>
  );
}

/** The key under the map: the marks of the cells, a word each; and why a skill needs the tutor. */
function Key({ noTasks }: { readonly noTasks: boolean }) {
  const { words } = useLanguage();
  return (
    <ul className="nt-cog-key" aria-label={words.text("cognitive.key")}>
      {(["skill", "gap", "goal-area", "goal-skill", "path", "anchor"] as const).map((mark) => (
        <li key={mark} className="nt-cog-key-item">
          <KeyCell mark={mark} />
          {words.text(`cognitive.key-${mark}`)}
        </li>
      ))}
      {noTasks ? (
        <li className="nt-cog-key-item nt-cog-key-why">
          <span className="nt-cell-sw" aria-hidden="true">
            <Cell status="no-tasks" />
          </span>
          {words.text("home.dots-no-tasks")}
        </li>
      ) : null}
    </ul>
  );
}

/** The cells of the areas' shapes while the map is read, a gap before each tier after the first. */
const LOADING_AREAS: readonly (readonly number[])[] = [
  [3, 4, 3, 2],
  [4, 3, 2],
  [2, 4, 3, 1],
  [3, 3, 4],
  [4, 2, 3],
  [2, 3, 3, 2],
];

/** The six areas' cards while the map is read: each its initial, name, count, bar and cells. */
function AreasLoading() {
  return (
    <Loading className="nt-cog-areas">
      {LOADING_AREAS.map((tiers, area) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the shapes never move.
        <div key={area} className="nt-cog-area">
          <div className="nt-cog-area-head">
            <Sk className="nt-cog-sk-ini" height="var(--nt-cog-ini)" />
            <span className="nt-cog-sk-name">
              <Sk width={`${55 + ((area * 13) % 30)}%`} height="0.9375rem" />
            </span>
            <Sk width="6rem" height="0.75rem" />
          </div>
          <Sk width="100%" height="var(--nt-cog-bar)" radius="0.1875rem" />
          <div className="nt-cog-cells">
            {tiers.flatMap((count, tier) =>
              Array.from({ length: count }, (_, n) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: the shapes never move.
                  key={`${tier}-${n}`}
                  className="nt-cog-cell"
                  data-gap={tier > 0 && n === 0 ? "" : undefined}
                >
                  <Sk className="nt-cog-sk-cell" height="var(--nt-cog-sq)" />
                </span>
              )),
            )}
          </div>
        </div>
      ))}
    </Loading>
  );
}

/**
 * The map of a profile with nothing to show: no module connected, or none of those connected on
 * it, which it does not name.
 */
function Empty({ connected }: { readonly connected: boolean }) {
  const { words } = useLanguage();
  const title = useId();
  return (
    <section className="nt-cog-empty" aria-labelledby={title}>
      <span className="nt-cog-empty-icon" aria-hidden="true">
        <svg
          className="nt-cog-empty-svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="4" y="4" width="7" height="7" rx="2" strokeLinejoin="round" />
          <rect x="13" y="4" width="7" height="7" rx="2" strokeLinejoin="round" />
          <rect x="4" y="13" width="7" height="7" rx="2" strokeLinejoin="round" />
          <path d="M16.5 13.5v6M13.5 16.5h6" strokeLinecap="round" />
        </svg>
      </span>
      <h2 id={title} className="nt-cog-empty-title">
        {words.text(connected ? "cognitive.none-title" : "cognitive.empty-title")}
      </h2>
      <p className="nt-cog-empty-text">
        {words.text(connected ? "cognitive.none-text" : "cognitive.empty-text")}
      </p>
      <button type="button" className="nt-cog-open" onClick={() => navigate(SUBJECTS)}>
        {words.text("cognitive.empty-open")}
      </button>
    </section>
  );
}

/** The first skill toward the goal, as the phone card's Next names it, by the preview. */
function nextRow(
  goal: readonly GoalItem[],
  preview: Preview,
  shown: CognitiveMap,
  skills: ReadonlyMap<string, MapSkill>,
): NextRow {
  if (goal.length === 0) return { status: "even" };
  if (preview.status === "failed") return { status: "failed" };
  if (preview.status === "loading") return { status: "loading" };
  const first = preview.skills[0];
  if (first === undefined) return { status: "even" };
  return {
    status: "skill",
    title: previewTitle(shown, skills, first.skill, first.moduleId),
    item: first.goalItem,
    module: moduleTitle(shown, first.moduleId),
  };
}

/** Whether the map has a skill whose tasks the profile is given none of. */
function anyNoTasks(read: CognitiveMap): boolean {
  return read.map.modules.some((module) => module.skills.some((skill) => skill.noTasks));
}

export interface CognitiveMapScreenProps {
  readonly profileId: string;
  /** The goal for the tutor as the profile holds it, drawn over the cells. */
  readonly goal: readonly GoalItem[];
  /** Whether the profile is the account owner's, whose goal its learner sets: Change and the star. */
  readonly owner?: boolean;
  /** api set the goal: the profile it answered with, for the session. */
  readonly onSaved?: ((profile: Profile) => void) | undefined;
  /** The device, whose database an attempt closed goes from; none in a screen's own test. */
  readonly device?: Device | undefined;
  /** Whether the profile's learner reads the tutor's letter on Portrait: an adult's own profile. */
  readonly letter?: boolean;
}

/** The map as read, and the choice of a skill to practise from its window. */
export function CognitiveMapScreen({
  profileId,
  goal: held,
  owner = false,
  onSaved,
  device,
  letter = false,
}: CognitiveMapScreenProps) {
  const api = useApi();
  const { language, words } = useLanguage();
  const { views } = usePackages();
  const read = useRequest(
    useCallback((api: Api) => readCognitiveMap(api, views, profileId), [views, profileId]),
  );
  const ids: Readonly<Record<Tab, TabIds>> = {
    skills: { tab: useId(), panel: useId() },
    progress: { tab: useId(), panel: useId() },
    portrait: { tab: useId(), panel: useId() },
  };
  const [tabShown, setTabShown] = useState<Tab>("skills");
  // The tabs opened: the panel of each stands from then on, hidden while another is shown, so that
  // what it read — the history and the week chosen, the indicators — is kept.
  const [openedTabs, setOpenedTabs] = useState<readonly Tab[]>([]);
  const open = useAttempt()?.attemptId;
  const { choose, act } = useEngine(profileId, device);
  const opening = useTaskOpening();
  const [asking, setAsking] = useState<Target | undefined>(undefined);
  // A choice under way, set at the press itself, so that a second press before the next render
  // starts none.
  const running = useRef(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  const [nothing, setNothing] = useState<EngineChoice | undefined>(undefined);
  // Another profile forgets the tabs and what a press said, and so does coming back to one: a
  // profile left and shown again opens on Skills, its tabs read anew.
  const [stateOf, setStateOf] = useState(profileId);
  if (stateOf !== profileId) {
    setStateOf(profileId);
    setTabShown("skills");
    setOpenedTabs([]);
    setAsking(undefined);
    setFailure(undefined);
    setNothing(undefined);
  }

  // The goal this screen set, until the session gives the profile it answered with.
  const [own, setOwn] = useState<{
    readonly over: readonly GoalItem[];
    readonly goal: readonly GoalItem[];
  }>();
  const goal = own !== undefined && own.over === held ? own.goal : held;
  const [sheet, setSheet] = useState<
    { readonly query: string; readonly fromWindow?: boolean } | undefined
  >(undefined);
  // A star that did not go through, said over the map while the goal it would have changed stands.
  const [goalFailure, setGoalFailure] = useState<
    | {
        readonly over: readonly GoalItem[];
        readonly failure: Failure;
        readonly retry: () => void;
      }
    | undefined
  >(undefined);
  const [starring, setStarring] = useState(false);
  const settingGoal = useRef(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const narrow = useNarrow();

  const shown = read.status === "done" ? read.value : undefined;
  // The skill whose window is open, with the read it was chosen on: a new read lets it go, as its
  // cell may be gone. Held so, not let go by an effect, which may run after a tap on the map just
  // drawn and leave the element a window the screen does not know of, and then cannot close.
  const [selection, setSelection] = useState<{
    readonly on: CognitiveMap | undefined;
    readonly skill: string | null;
  }>({ on: undefined, skill: null });
  const selected = selection.on === shown ? selection.skill : null;
  const mosaic = useRef<NovatrailSkillMosaic>(null);
  const setSelected = useCallback(
    (next: string | null | ((now: string | null) => string | null)) =>
      setSelection((was) => {
        const now = was.on === shown ? was.skill : null;
        return { on: shown, skill: typeof next === "function" ? next(now) : next };
      }),
    [shown],
  );
  // The element opens a window on its own tap, and React sets the property only when its own value
  // changes: a tap and a close drawn in one pass, or a close and the window back, would leave the
  // element on its own. After every drawing it is told the selection.
  useLayoutEffect(() => {
    const element = mosaic.current;
    if (element !== null && element.selected !== selected) element.selected = selected;
  });
  // The time the counts are of: the read's, so that a render does not move "due for review".
  const drawn = useMemo(() => {
    if (shown === undefined) return undefined;
    const now = new Date();
    const counts = mosaicCounts(shown.modules, shown.map, goal, now);
    const skills = mapSkills(shown, now);
    return { now, counts, skills, views: itemViews(goal, counts, skills) };
  }, [shown, goal]);
  const counts = drawn?.counts;
  const sheetOpen = sheet !== undefined;
  const taken = useMemo(
    () =>
      shown === undefined || drawn === undefined || !sheetOpen
        ? []
        : offers(shown, drawn.skills, drawn.now),
    [shown, drawn, sheetOpen],
  );
  // The first skills toward the goal, Next's and the phone card's last row: the learner's own
  // preview, asked once the map is drawn and again only when the goal changes.
  const preview = usePreview({
    profileId,
    action: Action.LEARNING,
    goal,
    draft: false,
    delay: 0,
    enabled: shown !== undefined && shown.modules.length > 0,
  });
  const next: NextRow =
    shown === undefined || drawn === undefined
      ? { status: "loading" }
      : nextRow(goal, preview, shown, drawn.skills);

  const setGoal = useCallback(
    (items: readonly GoalItem[], reopen?: string) => {
      if (settingGoal.current) return;
      settingGoal.current = true;
      setStarring(true);
      setGoalFailure(undefined);
      // The press is taken at once, as Practise's: the window gives way to the wait, and comes back
      // on its skill once the goal is set.
      setSelected(null);
      const wait = opening.begin(COGNITIVE_MAP.screen, { words: "cognitive.goal-saving" });
      const over = held;
      api.account
        .setGoal({ profileId, goal: { items: [...items] } })
        .then(
          (answer) => {
            setOwn({ over, goal: answer.profile?.goal?.items ?? items });
            if (answer.profile !== undefined) onSaved?.(answer.profile);
            // Unless another window was opened since, by the keyboard, which the cover does not stop.
            if (reopen !== undefined) setSelected((now) => now ?? reopen);
          },
          (reason: unknown) => {
            setGoalFailure({
              over: goal,
              failure: parseFailure(reason),
              retry: () => setGoal(items, reopen),
            });
          },
        )
        .finally(() => {
          settingGoal.current = false;
          setStarring(false);
          opening.end(wait);
        });
    },
    [api, profileId, held, goal, onSaved, opening, setSelected],
  );

  // A star: the skill into the goal, out of it, or the sheet on it where the goal is full — from a
  // skill's window, which comes back once the goal is set, or from the letter.
  const star = (skill: string, action: "add" | "remove" | "change", fromWindow: boolean) => {
    if (action === "change") {
      setSelected(null);
      setSheet({ query: drawn?.skills.get(skill)?.title ?? "", fromWindow });
      return;
    }
    const item = skillItem(skill);
    setGoal(
      action === "add" ? [...goal, item] : goal.filter((each) => itemKey(each) !== itemKey(item)),
      fromWindow ? skill : undefined,
    );
  };
  const starred = (event: SkillGoalEvent) => star(event.detail.skill, event.detail.action, true);

  // The letter's goal action on a skill, as the skill's window has its star: for the owner alone,
  // a skill in the goal by its number, else one the goal takes as a new item.
  const letterGoal = (skill: string): LetterGoal | undefined => {
    if (!owner) return undefined;
    const key = itemKey(skillItem(skill));
    const at = goal.findIndex((item) => itemKey(item) === key);
    if (at >= 0) return { kind: "in", place: at + 1 };
    const status = drawn?.skills.get(skill)?.status;
    if (status === undefined || !goalTakes(status)) return undefined;
    return goal.length >= GOAL_ITEMS ? { kind: "full" } : { kind: "open" };
  };

  // The words of a star that failed take the focus its window held, at Try again.
  const failedStar = goalFailure !== undefined && goalFailure.over === goal;
  useEffect(() => {
    if (failedStar) retryButton.current?.focus();
  }, [failedStar]);

  const titleOf = useCallback((skill: string) => drawn?.skills.get(skill)?.title, [drawn]);
  const dueLongest = useMemo(
    () =>
      shown === undefined || drawn === undefined ? undefined : longestDue(shown, drawn.skills),
    [shown, drawn],
  );
  // Progress and Portrait stand once opened and the map is drawn; till then Skills is the tab shown.
  const ready = (name: Tab) =>
    openedTabs.includes(name) && shown !== undefined && drawn !== undefined;
  const progressReady = ready("progress");
  const portraitReady = ready("portrait");
  const opened: readonly Tab[] = TABS.filter((name) => name === "skills" || ready(name));
  const tab: Tab = tabShown !== "skills" && ready(tabShown) ? tabShown : "skills";
  const showTab = useCallback(
    (next: Tab) => {
      setSelected(null);
      setTabShown(next);
      if (next !== "skills") {
        setOpenedTabs((was) => (was.includes(next) ? was : [...was, next]));
      }
    },
    [setSelected],
  );
  const run = useCallback(
    (target: Target) => {
      // The skill's full ID begins with its module's; of two modules that could be, the longer.
      const moduleId =
        "skill" in target
          ? shown?.modules
              .map((module) => module.manifest.id)
              .filter((id) => target.skill.startsWith(`${id}/`))
              .sort((a, b) => b.length - a.length)[0]
          : "";
      if (moduleId === undefined || running.current) return;
      running.current = true;
      setFailure(undefined);
      setNothing(undefined);
      // The press is taken at once: the clear cover, then the wait for the task, till its sheet; its
      // words are the only ones said of it.
      opening.begin();
      // The attempt open now is the one the choice closes, whatever happens to the screen meanwhile.
      const leaving = open;
      void (async () => {
        try {
          if ("skill" in target) {
            await api.module.setTaskSkill({ profileId, moduleId, skill: target.skill });
          }
          const given = await choose(moduleId, leaving);
          if (given === undefined) return opening.end();
          if (givenOf(given) === "nothing") {
            opening.end();
            setNothing(given);
            return;
          }
          const goalOf = attemptGoalOf(given.goalItem, titleOf);
          await act(given, undefined, {
            map: true,
            ...("skill" in target ? {} : { across: true }),
            ...(goalOf === undefined ? {} : { goal: goalOf }),
          });
        } catch (reason) {
          opening.end();
          setFailure(parseFailure(reason));
        }
      })().finally(() => {
        running.current = false;
      });
    },
    [shown, open, choose, act, api, profileId, opening, titleOf],
  );

  // While the warning asks, the skill's window stays open under it, so that Cancel gives the focus
  // back to its Practise; Next's pop-over has closed, and Cancel gives it back to Next.
  const chosen = useCallback(
    (target: Target) => {
      if (running.current) return;
      if (open !== undefined) {
        setAsking(target);
        return;
      }
      setSelected(null);
      run(target);
    },
    [open, run, setSelected],
  );

  const some = shown === undefined || shown.modules.length > 0;
  // The tabs control the panel, and stand only beside it: not over an empty map nor a failure.
  const panelShown = some && read.status !== "failed";
  const noTasks = shown !== undefined && anyNoTasks(shown);
  const outcome = nothing === undefined ? undefined : outcomeOf(nothing.outcome);
  const status = [
    nothing === undefined ? "" : words.text("next.nothing"),
    outcome === undefined ? "" : outcomeText(outcome, words),
  ]
    .filter((sentence) => sentence !== "")
    .join(". ");

  // Next: on the phone the goal card's row, else a button of the head.
  const nextButton = (row: NextRow | undefined) => (
    <NextButton
      row={row}
      shown={
        shown === undefined || drawn === undefined
          ? undefined
          : { read: shown, skills: drawn.skills, views: drawn.views }
      }
      goal={goal}
      preview={preview}
      editable={owner}
      onStart={() => chosen({ across: true })}
      onSetGoal={() => {
        setSelected(null);
        setSheet({ query: "" });
      }}
      onPick={(skill) => {
        // The skill's window opens on the map: from another tab, Skills is shown first.
        showTab("skills");
        setSelected(skill);
      }}
    />
  );

  return (
    <Screen
      title={words.text("nav.cognitive")}
      layout="reference"
      under={
        // Kept, empty, over an empty map too: the head stays as high, and the card where it was.
        <p className="nt-cog-sum">
          {!some ? null : counts === undefined ? (
            read.status === "loading" ? (
              <Sk className="nt-cog-sk-sum" height="0.8125rem" />
            ) : null
          ) : (
            <Counts counts={counts} />
          )}
        </p>
      }
      beside={
        panelShown ? (
          <div className="nt-cog-ctrls">
            <Tabs
              ids={ids}
              shown={tab}
              opened={opened}
              busy={shown === undefined}
              onShow={showTab}
            />
            {narrow ? null : nextButton(undefined)}
            <Legend noTasks={noTasks} notAssessed={(counts?.notAssessed ?? 0) > 0} />
          </div>
        ) : undefined
      }
    >
      {read.status === "failed" ? (
        <ReadFailure failure={read.failure} onRetry={read.retry} />
      ) : null}
      {shown !== undefined && !some ? <Empty connected={shown.connected} /> : null}
      {panelShown ? (
        <GoalBar
          views={drawn?.views}
          editable={owner}
          open={sheetOpen}
          busy={starring}
          buttonRef={changeButton}
          onEdit={() => {
            setSelected(null);
            setSheet({ query: "" });
          }}
          next={narrow ? nextButton(next) : undefined}
        />
      ) : null}
      {panelShown && failedStar ? (
        <div className="nt-field nt-cog-goal-failed">
          <p role="alert" className="nt-error">
            {words.text("cognitive.goal-failed")}. {failureText(goalFailure.failure, words)}
          </p>
          <button ref={retryButton} type="button" onClick={goalFailure.retry}>
            {words.text("boot.retry")}
          </button>
        </div>
      ) : null}
      {panelShown ? (
        <div
          id={ids.skills.panel}
          role="tabpanel"
          aria-labelledby={ids.skills.tab}
          className="nt-cog-panel"
          hidden={tab !== "skills"}
        >
          {/* The strings have no full stop of their own: two in one line are two sentences. */}
          <p role="status" className="nt-hint nt-cog-status">
            {status}
          </p>
          {failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(failure, words)}
            </p>
          )}
          {shown === undefined ? (
            <AreasLoading />
          ) : (
            <novatrail-skill-mosaic
              ref={mosaic}
              lang={language}
              heading-level="2"
              modules={shown.modules}
              cognitiveMap={shown.map}
              goal={goal}
              selected={selected}
              {...(owner ? { "goal-edit": "open" as const } : {})}
              onskillselect={(event) => setSelected(event.detail.skill)}
              onskillchoose={(event) => chosen({ skill: event.detail.skill })}
              onskillgoal={starred}
            />
          )}
          <Key noTasks={noTasks} />
        </div>
      ) : null}
      {panelShown && progressReady && shown !== undefined && drawn !== undefined ? (
        <div
          id={ids.progress.panel}
          role="tabpanel"
          aria-labelledby={ids.progress.tab}
          className="nt-cog-panel"
          hidden={tab !== "progress"}
        >
          <ProgressTab
            profileId={profileId}
            goal={goal}
            map={shown}
            areas={drawn.counts.areas}
            titleOf={titleOf}
            shown={tab === "progress"}
            onSkills={() => {
              showTab("skills");
              document.getElementById(ids.skills.tab)?.focus();
            }}
          />
        </div>
      ) : null}
      {panelShown && portraitReady && shown !== undefined && drawn !== undefined ? (
        <div
          id={ids.portrait.panel}
          role="tabpanel"
          aria-labelledby={ids.portrait.tab}
          className="nt-cog-panel"
          hidden={tab !== "portrait"}
        >
          <PortraitTab
            profileId={profileId}
            graded={drawn.counts.graded}
            letter={
              letter
                ? {
                    profileId,
                    statusOf: (skill) => drawn.skills.get(skill)?.status,
                    titleOf,
                    due: drawn.counts.due,
                    // A chip opens Skills: a skill's with its window, an area's with the tab focused.
                    onSkill: (skill) => {
                      showTab("skills");
                      setSelected(skill);
                    },
                    onSkills: () => {
                      showTab("skills");
                      document.getElementById(ids.skills.tab)?.focus();
                    },
                    goalOf: letterGoal,
                    onGoal: (skill, now) =>
                      star(
                        skill,
                        now.kind === "in" ? "remove" : now.kind === "full" ? "change" : "add",
                        false,
                      ),
                    // Next gives no review, which comes in its own time: Review opens the skill
                    // due the longest, whose window offers it.
                    onReview: () => {
                      showTab("skills");
                      if (dueLongest === undefined) {
                        document.getElementById(ids.skills.tab)?.focus();
                      } else setSelected(dueLongest);
                    },
                    reviewWindow: dueLongest !== undefined,
                  }
                : undefined
            }
          />
        </div>
      ) : null}
      {sheet !== undefined && shown !== undefined && drawn !== undefined ? (
        <GoalSheet
          profileId={profileId}
          read={shown}
          goal={goal}
          skills={drawn.skills}
          offers={taken}
          areas={drawn.counts.areas}
          now={drawn.now}
          query={sheet.query}
          onClose={() => setSheet(undefined)}
          onSaved={(saved, profile) => {
            setGoalFailure(undefined);
            setOwn({ over: held, goal: profile?.goal?.items ?? saved });
            if (profile !== undefined) onSaved?.(profile);
          }}
          back={changeButton}
          openerGone={sheet.fromWindow === true}
        />
      ) : null}
      {asking === undefined ? null : (
        <CloseAttemptDialog
          onStart={() => {
            setAsking(undefined);
            setSelected(null);
            run(asking);
          }}
          onCancel={() => setAsking(undefined)}
        />
      )}
    </Screen>
  );
}

/** The cognitive map, by the route; a route of more parts goes to the map's own in place. */
export function CognitiveMapRoute({
  route,
  learner,
  device,
}: {
  readonly route: Route;
  readonly learner: Profile;
  readonly device?: Device;
}) {
  const extra = route.parts.length > 0;
  const session = useLearner();
  useEffect(() => {
    if (extra) redirect(COGNITIVE_MAP);
  }, [extra]);
  if (extra) return null;
  return (
    <CognitiveMapScreen
      profileId={learner.profileId}
      goal={learner.goal?.items ?? NO_GOAL}
      owner={learner.owner}
      onSaved={session?.onSaved}
      device={device}
      letter={learner.ageCategory === "adult"}
    />
  );
}

/** The goal of a profile with none: one array, so that the counts are not worked out anew. */
const NO_GOAL: readonly GoalItem[] = [];
