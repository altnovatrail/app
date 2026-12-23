// The storage of a profile's works on the server, on the profile's page in the section for adults
// (the contract, "The storage of works" and "The versions of
// the texts"): off unless an adult switched it on, as `Profile.work_storage` says. Switching it on
// is a consent: the text `storage-consent` as `GetLegalTexts` gives it in the language of the
// section, in place, with what spec has the switch say, its next version below it with the day
// it applies from, and a checkbox ticked for the version shown; `SetWorkStorage` names that
// version — the current one —, and a version no longer current reads the text again and asks again,
// as the invite code does. Switching it off goes at once, with no question. Switched on, it
// sends by `PutWork` every work the profile keeps on this device, and switched off, it lets go of
// the marks of what the server kept, which the server has erased.
import { ConsentGiver, type Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { type FormEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { ApiError, type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { Tick } from "../app/Tick.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LegalText, NextLegalText } from "../legal/LegalText.tsx";
import { readLegal, STORAGE_TEXT, type Versions, versionsOf } from "../legal/texts.ts";
import type { Device } from "../storage/device.ts";
import { keptAt } from "../works/list.ts";
import { drawPicture } from "../works/picture.ts";
import type { Draw } from "../works/stored.ts";
import { createFollower } from "../works/switched.ts";
import { WorksWindow } from "../works/WorksWindow.tsx";
import { Group, InfoRow, LinkRow } from "./rows.tsx";

/** No text: before the first read, and after a failure. */
const NO_TEXT: Versions = { current: undefined, next: undefined };

/**
 * The consent, in place of the button that switches the storage on: the text in force, read when
 * it opens, its next version, and the checkbox that holds for the version it was ticked for. While
 * the text is read again, the one read before stays, so that the checkbox keeps its place.
 */
function Consent({
  profile,
  onSwitchedOn,
  onCancel,
  onFailed,
}: {
  readonly profile: Profile;
  readonly onSwitchedOn: (profile: Profile) => void;
  readonly onCancel: () => void;
  readonly onFailed: (failure: Failure) => void;
}) {
  const api = useApi();
  const { language, words } = useLanguage();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const read = useCallback(
    async (of: Api): Promise<Versions> => versionsOf(await readLegal(of, language), STORAGE_TEXT),
    [language],
  );
  const texts = useRequest(read);
  const before = useRef<Versions>(NO_TEXT);
  if (texts.status === "done") before.current = texts.value;
  const consent =
    texts.status === "failed" ? NO_TEXT : texts.status === "done" ? texts.value : before.current;
  const shown = consent.current;
  // The version the checkbox was ticked for: another version shown unticks it.
  const version = shown === undefined ? "" : `${shown.id} ${shown.version}`;
  const [agreedTo, setAgreedTo] = useState<string | undefined>(undefined);
  const agreed = agreedTo === version;
  const [error, setError] = useState<string | undefined>(undefined);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function submit(event: FormEvent) {
    // Until the text is read the button is off, and so is the form's submission by Enter.
    event.preventDefault();
    if (pending) return;
    setFailure(undefined);
    if (!agreed) {
      setError(words.text("storage.agree-needed"));
      return field.current?.focus();
    }
    setError(undefined);
    setPending(true);
    try {
      const answer = await api.account.setWorkStorage({
        profileId: profile.profileId,
        action: Action.ADULT,
        enabled: true,
        // A text with no version in force is named by no request.
        ...(shown === undefined ? {} : { text: { id: shown.id, version: shown.version } }),
      });
      if (answer.profile === undefined) throw new ApiError({ kind: "invalid" });
      onSwitchedOn(answer.profile);
    } catch (reason) {
      const failed = parseFailure(reason);
      if (refusedWith(failed, Cause.TEXT_NOT_CURRENT)) {
        // The current version is read again, and agreed to again once it is shown.
        setAgreedTo(undefined);
        setError(words.text("storage.text-changed"));
        texts.retry();
        field.current?.focus();
      } else {
        setFailure(failed);
        onFailed(failed);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate aria-labelledby={`${id}-title`} onSubmit={(event) => void submit(event)}>
      <h3 id={`${id}-title`} ref={heading} tabIndex={-1}>
        {words.text("storage.consent")}
      </h3>
      {texts.status === "failed" ? (
        <ReadFailure failure={texts.failure} onRetry={texts.retry} />
      ) : null}
      {shown !== undefined ? (
        <LegalText text={shown} level={4} />
      ) : texts.status === "loading" ? (
        // The text comes closed: its title's line alone.
        <Loading>
          <Sk width="12rem" height="1rem" radius="0.3125rem" />
        </Loading>
      ) : null}
      {consent.next === undefined ? null : (
        <NextLegalText text={consent.next} current={shown} level={4} />
      )}
      <p id={`${id}-what`}>{words.text("storage.what")}</p>
      <div className="nt-field">
        <div className="nt-check">
          <Tick>
            <input
              ref={field}
              id={`${id}-agree`}
              type="checkbox"
              checked={agreed}
              aria-invalid={error !== undefined}
              aria-describedby={error === undefined ? `${id}-what` : `${id}-what ${id}-error`}
              onChange={(event) => {
                setAgreedTo(event.target.checked ? version : undefined);
                // Ticked, the field is right: what it lacked is said no more.
                if (event.target.checked) setError(undefined);
              }}
            />
          </Tick>
          <label htmlFor={`${id}-agree`}>{words.text("storage.agree")}</label>
        </div>
        {error === undefined ? null : (
          <p id={`${id}-error`} className="nt-error">
            {error}
          </p>
        )}
      </div>
      <div className="nt-buttons">
        {/* Not disabled while it is under way: a disabled button would drop the focus. */}
        <button
          type="submit"
          disabled={texts.status !== "done"}
          aria-disabled={pending || undefined}
        >
          {words.text("storage.switch-on")}
        </button>
        <button type="button" className="nt-secondary" onClick={onCancel}>
          {words.text("common.cancel")}
        </button>
      </div>
      {failure === undefined ? null : (
        <p role="alert" className="nt-error">
          {failureText(failure, words)}
        </p>
      )}
    </form>
  );
}

/** The way to the list of the works on the server, with how many there are. */
function WorksRow({ profile, device }: { readonly profile: Profile; readonly device: Device }) {
  const { words } = useLanguage();
  const { profileId } = profile;
  const read = useCallback((api: Api) => keptAt(api, profileId, Action.ADULT), [profileId]);
  const kept = useRequest(read);
  const [count, setCount] = useState<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const known = count ?? (kept.status === "done" ? kept.value.size : undefined);
  return (
    <>
      <LinkRow
        label={words.text("works.title")}
        {...(known !== undefined
          ? { value: String(known) }
          : kept.status === "loading"
            ? { value: <Sk width="1.25rem" height="1rem" radius="0.3125rem" /> }
            : {})}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <WorksWindow
          profileId={profileId}
          name={profile.pseudonym}
          action={Action.ADULT}
          device={device}
          onClose={() => setOpen(false)}
          onCount={setCount}
        />
      ) : null}
    </>
  );
}

export function WorkStorage({
  profile,
  device,
  onSaved,
  onFailed,
  draw = drawPicture,
}: {
  readonly profile: Profile;
  /** The device whose works of the profile go to the server once the storage is on. */
  readonly device: Device;
  /** api switched the storage: the profile as its answer gives it. */
  readonly onSaved: (profile: Profile) => void;
  /** The request did not go through: the section says why, and the session may move by it. */
  readonly onFailed: (failure: Failure) => void;
  readonly draw?: Draw;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const { profileId } = profile;
  /** The works this device keeps of the profile: sent, once the storage is on; unmarked, once off. */
  const { follow: followed, heard } = useMemo(
    () => createFollower({ api, device, profileId, draw, onProfile: onSaved }),
    [api, device, profileId, draw, onSaved],
  );
  useEffect(() => heard(profile), [heard, profile]);
  const id = useId();
  const toggle = useRef<HTMLInputElement>(null);
  const [consenting, setConsenting] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  // Each switch done, and the consent left, gives the focus back to the switch.
  const [settled, setSettled] = useState(0);
  useEffect(() => {
    if (settled > 0) toggle.current?.focus();
  }, [settled]);
  const on = profile.workStorage;
  // Switched on elsewhere — another tab —, the consent open here has nothing left to ask: it goes,
  // and gives the focus back to the switch, rather than come back once it is off again.
  useEffect(() => {
    if (on && consenting) {
      setConsenting(false);
      setSettled((n) => n + 1);
    }
  }, [on, consenting]);

  async function switchOff() {
    if (pending) return;
    setFailure(undefined);
    setPending(true);
    try {
      const answer = await api.account.setWorkStorage({
        profileId: profile.profileId,
        action: Action.ADULT,
        enabled: false,
      });
      if (answer.profile === undefined) throw new ApiError({ kind: "invalid" });
      onSaved(answer.profile);
      void followed(answer.profile);
      setSettled((n) => n + 1);
    } catch (reason) {
      const failed = parseFailure(reason);
      setFailure(failed);
      onFailed(failed);
    } finally {
      setPending(false);
    }
  }

  return (
    <Group
      title={words.text("storage.title")}
      note={
        <>
          <p id={`${id}-state`} role="status">
            {words.text(on ? "storage.on" : "storage.off")}
          </p>
          {on ? <p id={`${id}-off`}>{words.text("storage.off-hint")}</p> : null}
          {failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(failure, words)}
            </p>
          )}
        </>
      }
    >
      <label className="nt-set-row">
        <span className="nt-set-text">
          <span className="nt-set-label">{words.text("storage.keep")}</span>
        </span>
        {/* Not disabled while it is under way: a disabled switch would drop the focus. */}
        <input
          ref={toggle}
          type="checkbox"
          role="switch"
          className="nt-set-input"
          checked={on}
          aria-checked={on}
          aria-disabled={pending || undefined}
          aria-describedby={on ? `${id}-off` : undefined}
          onChange={() => {
            if (pending) return;
            setFailure(undefined);
            // On, it goes off at once; off, it asks the consent first, and a second press leaves it.
            if (on) void switchOff();
            else setConsenting((now) => !now);
          }}
        />
        <span className="nt-set-switch" />
      </label>
      {on ? <WorksRow profile={profile} device={device} /> : null}
      {consenting && !on ? (
        <div className="nt-set-inset">
          <Consent
            profile={profile}
            onSwitchedOn={(changed) => {
              onSaved(changed);
              void followed(changed);
              setConsenting(false);
              setSettled((n) => n + 1);
            }}
            onCancel={() => {
              setConsenting(false);
              setSettled((n) => n + 1);
            }}
            onFailed={onFailed}
          />
        </div>
      ) : null}
    </Group>
  );
}

/**
 * The storage of the works at the profile of a learner who consents themselves: theirs to decide, in
 * their own menu — api refuses an adult there —, so the page says who decides and how it stands.
 */
export function LearnerStorage({ profile }: { readonly profile: Profile }) {
  const { words } = useLanguage();
  const name = profile.pseudonym;
  let sub = words.text("storage.learner-off", { name });
  if (profile.workStorage) {
    const own = profile.workStorageGiver === ConsentGiver.LEARNER;
    sub = words.text(own ? "storage.learner-on" : "storage.learner-asked", { name });
  }
  return (
    <Group title={words.text("storage.title")} note={<p>{words.text("storage.learner-note")}</p>}>
      <InfoRow
        icon="set-account"
        tile="grey"
        label={words.text("storage.learner-decides", { name })}
        sub={sub}
      />
    </Group>
  );
}
