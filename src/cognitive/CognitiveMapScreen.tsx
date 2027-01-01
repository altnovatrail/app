// The cognitive map, a place of the row of places, as the mockup's `cog`: the learner's abilities
// and skills across the modules connected, for the learner of the profile, in the language of the
// learner's screens. Its heading, "Cognitive map", has under it a line of counts, and beside it the
// tabs Skills, Progress and Portrait, Next (NextButton.tsx) — on the phone the goal card's last
// row —, and "?", the legend of the tab shown in a pop-over. On Skills the line counts the
// abilities, the modules chosen, their tasks and the skills mastered, and the tab is the profile of
// abilities (AbilityProfile.tsx), read beside the map: a row per ability, its window, its skills'
// sheet, and the filter of modules, which asks api for nothing and is kept on the device for the
// profile; on Progress and Portrait the line counts the skills — "m of n mastered", "+N this month"
// where the answer gives the start of the month, "k due for review" where any is due — and the
// legend names the skills' states. Progress (ProgressTab.tsx) and Portrait (PortraitTab.tsx) open
// once the map is read, and the panel of each stands from its first opening, hidden while another
// tab is shown, till the profile changes: a profile shown, a new one or one come back to, opens on
// Skills. Under Portrait's indicators the tutor's letter stands : its chips open Skills on the window of their
// ability where the profile shows it, and its "Review N skills" makes the skill due the longest its module's task skill and asks the
// next task of that module, as the module's skill map does, after a warning where an attempt is
// open outside a lesson, which the choice closes; Next's Start asks the engine's choice across all
// the modules after the same warning, its press taken at once, and a task either begins leads Back
// to the map. The preview of the goal, Next's, is asked once the map is drawn and again only when
// the goal changes. The goal for the tutor, one ability or none, stands over the tabs, its bar;
// an ability's window makes it the goal or removes it, and so does the bar's Remove the goal — the
// window closed, the press taken at once, "Saving the goal…" —, but for an ability whose goal would
// end at once, at Mastery already or with no skill left to learn. In a profile not the owner's a
// grown-up does it: those buttons bear a lock, and the grown-ups' PIN is asked for each change, in
// the profile's menu, where what to expect of a goal's month is said too. A change
// that did not go through says so over the map, with Try again. While
// the map is read, the profile's shapes; a failure, with Try again, in their place; with no module
// to show, a card that leads to Subjects, "No subjects yet" or, where some are connected, "No
// skills on the map yet"; with modules and no task solved in any, "No tasks solved in these
// subjects yet" on Skills in the profile's place, a card that leads to Home, where each module's
// tasks start.
import "./jsx.ts";
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type EngineChoice,
  type Goal,
  GoalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { type MosaicCounts, mosaicCounts } from "@altnovatrail/skill-map/mosaic-counts";
import { create } from "@bufbuild/protobuf";
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { settingsSent } from "../account/settingsQueue.ts";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure } from "../api/failure.ts";
import { outcomeOf } from "../api/outcome.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText, outcomeText } from "../api/words.ts";
import { askGrownUps, Locked } from "../app/grownUps.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { useNarrow } from "../app/narrow.ts";
import { PopOver } from "../app/PopOver.tsx";
import {
  COGNITIVE_MAP,
  HOME,
  navigate,
  type Route,
  redirect,
  SKILLS_ASKED,
  SUBJECTS,
} from "../app/router.ts";
import { Screen } from "../app/Screen.tsx";
import { Sk } from "../app/Skeleton.tsx";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { CloseAttemptDialog } from "../next/CloseAttemptDialog.tsx";
import { givenOf } from "../next/choice.ts";
import { attemptGoalOf } from "../next/origin.ts";
import { useEngine } from "../next/useEngine.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import type { Device } from "../storage/device.ts";
import { Cell } from "../subjects/SkillCells.tsx";
import { isNoTasks, MARKS, type SkillStatus, STATES, whyNoTasks } from "../subjects/states.ts";
import { useAttempt } from "../task/AttemptContext.tsx";
import {
  AbilityProfile,
  AbilityWindow,
  FILTER_CORNER,
  FilterList,
  filterText,
  type ModulesShown,
  ProfileLoading,
  profileSummary,
  SkillsList,
  WINDOW_CORNER,
} from "./AbilityProfile.tsx";
import {
  type GoalChoice,
  goalChoice,
  moduleTasks,
  PROFILE,
  profileOf,
  STEPS,
  skillsOf,
  toggled,
} from "./abilities.ts";
import { type BarGoal, GoalBar, type NextRow, STAR } from "./GoalBar.tsx";
import { goalItems, goalOf, longestDue, type MapSkill, mapSkills } from "./goal.ts";
import { NextButton } from "./NextButton.tsx";
import type { Chip } from "./PortraitLetter.tsx";
import { PortraitTab } from "./PortraitTab.tsx";
import { moduleTitle, previewTitle } from "./PreviewList.tsx";
import { CornerDialog, SheetDialog } from "./ProfileDialogs.tsx";
import { ProgressTab } from "./ProgressTab.tsx";
import { type CognitiveMap, readCognitiveMap } from "./read.ts";
import { useMapModules } from "./useMapModules.ts";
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

/** The tags of the profile's rows, as the legend of Skills explains them. */
const TAGS = ["goal", "few", "new", "strength", "room"] as const;

/** The legend of Skills: the four steps, the green and the red end of the month, a pale part, the tags. */
function ProfileLegend({ many }: { readonly many: boolean }) {
  const { words } = useLanguage();
  return (
    <>
      <ul className="nt-cog-legend-rows">
        <li className="nt-cog-legend-row">
          <span className="nt-cog-leg-sq" aria-hidden="true">
            <span className="nt-cog-steps nt-cog-leg-steps">
              {STEPS.map(({ step }, at) => (
                <span key={step} className="nt-cog-seg">
                  {at < 2 ? (
                    <span
                      className="nt-cog-seg-b"
                      style={{ inlineSize: at === 0 ? "100%" : "40%" }}
                    />
                  ) : null}
                </span>
              ))}
            </span>
          </span>
          <span>
            {words.text("cognitive.legend-steps")}
            <span className="nt-cog-legend-sub">
              {words.text("cognitive.legend-steps-line", {
                foundation: PROFILE.foundation,
                good: PROFILE.good,
                mastery: PROFILE.mastery,
              })}
            </span>
          </span>
        </li>
        {(["up", "down"] as const).map((end) => (
          <li key={end} className="nt-cog-legend-row">
            <span className="nt-cog-leg-sq" aria-hidden="true">
              <span className="nt-cog-seg">
                <span className="nt-cog-seg-b" style={{ inlineSize: "50%" }} />
                <span
                  className="nt-cog-seg-e"
                  data-end={end}
                  style={{ insetInlineStart: "50%", inlineSize: "30%" }}
                />
              </span>
            </span>
            {words.text(`cognitive.legend-${end}`)}
          </li>
        ))}
        {many ? (
          <li className="nt-cog-legend-row">
            <span className="nt-cog-leg-sq" aria-hidden="true">
              <span className="nt-cog-stack">
                <span data-mod="0" style={{ flexGrow: 3 }} />
                <span data-mod="3" data-pale="" style={{ flexGrow: 1 }} />
              </span>
            </span>
            {words.text("cognitive.legend-pale", { count: PROFILE.paleTasks })}
          </li>
        ) : null}
      </ul>
      <ul className="nt-cog-legend-rows nt-cog-legend-marks">
        {TAGS.map((tag) => (
          <li key={tag} className="nt-cog-legend-row nt-cog-legend-tag">
            <span>
              <b className="nt-cog-ab-tag" data-tag={tag}>
                {words.text(tag === "few" ? "cognitive.tag-few-alone" : `cognitive.tag-${tag}`)}
              </b>
              {` — ${words.text(`cognitive.legend-tag-${tag}`, { count: PROFILE.fewTasks })}`}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * "?" and the legend it opens. On Skills, the profile's. Elsewhere the skills' states, a skill with
 * no tasks, by each reason, and one not assessed only where the map has one, then the mark of an
 * area in the goal.
 */
function Legend({
  skills,
  many,
  noTasks,
  notAssessed,
}: {
  readonly skills: boolean;
  readonly many: boolean;
  readonly noTasks: ReadonlySet<SkillStatus>;
  readonly notAssessed: boolean;
}) {
  const { words } = useLanguage();
  const name = words.text("cognitive.legend");
  const open = words.text("cognitive.legend-open");
  const states = [
    ...STATES.filter((status) => !isNoTasks(status) || noTasks.has(status)),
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
      {skills ? (
        <ProfileLegend many={many} />
      ) : (
        <>
          <ul className="nt-cog-legend-rows">
            {states.map((status) => (
              <li key={status} className="nt-cog-legend-row">
                <span className="nt-cell-sw" aria-hidden="true">
                  <Cell status={status} />
                </span>
                <span>
                  {words.text(`skill-state.${status}`)}
                  {isNoTasks(status) ? (
                    <span className="nt-cog-legend-sub">{words.text(`home.dots-${status}`)}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          <ul className="nt-cog-legend-rows nt-cog-legend-marks">
            <li className="nt-cog-legend-row">
              <span className="nt-cog-mark nt-deco" data-mark="goal-area" aria-hidden="true">
                <i className="nt-cog-dot">
                  <svg className="nt-cog-star" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={STAR} />
                  </svg>
                </i>
              </span>
              <span>{words.text("cognitive.legend-goal-area")}</span>
            </li>
          </ul>
        </>
      )}
    </PopOver>
  );
}

/** A card in place of what is not there yet: its picture, its words and the button to what brings it. */
function EmptyCard({
  picture,
  title: name,
  text,
  open,
  to,
}: {
  readonly picture: ReactNode;
  readonly title: string;
  readonly text: string;
  readonly open: string;
  readonly to: Route;
}) {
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
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {picture}
        </svg>
      </span>
      <h2 id={title} className="nt-cog-empty-title">
        {name}
      </h2>
      <p className="nt-cog-empty-text">{text}</p>
      <button type="button" className="nt-cog-open" onClick={() => navigate(to)}>
        {open}
      </button>
    </section>
  );
}

/**
 * The map of a profile with nothing to show: no module connected, or none of those connected on
 * it, which it does not name.
 */
function Empty({ connected }: { readonly connected: boolean }) {
  const { words } = useLanguage();
  return (
    <EmptyCard
      picture={
        <>
          <rect x="4" y="4" width="7" height="7" rx="2" />
          <rect x="13" y="4" width="7" height="7" rx="2" />
          <rect x="4" y="13" width="7" height="7" rx="2" />
          <path d="M16.5 13.5v6M13.5 16.5h6" />
        </>
      }
      title={words.text(connected ? "cognitive.none-title" : "cognitive.empty-title")}
      text={words.text(connected ? "cognitive.none-text" : "cognitive.empty-text")}
      open={words.text("cognitive.empty-open")}
      to={SUBJECTS}
    />
  );
}

/** Skills of a profile with modules and no task solved in any: no ability has a level yet. */
function Unsolved() {
  const { words } = useLanguage();
  return (
    <EmptyCard
      picture={<path d="M4 19h4v-4.5h4V10h4V5.5h4" />}
      title={words.text("cognitive.unsolved-title")}
      text={words.text("cognitive.unsolved-text")}
      open={words.text("cognitive.unsolved-open")}
      to={HOME}
    />
  );
}

/** The first skill toward the goal, as the phone card's Next names it, by the preview. */
function nextRow(
  goal: string | null,
  preview: Preview,
  shown: CognitiveMap,
  skills: ReadonlyMap<string, MapSkill>,
): NextRow {
  if (goal === null) return { status: "even" };
  if (preview.status === "failed") return { status: "failed" };
  if (preview.status === "loading") return { status: "loading" };
  const first = preview.skills[0];
  if (first === undefined) return { status: "nothing" };
  return {
    status: "skill",
    title: previewTitle(shown, skills, first.skill, first.moduleId),
    module: moduleTitle(shown, first.moduleId),
  };
}

/** Why skills of the map have no task for the profile: each reason some skill has. */
function noTasksIn(read: CognitiveMap): ReadonlySet<SkillStatus> {
  return new Set(
    read.map.modules.flatMap((module) =>
      module.skills
        .filter((skill) => skill.noTasks)
        .map((skill) => whyNoTasks(skill.noTasksReason)),
    ),
  );
}

export interface CognitiveMapScreenProps {
  readonly profileId: string;
  /**
   * The goal for the tutor as the profile holds it, none where it has none: its bar, and the tag of
   * its area's row.
   */
  readonly goal?: Goal | undefined;
  /**
   * Whether the profile is the account owner's, whose goal its learner sets and removes; a grown-up
   * does it on another, behind the PIN.
   */
  readonly owner?: boolean;
  /** api set the goal: the profile it answered with, for the session. */
  readonly onSaved?: ((profile: Profile) => void) | undefined;
  /**
   * The device, whose database an attempt closed goes from and the filter's choice is kept in;
   * none in a screen's own test.
   */
  readonly device?: Device | undefined;
  /** Whether the learner is under 18: the letter's words and its report are then a child's. */
  readonly child?: boolean;
}

/** The ability whose window, or whose sheet of skills, is open, with the read it was opened on. */
interface Opened {
  readonly on: CognitiveMap;
  readonly area: string;
  readonly sheet: boolean;
}

/** The map as read, its profile of abilities, and the choice of a skill to practise. */
export function CognitiveMapScreen({
  profileId,
  goal: held,
  owner = false,
  onSaved,
  device,
  child = false,
}: CognitiveMapScreenProps) {
  const api = useApi();
  const { words } = useLanguage();
  const { views } = usePackages();
  const read = useRequest(
    useCallback((api: Api) => readCognitiveMap(api, views, profileId), [views, profileId]),
  );
  const ids: Readonly<Record<Tab, TabIds>> = {
    skills: { tab: useId(), panel: useId() },
    progress: { tab: useId(), panel: useId() },
    portrait: { tab: useId(), panel: useId() },
  };
  const windowTitle = useId();
  const sheetTitle = useId();
  const sheetSub = useId();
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
  const [filterOpen, setFilterOpen] = useState(false);
  // Another profile forgets the tabs, what a press said and what was open, and so does coming back
  // to one: a profile left and shown again opens on Skills, its tabs read anew.
  const [stateOf, setStateOf] = useState(profileId);
  if (stateOf !== profileId) {
    setStateOf(profileId);
    setTabShown("skills");
    setOpenedTabs([]);
    setAsking(undefined);
    setFailure(undefined);
    setNothing(undefined);
    setFilterOpen(false);
  }
  const modules = useMapModules(profileId, device);
  const card = useRef<HTMLElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);

  // The goal this screen set, until the session gives the profile it answered with.
  const [own, setOwn] = useState<{
    readonly over: Goal | undefined;
    readonly goal: Goal | undefined;
  }>();
  const goal = own !== undefined && own.over === held ? own.goal : held;
  // Read at each render: a goal whose month has passed is none, though the session still holds it.
  const current = goalOf(goal, new Date());
  const area = current?.area ?? null;
  // A change that did not go through, said over the map while the goal it would have changed stands.
  const [goalFailure, setGoalFailure] = useState<
    | {
        readonly over: Goal | undefined;
        readonly failure: Failure;
        readonly retry: () => void;
      }
    | undefined
  >(undefined);
  const [saving, setSaving] = useState(false);
  const settingGoal = useRef(false);
  const retryButton = useRef<HTMLButtonElement>(null);
  const narrow = useNarrow();

  const shown = read.status === "done" ? read.value : undefined;
  // The ability open, on the read it was opened on: a new read lets it go, as its row may be gone.
  const [opened, setOpened] = useState<Opened | null>(null);
  const openNow = opened !== null && opened.on === shown ? opened : null;
  // The time the counts are of: the read's, so that a render does not move "due for review".
  const drawn = useMemo(() => {
    if (shown === undefined) return undefined;
    const now = new Date();
    const counts = mosaicCounts(shown.modules, shown.map, now);
    const skills = mapSkills(shown, now);
    return { now, counts, skills };
  }, [shown]);
  const counts = drawn?.counts;
  // The profile over the modules the filter keeps, once the device has said which.
  const profile = useMemo<ModulesShown | undefined>(
    () =>
      shown === undefined || !modules.ready
        ? undefined
        : {
            profile: profileOf(shown.abilities, modules.kept, area),
            title: (moduleId) => moduleTitle(shown, moduleId),
          },
    [shown, modules.ready, modules.kept, area],
  );
  // The profile over every module, as api judges a goal's end by it: the bar's level, and whether
  // a goal on an ability would end at once.
  const whole = useMemo(
    () => (shown === undefined ? undefined : profileOf(shown.abilities, null, area)),
    [shown, area],
  );
  const bar: BarGoal | null | undefined =
    current === null
      ? null
      : whole === undefined
        ? undefined
        : {
            area: current.area,
            level: whole.rows.find((row) => row.area === current.area)?.level ?? null,
            until: current.until,
          };
  // The first skills toward the goal, Next's and the phone card's last row: the learner's own
  // preview, asked once the map is drawn and again only when the goal changes.
  const preview = usePreview({
    profileId,
    area,
    enabled: shown !== undefined && shown.modules.length > 0,
  });
  const next: NextRow =
    shown === undefined || drawn === undefined
      ? { status: "loading" }
      : nextRow(area, preview, shown, drawn.skills);

  // An ability made the goal, or none: the window closes, and the press is taken at once, the wait
  // over the screen till the goal is saved.
  const setGoal = useCallback(
    (to: string | null) => {
      if (settingGoal.current) return;
      settingGoal.current = true;
      setOpened(null);
      setSaving(true);
      setGoalFailure(undefined);
      const wait = opening.begin(COGNITIVE_MAP.screen, { words: "cognitive.goal-saving" });
      const over = held;
      const items = goalItems(to);
      settingsSent(api, profileId)
        .then(() => api.account.setGoal({ profileId, goal: { items } }))
        .then(
          (answer) => {
            setOwn({
              over,
              goal:
                answer.profile === undefined ? create(GoalSchema, { items }) : answer.profile.goal,
            });
            if (answer.profile !== undefined) onSaved?.(answer.profile);
          },
          (reason: unknown) => {
            setGoalFailure({
              over: goal,
              failure: parseFailure(reason),
              retry: () => setGoal(to),
            });
          },
        )
        .finally(() => {
          settingGoal.current = false;
          setSaving(false);
          opening.end(wait);
        });
    },
    [api, profileId, held, goal, onSaved, opening],
  );

  // The words of a change that failed take the focus, at Try again.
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
  const tabsOpened: readonly Tab[] = TABS.filter((name) => name === "skills" || ready(name));
  const tab: Tab = tabShown !== "skills" && ready(tabShown) ? tabShown : "skills";
  const showTab = useCallback((next: Tab) => {
    setOpened(null);
    setFilterOpen(false);
    setTabShown(next);
    if (next !== "skills") {
      setOpenedTabs((was) => (was.includes(next) ? was : [...was, next]));
    }
  }, []);
  // The bell's way to the map, pressed while the map stands on another tab.
  useEffect(() => {
    const skills = () => showTab("skills");
    window.addEventListener(SKILLS_ASKED, skills);
    return () => window.removeEventListener(SKILLS_ASKED, skills);
  }, [showTab]);
  // The row of an ability the profile shows, by its area; none where the filter leaves it out.
  const rowOf = (area: string | undefined) =>
    area === undefined ? undefined : profile?.profile.rows.find((row) => row.area === area);
  const areaOf = (chip: Chip) => ("area" in chip ? chip.area : drawn?.skills.get(chip.skill)?.area);
  // Skills, on the window of an ability the profile shows; else the tab focused.
  const openAbility = (area: string | undefined) => {
    showTab("skills");
    if (shown !== undefined && rowOf(area) !== undefined && area !== undefined) {
      setOpened({ on: shown, area, sheet: false });
    } else document.getElementById(ids.skills.tab)?.focus();
  };
  const rowButton = (area: string) => () =>
    card.current?.querySelector<HTMLElement>(`[data-area="${CSS.escape(area)}"]`) ?? null;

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
          const goalOf = attemptGoalOf(given.goalItem);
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
    [shown, open, choose, act, api, profileId, opening],
  );

  // While the warning asks, what was pressed stays where it is, and Cancel gives the focus back to
  // it; Next's pop-over has closed, and Cancel gives it back to Next.
  const chosen = useCallback(
    (target: Target) => {
      if (running.current) return;
      if (open !== undefined) {
        setAsking(target);
        return;
      }
      run(target);
    },
    [open, run],
  );

  const some = shown === undefined || shown.modules.length > 0;
  // The tabs control the panel, and stand only beside it: not over an empty map nor a failure.
  const panelShown = some && read.status !== "failed";
  const noTasks = useMemo(
    () => (shown === undefined ? new Set<SkillStatus>() : noTasksIn(shown)),
    [shown],
  );
  const outcome = nothing === undefined ? undefined : outcomeOf(nothing.outcome);
  const status = [
    nothing === undefined ? "" : words.text("next.nothing"),
    outcome === undefined ? "" : outcomeText(outcome, words),
  ]
    .filter((sentence) => sentence !== "")
    .join(". ");
  const openRow = rowOf(openNow?.area);
  const many = profile === undefined || profile.profile.modules.length > 1;

  // A change of the goal pressed: a grown-up's on a child's map, behind the PIN, asked in the
  // profile's menu, and then this change alone.
  const changeGoal = (to: string | null, back: () => HTMLElement | null) => {
    if (owner) {
      setGoal(to);
      return;
    }
    setOpened(null);
    askGrownUps({
      why: words.text(to === null ? "cognitive.goal-pin-off" : "cognitive.goal-pin"),
      note: to === null ? undefined : words.text("cognitive.goal-expect"),
      onRight: () => setGoal(to),
      back,
    });
  };

  // The goal's button of an ability's window: Remove the goal on the goal's own, else the star; or,
  // where the goal would end at once, why there is none.
  const goalActions = (choice: GoalChoice, of: string) =>
    choice === "mastery" || choice === "none-left"
      ? { note: words.text(`cognitive.goal-${choice}`) }
      : {
          actions: (
            <button
              type="button"
              className={choice === "remove" ? "nt-cog-ap-btn" : "nt-cog-ap-btn nt-cog-ap-goal"}
              onClick={() => changeGoal(choice === "remove" ? null : of, rowButton(of))}
            >
              {owner ? (
                words.text(`cognitive.goal-${choice}`)
              ) : (
                <Locked>{words.text(`cognitive.goal-${choice}`)}</Locked>
              )}
            </button>
          ),
          ...(choice === "remove" || !owner ? {} : { note: words.text("cognitive.goal-expect") }),
        };

  // Next: on the phone the goal card's row, else a button of the head.
  const nextButton = (row: NextRow | undefined) => (
    <NextButton
      row={row}
      shown={
        shown === undefined || drawn === undefined
          ? undefined
          : { read: shown, skills: drawn.skills }
      }
      goal={area}
      preview={preview}
      onStart={() => chosen({ across: true })}
    />
  );

  return (
    <Screen
      title={words.text("nav.cognitive")}
      layout="reference"
      under={
        // Kept, empty, over an empty map too: the head stays as high, and the card where it was.
        <p className="nt-cog-sum">
          {!some ? null : tab === "skills" ? (
            profile === undefined ? (
              read.status === "loading" || shown !== undefined ? (
                <Sk className="nt-cog-sk-sum" height="0.8125rem" />
              ) : null
            ) : (
              profileSummary(profile.profile, words)
            )
          ) : counts === undefined ? null : (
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
              opened={tabsOpened}
              busy={shown === undefined}
              onShow={showTab}
            />
            {narrow ? null : nextButton(undefined)}
            <Legend
              skills={tab === "skills"}
              many={many}
              noTasks={noTasks}
              notAssessed={(counts?.notAssessed ?? 0) > 0}
            />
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
          goal={bar}
          byGrownUp={!owner}
          busy={saving}
          onRemove={() =>
            changeGoal(null, () => document.querySelector<HTMLElement>("button.nt-goal-change"))
          }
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
          {profile === undefined || shown === undefined || drawn === undefined ? (
            <ProfileLoading />
          ) : whole?.rows.length === 0 ? (
            <Unsolved />
          ) : (
            <AbilityProfile
              card={card}
              shown={profile}
              open={openNow?.area ?? null}
              onOpen={(area) => {
                setFilterOpen(false);
                setOpened({ on: shown, area, sheet: false });
              }}
              filter={
                <button
                  ref={filterButton}
                  type="button"
                  className="nt-cog-filter"
                  data-on={profile.profile.all ? undefined : ""}
                  aria-haspopup="dialog"
                  aria-expanded={filterOpen}
                  onClick={() => {
                    setOpened(null);
                    setFilterOpen((was) => !was);
                  }}
                >
                  {filterText(profile, words)}
                  <svg className="nt-cog-filter-chev" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 4.5l3 3 3-3" />
                  </svg>
                </button>
              }
            />
          )}
          {profile !== undefined && filterOpen && tab === "skills" ? (
            <CornerDialog
              card={card}
              corner={FILTER_CORNER}
              className="nt-cog-flist"
              label={words.text("cognitive.filter-title")}
              onClose={() => setFilterOpen(false)}
              back={() => filterButton.current}
            >
              <div className="nt-cog-pop-head nt-cog-flist-head">
                <h2 className="nt-cog-legend-title nt-cog-pop-words">
                  {words.text("cognitive.filter-title")}
                </h2>
                <IconButton
                  value="close"
                  className="nt-cog-x"
                  onClick={() => setFilterOpen(false)}
                />
              </div>
              <FilterList
                shown={profile}
                tasksOf={(moduleId) => moduleTasks(shown?.abilities ?? [], moduleId)}
                onChoose={() => modules.choose(null)}
                onToggle={(moduleId) => modules.choose(toggled(profile.profile, moduleId))}
              />
            </CornerDialog>
          ) : null}
          {profile !== undefined && openNow !== null && openRow !== undefined && !openNow.sheet ? (
            <CornerDialog
              card={card}
              corner={WINDOW_CORNER}
              className="nt-cog-abpop"
              labelledBy={windowTitle}
              onClose={() => setOpened(null)}
              back={rowButton(openRow.area)}
            >
              <AbilityWindow
                row={openRow}
                shown={profile}
                titleOf={titleOf}
                titleId={windowTitle}
                onClose={() => setOpened(null)}
                onSkills={() => setOpened({ ...openNow, sheet: true })}
                {...(whole !== undefined && drawn !== undefined
                  ? goalActions(goalChoice(openRow.area, area, whole, drawn.skills), openRow.area)
                  : {})}
              />
            </CornerDialog>
          ) : null}
          {profile !== undefined &&
          drawn !== undefined &&
          openNow !== null &&
          openRow !== undefined &&
          openNow.sheet ? (
            <SheetDialog
              labelledBy={sheetTitle}
              describedBy={sheetSub}
              onClose={() => setOpened(null)}
              back={rowButton(openRow.area)}
            >
              <SkillsList
                row={openRow}
                shown={profile}
                modules={skillsOf(
                  openNow.on.abilities,
                  profile.profile.chosen,
                  openRow.area,
                  drawn.skills,
                )}
                titleId={sheetTitle}
                subId={sheetSub}
                onClose={() => setOpened(null)}
              />
            </SheetDialog>
          ) : null}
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
            goal={area}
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
            letter={{
              profileId,
              child,
              statusOf: (skill) => drawn.skills.get(skill)?.status,
              due: drawn.counts.due,
              onChip: (chip) => openAbility(areaOf(chip)),
              opensWindow: (chip) => rowOf(areaOf(chip)) !== undefined,
              onSkills: () => {
                showTab("skills");
                document.getElementById(ids.skills.tab)?.focus();
              },
              // Next gives no review, which comes in its own time: Review asks a task of the skill
              // due the longest, as Practise did.
              onReview: () => {
                if (dueLongest !== undefined) chosen({ skill: dueLongest });
                else {
                  showTab("skills");
                  document.getElementById(ids.skills.tab)?.focus();
                }
              },
            }}
          />
        </div>
      ) : null}
      {asking === undefined ? null : (
        <CloseAttemptDialog
          onStart={() => {
            setAsking(undefined);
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
      goal={learner.goal}
      owner={learner.owner}
      onSaved={session?.onSaved}
      device={device}
      child={learner.ageCategory !== "adult"}
    />
  );
}
