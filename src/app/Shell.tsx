// The frame of Home, Subjects, the skill map and the cognitive map, as the mockup's `home`: from 600
// CSS px a row at the top — at its left a pill of the places, Home, Subjects and the cognitive map;
// at its right a pill of the ring of tutor time (TutorTime.tsx), the tutor, shut until it comes
// too, the notifications — the next versions of the legal texts and the ends of the profile's goal —
// and the profile's menu, which holds Settings and Help —, on a phone the three places as a tab bar
// at the bottom and the mark at the top left. A place is a link of the hash, the page shown marked
// as current.

import { type GoalEnd, GoalEndReason } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { keepsOwn } from "../account/children.ts";
import { useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { GoalMark } from "../cognitive/GoalBar.tsx";
import {
  areaTitle,
  type ChildGoalEnd,
  childGoalEnds,
  type GoalEndGroup,
  goalDay,
  goalEndedAt,
  goalEndGroups,
  goalEndKey,
  goalEndWords,
  goalMoment,
  goalState,
} from "../cognitive/goal.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { nextPage } from "../legal/LegalPages.tsx";
import { dayText, type PageLegalText, pageNext, readLegal, versionsOf } from "../legal/texts.ts";
import { Spark } from "./Brand.tsx";
import { BELOW_BAR } from "./hang.ts";
import { formatHash } from "./hash.ts";
import { Icon } from "./Icon.tsx";
import { IconButton } from "./IconButton.tsx";
import type { IconValue } from "./icons.ts";
import { LearnerMenu } from "./LearnerMenu.tsx";
import { captionHidden, NavCaption } from "./NavCaption.tsx";
import { PopOver } from "./PopOver.tsx";
import { COGNITIVE_MAP, HOME, navigate, openSkills, type Route, SUBJECTS } from "./router.ts";
import { APP_NAME } from "./Screen.tsx";
import { useTooltip } from "./Tooltip.tsx";
import { TutorTime } from "./TutorTime.tsx";
import { useGoalEndsSeen } from "./useGoalEndsSeen.ts";

/** The places of the menu a route belongs to: a module's map is Subjects'. */
export type Place = "home" | "subjects" | "cognitive";

/** The mark of NovaTrail, named by the app's name. */
function Mark({ className }: { readonly className: string }) {
  return (
    <span role="img" aria-label={APP_NAME} className={className}>
      <Spark />
    </span>
  );
}

/** A place of the menu: a link of the hash, its page marked as the current one. */
function PlaceLink({
  route,
  icon,
  text,
  current,
}: {
  readonly route: Route;
  readonly icon: IconValue;
  readonly text: string;
  readonly current: boolean;
}) {
  const tooltip = useTooltip<HTMLAnchorElement>(text, { needed: captionHidden });
  return tooltip.wrap(
    <a
      ref={tooltip.host}
      className="nt-nav-item"
      href={formatHash(route)}
      onFocus={tooltip.onFocus}
      onBlur={tooltip.onBlur}
      aria-current={current ? "page" : undefined}
      onClick={(event) => {
        // The hash of the route, not a new entry of the history for the page already shown.
        event.preventDefault();
        navigate(route);
      }}
    >
      <NavCaption icon={icon} text={text} chosen={current} />
    </a>,
  );
}

/** Where this device keeps the notices the bell has shown: a text's ID and version each. */
const SEEN = "novatrail.bell.seen";

function seenHere(): readonly string[] {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(SEEN) ?? "[]");
    return Array.isArray(kept) ? kept.filter((each) => typeof each === "string") : [];
  } catch {
    return [];
  }
}

function keepSeen(seen: readonly string[]): void {
  try {
    window.localStorage.setItem(SEEN, JSON.stringify(seen));
  } catch {
    // A device that keeps nothing shows the dot again next time; nothing else depends on it.
  }
}

/**
 * Marks what the bell shows as seen while its pop-over is open: once it opens, and again when what
 * it shows changes — a read that answered after it opened.
 */
function Seen({ shown, onSeen }: { readonly shown: string; readonly onSeen: () => void }) {
  const seen = useRef(onSeen);
  seen.current = onSeen;
  // biome-ignore lint/correctness/useExhaustiveDependencies: what is shown, not the callback, marks again.
  useEffect(() => seen.current(), [shown]);
  return null;
}

/** What names a legal text's next version among the lines the bell has shown or lost. */
function textKey(next: PageLegalText): string {
  return `${next.id}@${next.version}`;
}

/** The tick of a goal reached, in a 24 × 24 box. */
function GoalTick() {
  return (
    <svg
      className="nt-goal-mark"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6.5 12.5l3.8 3.8l7.2-8" />
    </svg>
  );
}

const endKind = (end: GoalEnd) => (end.reason === GoalEndReason.REACHED ? "reached" : "ended");

/** The sign of a goal's end: a tick of one reached, else the goal's target. */
function GoalTile({ end }: { readonly end: GoalEnd }) {
  const kind = endKind(end);
  return (
    <span className="nt-bell-tile" data-kind={kind}>
      {kind === "reached" ? <GoalTick /> : <GoalMark />}
    </span>
  );
}

/** How a goal ended, and its day in the device's time zone: "Reached · November 30". */
function GoalEnded({ end }: { readonly end: GoalEnd }) {
  const { language, words } = useLanguage();
  const at = goalEndedAt(end);
  return (
    <span data-kind={endKind(end)}>
      <span>{words.text(goalEndWords(end.reason))}</span>
      {at === null ? null : (
        <span className="nt-bell-day">
          <span aria-hidden="true">·</span> {goalDay(at, language)}
        </span>
      )}
    </span>
  );
}

/** A legal text's next version the bell tells, and the version in force till then. */
interface BellText {
  readonly next: PageLegalText;
  readonly current: LegalText | undefined;
}

/** What was just removed, which the bar's Undo puts back. */
interface Removed {
  readonly keys: readonly string[];
  readonly many: boolean;
}

/**
 * The open window of the bell: its heading with the trash while a line is there, then under
 * "Documents" a line for each legal text's next version, and under "Goals" a line for each goal,
 * its earlier ends folded behind "N more", each line with its ×; with none, "Nothing new yet". A
 * removal shows its bar, whose Undo puts back what it took, with no timer: a bar that went by
 * itself would set the learner a time limit, as nothing else puts a line back. The next removal
 * replaces it; the window closed, the bar goes and the ends fold.
 */
function BellWindow({
  texts,
  goals,
  childGoals,
  storing,
  ownStoring,
  close,
  onSeen,
  remove,
  restore,
  openLegal,
}: {
  readonly texts: readonly BellText[];
  readonly goals: readonly GoalEndGroup[];
  /** How the children's goals ended, to the account's owner alone. */
  readonly childGoals: readonly ChildGoalEnd[];
  /** A profile whose storage an adult decides on keeps its works on the server. */
  readonly storing: boolean;
  /** The learner chosen keeps theirs, by their own word. */
  readonly ownStoring: boolean;
  readonly close: () => void;
  readonly onSeen: () => void;
  readonly remove: (keys: readonly string[]) => void;
  readonly restore: (keys: readonly string[]) => void;
  readonly openLegal: ((page: Route) => void) | undefined;
}) {
  const { language, words } = useLanguage();
  const [unfolded, setUnfolded] = useState<readonly string[]>([]);
  const [removed, setRemoved] = useState<Removed | null>(null);
  // The button pressed is gone with its line: the focus goes to the list, or with none to the window.
  const head = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);
  const [moved, setMoved] = useState(0);
  useEffect(() => {
    if (moved === 0) return;
    (list.current ?? head.current?.closest<HTMLElement>(".nt-pop-content"))?.focus();
  }, [moved]);
  const drop = (keys: readonly string[], many: boolean) => {
    remove(keys);
    setRemoved({ keys, many });
    setMoved((n) => n + 1);
  };
  const shown = [
    ...texts.map(({ next }) => textKey(next)),
    ...goals.flatMap(({ keys }) => keys),
    ...childGoals.flatMap(({ group }) => group.keys),
  ];
  return (
    <>
      <div ref={head} className="nt-bell-head">
        <h2 className="nt-pop-heading">{words.text("bell.title")}</h2>
        {shown.length > 0 ? (
          <IconButton
            value="remove-notifications"
            className="nt-bell-clear"
            onClick={() => drop(shown, true)}
          />
        ) : null}
      </div>
      {shown.length === 0 ? (
        <div className="nt-bell-none">
          <span className="nt-bell-sign">
            <Icon value="notifications" />
          </span>
          <b>{words.text("bell.none")}</b>
          <span>{words.text("bell.later")}</span>
        </div>
      ) : (
        <section
          ref={list}
          className="nt-bell-list"
          aria-label={words.text("bell.list")}
          // Out of the tab order, as each line's buttons are in it: the focus comes here only when the
          // button pressed went with its line, and Safari scrolls the box from the keyboard once it has it.
          tabIndex={-1}
        >
          <Seen shown={shown.join(" ")} onSeen={onSeen} />
          {texts.length > 0 ? (
            <h3 className="nt-bell-caption">{words.text("bell.documents")}</h3>
          ) : null}
          {texts.map(({ next, current }) => {
            const name = words.text(`legal.${next.id}`);
            const version = String(next.version);
            const title = words.text("bell.next-title", { text: name, version });
            return (
              <div key={next.id} className="nt-bell-item">
                <span className="nt-bell-tile" data-kind="doc">
                  <Icon value="bell-text" />
                </span>
                <span className="nt-bell-text">
                  <b>{title}</b>
                  <span>
                    {words.text("bell.next-when", { date: dayText(language, next.inForceSince) })}
                    {current === undefined
                      ? null
                      : ` ${words.text("bell.next-until", { version: String(current.version) })}`}
                  </span>
                  {ownStoring ? <span>{words.text("bell.next-storage-own")}</span> : null}
                  {storing && !ownStoring ? <span>{words.text("bell.next-storage")}</span> : null}
                  <button
                    type="button"
                    className="nt-bell-read"
                    aria-label={words.text("legal.next-open", { text: name, version })}
                    onClick={() => openLegal?.(nextPage(next.id))}
                  >
                    {words.text("legal.next-read", { version })}
                  </button>
                </span>
                <IconButton
                  value="remove-notification"
                  className="nt-bell-remove"
                  captionValues={{ title }}
                  onClick={() => drop([textKey(next)], false)}
                />
              </div>
            );
          })}
          {goals.length > 0 ? (
            <h3 className="nt-bell-caption">{words.text("bell.goals")}</h3>
          ) : null}
          {goals.map(({ area, latest, earlier, keys }) => {
            const title = areaTitle(area, language);
            const open = unfolded.includes(area);
            return (
              <div key={area} className="nt-bell-goal">
                <div className="nt-bell-item">
                  <button
                    type="button"
                    className="nt-bell-open"
                    onClick={() => {
                      close();
                      openSkills();
                    }}
                  >
                    <GoalTile end={latest} />
                    <span className="nt-bell-text">
                      <b>{title}</b>
                      <GoalEnded end={latest} />
                    </span>
                  </button>
                  <IconButton
                    value="remove-notification"
                    caption="bell.remove-goal"
                    className="nt-bell-remove"
                    captionValues={{ area: title }}
                    onClick={() => drop(keys, keys.length > 1)}
                  />
                </div>
                {earlier.length > 0 ? (
                  <>
                    <button
                      type="button"
                      className="nt-bell-more"
                      aria-expanded={open}
                      onClick={() =>
                        setUnfolded((was) =>
                          open ? was.filter((each) => each !== area) : [...was, area],
                        )
                      }
                    >
                      <span>{words.text("bell.more", { count: String(earlier.length) })}</span>
                      <Icon value="menu-open" />
                    </button>
                    {open ? (
                      <ul className="nt-bell-earlier">
                        {earlier.map((end) => {
                          const when = goalEndedAt(end);
                          return (
                            <li key={goalEndKey(end)}>
                              <span>{words.text(goalEndWords(end.reason))}</span>
                              <span>{when === null ? "" : goalMoment(when, language)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </>
                ) : null}
              </div>
            );
          })}
          {childGoals.length > 0 ? (
            <h3 className="nt-bell-caption">{words.text("bell.children-goals")}</h3>
          ) : null}
          {childGoals.map(({ profile, group: { area, latest, keys }, has }) => {
            const name = profile.pseudonym;
            const of = areaTitle(area, language);
            return (
              <div key={`${profile.profileId} ${area}`} className="nt-bell-item">
                <GoalTile end={latest} />
                <span className="nt-bell-text">
                  <b>{words.text("bell.child-goal", { name, area: of })}</b>
                  <GoalEnded end={latest} />
                  {has ? null : <span>{words.text("bell.child-goal-next", { name })}</span>}
                </span>
                <IconButton
                  value="remove-notification"
                  caption="bell.remove-child-goal"
                  className="nt-bell-remove"
                  captionValues={{ name, area: of }}
                  onClick={() => drop(keys, false)}
                />
              </div>
            );
          })}
        </section>
      )}
      {removed === null ? null : (
        <div className="nt-bell-undo">
          <span role="status">
            {words.text(removed.many ? "bell.removed-many" : "bell.removed-one")}
          </span>
          <button
            type="button"
            onClick={() => {
              restore(removed.keys);
              setRemoved(null);
              setMoved((n) => n + 1);
            }}
          >
            {words.text("bell.undo")}
          </button>
        </div>
      )}
    </>
  );
}

/**
 * The notifications, a bell of spec's closed list of icon buttons, inside the app alone: under
 * "Documents" the next version of each legal text that is a page, with the day it applies from, the
 * version in force till then and the way to its page, and, while a profile of the account keeps its
 * works on the server, that this can be turned off in Settings before then, or in their own menu by a learner who decides themselves; under "Goals" a line for
 * each goal of the profile by its latest end, with its day in the device's time zone and the way to
 * the cognitive map's Skills, the newest first; and on the owner's profile, under "Children's goals",
 * a line for each child and area whose goal ended, whose it was, and, while the child has none in
 * force, that the next one is set on the child's own map: a line of words, as nothing of a child's
 * opens from here. A red dot, and the button's description, while a
 * line holds what this device has not shown — a text's in `localStorage`, the device's, a goal's
 * ends in the profile's database —; opened, the dot goes. A line the learner removes stays removed
 * in the profile's database, a text's too. As the frame opens it reads the account too, and gives
 * the session the profile whose goal or ends changed — but for the frame that opens first on the
 * account the session has just read, whose profile is that reading. An api that gives no next
 * version, or a read that failed, leaves the ends alone, and with none "Nothing new yet".
 */
export function Bell() {
  const { language, words } = useLanguage();
  const chosen = useLearner();
  const id = useId();
  const consent = chosen?.consentGiven;
  const read = useCallback(
    async (api: Api) => {
      const legal = await readLegal(api, language);
      return pageNext(legal.next, consent).map((next) => ({
        next,
        current: versionsOf(legal, next.id).current,
      }));
    },
    [language, consent],
  );
  const answer = useRequest(read);
  // The profile as api holds it now, read as the frame opens: api ends a goal after an answer and
  // once its month is over, which the session's profile, read at the start, does not know. The
  // frame that opens first on the session's reading has it already: one GetAccount a start.
  const takeAccount = chosen?.takeAccount;
  // Asked once for this opening of the frame: StrictMode runs the effect that reads twice.
  const atStart = useRef<boolean | undefined>(undefined);
  const readProfile = useCallback(
    async (api: Api) => {
      atStart.current ??= takeAccount?.() ?? false;
      if (atStart.current) return undefined;
      return (await api.account.getAccount({})).account?.profiles;
    },
    [takeAccount],
  );
  const account = useRequest(readProfile);
  const now = account.status === "done" ? account.value : undefined;
  // Each reading is given to the session once, and only where the goal changed: a later change, as
  // SetGoal's answer, is never undone by a reading before it.
  const given = useRef<unknown>(undefined);
  useEffect(() => {
    if (now === undefined || chosen === undefined || given.current === now) return;
    given.current = now;
    for (const held of [chosen.learner, ...(chosen.children ?? [])]) {
      const read = now.find(({ profileId }) => profileId === held.profileId);
      if (
        read !== undefined &&
        goalState(read.goal, read.goalEnds) !== goalState(held.goal, held.goalEnds)
      ) {
        chosen.onSaved(read);
      }
    }
  }, [now, chosen]);
  const kept = useGoalEndsSeen(chosen?.learner.profileId ?? "", chosen?.device);
  const texts = (answer.status === "done" ? answer.value : []).filter(
    ({ next }) => !kept.gone.includes(textKey(next)),
  );
  const keys = texts.map(({ next }) => textKey(next));
  const goals = goalEndGroups(chosen?.learner.goalEnds ?? [], kept.gone);
  const children = childGoalEnds(chosen?.children ?? [], kept.gone, new Date());
  const ends = [...goals, ...children.map(({ group }) => group)];
  const [seen, setSeen] = useState(seenHere);
  const fresh =
    keys.filter((key) => !seen.includes(key)).length +
    (kept.ready
      ? ends.filter((goal) => goal.keys.some((key) => !kept.seen.includes(key))).length
      : 0);
  const see = () => {
    const all = [...new Set([...seenHere(), ...keys])];
    keepSeen(all);
    setSeen(all);
    kept.see(ends.flatMap((goal) => goal.keys));
  };
  return (
    <>
      <PopOver
        icon="notifications"
        label={words.text("bell.title")}
        className={fresh > 0 ? "nt-top-round nt-bell-new" : "nt-top-round"}
        describedBy={fresh > 0 ? `${id}-new` : undefined}
        popClassName="nt-pop-bell"
        gap={BELOW_BAR}
      >
        {(close) => (
          <BellWindow
            texts={texts}
            goals={goals}
            childGoals={children}
            storing={chosen?.storing === true}
            ownStoring={chosen !== undefined && keepsOwn(chosen.learner)}
            close={close}
            onSeen={see}
            remove={kept.remove}
            restore={kept.restore}
            openLegal={chosen?.openLegal}
          />
        )}
      </PopOver>
      {fresh > 0 ? (
        <span id={`${id}-new`} hidden>
          {words.text("bell.new", { count: String(fresh) })}
        </span>
      ) : null}
    </>
  );
}

/**
 * The tutor at the top right, shut until it comes: in its place and in the keyboard's order, named,
 * its tooltip saying it comes later; it opens nothing.
 */
function ShutTutor() {
  const { words } = useLanguage();
  const tooltip = useTooltip<HTMLButtonElement>(words.text("tutor-home.later"));
  return tooltip.wrap(
    <button
      ref={tooltip.host}
      type="button"
      className="nt-icon-only nt-top-round"
      aria-disabled="true"
      aria-label={words.text("icon.tutor")}
      onFocus={tooltip.onFocus}
      onBlur={tooltip.onBlur}
    >
      <Icon value="tutor" />
    </button>,
  );
}

/** The row of places, or the phone's tab bar, and the top right, for the place shown. */
export function ShellBar({
  place,
  inert = false,
}: {
  readonly place: Place;
  /** A screen stands over the frame: nothing of the row takes a press, the focus or a reader. */
  readonly inert?: boolean;
}) {
  const { words } = useLanguage();
  return (
    <div className="nt-shell-bar" inert={inert}>
      <nav className="nt-nav" aria-label={words.text("nav.title")}>
        <PlaceLink
          route={HOME}
          icon="nav-home"
          text={words.text("nav.home")}
          current={place === "home"}
        />
        <PlaceLink
          route={SUBJECTS}
          icon="nav-subjects"
          text={words.text("nav.subjects")}
          current={place === "subjects"}
        />
        <PlaceLink
          route={COGNITIVE_MAP}
          icon="nav-cognitive"
          text={words.text("nav.cognitive")}
          current={place === "cognitive"}
        />
      </nav>
      <header className="nt-shell-top">
        <Mark className="nt-mark nt-top-mark" />
        <div className="nt-top-pills">
          <TutorTime />
          <ShutTutor />
          <Bell />
          <LearnerMenu />
        </div>
      </header>
    </div>
  );
}
