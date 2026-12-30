// The tutor's panel, the one panel of the tutor on every screen, as the mockup's: on the task
// screen, on the page to pick from and on the screen of solving a task from paper.
// A screen gives it what it talks about and turns its parts on or off by its kit. Closed, it is the
// button at the window's right edge, where a screen has it; open, glass of 400 at the right, from
// under the top bar to 16 above the window's foot, or, where the task has no room beside it, a sheet
// from the bottom, at half the height or by its grabber over the whole screen. Its head — the tutor's sign, its name, a line
// under it, on a task from paper grown-up mode's key, the switch of voicing and × —; while grown-up
// mode is on its band; what stands above the conversation, the step's card by steps; the
// conversation, which scrolls, from the tutor's greeting; the buttons at its foot; and under them
// the field, with its microphone and Send. A lesson's steps have it in a look of its own, a plaque at
// the sheet's foot: the sign, the lines, the switch of voicing and the buttons in one row, and what
// stands over the row while the step holds it.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { ReactNode, Ref, RefObject } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { readQuota, shareText } from "../account/quota.ts";
import { useApi } from "../api/ApiContext.tsx";
import { useGrabber } from "../app/grabber.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { useNarrow } from "../app/narrow.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Missed } from "../shell/dictation.ts";
import { openSettings } from "../shell/settings.ts";
import { inShell } from "../shell/shell.ts";
import { useDictation } from "../voice/dictation.ts";
import { VoicingToggle } from "../voice/VoicingToggle.tsx";
import { GrownPin } from "./GrownPin.tsx";
import { GrownBand } from "./GrownUp.tsx";

/**
 * The tutor's button, the mockup's: 56 round, of glass, its sign in the tutor's gradient, at the
 * window's right edge in the middle of its height, and on a phone above the row; it opens the panel
 * (its caption is its name and its tooltip).
 */
function TutorButton({
  onOpen,
  buttonRef,
}: {
  readonly onOpen: () => void;
  readonly buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <div className="nt-tutor-call">
      <IconButton
        ref={buttonRef}
        value="tutor"
        className="nt-tutor-button"
        aria-expanded={false}
        onClick={onOpen}
      />
    </div>
  );
}

/**
 * Where the focus goes as the panel opens and closes: the button pressed — the tutor's, ×, or a
 * button of the row the phone's sheet hides — goes with the press, so the focus goes to the panel's
 * heading, or back to the tutor's button, not to the page (2.4.3). A press that leaves the focus on
 * something still in sight keeps it there. `heading` goes to the panel, `call` to the button.
 */
export function usePanelFocus(shown: boolean) {
  const heading = useRef<HTMLHeadingElement>(null);
  const call = useRef<HTMLButtonElement>(null);
  const was = useRef(shown);
  useEffect(() => {
    if (was.current === shown) return;
    was.current = shown;
    const active = document.activeElement;
    if (active !== null && active !== document.body && active.getClientRects().length > 0) return;
    (shown ? heading.current : call.current)?.focus();
  }, [shown]);
  return { heading, call };
}

/**
 * The line of the panel's head: the learner's share of the quota, read anew at each opening and,
 * while it is open, at each change of `spent` — a token the screen makes anew with each answer that
 * spends the quota. None while closed, from an api that has no share, nor from one that failed.
 */
export function useQuotaLine(profileId: string, open: boolean, spent: unknown): string | undefined {
  const api = useApi();
  const { words } = useLanguage();
  const [quota, setQuota] = useState<string | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: what was spent reads the share again.
  useEffect(() => {
    if (!open) return;
    let current = true;
    readQuota(api, profileId, Action.LEARNING).then(
      (share) => {
        if (current) setQuota(shareText(share, words));
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [open, spent, api, profileId, words]);
  return quota;
}

/** The field of the panel, as a screen gives it; none, and the panel has no field. */
export interface AskKit {
  /** The field's name, and the line it shows while empty. */
  readonly label: string;
  readonly placeholder: string;
  /** The longest text, in code points: the contract's. */
  readonly max: number;
  /** The text as it goes, or none while nothing of it would: trimmed, as the contract takes it. */
  readonly ready: (draft: string) => string | undefined;
  /** The field waits: an answer is under way, AI is shut to the learner, or the task is over. */
  readonly off: boolean;
  /**
   * The microphone may stand: for a learner of the category adult. A browser without its
   * recognition of speech, and a device that does not recognise the language itself in the native
   * shell, draw none all the same.
   */
  readonly microphone: boolean;
  /** The language the browser recognises speech in: that of the screens. */
  readonly language: string;
  /** Send, with the text, and whether it is the browser's reading of the voice as it came. */
  readonly onSend: (text: string, voice: boolean) => void;
  /**
   * A text that went and came back unanswered, put in the field again, so that Send sends it
   * again: each new `at` puts it there once; `stopped` when Stop took it back, which the field
   * says under it till the text changes.
   */
  readonly again?: { readonly text: string; readonly at: number; readonly stopped?: boolean };
  /**
   * Stop, while the answer to the text sent is awaited and may still be called off: it stands in
   * place of the microphone and Send. None, and there is nothing to stop.
   */
  readonly onStop?: (() => void) | undefined;
}

/**
 * What a screen turns on of the panel. Each part is one of the panel's, the same on every screen:
 * a screen gives what it has, and leaves out what it has not.
 */
export interface TutorKit {
  /** The switch of voicing in the head, in the language the words are voiced in. */
  readonly voicing?: { readonly language: string | undefined };
  /** The field, with its microphone. */
  readonly ask?: AskKit;
  /** What stands in the field's place while the learner's questions are closed: who opens them. */
  readonly closed?: ReactNode;
  /**
   * Grown-up mode's key in the head, before the switch of voicing, on a task from paper: pressed
   * while it is off, it asks the grown-ups' PIN, and the right one turns the mode on; pressed
   * while it is on, or Turn off of the band under the head, turns it off.
   */
  readonly grown?: { readonly on: boolean; readonly onChange: (on: boolean) => void };
  /** The button at the window's right edge that opens the panel while it is closed. */
  readonly side?: { readonly onOpen: () => void; readonly buttonRef?: Ref<HTMLButtonElement> };
}

/** A line of the learner's in the conversation: a bubble at the right, marked when said by voice. */
export function LearnerLine({ text, voice }: { readonly text: string; readonly voice?: boolean }) {
  const { words } = useLanguage();
  return (
    <div className="nt-said" data-who="learner">
      <p className="nt-bubble" data-who="learner">
        {text}
      </p>
      {voice === true ? (
        <span className="nt-said-voice">
          <Icon value="microphone" />
          {words.text("tutor.by-voice")}
        </span>
      ) : null}
    </div>
  );
}

/**
 * The plaque of a lesson's steps: glass at the sheet's foot, as tall as what it says, with no head.
 * In one row the tutor's sign, the lines with what stands above them, the switch of voicing and the
 * buttons, which go under the lines where the row has no room for them; over the row what the step
 * holds — its verdict, its choices. Where it stands is the screen's to say, by `data-at`.
 */
function TutorPlaque({
  plaqueRef,
  voicing,
  above,
  over,
  talk,
  acts,
}: {
  readonly plaqueRef: Ref<HTMLElement> | undefined;
  readonly voicing: TutorKit["voicing"];
  readonly above: ReactNode;
  readonly over: ReactNode;
  readonly talk: ReactNode;
  readonly acts: ReactNode;
}) {
  const { words } = useLanguage();
  return (
    <aside
      ref={plaqueRef}
      className="nt-tutor-panel nt-tutor-plaque nt-glass nt-glass-panel"
      aria-label={words.text("task.tutor")}
    >
      {over === undefined ? null : <div className="nt-plaque-over">{over}</div>}
      <div className="nt-plaque-row">
        <span className="nt-tutor-sign" aria-hidden="true">
          <Icon value="tutor" />
        </span>
        <section className="nt-plaque-lines" aria-label={words.text("tutor.conversation")}>
          {above}
          {talk}
        </section>
        {voicing === undefined ? null : <VoicingToggle language={voicing.language} />}
        {acts === undefined || acts === null || acts === false ? null : (
          <div className="nt-tutor-acts">{acts}</div>
        )}
      </div>
    </aside>
  );
}

/**
 * The tutor's panel, the one on every screen: what it talks about is the screen's — the greeting,
 * the lines of the conversation, the buttons at its foot —, and which of its parts stand is the
 * kit's: the switch of voicing, the field with its microphone, the button at the side. Closed, it
 * is that button, or nothing.
 */
export function TutorPanel({
  open = true,
  plaque,
  over,
  place,
  kit = {},
  headingRef,
  status,
  acting = false,
  onClose,
  above,
  greeting,
  talk,
  talkRef,
  acts,
  shell = inShell(),
}: {
  /** The panel is open; closed, the button at the side stands, if the kit has it. */
  readonly open?: boolean;
  /**
   * The look of a lesson's steps, the plaque at the sheet's foot, with its element for the screen
   * that places it; none, and the panel is the column at the side.
   */
  readonly plaque?: { readonly ref?: Ref<HTMLElement> };
  /** The plaque's: what stands over its row while the step holds it. */
  readonly over?: ReactNode;
  /**
   * Where the open panel stands, the screen's to say by the room of what it covers: beside it, or a
   * sheet from below; none, by the layout, from below on a phone.
   */
  readonly place?: "beside" | "below";
  readonly kit?: TutorKit;
  /** The panel's heading, where the focus goes as it opens. */
  readonly headingRef?: Ref<HTMLHeadingElement>;
  /** The line under its name: the learner's share of the quota, or what it does here. */
  readonly status?: string | undefined;
  /** The line says what the tutor does right now, as "Writing on the sheet…": in the accent. */
  readonly acting?: boolean;
  /** Its ×; none, and it has none. */
  readonly onClose?: (() => void) | undefined;
  /** What stands above the conversation: the step's card. */
  readonly above?: ReactNode;
  /** The conversation's first line, the tutor's: what it does on this screen. */
  readonly greeting?: string | undefined;
  /** The conversation after its first line. */
  readonly talk: ReactNode;
  /** The conversation, for a screen that says what of it stands in sight. */
  readonly talkRef?: RefObject<HTMLElement | null>;
  /** The buttons at the conversation's foot. */
  readonly acts?: ReactNode;
  /** In the native shell, where the device recognises speech and Settings open the microphone. */
  readonly shell?: boolean;
}) {
  const { words } = useLanguage();
  const narrow = useNarrow();
  const at = place ?? (narrow ? "below" : "beside");
  // The sheet from below at half the height, or by its grabber, tapped or dragged, over the whole
  // screen; each opening begins at half.
  const [full, setFull] = useState(false);
  const grab = useGrabber(".nt-tutor-panel", full, setFull);
  const talkBox = useKeptWords(at, talkRef);
  // The dialog of the grown-ups' PIN, which grown-up mode's key opens.
  const [pad, setPad] = useState(false);
  useEffect(() => {
    if (!open) {
      setFull(false);
      setPad(false);
    }
  }, [open]);
  const grown = kit.grown;
  if (plaque !== undefined && open) {
    return (
      <TutorPlaque
        plaqueRef={plaque.ref}
        voicing={kit.voicing}
        above={above}
        over={over}
        talk={talk}
        acts={acts}
      />
    );
  }
  if (!open) {
    return kit.side === undefined ? null : (
      <TutorButton onOpen={kit.side.onOpen} {...buttonRefOf(kit.side.buttonRef)} />
    );
  }
  return (
    <aside
      className="nt-tutor-panel nt-glass nt-glass-panel"
      data-place={at}
      data-size={full ? "full" : "half"}
      aria-label={words.text("task.tutor")}
    >
      {at === "below" ? (
        <IconButton
          value={full ? "half-screen" : "full-screen"}
          className="nt-tutor-grab"
          aria-expanded={full}
          {...grab}
        />
      ) : null}
      <div className="nt-tutor-head">
        <span className="nt-tutor-sign" aria-hidden="true">
          <Icon value="tutor" />
        </span>
        <div className="nt-tutor-names">
          <h2 ref={headingRef} tabIndex={-1}>
            {words.text("task.tutor")}
          </h2>
          {status === undefined ? null : (
            <span className="nt-tutor-status" data-acting={acting}>
              {status}
            </span>
          )}
        </div>
        {grown === undefined ? null : (
          <IconButton
            value="grown-up"
            className="nt-grown-key"
            chosen={grown.on}
            aria-pressed={grown.on}
            onClick={() => (grown.on ? grown.onChange(false) : setPad(true))}
          />
        )}
        {kit.voicing === undefined ? null : <VoicingToggle language={kit.voicing.language} />}
        {onClose === undefined ? null : <IconButton value="close" onClick={onClose} />}
      </div>
      <div className="nt-tutor-body">
        {grown?.on === true ? <GrownBand onOff={() => grown.onChange(false)} /> : null}
        {above}
        {/*
          It scrolls with the buttons at its foot inside, which a keyboard reaches, as the steps'
          card holds its own (2.1.1), and is held at its foot, where the newest words stand.
        */}
        <section {...talkBox} className="nt-talk" aria-label={words.text("tutor.conversation")}>
          <div className="nt-talk-end">
            <div className="nt-talk-lines">
              {greeting === undefined ? null : <p className="nt-bubble">{greeting}</p>}
              {talk}
            </div>
            {acts === undefined || acts === null || acts === false ? null : (
              <div className="nt-tutor-acts">{acts}</div>
            )}
          </div>
        </section>
        {kit.ask === undefined ? kit.closed : <AskField ask={kit.ask} shell={shell} />}
      </div>
      {pad && grown !== undefined ? (
        <GrownPin
          onRight={() => {
            setPad(false);
            grown.onChange(true);
          }}
          onCancel={() => setPad(false)}
        />
      ) : null}
    </aside>
  );
}

/**
 * The conversation scrolled up keeps the words at its top as the panel goes from the side to the
 * foot and back, and its lines wrap anew: the line there, and how much of it has gone past the top.
 * One held at its foot, where the newest words stand, is held there.
 */
function useKeptWords(at: string, given?: RefObject<HTMLElement | null>) {
  const own = useRef<HTMLElement>(null);
  const box = given ?? own;
  const kept = useRef<{ readonly line: Element; readonly gone: number } | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the panel's new place wraps the lines.
  useLayoutEffect(() => {
    const words = kept.current;
    if (box.current === null || words === undefined) return;
    const line = words.line.getBoundingClientRect();
    const top = box.current.getBoundingClientRect().top;
    box.current.scrollTop += line.top + words.gone * line.height - top;
  }, [at]);
  const onScroll = () => {
    const talk = box.current;
    if (talk === null) return;
    const { top } = talk.getBoundingClientRect();
    const lines = [...talk.querySelectorAll(".nt-talk-lines > *")];
    const line = lines.find((each) => each.getBoundingClientRect().bottom > top);
    const from = line?.getBoundingClientRect();
    // Held from its foot, it is scrolled up by less than nothing.
    kept.current =
      line === undefined || from === undefined || talk.scrollTop > -1
        ? undefined
        : { line, gone: (top - from.top) / from.height };
  };
  return { ref: box, onScroll };
}

function buttonRefOf(ref: Ref<HTMLButtonElement> | undefined) {
  return ref === undefined ? {} : { buttonRef: ref };
}

/** The text of the field with what the microphone heard after it, cut to `max` code points. */
export function withHeard(before: string, heard: string, max: number): string {
  const joined = before.trim() === "" ? heard : `${before.trimEnd()} ${heard}`;
  return [...joined].slice(0, max).join("");
}

/**
 * The field of the panel: one line at first, the microphone and Send at its right, that grows
 * with its lines up to five and then scrolls, Enter sends and Shift+Enter breaks the line — but
 * while an input method composes —; the microphone, where the kit and the browser allow it, which
 * listens till Stop and puts what it hears into the field as it hears it, in place of what it left
 * there before and the field still holds as it came; and Send. What came by voice waits in the field
 * to be read and corrected: nothing goes by itself. In the native shell a microphone the device
 * refused has a button to the system's Settings, the one place where it is allowed again. While an
 * answer is awaited that may be called off, Stop stands in place of the microphone and Send.
 */
function AskField({ ask, shell }: { readonly ask: AskKit; readonly shell: boolean }) {
  const { words } = useLanguage();
  const [draft, setDraft] = useState("");
  // The text the microphone left in the field, while the field still holds it as it came.
  const [dictated, setDictated] = useState<string | undefined>(undefined);
  // Why the last listening left nothing in the field.
  const [unheard, setUnheard] = useState<Missed | "nothing" | undefined>(undefined);
  const [stopped, setStopped] = useState(false);
  // The field before the microphone began, and what it holds with what was heard after it.
  const before = useRef("");
  const latest = useRef("");
  const text = ask.ready(draft);
  const again = ask.again;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new return puts the text once.
  useEffect(() => {
    if (again === undefined) return;
    setDraft(again.text);
    setDictated(undefined);
    setStopped(again.stopped === true);
  }, [again?.at]);
  const dictation = useDictation({
    language: ask.language,
    wanted: ask.microphone,
    shell,
    off: ask.off,
    onText: (heard) => {
      latest.current = withHeard(before.current, heard, ask.max);
      setDraft(latest.current);
    },
    onEnd: (heard, missed) => {
      setUnheard(heard ? undefined : (missed ?? "nothing"));
      if (heard) setDictated(latest.current);
    },
  });
  const { listening } = dictation;
  // The field grows down with its lines, up to the height CSS gives it, and then scrolls.
  const field = useRef<HTMLTextAreaElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the height follows the draft.
  useLayoutEffect(() => {
    const area = field.current;
    if (area === null) return;
    area.style.blockSize = "auto";
    area.style.blockSize = `${area.scrollHeight}px`;
  }, [draft]);
  const send = () => {
    if (ask.off || listening || text === undefined) return;
    const voice = dictated !== undefined && draft === dictated;
    setDraft("");
    setDictated(undefined);
    setUnheard(undefined);
    setStopped(false);
    ask.onSend(text, voice);
  };
  return (
    <form
      className="nt-ask"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <textarea
        ref={field}
        className="nt-ask-input"
        rows={1}
        aria-label={ask.label}
        placeholder={ask.placeholder}
        maxLength={ask.max}
        enterKeyHint="send"
        disabled={ask.off}
        readOnly={listening}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setUnheard(undefined);
          setStopped(false);
        }}
        onKeyDown={(event) => {
          // Enter sends; Shift+Enter breaks the line, and so does Enter while a word is composed.
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
      <div className="nt-ask-buttons">
        {listening ? (
          <>
            <span className="nt-ask-listening" role="status">
              <span className="nt-ask-dot" aria-hidden="true" />
              {words.text("tutor.listening")}
            </span>
            <button type="button" className="nt-ask-stop" onClick={dictation.stop}>
              <Icon value="stop" />
              {words.text("tutor.stop")}
            </button>
          </>
        ) : ask.onStop !== undefined ? (
          <IconButton value="ask-stop" className="nt-ask-stop-asking" onClick={ask.onStop} />
        ) : (
          <>
            {dictation.available ? (
              <IconButton
                value="ask-voice"
                className="nt-ask-voice"
                disabled={ask.off}
                onClick={() => {
                  // A new listening takes away what the last one left, unless the learner changed it.
                  const kept =
                    dictated !== undefined && draft === dictated ? before.current : draft;
                  before.current = kept;
                  latest.current = kept;
                  setDraft(kept);
                  setUnheard(undefined);
                  setDictated(undefined);
                  setStopped(false);
                  dictation.start();
                }}
              />
            ) : null}
            <IconButton
              value="ask-send"
              className="nt-ask-send"
              disabled={ask.off || text === undefined}
              onClick={send}
            />
          </>
        )}
      </div>
      {!listening && dictated !== undefined && draft === dictated ? (
        <p className="nt-ask-said">{words.text("tutor.dictated")}</p>
      ) : unheard === "nothing" ? (
        <p className="nt-ask-said">{words.text("tutor.unheard")}</p>
      ) : unheard !== undefined ? (
        <p className="nt-ask-said" role="status">
          {words.text(`tutor.${unheard}`)}{" "}
          {unheard === "refused" ? (
            <button type="button" className="nt-link" onClick={() => void openSettings()}>
              {words.text("paper.open-settings")}
            </button>
          ) : null}
        </p>
      ) : stopped && ask.onStop === undefined ? (
        <p className="nt-ask-said" role="status">
          {words.text("tutor.stopped")}
        </p>
      ) : null}
    </form>
  );
}
