// The windows of a deactivated child's card on "Who is learning?", as the mockup's `who-off-card`
// and `who-off-own`: over the sky dimmed, the profile's avatar greyed, that it is deactivated, since
// when and until when. Past the grown-ups' PIN, "Reactivate" sends `ReactivateProfile` under the
// cover in the window, and "Delete the profile" asks a fresh sign-in, then `DeleteProfile`. A teen
// who agreed themselves opens theirs with no PIN: "Withdraw my consent", its question as from their
// profile's menu, and "A grown-up: reactivate or delete", which the gate opens past the PIN. No
// export is offered, since this build makes none. Cancel in a question past the window goes back to
// it. What failed the window says, and the session hears of it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { useEffect, useRef, useState } from "react";
import { AskDialog } from "../adults/AskDialog.tsx";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { FreshSignIn } from "../signin/FreshSignIn.tsx";
import { Avatar } from "./Avatar.tsx";
import { offDays, reactivateProfile } from "./deactivation.ts";
import { WithdrawOwn } from "./WithdrawOwn.tsx";

/** The profile's avatar greyed, above the window's question. */
function Greyed({ profile }: { readonly profile: Profile }) {
  return (
    <span className="nt-ask-avatar" aria-hidden="true">
      <Avatar code={profile.avatar} size="choice" />
    </span>
  );
}

/** A deactivated child's own window past the PIN: its return, or its deletion. */
export function OffCard({
  profile,
  onReactivated,
  onDeleted,
  onFailed,
  onClose,
}: {
  readonly profile: Profile;
  /** api returned the profile: the profile as its answer gives it. */
  readonly onReactivated: (profile: Profile) => void;
  /** api deleted the profile, or had already. */
  readonly onDeleted: (profileId: string) => void;
  readonly onFailed: (failure: Failure) => void;
  readonly onClose: () => void;
}) {
  const api = useApi();
  const { language, words } = useLanguage();
  const [signIn, setSignIn] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const name = profile.pseudonym;
  const { since, due } = offDays(profile.deactivation, language);
  const reactivate = async () => {
    setSaid(undefined);
    setWaiting(true);
    const result = await reactivateProfile(api, profile.profileId);
    if (mounted.current) {
      setWaiting(false);
      if (result.kind === "failed") setSaid(failureText(result.failure, words));
    }
    if (result.kind === "done") onReactivated(result.profile);
    else onFailed(result.failure);
  };
  const remove = async (): Promise<Failure | undefined> => {
    try {
      await api.account.deleteProfile({ profileId: profile.profileId });
      return undefined;
    } catch (reason) {
      const failure = parseFailure(reason);
      if (refusedWith(failure, Cause.NO_PROFILE)) return undefined;
      if (failure.kind !== "fresh-sign-in") onFailed(failure);
      return failure;
    }
  };
  if (signIn) {
    return (
      <FreshSignIn
        why={words.text("adults.delete-why")}
        waiting="adults.deleting"
        act={remove}
        onDone={() => onDeleted(profile.profileId)}
        onClose={() => setSignIn(false)}
      />
    );
  }
  return (
    <AskDialog
      lead={<Greyed profile={profile} />}
      title={words.text("off.title", { name })}
      line={words.text("off.line", { name, since, due })}
      actions={[
        { label: words.text("off.reactivate"), tone: "main", onPress: () => void reactivate() },
        { label: words.text("off.delete"), tone: "caution", onPress: () => setSignIn(true) },
      ]}
      onCancel={onClose}
      waiting={waiting ? "off.reactivating" : undefined}
      said={said}
    />
  );
}

/** The window of a deactivated teen who agreed themselves, with no PIN: their withdrawal, or a grown-up's. */
export function OwnOff({
  profile,
  onWithdrawn,
  onFailed,
  onGrownUp,
  onClose,
}: {
  readonly profile: Profile;
  /** api deleted the profile by the teen's withdrawal. */
  readonly onWithdrawn: (profileId: string) => void;
  readonly onFailed: (failure: Failure) => void;
  /** "A grown-up: reactivate or delete": the PIN, then the window past it. */
  readonly onGrownUp: () => void;
  readonly onClose: () => void;
}) {
  const { language, words } = useLanguage();
  const [withdrawing, setWithdrawing] = useState(false);
  const name = profile.pseudonym;
  const { since } = offDays(profile.deactivation, language);
  if (withdrawing) {
    return (
      <WithdrawOwn
        learner={profile}
        onWithdrawn={onWithdrawn}
        onFailed={onFailed}
        onClose={() => setWithdrawing(false)}
      />
    );
  }
  return (
    <AskDialog
      lead={<Greyed profile={profile} />}
      title={words.text("off.title", { name })}
      line={words.text("off.own-line", { since })}
      actions={[
        { label: words.text("own.withdraw"), tone: "caution", onPress: () => setWithdrawing(true) },
        { label: words.text("off.grown-up"), tone: "link", onPress: onGrownUp },
      ]}
      onCancel={onClose}
    />
  );
}
