// A legal text asked anew, as the mockup's `renew-terms`, `renew-child` and `renew-teen`: over the
// sky, on the dark card, what is new since the version accepted before — from api, in the language of
// the screen, its shapes meanwhile —, the way to the whole text, and two answers, none chosen: until
// one is, Continue is shut. Under them, what a no does, said before it is given. The owner's answer is
// of the policy and the terms together: a no opens the ways out of the account, the export, the
// deactivation and the deletion, and Cancel goes back to the text. A parent answers for one child: a
// no pauses the profile. A learner who consents themselves answers for theirs: a no is the withdrawal
// of their consent, whose own question deletes the profile. "Export first" stands beside "Not now",
// which leaves the question open. A version no longer current is read again and shown before the
// answer goes once more; a failure the session's own moves it, and the rest the screen says.
import type { Account, Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { type FormEvent, type ReactNode, useCallback, useId, useRef, useState } from "react";
import { AskDialog } from "../adults/AskDialog.tsx";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { described } from "../app/described.ts";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { ExportFirst } from "../export/ExportFirst.tsx";
import { type Exported, ExportWindow } from "../export/ExportWindow.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { readTexts } from "../legal/texts.ts";
import { AccountAsk, type AccountAsking } from "./AccountAsk.tsx";
import { giveOwn } from "./children.ts";
import { News } from "./News.tsx";
import { GistLoading, OwnCard } from "./OwnCard.tsx";
import { acceptTexts, newsSince, type RenewKind, renewChild, textsAsked } from "./renewal.ts";
import { WithdrawOwn } from "./WithdrawOwn.tsx";

/** What an answer or a way out of the question did. */
export interface RenewDone {
  /** api recorded the owner's acceptance, or deactivated the account. */
  readonly onAccount: (account: Account) => void;
  /** api recorded the answer at the profile: the profile as its answer gives it. */
  readonly onProfile: (profile: Profile) => void;
  /** The learner withdrew their consent instead, and api deleted the profile. */
  readonly onWithdrawn: (profileId: string) => void;
  /** The account was deleted from the ways out; `linked`, and its link with Google may have stayed. */
  readonly onAccountDeleted: (linked: boolean) => void;
}

export interface RenewProps {
  readonly kind: RenewKind;
  /** Whose question it is: the child, the learner, or for the terms the owner's own profile. */
  readonly profile: Profile;
  /** The versions accepted before, by the text's ID. */
  readonly accepted: ReadonlyMap<string, number>;
  /** Which of the questions in a row this is; none where it is the only one. */
  readonly step?: { readonly at: number; readonly of: number } | undefined;
  readonly done: RenewDone;
  /** A failure of the request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
  readonly onNotNow: () => void;
  /** Opens the whole text in place of the screen. */
  readonly onWhole: (id: string) => void;
}

/** The words of a question by whom it asks. */
const ASKED = {
  terms: {
    title: "renew.terms-title",
    lede: "renew.terms-lede",
    yes: "renew.terms-yes",
    no: "renew.terms-no",
    foot: "renew.terms-foot",
  },
  parent: {
    title: "renew.child-title",
    lede: "renew.child-lede",
    yes: "renew.child-yes",
    no: "renew.child-no",
    foot: "renew.child-foot",
  },
  own: {
    title: "renew.own-title",
    lede: "renew.own-lede",
    yes: "own.agree",
    no: "renew.own-no",
    foot: "renew.own-foot",
  },
} as const;

export function Renew({
  kind,
  profile,
  accepted,
  step,
  done,
  onFailed,
  onNotNow,
  onWhole,
}: RenewProps) {
  const api = useApi();
  const { language, words } = useLanguage();
  const id = useId();
  const read = useCallback(
    async (of: Api) => {
      const all = await readTexts(of, language);
      return textsAsked(kind).flatMap((text) => all.filter((each) => each.id === text));
    },
    [language, kind],
  );
  const texts = useRequest(read);
  const shown = texts.status === "done" ? texts.value : undefined;
  const ready = shown !== undefined && shown.length === textsAsked(kind).length;
  const [answer, setAnswer] = useState<"yes" | "no" | undefined>(undefined);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState<"export" | "ways-out" | "withdraw" | undefined>(undefined);
  const [asking, setAsking] = useState<AccountAsking | undefined>(undefined);
  const busy = useRef(false);
  const name = profile.pseudonym;
  const asked = ASKED[kind];
  const send = async (yes: boolean) => {
    const [text] = shown ?? [];
    if (busy.current || !ready || text === undefined || shown === undefined) return;
    busy.current = true;
    setSaid(undefined);
    setWaiting(true);
    const result =
      kind === "terms"
        ? await acceptTexts(api, shown)
        : kind === "parent"
          ? await renewChild(api, profile.profileId, yes, text)
          : await giveOwn(api, profile.profileId, text);
    busy.current = false;
    setWaiting(false);
    if (result.kind === "text-not-current") {
      texts.retry();
      setAnswer(undefined);
      setSaid(words.text("add.text-changed"));
    } else if (result.kind === "failed") {
      setSaid(failureText(result.failure, words));
      onFailed(result.failure);
    } else if ("account" in result) done.onAccount(result.account);
    else done.onProfile(result.profile);
  };
  const go = (event: FormEvent) => {
    event.preventDefault();
    if (answer === undefined || !ready) return;
    if (answer === "yes" || kind === "parent") void send(answer === "yes");
    else setOpen(kind === "terms" ? "ways-out" : "withdraw");
  };
  let news: ReactNode;
  if (texts.status === "failed") {
    news = <ReadFailure failure={texts.failure} onRetry={texts.retry} />;
  } else if (shown === undefined) {
    news = <GistLoading />;
  } else if (!ready) {
    news = <p className="nt-hint">{words.text("legal.none")}</p>;
  } else {
    news = (
      <News news={newsSince(shown, accepted)} texts={shown} caption={words.text("renew.caption")} />
    );
  }
  const of: Exported =
    kind === "terms"
      ? { what: "account" }
      : { what: "profile", profile, ...(kind === "own" ? { own: true } : {}) };
  return (
    <OwnCard
      learner={profile}
      title={words.text(asked.title, { name })}
      step={
        step === undefined || step.of < 2
          ? undefined
          : words.text("renew.step", { step: String(step.at), count: String(step.of) })
      }
    >
      <p className="nt-lead">{words.text(asked.lede, { name })}</p>
      <form className="nt-keep nt-renew" noValidate onSubmit={go}>
        {news}
        <div className="nt-keep-links">
          {textsAsked(kind).map((text) => (
            <button key={text} type="button" className="nt-link" onClick={() => onWhole(text)}>
              {words.text(
                kind !== "terms"
                  ? "add.read-whole"
                  : text === "privacy-policy"
                    ? "legal.privacy-policy"
                    : "legal.terms-of-use",
              )}
            </button>
          ))}
        </div>
        <fieldset className="nt-renew-answers" disabled={!ready}>
          <legend className="nt-hidden-label">{words.text("renew.answer")}</legend>
          {(["yes", "no"] as const).map((each) => (
            <label key={each} className="nt-renew-answer">
              <input
                type="radio"
                name={`${id}-answer`}
                checked={answer === each}
                onChange={() => setAnswer(each)}
              />
              <span className="nt-renew-dot" aria-hidden="true" />
              <span>{words.text(asked[each], { name })}</span>
            </label>
          ))}
        </fieldset>
        <p id={`${id}-foot`} className="nt-hint">
          {words.text(asked.foot, { name })}
        </p>
        {said === undefined ? null : (
          <p id={`${id}-said`} role="alert" className="nt-error">
            {said}
          </p>
        )}
        <button
          type="submit"
          className="nt-main"
          aria-disabled={answer === undefined || !ready}
          aria-describedby={described(`${id}-foot`, said !== undefined && `${id}-said`)}
        >
          {words.text("renew.go")}
        </button>
        <div className="nt-keep-links">
          <button type="button" className="nt-link" onClick={() => setOpen("export")}>
            {words.text(kind === "own" ? "keep.export-first" : "export.first")}
          </button>
          <button type="button" className="nt-link" onClick={onNotNow}>
            {words.text("own.not-now")}
          </button>
        </div>
      </form>
      {open === "export" ? (
        <ExportWindow
          of={of}
          onSaved={() => setOpen(undefined)}
          onFailed={onFailed}
          onClose={() => setOpen(undefined)}
        />
      ) : null}
      {open === "withdraw" ? (
        <WithdrawOwn
          learner={profile}
          onWithdrawn={done.onWithdrawn}
          onFailed={onFailed}
          onClose={() => setOpen(undefined)}
        />
      ) : null}
      {open === "ways-out" && asking === undefined ? (
        <ExportFirst
          of={{ what: "account" }}
          label={words.text("export.row-account")}
          onFailed={onFailed}
        >
          {(first) => (
            <AskDialog
              title={words.text("renew.out-title")}
              line={first.line(words.text("renew.out-line"))}
              actions={[
                first.button,
                {
                  label: words.text("adults.account-deactivate"),
                  tone: "caution",
                  onPress: () => setAsking({ what: "deactivate", step: "ask" }),
                },
                {
                  label: words.text("adults.account-delete"),
                  tone: "caution",
                  onPress: () => setAsking({ what: "delete", step: "ask" }),
                },
              ]}
              onCancel={() => setOpen(undefined)}
            />
          )}
        </ExportFirst>
      ) : null}
      {asking === undefined ? null : (
        <AccountAsk
          asking={asking}
          onAsking={setAsking}
          onChanged={done.onAccount}
          onDeleted={done.onAccountDeleted}
          onFailed={onFailed}
        />
      )}
      {waiting ? <OpeningWindow words="renew.sending" /> : null}
    </OwnCard>
  );
}
