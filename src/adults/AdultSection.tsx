// Settings, the section for adults: its pages in the hash, `#/adults` the first and `#/adults/<page>`
// the others, in the language of the device, drawn as a device's settings by SectionScreen. Its
// list holds what an adult sets — the profiles of the account, the owner's first, each a page of its
// own, and under them "Add a learner", shut with the count at three children; then This device, the
// device's language and the own key; then Account, the account's deactivation and its deletion;
// under it a quiet link Privacy, to
// the legal pages, as Connecticut's law asks a link with the word in the settings — the legal texts
// and Accessibility are otherwise Help's. From 600 CSS px the list stands beside the page, and the first page shows the page of
// the profile chosen — the learner's, else the owner's — beside it, below 600 the list alone. The
// profile chosen in the section lives in memory, as the hash names no profile: a profile's page with
// none chosen — after a reload — and a page this build does not know go to the first page in place
// of themselves, and so does a child's Tasks and mistakes, `#/adults/profile/work`, whose way back
// is the child's page; a child's page whose profile is deleted gives way to the first page, and a
// deactivated child's page is its page of a deactivated profile. A page of the account or the
// device — This device, `#/adults/device`, its language, `#/adults/language`, Own AI key,
// `#/adults/own-key`, and Account, `#/adults/account` — takes a part of the hash and a row of the
// list.
import type { Account, Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { Avatar } from "../account/Avatar.tsx";
import { childrenFull, waitsForOwn } from "../account/children.ts";
import { profileOff } from "../account/deactivation.ts";
import type { Failure } from "../api/failure.ts";
import { Icon } from "../app/Icon.tsx";
import { useNarrow } from "../app/narrow.ts";
import { ADULTS, navigate, type Route, redirect } from "../app/router.ts";
import { NAMES } from "../i18n/LanguageButtons.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LANGUAGES } from "../i18n/language.ts";
import { keyed } from "../ownkey/OwnKeyContext.tsx";
import type { Device } from "../storage/device.ts";
import { ACCOUNT_PAGE, AccountPage } from "./AccountPage.tsx";
import { DevicePage } from "./DevicePage.tsx";
import { LeaveProvider, useLeave } from "./leave.tsx";
import { OWN_KEY_PAGE, OwnKeyPage } from "./OwnKeyPage.tsx";
import { inOrder } from "./order.ts";
import { ProfileOffPage } from "./ProfileOff.tsx";
import { ProfilePage } from "./ProfilePage.tsx";
import { WORK_PAGE } from "./progress.ts";
import { Group, LinkRow, TileIcon } from "./rows.tsx";
import { type SectionPlace, SectionPlaceProvider, SectionScreen } from "./SectionScreen.tsx";
import { WorkPage } from "./WorkPage.tsx";

/** A profile's page: the one chosen in the section. */
export const PROFILE_PAGE: Route = { screen: ADULTS.screen, parts: ["profile"] };
/** The page This device. */
export const DEVICE_PAGE: Route = { screen: ADULTS.screen, parts: ["device"] };
/** The page of the device's language. */
export const LANGUAGE_PAGE: Route = { screen: ADULTS.screen, parts: ["language"] };

/** What a profile's row says under its name: yours, a learner's, deactivated, or waiting for their consent. */
function subOf(
  profile: Profile,
): "learner.yours" | "adults.learner-off" | "adults.learner-waits" | "choose.learner" {
  if (profile.owner) return "learner.yours";
  if (profileOff(profile)) return "adults.learner-off";
  return waitsForOwn(profile) ? "adults.learner-waits" : "choose.learner";
}

/**
 * The row "Add a learner" under the profiles: a plus on blue, and under its words "A child or a
 * teen"; at three children grey and shut, the count saying why. Shut, it stays in the keyboard's
 * order and does nothing.
 */
function AddRow({ full, onAdd }: { readonly full: boolean; readonly onAdd: () => void }) {
  const { words } = useLanguage();
  const leave = useLeave();
  const id = useId();
  return (
    <button
      type="button"
      className="nt-set-row nt-set-add"
      aria-disabled={full || undefined}
      aria-describedby={`${id}-sub`}
      onClick={() => {
        if (!full) leave(onAdd);
      }}
    >
      <TileIcon icon="add" tile={full ? "grey" : "blue"} />
      <span className="nt-set-text">
        <span className="nt-set-label">{words.text("choose.add")}</span>{" "}
        <span id={`${id}-sub`} className="nt-set-sub">
          {words.text(full ? "choose.full" : "choose.add-why")}
        </span>
      </span>
    </button>
  );
}

/**
 * The section's list: the account's profiles, the owner's first, and "Add a learner"; This device,
 * its language and the own key; Account; and under them the quiet link Privacy, to the legal pages.
 * `shown` is the page beside it: its row is marked so.
 */
export function SectionList({
  profiles,
  shown,
  onProfile,
  onAdd,
  onLegal,
  account = false,
}: {
  readonly profiles: readonly Profile[];
  /** The page beside the list: a part of the hash, or a profile's ID. */
  readonly shown?: string;
  readonly onProfile: (profile: Profile) => void;
  /** Opens the steps of adding a learner; none, and the list has no row for it. */
  readonly onAdd?: () => void;
  /** Opens the list of the legal pages, whose bar comes back here. */
  readonly onLegal: () => void;
  /** Whether the list has the row Account. */
  readonly account?: boolean;
}) {
  const { language, words } = useLanguage();
  const leave = useLeave();
  const sorted = useMemo(() => inOrder(profiles, language), [profiles, language]);
  return (
    <>
      <Group label={words.text("adults.profiles")} className="nt-set-profiles">
        {sorted.map((profile) => (
          <LinkRow
            key={profile.profileId}
            label={profile.pseudonym}
            sub={words.text(subOf(profile))}
            lead={<Avatar code={profile.avatar} size="choice" />}
            current={shown === profile.profileId}
            onPress={() =>
              shown === profile.profileId ? onProfile(profile) : leave(() => onProfile(profile))
            }
          />
        ))}
        {onAdd === undefined ? null : <AddRow full={childrenFull(profiles)} onAdd={onAdd} />}
      </Group>
      <Group label={words.text("device.title")}>
        <LinkRow
          label={words.text("device.title")}
          lead={<TileIcon icon="set-device" tile="grey" />}
          current={shown === "device"}
          onPress={() => leave(() => navigate(DEVICE_PAGE))}
        />
        <LinkRow
          label={words.text("language.title")}
          value={NAMES[language]}
          lead={<TileIcon icon="set-language" tile="blue" />}
          current={shown === "language"}
          onPress={() => leave(() => navigate(LANGUAGE_PAGE))}
        />
        {/* The own key is the owner's as an adult learner: an account with no such profile has none. */}
        {profiles.some(keyed) ? (
          <LinkRow
            label={words.text("ownkey.title")}
            lead={<TileIcon icon="set-key" tile="orange" />}
            current={shown === "own-key"}
            onPress={() => leave(() => navigate(OWN_KEY_PAGE))}
          />
        ) : null}
      </Group>
      {account ? (
        <Group label={words.text("adults.account")}>
          <LinkRow
            label={words.text("adults.account")}
            lead={<TileIcon icon="set-account" tile="indigo" />}
            current={shown === "account"}
            onPress={() => leave(() => navigate(ACCOUNT_PAGE))}
          />
        </Group>
      ) : null}
      <p className="nt-set-foot">
        <button type="button" className="nt-link" onClick={() => leave(onLegal)}>
          {words.text("adults.privacy")}
        </button>
      </p>
    </>
  );
}

/**
 * The device's language: a row for each, by its own name in its own language, the one chosen
 * pressed and ticked. They are buttons, not a choice of a form: a press changes the screen at once
 * (WCAG 3.2.2).
 */
export function LanguagePage() {
  const { language, words, choose } = useLanguage();
  return (
    <SectionScreen title={words.text("language.title")}>
      <Group
        title={words.text("adults.device-language")}
        note={<p>{words.text("adults.device-language-hint")}</p>}
      >
        {LANGUAGES.map((tag) => (
          <button
            key={tag}
            type="button"
            className="nt-set-row"
            lang={tag}
            aria-pressed={tag === language}
            onClick={() => choose(tag)}
          >
            <span className="nt-set-text">
              <span className="nt-set-label">{NAMES[tag]}</span>
            </span>
            <span className="nt-set-ticked">
              <Icon value="ticked" />
            </span>
          </button>
        ))}
      </Group>
    </SectionScreen>
  );
}

export function AdultSection({
  route,
  device,
  profiles,
  learner,
  onSaved,
  onFailed,
  onEraseAll,
  onLegal,
  onAdd,
  onDeleted,
  onRestate,
  onRenew,
  onOpenOwner,
  onAccountChanged,
  onAccountDeleted,
  opened,
}: {
  readonly route: Route;
  readonly device: Device;
  /** The profiles of the account, as the session has them now. */
  readonly profiles: readonly Profile[];
  /** The learner chosen, whose page the section shows first beside its list; none, the owner's. */
  readonly learner?: string;
  /** api changed a profile on a page of the section. */
  readonly onSaved: (profile: Profile) => void;
  /** A request of a page of the section did not go through. */
  readonly onFailed: (failure: Failure) => void;
  /** "Erase everything on this device", on the page This device: it signs out too. */
  readonly onEraseAll: () => Promise<"erased" | "left" | "failed">;
  /** Opens the list of the legal pages, whose bar comes back here. */
  readonly onLegal: () => void;
  /** Opens the steps of adding a learner, in place of the section. */
  readonly onAdd?: () => void;
  /** api deleted a child's profile on its page; none, and its page offers no deletion. */
  readonly onDeleted?: (profileId: string) => void;
  /** Opens the steps of a child's age given again, in place of the section. */
  readonly onRestate?: (profile: Profile) => void;
  /** Opens the consent asked anew for a child, in place of the section. */
  readonly onRenew?: (profile: Profile) => void;
  /** Opens the owner profile as the learner, for its own key, while no learner is chosen. */
  readonly onOpenOwner?: () => void;
  /** api deactivated the account on the page Account; none, and the section has no such page. */
  readonly onAccountChanged?: (account: Account) => void;
  /** api deleted the account on the page Account. */
  readonly onAccountDeleted?: (linked: boolean) => void;
  /** The profile whose page the section opens on: a child just added. */
  readonly opened?: string;
}) {
  const { words } = useLanguage();
  const narrow = useNarrow();
  const [chosen, setChosen] = useState<string | undefined>(opened);
  // The learner gone from the section opened from their profile — deactivated or shut in it, the
  // session at the choice —: their page stays the one shown.
  const [lastLearner, setLastLearner] = useState(learner);
  if (lastLearner !== learner) {
    setLastLearner(learner);
    if (learner === undefined && chosen === undefined) setChosen(lastLearner);
  }
  const page = route.parts.join("/");
  // Beside the list the first page is a profile's: the one chosen, else the learner's, else the owner's.
  const besideList = page === "" && !narrow;
  const fallback =
    profiles.find((each) => each.profileId === learner) ??
    profiles.find((each) => each.owner) ??
    profiles[0];
  const profile =
    profiles.find((each) => each.profileId === chosen) ?? (besideList ? fallback : undefined);
  const profilePage = page === "profile" || besideList;
  const workPage = page === WORK_PAGE.parts.join("/");
  const deleted =
    onDeleted === undefined
      ? undefined
      : (profileId: string) => {
          if (chosen === profileId) setChosen(undefined);
          onDeleted(profileId);
          navigate(ADULTS);
          // The row pressed went with its page: the focus goes to the first of the profiles.
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>(".nt-set-profiles .nt-set-row")?.focus(),
          );
        };
  let shown: ReactNode;
  let up: SectionPlace["up"];
  if (page === "" && (narrow || profile === undefined)) {
    shown = <SectionScreen title={words.text("learner.settings")} />;
  } else if (page === "device") {
    shown = <DevicePage device={device} profiles={profiles} onEraseAll={onEraseAll} />;
  } else if (page === LANGUAGE_PAGE.parts.join("/")) {
    shown = <LanguagePage />;
  } else if (page === OWN_KEY_PAGE.parts.join("/")) {
    shown = (
      <OwnKeyPage profiles={profiles} {...(onOpenOwner === undefined ? {} : { onOpenOwner })} />
    );
  } else if (
    page === ACCOUNT_PAGE.parts.join("/") &&
    onAccountChanged !== undefined &&
    onAccountDeleted !== undefined
  ) {
    shown = (
      <AccountPage
        onDeactivated={onAccountChanged}
        onDeleted={onAccountDeleted}
        onFailed={onFailed}
      />
    );
  } else if (workPage && profile !== undefined && !profile.owner && !profileOff(profile)) {
    up = { route: PROFILE_PAGE, name: profile.pseudonym };
    shown = <WorkPage key={profile.profileId} profile={profile} />;
  } else if (profilePage && profile !== undefined && profileOff(profile)) {
    shown = (
      <ProfileOffPage
        key={profile.profileId}
        profile={profile}
        onSaved={onSaved}
        onFailed={onFailed}
        {...(onRenew === undefined ? {} : { onRenew })}
        {...(deleted === undefined ? {} : { onDeleted: deleted })}
      />
    );
  } else if (profilePage && profile !== undefined) {
    shown = (
      <ProfilePage
        key={profile.profileId}
        profile={profile}
        device={device}
        onSaved={onSaved}
        onFailed={onFailed}
        {...(onRestate === undefined ? {} : { onRestate })}
        {...(onRenew === undefined ? {} : { onRenew })}
        {...(deleted === undefined ? {} : { onDeleted: deleted })}
      />
    );
  }
  const known = shown !== undefined;
  useEffect(() => {
    if (!known) redirect(ADULTS);
  }, [known]);
  if (!known) return null;
  const list = (
    <SectionList
      profiles={profiles}
      shown={profilePage || workPage ? profile?.profileId : page}
      onLegal={onLegal}
      account={onAccountChanged !== undefined && onAccountDeleted !== undefined}
      {...(onAdd === undefined ? {} : { onAdd })}
      onProfile={(each) => {
        setChosen(each.profileId);
        navigate(PROFILE_PAGE);
      }}
    />
  );
  return (
    <LeaveProvider>
      <SectionPlaceProvider
        value={{ first: page === "", list, ...(up === undefined ? {} : { up }) }}
      >
        {shown}
      </SectionPlaceProvider>
    </LeaveProvider>
  );
}
