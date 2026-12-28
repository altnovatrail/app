// The tutor's words on the task screen: bubbles of the conversation in the
// tutor's panel — the words of the rung after "Not yet", marked a hint as the mockup's
// `task-rung`, or of the correct answer, in the module's
// text language with its own `lang`.
// Until a model's words are admitted, the words of the rung are its fallback text, which api gives
// as words. While the words of a rung or "Explain differently" are asked, a bubble says
// the tutor is writing: they take seconds to come. The words are no live region: the whole text
// would be read out at once, so a line of the screen tells that the words came, and the learner
// reads them here; "Read aloud" below them says them again by the device's voice
// (../voice/ReadAloud.tsx). Below the words stands "Report a problem" for a learner of the category
// adult. "Explain differently", once on a rung, is the panel's, at
// its foot, and in its place "Ask again" while the rung's words came without the learner's own key:
// ExplainButton, the line marker's pop-over's too.
import type { ReactNode, Ref } from "react";
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { heldText } from "../paper/statement.ts";
import { ReadAloud } from "../voice/ReadAloud.tsx";

export interface TutorWordsProps {
  /** The tutor's words; none while none came. */
  readonly words: string | undefined;
  /** The words are a rung's, after a wrong answer: a hint, as the mockup marks them. */
  readonly rung?: boolean;
  /** The words are the tutor's on what it did in grown-up mode, marked so, as the mockup marks them. */
  readonly grown?: boolean;
  /** The language of the module's texts on the task. */
  readonly language: string | undefined;
  /**
   * What the request of the words came to: when it gave none, or, below the fallback text of a
   * rung, why platform AI gave no words of its own.
   */
  readonly failure?: string;
  /** The words of a rung are asked and have not come yet. */
  readonly waiting?: boolean;
  /** "Explain differently" is under way: the tutor is writing, under the words before. */
  readonly explaining?: boolean;
  /** What "Explain differently" came to, when it gave no other words. */
  readonly note?: string;
  /** "Report a problem" with the words shown, below them; none for a learner it is not offered. */
  readonly report?: ReactNode;
  /** The bubble of the words. */
  readonly bubble?: Ref<HTMLDivElement>;
}

export function TutorWords({
  words: text,
  rung = false,
  grown = false,
  language,
  failure,
  waiting = false,
  explaining = false,
  note,
  report,
  bubble,
}: TutorWordsProps) {
  const { words } = useLanguage();
  return (
    <>
      {text === undefined ? null : (
        <div ref={bubble} className="nt-bubble nt-bubble-words" data-rung={rung} data-grown={grown}>
          {grown ? (
            <span className="nt-bubble-label">
              <Icon value="grown-up" />
              {words.text("grown.mode")}
            </span>
          ) : rung ? (
            <span className="nt-bubble-label">
              <Icon value="hint" />
              {words.text("task.hint")}
            </span>
          ) : null}
          <p {...(language === undefined ? {} : { lang: language })}>{heldText(text)}</p>
          <ReadAloud phrases={[{ text, language }]} language={language} />
        </div>
      )}
      {waiting || explaining ? (
        <p className="nt-bubble nt-typing">{words.text("task.words-waiting")}</p>
      ) : null}
      {failure === undefined ? null : <p className="nt-talk-note">{failure}</p>}
      {/* A refusal of "Explain differently" that says what the line above says is not said twice. */}
      {note === undefined || note === failure ? null : <p className="nt-talk-note">{note}</p>}
      {text === undefined ? null : report}
    </>
  );
}

/** What stands in the place of "Explain differently": it, or "Ask again" on a rung without the own key. */
export interface ExplainParts {
  /** "Explain differently", while the rung has the right to it. */
  readonly onExplain?: (() => void) | undefined;
  /** "Ask again", while the rung's words are the module's own, for the own key gave none. */
  readonly onAskAgain?: (() => void) | undefined;
  /** The checks of the own key are used up, and the time to ask again has not come. */
  readonly againWaits?: boolean;
}

/**
 * "Explain differently", at the panel's foot and in the line marker's pop-over, and in its place
 * "Ask again": one button as wide as the wider of the two, so that nothing beside it moves and the
 * focus stays as the one gives way to the other. Off with neither, and while the tutor writes.
 */
export function ExplainButton({
  explaining,
  onExplain,
  onAskAgain,
  againWaits = false,
}: ExplainParts & { readonly explaining: boolean }) {
  const { words } = useLanguage();
  const explain = words.text("task.explain");
  const again = words.text("task.ask-again");
  const press = onAskAgain ?? onExplain;
  const off = explaining || press === undefined || (onAskAgain !== undefined && againWaits);
  return (
    // Not disabled while it is off: a disabled button would drop the focus.
    <button
      type="button"
      className="nt-act"
      aria-disabled={off}
      onClick={() => {
        if (!off) press?.();
      }}
    >
      <span className="nt-act-either">
        <span>{onAskAgain === undefined ? explain : again}</span>
        <span aria-hidden="true">{onAskAgain === undefined ? again : explain}</span>
      </span>
    </button>
  );
}
