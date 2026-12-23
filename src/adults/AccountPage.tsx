// The page Account of Settings, `#/adults/account`, as the mockup's `settings-account`:
// "Deactivate account" in orange and "Delete account" in red, each with what it does, and each
// asking its question, then a fresh sign-in. The account deactivated goes to the session, which
// opens its own screen; the account deleted, to the session, which signs out and erases it here.
// Above them, "Export the account", which asks nothing: the file stays on this device.
import type { Account } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useState } from "react";
import { AccountAsk, type AccountAsking } from "../account/AccountAsk.tsx";
import type { Failure } from "../api/failure.ts";
import { ADULTS, type Route } from "../app/router.ts";
import { ExportRow } from "../export/ExportFirst.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { ActionRow, Group } from "./rows.tsx";
import { SectionScreen } from "./SectionScreen.tsx";

/** The page Account. */
export const ACCOUNT_PAGE: Route = { screen: ADULTS.screen, parts: ["account"] };

export function AccountPage({
  onDeactivated,
  onDeleted,
  onFailed,
}: {
  /** api deactivated the account: the account as its answer gives it. */
  readonly onDeactivated: (account: Account) => void;
  /** api deleted the account; `linked`, and its link with Google may have stayed. */
  readonly onDeleted: (linked: boolean) => void;
  /** A failure of a request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
}) {
  const { words } = useLanguage();
  const [asking, setAsking] = useState<AccountAsking | undefined>(undefined);
  return (
    <SectionScreen title={words.text("adults.account")}>
      <ExportRow of={{ what: "account" }} onFailed={onFailed} />
      <Group note={<p>{words.text("adults.account-deactivate-note")}</p>}>
        <ActionRow
          label={words.text("adults.account-deactivate")}
          danger
          onPress={() => setAsking({ what: "deactivate", step: "ask" })}
        />
      </Group>
      <Group note={<p>{words.text("adults.account-delete-note")}</p>}>
        <ActionRow
          label={words.text("adults.account-delete")}
          deletes
          onPress={() => setAsking({ what: "delete", step: "ask" })}
        />
      </Group>
      {asking === undefined ? null : (
        <AccountAsk
          asking={asking}
          onAsking={setAsking}
          onChanged={onDeactivated}
          onDeleted={onDeleted}
          onFailed={onFailed}
        />
      )}
    </SectionScreen>
  );
}
