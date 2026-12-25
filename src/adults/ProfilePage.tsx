// A profile's page in Settings, the section for adults: what an adult sets of the profile — its
// avatar, its pseudonym, the language of its screens and of a module's texts on them, its hint mode,
// whether it answers by a tap, and its voicing — in grouped lists. Each change is saved by itself,
// as a device's settings save theirs: a choice — a tick, a switch, a segment, the avatar in its
// pop-over — at once, the pseudonym when its field is left or by Enter. The page shows the change
// at once and sends `UpdateProfile` with only the fields that changed, by the queue of
// `../account/settingsQueue.ts`. A change that does not go through goes back, and its group says
// why; a failure that is the session's own goes to it as well (`onFailed`). What another tab changed
// meanwhile shows in the fields with no change of their own under way. Below, the share of today's tutor time the
// profile and the account have used (the contract's quota); at a child's page, under its
// pseudonym, the group Learning with the row of its tasks and mistakes, a page of its own, then
// the row of its age and country, which opens the steps of the age given again — with a year past
// since it was given, its note says so —, its deactivation behind the PIN, and its deletion last.
import {
  HintMode,
  type Profile,
  VoicingSpeed,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AvatarChoice } from "../account/AvatarChoice.tsx";
import { ageShut, waitsForOwn } from "../account/children.ts";
import { countryNames } from "../account/countries.ts";
import { awaitsParent } from "../account/renewal.ts";
import { pseudonymOf } from "../account/session.ts";
import { formOf, type ProfileForm } from "../account/settings.ts";
import { type Edits, settingsQueue } from "../account/settingsQueue.ts";
import { useApi } from "../api/ApiContext.tsx";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { described } from "../app/described.ts";
import { navigate } from "../app/router.ts";
import { ExportRow } from "../export/ExportFirst.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LANGUAGES, NAMES } from "../i18n/language.ts";
import { DeleteProfile } from "./DeleteProfile.tsx";
import { holdTab } from "./holdTab.ts";
import { DeactivateProfile } from "./ProfileOff.tsx";
import { WORK_PAGE } from "./progress.ts";
import { QuotaSection } from "./QuotaSection.tsx";
import { Group, LinkRow, SegmentsRow, SwitchRow, TickRow } from "./rows.tsx";
import { SectionScreen } from "./SectionScreen.tsx";

export function ProfilePage({
  profile,
  onSaved,
  onFailed,
  onDeleted,
  onRestate,
  onRenew,
}: {
  readonly profile: Profile;
  /** api changed the profile: the profile as its answer gives it. */
  readonly onSaved: (profile: Profile) => void;
  /** The request did not go through: the page says why, and the session may move by it. */
  readonly onFailed: (failure: Failure) => void;
  /** api deleted a child's profile from its page; none, and the page offers no deletion. */
  readonly onDeleted?: (profileId: string) => void;
  /** Opens the steps of a child's age given again; none, and the page has no such row. */
  readonly onRestate?: (profile: Profile) => void;
  /** Opens the consent asked anew for this child, in place of the section. */
  readonly onRenew?: (profile: Profile) => void;
}) {
  const api = useApi();
  // The section's language, the device's: a profile with no language of its own has its screens so.
  const { language, words } = useLanguage();
  const id = useId();
  const countries = useMemo(() => countryNames(language), [language]);
  /** The pseudonym as typed, until its field is left: none, and the field shows the profile's. */
  const [typed, setTyped] = useState<string | undefined>(undefined);
  const [pseudonymError, setPseudonymError] = useState(false);
  const queue = useMemo(() => settingsQueue(api, profile.profileId), [api, profile.profileId]);
  const { edits, failures, saved } = useSyncExternalStore(queue.subscribe, queue.snapshot);
  useLayoutEffect(
    () => queue.hear({ onSaved, onFailed, onAway: holdTab }),
    [queue, onSaved, onFailed],
  );
  const form: ProfileForm = { ...formOf(profile), ...edits };
  const edit = (change: Edits) => queue.edit(profile, change);

  /** The pseudonym typed is done: sent, or, out of its bounds, left in the field with why. */
  function finishPseudonym() {
    if (typed === undefined) return;
    const pseudonym = pseudonymOf(typed);
    setPseudonymError(pseudonym === undefined);
    if (pseudonym === undefined) return;
    setTyped(undefined);
    edit({ pseudonym });
  }
  // A page the browser's Back takes away gives its field no blur.
  const finish = useRef(finishPseudonym);
  finish.current = finishPseudonym;
  useEffect(
    () => () => {
      finish.current();
      queue.seen();
    },
    [queue],
  );

  const typing = typed !== undefined;
  useEffect(() => {
    if (!typing) return;
    holdTab(true);
    return () => holdTab(false);
  }, [typing]);

  /** Why a change of these fields went back, under their group. */
  function said(...fields: readonly (keyof ProfileForm)[]): ReactNode {
    const failure = fields.map((field) => failures[field]).find((each) => each !== undefined);
    if (failure === undefined) return null;
    return (
      <p role="alert" className="nt-error nt-set-alert">
        {failureText(failure, words)}
      </p>
    );
  }

  const title = words.text("adults.profile", { pseudonym: profile.pseudonym });

  return (
    <SectionScreen title={title}>
      <div className="nt-set-hero">
        <AvatarChoice code={form.avatar} onChoose={(avatar) => edit({ avatar })}>
          <p className="nt-set-hero-name">{profile.pseudonym}</p>
          <p className="nt-set-hero-sub">
            {words.text(
              profile.owner
                ? "choose.owner"
                : waitsForOwn(profile)
                  ? "adults.learner-waits"
                  : "choose.learner",
            )}
          </p>
        </AvatarChoice>
      </div>
      {said("avatar")}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          finishPseudonym();
        }}
      >
        <Group
          label={words.text("profile.pseudonym")}
          note={
            <>
              <p id={`${id}-pseudonym-hint`}>{words.text("profile.pseudonym-hint")}</p>
              {pseudonymError ? (
                <p id={`${id}-pseudonym-error`} role="alert" className="nt-error">
                  {words.text("profile.pseudonym-length")}
                </p>
              ) : null}
            </>
          }
        >
          <div className="nt-set-row nt-set-field">
            <label htmlFor={`${id}-pseudonym`} className="nt-set-label">
              {words.text("profile.pseudonym")}
            </label>
            <input
              id={`${id}-pseudonym`}
              type="text"
              autoComplete="off"
              value={typed ?? form.pseudonym}
              aria-invalid={pseudonymError}
              aria-describedby={described(
                `${id}-pseudonym-hint`,
                pseudonymError && `${id}-pseudonym-error`,
              )}
              onChange={(event) => setTyped(event.target.value)}
              onBlur={(event) => {
                // A window left for another blurs the field too, which still has the focus in it.
                if (document.activeElement !== event.currentTarget) finishPseudonym();
              }}
            />
          </div>
        </Group>
        {said("pseudonym")}
        {onRenew === undefined || !awaitsParent(profile) ? null : (
          <Group note={<p>{words.text("adults.renew-note")}</p>}>
            <LinkRow
              label={words.text("adults.renew")}
              value={words.text("adults.renew-open")}
              onPress={() => onRenew(profile)}
            />
          </Group>
        )}
        {profile.owner ? null : (
          <Group
            title={words.text("adults.learning")}
            note={<p>{words.text("adults.learning-note", { pseudonym: profile.pseudonym })}</p>}
          >
            <LinkRow label={words.text("progress.title")} onPress={() => navigate(WORK_PAGE)} />
          </Group>
        )}
        {profile.owner || onRestate === undefined ? null : (
          <Group
            note={
              <p>
                {words.text(
                  ageShut(profile)
                    ? "adults.age-shut"
                    : profile.ageCheckDue
                      ? "adults.age-due"
                      : "adults.age-note",
                )}
              </p>
            }
          >
            <LinkRow
              label={words.text("adults.age")}
              value={
                countries.find(({ code }) => code === profile.country)?.name ?? profile.country
              }
              onPress={() => onRestate(profile)}
            />
          </Group>
        )}
        <Group
          title={words.text("adults.profile-language")}
          note={
            <p>
              {words.text(
                profile.owner ? "adults.profile-language-own" : "adults.profile-language-line",
                { pseudonym: profile.pseudonym },
              )}
              {profile.owner
                ? null
                : ` ${words.text("adults.profile-language-child", { pseudonym: profile.pseudonym })}`}
            </p>
          }
        >
          <fieldset className="nt-set-choices">
            <legend className="nt-hidden-label">{words.text("adults.profile-language")}</legend>
            {LANGUAGES.map((tag) => (
              <TickRow
                key={tag}
                name={`${id}-language`}
                label={NAMES[tag]}
                lang={tag}
                checked={(form.language ?? language) === tag}
                onChange={() => edit({ language: tag })}
              />
            ))}
          </fieldset>
        </Group>
        {said("language")}
        <Group title={words.text("hints.title")}>
          <fieldset className="nt-set-choices">
            <legend className="nt-hidden-label">{words.text("hints.title")}</legend>
            <TickRow
              name={`${id}-hints`}
              label={words.text("hints.questions")}
              sub={words.text("hints.questions-line")}
              checked={form.hintMode === HintMode.QUESTIONS_ONLY}
              onChange={() => edit({ hintMode: HintMode.QUESTIONS_ONLY })}
            />
            <TickRow
              name={`${id}-hints`}
              label={words.text("hints.where")}
              sub={words.text("hints.where-line")}
              checked={form.hintMode === HintMode.SHOW_WHERE}
              onChange={() => edit({ hintMode: HintMode.SHOW_WHERE })}
            />
          </fieldset>
        </Group>
        {said("hintMode")}
        <Group
          title={words.text("answers.title")}
          note={
            <p id={`${id}-answers-hint`}>
              {words.text(profile.owner ? "answers.tap-own" : "answers.tap-line", {
                pseudonym: profile.pseudonym,
              })}
            </p>
          }
        >
          <SwitchRow
            label={words.text("answers.tap")}
            checked={form.answerByTap}
            describedBy={`${id}-answers-hint`}
            onChange={(answerByTap) => edit({ answerByTap })}
          />
        </Group>
        {said("answerByTap")}
        <Group
          title={words.text("adults.voicing")}
          note={
            <div id={`${id}-voicing-hint`}>
              <p>{words.text("adults.voicing-device")}</p>
              <p>{words.text("adults.voicing-reader")}</p>
            </div>
          }
        >
          <SwitchRow
            label={words.text("adults.voicing-on")}
            checked={form.voicing}
            describedBy={`${id}-voicing-hint`}
            onChange={(voicing) => edit({ voicing })}
          />
          <SegmentsRow
            label={words.text("adults.speed")}
            value={form.speed}
            options={[
              [VoicingSpeed.NORMAL, words.text("adults.speed-normal")],
              [VoicingSpeed.SLOW, words.text("adults.speed-slow")],
            ]}
            onChange={(speed) => edit({ speed })}
          />
        </Group>
        {said("voicing", "speed")}
        <p role="status" className="nt-hidden-label">
          {saved ? words.text("adults.saved") : null}
        </p>
      </form>
      <QuotaSection profile={profile} />
      <ExportRow of={{ what: "profile", profile }} onFailed={onFailed} />
      {profile.owner ? null : (
        <DeactivateProfile profile={profile} onSaved={onSaved} onFailed={onFailed} />
      )}
      {profile.owner || onDeleted === undefined ? null : (
        <DeleteProfile profile={profile} onDeleted={onDeleted} onFailed={onFailed} />
      )}
    </SectionScreen>
  );
}
