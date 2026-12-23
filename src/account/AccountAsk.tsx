// The account's own questions, as the mockup's `settings-account-deactivate`,
// `settings-account-signin`, `account-off-reactivate` and `account-off-delete`: the account's
// deactivation and its deletion ask their question first, then a fresh sign-in — its return asks the
// sign-in alone —, then `DeactivateAccount`, `ReactivateAccount` or `DeleteAccount` under the cover.
// Each of the two questions offers the export of the account first. The account deleted, the link with
// Google is taken back by the token of that sign-in, under the same cover. What failed the sign-in's
// window says, and the session hears of it; the account api gave, or its deletion, goes to the
// screen.
import type { Account } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useEffect, useRef } from "react";
import { AskDialog } from "../adults/AskDialog.tsx";
import { useApi } from "../api/ApiContext.tsx";
import type { Failure } from "../api/failure.ts";
import { ExportFirst } from "../export/ExportFirst.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { FreshSignIn } from "../signin/FreshSignIn.tsx";
import { revokeGoogle } from "../signin/revoke.ts";
import {
  type AccountResult,
  deactivateAccount,
  deleteAccount,
  reactivateAccount,
} from "./deactivation.ts";

/** What is asked of the account, at its question or at its fresh sign-in. */
export interface AccountAsking {
  readonly what: "deactivate" | "reactivate" | "delete";
  readonly step: "ask" | "sign-in";
}

/** The words of each question, its button and its sign-in. */
const ASKED = {
  deactivate: {
    title: "account.deactivate-title",
    line: "account.deactivate-line",
    first: undefined,
    yes: "account.deactivate-yes",
    tone: "pause",
    why: "account.deactivate-why",
    waiting: "account.deactivating",
  },
  delete: {
    title: "account.delete-title",
    line: "account.delete-line",
    first: "export.first-work",
    yes: "account.delete-yes",
    tone: "danger",
    why: "account.delete-why",
    waiting: "account.deleting",
  },
  reactivate: {
    title: undefined,
    line: undefined,
    first: undefined,
    yes: undefined,
    tone: undefined,
    why: "account.reactivate-why",
    waiting: "account.reactivating",
  },
} as const;

export function AccountAsk({
  asking,
  onAsking,
  onChanged,
  onDeleted,
  onFailed,
}: {
  readonly asking: AccountAsking;
  /** The next step, or none: the question closed. */
  readonly onAsking: (asking: AccountAsking | undefined) => void;
  /** api deactivated or returned the account: the account as its answer gives it. */
  readonly onChanged: (account: Account) => void;
  /** api deleted the account; `linked`, and its link with Google may have stayed. */
  readonly onDeleted: (linked: boolean) => void;
  /** A failure of a request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const given = useRef<Account | undefined>(undefined);
  const linked = useRef(false);
  // The account is gone at api and the session has not heard: it hears by onDone, or at once when
  // the screen goes from under the question, as by the browser's back, while Google is waited for.
  const untold = useRef(false);
  const gone = useRef(false);
  const tell = useRef((_linked: boolean) => {});
  tell.current = (linkLeft) => {
    if (!untold.current) return;
    untold.current = false;
    onDeleted(linkLeft);
  };
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      tell.current(true);
    };
  }, []);
  const asked = ASKED[asking.what];
  const act = async (accessToken: string | undefined): Promise<Failure | undefined> => {
    let failure: Failure | undefined;
    if (asking.what === "delete") {
      failure = await deleteAccount(api);
      if (failure === undefined) {
        untold.current = true;
        const revoked = revokeGoogle(accessToken);
        if (gone.current) tell.current(true);
        linked.current = !(await revoked);
      }
    } else {
      const result: AccountResult =
        asking.what === "deactivate" ? await deactivateAccount(api) : await reactivateAccount(api);
      if (result.kind === "done") given.current = result.account;
      else failure = result.failure;
    }
    if (failure !== undefined && failure.kind !== "fresh-sign-in") onFailed(failure);
    return failure;
  };
  if (asking.step === "ask" && asked.title !== undefined) {
    return (
      <ExportFirst of={{ what: "account" }} onFailed={onFailed}>
        {(first) => (
          <AskDialog
            title={words.text(asked.title)}
            line={first.line(
              words.text(asked.line),
              asked.first === undefined ? undefined : words.text(asked.first),
            )}
            actions={[
              {
                label: words.text(asked.yes),
                tone: asked.tone,
                onPress: () => onAsking({ what: asking.what, step: "sign-in" }),
              },
              first.button,
            ]}
            onCancel={() => onAsking(undefined)}
          />
        )}
      </ExportFirst>
    );
  }
  return (
    <FreshSignIn
      why={words.text(asked.why)}
      waiting={asked.waiting}
      act={act}
      onDone={() => {
        onAsking(undefined);
        const account = given.current;
        given.current = undefined;
        if (asking.what === "delete") tell.current(linked.current);
        else if (account !== undefined) onChanged(account);
      }}
      onClose={() => onAsking(undefined)}
    />
  );
}
