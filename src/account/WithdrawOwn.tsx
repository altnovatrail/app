// A learner's withdrawal of their own consent, as the mockup's `teen-consent-withdraw`: from the
// profile's menu of a learner who agreed themselves, with no PIN — the question, whose line says
// plainly that everything of the profile goes and asks to export it first — but to a learner whose
// parent gave the consent, whose export is an adult's: api gives them none —; Withdraw sends `WithdrawOwnConsent` under the cover in the question, and once api has deleted the
// profile it leaves the account and the device. What failed the question says, Withdraw there to
// press again, and the session hears of it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useEffect, useRef, useState } from "react";
import { type AskAction, AskDialog } from "../adults/AskDialog.tsx";
import { useApi } from "../api/ApiContext.tsx";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { ExportFirst } from "../export/ExportFirst.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { withdrawOwn } from "./children.ts";
import { agreedSelf } from "./deactivation.ts";

export function WithdrawOwn({
  learner,
  onWithdrawn,
  onFailed,
  onClose,
  copy,
}: {
  readonly learner: Profile;
  /** api deleted the profile, or had already. */
  readonly onWithdrawn: (profileId: string) => void;
  /** A failure of the withdrawal, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
  readonly onClose: () => void;
  /** The copy the window before this question handed to the downloads. */
  readonly copy?: string | undefined;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const withdraw = async () => {
    setSaid(undefined);
    setWaiting(true);
    const failure = await withdrawOwn(api, learner.profileId);
    // The session hears the outcome even when the question has gone meanwhile: a profile api
    // deleted must leave the device all the same.
    if (mounted.current) {
      setWaiting(false);
      if (failure !== undefined) setSaid(failureText(failure, words));
    }
    if (failure === undefined) onWithdrawn(learner.profileId);
    else onFailed(failure);
  };
  const ask = (line: string, exportFirst: readonly AskAction[]) => (
    <AskDialog
      title={words.text("own.withdraw-title", { name: learner.pseudonym })}
      line={line}
      actions={[
        { label: words.text("own.withdraw-yes"), tone: "danger", onPress: () => void withdraw() },
        ...exportFirst,
      ]}
      onCancel={onClose}
      waiting={waiting ? "own.withdrawing" : undefined}
      said={said}
    />
  );
  const line = words.text("own.withdraw-line");
  if (!agreedSelf(learner)) return ask(line, []);
  return (
    <ExportFirst
      of={{ what: "profile", profile: learner, own: true }}
      copy={copy}
      onFailed={onFailed}
    >
      {(first) => ask(first.line(line, words.text("export.first-own")), [first.button])}
    </ExportFirst>
  );
}
