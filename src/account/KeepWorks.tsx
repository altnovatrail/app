// Keeping a learner's works on the server, asked of a learner who gives their own consent, on a
// screen of its own, as the mockup's `teen-keep`, `teen-confirm-keep` and `teen-keep-signal`: what a
// no and a yes do, the gist of `storage-consent` and the way to the whole of it; "No" first and filled,
// "Yes" a ring under it, nothing ticked, and learning the same either way, which the screen says. It
// opens from the switch of the profile's menu, where a no changes nothing and sends nothing, and in
// place of the home of a learner who confirmed a parent's consent, where an adult had switched the
// storage on: a no switches it off and erases the copies, a yes gives the learner's own consent in the
// adult's place, the export is offered first, and "Not now" goes back to the choice of the learner, the
// question asked again at the next opening. A browser that sends the Global Privacy Control
// signal is taken as the no there: the screen says so, asks nothing, and sends the no with its OK. A text no longer current is
// read again and shown before a yes; a no never waits for the text.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useCallback, useId, useRef, useState } from "react";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { described } from "../app/described.ts";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { ExportWindow } from "../export/ExportWindow.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { readTexts, STORAGE_TEXT } from "../legal/texts.ts";
import { switchOwnStorage } from "./children.ts";
import { Gist } from "./Gist.tsx";
import { GistLoading, OwnCard } from "./OwnCard.tsx";

/** Where the question comes from; `signal`, the browser has answered it. */
export type KeepFrom = "menu" | "confirm" | "signal";

/** Whether this browser tells sites that its user declines what is not needed. */
export function optsOut(): boolean {
  return (navigator as { readonly globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function KeepWorks({
  learner,
  from,
  onSwitched,
  onFailed,
  onLeave,
  onWhole,
}: {
  readonly learner: Profile;
  readonly from: KeepFrom;
  /** api switched the storage, or gave it the learner's own consent: the profile as it is now. */
  readonly onSwitched: (profile: Profile) => void;
  /** A failure of the request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
  /** Left with nothing sent: a no where the storage is off already, or a question put off. */
  readonly onLeave: () => void;
  /** The whole text, in place of the screen. */
  readonly onWhole: () => void;
}) {
  const api = useApi();
  const { language, words } = useLanguage();
  const id = useId();
  const read = useCallback(
    async (of: Api) => (await readTexts(of, language)).find((text) => text.id === STORAGE_TEXT),
    [language],
  );
  const texts = useRequest(read);
  const text = texts.status === "done" ? texts.value : undefined;
  const [waiting, setWaiting] = useState<"keep.on" | "keep.off" | undefined>(undefined);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const [exporting, setExporting] = useState(false);
  const busy = useRef(false);
  const name = learner.pseudonym;
  const answer = async (on: boolean) => {
    if (busy.current || (on && text === undefined)) return;
    if (!on && !learner.workStorage) return onLeave();
    busy.current = true;
    setSaid(undefined);
    setWaiting(on ? "keep.on" : "keep.off");
    const result = await switchOwnStorage(api, learner.profileId, on ? text : undefined);
    busy.current = false;
    setWaiting(undefined);
    if (result.kind === "given") {
      onSwitched(result.profile);
    } else if (result.kind === "text-not-current") {
      texts.retry();
      setSaid(words.text("add.text-changed"));
    } else {
      setSaid(failureText(result.failure, words));
      onFailed(result.failure);
    }
  };
  const signal = from === "signal";
  const shutYes = text === undefined;
  return (
    <OwnCard learner={learner} title={words.text(signal ? "keep.signal-title" : "keep.title")}>
      <p className="nt-lead">{words.text(`keep.${from}-lede`, { name })}</p>
      <div className="nt-keep">
        <p className="nt-keep-line">{words.text(`keep.${from}-no`)}</p>
        {signal ? null : (
          <>
            <p className="nt-keep-line">{words.text("keep.yes-line")}</p>
            {texts.status === "failed" ? (
              <ReadFailure failure={texts.failure} onRetry={texts.retry} />
            ) : texts.status === "loading" ? (
              <GistLoading />
            ) : text === undefined ? (
              <p className="nt-hint">{words.text("legal.none")}</p>
            ) : (
              <>
                <Gist
                  label={words.text("keep.gist")}
                  caption={words.text("add.gist-caption")}
                  language={text.summaryLanguage}
                  summary={text.summary}
                />
                <button type="button" className="nt-link nt-gist-whole" onClick={onWhole}>
                  {words.text("add.read-whole")}
                </button>
              </>
            )}
          </>
        )}
        {said === undefined ? null : (
          <p id={`${id}-said`} role="alert" className="nt-error">
            {said}
          </p>
        )}
        <button
          type="button"
          className="nt-main"
          aria-describedby={described(said !== undefined && `${id}-said`)}
          onClick={() => void answer(false)}
        >
          {words.text(signal ? "keep.signal-ok" : "keep.no")}
        </button>
        {signal ? null : (
          <button
            type="button"
            className="nt-keep-yes"
            aria-disabled={shutYes}
            onClick={() => void answer(true)}
          >
            {words.text("keep.yes")}
          </button>
        )}
        {from === "menu" ? null : (
          <div className="nt-keep-links">
            <button type="button" className="nt-link" onClick={() => setExporting(true)}>
              {words.text("keep.export-first")}
            </button>
            <button type="button" className="nt-link" onClick={onLeave}>
              {words.text("own.not-now")}
            </button>
          </div>
        )}
        <p className="nt-hint">{words.text(signal ? "keep.signal-after" : "keep.after")}</p>
      </div>
      {exporting ? (
        <ExportWindow
          of={{ what: "profile", profile: learner, own: true }}
          onSaved={() => setExporting(false)}
          onFailed={onFailed}
          onClose={() => setExporting(false)}
        />
      ) : null}
      {waiting === undefined ? null : <OpeningWindow words={waiting} />}
    </OwnCard>
  );
}
