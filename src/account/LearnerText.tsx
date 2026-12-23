// A learner's own text as their profile opens, as the mockup's `notice-child` and `notice-teen`: once
// on a device, and once more at a new version of it. The screen says who does what with their work —
// the gist of the text in force, a sentence a line —, reads it aloud, by itself where the profile's
// voicing is on, opens the whole text, and "Got it" opens the profile. It asks nothing. A text that is
// not in force or could not be read stops nobody: the profile opens, and the text comes at the next
// opening. A new version of a text read here before comes only over Home, never over work.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { Icon } from "../app/Icon.tsx";
import { HOME, type Route } from "../app/router.ts";
import { Waiting } from "../app/Waiting.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { type NoticeText, readTexts } from "../legal/texts.ts";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { useReadAloud } from "../voice/ReadAloud.tsx";
import { useVoicing, VoicingProvider } from "../voice/VoicingContext.tsx";
import { GistLoading, OwnCard } from "./OwnCard.tsx";
import { atOpening, gistPhrases, noticeOf, sentences } from "./ownText.ts";

/** The text in the learner's hands: its sentences, the speaker, the whole of it and "Got it". */
export function LearnerText({
  learner,
  text,
  onWhole,
  onRead,
}: {
  readonly learner: Profile;
  /** The version in force; none while it is read. */
  readonly text: LegalText | undefined;
  readonly onWhole: () => void;
  readonly onRead: () => void;
}) {
  const { words } = useLanguage();
  const { auto, ready } = useVoicing();
  const phrases = text === undefined ? [] : gistPhrases(text);
  const aloud = useReadAloud(phrases, phrases[0]?.language);
  // By itself once, when the text is there and the record of the device's voicing is read.
  const said = useRef(false);
  useEffect(() => {
    if (text === undefined || !ready || said.current) return;
    said.current = true;
    auto(gistPhrases(text));
  }, [text, ready, auto]);
  const title = words.text("notice.title");
  return (
    <OwnCard learner={learner} title={title}>
      <p className="nt-lead">{words.text("notice.lede", { name: learner.pseudonym })}</p>
      <div className="nt-own-text">
        {text === undefined ? (
          <GistLoading />
        ) : (
          <>
            <button
              type="button"
              className="nt-own-read"
              aria-disabled={aloud.why !== undefined}
              {...(aloud.line === undefined ? {} : { "aria-describedby": aloud.id })}
              onClick={aloud.press}
            >
              <Icon value="read-aloud" />
              {words.text("voice.read")}
            </button>
            {aloud.line === undefined ? null : (
              <p id={aloud.id} className="nt-hint">
                {aloud.line}
              </p>
            )}
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a frame that scrolls takes the keys that scroll it. */}
            <section className="nt-gist" aria-label={title} tabIndex={0}>
              {sentences(text.summary).map((line) => (
                <p key={line} lang={text.summaryLanguage === "" ? "en" : text.summaryLanguage}>
                  {line}
                </p>
              ))}
            </section>
            <button type="button" className="nt-link nt-gist-whole" onClick={onWhole}>
              {words.text("add.read-whole")}
            </button>
          </>
        )}
        <button
          type="button"
          className="nt-main"
          aria-disabled={text === undefined}
          onClick={() => {
            if (text !== undefined) onRead();
          }}
        >
          {words.text("notice.ok")}
        </button>
        <p className="nt-hint">{words.text("notice.again")}</p>
      </div>
    </OwnCard>
  );
}

/** What this device knows of a text: the version read last, none before the first. */
interface Kept {
  readonly id: NoticeText;
  readonly version: number | undefined;
}

/** How long the first opening waits for the text; then the profile opens, and the text comes at the next. */
export const TEXT_WAIT_MS = 5000;

/** The profile's screens, behind the learner's own text where this opening shows it. */
export function LearnerTextFirst({
  learner,
  agreed,
  device,
  route,
  onSaved,
  onFailed,
  onWhole,
  children,
}: {
  readonly learner: Profile;
  /** Whether the learner has just given their own consent, which says the same as their text. */
  readonly agreed: boolean;
  readonly device: Device;
  readonly route: Route;
  readonly onSaved: Parameters<typeof VoicingProvider>[0]["onSaved"];
  readonly onFailed: Parameters<typeof VoicingProvider>[0]["onFailed"];
  /** The whole text, in place of the screen. */
  readonly onWhole: (id: NoticeText) => void;
  readonly children: ReactNode;
}) {
  const { language } = useLanguage();
  const { profileId } = learner;
  const id = noticeOf(learner);
  const [read, setRead] = useState<Kept | undefined>(undefined);
  const kept = read?.id === id ? read : undefined;
  useEffect(() => {
    if (id === undefined) return;
    let current = true;
    void openProfile(device, profileId)
      .then((profile) => profile?.noticeRead(id))
      .catch(() => undefined)
      .then((version) => {
        if (current) setRead({ id, version });
      });
    return () => {
      current = false;
    };
  }, [device, profileId, id]);
  const texts = useRequest(
    useCallback(
      async (api: Api) =>
        id === undefined
          ? undefined
          : (await readTexts(api, language)).find((text) => text.id === id),
      [language, id],
    ),
  );
  const text = texts.status === "done" && texts.value?.id === id ? texts.value : undefined;
  const does = kept === undefined ? undefined : atOpening(agreed, kept.version, text);
  const keep = useCallback(
    async (of: NoticeText, version: number) => {
      setRead({ id: of, version });
      try {
        // The profile's first record on this device may be this one.
        const profile =
          (await openProfile(device, profileId)) ?? (await addProfile(device, profileId));
        await profile?.readNotice(of, version);
      } catch {
        // Not kept: the text comes once more at the next opening.
      }
    },
    [device, profileId],
  );
  const version = text?.version;
  useEffect(() => {
    if (does === "keep" && id !== undefined && version !== undefined) void keep(id, version);
  }, [does, id, version, keep]);
  // Once the profile's screens stand, a text comes over Home alone: a lesson or a task goes on.
  const [opened, setOpened] = useState(false);
  const [late, setLate] = useState(false);
  const waits = !opened && texts.status === "loading";
  useEffect(() => {
    if (!waits) return;
    const timer = setTimeout(() => setLate(true), TEXT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waits]);
  // A profile that opened without its text is not stopped later: the text stays for the next opening.
  const [passed, setPassed] = useState(false);
  const first = !opened && kept !== undefined && kept.version === undefined && !agreed;
  const shown =
    !passed &&
    (first ? does === "show" || (waits && !late) : does === "show" && route.screen === HOME.screen);
  const settling = !opened && id !== undefined && kept === undefined;
  const opens = !settling && !shown;
  useEffect(() => {
    if (!opens) return;
    setOpened(true);
    if (first) setPassed(true);
  }, [opens, first]);
  if (settling) return <Waiting ground="page" />;
  if (!shown || id === undefined) return children;
  return (
    <VoicingProvider
      profile={learner}
      device={device}
      place={id}
      onSaved={onSaved}
      onFailed={onFailed}
    >
      <LearnerText
        learner={learner}
        text={text}
        onWhole={() => onWhole(id)}
        onRead={() => {
          if (version !== undefined) void keep(id, version);
        }}
      />
    </VoicingProvider>
  );
}
