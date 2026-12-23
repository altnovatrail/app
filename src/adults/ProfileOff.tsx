// A child's deactivation in Settings, as the mockup's `settings-deactivate`, `settings-deactivate-pin`,
// `settings-child-off` and `settings-reactivate-pin`: on a child's page "Deactivate profile" in
// orange above its deletion, with what it does; its question, then the grown-ups' PIN, then
// `DeactivateProfile` under the cover. A deactivated child's page has no form and no Save: the day
// it was deactivated and the day api deletes it unless it is returned, "Reactivate profile" behind
// the PIN, `ReactivateProfile` under the cover — or, where the parent's no to the consent asked anew
// paused the profile, that question again —, its export and its deletion. The question of a
// deactivation offers the export first too: the profile is deleted once its days are over. The profile api gave goes to the session, which the other tabs hear of; what
// failed the page says under the row, and the session hears of it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "../account/Avatar.tsx";
import {
  deactivateProfile,
  offDays,
  type ProfileResult,
  reactivateProfile,
} from "../account/deactivation.ts";
import { PinSheet } from "../account/PinSheet.tsx";
import { pausedByNo } from "../account/renewal.ts";
import { useApi } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { ExportFirst, ExportRow } from "../export/ExportFirst.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { AskDialog } from "./AskDialog.tsx";
import { DeleteProfile } from "./DeleteProfile.tsx";
import { useLeave } from "./leave.tsx";
import { ActionRow, Group, InfoRow } from "./rows.tsx";
import { SectionScreen } from "./SectionScreen.tsx";

/**
 * A request on the profile past the PIN, under the cover: the profile api gave goes to `onSaved`,
 * a failure to the page and to `onFailed`. The page may be gone by the answer, as a deactivated
 * one gives way to its page of a deactivated profile: the session hears all the same.
 */
function usePinned(
  ask: (api: Api) => Promise<ProfileResult>,
  onSaved: (profile: Profile) => void,
  onFailed: (failure: Failure) => void,
) {
  const api = useApi();
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const go = async () => {
    setFailure(undefined);
    setWaiting(true);
    const result = await ask(api);
    if (mounted.current) {
      setWaiting(false);
      if (result.kind === "failed") setFailure(result.failure);
    }
    if (result.kind === "done") onSaved(result.profile);
    else onFailed(result.failure);
  };
  return { waiting, failure, go };
}

/** What failed under a row, in the screen's words. */
function Said({ failure }: { readonly failure: Failure | undefined }) {
  const { words } = useLanguage();
  if (failure === undefined) return null;
  return (
    <p role="alert" className="nt-error nt-set-alert">
      {failureText(failure, words)}
    </p>
  );
}

/** "Deactivate profile" at the foot of a child's page: the question, the PIN, the request. */
export function DeactivateProfile({
  profile,
  onSaved,
  onFailed,
}: {
  readonly profile: Profile;
  /** api deactivated the profile: the profile as its answer gives it. */
  readonly onSaved: (profile: Profile) => void;
  readonly onFailed: (failure: Failure) => void;
}) {
  const { words } = useLanguage();
  const leave = useLeave();
  const [step, setStep] = useState<"ask" | "pin" | undefined>(undefined);
  const pseudonym = profile.pseudonym;
  const { waiting, failure, go } = usePinned(
    (api) => deactivateProfile(api, profile.profileId),
    onSaved,
    onFailed,
  );
  return (
    <>
      <Group note={<p>{words.text("adults.deactivate-note", { pseudonym })}</p>}>
        {/* The page gives way to a deactivated one: changes not saved are asked of first. */}
        <ActionRow
          label={words.text("adults.deactivate")}
          danger
          onPress={() => leave(() => setStep("ask"))}
        />
      </Group>
      <Said failure={failure} />
      {step === "ask" ? (
        <ExportFirst of={{ what: "profile", profile }} onFailed={onFailed}>
          {(first) => (
            <AskDialog
              title={words.text("adults.deactivate-title", { pseudonym })}
              line={first.line(words.text("adults.deactivate-line", { pseudonym }))}
              actions={[
                {
                  label: words.text("adults.deactivate-yes"),
                  tone: "pause",
                  onPress: () => setStep("pin"),
                },
                first.button,
              ]}
              onCancel={() => setStep(undefined)}
            />
          )}
        </ExportFirst>
      ) : null}
      {step === "pin" ? (
        <PinSheet
          why={words.text("pin.deactivate", { name: pseudonym })}
          onRight={() => {
            setStep(undefined);
            void go();
          }}
          onClose={() => setStep(undefined)}
        />
      ) : null}
      {waiting ? <OpeningWindow words="adults.deactivating" /> : null}
    </>
  );
}

/**
 * A deactivated child's page: its avatar, name and that it is deactivated; since when and until
 * when; its return behind the PIN; its deletion.
 */
export function ProfileOffPage({
  profile,
  onSaved,
  onFailed,
  onRenew,
  onDeleted,
}: {
  readonly profile: Profile;
  /** api returned the profile: the profile as its answer gives it. */
  readonly onSaved: (profile: Profile) => void;
  readonly onFailed: (failure: Failure) => void;
  /**
   * Opens the consent asked anew, in place of the section: a profile the parent's no paused returns
   * by a yes to it alone.
   */
  readonly onRenew?: (profile: Profile) => void;
  /** api deleted the profile; none, and the page offers no deletion. */
  readonly onDeleted?: (profileId: string) => void;
}) {
  const { language, words } = useLanguage();
  const [pin, setPin] = useState(false);
  const pseudonym = profile.pseudonym;
  const { since, due } = offDays(profile.deactivation, language);
  const refused = onRenew !== undefined && pausedByNo(profile);
  const { waiting, failure, go } = usePinned(
    (api) => reactivateProfile(api, profile.profileId),
    onSaved,
    onFailed,
  );
  return (
    <SectionScreen title={words.text("adults.profile", { pseudonym })}>
      <div className="nt-set-hero">
        <Avatar code={profile.avatar} size="profile" />
        <p className="nt-set-hero-name">{pseudonym}</p>
        <p className="nt-set-hero-sub">{words.text("adults.learner-off")}</p>
      </div>
      <Group>
        <InfoRow
          icon="pause"
          tile="grey"
          label={words.text("adults.off-since", { date: since })}
          sub={words.text("adults.off-line", { pseudonym, due })}
        />
      </Group>
      <Group
        note={
          <p>
            {words.text(refused ? "adults.reactivate-consent" : "adults.reactivate-note", {
              pseudonym,
            })}
          </p>
        }
      >
        <ActionRow label={words.text("adults.reactivate")} onPress={() => setPin(true)} />
      </Group>
      <Said failure={failure} />
      <ExportRow of={{ what: "profile", profile }} onFailed={onFailed} />
      {onDeleted === undefined ? null : (
        <DeleteProfile profile={profile} onDeleted={onDeleted} onFailed={onFailed} />
      )}
      {pin ? (
        <PinSheet
          why={words.text("pin.reactivate", { name: pseudonym })}
          onRight={() => {
            setPin(false);
            if (refused) onRenew(profile);
            else void go();
          }}
          onClose={() => setPin(false)}
        />
      ) : null}
      {waiting ? <OpeningWindow words="off.reactivating" /> : null}
    </SectionScreen>
  );
}
