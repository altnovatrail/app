// The foot of a child's page in Settings, as the mockup's `settings-child`, `settings-delete` and
// `settings-delete-signin`: "Delete profile" in red, with what it does; the question, whose line
// says plainly that everything of the profile goes and asks to export it first; then the fresh sign-in, and `DeleteProfile` under the cover. api's answer that the profile
// is gone already is a deletion too; any other failure the sign-in's window says, and the session
// hears of it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import { ExportFirst } from "../export/ExportFirst.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { FreshSignIn } from "../signin/FreshSignIn.tsx";
import { AskDialog } from "./AskDialog.tsx";
import { ActionRow, Group } from "./rows.tsx";

export function DeleteProfile({
  profile,
  onDeleted,
  onFailed,
}: {
  readonly profile: Profile;
  /** api deleted the profile, or had already. */
  readonly onDeleted: (profileId: string) => void;
  /** A failure of the deletion, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const [step, setStep] = useState<"ask" | "sign-in" | undefined>(undefined);
  const pseudonym = profile.pseudonym;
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
  return (
    <>
      <Group note={<p>{words.text("adults.delete-note", { pseudonym })}</p>}>
        <ActionRow label={words.text("adults.delete")} deletes onPress={() => setStep("ask")} />
      </Group>
      {step === "ask" ? (
        <ExportFirst of={{ what: "profile", profile }} onFailed={onFailed}>
          {(first) => (
            <AskDialog
              title={words.text("adults.delete-title", { pseudonym })}
              line={first.line(words.text("adults.delete-line"), words.text("export.first-work"))}
              actions={[
                {
                  label: words.text("adults.delete-yes"),
                  tone: "danger",
                  onPress: () => setStep("sign-in"),
                },
                first.button,
              ]}
              onCancel={() => setStep(undefined)}
            />
          )}
        </ExportFirst>
      ) : null}
      {step === "sign-in" ? (
        <FreshSignIn
          why={words.text("adults.delete-why")}
          waiting="adults.deleting"
          act={remove}
          onDone={() => {
            setStep(undefined);
            onDeleted(profile.profileId);
          }}
          onClose={() => setStep(undefined)}
        />
      ) : null}
    </>
  );
}
