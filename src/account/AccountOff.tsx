// A deactivated account's screen, as the mockup's `account-off` and `account-off-own`: at every
// sign-in to the account, in place of "Who is learning?", on its sky with the name and "Sign out" at
// the top, one dark card — the pause sign, that the account is deactivated, since when, what it
// means and until when; "Reactivate", by a fresh sign-in; "Export the account"; "Delete the
// account", by its question and a fresh sign-in. Under a line, each teen who agreed in their own
// profile exports it or withdraws that consent here, with no PIN, as from their profile's menu.
import type { Account, Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useId, useState } from "react";
import type { Failure } from "../api/failure.ts";
import { Brand } from "../app/Brand.tsx";
import { Icon } from "../app/Icon.tsx";
import { Screen } from "../app/Screen.tsx";
import { type Exported, ExportWindow } from "../export/ExportWindow.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { AccountAsk, type AccountAsking } from "./AccountAsk.tsx";
import { Avatar } from "./Avatar.tsx";
import { agreedSelf, offDays } from "./deactivation.ts";
import { Stars } from "./Stars.tsx";
import { WithdrawOwn } from "./WithdrawOwn.tsx";

export interface AccountOffProps {
  readonly account: Account;
  readonly onSignOut: () => void;
  /** api returned the account: the account as its answer gives it. */
  readonly onReactivated: (account: Account) => void;
  /** api deleted the account. */
  readonly onDeleted: (linked: boolean) => void;
  /** api deleted a teen's profile by their withdrawal. */
  readonly onWithdrawn: (profileId: string) => void;
  /** A failure of a request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
}

export function AccountOff({
  account,
  onSignOut,
  onReactivated,
  onDeleted,
  onWithdrawn,
  onFailed,
}: AccountOffProps) {
  const { language, words } = useLanguage();
  const id = useId();
  const [asking, setAsking] = useState<AccountAsking | undefined>(undefined);
  const [withdrawing, setWithdrawing] = useState<Profile | undefined>(undefined);
  const [exporting, setExporting] = useState<Exported | undefined>(undefined);
  const { since, due } = offDays(account.deactivation, language);
  const teens = account.profiles.filter(agreedSelf);
  return (
    <Screen
      title={words.text("account.off-title")}
      layout="profiles"
      before={
        <>
          <Stars />
          <div className="nt-profiles-top">
            <Brand className="nt-brand" />
            <button type="button" className="nt-who-out" onClick={onSignOut}>
              <Icon value="sign-out" />
              {words.text("signout.button")}
            </button>
          </div>
        </>
      }
      lead={
        <span className="nt-off-mark" aria-hidden="true">
          <Icon value="pause" />
        </span>
      }
    >
      <p className="nt-lead">{words.text("account.off-line", { since, due })}</p>
      <div className="nt-off-actions">
        <button
          type="button"
          className="nt-main"
          onClick={() => setAsking({ what: "reactivate", step: "sign-in" })}
        >
          {words.text("account.reactivate")}
        </button>
        <button
          type="button"
          className="nt-off-export"
          onClick={() => setExporting({ what: "account" })}
        >
          {words.text("export.row-account")}
        </button>
        <button
          type="button"
          className="nt-link nt-off-delete"
          onClick={() => setAsking({ what: "delete", step: "ask" })}
        >
          {words.text("account.delete")}
        </button>
      </div>
      {teens.length === 0 ? null : (
        <section className="nt-off-own" aria-labelledby={`${id}-own`}>
          <p id={`${id}-own`}>{words.text("account.own-note")}</p>
          <ul>
            {teens.map((teen) => (
              <li key={teen.profileId}>
                <Avatar code={teen.avatar} size="choice" />
                <span className="nt-off-own-name">{teen.pseudonym}</span>
                <button
                  type="button"
                  className="nt-off-own-export"
                  aria-label={words.text("export.teen-name", { name: teen.pseudonym })}
                  onClick={() => setExporting({ what: "profile", profile: teen, own: true })}
                >
                  {words.text("export.teen")}
                </button>
                <button
                  type="button"
                  aria-label={words.text("account.own-withdraw-name", { name: teen.pseudonym })}
                  onClick={() => setWithdrawing(teen)}
                >
                  {words.text("account.own-withdraw")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {asking === undefined ? null : (
        <AccountAsk
          asking={asking}
          onAsking={setAsking}
          onChanged={onReactivated}
          onDeleted={onDeleted}
          onFailed={onFailed}
        />
      )}
      {exporting === undefined ? null : (
        <ExportWindow
          of={exporting}
          onSaved={() => setExporting(undefined)}
          onFailed={onFailed}
          onClose={() => setExporting(undefined)}
        />
      )}
      {withdrawing === undefined ? null : (
        <WithdrawOwn
          learner={withdrawing}
          onWithdrawn={(profileId) => {
            setWithdrawing(undefined);
            onWithdrawn(profileId);
          }}
          onFailed={onFailed}
          onClose={() => setWithdrawing(undefined)}
        />
      )}
    </Screen>
  );
}
