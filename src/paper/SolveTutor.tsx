// The tutor's panel on the screen of solving a task from paper, the one panel of every screen: in
// its head the learner's share of the quota and the switch of voicing; in the conversation, first
// its line on what comes here, then the verdict of the last Check as a line —
// the reading while it runs —, the tutor's words of that Check, and the tutor's words marked a
// hint — the opening question, the rung's, or the rung's put another way, under them, from a
// child's fourth wrong answer, the offer to call a grown-up —, each with "Report a
// problem" below them, behind the grown-ups' PIN for a learner under 18, and what a Check or a Hint failed with,
// which the phone's
// sheet would hide at the screen's foot; at its foot Hint while the task is not solved, "Explain
// differently" once on a rung, or "Ask again" in its place on one the own key gave no words of, "More hint" below the last rung, and the next task once it is
// solved. The rung's words at a line marker of "Show where" stand in the marker's pop-over, not
// here. After them the learner's
// questions about the task and the tutor's answers, each answer with "Report a problem" below it
// as well, and under the conversation the panel's field
// of a question, with its microphone for a learner of the category adult; where nobody answers one,
// `unanswered`, no field, no grown-up mode, which lives in it, and a first line that offers the hints
// alone. In the head, before the
// switch of voicing, grown-up mode's key, while the task takes work: behind the grown-ups' PIN the
// field takes a request for anything, up to the full solution, the band under the head says so,
// and the conversation has a line as the mode is turned on and off; the tutor's words on what it
// did on the sheet are marked, and the head says "Writing on the sheet…" till they come. A task
// from paper is in no module: its words are in the language of the interface. A task of a module
// has its hint before the first wrong answer — the givens, the techniques, the leading question —,
// and its words in the module's language.
import { TutorReply } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { type ReactNode, type Ref, useLayoutEffect, useRef } from "react";
import { QuestionsClosed, useClosed } from "../account/Closed.tsx";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { HintButton, VerdictLine } from "../solving/parts.tsx";
import { useReportPin } from "../solving/reportPin.tsx";
import { LearnerLine, TutorPanel } from "../solving/TutorPanel.tsx";
import { ExplainButton, type ExplainParts, TutorWords } from "../solving/TutorWords.tsx";
import { ReportProblem } from "../tutor/ReportProblem.tsx";
import type { Said } from "../tutor/report.ts";
import type { Place } from "./aside.ts";
import { MAX_QUESTION, type PaperVerdict, paperCard, questionOf, type Turn } from "./solve.ts";

/**
 * Scrolls the conversation to its foot, where its newest words stand, and up from it to the first
 * words of a `bubble` taller than its room.
 */
function toNewest(talk: HTMLElement | null, bubble: HTMLElement | null = null): void {
  if (talk === null) return;
  talk.scrollTop = 0;
  if (bubble === null) return;
  const gone = talk.getBoundingClientRect().top - bubble.getBoundingClientRect().top;
  if (gone > 0) talk.scrollTop -= gone;
}

export function SolveTutor({
  place,
  quota,
  checking,
  closer = false,
  verdict,
  inLesson,
  acts,
  profileId,
  attemptId,
  said,
  checkSaid,
  adult,
  callGrownUp = false,
  wordsWaiting,
  wordsNote,
  explaining,
  onExplain,
  onAskAgain,
  againWaits,
  onMore,
  failure,
  nextNote,
  readNote,
  pending,
  onHint,
  onNext,
  onClose,
  headingRef,
  turns,
  unanswered = false,
  asking,
  askNote,
  askOff,
  again,
  onStop,
  onAsk,
  grown,
  onGrown,
  writing = false,
  module,
}: {
  /** Where the panel stands over the sheet. */
  readonly place: Place;
  /** The line of its head: the learner's share of the quota. */
  readonly quota: string | undefined;
  /** A Check is being read. */
  readonly checking: boolean;
  /** The Check went on to a later model, which reads the work more closely. */
  readonly closer?: boolean;
  /** What the last Check came to, while its verdict stands. */
  readonly verdict: PaperVerdict | undefined;
  /** The task is one of a lesson, which goes on past it. */
  readonly inLesson: boolean;
  /** The buttons at its foot, those of the screen: none on a task only to be looked at. */
  readonly acts: { readonly hint: boolean; readonly next: boolean };
  readonly profileId: string;
  readonly attemptId: string;
  /** The tutor's words of a hint, while they stand, with the reply that brought them. */
  readonly said: Said | undefined;
  /** The tutor's words of the last Check, while they stand. */
  readonly checkSaid?: Said | undefined;
  /**
   * The learner is of the category adult: "Report a problem" below the words opens its form at once;
   * for another it asks the grown-ups' PIN first.
   */
  readonly adult: boolean;
  /** The offer to call a grown-up stands under the words: a child's, from the fourth wrong answer. */
  readonly callGrownUp?: boolean;
  /** The words of a rung are asked and have not come yet. */
  readonly wordsWaiting: boolean;
  /** What a request of words came to when it gave none, or why platform AI gave none of its own. */
  readonly wordsNote: string | undefined;
  readonly explaining: boolean;
  /** "Explain differently", while the rung has the right to it; none, and its button is not drawn. */
  readonly onExplain?: ExplainParts["onExplain"];
  /** "Ask again" in its place, on a rung whose words came without the own key. */
  readonly onAskAgain?: ExplainParts["onAskAgain"];
  readonly againWaits?: boolean;
  /** "More hint", below the ladder's last rung; none, and its button is not drawn. */
  readonly onMore?: (() => void) | undefined;
  /** What the last Check or Hint failed with. */
  readonly failure: Failure | undefined;
  /** What Next task came to, when it gave no task. */
  readonly nextNote?: string | undefined;
  /** Why Recognise read nothing. */
  readonly readNote?: string | undefined;
  readonly pending: boolean;
  readonly onHint: () => void;
  /** The next task; none, and its button is not drawn. */
  readonly onNext?: (() => void) | undefined;
  readonly onClose: () => void;
  readonly headingRef?: Ref<HTMLHeadingElement>;
  /** The conversation on the task, of which the questions and their answers are drawn as lines. */
  readonly turns: readonly Turn[];
  /** Nobody answers a question here: no field, no key of grown-up mode, and a line of hints alone. */
  readonly unanswered?: boolean;
  /** A question about this task is on its way. */
  readonly asking: boolean;
  /** What the last question came to when no answer came, or why platform AI gave none of its own. */
  readonly askNote: string | undefined;
  /** The field waits: a question is on its way, or the task is over. */
  readonly askOff: boolean;
  /** A question that came back unanswered, to the field again, or that Stop took back. */
  readonly again?:
    | { readonly text: string; readonly at: number; readonly stopped?: boolean }
    | undefined;
  /** Stop, while the answer to the question sent is awaited; none while nothing can be stopped. */
  readonly onStop?: (() => void) | undefined;
  /** A question, and whether it is the browser's reading of the voice as it came. */
  readonly onAsk: (question: string, voice: boolean) => void;
  /** Grown-up mode is on; none, and its key is not drawn. */
  readonly grown?: boolean | undefined;
  /** Grown-up mode turned on, past the grown-ups' PIN, or off. */
  readonly onGrown?: ((on: boolean) => void) | undefined;
  /** A request in grown-up mode is on its way, its act to be drawn on the sheet. */
  readonly writing?: boolean;
  /** On a task of a module: its hint, and the language of its words. */
  readonly module?:
    | {
        readonly hint?: ReactNode;
        readonly language: string;
      }
    | undefined;
}) {
  const { language: screen, words } = useLanguage();
  const language = module?.language ?? screen;
  const pin = useReportPin(adult);
  const closed = useClosed("questions");
  // Other words are another report: the form begins anew with them.
  const report = (shown: Said | undefined) =>
    shown !== undefined && shown.text !== ""
      ? {
          report: (
            <ReportProblem
              key={`${shown.reply} ${shown.rung} ${shown.text}`}
              profileId={profileId}
              attemptId={attemptId}
              said={shown}
              language={language}
              pin={pin}
            />
          ),
        }
      : {};
  // The conversation is held at its foot, and a phone's half of the window would show the end alone of
  // a hint or an answer, or its button of voicing: the first words are read first, so they are
  // brought into sight as they come. What comes under them after — a question, the tutor writing, a
  // note, a failure — is at the foot again.
  const talk = useRef<HTMLElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const text = said?.text;
  const last = useRef({ text: undefined as string | undefined, writes: false, offered: false });
  const writes = wordsWaiting || explaining;
  const under = [wordsNote, askNote, failure, nextNote, readNote];
  // Once the tutor has written: its bubble that says so goes with the scroll of the words under it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each that comes moves the lines.
  useLayoutEffect(() => {
    const was = last.current;
    last.current = writes ? { ...was, writes } : { text, writes, offered: callGrownUp };
    const noted = under.some((line) => line !== undefined);
    // The same words again at another wrong answer come as others do.
    const came = was.text !== text || (was.writes && !noted) || (callGrownUp && !was.offered);
    if (!writes && came) toNewest(talk.current, hint.current);
    else if (writes || noted) toNewest(talk.current);
  }, [writes, callGrownUp, text, ...under]);
  // The turns drawn alone: the words of a hint are a turn too, kept for the tutor and not shown.
  const newest = turns.reduce((last, turn, i) => (turn.line ? i : last), -1);
  const heard = useRef(-1);
  useLayoutEffect(() => {
    if (asking) return toNewest(talk.current);
    // A question that failed leaves the turns as they were, and says so at the foot.
    if (newest > heard.current) toNewest(talk.current, answer.current);
    heard.current = newest;
  }, [newest, asking]);
  return (
    <TutorPanel
      place={place}
      talkRef={talk}
      headingRef={headingRef}
      status={writing ? words.text("grown.writing") : quota}
      acting={writing}
      onClose={onClose}
      kit={{
        voicing: { language },
        ...(unanswered || grown === undefined || onGrown === undefined
          ? {}
          : { grown: { on: grown, onChange: onGrown } }),
        // Until the consent names them, questions in the learner's own words are closed: a grown-up
        // with their mode on types as before, since the words are theirs.
        ...(unanswered
          ? {}
          : closed !== undefined && grown !== true
            ? { closed: <QuestionsClosed closed={closed} /> }
            : {
                ask: {
                  label: words.text("paper.question-label"),
                  placeholder: words.text(
                    grown === true ? "grown.placeholder" : "paper.question-placeholder",
                  ),
                  max: MAX_QUESTION,
                  ready: questionOf,
                  off: askOff,
                  microphone: adult,
                  language: screen,
                  onSend: onAsk,
                  ...(again === undefined ? {} : { again }),
                  ...(onStop === undefined ? {} : { onStop }),
                },
              }),
      }}
      greeting={words.text(unanswered ? "paper.hints-hello" : "paper.solve-hello")}
      talk={
        <>
          {/* Drawn alone, as the card: the screen's status line tells the verdict. */}
          {checking ? (
            <VerdictLine
              kind="reading"
              title={words.text(closer ? "task.reading-closer" : "task.reading")}
              line={words.text(closer ? "task.reading-closer-line" : "task.reading-line")}
            />
          ) : verdict === undefined ? null : (
            <VerdictLine {...paperCard(verdict, words, inLesson)} />
          )}
          {checkSaid === undefined ? null : (
            <TutorWords words={checkSaid.text} language={language} {...report(checkSaid)} />
          )}
          {module?.hint}
          <TutorWords
            bubble={hint}
            words={said?.text}
            rung={said?.reply !== TutorReply.CORRECT_ANSWER}
            language={language}
            waiting={wordsWaiting}
            explaining={explaining}
            {...(wordsNote === undefined ? {} : { note: wordsNote })}
            {...report(said)}
          />
          {callGrownUp ? (
            <p className="nt-call-grown-up">
              <Icon value="for-adult" />
              {words.text("task.call-grown-up")}
            </p>
          ) : null}
          {turns.map((turn, i) =>
            !turn.line ? null : turn.mode !== undefined ? (
              <VerdictLine
                // biome-ignore lint/suspicious/noArrayIndexKey: the conversation only grows.
                key={i}
                kind="grown"
                title={words.text(turn.mode === "on" ? "grown.on-title" : "grown.off-title")}
                line={words.text(turn.mode === "on" ? "grown.on-line" : "grown.off-line")}
              />
            ) : turn.learner ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: the conversation only grows.
              <LearnerLine key={i} text={turn.text} voice={turn.voice === true} />
            ) : (
              <TutorWords
                // biome-ignore lint/suspicious/noArrayIndexKey: the conversation only grows.
                key={i}
                {...(i === newest ? { bubble: answer } : {})}
                words={turn.text}
                grown={turn.grown === true}
                language={screen}
                {...report({ text: turn.text, reply: TutorReply.ANSWER, rung: 0 })}
              />
            ),
          )}
          {asking ? (
            <p className="nt-bubble nt-typing">{words.text("task.words-waiting")}</p>
          ) : null}
          {askNote === undefined ? null : <p className="nt-talk-note">{askNote}</p>}
          {failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(failure, words)}
            </p>
          )}
          {nextNote === undefined ? null : (
            <p role="status" className="nt-talk-note">
              {nextNote}
            </p>
          )}
          {readNote === undefined ? null : (
            <p role="alert" className="nt-error">
              {readNote}
            </p>
          )}
        </>
      }
      acts={
        <>
          {acts.hint ? (
            <HintButton parts={{ pending, onHint }} className="nt-act nt-act-hint" />
          ) : null}
          {onExplain === undefined && onAskAgain === undefined ? null : (
            <ExplainButton
              explaining={explaining}
              onExplain={onExplain}
              onAskAgain={onAskAgain}
              {...(againWaits === undefined ? {} : { againWaits })}
            />
          )}
          {onMore === undefined ? null : (
            <button
              type="button"
              className="nt-act nt-act-more"
              aria-disabled={explaining}
              onClick={() => {
                if (!explaining) onMore();
              }}
            >
              <Icon value="hint" />
              {words.text("task.more-hint")}
            </button>
          )}
          {acts.next && onNext !== undefined ? (
            <button
              type="button"
              className="nt-act"
              aria-disabled={pending}
              onClick={() => {
                if (!pending) onNext();
              }}
            >
              {words.text("next.task")}
            </button>
          ) : null}
        </>
      }
    />
  );
}
