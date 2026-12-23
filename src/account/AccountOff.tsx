// A deactivated account's screen, as the mockup's `account-off`: at every sign-in to the account, in
// place of "Who is learning?", on its sky with the name and "Sign out" at the top, one dark card — the
// pause sign, that the account is deactivated, since when, what it means and until when;
// "Reactivate", by a fresh sign-in; "Export the account"; "Delete the account", by its question and a
// fresh sign-in.
import type { Account } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useState } from "react";
import type { Failure } from "../api/failure.ts";
import { Brand } from "../app/Brand.tsx";
import { Icon } from "../app/Icon.tsx";
import { Screen } from "../app/Screen.tsx";
import { ExportWindow } from "../export/ExportWindow.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { AccountAsk, type AccountAsking } from "./AccountAsk.tsx";
import { offDays } from "./deactivation.ts";
import { Stars } from "./Stars.tsx";

export interface AccountOffProps {
  readonly account: Account;
  readonly onSignOut: () => void;
  /** api returned the account: the account as its answer gives it. */
  readonly onReactivated: (account: Account) => void;
  /** api deleted the account. */
  readonly onDeleted: (linked: boolean) => void;
  /** A failure of a request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
}

export function AccountOff({
  account,
  onSignOut,
  onReactivated,
  onDeleted,
  onFailed,
}: AccountOffProps) {
  const { language, words } = useLanguage();
  const [asking, setAsking] = useState<AccountAsking | undefined>(undefined);
  const [exporting, setExporting] = useState(false);
  const { since, due } = offDays(account.deactivation, language);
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
        <button type="button" className="nt-off-export" onClick={() => setExporting(true)}>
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
      {asking === undefined ? null : (
        <AccountAsk
          asking={asking}
          onAsking={setAsking}
          onChanged={onReactivated}
          onDeleted={onDeleted}
          onFailed={onFailed}
        />
      )}
      {exporting ? (
        <ExportWindow
          of={{ what: "account" }}
          onSaved={() => setExporting(false)}
          onFailed={onFailed}
          onClose={() => setExporting(false)}
        />
      ) : null}
    </Screen>
  );
}
