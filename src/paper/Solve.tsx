// The screen of solving the tasks from the learner's paper, as the mockup's `solve`: the top bar's
// pill — Back to Home alone, the task's name the screen's heading unseen —, and at its other end ‹,
// the counter that opens the list of the tasks begun with "Add", and ›. Each task is a sheet in
// dots of its own under its crop, the tracing paper, which canvas draws and the learner moves and
// hides; its history and the paper's place stay with the page, so that a task left and come back to
// is as it was, and the page's history keeps them. At the foot the row of glass: the debug button
// and a line, for an account with debug, Ask, Hint till the task is solved, a line and Check, kept
// to one row by BarFit.tsx — Ask its icon alone first, and only then wrapped. Check sends the
// task's crop with the crop of the work and the crop of its instruction, and the page keeps the
// context of the work of each Check answered, but no verdict: its verdict is that of each task of
// the frame as the model of the Check judged it — Correct with Next task, Not yet with Hint, So far
// correct with no answer yet and no mistake, of several tasks with how many are correct, the work
// not read with why, not checked with the outcome —, with a tick or a cross by each answer on the
// sheet; or "Couldn't check this one" when the Check read nothing of a solution, with Hint and Next
// task, and the next Check checks again. A task solved is marked in the list, and "Next task"
// stands beside its Check in the row; it is solved again as any other. The first action that needs
// api on a task whose attempt has closed — solved, closed by api, or of a page of the history opened
// again — begins a new attempt of it, its work as it was, and goes on in that; so does one api
// refuses as closed, once. Ask opens the tutor's panel, and so does Hint; a verdict does not, but a
// child's fourth wrong answer, which opens it with the last rung's words and, from then on, the
// offer to call a grown-up; Ask and the debug button leave the row while the panel is open. While the panel is open the verdict is a line
// in it, the hint a bubble there, said by itself while the voicing is on, and on a phone its sheet
// hides the row and the canvas's bar of tools; while it is closed the verdict is a card above the
// row, with the panel's buttons. The tutor's words are of AI: the Check's own words on the work
// come with its verdict, in a bubble of the panel; Hint before the first Check sends the work as it
// stands to the Check for the opening question, once on the attempt. After Not yet, in the hint
// mode "Show where", every profile's own unless an adult chose "Questions only", the words of the
// rung are asked at once, the panel open or not — on a task from paper from the hints the Check
// gave, on a task of a module by AI with the strokes sent, an option tapped's too —, and the card
// says the tutor is finding the place of the mistake till they come with the line marker under the
// line of it; the marker goes with other work, the paper moved, another Check or another task. Its
// press opens its pop-over, where the rung's words stand, not in the panel: "Explain differently"
// words the rung anew, once on it, and "More hint" raises it by one with no wrong answer, on a task
// of a module with the work of the last Check while the sheet has not changed since. With
// "Questions only", or where no marker came, the words of the rung stand in the panel, asked while
// it is open — or once it opens —, with "Explain differently" and "More hint" at its foot; and an
// adult may report a problem with any words, behind the grown-ups' PIN in a child's profile. The words stand till another task or Check, and what is said of them
// stops with another task or the panel closed. In the panel's field the learner asks about the task
// by text, or an adult by voice too: the question goes with the last turns of the conversation and
// the work as it stands, and the tutor's answer, by AI, stands under it and is said as a hint is;
// the conversation of each task is the tab's alone, while the screen is open. Behind the grown-ups'
// PIN, grown-up mode lifts the tutor's limits on the task shown till it is turned off or the task
// changes: the field's request goes with the strokes the crop of the work shows, by numbers of the
// request that tell neither the order nor the direction of writing (strokes.ts), and the tutor's
// act — strokes written, strokes taken off — is drawn on the sheet, one action of its history,
// before its words. "Recognise" on the tracing paper reads the task's
// crop into its text by AI; the page keeps the reading while it is open, and the paper shows the
// photo again each time it is mounted. A module solved on the sheet is solved here too, each task's
// picture the module's text drawn, which needs no Recognise, and with no "Add": its page is the
// module's tasks. A task the engine gave, `module`, is one task with no counter: the pill of its
// task skill in the counter's place, the options of its answer behind "Answer options" on the
// tracing paper, or open at once where a tap is the answer, a tap of one its answer at once, judged
// by the key with no work and no AI — so no card of reading while it goes, the option shown chosen
// — and what it came to drawn on the option; a Check of its strokes alone — "Choose an answer
// first" where an option alone is the answer —; the first wrong option tapped leaves the options
// api left for the last answer, blue, and a wrong last answer uses the answers up, with Next task
// on its calm card, as a task taken away while it was open has it, whichever request finds that out:
// no verdict, no hint, no question, the work left where it is; no ticks, the line marker laid from the crop of the strokes on the sheet, and
// Next task, once it is solved, the engine's; its unseen heading has the goal it leads to after
// "Task of the module", and its Back leads to the cognitive map where the map began it.
import { HintMode } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Action,
  type Next,
  TutorReply,
  type WorkSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause, CloseReason } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  CanvasElement,
  ExportedWork,
  GridChangeEvent,
  HistoryChangeEvent,
  MarkPressEvent,
  Media,
  OptionTapEvent,
  PaperGrid,
  PaperSubmission,
  PaperTask,
  PictureBox,
  TracingChangeEvent,
  TracingReading,
  Widget,
  WidgetStateEvent,
} from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { MessageInitShape } from "@bufbuild/protobuf";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { hintModeOf } from "../account/settings.ts";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { expecting, GROWN_UP_TIMEOUT_MS, PAPER_TIMEOUT_MS } from "../api/interceptors.ts";
import { idempotencyKey } from "../api/keys.ts";
import { closesAI, keyClosed, outcomeOf, type ReadOutcome } from "../api/outcome.ts";
import { failureText, outcomeText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import type { IconValue } from "../app/icons.ts";
import { LearnerMenu } from "../app/LearnerMenu.tsx";
import { PopOver } from "../app/PopOver.tsx";
import { Screen } from "../app/Screen.tsx";
import { usePens } from "../canvas/pens.ts";
import { DebugSlot, useDebugChosen } from "../debug/slot.tsx";
import { watched } from "../debug/watched.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Key, Words } from "../i18n/words.ts";
import { useKeyHolder } from "../ownkey/OwnKeyContext.tsx";
import { useOptionalPackages } from "../packages/PackagesContext.tsx";
import { workOf } from "../solving/attempt.ts";
import { Hint, type HintGiven } from "../solving/Hint.tsx";
import {
  CardRoom,
  type CardTrack,
  HintButton,
  type RoomCard,
  RowLine,
  VerdictCard,
} from "../solving/parts.tsx";
import { useReportPin } from "../solving/reportPin.tsx";
import { closedBy, takenAway, useOwnVoicing, usePast } from "../solving/shared.ts";
import { usePanelFocus, useQuotaLine } from "../solving/TutorPanel.tsx";
import { ReportProblem } from "../tutor/ReportProblem.tsx";
import type { Said } from "../tutor/report.ts";
import { hintPhrases } from "../voice/texts.ts";
import type { Carry } from "../works/useCarry.ts";
import {
  useAnswersInSight,
  useCardInSight,
  useClearOptions,
  useOptionsInSight,
  useSizeBack,
  useSized,
  useTutorPlace,
} from "./aside.ts";
import { BarButton, fitRow, useBarFit } from "./BarFit.tsx";
import { CarryLines, CarryNote } from "./CarryNote.tsx";
import { MarkerHint } from "./MarkerHint.tsx";
import {
  type AnswerOptions,
  choseOf,
  lastTryOf,
  sheetWorkOf,
  shownOf,
  tappedOf,
  triesOf,
  withVerdict,
} from "./moduleTask.ts";
import { numbers, type PageTask } from "./page.ts";
import { watchProgress } from "./progress.ts";
import { SolveTutor } from "./SolveTutor.tsx";
import {
  type BegunTask,
  type Box,
  besideTask,
  checkReply,
  coverOf,
  type LineMarker,
  lineMarkerOf,
  MAX_SHEET_STROKES,
  notAnew,
  onList,
  overForGood,
  type PaperVerdict,
  paperCard,
  paperVerdictOf,
  pixelsPerMm,
  shownTask,
  type TaskState,
  type Turn,
  takenOff,
  taskState,
  tracingOf,
  turnsOf,
  tutorActs,
  verdictMarks,
  withChange,
  withTurn,
} from "./solve.ts";
import { heldText, PAPER_LETTERS, statementLetters, statementWidth } from "./statement.ts";
import { numbered } from "./strokes.ts";
import { widgetProps } from "./widgetProps.ts";

/** The sign of each state in the list of the tasks, and the key of the line under the name. */
const STATES = {
  solved: { icon: "task-solved", word: "paper.task-solved" },
  "not-yet": { icon: "task-not-yet", word: "paper.task-not-yet" },
  "so-far": { icon: "task-to-do", word: "paper.task-so-far" },
  "no-key": { icon: "task-closed", word: "paper.task-no-key" },
  closed: { icon: "task-closed", word: "paper.task-closed" },
  "to-do": { icon: "task-to-do", word: "paper.task-to-do" },
} as const satisfies Record<TaskState, { readonly icon: IconValue; readonly word: Key }>;

/** The reading of a statement not asked yet, or asked again after none came. */
const READY: TracingReading = Object.freeze({ state: "ready" });

/**
 * Each crop's task for the element, one object a crop, so that a render gives it no new one: a
 * photo's, or the picture of a module's text.
 */
const papers = new WeakMap<Blob, Map<string, PaperTask>>();
function paperOf(
  crop: Blob,
  source: PaperSource,
  options?: readonly string[],
  goal?: string,
  open = false,
): PaperTask {
  // The sign over the task and the options are part of the key: the same crop under other words,
  // or with the options a last answer left, is another paper.
  let byGoal = papers.get(crop);
  if (byGoal === undefined) {
    byGoal = new Map();
    papers.set(crop, byGoal);
  }
  const key = source === "module" ? JSON.stringify([goal ?? "", options ?? [], open]) : "";
  let paper = byGoal.get(key);
  if (paper === undefined) {
    paper = Object.freeze(
      source === "module"
        ? {
            statement: crop,
            source,
            ...(options === undefined
              ? {}
              : { options: options.map(heldText), ...(open ? { optionsOpen: true } : {}) }),
            ...(goal === undefined || goal.trim() === "" ? {} : { goal }),
          }
        : { statement: crop },
    );
    byGoal.set(key, paper);
  }
  return paper;
}

/** Where the pictures of the tasks come from: a photographed page, or a module's text. */
export type PaperSource = NonNullable<PaperTask["source"]>;

/**
 * A wrong answer whose rung's words are to be asked, and the key of the request, the same when it
 * goes again after a failure. On a task from paper the rung comes from the hints of the attempt's
 * Check: no work goes.
 */
interface RungAsk {
  readonly attemptId: string;
  readonly wrongAnswers: number;
  readonly key: string;
  /** On a task of a module, the work of the Check, or the strokes on the sheet beside an option tapped. */
  readonly work?: MessageInitShape<typeof WorkSchema>;
  /** The work the line marker of the words stands on. */
  readonly on?: MarkerWork;
  /** The words after a correct answer of a task of a module, in place of a rung's. */
  readonly correct?: true;
  /** The words of a child's fourth wrong answer, which opened the panel: the offer goes with them. */
  readonly calls?: true;
}

/**
 * The work of a submission as the line marker stands on it: its context, which the canvas places
 * marks by, and on a task of a module where the crop of its strokes alone, which the model saw,
 * lies on the crop of that work.
 */
interface MarkerWork {
  readonly context: PaperSubmission;
  readonly strokesBox?: Box;
}

/**
 * The last submission of the attempt, for "More hint": its work again while the sheet is as it was
 * then — the history's length and the paper's place at its press.
 */
interface LastWork {
  readonly attemptId: string;
  readonly length: number;
  readonly tracing: string;
  /** The program read the work, not an option tapped: api asks it with the words of its rung. */
  readonly read: boolean;
  readonly work?: MessageInitShape<typeof WorkSchema>;
  readonly on?: MarkerWork;
}

/**
 * A rung whose words came without the learner's own key, by the key's limit, its refusal or its
 * checks used up: the module's own text of the rung, which "Ask again" may replace.
 */
interface Keyless {
  readonly attemptId: string;
  readonly rung: number;
  /** Why, below the words. */
  readonly why: string;
  /** Until when no call on an own key goes. */
  readonly until?: Date;
}

/** The last rung of a ladder where api names none, as a build from before the field does. */
const LAST_RUNG = 3;

/** The wrong answer from which a child is offered to call a grown-up, and at which the panel opens. */
const CALL_FROM = 4;

/** A rung of an attempt, as one string to compare. */
const rungKey = (attemptId: string, rung: number | undefined) => JSON.stringify([attemptId, rung]);

/** The line marker's colour while its pop-over is open: the mockup's darker yellow. */
const MARKER_OPEN = "#ffe066";

/**
 * A task of a module, one at a time on the sheet as the engine gives it: what it needs of its own
 * beside a task from paper's.
 */
export interface ModuleSide {
  /** Its open view: its slots, the givens and the unknown a hint shows. */
  readonly task: open.Task;
  /** The options of its answer, behind "Answer options" on the tracing paper: a tap answers. */
  readonly options?: AnswerOptions;
  /** The options stand open as the task comes, with no button before them. */
  readonly optionsOpen?: boolean;
  /** Whether the attempt as it is now takes no work: one a Check began anew may, alone. */
  readonly tapAlone?: () => boolean;
  /**
   * No model may word a hint on it for the profile: no "Explain differently", no work sent for the
   * words of a rung, and "More hint" gives the simpler case with no AI. Nor does one answer a
   * question or draw in grown-up mode, but by the debug mode's choice: no Ask and no field.
   */
  readonly wordless?: boolean;
  /** Its answer is written: a slot not bound `choice`, which Check reads from its strokes. */
  readonly writes: boolean;
  /**
   * The language of its texts, the text language: its hints, the tutor's words on it, and the
   * language every request on its attempt names.
   */
  readonly language: string | undefined;
  /**
   * The module's manifest as canvas reads it, its text language where its explanation language
   * is: a widget on the sheet lays its own words in it.
   */
  readonly manifest?: open.Manifest | undefined;
  /** The open catalog of the module's techniques, which a hint names. */
  readonly catalog: open.Techniques | undefined;
  /** The files of its package: the pictures of the techniques a hint shows. */
  readonly media?: Media | undefined;
  /** The width its statement is drawn at, px; the device's if none. */
  readonly statementWidth?: number | undefined;
  /** Back leads to the cognitive map, which began it, or to the lesson it is a task of, not Home. */
  readonly back?: "map" | "lesson";
  /**
   * The widget its statement stands on, a task on a widget, in one panel of its tracing paper;
   * `active` where every pointer over the panel is the widget's, as `widgetTakesPointers` says:
   * otherwise the pen marks the sheet over it.
   */
  readonly widget?: { readonly widget: Widget; readonly active: boolean } | undefined;
  /** Each change of the state of a widget that takes the pointers. */
  readonly onWidgetState?: ((event: WidgetStateEvent) => void) | undefined;
  /** The words of its button after it is solved: "Next" in a lesson; "Next task" otherwise. */
  readonly nextCaption?: "next.task" | "lesson.next";
  /** The goal for the tutor it leads to, "To the goal · Logic and reasoning" (origin.ts). */
  readonly goalSign?: string;
  /**
   * The pill of its task skill, at the top right in place of the counter, before the flag of a report;
   * none with no choice of it.
   */
  readonly pill?: ReactNode;
  /**
   * The lesson whose task it is: its title, and its heading in the top bar's pill, with `pill` under
   * it and at the bar's end the flag of a report and the profile's menu, as on the lesson's other steps.
   */
  readonly lessonHead?: { readonly title: string; readonly heading: ReactNode } | undefined;
  /** Its attempt closed correct, with its answers used up or as it was taken away: what api said comes next. */
  readonly onSolved: (next: Next | undefined) => void;
  /** Next task, the engine's in the task skill, once the task is solved or over for good. */
  readonly onNext: () => void;
  /** Next task stands from the first: the lesson's task was solved before, by another attempt. */
  readonly ahead?: boolean;
  /** Next task is on its way. */
  readonly nexting: boolean;
  /** What Next task came to, when it gave no task. */
  readonly nextNote?: string | undefined;
  /** Its work from another device: while it is on its way or did not come, the task takes nothing. */
  readonly carry?: Carry | undefined;
}

/** The card of a reading, one through all its steps, as the sheet keeps clear of it. */
const READING = {};

/** What Check found missing, and the words of the card that says so. */
const MISSING = {
  write: { title: "paper.write-first", line: "paper.write-first-line" },
  choose: { title: "paper.choose-first", line: "paper.choose-first-line" },
  // The options stand open: there is no button of a list to name.
  pick: { title: "paper.choose-first", line: "paper.choose-first-open" },
} as const satisfies Record<string, { readonly title: Key; readonly line: Key }>;

/** Causes of a refusal of "Explain differently" that say its right on this rung is spent or none. */
const SPENT: ReadonlySet<Cause> = new Set([Cause.ALREADY_ASKED, Cause.NOT_CURRENT, Cause.NO_RUNG]);

/** Causes of a refusal of the words of a rung that say there are none to show for this answer. */
const QUIET = new Set([Cause.NOT_CURRENT, Cause.NO_RUNG, Cause.NO_MORE_WORDS]);

/** Causes of a refusal of "More hint" that say the rung is not the one shown, or the last. */
const RAISED = new Set([Cause.NOT_CURRENT, Cause.NO_RUNG, Cause.NO_MORE_WORDS]);

export function Solve({
  profileId,
  adult,
  tasks,
  begun,
  onKeep,
  onRenew,
  first,
  onAdd,
  onHome,
  source = "photo",
  module,
  onHistory,
}: {
  readonly profileId: string;
  /**
   * The learner is of the category adult: "Report a problem" below the tutor's words asks no PIN of
   * the grown-ups.
   */
  readonly adult: boolean;
  /** The page's tasks, by which the tasks begun are named and listed. */
  readonly tasks: readonly PageTask[];
  readonly begun: readonly BegunTask[];
  /** A task begun, changed, by its page's task. */
  readonly onKeep: (taskId: string, change: (task: BegunTask) => BegunTask) => void;
  /**
   * A task whose attempt closed, begun anew: the new attempt, which the task holds from then on.
   * Asked again for the same attempt meanwhile, it gives the same.
   */
  readonly onRenew: (task: BegunTask) => Promise<string>;
  /** "Add", back to the page to pick more of its tasks; none on a module's page, which has them all. */
  readonly onAdd?: () => void;
  readonly onHome: () => void;
  /** The page's task the screen opens at; the first of the list without one. */
  readonly first?: string | undefined;
  /** Where the tasks' pictures come from: a module's text has nothing to recognise. */
  readonly source?: PaperSource;
  /** The one task of a module the engine gave, in place of a page's tasks. */
  readonly module?: ModuleSide;
  /** Each change of the shown task's history, once the task keeps it. */
  readonly onHistory?: (event: HistoryChangeEvent) => void;
}) {
  const from: PaperSource = module === undefined ? source : "module";
  // How large a module's statement is drawn on its paper, so that the sheet draws the options'
  // letters as large: at the width its attempt began with, or the device's.
  const drawnAt = module?.statementWidth;
  const letters = useMemo(
    () =>
      from === "module"
        ? { [PAPER_LETTERS]: String(statementLetters(drawnAt ?? statementWidth())) }
        : undefined,
    [from, drawnAt],
  );
  // The words of a module's task are in its language, a task from paper's in the screen's.
  const api = useApi();
  const holder = useKeyHolder();
  const { language, words } = useLanguage();
  const wordsLanguage = module?.language ?? language;
  // The language each request on the attempt names: on a task of a module the language of its
  // texts on the sheet, which the tutor's words take whatever the profile's became meanwhile; on a
  // task from paper the screen's, the language of the words.
  const moduleLanguage = module === undefined ? undefined : (module.language ?? "");
  const spoken = useMemo(
    () =>
      moduleLanguage === undefined ? { wordsLanguage: language } : { textLanguage: moduleLanguage },
    [moduleLanguage, language],
  );
  // The profile's hint mode: "Show where" for one that names none, and outside a learner's screens.
  const learner = useLearner()?.learner;
  const showWhere =
    hintModeOf({ hintMode: learner?.hintMode ?? HintMode.UNSPECIFIED }) === HintMode.SHOW_WHERE;
  const writeId = useId();
  const pens = usePens();
  const element = useRef<CanvasElement>(null);
  const [asked, setAsked] = useState<string | undefined>(first);
  const [pending, setPending] = useState(false);
  // A work read by AI: its card says so. An option tapped goes with no work and no model reads it,
  // so its wait has no card; the option shows it chosen.
  const [checking, setChecking] = useState(false);
  // An option tapped whose answer is under way: the canvas rings it meanwhile.
  const [tapping, setTapping] = useState(false);
  // The Check gone on to a later model, while it goes: the card's second step and its track.
  const [closer, setCloser] = useState<CardTrack | undefined>(undefined);
  // The attempt the Check under way was sent on, and what stops the questions of its progress.
  const checkingOn = useRef<string | undefined>(undefined);
  const stopProgress = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopProgress.current?.(), []);
  // The sheet's grid the learner turned, kept from task to task of the page while the screen is
  // open: it is the interface's, not the work's, and no store holds it.
  const [grid, setGrid] = useState<PaperGrid | undefined>(undefined);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  // The tutor's words in its panel, with the reply that brought them: the hint's, and the Check's.
  const [said, setSaid] = useState<Said | undefined>(undefined);
  const [checkSaid, setCheckSaid] = useState<Said | undefined>(undefined);
  const [wordsWaiting, setWordsWaiting] = useState(false);
  // The words waited for can bring a line marker: the work it would stand on is known. An option
  // tapped on a task of a module with nothing written waits for words alone.
  const [markerWaited, setMarkerWaited] = useState(false);
  // What a request of words came to when it gave none, or why platform AI gave none of its own.
  const [wordsNote, setWordsNote] = useState<string | undefined>(undefined);
  const [explaining, setExplaining] = useState(false);
  // "Explain differently" was asked on the current rung, whatever it gave.
  const [explained, setExplained] = useState(false);
  // The rung it was asked on, by its attempt: the last rung's words read again after another wrong
  // answer are the same rung's, and the right to other words on it is spent.
  const explainedOn = useRef<string | undefined>(undefined);
  // The line marker under the line of the first mistake, of the words of the rung shown, and where
  // it was pressed while its pop-over is open.
  const [marker, setMarker] = useState<LineMarker | undefined>(undefined);
  const [pressed, setPressed] = useState<PictureBox | undefined>(undefined);
  // The rung "More hint" gave, while it is the attempt's: "Explain differently" names it.
  const [raised, setRaised] = useState<number | undefined>(undefined);
  // "More hint" is under way, and its key, kept till an answer, so that a press again after a
  // failure repeats it.
  const [raising, setRaising] = useState(false);
  const raiseKey = useRef<{ readonly of: string; readonly key: string } | undefined>(undefined);
  // The last rung of the ladder, as api names it with a rung's words, or a refusal of "More hint"
  // tells that it was reached.
  const [lastRung, setLastRung] = useState<number | undefined>(undefined);
  // The rung whose words came without the own key, while "Ask again" may replace them; the request
  // on its way, and its key, kept till an answer, so that a press again after a failure repeats it.
  const [keyless, setKeyless] = useState<Keyless | undefined>(undefined);
  const [askingAgain, setAskingAgain] = useState(false);
  const againKey = useRef<string | undefined>(undefined);
  const checksPast = usePast(keyless?.until);
  // The last submission of the attempt, whose work "More hint" and "Ask again" send again.
  const lastWork = useRef<LastWork | undefined>(undefined);
  // The keys of the opening question and of "Explain differently", kept till an answer, so that a
  // press again after a failure repeats the action.
  const openingKey = useRef<{ readonly of: string; readonly key: string } | undefined>(undefined);
  const explainKey = useRef<string | undefined>(undefined);
  // The reading of each task's statement by Recognise, while the page is open, and the key of the
  // one on its way, kept till an answer, so that a press again after a failure repeats it.
  const [readings, setReadings] = useState<ReadonlyMap<string, TracingReading>>(new Map());
  const readKey = useRef<{ readonly of: string; readonly key: string } | undefined>(undefined);
  // What a reading came to when it gave no text.
  const [readNote, setReadNote] = useState<string | undefined>(undefined);
  // The wrong answer of the last Check whose rung's words the closed panel left unasked.
  const unasked = useRef<RungAsk | undefined>(undefined);
  // Another task or Check: an answer asked before it shows nothing.
  const epoch = useRef(0);
  // The tutor's panel, as the learner leaves it from task to task; it is closed at first.
  const [open, setOpen] = useState(false);
  const isOpen = useRef(open);
  isOpen.current = open;
  const { heading, call } = usePanelFocus(open);
  // One provider's row of the admission table admits the hint, the answer to a question and the
  // drawing of grown-up mode: where it admits no hint, none of them answers.
  const unanswered = !useDebugChosen() && module?.wordless === true;
  const inLesson = module?.back === "lesson";
  const row = useRef<HTMLDivElement>(null);
  // Each answer to a call of AI reads the share of the quota again.
  const [spent, setSpent] = useState(0);
  const quota = useQuotaLine(profileId, open, spent);
  const { auto, prime, hush } = useOwnVoicing();
  // The verdict told to a screen reader: the card shows it, so it is not shown twice.
  const [told, setTold] = useState("");
  // What Check found missing: a stroke, or on a task of a module with options the option.
  const [missing, setMissing] = useState<keyof typeof MISSING | undefined>(undefined);
  // How many Checks have asked for an option: each brings the options into sight.
  const [asks, setAsks] = useState(0);
  // A module's hint before its first wrong answer: its techniques and its leading question.
  const [hinted, setHinted] = useState<HintGiven | undefined>(undefined);
  const [written, setWritten] = useState(false);
  // The keys of the Checks whose work the page keeps: a repeat's answer is none of a new one.
  const kept = useRef(new Set<string>());
  // The attempts that closed unsolved and that the sheet was told of: once each, though a request
  // still on its way when they closed learns it again.
  const overs = useRef(new Set<string>());
  const overOn = (attempt: string, next: Next | undefined) => {
    if (overs.current.has(attempt)) return;
    overs.current.add(attempt);
    module?.onSolved(next);
  };
  // The key of a check, kept while the work it sent is the same, so that a press again repeats it;
  // dropped after a failure of AI, which a press again asks anew.
  const sent = useRef<{ readonly of: string; readonly key: string } | undefined>(undefined);
  // The conversation on each task, by its page's task — the learner's questions, the tutor's
  // hints, words and answers — in the tab's memory alone, while the screen is open: no store keeps
  // it.
  const [talks, setTalks] = useState<ReadonlyMap<string, readonly Turn[]>>(new Map());
  // The task whose question is on its way: one at a time.
  const [asking, setAsking] = useState<string | undefined>(undefined);
  // What the last question came to when no answer came, and the question, back in the field.
  const [askNote, setAskNote] = useState<string | undefined>(undefined);
  const [again, setAgain] = useState<
    { readonly text: string; readonly at: number; readonly stopped?: boolean } | undefined
  >(undefined);
  // The question whose answer may still be called off, by Stop: its task, and the hand that calls
  // its request off. An act already being drawn is past it.
  const [stoppable, setStoppable] = useState<string | undefined>(undefined);
  const stopper = useRef<AbortController | undefined>(undefined);
  // The key of a question, kept till an answer, so that the same question sent again after a
  // failure repeats it.
  const askKey = useRef<{ readonly of: string; readonly key: string } | undefined>(undefined);
  // The task whose grown-up mode is on, behind the grown-ups' PIN: in the tab's memory alone, off
  // with another task and with the screen left.
  const [grown, setGrown] = useState<string | undefined>(undefined);
  // The task whose request in grown-up mode is on its way, its act drawn on the sheet after it.
  const [writing, setWriting] = useState<string | undefined>(undefined);

  const list = onList(begun, tasks);
  const task = shownTask(list, asked);
  const attemptId = task?.attemptId;
  // The task, as the screen knows it: its attempt begun anew is the same task.
  const taskId = task?.taskId;

  const reportPin = useReportPin(adult);
  const taskPin = useReportPin(adult, true);
  // Where the open window stands over the sheet, which makes room for it.
  const tutorAt = useTutorPlace(element, taskId, open);
  const sized = useSized(element, taskId);
  useCardInSight(element, row, taskId);
  useOptionsInSight(element, row, taskId);
  // The cards of a reading, of what a Check misses and of the verdict stand over the row while the
  // window does not, and hide no option.
  useClearOptions(
    element,
    row,
    missing !== undefined ? MISSING[missing] : checking ? READING : task?.verdict,
    tapping,
    open,
  );
  useAnswersInSight(element, row, missing === "choose" || missing === "pick" ? asks : undefined);

  /** What the task came to and all the tutor said of it, put away: it goes on as if just opened. */
  const forget = useCallback(() => {
    hush();
    stopProgress.current?.();
    setCloser(undefined);
    epoch.current += 1;
    unasked.current = undefined;
    explainKey.current = undefined;
    setWordsWaiting(false);
    setExplaining(false);
    setFailure(undefined);
    setReadNote(undefined);
    setSaid(undefined);
    setCheckSaid(undefined);
    setWordsNote(undefined);
    setExplained(false);
    setMarker(undefined);
    setPressed(undefined);
    setRaised(undefined);
    setRaising(false);
    setLastRung(undefined);
    raiseKey.current = undefined;
    setKeyless(undefined);
    setAskingAgain(false);
    againKey.current = undefined;
    lastWork.current = undefined;
    setTold("");
    setMissing(undefined);
    setHinted(undefined);
    setAskNote(undefined);
    setAgain(undefined);
    setGrown(undefined);
  }, [hush]);

  // Another task: what the one before came to is none of its.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs on the task's change alone.
  useEffect(() => {
    forget();
    setWritten(element.current?.filled?.[0]?.[0] === true);
  }, [taskId]);

  // The task on the screen as a request that answers later finds it.
  const shownNow = useRef(taskId);
  shownNow.current = taskId;
  // The package of a task taken away may be given no more, or keep others taken away too.
  const checks = useOptionalPackages()?.checks;
  const stopped = task?.stopped === true;
  useEffect(() => {
    if (stopped) void checks?.check();
  }, [stopped, checks]);

  // The work from another device on the sheet: the canvas tells no change of a history it is given.
  const carried = module?.carry?.status;
  // While it is on its way, and until the learner says how to go on without it, nothing is written.
  const shut = carried === "loading" || carried === "failed";
  useEffect(() => {
    if (carried === "here") setWritten(element.current?.filled?.[0]?.[0] === true);
  }, [carried]);

  // Where nobody answers any more, grown-up mode is off, not out of sight: the way back is the PIN.
  useEffect(() => {
    if (unanswered) setGrown(undefined);
  }, [unanswered]);

  const onHistoryChange = useCallback(
    (event: HistoryChangeEvent) => {
      if (taskId === undefined) return;
      const sheet = event.currentTarget as CanvasElement;
      // Other work puts a verdict away, a solved task's too, which is solved again.
      onKeep(taskId, (was) =>
        withoutVerdict({
          ...was,
          history: withChange(was.history, event.detail, () => sheet.history),
        }),
      );
      setWritten(sheet.filled?.[0]?.[0] === true);
      setMissing(undefined);
      setTold("");
      // The line marker stood under the work as it was.
      setMarker(undefined);
      setPressed(undefined);
      onHistory?.(event);
    },
    [taskId, onKeep, onHistory],
  );
  const onGridChange = useCallback((event: GridChangeEvent) => setGrid(event.detail.grid), []);
  const onTracingChange = useCallback(
    (event: TracingChangeEvent) => {
      if (taskId === undefined) return;
      const tracing = event.detail;
      // The canvas puts its marks away with the paper moved, and a mount again would give them
      // the context of a Check the tracing is no longer at.
      onKeep(taskId, (was) => ({ ...was, tracing, checked: undefined }));
      setMarker(undefined);
      setPressed(undefined);
    },
    [taskId, onKeep],
  );

  // How many times the canvas has put its marks away for a paper it was not let move.
  const [helds, setHelds] = useState(0);
  useSizeBack(element, taskId, {
    onBack: (tracing) => {
      if (taskId !== undefined) onKeep(taskId, (was) => ({ ...was, tracing }));
    },
    onHeld: () => setHelds((n) => n + 1),
  });

  const verdict = task?.verdict;
  const checked = task?.checked;
  // One object while the Check is the same, so that a render gives the element no new marks. The
  // line marker stands whether the panel is open or not.
  const marks = useMemo(
    () => verdictMarks({ verdict, checked }, words, marker),
    [verdict, checked, words, marker],
  );
  // A press of the line marker opens its pop-over there, or closes it while it is open.
  const onMarkPress = useCallback((event: MarkPressEvent) => {
    const at = event.detail.rect;
    setPressed((was) => (was === undefined ? at : undefined));
  }, []);
  // The marks go to the canvas after its paper, its history and the place of its paper, which React
  // gave it in the render, and before the screen is painted with the verdict. Marks it refuses — a
  // submission it cannot place on its strokes — are dropped, not a broken screen: the verdict and
  // the words stand without them.
  // biome-ignore lint/correctness/useExhaustiveDependencies: given again to a canvas that put them away.
  useLayoutEffect(() => {
    const canvas = element.current;
    if (canvas === null || taskId === undefined) return;
    try {
      canvas.marks = marks;
    } catch {
      canvas.marks = undefined;
    }
  }, [marks, taskId, helds]);

  // The row is fitted once it is drawn, and again with the words; a button that comes or goes in it
  // fits it anew by itself.
  useBarFit(row, [language, task === undefined].join(" "), fitRow);
  if (task === undefined || attemptId === undefined || taskId === undefined) return null;
  // The options the band shows: on the last answer those api left, in its order.
  const shown = shownOf(module?.options, task.lastAnswer);
  const order = numbers(tasks);
  const nameOf = (each: BegunTask) =>
    words.text(each.drawn ? "paper.your-frame" : "paper.task", { n: order.get(each.taskId) ?? 0 });
  const at = list.indexOf(task);
  // A task given no more is not of the page any more, solved or not, as Home counts it.
  const counted = list.filter((each) => each.stopped !== true);
  const done = counted.filter((each) => taskState(each) === "solved").length;
  const place = { n: at + 1, total: list.length };
  const before = besideTask(list, taskId, -1);
  const after = besideTask(list, taskId, 1);
  const go = (to: BegunTask | undefined) => {
    if (to !== undefined && !pending) setAsked(to.taskId);
  };

  /**
   * An action of the learner that needs api, in the task's attempt: once it has closed, in a new
   * attempt of the task, begun first; and in another, begun then, when api refuses it as closed —
   * solved in another tab, or closed by another page's Start —, which marks a task solved so solved.
   * A task whose answers were used up is not begun anew: the engine gives it again, later; nor is
   * one taken away, which nobody is given again.
   */
  const inAttempt = async <T,>(act: (attemptId: string) => Promise<T>): Promise<T> => {
    const now = task.over === true && !overForGood(task) ? await onRenew(task) : attemptId;
    try {
      return await act(now);
    } catch (reason) {
      const by = closedBy(parseFailure(reason));
      if (by === undefined || by === CloseReason.TASK_STOPPED) throw reason;
      if (by === CloseReason.ANSWERS_USED_UP) {
        // Used up elsewhere, as in another tab: over on this device too, the engine's next asked.
        onKeep(taskId, (was) => ({
          ...was,
          over: true,
          usedUp: true,
          verdict: { kind: "used-up" },
        }));
        overOn(now, undefined);
        throw reason;
      }
      if (by === CloseReason.CORRECT) onKeep(taskId, (was) => ({ ...was, solved: true }));
      return act(await onRenew({ ...task, attemptId: now }));
    }
  };

  /**
   * Whether a request failed because the task is given no more: it is over then, on its calm card, with
   * nothing more said of it, and that is no failure to show.
   */
  const wentAway = (found: Failure): boolean => {
    if (!takenAway(found)) return false;
    const open = closedBy(found) === CloseReason.TASK_STOPPED;
    onKeep(taskId, open ? takenOff : notAnew);
    overOn(attemptId, undefined);
    // Another task of the page may be shown by now, and what stands there is its own.
    if (shownNow.current === taskId) {
      forget();
      const card = paperCard(
        open ? { kind: "stopped" } : { kind: "stopped", anew: true },
        words,
        inLesson,
      );
      setTold(`${card.title}. ${card.line}`);
    }
    return true;
  };

  /** A turn of the conversation on a task, and none of it again but a question. */
  const remember = (of: string, turn: Turn) =>
    setTalks((before) => new Map(before).set(of, withTurn(before.get(of) ?? [], turn)));
  /** The last question of a task taken back out of its conversation: no answer came to it. */
  const unask = (of: string) =>
    setTalks((before) => {
      const turns = before.get(of) ?? [];
      return turns.at(-1)?.learner === true ? new Map(before).set(of, turns.slice(0, -1)) : before;
    });

  /**
   * The tutor's words shown: said by the voicing in the open panel, else told to a screen reader;
   * words at a line marker, `marked`, stand in its pop-over, and the screen reader is told to open
   * it. With `calls` the offer to call a grown-up is said after them.
   */
  const show = (next: Said, marked = false, calls = false) => {
    remember(taskId, { learner: false, text: next.text, line: false });
    setSaid((before) =>
      // The words shown again stay the reply they came by, and a report begun on them stays open.
      before?.text === next.text && before.rung === next.rung ? before : next,
    );
    if (marked) setTold(words.text("task.marker-tap"));
    else if (isOpen.current)
      auto([
        { text: next.text, language: wordsLanguage },
        ...(calls ? [{ text: words.text("task.call-grown-up"), language }] : []),
      ]);
    else setTold(next.text);
  };

  /**
   * The line marker the marks of words bring, on the work they were asked with: none with no box,
   * outside "Show where", and in a repeat, which holds no marks.
   */
  const markerOf = (
    marks: Parameters<typeof lineMarkerOf>[0],
    on: MarkerWork | undefined,
  ): LineMarker | undefined => {
    if (!showWhere || on === undefined) return undefined;
    const box = lineMarkerOf(marks, on.strokesBox);
    return box === undefined ? undefined : { box, on: on.context };
  };

  /**
   * Whether the words of a rung came without the own key, so that "Ask again" stands: kept with why,
   * and when the next call on a key may go. A rung with no submission on this page has no work to
   * send again, and none stands.
   */
  const noteKeyless = (of: string, rung: number, read: ReadOutcome | undefined) => {
    againKey.current = undefined;
    setKeyless(
      read === undefined || !keyClosed(read) || lastWork.current?.attemptId !== of
        ? undefined
        : {
            attemptId: of,
            rung,
            why: outcomeText(read, words),
            ...(read.nextKeyCheck === undefined ? {} : { until: read.nextKeyCheck }),
          },
    );
  };

  /** Whether the sheet is as it was at the last submission of the attempt, which it gives. */
  const sheetSame = (): LastWork | undefined => {
    const sheet = element.current;
    const last = lastWork.current;
    return last !== undefined &&
      last.attemptId === attemptId &&
      sheet !== null &&
      sheet.history.length === last.length &&
      JSON.stringify(sheet.tracing) === last.tracing
      ? last
      : undefined;
  };

  /** The words of the rung of a wrong answer, by AI with the work of its Check. */
  const rungWords = (ask: RungAsk) => {
    unasked.current = undefined;
    const asked = epoch.current;
    setWordsWaiting(true);
    setMarkerWaited(ask.on !== undefined);
    setWordsNote(undefined);
    const ai = holder.aiFields(profileId);
    void watched(api, () =>
      api.attempt.getRungWords(
        {
          profileId,
          attemptId: ask.attemptId,
          idempotencyKey: ask.key,
          wrongAnswers: ask.wrongAnswers,
          ...spoken,
          ...(ask.work === undefined ? {} : { work: ask.work }),
          ...ai,
        },
        expecting(QUIET),
      ),
    )
      .then(
        (answer) => {
          const read = outcomeOf(answer.outcome, ai);
          holder.noteOutcome(profileId, read, ai);
          if (asked !== epoch.current) return;
          if (answer.lastRung > 0) setLastRung(answer.lastRung);
          if (answer.words !== "") {
            const line = answer.repeated ? undefined : markerOf(answer.marks, ask.on);
            if (line !== undefined) setMarker(line);
            show(
              { text: answer.words, reply: TutorReply.RUNG, rung: answer.rung },
              line !== undefined,
              ask.calls,
            );
          }
          noteKeyless(ask.attemptId, answer.rung, answer.words === "" ? undefined : read);
          // The fallback text comes with an outcome: beside it stands why, when platform AI is
          // closed beyond this call.
          if (read !== undefined && (answer.words === "" || closesAI(read)))
            setWordsNote(outcomeText(read, words));
        },
        (reason: unknown) => {
          const found = parseFailure(reason);
          if (wentAway(found) || asked !== epoch.current) return;
          // The attempt gave its last rung's words before: they stay the learner's to read.
          const given = found.kind === "refused" && found.cause === Cause.NO_MORE_WORDS;
          if (given && isOpen.current) return resync(ask.calls);
          // What may not have reached api goes again with its key, by Hint or the panel opened, and
          // so do the words given before.
          if (given || found.kind !== "refused") unasked.current = ask;
          if (found.kind !== "refused" || !QUIET.has(found.cause))
            setWordsNote(failureText(found, words));
        },
      )
      .finally(() => {
        // Another task or Check put the waiting away, and may be waiting for its own.
        if (asked === epoch.current) setWordsWaiting(false);
        setSpent((n) => n + 1);
      });
  };

  /**
   * The tutor's words after a correct answer of a task of a module, by AI with the work of its
   * Check; none that come is no failure to show.
   */
  const correctWords = (ask: RungAsk) => {
    unasked.current = undefined;
    const asked = epoch.current;
    setWordsWaiting(true);
    setWordsNote(undefined);
    const ai = holder.aiFields(profileId);
    void watched(api, () =>
      api.attempt.getCorrectAnswerWords({
        profileId,
        attemptId: ask.attemptId,
        idempotencyKey: ask.key,
        ...spoken,
        ...(ask.work === undefined ? {} : { work: ask.work }),
        ...ai,
      }),
    )
      .then(
        (answer) => {
          const read = outcomeOf(answer.outcome, ai);
          holder.noteOutcome(profileId, read, ai);
          if (asked !== epoch.current) return;
          const text = answer.words ?? "";
          if (text !== "") show({ text, reply: TutorReply.CORRECT_ANSWER, rung: 0 });
          else if (closesAI(read)) setWordsNote(outcomeText(read, words));
        },
        () => {},
      )
      .finally(() => {
        if (asked === epoch.current) setWordsWaiting(false);
        setSpent((n) => n + 1);
      });
  };

  /** The words a Check left to ask: a rung's, or a module's after a correct answer. */
  const askWords = (ask: RungAsk) => (ask.correct === true ? correctWords(ask) : rungWords(ask));

  /**
   * The work as it stands, for the opening question: the sheet's, or with nothing written the task's
   * crop as printed in the place of the work's, which holds no stroke.
   */
  const workNow = async (): Promise<MessageInitShape<typeof WorkSchema>> => {
    const work = await element.current?.exportWork();
    if (work !== undefined && work !== null) return workOf(work, task.instruction);
    const crop = new Uint8Array(await task.crop.arrayBuffer());
    const above =
      task.instruction === undefined
        ? undefined
        : new Uint8Array(await task.instruction.arrayBuffer());
    return {
      surface: {
        case: "paper",
        value: { statement: crop, crop, ...(above === undefined ? {} : { instruction: above }) },
      },
    };
  };

  /** The opening question of a task before its first Check, by AI from the work as it stands. */
  const openingWords = async (asked: number, now: string) => {
    // Other work is another action, with a key of its own, as a Check's.
    const sheet = element.current;
    const of = JSON.stringify([now, sheet?.history.length ?? 0, sheet?.tracing]);
    if (openingKey.current?.of !== of) openingKey.current = { of, key: idempotencyKey() };
    const key = openingKey.current.key;
    const work = await workNow();
    const ai = holder.aiFields(profileId);
    const answer = await watched(api, () =>
      api.attempt.getOpeningWords(
        { profileId, attemptId: now, idempotencyKey: key, work, ...spoken, ...ai },
        { timeoutMs: PAPER_TIMEOUT_MS },
      ),
    );
    openingKey.current = undefined;
    const read = outcomeOf(answer.outcome, ai);
    holder.noteOutcome(profileId, read, ai);
    setSpent((n) => n + 1);
    if (asked !== epoch.current) return;
    show({ text: answer.words, reply: TutorReply.OPENING, rung: 0 });
    if (closesAI(read)) setWordsNote(outcomeText(read, words));
  };

  /** The task's statement read by AI into its text, on the learner's Recognise. */
  const recognise = () => {
    const of = taskId;
    if (readings.get(of)?.state === "busy") return;
    const asked = epoch.current;
    const keep = (reading: TracingReading) =>
      setReadings((before) => new Map(before).set(of, reading));
    keep({ state: "busy" });
    setReadNote(undefined);
    setFailure(undefined);
    const ai = holder.aiFields(profileId);
    void task.crop
      .arrayBuffer()
      .then((buffer) =>
        inAttempt((now) => {
          if (readKey.current?.of !== now) readKey.current = { of: now, key: idempotencyKey() };
          const key = readKey.current.key;
          return watched(api, () =>
            api.attempt.readStatement({
              profileId,
              attemptId: now,
              idempotencyKey: key,
              statement: new Uint8Array(buffer),
              ...ai,
            }),
          );
        }),
      )
      .then(
        (answer) => {
          readKey.current = undefined;
          const read = outcomeOf(answer.outcome, ai);
          holder.noteOutcome(profileId, read, ai);
          const got = answer.statements.length > 0;
          keep(got ? { state: "done", statements: answer.statements } : READY);
          if (asked === epoch.current && read !== undefined && (!got || closesAI(read)))
            setReadNote(outcomeText(read, words));
        },
        (reason: unknown) => {
          keep(READY);
          if (asked === epoch.current) setFailure(parseFailure(reason));
        },
      )
      .finally(() => setSpent((n) => n + 1));
  };

  const hint = () => {
    if (shut) return;
    // With no Ask, Hint opens the closed panel anew on what it holds or waits for, asking nothing.
    if (unanswered && !open && (busy || said !== undefined || hinted !== undefined)) {
      prime();
      setOpen(true);
      // What it waits for is said as it comes, and what it holds now: it came to a closed panel.
      if (busy) return;
      if (said !== undefined) {
        auto([
          { text: said.text, language: wordsLanguage },
          ...(callGrownUp ? [{ text: words.text("task.call-grown-up"), language }] : []),
        ]);
      } else if (hinted !== undefined && module !== undefined) {
        const { techniques, question } = hinted;
        auto(hintPhrases(module.task, techniques, question, module.catalog, module.language));
      }
      return;
    }
    // The rung's words on their way are the hint: a Hint meanwhile would show the fallback text.
    if (pending || wordsWaiting) return;
    // Within the press: the words that come may be said (WebKit).
    prime();
    // The rung's words at a line marker are its pop-over's: Hint opens it there.
    const shown = element.current?.shadowRoot?.querySelector("g.marker")?.getBoundingClientRect();
    if (marker !== undefined && rungShown !== undefined && shown !== undefined && shown.width > 0) {
      const { x, y, width, height } = shown;
      setPressed({ x, y, width, height });
      return;
    }
    setOpen(true);
    setFailure(undefined);
    setTold("");
    // The rung's words of a wrong answer the closed panel left unasked are the hint.
    const ask = unasked.current;
    if (ask?.attemptId === attemptId) return askWords(ask);
    const asked = epoch.current;
    setPending(true);
    setWordsNote(undefined);
    void (async () => {
      try {
        await inAttempt(async (now) => {
          const answer = await api.attempt.getHint({
            profileId,
            attemptId: now,
            ...spoken,
          });
          if (asked !== epoch.current) return;
          // Before the first wrong answer a task from paper has no techniques: the opening question.
          if (answer.hint.case === "rung") {
            const { words: text, rung, lastRung: last } = answer.hint.value;
            if (last > 0) setLastRung(last);
            show({ text, reply: TutorReply.RUNG, rung });
          } else if (module !== undefined) {
            // A module's own hint: its techniques and its leading question, with no AI.
            const techniques =
              answer.hint.case === "techniques" ? answer.hint.value.techniqueIds : [];
            const question = answer.leadingQuestion === "" ? undefined : answer.leadingQuestion;
            setHinted({ techniques, ...(question === undefined ? {} : { question }) });
            auto(hintPhrases(module.task, techniques, question, module.catalog, module.language));
          } else await openingWords(asked, now);
        });
      } catch (reason) {
        const found = parseFailure(reason);
        if (wentAway(found)) return;
        if (asked === epoch.current) setFailure(found);
        closed(found);
      } finally {
        setPending(false);
      }
    })();
  };

  /** A request of the field that brought no answer: out of the conversation, and back in the field. */
  const giveBack = (of: string, asked: number, question: string, note: string | undefined) => {
    unask(of);
    if (asked !== epoch.current) return;
    setAskNote(note);
    setAgain({ text: question, at: Date.now() });
  };

  /**
   * The hand that calls a question's request off, by Stop, while its answer is awaited: the
   * question then goes back to the field, said so, and under a new key, since api may still hold
   * the one called off as going till it sees it gone.
   */
  const stoppableAsk = (of: string) => {
    const controller = new AbortController();
    stopper.current = controller;
    setStoppable(of);
    const past = () => {
      if (stopper.current !== controller) return;
      stopper.current = undefined;
      setStoppable(undefined);
    };
    const stopped = (asked: number, question: string) => {
      askKey.current = undefined;
      unask(of);
      if (asked !== epoch.current) return;
      setAskNote(undefined);
      setAgain({ text: question, at: Date.now(), stopped: true });
    };
    return { signal: controller.signal, past, stopped };
  };
  const stop = () => stopper.current?.abort();

  /** Grown-up mode turned on or off on this task, a line of its conversation. */
  const grownMode = (on: boolean) => {
    setGrown(on ? taskId : undefined);
    remember(taskId, { learner: false, text: "", line: true, mode: on ? "on" : "off" });
  };

  /**
   * The learner's own question about the task, by AI with the conversation before it, and on a task
   * from paper the work as it stands, which the Check reads while the attempt keeps no Check of its
   * own; a task of a module sends no work, which its question does not read. The question
   * stands in the conversation at once; one that brings no answer goes back to the field, and the
   * same question sent again goes with the same key, which gets what was done.
   */
  const ask = (question: string, voice: boolean) => {
    if (asking !== undefined) return;
    // Within the press: the words that come may be said (WebKit).
    prime();
    if (grown === taskId) return askGrown(question, voice);
    const of = taskId;
    const turns = turnsOf(talks.get(of) ?? []);
    remember(of, { learner: true, text: question, line: true, ...(voice ? { voice } : {}) });
    const asked = epoch.current;
    setAsking(of);
    setAskNote(undefined);
    const ai = holder.aiFields(profileId);
    const back = (note: string) => giveBack(of, asked, question, note);
    const stopping = stoppableAsk(of);
    void (async () => {
      try {
        const work = module === undefined ? await workNow() : undefined;
        stopping.signal.throwIfAborted();
        const answer = await inAttempt((now) => {
          const same = JSON.stringify([now, question]);
          if (askKey.current?.of !== same) askKey.current = { of: same, key: idempotencyKey() };
          const key = askKey.current.key;
          return watched(api, () =>
            api.attempt.askTutor(
              {
                profileId,
                attemptId: now,
                idempotencyKey: key,
                question,
                turns: [...turns],
                ...(work === undefined ? {} : { work }),
                ...spoken,
                ...ai,
              },
              { timeoutMs: PAPER_TIMEOUT_MS, signal: stopping.signal },
            ),
          );
        });
        stopping.past();
        askKey.current = undefined;
        const read = outcomeOf(answer.outcome, ai);
        holder.noteOutcome(profileId, read, ai);
        // A repeat holds no words: api keeps none, and the question sent again is a new one.
        if (answer.repeated || answer.words === "") {
          back(failureText({ kind: "offline" }, words));
          return;
        }
        remember(of, { learner: false, text: answer.words, line: true });
        if (asked !== epoch.current) return;
        if (isOpen.current) auto([{ text: answer.words, language: wordsLanguage }]);
        else setTold(answer.words);
        if (closesAI(read)) setAskNote(outcomeText(read, words));
      } catch (reason) {
        if (stopping.signal.aborted) return stopping.stopped(asked, question);
        const found = parseFailure(reason);
        // A refusal is the end of the action; anything else may have reached api, and goes again
        // with its key.
        if (found.kind === "refused") askKey.current = undefined;
        if (wentAway(found)) return unask(of);
        back(failureText(found, words));
        closed(found);
      } finally {
        stopping.past();
        setAsking(undefined);
        setSpent((n) => n + 1);
      }
    })();
  };

  /**
   * The grown-up's request in grown-up mode, by AI with the conversation before it, the part of the
   * sheet in sight and the strokes its crop shows, a blank sheet too: the tutor's act is drawn on
   * the sheet — one action, which the history keeps as any other and an undo takes back whole —,
   * and then its words stand under the request, marked. Turned off meanwhile, the act still comes:
   * it was asked while the mode was on. A request that brings no act puts it back in the field, as a question
   * that brings no answer does; so does an act the sheet cannot take, as one on a stroke erased
   * meanwhile. A repeat holds nothing: api keeps nothing of the answer.
   */
  const askGrown = (question: string, voice: boolean) => {
    const sheet = element.current;
    if (sheet === null) return;
    const of = taskId;
    const turns = turnsOf(talks.get(of) ?? []);
    remember(of, {
      learner: true,
      text: question,
      line: true,
      grown: true,
      ...(voice ? { voice } : {}),
    });
    const asked = epoch.current;
    setAsking(of);
    setWriting(of);
    setAskNote(undefined);
    const ai = holder.aiFields(profileId);
    const back = (note?: string) => giveBack(of, asked, question, note);
    const stopping = stoppableAsk(of);
    void (async () => {
      try {
        // The part of the sheet in sight that the screen's controls leave free, with room to write
        // in, a blank sheet's too: the drawing acts where the grown-up looks, and nowhere a control
        // hides, and writes what has no room there on the free sheet below it or to its right.
        const controls = Array.from(
          document.querySelectorAll(".nt-tutor-panel, .nt-top .nt-glass, .nt-task-row"),
          (control) => control.getBoundingClientRect(),
        );
        const work = await sheet.exportForDrawing(coverOf(sheet.getBoundingClientRect(), controls));
        const context = work.submission;
        // Under numbers of the request, with neither the order nor the direction of writing.
        const { strokes, idsOf } = numbered(sheet.cropStrokes(context).slice(-MAX_SHEET_STROKES));
        const paperWork = await workOf(work, task.instruction);
        stopping.signal.throwIfAborted();
        const answer = await inAttempt((now) => {
          const same = JSON.stringify([now, question, "grown"]);
          if (askKey.current?.of !== same) askKey.current = { of: same, key: idempotencyKey() };
          const key = askKey.current.key;
          return watched(api, () =>
            api.attempt.askGrownUp(
              {
                profileId,
                attemptId: now,
                idempotencyKey: key,
                question,
                turns: [...turns],
                work: paperWork,
                strokes,
                pixelsPerMm: pixelsPerMm(context.crop),
                freeBelow: work.free?.below,
                freeRight: work.free?.right,
                ...spoken,
                ...ai,
              },
              { timeoutMs: GROWN_UP_TIMEOUT_MS, signal: stopping.signal },
            ),
          );
        });
        // The act comes: what is drawn now is past Stop.
        stopping.past();
        askKey.current = undefined;
        const read = outcomeOf(answer.outcome, ai);
        holder.noteOutcome(profileId, read, ai);
        if (answer.repeated) return back();
        const act = {
          strokes: answer.strokes.map(({ points, color, width }) => ({
            points: [...points],
            color,
            width,
          })),
          erase: idsOf(answer.erase),
        };
        const acts = act.strokes.length > 0 || act.erase.length > 0;
        if (read !== undefined) return back(outcomeText(read, words));
        if (!acts && answer.words === "") return back(words.text("api.ai-failure"));
        // Another task is another sheet: the act was on this one's crop.
        if (!sheet.isConnected) return unask(of);
        if (acts) {
          try {
            await sheet.drawTutor(context, act);
          } catch (reason) {
            if (!(reason instanceof TypeError)) throw reason;
            return back(words.text("api.ai-failure"));
          }
        }
        if (answer.words === "") return;
        remember(of, { learner: false, text: answer.words, line: true, grown: true });
        if (asked !== epoch.current) return;
        if (isOpen.current) auto([{ text: answer.words, language }]);
        else setTold(answer.words);
      } catch (reason) {
        if (stopping.signal.aborted) return stopping.stopped(asked, question);
        const found = parseFailure(reason);
        if (found.kind === "refused") askKey.current = undefined;
        if (wentAway(found)) return unask(of);
        back(failureText(found, words));
        closed(found);
      } finally {
        stopping.past();
        setAsking(undefined);
        setWriting(undefined);
        setSpent((n) => n + 1);
      }
    })();
  };

  /**
   * "Explain differently": the same rung in other words, one call of AI on a rung, with no work; of
   * a rung "More hint" gave, by its number.
   */
  const explain = () => {
    const wrongAnswers = task.wrongAnswers;
    if (explaining || raising || askingAgain || wrongAnswers === undefined) return;
    prime();
    explainKey.current ??= idempotencyKey();
    const key = explainKey.current;
    const asked = epoch.current;
    setExplaining(true);
    setWordsNote(undefined);
    const ai = holder.aiFields(profileId);
    void watched(api, () =>
      api.attempt.explainDifferently(
        {
          profileId,
          attemptId,
          idempotencyKey: key,
          wrongAnswers,
          ...spoken,
          ...(raised === undefined ? {} : { rung: raised }),
          ...ai,
        },
        expecting(SPENT),
      ),
    )
      .then(
        (answer) => {
          explainKey.current = undefined;
          const read = outcomeOf(answer.outcome, ai);
          holder.noteOutcome(profileId, read, ai);
          if (asked !== epoch.current) return;
          if (read !== undefined) setWordsNote(outcomeText(read, words));
          // An own key that gave none leaves the words read before, and the right to ask again.
          if (keyClosed(read)) return;
          // The right to it on this rung is spent, whatever the words.
          setExplained(true);
          explainedOn.current = rungKey(attemptId, said?.rung);
          if (answer.words !== "" && read?.cause !== Cause.NO_OTHER_WORDS) {
            const rung = said?.rung ?? Math.min(Math.max(wrongAnswers, 1), 3);
            show({ text: answer.words, reply: TutorReply.EXPLAINED_DIFFERENTLY, rung });
          }
        },
        (reason: unknown) => {
          const found = parseFailure(reason);
          if (wentAway(found) || asked !== epoch.current) return;
          // A refusal is the end of the action; anything else may have reached api, and goes
          // again with its key, which gets what was done.
          if (found.kind !== "refused") return setWordsNote(failureText(found, words));
          explainKey.current = undefined;
          const spent = SPENT.has(found.cause);
          if (spent) {
            setExplained(true);
            explainedOn.current = rungKey(attemptId, said?.rung);
          } else setWordsNote(failureText(found, words));
        },
      )
      .finally(() => {
        if (asked === epoch.current) setExplaining(false);
        setSpent((n) => n + 1);
      });
  };

  /**
   * "More hint": the next rung's words with no new wrong answer, up to the last. On a task of a
   * module they come by AI, with the work of the last Check again while the sheet is as it was then
   * and "Show where" is on, and with it a line marker; else with no work, and none. A rung that is
   * no longer the attempt's gives the attempt's own, read again by Hint's request, with no AI.
   */
  const more = () => {
    const rung = said?.rung ?? 0;
    if (raising || explaining || askingAgain || rung < 1) return;
    prime();
    const of = JSON.stringify([attemptId, rung]);
    if (raiseKey.current?.of !== of) raiseKey.current = { of, key: idempotencyKey() };
    const key = raiseKey.current.key;
    const same = showWhere ? sheetSame() : undefined;
    const work = module !== undefined ? same?.work : undefined;
    // On a task from paper the marker stands on the Check's crop, as the ladder's first.
    const on =
      module === undefined
        ? marker?.on === undefined
          ? undefined
          : { context: marker.on }
        : same?.on;
    const asked = epoch.current;
    setRaising(true);
    setWordsNote(undefined);
    const ai = holder.aiFields(profileId);
    void watched(api, () =>
      api.attempt.raiseRung(
        {
          profileId,
          attemptId,
          idempotencyKey: key,
          rung,
          ...(work === undefined ? {} : { work }),
          ...spoken,
          ...ai,
        },
        expecting(RAISED),
      ),
    )
      .then(
        (answer) => {
          raiseKey.current = undefined;
          const read = outcomeOf(answer.outcome, ai);
          holder.noteOutcome(profileId, read, ai);
          if (asked !== epoch.current) return;
          setRaised(answer.rung);
          if (answer.lastRung > 0) setLastRung(answer.lastRung);
          // A new rung: "Explain differently" is its own once more, with a key of its own.
          setExplained(false);
          explainKey.current = undefined;
          const line = answer.repeated ? undefined : markerOf(answer.marks, on);
          if (line !== undefined) setMarker(line);
          const marked = line !== undefined || marker !== undefined;
          if (answer.words !== "")
            show({ text: answer.words, reply: TutorReply.RUNG, rung: answer.rung }, marked);
          noteKeyless(attemptId, answer.rung, answer.words === "" ? undefined : read);
          if (read !== undefined && (answer.words === "" || closesAI(read)))
            setWordsNote(outcomeText(read, words));
        },
        (reason: unknown) => {
          const found = parseFailure(reason);
          if (wentAway(found) || asked !== epoch.current) return;
          // Anything but a refusal may have reached api, and goes again with its key.
          if (found.kind !== "refused") return setWordsNote(failureText(found, words));
          raiseKey.current = undefined;
          if (found.cause === Cause.NO_MORE_WORDS) return setLastRung(rung);
          // The attempt moved on elsewhere: to a rung api names, or by another answer, when the
          // refusal names none; its own rung is read again either way.
          if (found.cause === Cause.NOT_CURRENT) return resync();
          if (!RAISED.has(found.cause)) setWordsNote(failureText(found, words));
        },
      )
      .finally(() => {
        if (asked === epoch.current) setRaising(false);
        setSpent((n) => n + 1);
      });
  };

  /**
   * "Ask again": the words of the rung shown once more, by a call anew on the own key that gave none
   * — a rung "More hint" gave too, which is raised already. The work of the submission goes again
   * where api asks it, after an answer read on the sheet; the strokes beside an option tapped, as
   * with "More hint", only while the sheet is as it was. The words that come stand where the ones
   * before stood, in the panel or at the line marker.
   */
  const askAgain = () => {
    const wrongAnswers = task.wrongAnswers;
    const last = lastWork.current;
    if (askingAgain || raising || explaining || wrongAnswers === undefined) return;
    if (!checksPast || last === undefined || last.attemptId !== attemptId) return;
    prime();
    againKey.current ??= idempotencyKey();
    const key = againKey.current;
    const work = last.read || (showWhere && sheetSame() !== undefined) ? last.work : undefined;
    const on = marker === undefined ? undefined : last.on;
    const asked = epoch.current;
    setAskingAgain(true);
    setWordsNote(undefined);
    const ai = holder.aiFields(profileId);
    void watched(api, () =>
      api.attempt.getRungWords(
        {
          profileId,
          attemptId,
          idempotencyKey: key,
          wrongAnswers,
          ...spoken,
          ...(work === undefined ? {} : { work }),
          ...ai,
        },
        expecting(QUIET),
      ),
    )
      .then(
        (answer) => {
          const read = outcomeOf(answer.outcome, ai);
          holder.noteOutcome(profileId, read, ai);
          if (asked !== epoch.current) return;
          againKey.current = undefined;
          if (answer.lastRung > 0) setLastRung(answer.lastRung);
          noteKeyless(attemptId, answer.rung, read);
          // Pressed for words: whatever kept them is said, a moment's failure too.
          if (read !== undefined) {
            const why = outcomeText(read, words);
            setWordsNote(why);
            setTold(why);
          }
          if (answer.words === "") return;
          const line = answer.repeated ? undefined : markerOf(answer.marks, on);
          if (line !== undefined) setMarker(line);
          if (read === undefined)
            show(
              { text: answer.words, reply: TutorReply.RUNG, rung: answer.rung },
              marker !== undefined,
            );
        },
        (reason: unknown) => {
          const found = parseFailure(reason);
          if (wentAway(found) || asked !== epoch.current) return;
          // Anything but a refusal may have reached api, and goes again with its key.
          if (found.kind !== "refused") return setWordsNote(failureText(found, words));
          againKey.current = undefined;
          // The attempt moved on elsewhere: its own rung is read again.
          if (QUIET.has(found.cause)) return resync();
          setWordsNote(failureText(found, words));
        },
      )
      .finally(() => {
        if (asked === epoch.current) setAskingAgain(false);
        setSpent((n) => n + 1);
      });
  };

  /**
   * The words of the attempt's own rung, which another tab, a lost answer or another answer moved
   * past the one shown, or which a wrong answer past the last rung left to read again: Hint's
   * request gives them, with no AI.
   */
  const resync = (calls = false) => {
    const asked = epoch.current;
    setExplained(false);
    explainKey.current = undefined;
    setKeyless(undefined);
    void api.attempt.getHint({ profileId, attemptId, ...spoken }).then(
      (answer) => {
        if (asked !== epoch.current || answer.hint.case !== "rung") return;
        const { words: text, rung: now, lastRung: last } = answer.hint.value;
        setRaised(now);
        if (last > 0) setLastRung(last);
        setExplained(explainedOn.current === rungKey(attemptId, now));
        show({ text, reply: TutorReply.RUNG, rung: now }, !calls && marker !== undefined, calls);
      },
      (reason: unknown) => {
        const found = parseFailure(reason);
        if (!wentAway(found) && asked === epoch.current) setWordsNote(failureText(found, words));
      },
    );
  };

  /** The attempt api closed though it was begun anew: the next action begins another. */
  const closed = (found: Failure) => {
    const reason = closedBy(found);
    if (reason !== undefined)
      onKeep(taskId, (was) => ({
        ...was,
        over: true,
        ...(reason === CloseReason.CORRECT ? { solved: true } : {}),
        ...(reason === CloseReason.ANSWERS_USED_UP
          ? { usedUp: true, verdict: { kind: "used-up" } }
          : {}),
      }));
  };

  // What Check finds missing: a stroke, or an option tapped where an option alone is the answer.
  // A module's Check stays open all the same, as the mockup draws it, and says so on its press.
  const choosing = module?.optionsOpen === true ? "pick" : "choose";
  const lacking: keyof typeof MISSING | undefined =
    shown?.bound === true ? choosing : written ? undefined : "write";

  // The task solved where an option alone is the answer: Check has nothing to read, and Next leads on.
  const tapDone = shown?.bound === true && task.solved === true;

  // An option tapped is the answer at once: a submission of it alone, as Check's.
  const onOptionTap = (event: OptionTapEvent) => {
    setMissing(undefined);
    check(event.detail.option);
  };

  /**
   * Check, or with `tap` the option tapped sent as the answer, with no work; under "Show where" the
   * strokes on the sheet go with the words of its rung.
   */
  const check = (tap?: number) => {
    // Once the answers are used up, or the task was taken away, Check reads nothing more.
    if (pending || shut || overForGood(task)) return;
    if (tap === undefined && lacking !== undefined) {
      setMissing(lacking);
      setAsks((n) => n + 1);
      return;
    }
    const sheet = element.current;
    if (sheet === null) return;
    setPending(true);
    setChecking(tap === undefined);
    setTapping(tap !== undefined);
    setCloser(undefined);
    setFailure(undefined);
    setSaid(undefined);
    setCheckSaid(undefined);
    setWordsNote(undefined);
    setMarker(undefined);
    setPressed(undefined);
    setWordsWaiting(false);
    setExplaining(false);
    setRaising(false);
    // On a task from paper each Check gives its rungs anew, other words of each too.
    if (module === undefined) explainedOn.current = undefined;
    // A new Check brings a new ladder, whose length comes with its words.
    setRaised(undefined);
    setLastRung(undefined);
    raiseKey.current = undefined;
    setKeyless(undefined);
    setAskingAgain(false);
    againKey.current = undefined;
    setTold(tap === undefined ? "" : words.text("task.checking-option"));
    epoch.current += 1;
    unasked.current = undefined;
    onKeep(taskId, (was) => withoutVerdict(tap === undefined ? was : { ...was, chosen: tap }));
    const option = tap === undefined ? undefined : shown?.options[tap];
    const wrongBefore = task.wrongAnswers ?? 0;
    // Within the press: the words of the panel this Check may open may be said (WebKit).
    if (!adult) prime();
    // Other work is another action, with a key of its own: the history, and where the paper lay,
    // as they are at the press, before the work is read.
    const length = sheet.history.length;
    const tracing = sheet.tracing;
    stopProgress.current?.();
    let live = true;
    // An option tapped has no reading whose progress to follow.
    const stop =
      tap !== undefined
        ? () => {}
        : watchProgress(
            (request, options) => api.attempt.getCheckProgress(request, options),
            () =>
              checkingOn.current === undefined
                ? undefined
                : { profileId, attemptId: checkingOn.current },
            (step) => {
              if (!live) return;
              setCloser(step);
              setTold(words.text("task.reading-closer"));
            },
          );
    const stopThis = () => {
      live = false;
      stop();
    };
    stopProgress.current = stopThis;
    void (async () => {
      try {
        // An option tapped goes alone; a module's Check sends its strokes alone. Under "Show where"
        // the strokes beside an option tapped are taken as the tap is, for the words of its rung,
        // while a model may word them.
        const beside =
          tap !== undefined && module !== undefined && showWhere && module.wordless !== true
            ? sheet.exportWork().catch(() => null)
            : undefined;
        const work = tap === undefined ? await sheet.exportWork() : null;
        const sheetWork =
          module === undefined || tap !== undefined ? undefined : await sheetWorkOf(work);
        if (module === undefined ? work === null : tap === undefined && sheetWork === undefined) {
          setMissing("write");
          return;
        }
        const ai = holder.aiFields(profileId);
        const paperWork =
          module === undefined && work !== null ? await workOf(work, task.instruction) : undefined;
        const surface = paperWork?.surface;
        const sentWork = surface?.case === "paper" ? surface.value : undefined;
        const tapped = tappedOf(shown, tap);
        // A work AI reads goes with the key, or the clock's offset; an option alone names the
        // provider of the key, and never beside a work.
        const fields =
          module === undefined
            ? { work: paperWork, ...ai }
            : sheetWork === undefined
              ? holder.routeFields(profileId)
              : { work: sheetWork, ...ai };
        const got = await inAttempt(async (now) => {
          // Begun anew by this Check, the attempt may take a tap alone: the strokes stay here.
          if (sheetWork !== undefined && module?.tapAlone?.() === true) return undefined;
          // The option by its words: on the last answer another option stands at the same place.
          const of = JSON.stringify([now, length, tracing, tap, option]);
          if (sent.current?.of !== of) sent.current = { of, key: idempotencyKey() };
          const key = sent.current.key;
          checkingOn.current = now;
          const answer = await watched(
            api,
            () =>
              api.attempt.submitWork(
                {
                  profileId,
                  attemptId: now,
                  idempotencyKey: key,
                  ...fields,
                  ...(tapped.length === 0 ? {} : { tappedChoices: tapped }),
                  ...spoken,
                },
                { timeoutMs: PAPER_TIMEOUT_MS },
              ),
            sentWork?.statement instanceof Uint8Array && sentWork.crop instanceof Uint8Array
              ? {
                  attemptId: now,
                  statement: sentWork.statement,
                  crop: sentWork.crop,
                  ...(sentWork.instruction instanceof Uint8Array
                    ? { instruction: sentWork.instruction }
                    : {}),
                  verdicts: (a) => a.items.map((item) => item.answerSlots[0]?.verdict),
                }
              : undefined,
          );
          return { answer, key, now };
        });
        if (got === undefined) {
          setMissing("pick");
          setAsks((n) => n + 1);
          return;
        }
        const { answer, key, now } = got;
        const read = outcomeOf(answer.outcome, ai);
        if (module === undefined || sheetWork !== undefined)
          holder.noteOutcome(profileId, read, ai);
        // A failure of AI is a moment's: api keeps it under the key, so a press again with the same
        // work would get it back with no call; the next press is a new action.
        if (read?.cause === Cause.AI_FAILURE) sent.current = undefined;
        const judged = paperVerdictOf(answer.items, read, answer.solved !== undefined);
        // The first wrong option gives the last answer; a wrong last answer uses the answers up.
        const last = lastTryOf(answer.lastAnswer);
        const usedUp = answer.closed === CloseReason.ANSWERS_USED_UP;
        const chose = choseOf(judged, option);
        const verdict: PaperVerdict = usedUp
          ? { kind: "used-up" }
          : last !== undefined && chose.kind === "not-yet"
            ? { ...chose, gone: last.removed }
            : chose;
        const came =
          chose.kind === "correct" ? "correct" : chose.kind === "not-yet" ? "not_yet" : null;
        const context = work === null || work.statement === undefined ? undefined : work.submission;
        const first = !kept.current.has(key);
        kept.current.add(key);
        onKeep(taskId, (was) => ({
          ...was,
          verdict,
          wrongAnswers: answer.wrongAnswers,
          // The last answer's options are new: none is chosen or judged on them yet.
          ...(last !== undefined
            ? { lastAnswer: last, chosen: undefined, optionVerdicts: undefined }
            : tap === undefined || shown === undefined
              ? {}
              : {
                  optionVerdicts: withVerdict(was.optionVerdicts, shown.options.length, tap, came),
                }),
          ...(usedUp ? { usedUp: true, over: true } : {}),
          // The ticks stand on a task from paper's work: a module's went as the strokes alone.
          ...(context === undefined || module !== undefined ? {} : { checked: context }),
          ...(context === undefined || !first
            ? {}
            : { sent: [...(was.sent ?? []), { context, historyLength: length }] }),
          ...(verdict.kind === "correct" ? { over: true, solved: true } : {}),
        }));
        const card = paperCard(verdict, words);
        const line = card.gone === undefined ? card.line : `${card.line}: ${card.gone}`;
        setTold(line === undefined ? card.title : `${card.title}. ${line}`);
        if (answer.tutorWords !== "") {
          remember(taskId, { learner: false, text: answer.tutorWords, line: false });
          setCheckSaid({
            text: answer.tutorWords,
            ...checkReply(verdict, answer.wrongAnswers, module !== undefined),
          });
          if (isOpen.current) auto([{ text: answer.tutorWords, language }]);
        }
        // On a task of a module a rung is new with a wrong answer more, and its words read the work.
        const rung =
          verdict.kind === "not-yet" &&
          answer.wrongAnswers > 0 &&
          (module === undefined || answer.wrongAnswers > wrongBefore);
        // The work the words of a rung read again, and the work their line marker stands on.
        const strokes = beside === undefined ? null : await beside;
        // Where no model may word a hint, none reads the strokes: they stay here.
        const wordless = module?.wordless === true;
        const wordsWork = wordless ? undefined : (sheetWork ?? (await sheetWorkOf(strokes)));
        const asked = wordsWork === undefined ? {} : { work: wordsWork };
        const markerWork = wordless
          ? undefined
          : markerWorkOf(strokes ?? work, module !== undefined);
        lastWork.current = {
          attemptId: now,
          length,
          tracing: JSON.stringify(tracing),
          read: tap === undefined,
          ...asked,
          ...(markerWork === undefined ? {} : { on: markerWork }),
        };
        if (rung) {
          // A new rung: "Explain differently" is its own once more, with a key of its own.
          setExplained(false);
          explainKey.current = undefined;
          setHinted(undefined);
          setRaised(undefined);
          // The words of the rung are asked at once while the panel is open, or under "Show where",
          // whose line marker comes with them; else once the panel opens.
          // A child's fourth wrong answer opens the panel by itself, with the last rung's words and
          // the offer to call a grown-up: the words stand there, not at a marker.
          const calls = !adult && !usedUp && answer.wrongAnswers === CALL_FROM;
          if (calls) {
            setOpen(true);
            setTold((before) => `${before}. ${words.text("task.call-grown-up")}`);
          }
          const ask: RungAsk = {
            attemptId: now,
            wrongAnswers: answer.wrongAnswers,
            key: idempotencyKey(),
            ...asked,
            ...(markerWork === undefined || calls ? {} : { on: markerWork }),
            ...(calls ? { calls } : {}),
          };
          if (calls || isOpen.current || showWhere) rungWords(ask);
          else unasked.current = ask;
        }
        // The answers used up: Next task, which the engine gives, with no words of a rung.
        if (module !== undefined && usedUp) {
          overOn(now, answer.next);
          setHinted(undefined);
        }
        if (module !== undefined && verdict.kind === "correct") {
          module.onSolved(answer.next);
          setHinted(undefined);
          const ask = {
            attemptId: now,
            wrongAnswers: answer.wrongAnswers,
            key: idempotencyKey(),
            correct: true as const,
            // An option tapped sends no work for the words after it.
            ...(sheetWork === undefined || wordless ? {} : { work: sheetWork }),
          };
          if (isOpen.current) correctWords(ask);
          else unasked.current = ask;
        }
      } catch (reason) {
        const found = parseFailure(reason);
        if (wentAway(found)) return;
        // The status said a check goes on; the failure's alert says it ended.
        setTold("");
        setFailure(found);
        closed(found);
      } finally {
        stopThis();
        if (stopProgress.current === stopThis) {
          stopProgress.current = undefined;
          checkingOn.current = undefined;
        }
        setCloser(undefined);
        setPending(false);
        setChecking(false);
        setTapping(false);
        setSpent((n) => n + 1);
      }
    })();
  };

  const counter = (
    <PopOver
      label={words.text("paper.tasks")}
      buttonLabel={words.text("paper.tasks-open", place)}
      caption={
        <>
          <Icon value="tasks" />
          {words.text("paper.counter", place)}
        </>
      }
      className="nt-solve-count"
      anchor=".nt-solve-nav"
      gap={6}
      popClassName="nt-pop-tasks"
    >
      {(close) => (
        <>
          <div className="nt-tasks-head">
            <h2>
              {words.text("paper.tasks")}
              <span className="nt-tasks-done">
                {words.text("paper.tasks-done", { n: done, total: counted.length })}
              </span>
            </h2>
            {onAdd === undefined ? null : (
              <button
                type="button"
                className="nt-plain nt-tasks-add"
                onClick={() => {
                  close();
                  onAdd();
                }}
              >
                <Icon value="add" />
                {words.text("paper.add")}
              </button>
            )}
          </div>
          <ol className="nt-tasks">
            {list.map((each) => {
              const state = taskState(each);
              return (
                <li key={each.taskId}>
                  <button
                    type="button"
                    className="nt-tasks-row"
                    aria-current={each === task ? "true" : undefined}
                    onClick={() => {
                      close();
                      go(each);
                    }}
                  >
                    <span className="nt-tasks-n" aria-hidden="true">
                      {order.get(each.taskId)}
                    </span>
                    <span className="nt-tasks-name">
                      {nameOf(each)}
                      <span className="nt-tasks-said">{words.text(STATES[state].word)}</span>
                    </span>
                    <span className="nt-tasks-state" data-state={state}>
                      <Icon
                        value={STATES[state].icon}
                        chosen={STATES[state].icon !== "task-to-do"}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </PopOver>
  );

  // Hint waits while the rung's words are on their way, as for any request of its own.
  const busy = pending || wordsWaiting;
  // No Ask in the row: the module gives no words, or the task was taken away and nothing answers.
  const silent = unanswered || stopped;
  const acts = tutorActs(task);
  // Where the tracing paper lies: none for a new task, which the canvas lays and tells.
  const placed = tracingOf(task);
  // A task solved, here or before, or taken away: "Next task" is the row's own button, beside Check.
  const ahead = taskState(task) === "solved" || stopped ? after : undefined;
  // On a task of a module, the engine's next task once it is solved.
  let onward: (() => void) | undefined;
  if (module === undefined) {
    if (ahead !== undefined) onward = () => go(ahead);
  } else if (taskState(task) === "solved" || overForGood(task) || module.ahead === true) {
    onward = module.onNext;
  }
  // The card of a task over for good has Next task itself: the row's stands while that card does not.
  const overCard =
    !open &&
    !checking &&
    missing === undefined &&
    (task.verdict?.kind === "used-up" || task.verdict?.kind === "stopped");
  const rowOnward = overCard ? undefined : onward;
  const missingCard = MISSING[missing ?? "write"];
  // Under "Show where", after Not yet: the tutor finds the place of the mistake, then the card points
  // to the marker.
  const notYet = task.verdict?.kind === "not-yet";
  const markerLine =
    !notYet || !showWhere
      ? undefined
      : marker !== undefined
        ? words.text("task.marker-tap")
        : wordsWaiting && markerWaited && said === undefined
          ? words.text("task.marker-finding")
          : undefined;
  // The rung shown, and the ladder's last: "More hint" stands below it.
  const rungShown =
    said !== undefined &&
    (said.reply === TutorReply.RUNG || said.reply === TutorReply.EXPLAINED_DIFFERENTLY)
      ? said.rung
      : undefined;
  const ladder = lastRung ?? LAST_RUNG;
  const onMore = rungShown !== undefined && rungShown < ladder ? more : undefined;
  const onExplain =
    rungShown !== undefined && !explained && module?.wordless !== true ? explain : undefined;
  // The rung shown came without the own key: "Ask again" stands in the place of "Explain differently".
  const unkeyed =
    keyless !== undefined &&
    keyless.attemptId === attemptId &&
    said?.reply === TutorReply.RUNG &&
    keyless.rung === said.rung
      ? keyless
      : undefined;
  const onAskAgain = unkeyed === undefined ? undefined : askAgain;
  const wording = explaining || raising || askingAgain;
  const note = wordsNote ?? (wording ? undefined : unkeyed?.why);
  // From the fourth wrong answer a child is offered to call a grown-up, while the task goes on.
  const callGrownUp =
    !adult && acts.hint && task.over !== true && (task.wrongAnswers ?? 0) >= CALL_FROM;
  // The canvas's style: the letters of a module's options, and the marker darker while its
  // pop-over is open.
  const style =
    pressed === undefined || marker === undefined
      ? letters
      : { ...letters, "--novatrail-canvas-line-marker": MARKER_OPEN };
  const close = () => {
    hush();
    setOpen(false);
  };
  // Of a module's task alone, whose verdict its key gives: api takes no report of a task a model
  // judges.
  const flag =
    module === undefined ? null : (
      <ReportProblem
        flag
        profileId={profileId}
        attemptId={attemptId}
        action={adult ? Action.LEARNING : Action.ADULT}
        pin={taskPin}
      />
    );
  // Beside the open window the foot ends where it begins; from below the window covers the row.
  const beside = open ? { "data-tutor": tutorAt } : {};
  return (
    <Screen
      title={
        module === undefined
          ? nameOf(task)
          : (module.lessonHead?.title ??
            [words.text("paper.module-task"), module.goalSign].filter(Boolean).join(" · "))
      }
      {...(module?.lessonHead === undefined
        ? { unseen: true }
        : { heading: module.lessonHead.heading })}
      layout="task"
      bar={{
        ...(module?.lessonHead === undefined ? {} : { under: module.pill }),
        back: (
          <IconButton
            value="back"
            caption={
              module?.back === "map"
                ? "task.map"
                : module?.back === "lesson"
                  ? "lesson.leave"
                  : "task.home"
            }
            onClick={onHome}
          />
        ),
        end: (
          <div className="nt-top-end">
            {module === undefined ? (
              <div className="nt-solve-nav nt-glass">
                <IconButton
                  value="previous-task"
                  aria-disabled={before === undefined || pending}
                  onClick={() => go(before)}
                />
                {counter}
                <IconButton
                  value="next-task"
                  aria-disabled={after === undefined || pending}
                  onClick={() => go(after)}
                />
              </div>
            ) : module.lessonHead !== undefined ? (
              <>
                <div className="nt-solve-nav nt-glass">{flag}</div>
                <LearnerMenu />
              </>
            ) : (
              <div className="nt-solve-nav nt-glass">
                {module.pill}
                {flag}
              </div>
            )}
          </div>
        ),
      }}
    >
      <div className="nt-task nt-task-paper" {...beside}>
        <div className="nt-task-work" inert={shut}>
          {/* The order of the properties is the order React gives them: the paper first. */}
          <novatrail-canvas
            key={taskId}
            ref={element}
            lang={language}
            {...(open && tutorAt === "below" ? { "tools-hidden": "" } : {})}
            paper={paperOf(
              task.crop,
              from,
              shown?.options,
              module?.goalSign,
              module?.optionsOpen === true && shown !== undefined && sized,
            )}
            {...(style === undefined ? {} : { style })}
            {...(shown === undefined
              ? {}
              : {
                  chosen: task.chosen,
                  optionVerdicts: task.optionVerdicts ?? shown.options.map(() => null),
                  optionChecking: tapping,
                  optionTries: triesOf(task, words),
                  onoptiontap: onOptionTap,
                })}
            history={task.history}
            {...(placed === undefined ? {} : { tracing: placed })}
            {...(from === "module" ? {} : { reading: readings.get(taskId) ?? READY })}
            {...(grid === undefined ? {} : { grid })}
            {...(module?.manifest === undefined ? {} : { manifest: module.manifest })}
            {...(module?.widget === undefined ? {} : widgetProps(module.widget))}
            {...(module?.onWidgetState === undefined
              ? {}
              : { onwidgetstate: module.onWidgetState })}
            onhistorychange={onHistoryChange}
            ontracingchange={onTracingChange}
            ontracingread={recognise}
            ongridchange={onGridChange}
            onmarkpress={onMarkPress}
            {...pens}
          />
          {carried === "loading" ? <CarryLines sheet={element} /> : null}
        </div>
      </div>
      <div className="nt-task-foot" {...beside}>
        {module?.carry === undefined ? null : <CarryNote carry={module.carry} />}
        {/* While the panel is open it says the failure and the notes, which one from below would hide. */}
        {failure === undefined || open ? null : (
          <p role="alert" className="nt-error">
            {failureText(failure, words)}
          </p>
        )}
        {lacking === undefined || module !== undefined ? null : (
          <span id={writeId} className="nt-hidden-label">
            {words.text("paper.write-first")}
          </span>
        )}
        {module?.nextNote === undefined || open ? null : (
          <p role="status" className="nt-note">
            {module.nextNote}
          </p>
        )}
        <p role="status" className="nt-hidden-label">
          {told}
        </p>
        {readNote === undefined || open ? null : (
          <p role="alert" className="nt-error">
            {readNote}
          </p>
        )}
        {/* While the panel is open the reading and the verdict are lines in it. */}
        {open ? null : checking ? (
          <VerdictCard
            kind="reading"
            title={words.text(closer === undefined ? "task.reading" : "task.reading-closer")}
            line={words.text(
              closer === undefined ? "task.reading-line" : "task.reading-closer-line",
            )}
            track={closer}
          />
        ) : task.verdict === undefined || missing !== undefined ? null : (
          <VerdictCard {...withLine(paperCard(task.verdict, words, inLesson), markerLine)}>
            {/* The panel's buttons, and the card's own way to put it away. */}
            {overForGood(task) ? (
              // Over for good: Next task alone, in the accent, which the row leaves to it; past the
              // last task of a page, the way Home.
              <button
                type="button"
                className="nt-card-button"
                data-main
                // The row has no Next task beside it: with no Ask the panel closed gives it the focus.
                {...(silent && overCard ? { ref: call } : {})}
                aria-disabled={pending || module?.nexting === true}
                onClick={() => {
                  if (!pending && module?.nexting !== true) (onward ?? onHome)();
                }}
              >
                {words.text(
                  onward === undefined ? "task.home" : (module?.nextCaption ?? "next.task"),
                )}
              </button>
            ) : acts.hint ? (
              <button type="button" className="nt-card-link" aria-disabled={busy} onClick={hint}>
                {words.text("task.hint")}
              </button>
            ) : null}
            {/* A task solved has "Next task" in the row. */}
            {!overForGood(task) &&
              (acts.next && onward === undefined && module === undefined ? (
                after === undefined ? null : (
                  <button type="button" className="nt-card-button" onClick={() => go(after)}>
                    {words.text("next.task")}
                  </button>
                )
              ) : (
                <button
                  type="button"
                  className="nt-card-button"
                  onClick={() => onKeep(taskId, withoutVerdict)}
                >
                  {words.text(task.verdict.kind === "not-yet" ? "task.try-again" : "common.ok")}
                </button>
              ))}
          </VerdictCard>
        )}
        {missing === undefined ? null : (
          <VerdictCard
            kind="write"
            title={words.text(missingCard.title)}
            line={words.text(missingCard.line)}
          >
            <button type="button" className="nt-card-button" onClick={() => setMissing(undefined)}>
              {words.text("common.ok")}
            </button>
          </VerdictCard>
        )}
        <div ref={row} className="nt-task-row nt-glass">
          {/* Debug's button leaves with Ask, so that its window never opens over the panel. */}
          {open ? null : (
            <>
              <DebugSlot line />
              {silent ? null : (
                <BarButton
                  icon="tutor"
                  caption={words.text("paper.ask")}
                  className="nt-icon-button nt-ask"
                  expanded={false}
                  buttonRef={call}
                  {...(shut ? { disabled: true } : {})}
                  onClick={() => {
                    if (shut) return;
                    setOpen(true);
                    const ask = unasked.current;
                    if (ask?.attemptId !== attemptId) return;
                    // Within the press: the words that come may be said (WebKit).
                    prime();
                    askWords(ask);
                  }}
                />
              )}
            </>
          )}
          {acts.hint ? (
            <HintButton
              parts={{ pending: shut || (busy && (open || !unanswered)), onHint: hint }}
              {...(unanswered ? { buttonRef: call } : {})}
            />
          ) : null}
          {acts.hint || !(open || silent) ? <RowLine /> : null}
          {/* Not disabled while nothing is written: a disabled button would drop the focus.
              None once a tap has answered right, where a tap alone is the answer: nothing is left to check. */}
          {tapDone ? null : (
            <button
              type="button"
              className={onward === undefined ? "nt-check-button" : "nt-row-button"}
              // Over for good, it is no more than a word, in grey.
              data-over={overForGood(task) ? "" : undefined}
              aria-disabled={
                (module === undefined && lacking !== undefined) ||
                pending ||
                shut ||
                overForGood(task)
              }
              {...(lacking === undefined || module !== undefined
                ? {}
                : { "aria-describedby": writeId })}
              onClick={() => check()}
            >
              {words.text("task.check")}
            </button>
          )}
          {/* Its arrow alone, as Ask's icon, where the row does not fit one line with their words. */}
          {rowOnward === undefined ? null : (
            <BarButton
              icon="continue"
              iconLast
              caption={words.text(module?.nextCaption ?? "next.task")}
              // With no Ask and no Hint the panel closed gives the focus to it.
              {...(silent && !acts.hint ? { buttonRef: call } : {})}
              className="nt-check-button nt-row-next"
              disabled={pending || module?.nexting === true}
              onClick={rowOnward}
            />
          )}
        </div>
        {/* After the row, whose place it measures from, so that the row is there when it does. */}
        {module?.options === undefined ? null : (
          <CardRoom
            key={taskId}
            sheet={element}
            row={row}
            cards={optionCards(module.options, words, module.nextCaption ?? "next.task", choosing)}
          />
        )}
      </div>
      {open ? (
        <SolveTutor
          place={tutorAt}
          quota={quota}
          checking={checking}
          closer={closer !== undefined}
          verdict={missing === undefined ? task.verdict : undefined}
          inLesson={inLesson}
          acts={module?.ahead === true ? { ...acts, next: true } : acts}
          profileId={profileId}
          attemptId={attemptId}
          // The rung's words at a line marker stand in its pop-over alone.
          said={marker === undefined ? said : undefined}
          checkSaid={checkSaid}
          adult={adult}
          callGrownUp={callGrownUp}
          wordsWaiting={wordsWaiting}
          wordsNote={marker === undefined ? note : undefined}
          explaining={wording}
          {...(marker !== undefined || said?.reply !== TutorReply.RUNG || onExplain === undefined
            ? {}
            : { onExplain })}
          {...(marker !== undefined || onAskAgain === undefined
            ? {}
            : { onAskAgain, againWaits: !checksPast })}
          {...(marker !== undefined || onMore === undefined ? {} : { onMore })}
          failure={failure}
          nextNote={module?.nextNote}
          readNote={readNote}
          pending={busy}
          onHint={hint}
          onNext={
            module === undefined ? (after === undefined ? undefined : () => go(after)) : onward
          }
          {...(module === undefined
            ? {}
            : {
                module: {
                  ...(hinted === undefined
                    ? {}
                    : {
                        hint: (
                          <Hint
                            hint={hinted}
                            task={module.task}
                            catalog={module.catalog}
                            language={module.language}
                            media={module.media}
                          />
                        ),
                      }),
                  language: wordsLanguage,
                },
              })}
          onClose={close}
          headingRef={heading}
          turns={talks.get(taskId) ?? []}
          unanswered={unanswered}
          asking={asking === taskId}
          askNote={askNote}
          askOff={asking !== undefined || overForGood(task)}
          again={again}
          onAsk={ask}
          onStop={stoppable === taskId ? stop : undefined}
          grown={grown === taskId}
          onGrown={grownMode}
          writing={writing === taskId}
        />
      ) : null}
      {pressed === undefined ||
      marker === undefined ||
      said === undefined ||
      rungShown === undefined ? null : (
        <MarkerHint
          at={pressed}
          sheet={element}
          // A rung past a shorter ladder of a later Check has its last one's words.
          rung={Math.min(said.rung, ladder)}
          of={ladder}
          words={said.text}
          other={said.reply === TutorReply.EXPLAINED_DIFFERENTLY}
          language={wordsLanguage}
          writing={wording}
          note={note}
          onExplain={onExplain}
          {...(onAskAgain === undefined ? {} : { onAskAgain, againWaits: !checksPast })}
          onMore={onMore}
          report={
            <ReportProblem
              key={`${said.reply} ${said.rung} ${said.text}`}
              flag
              profileId={profileId}
              attemptId={attemptId}
              said={said}
              language={wordsLanguage}
              pin={reportPin}
            />
          }
          onClose={() => setPressed(undefined)}
        />
      )}
    </Screen>
  );
}

/** A card's line with the marker's after it, " · " between. */
function withLine<T extends { readonly line: string | undefined; readonly gone?: string }>(
  card: T,
  more: string | undefined,
): T & { readonly tail?: string } {
  if (more === undefined) return card;
  // After an option struck out, the words go on after its chip.
  if (card.gone !== undefined) return { ...card, tail: ` · ${more}` };
  return { ...card, line: card.line === undefined ? more : `${card.line} · ${more}` };
}

/**
 * The work a line marker stands on, of an exported work of a task from paper: its context, and on a
 * task of a module, `strokes`, where the crop of its strokes alone, which the model sees, lies on
 * it — none without strokes. None of another surface.
 */
function markerWorkOf(work: ExportedWork | null, strokes: boolean): MarkerWork | undefined {
  if (work === null || !("statement" in work) || work.statement === undefined) return undefined;
  const at = work.strokesBox;
  if (!strokes) return { context: work.submission };
  return at === undefined ? undefined : { context: work.submission, strokesBox: at };
}

/** A task without its verdict: its card put away, and its ticks and crosses. */
function withoutVerdict(task: BegunTask): BegunTask {
  const { verdict: _, checked: __, ...rest } = task;
  return rest;
}

/**
 * The cards that may stand above the row of a task with options, whose room the tracing paper
 * keeps clear of: "You chose" each option, with Hint and Try again; "Answer removed" with each
 * option struck out, the first wrong tap's; the answers used up, with Next task; and where an
 * option alone is the answer, whose Check asks for one, "Choose an answer first" with the line of `choosing`;
 * on another task, whose Check reads the strokes, a reading gone on to later models with its track,
 * "Read:" each option, no answer or several, and "Write your solution first". A card of an outcome's
 * words is not among them, nor the one of a task taken away, whose options take no tap any more.
 */
function optionCards(
  options: { readonly options: readonly string[]; readonly bound: boolean },
  words: Words,
  next: "next.task" | "lesson.next",
  choosing: "pick" | "choose",
): RoomCard[] {
  const hint = { word: words.text("task.hint"), link: true };
  const again = [hint, { word: words.text("task.try-again") }];
  const ok = [{ word: words.text("common.ok") }];
  const said = (key: "paper.chose" | "task.read"): RoomCard[] =>
    options.options.map((text) => ({
      kind: "not-yet",
      title: words.text("task.not-yet"),
      line: words.text(key, { text }),
      buttons: again,
    }));
  const lastTry: RoomCard[] = [
    ...options.options.map(
      (gone): RoomCard => ({
        kind: "not-yet",
        title: words.text("task.not-yet"),
        line: words.text("task.answer-removed"),
        gone,
        buttons: again,
      }),
    ),
    {
      kind: "used-up",
      title: words.text("task.used-up"),
      line: words.text("task.used-up-line"),
      buttons: [{ word: words.text(next), main: true }],
    },
  ];
  const missing = (kind: keyof typeof MISSING): RoomCard => ({
    kind: "write",
    title: words.text(MISSING[kind].title),
    line: words.text(MISSING[kind].line),
    buttons: ok,
  });
  if (options.bound) return [...said("paper.chose"), ...lastTry, missing(choosing)];
  return [
    ...said("paper.chose"),
    ...lastTry,
    ...said("task.read"),
    {
      kind: "reading",
      title: words.text("task.reading-closer"),
      line: words.text("task.reading-closer-line"),
      models: 3,
      buttons: [],
    },
    ...(["paper.no-answer", "paper.several"] as const).map(
      (key): RoomCard => ({
        kind: "write",
        title: words.text(key),
        line: words.text(`${key}-line`),
        buttons: [hint, ...ok],
      }),
    ),
    missing("write"),
  ];
}
