// The way into the app: the sign-in, the invite code of a user with no account with the legal texts
// it accepts, the owner's own profile and the choice of the learner, each a screen of its own in the
// language of the device; the sign-out asks nothing and erases nothing. On the choice, once the
// account holds a child, the owner's profile opens with the grown-ups' PIN, as adding a learner does
// once the PIN is set, and a PIN forgotten there is set anew past a fresh sign-in; adding a learner
// stands in the choice's place, step by step, and in the section's, from its list, where it ends on
// the new child's page. The app below it opens only once a learner is chosen, so that nothing of it
// opens before the device has erased what an account other than the one api names left there. The
// section for adults opens from the choice of the learner and from the bar above the learner's
// screens, in place of either, while the account is open — behind the PIN, asked at each opening,
// while a child's profile is chosen or none is and the account holds a child: the menu of a child's
// profile asks it in its place, and the section's address reached otherwise asks it over the page —;
// a profile it changes or deletes, the other tabs hear of by BroadcastChannel, and a change or a
// deletion they tell of comes here; a child's profile deleted leaves the account at once. A learner's
// profile that waits for their own consent opens on the step where they give it, in place of the
// learner's screens — one whose parent's consent stands may withdraw it there instead, and one at
// whose profile an adult had switched the storage of the works on is then asked whether to keep it,
// before anything of theirs goes to the server —, and one who gave it withdraws it from the profile's
// menu, which deletes the profile as Settings does. A child's profile shut till its age is given
// again opens with the PIN on the steps of the age, in the choice's place, and a child's page in the
// section opens the same steps in the section's, which end back on the page. A deactivated account
// opens on its own screen in place of the choice, at every sign-in, and goes back to the choice once
// returned; a legal text asked anew stands in place of the owner's screens, the terms first and then
// each child's consent, and in place of a teen's who agreed themselves, until it is answered or put
// off, and the card of the owner's profile says so; a deactivated child's card opens its own window, past the PIN but for a teen who agreed
// themselves, and Settings deactivates, returns and deletes a child's profile and the account, which
// the other tabs hear of. The legal pages show at any step, before signing in too, from the sign-in
// screen, from the section's first page and from the steps of adding a learner, and their bar goes
// back to where they were opened from; the section's first page tells of a text's next version and
// opens its page. So does the license of a module's version, opened from a module's card on Home, in
// the language of the learner's screens while a learner is chosen, and closed home; and so does the
// page on the AI tutor, opened from Home too, which opens the page of who runs this copy, whose bar
// comes back to it.
import {
  type Account,
  ConsentGiver,
  type Profile,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AdultSection, PROFILE_PAGE } from "../adults/AdultSection.tsx";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import {
  ADULTS,
  HOME,
  LEGAL,
  MODULE_LICENSE,
  navigate,
  type Route,
  TUTOR,
  useRoute,
} from "../app/router.ts";
import { Waiting } from "../app/Waiting.tsx";
import { useDeployment, useStorage } from "../boot/Boot.tsx";
import { Held, Offline, ReadFailed, StorageGone } from "../boot/Screens.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LegalPages, legalPage, OPERATOR } from "../legal/LegalPages.tsx";
import {
  accountTexts,
  type Legal,
  PARENT_TEXT,
  type PageText,
  readLegal,
  STORAGE_TEXT,
  TEEN_TEXT,
} from "../legal/texts.ts";
import { KeyHolderProvider, keyed, useTabHolder } from "../ownkey/OwnKeyContext.tsx";
import { LicensePages } from "../packages/LicensePage.tsx";
import { usePackages } from "../packages/PackagesContext.tsx";
import { FreshSignIn } from "../signin/FreshSignIn.tsx";
import { useSignIn } from "../signin/SignInContext.tsx";
import { SignInScreen } from "../signin/SignInScreen.tsx";
import type { Device } from "../storage/device.ts";
import { TutorPages } from "../tutor/TutorPage.tsx";
import { drawPicture } from "../works/picture.ts";
import { createFollower } from "../works/switched.ts";
import { AccountOff } from "./AccountOff.tsx";
import { type AddFlow, AddLearner } from "./AddLearner.tsx";
import { AgeAgain, type AgeFlow } from "./AgeAgain.tsx";
import { ChooseScreen } from "./ChooseScreen.tsx";
import { ageShut, asksStorage, learnerDecides, waitsForOwn } from "./children.ts";
import { agreedSelf, profileOff } from "./deactivation.ts";
import { type InviteDraft, InviteScreen } from "./InviteScreen.tsx";
import { KeepWorks, optsOut } from "./KeepWorks.tsx";
import { LearnerLanguage } from "./LearnerLanguage.tsx";
import { LearnerTextFirst } from "./LearnerText.tsx";
import { NewPin } from "./NewPin.tsx";
import { OffCard, OwnOff } from "./OffWindows.tsx";
import { OwnConsent } from "./OwnConsent.tsx";
import { OwnerProfileScreen } from "./OwnerProfileScreen.tsx";
import { PinSheet } from "./PinSheet.tsx";
import { Renew, type RenewDone } from "./Renew.tsx";
import { asksOwn, asksTerms, childrenAsked, ownerAsked } from "./renewal.ts";
import { Session } from "./session.ts";
import {
  accountIn,
  accountMessage,
  deletedMessage,
  deletedOf,
  PROFILES_CHANNEL,
  profileMessage,
  profileOf,
} from "./settings.ts";

/** The grown-ups' PIN of the account, as the screen that asks it needs to know. */
export interface GrownUpsPin {
  /**
   * `set`, and it is asked; `none`, and the grown-up who asks sets it; `sign-in`, none though the
   * account holds a child: only a fresh sign-in shows that a grown-up sets it.
   */
  readonly state: "set" | "none" | "sign-in";
  /** The PIN was set, by this screen or on another device. */
  readonly onSet: () => void;
}

/** The PIN of an account as it stands. */
function pinState(account: Account): GrownUpsPin["state"] {
  if (account.pinSet) return "set";
  return account.profiles.some((profile) => !profile.owner) ? "sign-in" : "none";
}

/** The learner chosen, and what the bar above the learner's screens does. */
export interface Learner {
  readonly learner: Profile;
  readonly switchLearner: () => void;
  readonly signOut: () => void;
  /** Opens a legal page, whose bar goes back home: the adult's Help leads to three. */
  readonly openLegal: (page: Route) => void;
  /** api changed the profile on a learner's screen — its voicing: the session takes it. */
  readonly onSaved: (profile: Profile) => void;
  /** A request of a learner's screen about the profile did not go through. */
  readonly onFailed: (failure: Failure) => void;
  /**
   * The learner withdrew their own consent, and api deleted the profile: it leaves the account and
   * the device. None in a screen's own test.
   */
  readonly onWithdrawn?: (profileId: string) => void;
  /**
   * Whether the profile is as `GetAccount` just named it to the session, true once a reading: the
   * bell of the frame that opens first on it reads no account again, and a screen where api may end
   * a goal takes it before the frame does. None in a screen's own test, whose bell reads.
   */
  readonly takeAccount?: () => boolean;
  /** A profile of the account keeps its works on the server: the bell says it can be turned off. */
  readonly storing?: boolean;
  /**
   * The children of the account, but those deactivated, on its owner's profile alone: the bell tells
   * how their goals ended.
   */
  readonly children?: readonly Profile[];
  /** Settings is behind the grown-ups' PIN on this profile: a child's. */
  readonly settingsLocked?: boolean;
  /** The account's PIN, for what asks it on a learner's screen. None in a screen's own test. */
  readonly grownUpsPin?: GrownUpsPin;
  /**
   * Asks a learner who decides on the storage of their works, on a screen of its own in place of this
   * one, whether to switch it on. None in a screen's own test.
   */
  readonly askKeeping?: () => void;
  /** Sends the works of this device after the learner switched their storage, or takes their marks off. */
  readonly followStorage?: (changed: Profile) => void;
  /** Opens Settings, its PIN passed where it has one. None in a screen's own test. */
  readonly openSettings?: () => void;
  /**
   * Opens the consent asked anew: a learner's own in place of this screen, or for a child the
   * section, whose PIN comes first and whose first page is then the question. None in a screen's own
   * test.
   */
  readonly answerRenewal?: () => void;
  /** The text of the consent given here, whose next version the bell tells: a parent's, for a child, or the learner's own. */
  readonly consentGiven?: typeof PARENT_TEXT | typeof TEEN_TEXT;
  /**
   * The device, whose profile database keeps the goal's ends the bell has shown; none in a screen's
   * own test.
   */
  readonly device?: Device;
}

const LearnerContext = createContext<Learner | undefined>(undefined);

export const LearnerProvider = LearnerContext.Provider;

/** The learner chosen; none outside the gate, as in a screen's own test. */
export function useLearner(): Learner | undefined {
  return useContext(LearnerContext);
}

export function AccountGate({ children }: { readonly children: ReactNode }) {
  const api = useApi();
  const { device } = useStorage();
  const service = useSignIn();
  const { checks } = usePackages();
  const { signIn } = useDeployment();
  const { projectId, apiKey } = signIn;
  const session = useMemo(
    () => new Session({ api, device, service, project: { projectId, apiKey }, checks }),
    [api, device, service, projectId, apiKey, checks],
  );
  useEffect(() => {
    session.start();
    return () => session.stop();
  }, [session]);
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  // The own key is in memory while the owner profile of the category adult is the learner chosen,
  // and leaves it with that profile: "Switch learner", the sign-out, another account.
  const holder = useTabHolder(device);
  const owner = state.step === "learning" && keyed(state.learner) ? state.learner.profileId : "";
  // Only whether the holder is open for the owner profile: a refusal noted renders nothing here.
  const opened = useSyncExternalStore(holder.subscribe, () => {
    const held = holder.snapshot();
    return held.status === "open" && held.profileId === owner;
  });
  useEffect(() => {
    if (owner === "") holder.close();
    else void holder.open(owner);
  }, [holder, owner]);
  const [left, setLeft] = useState(false);
  // The account deleted here, whose link with Google may have stayed: the sign-in screen says so.
  const [linked, setLinked] = useState(false);
  const { language, words } = useLanguage();
  const route = useRoute();
  // Where the legal pages' close goes back to: home, unless the section opened them. Memory alone,
  // as the profile the section chose: after a reload, home.
  const [legalBack, setLegalBack] = useState<Route>(HOME);
  // Whether the legal pages were opened from a learner's screens, which they then speak as.
  const [legalOfLearner, setLegalOfLearner] = useState(false);
  // What the owner typed and ticked on the invite code's screen, kept while the legal pages stand in
  // its place, and dropped once the step is over: the account made, or signed out.
  const inviteDraft = useRef<InviteDraft | undefined>(undefined);
  useEffect(() => {
    if (state.step !== "invite") inviteDraft.current = undefined;
  }, [state.step]);
  // "Who is learning?": the grown-ups' PIN it asks over itself — before the owner's profile while
  // the account holds a child, and before adding a learner once the PIN is set —, and the steps of
  // adding a learner in its place or in the section's, held while the whole text of a parent's
  // consent stands in theirs. Begun again, as a PIN set meanwhile on another device asks, they are
  // drawn anew. Adding from the section asks the PIN as well once it is set, unless the section asked it at
  // its opening; a child added there is
  // the page the section opens on.
  const [pinFor, setPinFor] = useState<"owner" | "add" | undefined>(undefined);
  // A PIN forgotten on the choice: the fresh sign-in, then the new PIN, for what the PIN was to open —
  // the owner's profile, adding a learner, or the age of the child's profile named.
  const [forgot, setForgot] = useState<
    | {
        readonly step: "sign-in" | "new";
        readonly for: "owner" | "add" | "age" | "off";
        readonly profileId?: string;
      }
    | undefined
  >(undefined);
  const [sectionPin, setSectionPin] = useState(false);
  // The section's PIN where the account holds a child and has none: signed in again, it is set.
  const [sectionSigned, setSectionSigned] = useState(false);
  // Whom the section was opened for past the PIN, or with none asked — the choice, "", or a learner —,
  // until it is left or its account closes: it asks the PIN again at each opening, and of no one else.
  const [unlockedFor, setUnlockedFor] = useState<string | undefined>(undefined);
  const [adding, setAdding] = useState<"who" | "settings" | undefined>(undefined);
  const [added, setAdded] = useState<string | undefined>(undefined);
  const addFlow = useRef<AddFlow | undefined>(undefined);
  // A child's age given again: the PIN asked on the choice for a profile shut till then, and the
  // steps, from the choice or from the child's page in the section, held while the whole text of a
  // parent's consent stands in theirs.
  const [agePin, setAgePin] = useState<string | undefined>(undefined);
  // A deactivated child's card on the choice: the PIN asked for it, its window past the PIN, or the
  // window of a teen who agreed themselves, opened with none.
  const [offFor, setOffFor] = useState<
    { readonly profileId: string; readonly step: "pin" | "card" | "own" } | undefined
  >(undefined);
  const [restating, setRestating] = useState<
    { readonly profileId: string; readonly from: "who" | "settings" } | undefined
  >(undefined);
  const ageHeld = useRef<AgeFlow | undefined>(undefined);
  // The learner asked to switch the storage of their works on from their menu: the question stands in
  // the screens' place, held while the whole text of the consent stands in its own.
  const [keepingFor, setKeepingFor] = useState<string | undefined>(undefined);
  const learning = state.step === "learning" ? state.learner.profileId : undefined;
  useEffect(() => {
    if (keepingFor !== undefined && keepingFor !== learning) setKeepingFor(undefined);
  }, [keepingFor, learning]);
  // The texts asked anew. Which of the questions in a row stands is what api still asks; how many were
  // answered in this row is for its count alone. "Not now" at a child's puts the rest off till the
  // owner's profile or the section is opened again, and a learner's own till theirs is, unless they
  // open it from what is closed; one child's is opened from its page or its card on the choice.
  const [renewed, setRenewed] = useState(0);
  const [renewLater, setRenewLater] = useState(false);
  const [ownLater, setOwnLater] = useState<string | undefined>(undefined);
  const [renewing, setRenewing] = useState<
    { readonly profileId: string; readonly from: "who" | "settings" } | undefined
  >(undefined);
  // The section was opened from a child's screen for its question alone: past it, that screen again.
  const [renewBack, setRenewBack] = useState<"going" | "there" | undefined>(undefined);
  // The learner who has just given their own consent in this tab: it says the same as their own text.
  const [agreedFor, setAgreedFor] = useState<string | undefined>(undefined);
  const open = state.step === "choose" || state.step === "learning";
  const inSection = route.screen === ADULTS.screen || route.screen === LEGAL.screen;
  const opener = !open ? undefined : state.step === "learning" ? state.learner.profileId : "";
  const sectionFor = inSection ? opener : undefined;
  // From a child's profile or the choice, once a child is there, the section asks the PIN; opened
  // with none, a child added in it asks none until the section is left.
  const guarded =
    open &&
    state.account.profiles.some((profile) => !profile.owner) &&
    (state.step === "choose" || !state.learner.owner);
  // The learner's own profile deactivated or shut in the section opened from it sends the session to
  // the choice: the section stays open past the PIN given, now the choice's.
  const [lastFor, setLastFor] = useState(sectionFor);
  if (lastFor !== sectionFor) {
    setLastFor(sectionFor);
    if (sectionFor === "" && lastFor !== undefined && unlockedFor === lastFor) setUnlockedFor("");
  }
  const unlocked = sectionFor !== undefined && unlockedFor === sectionFor;
  useEffect(() => {
    if (sectionFor === undefined) {
      setUnlockedFor(undefined);
      setSectionSigned(false);
    }
  }, [sectionFor]);
  useEffect(() => {
    if (sectionFor !== undefined && !guarded) setUnlockedFor(sectionFor);
  }, [sectionFor, guarded]);
  useEffect(() => {
    if (state.step !== "choose") {
      setPinFor(undefined);
      setForgot(undefined);
      setAgePin(undefined);
      setOffFor(undefined);
    }
    if (
      renewing !== undefined &&
      (renewing.from === "who" ? state.step !== "choose" : !inSection)
    ) {
      setRenewing(undefined);
    }
    const over = restating?.from === "who" ? state.step !== "choose" : !open || !inSection;
    if (restating !== undefined && over) {
      setRestating(undefined);
      ageHeld.current = undefined;
    }
    const ended = adding === "who" ? state.step !== "choose" : !open || !inSection;
    if (adding !== undefined && ended) {
      setAdding(undefined);
      addFlow.current = undefined;
    }
  }, [state.step, open, inSection, adding, restating, renewing]);
  // The owner's screens left: the questions put off are asked at the next opening.
  const ownersOpen =
    (state.step === "learning" && state.learner.owner) || (open && inSection && unlocked);
  useEffect(() => {
    if (!ownersOpen) {
      setRenewLater(false);
      setRenewed(0);
    }
  }, [ownersOpen]);
  useEffect(() => {
    if (ownLater !== undefined && ownLater !== learning) setOwnLater(undefined);
  }, [ownLater, learning]);
  const answered = open && (renewLater || !ownerAsked(state.account));
  useEffect(() => {
    if (renewBack === undefined) return;
    if (!inSection) {
      if (renewBack === "there") setRenewBack(undefined);
    } else if (answered) {
      setRenewBack(undefined);
      navigate(HOME);
    } else setRenewBack("there");
  }, [renewBack, inSection, answered]);
  // A deactivated account has no section: once returned, the choice comes, not Settings.
  const off = state.step === "off";
  useEffect(() => {
    if (off && route.screen === ADULTS.screen) navigate(HOME);
  }, [off, route.screen]);
  useEffect(() => {
    if (route.screen !== ADULTS.screen) setAdded(undefined);
    if (!open || route.screen !== ADULTS.screen) setSectionPin(false);
  }, [route.screen, open]);
  const openLegal = useCallback((back: Route, page: Route = LEGAL, ofLearner = false) => {
    setLegalBack(back);
    setLegalOfLearner(ofLearner);
    navigate(page);
  }, []);
  // One channel for the tab, which tells the others of a profile api changed or deleted here and
  // hears theirs.
  const channel = useRef<BroadcastChannel | undefined>(undefined);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const opened = new BroadcastChannel(PROFILES_CHANNEL);
    opened.onmessage = (event: MessageEvent) => {
      const changed = profileOf(event.data);
      if (changed !== undefined) session.profileChanged(changed);
      const deleted = deletedOf(event.data);
      if (deleted !== undefined) void session.profileDeleted(deleted);
      const account = accountIn(event.data);
      if (account === "changed") void session.reread();
      else if (account === "deleted") leaveDeleted.current();
    };
    channel.current = opened;
    return () => {
      channel.current = undefined;
      opened.close();
    };
  }, [session]);

  // A profile api changed — in the section or on a learner's screen —: the session's, and the other
  // tabs'.
  const onSaved = useCallback(
    (changed: Profile) => {
      session.profileChanged(changed);
      channel.current?.postMessage(profileMessage(changed));
    },
    [session],
  );
  // The device follows the switches of the storage of the learner chosen, one follower for all of them.
  const follower = useMemo(
    () =>
      learning === undefined
        ? undefined
        : createFollower({
            api,
            device,
            profileId: learning,
            draw: drawPicture,
            onProfile: onSaved,
          }),
    [api, device, learning, onSaved],
  );
  const learner = state.step === "learning" ? state.learner : undefined;
  useEffect(() => {
    if (learner !== undefined) follower?.heard(learner);
  }, [follower, learner]);
  // What did not go to the server before goes as the learner's screens open, and as the connection
  // comes back; what an adult switched on goes no further before the learner, who decides now, answers.
  const latest = useRef(learner);
  latest.current = learner;
  const keeps = learner?.workStorage === true && !asksStorage(learner) && !waitsForOwn(learner);
  useEffect(() => {
    if (!keeps || follower === undefined) return;
    const resume = () => {
      if (latest.current !== undefined) void follower.resume(latest.current);
    };
    resume();
    window.addEventListener("online", resume);
    return () => window.removeEventListener("online", resume);
  }, [keeps, follower]);
  const onFailed = useCallback((failure: Failure) => session.profileFailed(failure), [session]);
  // A profile api deleted — a child's in Settings, or a learner's by their own withdrawal: gone from
  // this tab at once, and from the others.
  const onDeleted = useCallback(
    (profileId: string) => {
      void session.profileDeleted(profileId);
      channel.current?.postMessage(deletedMessage(profileId));
    },
    [session],
  );
  const takeAccount = useCallback(() => session.takeReading(), [session]);
  // The account api deactivated or returned: the session's, and the other tabs read it again.
  const onAccountChanged = useCallback(
    (account: Account) => {
      void session.accountChanged(account);
      channel.current?.postMessage(accountMessage());
    },
    [session],
  );
  // The account api deleted, here or in another tab: signed out, and everything of it erased here;
  // the other tabs are told first, so that they let go of what they hold.
  const leaveDeleted = useRef(() => {});
  leaveDeleted.current = () => {
    setLeft(false);
    setLinked(false);
    navigate(HOME);
    void session.accountDeleted();
  };
  const onAccountDeleted = useCallback((linkLeft: boolean) => {
    channel.current?.postMessage(accountMessage("deleted"));
    leaveDeleted.current();
    setLinked(linkLeft);
  }, []);
  // A question asked anew, in place of the screen: what its answer did goes where the change itself
  // would, and the next of the questions follows by what api still asks.
  const renewDone: RenewDone = {
    onAccount: (account) => {
      setRenewed((count) => count + 1);
      // Deactivated from the ways out, or accepted: the session keeps the step where it may.
      if (account.deactivation === undefined) session.textsAccepted(account);
      else void session.accountChanged(account);
      channel.current?.postMessage(accountMessage());
    },
    onProfile: (changed) => {
      setRenewed((count) => count + 1);
      setRenewing(undefined);
      onSaved(changed);
    },
    onWithdrawn: onDeleted,
    onAccountDeleted,
  };
  /** The owner's questions in a row: the terms, then each child; none left, or the rest put off. */
  const ownersQuestion = (account: Account, back: Route, onLeave: () => void) => {
    const owner = account.profiles.find((profile) => profile.owner);
    const children = childrenAsked(account);
    const terms = asksTerms(account);
    const [child] = children;
    if (owner === undefined || (!terms && (renewLater || child === undefined))) return undefined;
    const kind = terms ? "terms" : "parent";
    const of = renewed + (terms ? 1 : 0) + children.length;
    return (
      <Renew
        key={terms || child === undefined ? "terms" : child.profileId}
        kind={kind}
        profile={terms || child === undefined ? owner : child}
        accepted={acceptedBefore(account, terms ? undefined : child)}
        step={{ at: renewed + 1, of }}
        done={renewDone}
        onFailed={onFailed}
        // The terms hold the owner's own screens shut; a child's question does not.
        onNotNow={() => (terms ? onLeave() : setRenewLater(true))}
        onWhole={(id) => openLegal(back, legalPage(id as PageText))}
      />
    );
  };
  /** One child's question, opened from its page or its card. */
  const childsQuestion = (account: Account, from: "who" | "settings") => {
    const child =
      renewing?.from === from
        ? account.profiles.find((profile) => profile.profileId === renewing.profileId)
        : undefined;
    if (child?.consent?.renewalDue !== true) return undefined;
    return (
      <Renew
        key={child.profileId}
        kind="parent"
        profile={child}
        accepted={acceptedBefore(account, child)}
        done={renewDone}
        onFailed={onFailed}
        onNotNow={() => setRenewing(undefined)}
        onWhole={(id) => openLegal(from === "who" ? HOME : ADULTS, legalPage(id as PageText))}
      />
    );
  };
  // The screen they close to is Home while a learner is chosen, in their language.
  if (route.screen === MODULE_LICENSE.screen || route.screen === TUTOR.screen) {
    const pages =
      route.screen === TUTOR.screen ? (
        <TutorPages route={route} onOperator={() => openLegal(TUTOR, legalPage(OPERATOR))} />
      ) : (
        <LicensePages route={route} />
      );
    return state.step === "learning" ? (
      <LearnerLanguage profile={state.learner} route={route}>
        {pages}
      </LearnerLanguage>
    ) : (
      pages
    );
  }
  // Back to the section only while its account is open: once it has gone, home. The page on the AI
  // tutor shows at any step, and so is gone back to at any step.
  if (route.screen === LEGAL.screen) {
    const back = open || legalBack.screen === TUTOR.screen ? legalBack : HOME;
    const pages = <LegalPages route={route} back={back} />;
    return legalOfLearner && state.step === "learning" ? (
      <LearnerLanguage profile={state.learner} route={route}>
        {pages}
      </LearnerLanguage>
    ) : (
      pages
    );
  }
  if (open && route.screen === ADULTS.screen) {
    const { account } = state;
    const owner = account.profiles.find((profile) => profile.owner);
    const startAdding = () => {
      addFlow.current = undefined;
      setAdding("settings");
    };
    // The PIN's place where there is none though a child is: a fresh sign-in, then the PIN set.
    const firstPin = (opened: () => void, closed: () => void) =>
      sectionSigned ? (
        <NewPin
          first
          onSet={() => {
            setSectionSigned(false);
            session.pinWasSet();
            opened();
          }}
          onSignInAgain={() => setSectionSigned(false)}
          onClose={() => {
            setSectionSigned(false);
            closed();
          }}
        />
      ) : (
        <FreshSignIn
          why={words.text("pin.none")}
          waiting="signin.signing"
          act={async () => undefined}
          onDone={() => setSectionSigned(true)}
          onClose={closed}
        />
      );
    const unset = pinState(account) === "sign-in";
    if (guarded && !unlocked && unset) {
      const pin = firstPin(
        () => setUnlockedFor(sectionFor),
        () => navigate(HOME),
      );
      return sectionSigned ? (
        pin
      ) : (
        <>
          <Waiting ground="page" />
          {pin}
        </>
      );
    }
    if (guarded && !unlocked) {
      return (
        <>
          <Waiting ground="page" />
          <PinSheet
            why={words.text("pin.settings")}
            onRight={() => setUnlockedFor(sectionFor)}
            onClose={() => navigate(HOME)}
          />
        </>
      );
    }
    const question =
      childsQuestion(account, "settings") ?? ownersQuestion(account, ADULTS, () => navigate(HOME));
    if (question !== undefined) return question;
    if (adding === "settings" && owner !== undefined) {
      return (
        <AddLearner
          held={addFlow}
          account={account}
          country={owner.country}
          onPinSet={() => session.pinWasSet()}
          onPinElsewhere={() => {
            session.pinWasSet();
            setAdding(undefined);
            setSectionPin(true);
          }}
          onChanged={() => session.refresh()}
          onClose={(made) => {
            setAdding(undefined);
            if (made === undefined) return;
            setAdded(made);
            navigate(PROFILE_PAGE);
          }}
          onWhole={() => openLegal(ADULTS, legalPage(PARENT_TEXT))}
        />
      );
    }
    const ageOf =
      restating?.from === "settings"
        ? account.profiles.find((profile) => profile.profileId === restating.profileId)
        : undefined;
    if (ageOf !== undefined) {
      return (
        <AgeAgain
          held={ageHeld}
          profile={ageOf}
          onRestated={onSaved}
          onFailed={onFailed}
          onClose={() => {
            setRestating(undefined);
            setAdded(ageOf.profileId);
            navigate(PROFILE_PAGE);
          }}
          onWhole={() => openLegal(ADULTS, legalPage(PARENT_TEXT))}
        />
      );
    }
    const addingPin =
      sectionPin && unset
        ? firstPin(
            () => {
              setSectionPin(false);
              startAdding();
            },
            () => setSectionPin(false),
          )
        : undefined;
    if (addingPin !== undefined && sectionSigned) return addingPin;
    return (
      <KeyHolderProvider holder={holder}>
        <AdultSection
          route={route}
          device={device}
          profiles={account.profiles}
          {...(added === undefined ? {} : { opened: added })}
          {...(state.step === "learning" ? { learner: state.learner.profileId } : {})}
          onSaved={onSaved}
          onFailed={onFailed}
          // The own key is the owner profile's: the page opens it, with no PIN while the account
          // has no child, and with none at all while it has: the PIN stands on the choice.
          {...(state.step === "choose" && !state.account.profiles.some((profile) => !profile.owner)
            ? { onOpenOwner: () => session.choose() }
            : {})}
          onEraseAll={async () => {
            const done = await session.eraseEverything();
            if (done === "failed") return "failed";
            // The sign-in comes next, and after it home, not the page of a device erased.
            setLeft(done === "left");
            navigate(HOME);
            return done;
          }}
          onLegal={() => openLegal(ADULTS)}
          onAdd={() => {
            setAdded(undefined);
            // Asked at this opening already where the section is guarded.
            if (unset || (account.pinSet && !guarded)) setSectionPin(true);
            else startAdding();
          }}
          onDeleted={onDeleted}
          onAccountChanged={onAccountChanged}
          onAccountDeleted={onAccountDeleted}
          onRestate={(profile) => {
            ageHeld.current = undefined;
            setRestating({ profileId: profile.profileId, from: "settings" });
          }}
          onRenew={({ profileId }) => {
            // Past the question the section opens on the page it was asked from.
            setAdded(profileId);
            setRenewing({ profileId, from: "settings" });
          }}
        />
        {addingPin !== undefined ? (
          addingPin
        ) : sectionPin ? (
          <PinSheet
            why={words.text("pin.add")}
            onRight={() => {
              setSectionPin(false);
              startAdding();
            }}
            onClose={() => setSectionPin(false)}
          />
        ) : null}
      </KeyHolderProvider>
    );
  }
  switch (state.step) {
    case "starting":
    case "loading":
      // What comes next is the way in or "Who is learning?": the sky, never a white page.
      return <Waiting ground="sky" />;
    case "signed-out":
      return (
        <SignInScreen
          onSignIn={async () => {
            setLeft(false);
            setLinked(false);
            return session.signIn();
          }}
          {...(state.result === undefined ? {} : { result: state.result })}
          left={left}
          linked={linked}
          onLegal={(page) => openLegal(HOME, page)}
        />
      );
    case "offline":
      return <Offline onRetry={() => void session.load()} />;
    case "unreadable":
      return <StorageGone trouble="unreadable" />;
    case "held":
      return <Held onRetry={() => void session.load()} />;
    case "failed":
      return <ReadFailed failure={state.failure} onRetry={() => void session.load()} />;
    case "off":
      return (
        <AccountOff
          account={state.account}
          onSignOut={() => void session.signOut()}
          onReactivated={onAccountChanged}
          onDeleted={onAccountDeleted}
          onWithdrawn={onDeleted}
          onFailed={onFailed}
        />
      );
    case "invite":
      return (
        <InviteStep
          session={session}
          draft={inviteDraft}
          onLegal={(page) => openLegal(HOME, page)}
        />
      );
    case "owner-profile":
      return (
        <OwnerProfileScreen
          onCreate={(pseudonym, country, avatar) =>
            session.createOwnerProfile(pseudonym, country, language, avatar)
          }
        />
      );
    case "choose": {
      const { account } = state;
      const locked = account.profiles.some((profile) => !profile.owner);
      // A child is there and no PIN: whatever asks the PIN begins with the fresh sign-in that sets it.
      const unset = pinState(account) === "sign-in";
      if (forgot?.step === "new") {
        const then = forgot.for;
        const shutId = forgot.profileId;
        return (
          <NewPin
            first={!account.pinSet}
            onSet={() => {
              setForgot(undefined);
              session.pinWasSet();
              if (then === "owner") session.choose();
              else if (then === "add") setAdding("who");
              else if (then === "off" && shutId !== undefined) {
                setOffFor({ profileId: shutId, step: "card" });
              } else if (shutId !== undefined) {
                ageHeld.current = undefined;
                setRestating({ profileId: shutId, from: "who" });
              }
            }}
            onSignInAgain={() => setForgot({ ...forgot, step: "sign-in" })}
            onClose={() => setForgot(undefined)}
          />
        );
      }
      const ageOf =
        restating?.from === "who"
          ? account.profiles.find((profile) => profile.profileId === restating.profileId)
          : undefined;
      if (ageOf !== undefined) {
        return (
          <AgeAgain
            held={ageHeld}
            profile={ageOf}
            onRestated={onSaved}
            onFailed={onFailed}
            onClose={() => setRestating(undefined)}
            onWhole={() => openLegal(HOME, legalPage(PARENT_TEXT))}
          />
        );
      }
      const shutOne =
        agePin === undefined
          ? undefined
          : account.profiles.find((profile) => profile.profileId === agePin);
      // The window of a deactivated child's card, while the profile is there and still deactivated.
      const offOne =
        offFor === undefined
          ? undefined
          : account.profiles.find(
              (profile) => profile.profileId === offFor.profileId && profileOff(profile),
            );
      const question = childsQuestion(account, "who");
      if (question !== undefined) return question;
      if (adding === "who") {
        return (
          <AddLearner
            held={addFlow}
            account={account}
            country={state.owner.country}
            onPinSet={() => session.pinWasSet()}
            onPinElsewhere={() => {
              session.pinWasSet();
              setAdding(undefined);
              setPinFor("add");
            }}
            onChanged={() => session.refresh()}
            onClose={() => setAdding(undefined)}
            onWhole={() => openLegal(HOME, legalPage(PARENT_TEXT))}
          />
        );
      }
      return (
        <>
          <ChooseScreen
            profiles={account.profiles}
            first={state.first}
            asked={ownerAsked(account)}
            onChoose={(profile) => {
              if (profileOff(profile)) {
                const { profileId } = profile;
                if (agreedSelf(profile)) setOffFor({ profileId, step: "own" });
                else if (unset) setForgot({ step: "sign-in", for: "off", profileId });
                else setOffFor({ profileId, step: "pin" });
              } else if (profile.owner && locked) {
                if (unset) setForgot({ step: "sign-in", for: "owner" });
                else setPinFor("owner");
              } else if (!profile.owner && ageShut(profile)) {
                const { profileId } = profile;
                if (unset) setForgot({ step: "sign-in", for: "age", profileId });
                else setAgePin(profileId);
              } else session.choose(profile.profileId);
            }}
            onAdd={() => {
              if (unset) setForgot({ step: "sign-in", for: "add" });
              else if (account.pinSet) setPinFor("add");
              else setAdding("who");
            }}
            onSignOut={() => void session.signOut()}
          />
          {pinFor === undefined ? null : (
            <PinSheet
              why={words.text(pinFor === "owner" ? "pin.owner" : "pin.add")}
              onRight={() => {
                setPinFor(undefined);
                if (pinFor === "owner") session.choose();
                else setAdding("who");
              }}
              onClose={() => setPinFor(undefined)}
              onForgot={() => {
                setPinFor(undefined);
                setForgot({ step: "sign-in", for: pinFor });
              }}
            />
          )}
          {shutOne === undefined ? null : (
            <PinSheet
              why={words.text("pin.age", { name: shutOne.pseudonym })}
              onRight={() => {
                setAgePin(undefined);
                ageHeld.current = undefined;
                setRestating({ profileId: shutOne.profileId, from: "who" });
              }}
              onClose={() => setAgePin(undefined)}
              onForgot={() => {
                setAgePin(undefined);
                setForgot({ step: "sign-in", for: "age", profileId: shutOne.profileId });
              }}
            />
          )}
          {offOne === undefined || offFor === undefined ? null : offFor.step === "pin" ? (
            <PinSheet
              why={words.text("pin.off", { name: offOne.pseudonym })}
              onRight={() => setOffFor({ profileId: offOne.profileId, step: "card" })}
              onClose={() => setOffFor(undefined)}
              onForgot={() => {
                setOffFor(undefined);
                setForgot({ step: "sign-in", for: "off", profileId: offOne.profileId });
              }}
            />
          ) : offFor.step === "card" ? (
            <OffCard
              profile={offOne}
              onRenew={() => {
                setOffFor(undefined);
                setRenewing({ profileId: offOne.profileId, from: "who" });
              }}
              onReactivated={(profile) => {
                setOffFor(undefined);
                onSaved(profile);
              }}
              onDeleted={(profileId) => {
                setOffFor(undefined);
                onDeleted(profileId);
              }}
              onFailed={onFailed}
              onClose={() => setOffFor(undefined)}
            />
          ) : (
            <OwnOff
              profile={offOne}
              onWithdrawn={(profileId) => {
                setOffFor(undefined);
                onDeleted(profileId);
              }}
              onFailed={onFailed}
              onGrownUp={() => {
                const { profileId } = offOne;
                if (unset) {
                  setOffFor(undefined);
                  setForgot({ step: "sign-in", for: "off", profileId });
                } else setOffFor({ profileId, step: "pin" });
              }}
              onClose={() => setOffFor(undefined)}
            />
          )}
          {forgot?.step === "sign-in" ? (
            <FreshSignIn
              why={words.text(unset ? "pin.none" : "pin.reset-why")}
              waiting="signin.signing"
              act={async () => undefined}
              onDone={() => setForgot({ ...forgot, step: "new" })}
              onClose={() => setForgot(undefined)}
            />
          ) : null}
        </>
      );
    }
    case "learning": {
      const asked = asksStorage(state.learner);
      // The learner's screens open once the key the owner profile keeps here is in memory: their
      // first request already names its provider.
      if (owner !== "" && !opened) return <Waiting ground="page" />;
      if (waitsForOwn(state.learner)) {
        return (
          <LearnerLanguage key={state.learner.profileId} profile={state.learner} route={route}>
            <OwnConsent
              key={state.learner.profileId}
              learner={state.learner}
              onGiven={(changed) => {
                setAgreedFor(changed.profileId);
                onSaved(changed);
              }}
              onFailed={onFailed}
              onNotNow={() => session.switchLearner()}
              onWhole={() => openLegal(HOME, legalPage(TEEN_TEXT), true)}
              onWithdrawn={onDeleted}
            />
          </LearnerLanguage>
        );
      }
      if (state.learner.owner) {
        const question = ownersQuestion(state.account, HOME, () => session.switchLearner());
        if (question !== undefined) return question;
      }
      if (asksOwn(state.learner) && ownLater !== state.learner.profileId) {
        const { learner } = state;
        return (
          <LearnerLanguage key={learner.profileId} profile={learner} route={route}>
            <Renew
              key={learner.profileId}
              kind="own"
              profile={learner}
              accepted={acceptedBefore(state.account, learner)}
              done={renewDone}
              onFailed={onFailed}
              onNotNow={() => setOwnLater(learner.profileId)}
              onWhole={(id) => openLegal(HOME, legalPage(id as PageText), true)}
            />
          </LearnerLanguage>
        );
      }
      if (asked || keepingFor === state.learner.profileId) {
        const { learner } = state;
        const confirm = optsOut() ? "signal" : "confirm";
        return (
          <LearnerLanguage key={learner.profileId} profile={learner} route={route}>
            <KeepWorks
              key={learner.profileId}
              learner={learner}
              from={asked ? confirm : "menu"}
              onSwitched={(changed) => {
                setKeepingFor(undefined);
                onSaved(changed);
                // After a yes every work goes, though an adult had it on: switched off elsewhere since,
                // the server has none, and a work it does have it takes again as the same.
                void follower?.follow(changed);
              }}
              onFailed={onFailed}
              onLeave={() => (asked ? session.switchLearner() : setKeepingFor(undefined))}
              onWhole={() => openLegal(HOME, legalPage(STORAGE_TEXT), true)}
            />
          </LearnerLanguage>
        );
      }
      return (
        <LearnerLanguage key={state.learner.profileId} profile={state.learner} route={route}>
          <KeyHolderProvider holder={holder}>
            <LearnerProvider
              value={{
                learner: state.learner,
                switchLearner: () => session.switchLearner(),
                signOut: () => void session.signOut(),
                openLegal: (page) => openLegal(HOME, page, true),
                onSaved,
                onFailed,
                onWithdrawn: onDeleted,
                takeAccount,
                storing: state.account.profiles.some(
                  (each) => each.workStorage && !learnerDecides(each),
                ),
                followStorage: (changed) => void follower?.follow(changed),
                ...(state.learner.owner
                  ? {
                      children: state.account.profiles.filter(
                        (each) => !each.owner && !profileOff(each),
                      ),
                    }
                  : {}),
                device,
                settingsLocked: !state.learner.owner,
                grownUpsPin: {
                  state: pinState(state.account),
                  onSet: () => session.pinWasSet(),
                },
                askKeeping: () => {
                  setKeepingFor(state.learner.profileId);
                  navigate(HOME);
                },
                answerRenewal: () => {
                  if (learnerDecides(state.learner)) {
                    setOwnLater(undefined);
                    navigate(HOME);
                  } else {
                    setRenewBack("going");
                    navigate(ADULTS);
                  }
                },
                ...consentGiven(state.learner, state.account),
                openSettings: () => {
                  // Past the menu's PIN; where there is none to ask, the section has it set first.
                  if (pinState(state.account) !== "sign-in") {
                    setUnlockedFor(state.learner.profileId);
                  }
                  navigate(ADULTS);
                },
              }}
            >
              <LearnerTextFirst
                learner={state.learner}
                agreed={agreedFor === state.learner.profileId}
                device={device}
                route={route}
                onSaved={onSaved}
                onFailed={onFailed}
                onWhole={(id) => openLegal(HOME, legalPage(id), true)}
              >
                {children}
              </LearnerTextFirst>
            </LearnerProvider>
          </KeyHolderProvider>
        </LearnerLanguage>
      );
    }
  }
}

/** The versions accepted before a question: of the terms and the policy, or of a consent's one text. */
function acceptedBefore(account: Account, profile?: Profile): ReadonlyMap<string, number> {
  const refs = profile === undefined ? account.acceptedTexts : [profile.consent?.text];
  return new Map(refs.flatMap((ref) => (ref === undefined ? [] : [[ref.id, ref.version]])));
}

/** The text of the consent given at this profile, whose next version its bell tells. */
function consentGiven(learner: Profile, account: Account): Pick<Learner, "consentGiven"> {
  if (learnerDecides(learner)) return { consentGiven: TEEN_TEXT };
  const parents = account.profiles.some(
    (profile) => profile.consent?.giver === ConsentGiver.PARENT,
  );
  return learner.owner && parents ? { consentGiven: PARENT_TEXT } : {};
}

/**
 * The legal texts of the account, read in the language of the screen — the current versions and
 * the next ones —, and the screen with them.
 */
function InviteStep({
  session,
  draft,
  onLegal,
}: {
  readonly session: Session;
  readonly draft: RefObject<InviteDraft | undefined>;
  readonly onLegal: (page: Route) => void;
}) {
  const { language } = useLanguage();
  const read = useCallback(
    async (api: Api): Promise<Legal> => {
      const { texts, next } = await readLegal(api, language);
      return { texts: accountTexts(texts), next: accountTexts(next) };
    },
    [language],
  );
  const texts = useRequest(read);
  return (
    <InviteScreen
      texts={texts}
      draft={draft}
      onCreate={(code, accepted) => session.createAccount(code, accepted)}
      onLegal={onLegal}
      onSignOut={() => void session.signOut()}
    />
  );
}
