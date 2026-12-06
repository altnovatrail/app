// The frame of Home, Subjects, the skill map and the cognitive map, as the mockup's `home`: from 600
// CSS px a row at the top — at its left a pill of the places, Home, Subjects and the cognitive map;
// at its right a pill of the ring of tutor time (TutorTime.tsx), the tutor, shut until it comes
// too, the notifications — the next versions of the legal texts and the ends of the profile's goal —
// and the profile's menu, which holds Settings and Help —, on a phone the three places as a tab bar
// at the bottom and the mark at the top left. A place is a link of the hash, the page shown marked
// as current.
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { GoalMark } from "../cognitive/GoalBar.tsx";
import {
  areaTitle,
  goalDay,
  goalEndedAt,
  goalEndKey,
  goalEndsShown,
  goalEndWords,
  goalState,
} from "../cognitive/goal.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { nextPage } from "../legal/LegalPages.tsx";
import { dayText, pageNext, readLegal, versionsOf } from "../legal/texts.ts";
import { Spark } from "./Brand.tsx";
import { BELOW_BAR } from "./hang.ts";
import { formatHash } from "./hash.ts";
import { Icon } from "./Icon.tsx";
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

/** A line of the bell: its tile, its title, what it says under it, and its button. */
function BellItem({
  tile,
  title,
  titleId,
  children,
}: {
  readonly tile: ReactNode;
  readonly title: string;
  readonly titleId?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="nt-bell-item">
      <span className="nt-bell-tile">{tile}</span>
      <span className="nt-bell-text">
        <b id={titleId}>{title}</b>
        {children}
      </span>
    </div>
  );
}

/**
 * The notifications, a bell of spec's closed list of icon buttons, inside the app alone: first the
 * next version of each legal text that is a page, with the day it applies from, the version in
 * force till then and the way to its page, and, while a profile of the account keeps its works on
 * the server, that this can be turned off in Settings before then; then the ends of the profile's
 * goal for the tutor, the newest first, each with its day in the device's time zone and the way to
 * the cognitive map's Skills. A red dot, and the button's description, while a notice is one this
 * device has not shown — a text's in `localStorage`, the device's, a goal's end in the profile's
 * database —; opened, the dot goes. As the frame opens it reads the account too, and gives the
 * session the profile whose goal or ends changed — but for the frame that opens first on the
 * account the session has just read, whose profile is that reading. An api that gives no next
 * version, or a read that failed, leaves the ends alone, and with none "Nothing new yet".
 */
export function Bell() {
  const { language, words } = useLanguage();
  const chosen = useLearner();
  const id = useId();
  const read = useCallback(
    async (api: Api) => {
      const legal = await readLegal(api, language);
      return pageNext(legal.next).map((next) => ({
        next,
        current: versionsOf(legal, next.id).current,
      }));
    },
    [language],
  );
  const answer = useRequest(read);
  // The profile as api holds it now, read as the frame opens: api ends a goal after an answer and
  // once its month is over, which the session's profile, read at the start, does not know. The
  // frame that opens first on the session's reading has it already: one GetAccount a start.
  const profileId = chosen?.learner.profileId;
  const takeAccount = chosen?.takeAccount;
  // Asked once for this opening of the frame: StrictMode runs the effect that reads twice.
  const atStart = useRef<boolean | undefined>(undefined);
  const readProfile = useCallback(
    async (api: Api) => {
      atStart.current ??= takeAccount?.() ?? false;
      if (atStart.current) return undefined;
      return (await api.account.getAccount({})).account?.profiles.find(
        (profile) => profile.profileId === profileId,
      );
    },
    [profileId, takeAccount],
  );
  const account = useRequest(readProfile);
  const now = account.status === "done" ? account.value : undefined;
  // Each reading is given to the session once, and only where the goal changed: a later change, as
  // SetGoal's answer, is never undone by a reading before it.
  const given = useRef<unknown>(undefined);
  useEffect(() => {
    if (now === undefined || chosen === undefined || given.current === now) return;
    given.current = now;
    const held = chosen.learner;
    if (goalState(now.goal, now.goalEnds) !== goalState(held.goal, held.goalEnds)) {
      chosen.onSaved(now);
    }
  }, [now, chosen]);
  const news = answer.status === "done" ? answer.value : [];
  const keys = news.map(({ next }) => `${next.id}@${next.version}`);
  const [seen, setSeen] = useState(seenHere);
  const ends = goalEndsShown(chosen?.learner.goalEnds ?? []);
  const endKeys = ends.map(goalEndKey);
  const endsSeen = useGoalEndsSeen(chosen?.learner.profileId ?? "", chosen?.device);
  const fresh =
    keys.filter((key) => !seen.includes(key)).length +
    (endsSeen.ready ? endKeys.filter((key) => !endsSeen.seen.includes(key)).length : 0);
  const see = () => {
    const all = [...new Set([...seenHere(), ...keys])];
    keepSeen(all);
    setSeen(all);
    endsSeen.see(endKeys);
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
          <>
            <h2 className="nt-pop-heading">{words.text("bell.title")}</h2>
            {news.length === 0 && ends.length === 0 ? (
              <div className="nt-bell-none">
                <span className="nt-bell-sign">
                  <Icon value="notifications" />
                </span>
                <b>{words.text("bell.none")}</b>
                <span>{words.text("bell.later")}</span>
              </div>
            ) : (
              <>
                <Seen shown={[...keys, ...endKeys].join(" ")} onSeen={see} />
                {news.map(({ next, current }) => {
                  const name = words.text(`legal.${next.id}`);
                  const version = String(next.version);
                  return (
                    <BellItem
                      key={next.id}
                      tile={<Icon value="bell-text" />}
                      title={words.text("bell.next-title", { text: name, version })}
                    >
                      <span>
                        {words.text("bell.next-when", {
                          date: dayText(language, next.inForceSince),
                        })}
                        {current === undefined
                          ? null
                          : ` ${words.text("bell.next-until", { version: String(current.version) })}`}
                      </span>
                      {chosen?.storing === true ? (
                        <span>{words.text("bell.next-storage")}</span>
                      ) : null}
                      <button
                        type="button"
                        className="nt-bell-read"
                        aria-label={words.text("legal.next-open", { text: name, version })}
                        onClick={() => chosen?.openLegal(nextPage(next.id))}
                      >
                        {words.text("legal.next-read", { version })}
                      </button>
                    </BellItem>
                  );
                })}
                {ends.map((end, index) => {
                  const at = goalEndedAt(end);
                  return (
                    <BellItem
                      key={goalEndKey(end)}
                      titleId={`${id}-end-${index}`}
                      tile={<GoalMark />}
                      title={words.text(goalEndWords(end.reason), {
                        area: areaTitle(end.area, language),
                      })}
                    >
                      {at === null ? null : <span>{goalDay(at, language)}</span>}
                      <button
                        type="button"
                        className="nt-bell-read"
                        aria-describedby={`${id}-end-${index}`}
                        onClick={() => {
                          close();
                          openSkills();
                        }}
                      >
                        {words.text("bell.goal-open")}
                      </button>
                    </BellItem>
                  );
                })}
              </>
            )}
          </>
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
