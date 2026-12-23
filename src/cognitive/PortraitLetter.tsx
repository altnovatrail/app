// The tutor's letter under Portrait's indicators, as the mockup's `cog-portrait-letter` states draw
// it, for every learner: a child reads their own, and refreshes it, with no PIN. Read with the indicators, the first time the tab
// opens, its shapes meanwhile; the month's letter, due, is written at once, once per reading, its
// shapes in the letter's place and "The tutor is writing December's letter…" at the card's bottom.
// The letter: its title with the month it was written in, "Refresh", three paragraphs whose names
// of skills and areas are chips — a skill mastered green, the hardest place orange, an area blue,
// any other grey, each opening on Skills the window of its ability where the profile shows it, else
// Skills —, its actions, the books to read beside it, or under it where both do not fit,
// and the line of who wrote it with "something is wrong here". Its action, "Review N skills", the
// map's due, asks a task of the skill due the longest; the goal is set in an ability's window alone. "something is wrong here" opens
// the form "Report a problem" of the tutor's words with the letter's paragraphs and books as the
// card shows them; sent, the line says so in its place, and keeps saying it for that letter while
// the tab is open. In a profile of a learner under 18 the line asks to tell a grown-up, and the
// link bears a lock: the grown-ups' PIN stands before the form, in the profile's menu. Under that line, at the card's bottom, the one line of what "Refresh" cannot do
// now — why it is shut, that the tutor writes, or the writing's failure with Try again —, so that
// the letter and the books never move for it; the shapes of a writing stand where the letter
// stands, as high. "Refresh" writes with no cover over the screen: the tutor's words on their way
// have their own sign, the writing state, and the button shuts at once. With no letter yet, one
// card in its place: "No portrait yet", that the letter needs the tutor's AI, or the writing's
// failure with Try again; while the AI is admitted for no learner of a child's age, "No letter for
// now", which says so and promises none.
import { Action, TutorReply } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  PortraitLetter as Letter,
  LetterBook,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { failureText } from "../api/words.ts";
import { GrownUpsAsked, Locked } from "../app/grownUps.tsx";
import { useNarrow } from "../app/narrow.ts";
import { Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { useKeyHolder } from "../ownkey/OwnKeyContext.tsx";
import type { SkillStatus } from "../subjects/states.ts";
import { ReportProblem } from "../tutor/ReportProblem.tsx";
import {
  afterWriting,
  BOOKS_SHOWN,
  byLine,
  failedText,
  LetterOccasion,
  type LetterRead,
  type LetterState,
  letterWords,
  monthText,
  newWriting,
  noAiText,
  noteReported,
  type Part,
  partsOf,
  readLetter,
  refreshOpen,
  shutText,
  stateOf,
  type Writing,
  wasReported,
  writeLetter,
} from "./letter.ts";

/** The covers of the books, by their place: the letter's books have no picture. */
const COVERS = ["#ffe3c2", "#d9f2e0", "#dce9fb"] as const;

/** The lines of each paragraph's shapes, on the phone and wider, as many as the letter takes. */
const LINES = { narrow: [5, 9, 4], wide: [3, 4, 2] } as const;

/** The widths of the books' shapes, their title and their why. */
const BOOK_SHAPES = [
  ["70%", "86%"],
  ["82%", "74%"],
  ["92%", "58%"],
] as const;

export interface PortraitLetterProps {
  readonly profileId: string;
  /** Whether the learner is under 18: a grown-up reports, and the words are said to a child. */
  readonly child?: boolean;
  /** The map's state of a skill by its full ID; none for a skill not on it. */
  readonly statusOf: (skill: string) => SkillStatus | undefined;
  /** The skills due for review, as the map's line counts them. */
  readonly due: number;
  /**
   * A chip, of a skill or of an area: Skills, the window of the chip's ability open where the profile
   * shows it, else the tab focused.
   */
  readonly onChip: (chip: Chip) => void;
  /** Whether a chip opens an ability's window: its ability is a row of the profile shown. */
  readonly opensWindow: (chip: Chip) => boolean;
  /** Open Skills, of a letter not written: Skills. */
  readonly onSkills: () => void;
  /** Review: a task of the skill due the longest, as a skill's Practise asks it. */
  readonly onReview: () => void;
}

/** A chip of the letter: a skill by its full ID, or an area by its code. */
export type Chip = { readonly skill: string } | { readonly area: string };

/** The letter, its shapes or the card in its place, by what was read and written. */
export function PortraitLetter(props: PortraitLetterProps) {
  const { profileId } = props;
  const holder = useKeyHolder();
  const { words } = useLanguage();
  const read = useRequest(
    useCallback((api: Api) => readLetter(api, holder, profileId), [holder, profileId]),
  );
  if (read.status === "failed") {
    return (
      <Unwritten>
        <LetterFailure text={failureText(read.failure, words)} onRetry={read.retry} />
      </Unwritten>
    );
  }
  if (read.status === "loading") return <LetterCard {...props} busy />;
  return <ReadLetter {...props} read={read.value} />;
}

/** The letter read: what stands, the month's writing at once where it is due, and Refresh. */
function ReadLetter(props: PortraitLetterProps & { readonly read: LetterRead }) {
  const { profileId, read } = props;
  const api = useApi();
  const holder = useKeyHolder();
  const { words } = useLanguage();
  const [held, setHeld] = useState<{ readonly of: LetterRead; readonly state: LetterState }>(
    () => ({ of: read, state: stateOf(read.answer) }),
  );
  const state = held.of === read ? held.state : stateOf(read.answer);
  const [writing, setWriting] = useState<LetterOccasion | undefined>(undefined);
  // A writing under way, set at the press itself, so that a second press before the next render
  // starts none; and whether the screen still shows this reading when it ends.
  const running = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const write = useCallback(
    (asked: Writing, from: LetterState) => {
      if (running.current) return;
      running.current = true;
      setWriting(asked.occasion);
      void writeLetter(api, holder, profileId, read.zone, words.language, asked).then((written) => {
        running.current = false;
        if (!live.current) return;
        setHeld((was) => ({
          of: read,
          state: afterWriting(was.of === read ? was.state : from, asked, written),
        }));
        setWriting(undefined);
      });
    },
    [api, holder, profileId, read, words.language],
  );

  // The month's letter, due: written once for this reading, by its opening, never by a render.
  const wrote = useRef<LetterRead | undefined>(undefined);
  useEffect(() => {
    if (wrote.current === read) return;
    wrote.current = read;
    const now = stateOf(read.answer);
    if (now.due && now.closed === Cause.UNSPECIFIED) {
      write(newWriting(LetterOccasion.MONTH), now);
    }
  }, [read, write]);

  const failed = writing === undefined ? state.failed : undefined;
  if (state.letter === undefined && writing === undefined) {
    if (failed !== undefined) {
      const retry = failed.retry;
      return (
        <Unwritten>
          <LetterFailure
            text={failedText(failed, words)}
            {...(retry === undefined ? {} : { onRetry: () => write(retry, state) })}
          />
        </Unwritten>
      );
    }
    if (state.closed === Cause.NO_PORTRAIT) {
      return <NoPortrait child={props.child === true} onSkills={props.onSkills} />;
    }
    // AI closed, or any other cause that shuts it: none comes now, and why.
    if (state.closed !== Cause.UNSPECIFIED) {
      const notForAge = props.child === true && state.closed === Cause.NOT_ADMITTED;
      return (
        <NoAi
          title={words.text(notForAge ? "cognitive.letter-no-ai-child" : "cognitive.letter-no-ai")}
          text={
            notForAge ? words.text("cognitive.letter-no-ai-child-text") : noAiText(state, words)
          }
          onSkills={props.onSkills}
        />
      );
    }
  }
  return (
    <LetterCard
      {...props}
      busy={false}
      zone={read.zone}
      state={state}
      writing={writing}
      onRefresh={() => write(newWriting(LetterOccasion.REFRESH), state)}
      onRetry={(retry) => write(retry, state)}
    />
  );
}

/** The letter's card: being read, being written, or written, and the line at its bottom. */
function LetterCard(
  props: PortraitLetterProps & {
    readonly busy: boolean;
    readonly zone?: string;
    readonly state?: LetterState;
    readonly writing?: LetterOccasion | undefined;
    readonly onRefresh?: () => void;
    readonly onRetry?: (writing: Writing) => void;
  },
) {
  const { busy, zone, state, writing, onRefresh, onRetry } = props;
  const { words } = useLanguage();
  const narrow = useNarrow();
  const titleId = useId();
  const lineId = useId();
  const now = new Date();
  const letter = state?.letter;
  // No letter and nothing to say why: the letter is awaited, its shapes, never a blank.
  const shapes = busy || writing !== undefined || letter === undefined;
  const monthNow = zone === undefined ? undefined : monthText(now, zone, words);
  const month =
    busy || zone === undefined
      ? undefined
      : writing !== undefined || letter?.writtenAt === undefined
        ? monthNow
        : monthText(timestampDate(letter.writtenAt), zone, words);
  const title =
    month === undefined
      ? words.text("cognitive.letter")
      : words.text("cognitive.letter-month", { month });
  const open = !shapes && state !== undefined && refreshOpen(state);
  const failed = writing === undefined ? state?.failed : undefined;
  const retry = failed?.retry;
  const line: { readonly text: string; readonly failure?: true } | undefined =
    busy || state === undefined
      ? undefined
      : writing !== undefined
        ? {
            text:
              writing === LetterOccasion.MONTH
                ? words.text("cognitive.letter-writing-month", { month: monthNow ?? "" })
                : words.text("cognitive.letter-writing"),
          }
        : failed !== undefined
          ? { text: failedText(failed, words, now), failure: true }
          : (() => {
              const why = shutText(state, words, now);
              return why === undefined ? undefined : { text: why };
            })();
  // What a screen reader hears of the letter: the writing, and its failure.
  const said = line !== undefined && (writing !== undefined || line.failure) ? line.text : "";
  const books: readonly (LetterBook | undefined)[] = shapes
    ? [undefined, undefined, undefined]
    : (letter?.books.slice(0, BOOKS_SHOWN) ?? []);
  return (
    <section className="nt-prog-card nt-letter" aria-labelledby={titleId}>
      <span role="status" className="nt-hidden-label">
        {said}
      </span>
      <div className="nt-letter-head">
        <span className="nt-letter-ai" aria-hidden="true">
          <AiMark />
        </span>
        <h2 id={titleId} className="nt-prog-title nt-letter-title">
          {title}
        </h2>
        <button
          type="button"
          className="nt-letter-refresh"
          aria-disabled={open ? undefined : "true"}
          aria-describedby={!open && line !== undefined ? lineId : undefined}
          onClick={() => {
            if (open) onRefresh?.();
          }}
        >
          <span>{words.text("cognitive.letter-refresh")}</span>
        </button>
      </div>
      {/* Busy is the letter alone: inside a busy region, a reader holds back the status above. */}
      <div className="nt-letter-clip" aria-busy={shapes ? "true" : undefined}>
        <div className="nt-letter-body">
          <div className="nt-letter-text">
            {shapes || letter === undefined ? (
              <TextShapes narrow={narrow} />
            ) : (
              <LetterText {...props} letter={letter} />
            )}
          </div>
          {books.length > 0 ? (
            <div className="nt-letter-books">
              <h3 className="nt-letter-books-title">{words.text("cognitive.letter-books")}</h3>
              {books.map((book, place) => (
                <Book
                  // biome-ignore lint/suspicious/noArrayIndexKey: a book's place is its cover's colour, and the list never reorders.
                  key={place}
                  book={book}
                  place={place}
                />
              ))}
              <p className="nt-letter-books-note">{words.text("cognitive.letter-books-note")}</p>
            </div>
          ) : null}
        </div>
      </div>
      {shapes || letter === undefined || zone === undefined ? (
        <div className="nt-letter-foot" aria-hidden="true">
          {(narrow ? ["100%", "64%"] : ["min(36.25rem, 100%)"]).map((width) => (
            <span key={width} className="nt-letter-line nt-letter-foot-line">
              <Sk width={width} height="0.6875rem" />
            </span>
          ))}
        </div>
      ) : (
        // Not a paragraph: the form of the report, a dialog, stands in it while open.
        <div className="nt-letter-foot">
          {byLine(letter, zone, words)}
          <LetterReport profileId={props.profileId} child={props.child === true} letter={letter} />
        </div>
      )}
      {line === undefined ? null : line.failure ? (
        <div className="nt-letter-fail">
          <p id={lineId} className="nt-error">
            {line.text}
          </p>
          {retry === undefined ? null : (
            <button type="button" onClick={() => onRetry?.(retry)}>
              {words.text("boot.retry")}
            </button>
          )}
        </div>
      ) : (
        <p id={lineId} className="nt-letter-why">
          {line.text}
        </p>
      )}
    </section>
  );
}

/** The letter's paragraphs, their chips, and its action. */
function LetterText({
  letter,
  statusOf,
  due,
  onChip,
  opensWindow,
  onReview,
}: PortraitLetterProps & { readonly letter: Letter }) {
  const { words } = useLanguage();
  return (
    <>
      {letter.paragraphs.map((paragraph, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the paragraphs stand in their order, and a new letter is drawn anew.
        <p key={at} className="nt-letter-p">
          {partsOf(paragraph.pieces, letter.hardSkill, statusOf).map((part, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the pieces stand in their order.
            <Piece key={n} part={part} onChip={onChip} opensWindow={opensWindow} />
          ))}
        </p>
      ))}
      {due <= 0 ? null : (
        <div className="nt-letter-acts">
          <button type="button" className="nt-letter-act" onClick={onReview}>
            {words.text("cognitive.letter-review", { count: due })}
          </button>
        </div>
      )}
    </>
  );
}

/**
 * "something is wrong here" and the form behind it, the tutor's words' own, with the letter's words
 * as the card shows them; once sent, in its place the words that say so, a status, which takes the
 * focus the form held. For a child, "tell a grown-up" before it, and the PIN before the form.
 */
function LetterReport({
  profileId,
  child,
  letter,
}: {
  readonly profileId: string;
  readonly child: boolean;
  readonly letter: Letter;
}) {
  const { words } = useLanguage();
  const [, setSent] = useState(0);
  const status = useRef<HTMLSpanElement>(null);
  const justSent = useRef(false);
  const sent = wasReported(profileId, letter);
  useEffect(() => {
    if (sent && justSent.current) {
      justSent.current = false;
      status.current?.focus();
    }
  }, [sent]);
  return (
    <>
      {sent || !child ? null : words.text("cognitive.letter-tell")}
      {sent ? null : (
        <ReportProblem
          profileId={profileId}
          // api takes the report of a child's letter from an adult alone, whose PIN has just let them in.
          action={child ? Action.ADULT : Action.LEARNING}
          said={{
            text: letterWords(letter),
            reply: TutorReply.PORTRAIT_LETTER,
            rung: 0,
          }}
          language={letter.language === "" ? undefined : letter.language}
          lines
          opener={{
            caption: child ? (
              <Locked>{words.text("cognitive.letter-wrong")}</Locked>
            ) : (
              words.text("cognitive.letter-wrong")
            ),
            className: "nt-letter-wrong",
          }}
          pin={
            child
              ? (ask) => (
                  <GrownUpsAsked
                    why={words.text("cognitive.letter-pin")}
                    back={() => document.querySelector<HTMLElement>("button.nt-letter-wrong")}
                    {...ask}
                  />
                )
              : undefined
          }
          onSent={() => {
            noteReported(profileId, letter);
            justSent.current = true;
            setSent((n) => n + 1);
          }}
        />
      )}
      <span ref={status} role="status" tabIndex={-1} className="nt-letter-sent">
        {sent ? words.text("cognitive.letter-reported") : ""}
      </span>
    </>
  );
}

/** A piece of a paragraph: its words, or a chip. */
function Piece({
  part,
  onChip,
  opensWindow,
}: {
  readonly part: Part;
  readonly onChip: (chip: Chip) => void;
  readonly opensWindow: (chip: Chip) => boolean;
}) {
  if (part.kind === "words") return part.text;
  const chip: Chip = part.kind === "skill" ? { skill: part.skill } : { area: part.area };
  return (
    <button
      type="button"
      className="nt-letter-chip"
      data-tone={part.tone}
      aria-haspopup={opensWindow(chip) ? "dialog" : undefined}
      onClick={() => onChip(chip)}
    >
      {part.text}
    </button>
  );
}

/** A book to read, or its shapes while the letter is read or written. */
function Book({ book, place }: { readonly book: LetterBook | undefined; readonly place: number }) {
  const cover = COVERS[place % COVERS.length];
  const [title, why] = BOOK_SHAPES[place % BOOK_SHAPES.length] ?? ["70%", "86%"];
  if (book === undefined) {
    return (
      <div className="nt-letter-book" aria-hidden="true">
        <Sk className="nt-letter-cover" height="2.5rem" />
        <span className="nt-letter-book-w">
          <span className="nt-letter-line nt-letter-book-line">
            <Sk width={title} height="0.75rem" />
          </span>
          <span className="nt-letter-line nt-letter-why-line">
            <Sk width={why} height="0.6875rem" />
          </span>
        </span>
      </div>
    );
  }
  return (
    <div className="nt-letter-book">
      <span className="nt-letter-cover" aria-hidden="true" style={{ background: cover }} />
      <span className="nt-letter-book-w">
        <span className="nt-letter-book-t">{book.title}</span>
        <span className="nt-letter-book-a"> — {book.author}</span>
        <span className="nt-letter-book-why">{book.why}</span>
      </span>
    </div>
  );
}

/** The shapes of the letter's paragraphs and actions, as many lines as it takes on the device. */
function TextShapes({ narrow }: { readonly narrow: boolean }) {
  return (
    <>
      {(narrow ? LINES.narrow : LINES.wide).map((count, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the shapes are fixed.
        <div key={at} className="nt-letter-p" aria-hidden="true">
          {Array.from({ length: count }, (_, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the shapes are fixed.
            <span key={n} className="nt-letter-line">
              <Sk width={n === count - 1 ? "62%" : "100%"} height="0.8125rem" />
            </span>
          ))}
        </div>
      ))}
      <div className="nt-letter-acts" aria-hidden="true">
        <Sk
          className="nt-letter-act-sk"
          width="var(--nt-letter-act)"
          height="2.75rem"
          radius="1.375rem"
        />
      </div>
    </>
  );
}

/** The spark of the AI beside the letter's title. */
function AiMark() {
  return (
    <svg
      className="nt-letter-ai-svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.9L12 18.3l-1.8-5.6L4.5 10.8 10.2 9z" />
      <path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </svg>
  );
}

/** A card in the letter's place, as large as "No portrait yet". */
function Unwritten({
  labelledBy,
  failed = true,
  children,
}: {
  readonly labelledBy?: string;
  readonly failed?: boolean;
  readonly children: ReactNode;
}) {
  const { words } = useLanguage();
  return (
    <section
      className={
        failed
          ? "nt-prog-card nt-prog-empty nt-letter-empty nt-prog-fail"
          : "nt-prog-card nt-prog-empty nt-letter-empty"
      }
      {...(labelledBy === undefined
        ? { "aria-label": words.text("cognitive.letter") }
        : { "aria-labelledby": labelledBy })}
    >
      {children}
    </section>
  );
}

/** A failure in the letter's place, or at its bottom: its words, a status, and Try again where it helps. */
function LetterFailure({
  text,
  onRetry,
}: {
  readonly text: string;
  readonly onRetry?: () => void;
}) {
  const { words } = useLanguage();
  return (
    <div className="nt-field">
      <p role="status" className="nt-error">
        {text}
      </p>
      {onRetry === undefined ? null : (
        <button type="button" onClick={onRetry}>
          {words.text("boot.retry")}
        </button>
      )}
    </div>
  );
}

/** No letter yet, the profile too young or with too few tasks: what it is, when it comes, Skills. */
function NoPortrait({
  child,
  onSkills,
}: {
  readonly child: boolean;
  readonly onSkills: () => void;
}) {
  const { words } = useLanguage();
  const title = useId();
  return (
    <Unwritten labelledBy={title} failed={false}>
      <span className="nt-cog-empty-icon" aria-hidden="true">
        <AiMark />
      </span>
      <h2 id={title} className="nt-prog-title">
        {words.text("cognitive.letter-none")}
      </h2>
      <p className="nt-cog-empty-text">
        {/* A child's AI may be admitted for no one of their age, which api says only once a portrait is
            there: the words promise no letter. */}
        {words.text(child ? "cognitive.letter-none-child" : "cognitive.letter-none-text")}
      </p>
      <button type="button" className="nt-cog-open" onClick={onSkills}>
        {words.text("cognitive.history-open")}
      </button>
    </Unwritten>
  );
}

/** No letter yet and the tutor's AI closed to the profile: why none comes, and Skills. */
function NoAi({
  title,
  text,
  onSkills,
}: {
  readonly title: string;
  readonly text: string;
  readonly onSkills: () => void;
}) {
  const { words } = useLanguage();
  const id = useId();
  return (
    <Unwritten labelledBy={id} failed={false}>
      <span className="nt-cog-empty-icon" aria-hidden="true">
        <AiMark />
      </span>
      <h2 id={id} className="nt-prog-title">
        {title}
      </h2>
      <p className="nt-cog-empty-text">{text}</p>
      <button type="button" className="nt-cog-open" onClick={onSkills}>
        {words.text("cognitive.history-open")}
      </button>
    </Unwritten>
  );
}
