// The profile's menu, everything of the learner's screens that is not a place: the pill of the
// learner chosen — the avatar, the pseudonym and a chevron — at the top right of Home, Subjects and
// the skill map, the avatar alone on a phone, and at the end of a lesson's and a task's bar; behind
// it, as a pop-over, who is learning now and "Switch learner"; "Settings", the section for adults,
// where each profile's hints are set — on a child's profile behind the grown-ups' PIN, which opens in
// the menu's own place, "For grown-ups", and is asked at each opening, as the mockup's `later-switch`
// and `later-grownups`, and on an account with none yet is set past a fresh sign-in, where Settings
// opens, and which a screen asks for a grown-up's act on a child's profile, the goal set or the
// tutor's letter reported, the menu then opening on the PIN with what it is for —; "Help", open to every learner outside the PIN, a child's own under 18, in the menu's place
// too, each with a way back; "What we keep about you", the learner's own text of a profile under 18,
// in a sheet that reads it aloud; for a learner who gave the profile's consent themselves, the switch
// of keeping their works on the server — on, it asks on a screen of its own, off, it goes at once —,
// "Export my profile", and "Withdraw my consent" in red, with no PIN, whose question stands over the
// screen once the menu has closed; and "Sign out" last. The pill stands on each of those screens, so
// that an adult who hands the tablet over finds the switch on it.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { type Ref, useCallback, useEffect, useRef, useState } from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { Avatar } from "../account/Avatar.tsx";
import { ownGiven, switchOwnStorage } from "../account/children.ts";
import { noticeOf } from "../account/ownText.ts";
import { keyOfPad, PinPad } from "../account/PinPad.tsx";
import { usePinCheck } from "../account/PinSheet.tsx";
import { WithdrawOwn } from "../account/WithdrawOwn.tsx";
import { useApi } from "../api/ApiContext.tsx";
import { failureText } from "../api/words.ts";
import { ExportWindow } from "../export/ExportWindow.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { legalPage } from "../legal/LegalPages.tsx";
import { ReadLegalSheet } from "../legal/LegalSheet.tsx";
import { isPageText, type PageText } from "../legal/texts.ts";
import { GrownPin } from "../solving/GrownPin.tsx";
import { WorksWindow } from "../works/WorksWindow.tsx";
import { GROWN_UPS_ASKED, type GrownUpsAct } from "./grownUps.tsx";
import { HelpView } from "./Help.tsx";
import { BELOW_BAR } from "./hang.ts";
import { Icon } from "./Icon.tsx";
import type { IconValue } from "./icons.ts";
import { PopOver } from "./PopOver.tsx";
import { ADULTS, navigate, TUTOR } from "./router.ts";
import { OpeningWindow } from "./TaskOpening.tsx";

/** A row of a menu: its icon and its words, a target of the menu's whole width. */
export function MenuRow({
  icon,
  text,
  onPress,
  opens = false,
  tone,
  locked,
  ref,
}: {
  readonly icon: IconValue;
  readonly text: string;
  readonly onPress: () => void;
  /** A chevron at its end: it leads further, to a page or into the menu. */
  readonly opens?: boolean;
  /** Red, for a row that deletes. */
  readonly tone?: "delete";
  /** Behind the PIN: a lock before the chevron, and this name in place of the words. */
  readonly locked?: string;
  readonly ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className="nt-menu-row"
      data-tone={tone}
      aria-label={locked}
      onClick={onPress}
    >
      <span className="nt-menu-icon">
        <Icon value={icon} />
      </span>
      <span className="nt-menu-label">{text}</span>
      {locked === undefined ? null : (
        <span className="nt-menu-more">
          <Icon value="pin-lock" />
        </span>
      )}
      {opens ? (
        <span className="nt-menu-more">
          <Icon value="more" />
        </span>
      ) : null}
    </button>
  );
}

/**
 * The learner's own switch of keeping their works on the server: on, it closes the menu and asks, on a
 * screen of its own; off, it goes at once under the cover, the menu open, and says what failed.
 */
function KeepRow({
  chosen,
  onAsk,
}: {
  readonly chosen: NonNullable<ReturnType<typeof useLearner>>;
  readonly onAsk: () => void;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const { learner, onSaved, onFailed, followStorage } = chosen;
  const on = learner.workStorage;
  const press = async () => {
    if (waiting) return;
    if (!on) return onAsk();
    setSaid(undefined);
    setWaiting(true);
    const result = await switchOwnStorage(api, learner.profileId, undefined);
    setWaiting(false);
    if (result.kind === "given") {
      onSaved(result.profile);
      followStorage?.(result.profile);
    } else if (result.kind === "failed") {
      setSaid(failureText(result.failure, words));
      onFailed(result.failure);
    }
  };
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-disabled={waiting || undefined}
        className="nt-menu-row"
        onClick={() => void press()}
      >
        <span className="nt-menu-icon">
          <Icon value="keep-works" />
        </span>
        <span className="nt-menu-label">{words.text("keep.switch")}</span>
        <span className="nt-menu-switch" />
      </button>
      {said === undefined ? null : (
        <p role="alert" className="nt-error nt-menu-said">
          {said}
        </p>
      )}
      {waiting ? <OpeningWindow words="keep.off" /> : null}
    </>
  );
}

/**
 * The grown-ups' PIN in the menu's place: "For grown-ups", "Enter the PIN", what a wrong one left,
 * four dots and the keypad, the digits by the keys and the keyboard; the right one opens Settings,
 * or does the act a screen asked it for, which stands under "Enter the PIN".
 */
function MenuPin({
  heading,
  act,
  onRight,
}: {
  readonly heading: Ref<HTMLHeadingElement>;
  readonly act: GrownUpsAct | undefined;
  readonly onRight: () => void;
}) {
  const { words } = useLanguage();
  const { pin, said, checking, digit, back } = usePinCheck(onRight);
  const keys = useRef({ digit, back });
  keys.current = { digit, back };
  // The keypad's keys are buttons; the keyboard's digits come to it too, wherever the focus is
  // while the PIN stands in the menu's place.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = keyOfPad(event.key);
      if (key === undefined) return;
      event.preventDefault();
      if (key === "delete") keys.current.back();
      else keys.current.digit(key);
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
  return (
    <div className="nt-menu-pin">
      <h2 ref={heading} tabIndex={-1}>
        {words.text("learner.grown-ups")}
      </h2>
      {said === undefined ? (
        <p className="nt-menu-pin-line">{words.text("learner.pin")}</p>
      ) : (
        <p className="nt-menu-pin-line" data-wrong="true" role="alert">
          {said}
        </p>
      )}
      {act === undefined ? null : <p className="nt-menu-pin-why">{act.why}</p>}
      {act?.note === undefined ? null : <p className="nt-menu-pin-note">{act.note}</p>}
      <PinPad entered={pin.length} onDigit={digit} onDelete={back} />
      {checking ? <OpeningWindow words="pin.checking" /> : null}
    </div>
  );
}

/**
 * What the menu holds: its rows, or Help or the PIN in their place. The focus goes to the heading
 * of either when it opens and back to its row when the rows come back, as what it stood on is gone.
 */
function MenuBody({
  close,
  act,
  onAct,
  onLeaveAct,
  onSheet,
  onExport,
  onWithdraw,
  onWorks,
}: {
  readonly close: () => void;
  /** The act a screen asked the PIN for: the menu opens on the PIN. */
  readonly act: GrownUpsAct | undefined;
  /** The PIN entered for the act. */
  readonly onAct: () => void;
  /** Back to the menu's rows with no PIN: the act is let go. */
  readonly onLeaveAct: () => void;
  readonly onSheet: (page: PageText) => void;
  readonly onExport: () => void;
  readonly onWithdraw: () => void;
  readonly onWorks: () => void;
}) {
  const chosen = useLearner();
  const { words } = useLanguage();
  const [view, setView] = useState<"rows" | "help" | "pin">(act === undefined ? "rows" : "pin");
  const heading = useRef<HTMLHeadingElement>(null);
  const helpRow = useRef<HTMLButtonElement>(null);
  const settingsRow = useRef<HTMLButtonElement>(null);
  const left = useRef<"help" | "pin">(act === undefined ? "help" : "pin");
  // The menu opens on its rows with the focus where the pop-over puts it; only a move between the
  // rows and Help or the PIN takes it, and an opening on the PIN.
  const moved = useRef(act !== undefined);
  useEffect(() => {
    if (!moved.current) return;
    if (view !== "rows") heading.current?.focus();
    else (left.current === "pin" ? settingsRow : helpRow).current?.focus();
  }, [view]);
  if (chosen === undefined) return null;
  const { learner } = chosen;
  const show = (to: "rows" | "help" | "pin") => {
    moved.current = true;
    if (to !== "rows") left.current = to;
    setView(to);
  };
  const settings = () => {
    close();
    if (chosen.openSettings === undefined) navigate(ADULTS);
    else chosen.openSettings();
  };
  const notice = noticeOf(learner);
  if (view !== "rows") {
    return (
      <>
        <button
          type="button"
          className="nt-menu-back"
          onClick={() => {
            onLeaveAct();
            show("rows");
          }}
        >
          <Icon value="back" />
          {words.text("learner.back")}
        </button>
        {view === "pin" ? (
          <MenuPin
            heading={heading}
            act={act}
            onRight={() => {
              if (act === undefined) settings();
              else {
                onAct();
                close();
              }
            }}
          />
        ) : (
          <HelpView
            heading={heading}
            child={learner.ageCategory !== "adult"}
            onPage={(page) => {
              close();
              if (isPageText(page)) onSheet(page);
              else chosen.openLegal(legalPage(page));
            }}
            onTutor={() => {
              close();
              navigate(TUTOR);
            }}
          />
        )}
      </>
    );
  }
  return (
    <>
      <p className="nt-menu-caption">{words.text("learner.now")}</p>
      <p className="nt-menu-current">
        <Avatar code={learner.avatar} size="menu" />
        <span className="nt-menu-who">
          <span className="nt-learner-name">{learner.pseudonym}</span>
          <span className="nt-menu-whose">
            {words.text(learner.owner ? "learner.yours" : "choose.learner")}
          </span>
        </span>
      </p>
      {/* Each that leaves closes the menu first: what it opens takes the screen's place. */}
      <MenuRow
        icon="switch-learner"
        text={words.text("learner.switch")}
        onPress={() => {
          close();
          chosen.switchLearner();
        }}
      />
      <hr />
      <MenuRow
        ref={settingsRow}
        icon="settings"
        text={words.text("learner.settings")}
        opens
        {...(chosen.settingsLocked === true
          ? { locked: words.text("learner.settings-locked") }
          : {})}
        onPress={() =>
          chosen.settingsLocked === true && chosen.grownUpsPin?.state !== "sign-in"
            ? show("pin")
            : settings()
        }
      />
      <MenuRow
        ref={helpRow}
        icon="help"
        text={words.text("icon.help")}
        opens
        onPress={() => show("help")}
      />
      {notice === undefined ? null : (
        <MenuRow
          icon="own-text"
          text={words.text("notice.row")}
          onPress={() => {
            close();
            onSheet(notice);
          }}
        />
      )}
      {ownGiven(learner) ? (
        <>
          <hr />
          {chosen.askKeeping === undefined ? null : (
            <KeepRow
              chosen={chosen}
              onAsk={() => {
                close();
                chosen.askKeeping?.();
              }}
            />
          )}
          {chosen.learner.workStorage ? (
            <MenuRow
              icon="kept-works"
              text={words.text("works.mine")}
              opens
              onPress={() => {
                close();
                onWorks();
              }}
            />
          ) : null}
          <MenuRow
            icon="export"
            text={words.text("export.row-mine")}
            onPress={() => {
              close();
              onExport();
            }}
          />
          <MenuRow
            icon="withdraw"
            text={words.text("own.withdraw")}
            tone="delete"
            onPress={() => {
              close();
              onWithdraw();
            }}
          />
        </>
      ) : null}
      <hr />
      <MenuRow
        icon="sign-out"
        text={words.text("signout.button")}
        onPress={() => {
          close();
          chosen.signOut();
        }}
      />
    </>
  );
}

/** The pill of the learner chosen and its menu; none with no learner, as in a screen's own test. */
export function LearnerMenu() {
  const chosen = useLearner();
  const { words } = useLanguage();
  // The text of Help whose sheet stands over the screen, once the menu has closed.
  const [sheet, setSheet] = useState<PageText | undefined>(undefined);
  const [exporting, setExporting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [listing, setListing] = useState(false);
  // The act a screen asked the PIN for, till the PIN is entered or the menu lets it go; the menu
  // closed, the focus goes back to what the screen names.
  const [act, setAct] = useState<GrownUpsAct | undefined>(undefined);
  const now = useRef<GrownUpsAct | undefined>(undefined);
  const [closed, setClosed] = useState<GrownUpsAct | undefined>(undefined);
  useEffect(() => {
    const asked = (event: Event) => {
      now.current = (event as CustomEvent<GrownUpsAct>).detail;
      setAct(now.current);
    };
    window.addEventListener(GROWN_UPS_ASKED, asked);
    return () => window.removeEventListener(GROWN_UPS_ASKED, asked);
  }, []);
  const letGo = useCallback(() => {
    const was = now.current;
    now.current = undefined;
    setAct(undefined);
    was?.onCancel?.();
    return was;
  }, []);
  const entered = useCallback(() => {
    const was = now.current;
    now.current = undefined;
    setAct(undefined);
    setClosed(was);
    was?.onRight();
  }, []);
  useEffect(() => {
    if (closed === undefined) return;
    const to = closed.back?.() ?? null;
    if (to?.isConnected === true) to.focus();
    setClosed(undefined);
  }, [closed]);
  if (chosen === undefined) return null;
  const { pseudonym, avatar } = chosen.learner;
  // With no PIN on the account though a child is there, it is set first, past a fresh sign-in, in
  // the sheets grown-up mode sets it in.
  const state = chosen.grownUpsPin?.state;
  const unset = state === "sign-in" || state === "none";
  return (
    <>
      <PopOver
        label={words.text("learner.menu")}
        buttonLabel={words.text("learner.menu-button", { pseudonym })}
        className="nt-learner-pill nt-glass"
        popClassName="nt-pop-menu nt-pop-profile"
        gap={BELOW_BAR}
        asked={unset ? undefined : act}
        onClosed={() => {
          const was = letGo();
          if (was !== undefined) setClosed(was);
        }}
        caption={
          <>
            <Avatar code={avatar} size="pill" />
            <span className="nt-learner-name">{pseudonym}</span>
            <span className="nt-learner-chevron">
              <Icon value="menu-open" />
            </span>
          </>
        }
      >
        {(close) => (
          <MenuBody
            close={close}
            act={unset ? undefined : act}
            onAct={entered}
            onLeaveAct={letGo}
            onSheet={setSheet}
            onExport={() => setExporting(true)}
            onWithdraw={() => setWithdrawing(true)}
            onWorks={() => setListing(true)}
          />
        )}
      </PopOver>
      {act === undefined || !unset ? null : (
        <GrownPin
          of={{ title: words.text("learner.grown-ups"), line: act.why }}
          onRight={entered}
          onCancel={letGo}
        />
      )}
      {sheet === undefined ? null : (
        <ReadLegalSheet id={sheet} onClose={() => setSheet(undefined)} onPage={chosen.openLegal} />
      )}
      {listing && chosen.device !== undefined ? (
        <WorksWindow
          profileId={chosen.learner.profileId}
          name={pseudonym}
          action={Action.LEARNING}
          device={chosen.device}
          onClose={() => setListing(false)}
        />
      ) : null}
      {exporting ? (
        <ExportWindow
          of={{ what: "profile", profile: chosen.learner, own: true }}
          onSaved={() => setExporting(false)}
          onFailed={chosen.onFailed}
          onClose={() => setExporting(false)}
        />
      ) : null}
      {withdrawing ? (
        <WithdrawOwn
          learner={chosen.learner}
          onWithdrawn={(profileId) => {
            setWithdrawing(false);
            chosen.onWithdrawn?.(profileId);
          }}
          onFailed={chosen.onFailed}
          onClose={() => setWithdrawing(false)}
        />
      ) : null}
    </>
  );
}

/**
 * The profile's pill on a screen of a lesson or a task that has no top bar of its own — a lesson's
 * end, a lesson or a task not read, a task already over —, as on every screen of the profile;
 * none with no learner.
 */
export function ProfilePill({ className }: { readonly className: string }) {
  const chosen = useLearner();
  if (chosen === undefined) return null;
  return (
    <header className={className}>
      <LearnerMenu />
    </header>
  );
}
