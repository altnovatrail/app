// The player of a lesson that goes by stages, as the mockup's `signs-*`: the lesson's way, its
// steps over a module's widget and its tasks, stage by stage — Riddle, Key, Fork, On your own,
// Recognize and Box —, on the sheet of handwriting with the tutor's panel beside it; then, straight
// after Box, "Lesson complete" over the whole screen, with no sheet and no panel, the technique rising
// out of the box: no screen of its card between. A step's picture on the tracing paper is app's
// (picture.ts); the widget is the module's, from the widgets' domain, laid by the step's view; who
// takes the pointers is the step's — the sheet while it waits on marks, the widget while it waits on
// a state or a guess. A step is judged on the device at once and nothing of it leaves the device:
// marks by canvas, a state and a fork's pick by the lesson's data. Hint gives the step's leading
// question once, and shows on the widget what its hint names. The strokes stay from step to step
// within a stage, and each stage has its own; but those on the statement's words go as a step
// moves on, the words it expects marked staying under the marker. A task of the stage of practice
// is a task of a module on its own sheet (SelfTask.tsx); one whose task is stopped is gone past as
// the learner comes to it. The run's last step is "lesson done",
// `CompleteLesson`, sent by the main button of Box's last step; a task not ended takes the learner
// to it.
import {
  type EngineChoice,
  RunEndReason,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  CanvasElement,
  HistoryChangeEvent,
  HistoryEvent,
  PaperTask,
  Widget,
  WidgetFailEvent,
  WidgetResume,
  WidgetStateEvent,
} from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { useApi } from "../../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../../api/failure.ts";
import { failureText } from "../../api/words.ts";
import { IconButton } from "../../app/IconButton.tsx";
import { LearnerMenu } from "../../app/LearnerMenu.tsx";
import { isNarrow, useNarrow } from "../../app/narrow.ts";
import { HOME, navigate } from "../../app/router.ts";
import { Screen } from "../../app/Screen.tsx";
import { Loading, Sk } from "../../app/Skeleton.tsx";
import { layoutOf, onWindow } from "../../app/view.ts";
import { useWidgets } from "../../boot/Boot.tsx";
import { usePens } from "../../canvas/pens.ts";
import { useLanguage } from "../../i18n/LanguageContext.tsx";
import type { Key } from "../../i18n/words.ts";
import { useKeyHolder } from "../../ownkey/OwnKeyContext.tsx";
import { usePackages } from "../../packages/PackagesContext.tsx";
import { canvasManifest } from "../../packages/views.ts";
import { type Aside, giveBack, lessSeen, useSizeBack } from "../../paper/aside.ts";
import {
  heldText,
  PAPER_LETTERS,
  statementLetters,
  statementWidth,
  stepLetters,
} from "../../paper/statement.ts";
import { TutorPanel } from "../../solving/TutorPanel.tsx";
import type { Device } from "../../storage/device.ts";
import { LessonEnd, type Opened } from "../Lesson.tsx";
import { LessonNext } from "../LessonNext.tsx";
import { endChoiceOf, moduleOf, type Over, overOf, overSaid, runEndOf } from "../run.ts";
import { ForAdult, WalkEnd } from "./Done.tsx";
import { type StepPicture, stepPicture } from "./picture.ts";
import {
  cardSeen,
  clearCard,
  clearPanel,
  clearTools,
  fitsWhole,
  heightChanged,
  holdPlaque,
  placePlaque,
  type Resized,
  readNew,
  showStatement,
  tellMore,
} from "./plaque.ts";
import { SelfTask } from "./SelfTask.tsx";
import { STAGE_KEYS, StageBar } from "./StageBar.tsx";
import { type Slow, slowWidget } from "./slow.ts";
import {
  CHIPS,
  forkPick,
  guesses,
  guessOf,
  judgedAtMove,
  lessonSeed,
  marksOnWords,
  offersUnsure,
  openingStop,
  optionInHalf,
  optionsInRow,
  type PickWord,
  pairsOf,
  pastStopped,
  picksAtTap,
  pickWords,
  resumeOf,
  type Seen,
  type StepVerdict,
  type Stop,
  seenAfter,
  segmentOf,
  shownStep,
  stageAt,
  stagesOf,
  statementOf,
  stateVerdict,
  stepOf,
  stopsOf,
  UNSURE,
  widgetWaits,
  wordStep,
  wordsGiveWay,
  wordsKept,
  workLaid,
} from "./walk.ts";
import { bundleSrc, type Kind, readKind } from "./widget.ts";

export interface WalkProps {
  readonly profileId: string;
  /** Whether the learner is of the category `adult`. */
  readonly adult: boolean;
  readonly device: Device;
  readonly opened: Opened;
  /** The run ended, by whatever reason. */
  readonly onEnded: (lessonRunId: string) => void;
}

/** What a step came to, as the panel says it. */
interface Verdict {
  readonly kind: "ok" | "no" | "info" | "keep";
  readonly title:
    | "walk.correct"
    | "walk.not-yet"
    | "walk.empty"
    | "walk.untouched"
    | "walk.kept"
    | "walk.fine"
    | "walk.off-words";
  readonly text: string;
  /** Its words are the lesson's, in the module's language. */
  readonly lesson: boolean;
}

/** A step as the learner has left it. */
interface StepState {
  readonly verdict?: Verdict;
  readonly right: boolean;
  /** The wrong mark, state or option picked last is the step's trap: its chip says so. */
  readonly trap: boolean;
  readonly hinted: boolean;
  /** A fork's options picked, and the words of the last. */
  readonly picked: readonly number[];
  readonly said?: string;
  /** The option picked last, where it has a move: the widget lays it, else the step's own view. */
  readonly option?: number;
  /** A guess with no score: what the widget's state says is chosen. */
  readonly pick?: string;
  /** The last check found the sheet unable to judge yet: a single choice's tap then needs Check. */
  readonly unjudged?: boolean;
  /**
   * A press off the words on a step of words: its line stands in the place of a verdict and the
   * step's picture is framed, till the next stroke or Check.
   */
  readonly missed?: boolean;
}

const FRESH: StepState = { right: false, trap: false, hinted: false, picked: [] };

/** A step with the line of a press off the words taken away, and its frame: the step itself else. */
function unmissed(was: StepState): StepState {
  if (was.missed !== true) return was;
  const { verdict: _, ...rest } = was;
  return { ...rest, missed: false };
}

/**
 * A step as a verdict leaves it: empty, with the lesson's words or else `emptyLine`, which counts no
 * mistake — nothing done yet where the step began with work `laid`, as its sheet is not empty —; right, with its praise; or not yet, with its words and whether they are its trap.
 */
function judged(
  before: StepState,
  verdict: StepVerdict,
  praise: string | undefined,
  emptyLine: string,
  laid: boolean,
): StepState {
  const was = { ...before, missed: false };
  if (verdict.verdict === "empty") {
    return {
      ...was,
      trap: false,
      unjudged: false,
      verdict: {
        kind: "info",
        title: laid ? "walk.untouched" : "walk.empty",
        text: verdict.text ?? emptyLine,
        lesson: verdict.text !== undefined,
      },
    };
  }
  if (verdict.verdict === "right") {
    return {
      ...was,
      right: true,
      trap: false,
      unjudged: false,
      verdict: { kind: "ok", title: "walk.correct", text: praise ?? "", lesson: true },
    };
  }
  return {
    ...was,
    right: false,
    trap: verdict.trap,
    unjudged: false,
    verdict: { kind: "no", title: "walk.not-yet", text: verdict.text, lesson: true },
  };
}

/** The role chip's words. */
const ROLE_KEYS = {
  notice: "walk.role.notice",
  try: "walk.role.try",
  conclude: "walk.role.conclude",
  record: "walk.role.record",
} as const satisfies Record<NonNullable<open.WalkthroughStep["role"]>, Key>;

/**
 * The words of the options of balances that are no thing, where the lesson gives none, and of the
 * ways of a line of gears, as the widget labels them.
 */
const PICK_WORD_KEYS = {
  same: "walk.balance.same",
  untold: "walk.balance.untold",
  clockwise: "walk.gears.clockwise",
  anticlockwise: "walk.gears.anticlockwise",
  still: "walk.gears.still",
} as const satisfies Record<PickWord, string>;

/** Whether the lesson waits for a task segment no more: it ended, or its task is stopped. */
const isOver = (over: Over, segment: number): boolean =>
  over.ended.includes(segment) || over.stopped.includes(segment);

type Phase = "walk" | "end";

/** What a learner touches the screen by: from then on the sheet's scroll is theirs. */
const TOUCHES = ["pointerdown", "keydown", "wheel"] as const;
/**
 * How long an opening step's card stands the same before it is laid, ms: its picture and its widget
 * tell their sizes one after the other, and each would move the sheet.
 */
const STANDS = 100;
/** The longest a new sheet's paper is kept out of sight for its widget's size, ms: its skeleton then shows. */
const UNSEEN = 400;

/** How a step's card may be drawn back: by whose its taps are, and by the words of its paper. */
const drawingOf = (step: open.WalkthroughStep | undefined) => ({
  tapped: step?.fork === undefined,
  wordless: statementOf(step) === "" && step?.instruction === undefined,
  letters: statementLetters(statementWidth()),
});

/** The lesson's first card on its way: the shapes of its chip, its statement and its widget. */
function CardLoading() {
  return (
    <Loading className="nt-walk-card">
      <Sk width="5rem" height="1.625rem" radius="0.8125rem" />
      {["94%", "88%", "57%"].map((width) => (
        <Sk key={width} width={width} height="1.125rem" radius="0.3125rem" />
      ))}
      <Sk height="auto" radius="0" className="nt-walk-card-widget" />
    </Loading>
  );
}

export function Walk({ profileId, adult, device, opened, onEnded }: WalkProps) {
  const api = useApi();
  const holder = useKeyHolder();
  const { views, files, checks } = usePackages();
  const { words, language: screenLanguage } = useLanguage();
  const narrow = useNarrow();
  const { lesson, digest, manifest, id, profile, runId } = opened;
  const language = opened.textLanguage;
  const lang = language === undefined ? {} : { lang: language };
  const stops = useMemo(() => stopsOf(lesson), [lesson]);
  const stages = useMemo(() => stagesOf(stops), [stops]);
  const [over, setOver] = useState<Over>(opened.over);
  const [at, setAt] = useState(() =>
    openingStop(
      stops,
      opened.kept?.walk?.stop,
      opened.over,
      opened.openAttempt?.segment,
      (at) => stepOf(lesson, stops[at])?.marks,
    ),
  );
  const [reached, setReached] = useState(at);
  const [phase, setPhase] = useState<Phase>("walk");
  // A run api ended otherwise than passed: its reason, and what the engine chose next.
  const [unusual, setUnusual] = useState<
    { readonly reason: RunEndReason; readonly choice?: EngineChoice } | undefined
  >(undefined);
  const [steps, setSteps] = useState<Readonly<Record<number, StepState>>>({});
  const [seed] = useState(() => lessonSeed());
  const [kinds, setKinds] = useState<Readonly<Record<string, Kind | "failed">>>({});
  const [failed, setFailed] = useState<ReadonlySet<number>>(() => new Set());
  /** The widgets that have been silent, by their segments. */
  const slow = useRef<Map<number, Slow>>(new Map());
  useEffect(() => {
    const { current } = slow;
    return () => {
      for (const one of current.values()) one.end();
      current.clear();
    };
  }, []);
  /** The widget is taken off the sheet for one render, so that the element loads it anew. */
  const [reloads, setReloads] = useState(false);
  useLayoutEffect(() => {
    if (reloads) setReloads(false);
  }, [reloads]);
  /** How many times the learner has asked for the kinds again. */
  const [asks, setAsks] = useState(0);
  const [paper, setPaper] = useState<{ readonly stop: number; readonly paper: PaperTask }>();
  /**
   * A card has stood in sight. Till the lesson's first does, the sheet holds its skeleton: the kind
   * of its widget comes over the network, for as long as that takes.
   */
  const [cardStood, setCardStood] = useState(false);
  const [unsaved, setUnsaved] = useState(profile === undefined || id === undefined);
  const [note, setNote] = useState<string | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  // The catalogs, `read` once their answers have come, either way.
  const [catalogs, setCatalogs] = useState<{
    readonly read?: true;
    readonly classes?: open.Classes;
    readonly techniques?: open.Techniques;
    readonly memo?: open.Memo;
  }>({});
  const sheet = useRef<CanvasElement>(null);
  const pens = usePens();
  const plaque = useRef<HTMLElement>(null);
  const histories = useRef<Partial<Record<string, readonly HistoryEvent[]>>>({});
  /** The widget's state at each step, as the player saw it change. */
  const seen = useRef<Partial<Record<number, Seen>>>({});
  /** What the widget goes on from at each step the learner made moves on, as they left it. */
  const left = useRef<Partial<Record<number, WidgetResume>>>({});
  /**
   * The step come to again whose widget goes on from what the learner left, or begins anew where
   * its own stage was opened over their moves, `laid` once it has the sheet of its own that takes it:
   * a widget reads such a state only as it loads, and one that runs keeps its moves on the same view.
   */
  const [resumed, setResumed] = useState<
    { readonly at: number; readonly resume?: WidgetResume; readonly laid: boolean } | undefined
  >(undefined);
  /**
   * The state the widget that stands reported last, by its version, with the element it came from;
   * none since another widget came. The element keeps a widget given anew in a new object running,
   * so it is the widget the element hosts, not the object given, that tells the state.
   */
  const lastTold = useRef<
    | { readonly from: EventTarget | null; readonly version: number; readonly state: unknown }
    | undefined
  >(undefined);
  const stop: Stop | undefined = stops[at];
  const step = stepOf(lesson, stop);
  const shown = useMemo(() => shownStep(lesson, stops, at), [lesson, stops, at]);
  const stageIndex = stageAt(stages, at);
  const stage = stages[stageIndex];
  const state = steps[at] ?? FRESH;
  const latest = useRef({ at, stop, step, stageKey: stage?.key });
  latest.current = { at, stop, step, stageKey: stage?.key };
  const media = useMemo(() => files.media(digest), [files, digest]);
  const origin = useWidgets();
  const moduleId = manifest?.id ?? (id === undefined ? undefined : moduleOf(id));

  // The kinds of the lesson's widgets, each from the package's device part once.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again as the learner asks.
  useEffect(() => {
    let current = true;
    const names = new Set(
      lesson.segments.flatMap((segment) =>
        segment.interactive === undefined ? [] : [segment.interactive.kind],
      ),
    );
    for (const name of names) {
      readKind(files, digest, name).then(
        (kind) => {
          if (current) setKinds((was) => ({ ...was, [name]: kind }));
        },
        () => {
          if (current) setKinds((was) => ({ ...was, [name]: "failed" }));
        },
      );
    }
    return () => {
      current = false;
    };
  }, [files, digest, lesson, asks]);

  // The class, the techniques and the memo, for the technique's card and the grown-up's; none
  // where the package has none.
  useEffect(() => {
    let current = true;
    void Promise.all([
      views.get(digest, "classes").catch(() => undefined),
      views.get(digest, "techniques").catch(() => undefined),
      views.get(digest, "memo").catch(() => undefined),
    ]).then(([classes, techniques, memo]) => {
      if (!current) return;
      setCatalogs({
        read: true,
        ...(classes === undefined ? {} : { classes: classes.view }),
        ...(techniques === undefined ? {} : { techniques: techniques.view }),
        ...(memo === undefined ? {} : { memo: memo.view }),
      });
    });
    return () => {
      current = false;
    };
  }, [views, digest]);

  // The widget of each segment over one: its bundle, its segment and the lesson's seed.
  const widgets = useMemo(() => {
    const made: Record<number, Widget> = {};
    if (origin === undefined) return made;
    lesson.segments.forEach((segment, i) => {
      const interactive = segment.interactive;
      const kind = interactive === undefined ? undefined : kinds[interactive.kind];
      if (interactive === undefined || kind === undefined || kind === "failed") return;
      made[i + 1] = {
        src: bundleSrc(origin, digest, interactive.kind),
        bundle: kind.bundle,
        segment: segmentOf(interactive),
        seed,
      };
    });
    return made;
  }, [origin, lesson, kinds, digest, seed]);

  const kindName =
    stop?.kind === "step" ? lesson.segments[stop.segment - 1]?.interactive?.kind : undefined;
  const segmentKind = kindName === undefined ? undefined : kinds[kindName];
  const widget = stop?.kind === "step" ? widgets[stop.segment] : undefined;
  const widgetSrc = useRef<string | undefined>(undefined);
  widgetSrc.current = widget?.src;
  // The step's paper comes to the sheet with its widget, once the widget's kind is read: the element
  // fits the two together, and a paper laid alone before would give the widget another width. Till
  // then the sheet keeps the paper it has: the strokes on it stand on no other.
  const kindAwaited = kindName !== undefined && segmentKind === undefined;
  // The widget cannot serve the step — its kind unread, or it failed — and, as `down` says, the
  // step needs it: it waits on the widget, or its marks name a part of it.
  const broken = stop?.kind === "step" && (segmentKind === "failed" || failed.has(stop.segment));
  const down =
    stop?.kind === "step" &&
    step !== undefined &&
    (origin === undefined || broken) &&
    (widgetWaits(step) || (step.marks !== undefined && !marksOnWords(step)));

  // Each stage has its own strokes: a new stage gives the sheet the ones it left there. A stage
  // opened from the stages' pop-over opens afresh, at its first step with none of its marks: its
  // steps expect the marks of their earlier steps of the stage again, and a mark that stays from a
  // pass before is fixed, takes no tap, and is no mark of the first step's own.
  const stageKey = stage?.key;
  const [afresh, setAfresh] = useState(0);
  /** Which sheet it is, one after another. */
  const [nth, setNth] = useState(0);
  // Another sheet of the same stage has the strokes made on the one before too.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a stage opened afresh gives a new, empty history, and another sheet the one kept by then.
  const history = useMemo(
    () => (stageKey === undefined ? [] : (histories.current[stageKey] ?? [])),
    [stageKey, afresh, nth],
  );

  /** The state of the lesson on the device, written as the learner gets further. */
  const persist = useCallback(
    (to: number) => {
      if (profile === undefined || id === undefined) {
        setUnsaved(true);
        return;
      }
      const segment = stops[to]?.segment ?? 1;
      void profile
        .saveLesson({
          lessonId: id,
          digest,
          passageId: runId,
          view: lesson,
          place: segment,
          demo: {},
          walk: { stop: to },
        })
        .then((saved) => {
          if (saved === "unsaved") setUnsaved(true);
        });
    },
    [profile, id, digest, runId, lesson, stops],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as the lesson opens.
  useEffect(() => {
    persist(at);
  }, []);

  const change = useCallback((place: number, next: (was: StepState) => StepState) => {
    // A step left as it was changes nothing, and draws nothing again.
    setSteps((was) => {
      const old = was[place] ?? FRESH;
      const now = next(old);
      return now === old ? was : { ...was, [place]: now };
    });
  }, []);

  /**
   * What a hint showed goes: the widget's highlights, with their tag, and its showings, by the
   * shell's handle `clear`. A highlight holds while its part does not change, so it would stay on a
   * step judged right, and on the next where its view is the same.
   */
  const unhint = useCallback(() => {
    const kind = segmentKind;
    if (kind === undefined || kind === "failed" || !kind.show.has("clear")) return;
    try {
      sheet.current?.showHint({ handle: "clear", arguments: {} }).catch(() => {});
    } catch {
      // The element holds no widget to call now: nothing of the hint stands on it.
    }
  }, [segmentKind]);

  // Once right, the hint has done its work: what it pointed at is no longer the question.
  useEffect(() => {
    if (state.right && state.hinted) unhint();
  }, [state.right, state.hinted, unhint]);

  const go = useCallback(
    (to: number) => {
      // A step left unright — a guess, or a stage opened afresh — takes no verdict that clears it.
      if (state.hinted && !state.right) unhint();
      setNote(undefined);
      setFailure(undefined);
      setPhase("walk");
      setAt(to);
      const resume = left.current[to];
      setResumed(resume === undefined ? undefined : { at: to, resume, laid: false });
      if (to > reached) {
        setReached(to);
        persist(to);
      }
    },
    [reached, persist, state, unhint],
  );

  /** The run ended: its state goes, and the end is shown. */
  const finish = useCallback(
    async (reason: RunEndReason, choice?: EngineChoice) => {
      if (id !== undefined) await profile?.lessonEnded(id).catch(() => {});
      onEnded(runId);
      if (reason === RunEndReason.UNCHECKED) void checks.check();
      if (reason === RunEndReason.PASSED) setPhase("end");
      else setUnusual({ reason, ...(choice === undefined ? {} : { choice }) });
    },
    [id, profile, onEnded, runId, checks],
  );

  /** The task segments that are over, as api says, and the first task still to do, if any. */
  const learn = useCallback(
    (now: Over) => {
      setOver(now);
      return stops.findIndex((each) => each.kind === "task" && !isOver(now, each.segment));
    },
    [stops],
  );

  /**
   * The task segments that are over, as api says now; "gone" when the run has ended, which the end
   * shows; none when the run could not be read.
   */
  const overNow = useCallback(async (): Promise<Over | "gone" | undefined> => {
    try {
      const run = (
        await api.learning.getLessonRun({
          profileId,
          lessonRunId: runId,
          screenLanguage,
          ...holder.routeFields(profileId),
        })
      ).run;
      return run === undefined ? undefined : overOf(run);
    } catch (reason) {
      const runEnd = runEndOf(parseFailure(reason));
      if (runEnd === undefined) return undefined;
      void finish(runEnd, endChoiceOf(parseFailure(reason)));
      return "gone";
    }
  }, [api, holder, profileId, runId, screenLanguage, finish]);

  const complete = useCallback(() => {
    setPending(true);
    setFailure(undefined);
    void api.learning
      .completeLesson({ profileId, lessonRunId: runId, ...holder.routeFields(profileId) })
      .then(
        (answer) => void finish(answer.end?.reason ?? RunEndReason.PASSED, answer.end?.choice),
        async (reason: unknown) => {
          const found = parseFailure(reason);
          const runEnd = runEndOf(found);
          const said = overSaid(found);
          if (runEnd !== undefined) void finish(runEnd, endChoiceOf(found));
          else if (said === undefined) setFailure(found);
          else {
            // A refusal that names no segment: the run, read again, says which are over.
            const now = said === "unsaid" ? await overNow() : said;
            if (now === "gone") return;
            if (now === undefined) {
              setFailure(found);
              return;
            }
            const open = learn(now);
            if (open >= 0) {
              go(open);
              setNote(words.text("lesson.task-left"));
            } else setFailure(found);
          }
        },
      )
      .finally(() => setPending(false));
  }, [api, holder, profileId, runId, finish, learn, go, words, overNow]);

  /** The acts of the learner's the lesson has answered, by a verdict or by a scene played. */
  const [answers, setAnswers] = useState(0);
  const answer = useCallback(() => setAnswers((n) => n + 1), []);

  /** On to a stop, past the tasks that are stopped; past the last one, "lesson done". */
  const onTo = useCallback(
    (to: number, stopped: readonly number[]) => {
      const past = pastStopped(stops, to, stopped);
      if (past < stops.length) go(past);
      else complete();
    },
    [stops, go, complete],
  );

  /** On from the stop shown, `stopped` as api said last. */
  const next = useCallback(
    (stopped: readonly number[]) => {
      // The step moves on: the words it expects marked stay under the marker, every stroke on the
      // statement leaves it, so that the next step's question reads clean, and the cards it tapped
      // out stay out, taking no tap on the next; the history keeps all of it.
      const element = sheet.current;
      if (phase === "walk" && step !== undefined && element !== null && paper?.stop === at) {
        try {
          element.keepStep(wordsKept(step));
        } catch {
          // The element holds no step of a lesson now: the strokes stay, and the way goes on.
        }
      }
      onTo(at + 1, stopped);
    },
    [phase, at, onTo, step, paper],
  );

  /** A task of the stage of practice done, or taken away: what is over, as api says, and on. */
  const taskDone = useCallback(async () => {
    const now = await overNow();
    if (now === "gone") return;
    if (now !== undefined) learn(now);
    next((now ?? over).stopped);
  }, [overNow, learn, next, over]);

  /**
   * A task of the stage of practice is not to be begun, as api says with the task segments that are
   * over: one that ended elsewhere, as on another device, says it is over, with the way on; one whose
   * task is stopped the lesson goes past; else it goes to the first task still to do, one before a
   * stopped task too. It stays where the run could not be read, or stands here; and on a task begun
   * `again` that is stopped, whose screen, before the learner with their work, says so itself.
   */
  const taskUnavailable = useCallback(
    async (said: Over | "unsaid", again: boolean): Promise<"stopped" | undefined> => {
      const now = said === "unsaid" ? await overNow() : said;
      if (now === "gone" || now === undefined) return undefined;
      const here = stops[at]?.segment;
      if (again && here !== undefined && now.stopped.includes(here)) return "stopped";
      const open = learn(now);
      if (here === undefined || now.ended.includes(here)) return undefined;
      const before = open >= 0 && open < at;
      if (now.stopped.includes(here) && !before) onTo(at + 1, now.stopped);
      else if (open >= 0 && open !== at) go(open);
      return undefined;
    },
    [overNow, learn, stops, at, go, onTo],
  );

  const check = useCallback(() => {
    if (step?.state !== undefined) {
      // No change seen on this step: the widget stands as the step began, on the state told last.
      const last = lastTold.current;
      const start =
        last !== undefined && last.from === sheet.current
          ? { opened: { state: last.state }, net: 0 }
          : { net: 0 };
      const sight = seen.current[at] ?? start;
      const told = stateVerdict(step.state, sight);
      // A widget tells no state before its first change: on a segment's first step, untouched, the
      // state its view laid is unknown, and so are the lesson's words for it; the step's
      // instruction says what to change.
      const verdict =
        told.verdict === "empty" &&
        told.text === undefined &&
        sight.opened === undefined &&
        step.instruction !== undefined
          ? { verdict: "empty" as const, text: step.instruction }
          : told;
      const line = words.text("walk.empty-state-line");
      change(at, (was) => judged(was, verdict, step.praise, line, workLaid(step)));
      answer();
      return;
    }
    const element = sheet.current;
    if (element === null || step?.marks === undefined) return;
    const unjudged = () => change(at, (was) => ({ ...unmissed(was), unjudged: true }));
    if (paper?.stop !== at) return unjudged();
    let verdict: ReturnType<CanvasElement["checkMarks"]>;
    try {
      verdict = element.checkMarks(step.marks);
    } catch {
      // The widget is not ready or its parts still move: the check waits for it.
      return unjudged();
    }
    // The pen's strokes on the parts are scratch on every step: the pen marks words, a tap parts.
    const { tap } = step.marks;
    const line = words.text(
      tap === undefined
        ? "walk.empty-line"
        : tap === "tick"
          ? "walk.empty-tick-line"
          : "walk.empty-tap-line",
    );
    change(at, (was) => judged(was, verdict, step.praise, line, workLaid(step)));
    answer();
  }, [step, paper, at, change, words, answer]);

  const hint = useCallback(() => {
    if (step === undefined) return;
    change(at, (was) => ({ ...was, hinted: true }));
    const call = step.hint;
    const kind = segmentKind;
    if (call === undefined || kind === undefined || kind === "failed") return;
    if (!kind.show.has(call.handle)) return;
    const args =
      typeof call.arguments === "object" && call.arguments !== null
        ? (call.arguments as Readonly<Record<string, unknown>>)
        : {};
    sheet.current?.showHint({ handle: call.handle, arguments: args }).catch(() => {});
  }, [step, at, change, segmentKind]);

  /** What a guess of "Not sure yet" is told. */
  const fine = useMemo<Verdict>(
    () => ({ kind: "keep", title: "walk.fine", text: words.text("walk.fine-line"), lesson: false }),
    [words],
  );

  /**
   * "Not sure yet" by app's button: the guess chooses nothing, whatever the widget shows. It stays
   * pressed, as a fork's choice does, until a tap on the widget chooses a guess: let go, it would
   * leave a card the widget still holds with no guess.
   */
  const pickUnsure = useCallback(() => {
    change(at, (was) => ({ ...was, pick: UNSURE, verdict: fine }));
  }, [at, change, fine]);

  /**
   * A press off the words on a step of words: app's line in the place of a verdict, and of its
   * trap, and the step's picture framed, till the next stroke or Check. No verdict, no mistake
   * counted, no ring.
   */
  const offWords = useCallback(() => {
    change(at, (was) =>
      was.right
        ? was
        : {
            ...was,
            missed: true,
            trap: false,
            verdict: {
              kind: "keep",
              title: "walk.off-words",
              text: words.text("walk.off-words-line"),
              lesson: false,
            },
          },
    );
  }, [at, change, words]);

  const pickOption = useCallback(
    (option: number) => {
      const fork = step?.fork;
      if (fork === undefined) return;
      const praise = step?.praise;
      const chosen = fork.options[option];
      if (chosen?.move !== undefined && !state.right) answer();
      change(at, (was) => {
        if (was.right) return was;
        // The scene and the words are the last pick's alone: what an earlier option left of either
        // would contradict the other.
        const { option: _, said: __, ...rest } = was;
        const picked = forkPick(fork, was.picked, option);
        // The pick that ends a fork of all says the step's praise, as the right ones may be picked
        // in any order and an option's words can say only what it is, not that it was the last.
        const said =
          picked.done && fork.pick === "all" && praise !== undefined ? praise : chosen?.feedback;
        // A trap's pick lights the chip alone: the fork still counts it for nothing.
        return {
          ...rest,
          picked: picked.picked,
          right: picked.done,
          trap: chosen?.trap === true,
          ...(said === undefined ? {} : { said }),
          ...(chosen?.move === undefined ? {} : { option }),
        };
      });
    },
    [step, at, change, state.right, answer],
  );

  const onWidgetState = useCallback(
    (event: WidgetStateEvent) => {
      const { at: place, stop: stopNow, step: now, stageKey: stageNow } = latest.current;
      const { state: told, event: made, version } = event.detail;
      // The state told just before this one, from the same widget, is the one the step began on
      // where this is the first change the step sees.
      const from = event.target;
      const last = lastTold.current;
      const before =
        last !== undefined && last.from === from && last.version === version - 1
          ? { state: last.state }
          : undefined;
      lastTold.current = { from, version, state: told };
      const sight = seenAfter(seen.current[place], made, told, before);
      seen.current[place] = sight;
      if (stopNow?.kind === "step") {
        const view = sheet.current?.widgetView ?? { step: stopNow.step };
        left.current[place] = resumeOf(sight, version, view);
      }
      if (now === undefined || made.by !== "learner") return;
      // A tap on the widget's own frame is no event of this window.
      if (laying.current !== undefined) laying.current.touched = true;
      if (now.state !== undefined) {
        if (!judgedAtMove(now, stageNow)) {
          // A move after Check: its verdict no longer holds, and Check judges the new state.
          change(place, ({ verdict: _, ...was }) => ({ ...was, right: false, trap: false }));
          return;
        }
        const verdict = stateVerdict(now.state, sight);
        change(place, (was) => {
          if (verdict.verdict !== "empty") return judged(was, verdict, now.praise, "", false);
          // The card let go: nothing is chosen, and nothing is judged.
          const { verdict: _, ...rest } = was;
          return { ...rest, right: false, trap: false };
        });
        if (verdict.verdict !== "empty") answer();
      } else if (widgetWaits(now)) {
        const interactive =
          stopNow?.kind === "step" ? lesson.segments[stopNow.segment - 1]?.interactive : undefined;
        const scene = interactive?.scenes[now.view.scene]?.scene;
        const move = "move" in made ? made.move : undefined;
        change(place, (was) => {
          const pick = guessOf(told, move, scene, was.pick);
          if (pick === undefined) {
            const { pick: _, verdict: __, ...rest } = was;
            return rest;
          }
          const chosen =
            pick === UNSURE
              ? undefined
              : pickWords(interactive, now, pick, (word) => words.text(PICK_WORD_KEYS[word]));
          return {
            ...was,
            pick,
            verdict:
              pick === UNSURE
                ? fine
                : {
                    kind: "keep",
                    title: "walk.kept",
                    text:
                      chosen === undefined
                        ? words.text("walk.kept-unnamed-line")
                        : words.text("walk.kept-line", { pick: chosen }),
                    lesson: false,
                  },
          };
        });
      }
    },
    [change, words, lesson, fine, answer],
  );

  const onWidgetFail = useCallback(({ detail }: WidgetFailEvent) => {
    const now = latest.current.stop;
    if (now?.kind !== "step") return;
    const { segment } = now;
    // Silent so long, it may only be slow, as at the first load on a busy device.
    const src = widgetSrc.current;
    if (detail.code === "silent" && src !== undefined && navigator.onLine) {
      const known = slow.current.get(segment);
      const one = known ?? slowWidget(src);
      slow.current.set(segment, one);
      if (known === undefined || one.again()) {
        setReloads(true);
        return;
      }
    }
    setFailed((was) => new Set([...was, segment]));
  }, []);
  /** Loads anew the widget of the step that has none. */
  const loadAgain = () => {
    if (stop?.kind !== "step") return;
    const { segment } = stop;
    setFailed((was) => new Set([...was].filter((one) => one !== segment)));
    slow.current.get(segment)?.asked();
    // On a step that does not wait for it, the widget that failed is on the sheet still.
    setReloads(true);
    if (segmentKind !== "failed") return;
    setKinds((was) =>
      Object.fromEntries(Object.entries(was).filter(([, kind]) => kind !== "failed")),
    );
    setAsks((n) => n + 1);
  };

  const onHistory = useCallback(
    (event: HistoryChangeEvent) => {
      const element = sheet.current;
      if (element !== null && stageKey !== undefined) {
        histories.current[stageKey] = element.history;
      }
      // The next stroke takes the line of a press off the words away, with its frame.
      if (event.detail.events.some((each) => each.kind === "write")) change(at, unmissed);
      // A single choice is judged at the tap that rings a part, as Check judges another step.
      if (picksAtTap(step) && event.detail.events.some((each) => each.kind === "mark" && each.on)) {
        check();
      }
    },
    [stageKey, step, check, change, at],
  );

  const leave = useCallback(() => navigate(HOME), []);
  // The tutor's plaque is placed anew after each render, as what it says may have changed, before
  // it is painted; and in the next frame as the window, the sheet's scroll, the paper, the widget's
  // panel or the plaque itself change — the element tells of none but the paper's place, and
  // placing it at once as it resizes would resize it again within the observer's own round.
  // As a step opens its card is stood whole over the plaque, drawn back if it must be, once its
  // parts have stood the same a while, and again as a plaque in the middle grows or an act is
  // answered; what follows is for a card that needs none of it. A change of height of the panel or
  // the plaque at its width also scrolls the sheet so that the panel clears the plaque, or, beside it, a change of the panel's alone so that it clears the window's foot; a
  // scroll, the window or a zoom does not. But a step whose statement or stage is new, the learner
  // has not read: the sheet keeps the top of its paper in sight as its parts are laid, till the
  // learner's first touch. The next step on that statement brings the panel into sight, wider than a
  // phone though the panel's height stays the same; and so does, at every width, each act of the
  // learner's that is answered — a fork's choice that plays its scene, a verdict —, as what answers it
  // is drawn on the panel: once an act, and not past a scroll of theirs since.
  useLayoutEffect(() => {
    const tutor = plaque.current;
    if (tutor === null) return;
    placePlaque(tutor, sheet.current);
    // Held at once over the card as it stands: the next round comes after the browser has painted, and
    // a tall answer or a fork's options would flash at their full height till then.
    if (!onSheet) return;
    if (holdPlaque(tutor, sheet.current, whole.current?.room, drawingOf(shown))) {
      placePlaque(tutor, sheet.current);
    }
  });
  const onSheet = phase === "walk" && stop?.kind === "step";
  /** The step as the sheet's scroll sees it, and the statement the sheet showed last. */
  const laying = useRef<
    | {
        readonly at: number;
        readonly statement: string;
        /** The stage as it was opened: one opened afresh is new again. */
        readonly stage: string;
        /** Its statement or its stage is new. */
        readonly unread: boolean;
        touched: boolean;
        /** Its picture is on the paper: till then the sheet shows the step before. */
        drawn: boolean;
        /** It is read and marked on its statement: only a new height of its panel scrolls it, no answer. */
        readonly onWords: boolean;
        /** The step itself, for how its card may be drawn back. */
        readonly shown: open.WalkthroughStep | undefined;
      }
    | undefined
  >(undefined);
  /** The sheet a round has made room on for the whole card, and that room. */
  const whole = useRef<{ readonly element: CanvasElement; readonly room: Aside } | undefined>(
    undefined,
  );
  /**
   * The sheet whose paper a round has held where it lay, its element laying it by itself no more, and
   * the stage and the widget it was held on.
   */
  const held = useRef<{ readonly element: CanvasElement; readonly on: string } | undefined>(
    undefined,
  );
  /** The step's stage and its widget, which one sheet is laid for. */
  const on = `${stageKey} ${stop?.segment}`;
  // The paper held for another stage or widget would keep its place and its size: the step gets a
  // sheet of its own as its picture is drawn, and its widget is laid on that one alone.
  // So does a step come to again, whose widget loads anew from what the learner left on it.
  const returns = resumed?.at === at && !resumed.laid;
  const turns =
    returns ||
    (held.current !== undefined &&
      held.current.element === sheet.current &&
      held.current.on !== on);
  /** The same of the step whose paper the sheet was given last. */
  const laidOn = useRef(on);
  const giveWhole = useCallback(() => {
    if (whole.current !== undefined) {
      giveBack(whole.current.element, whole.current.room, true);
      clearTools(whole.current.element, false);
    }
    whole.current = undefined;
  }, []);
  /** Asks for a round of the plaque and the scroll in the next frame. */
  const round = useRef<(() => void) | undefined>(undefined);
  /** Takes the card of the sheet out of sight till another widget is laid on it. */
  const cover = useRef<(() => void) | undefined>(undefined);
  /** Asks for such a round for an act just answered. */
  const answerRound = useRef<(() => void) | undefined>(undefined);
  /** Asks for one in a window turned, whose paper lies where it lay; `room`: its room is given back. */
  const turnedRound = useRef<((room?: boolean) => void) | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each sheet has parts of its own to watch.
  useEffect(() => {
    if (!onSheet) return;
    const element = sheet.current;
    const root = element?.shadowRoot;
    let frame = 0;
    let relaid = false;
    // It was laid anew before the learner's first touch.
    let opens = false;
    // The window was turned: the card is laid as one that opens, whatever the learner has done on it, but
    // where they see as much of it as before, with no room of its own given back.
    let stays = false;
    let gave = false;
    // Whether the learner has scrolled the card since it was laid, and how much of it they had in sight,
    // now and in the window turned last.
    let strayed = false;
    let seenLast = 0;
    let turn: { readonly wide: number; readonly seen: number } | undefined;
    // The frames till the element has laid its parts by a round's own scroll, or by a new place of its
    // paper: it does so in the frame of the event, after this round's, and a few frames are enough
    // for an event never sent.
    let lag = 0;
    let resized = false;
    // When the card of a step that opens has stood the same long enough to be laid, and that it has.
    let stands = 0;
    let waited = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let panelResized = false;
    let answered = false;
    // Where the sheet stood as the learner last pressed: their act, once it is answered.
    let stood = 0;
    const seen = new WeakMap<Element, Resized["contentRect"]>();
    const seenPanel = new WeakMap<Element, Resized["contentRect"]>();
    const panel = root?.querySelector(".widget-panel");
    const scrolledTo = () => root?.querySelector(".viewport")?.scrollTop ?? 0;
    // A new sheet, or one another widget comes to, shows its paper once its card is laid by the size
    // the widget said, so that it stands in its place at once.
    const unseen = () => element?.hasAttribute("paper-hidden") === true;
    const show = () => {
      element?.removeAttribute("paper-hidden");
      setCardStood(true);
    };
    const loads = () => element?.widgetStatus === "loading";
    let late: ReturnType<typeof setTimeout> | undefined;
    let told = false;
    let ready = false;
    const settle = () => {
      if (plaque.current !== null) {
        placePlaque(plaque.current, sheet.current);
        if (lag > 0) {
          lag -= 1;
          again();
          return;
        }
        if (ready) show();
        const now = laying.current;
        if (unseen() && !told && now?.drawn && !loads()) {
          // The element lays the paper by that size in the next frame.
          told = true;
          lag = 1;
          again();
          return;
        }
        // A touch that comes before the opening card is laid does not leave it as it came, unless it
        // has scrolled the sheet.
        const settles =
          now !== undefined &&
          !answered &&
          (!now.touched || stays || (opens && Math.abs(scrolledTo() - stood) <= 1));
        if (settles && relaid && waited !== stands) {
          if (now.drawn) {
            timer = setTimeout(() => {
              waited = stands;
              settle();
            }, stands - performance.now());
          }
          return;
        }
        const element = sheet.current;
        const asItWas =
          stays &&
          strayed &&
          !gave &&
          !lessSeen(cardSeen(plaque.current, element), turn?.seen ?? seenLast);
        const settling = settles && !asItWas;
        if (settling) strayed = false;
        // The element may lay the step's paper anew where the sheet stands, its panel as tall.
        const laid = settling && relaid && !now.onWords && !isNarrow();
        let scrolled = false;
        const { unread = false } = now ?? {};
        const was = whole.current?.room;
        const words = drawingOf(now?.shown);
        if (holdPlaque(plaque.current, element, was, words)) {
          placePlaque(plaque.current, element);
        }
        const room =
          (settling ? relaid : resized || answered) && element !== null
            ? clearCard(plaque.current, element, {
                was,
                ...words,
                opening: settling,
                answered,
                unread,
              })
            : undefined;
        if (room !== undefined && element !== null) {
          whole.current = { element, room };
          held.current = { element, on: laidOn.current };
          scrolled = !settling || was?.to.zoom !== room.to.zoom || was?.to.top !== room.to.top;
        } else if (settling && (unread || fitsWhole(plaque.current, element))) {
          if (relaid) scrolled = showStatement(plaque.current, element);
        } else if (resized || laid || answered) {
          const changed = panelResized || laid || answered;
          scrolled = clearPanel(plaque.current, element, changed, settling, words.tapped, answered);
        }
        if (!scrolled) seenLast = cardSeen(plaque.current, element);
        if (scrolled) lag = 4;
        // Where its parts are drawn already: a round of a new zoom is measured by the next.
        // One the learner has zoomed since is theirs, and has its tools.
        else if (whole.current !== undefined) {
          const { element, room } = whole.current;
          clearTools(element, element.zoom === room.to.zoom);
        }
        if (unseen() && now?.drawn) {
          if (told && !scrolled) show();
          else {
            ready = told;
            again();
          }
        }
      }
      relaid = false;
      stays = false;
      gave = false;
      opens = false;
      resized = false;
      panelResized = false;
      answered = false;
    };
    // Between two frames, so that the element draws its parts by a new zoom and its scroll in one:
    // asked within a frame, it would draw the zoom in it and the scroll in the next.
    const again = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        timer = setTimeout(settle);
      });
    };
    const moved = () => {
      relaid = true;
      if (laying.current?.touched === false) opens = true;
      // Out of sight, with both sizes told, there is nothing more to wait for.
      stands = performance.now() + (told && unseen() ? 0 : STANDS);
      again();
    };
    const replaced = () => {
      lag = Math.max(lag, 1);
      moved();
    };
    turnedRound.current = (room = false) => {
      stays = true;
      gave ||= room;
      const [wide] = layoutOf();
      if (turn?.wide !== wide) turn = { wide, seen: seenLast };
      replaced();
    };
    const onScroll = () => {
      if (lag > 0) lag = 1;
      // No scroll of a round's own: the learner's, which an answer leaves as it is. Within a pixel,
      // as a browser keeps a scroll to its own fraction.
      else if (Math.abs(scrolledTo() - stood) > 1) {
        answered = false;
        strayed = true;
      }
      // One they made before the act, told of only after it, as where frames come late: the answer
      // stands, and is measured once the element has laid its parts by that scroll.
      else if (answered) lag = 1;
      again();
    };
    const wait = () => {
      if (unseen()) late ??= setTimeout(show, UNSEEN);
    };
    round.current = () => {
      wait();
      moved();
    };
    cover.current = () => {
      element?.toggleAttribute("paper-hidden", true);
      clearTimeout(late);
      late = undefined;
      told = false;
      ready = false;
      wait();
    };
    answerRound.current = () => {
      if (laying.current === undefined || laying.current.onWords) return;
      laying.current.touched = true;
      answered = true;
      again();
    };
    const touch = () => {
      stood = scrolledTo();
      turn = undefined;
      if (laying.current !== undefined) laying.current.touched = true;
    };
    const observer = new ResizeObserver((entries) => {
      const parts = [panel, plaque.current].filter((part) => part instanceof Element);
      if (heightChanged(entries, parts, seen)) resized = true;
      if (panel instanceof Element && heightChanged(entries, [panel], seenPanel))
        panelResized = true;
      moved();
    });
    const papers = [".tracing-frame", ".tracing-cover"].map((part) => root?.querySelector(part));
    for (const part of [panel, ...papers, plaque.current]) {
      if (part !== null && part !== undefined) observer.observe(part);
    }
    addEventListener("resize", again);
    element?.addEventListener("tracingchange", replaced);
    root?.addEventListener("scroll", onScroll, { capture: true, passive: true });
    for (const kind of TOUCHES) addEventListener(kind, touch, { capture: true, passive: true });
    const tutor = plaque.current;
    const onRead = () => {
      if (tutor !== null) tellMore(tutor);
    };
    tutor?.addEventListener("scroll", onRead, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      clearTimeout(late);
      cancelAnimationFrame(frame);
      round.current = undefined;
      cover.current = undefined;
      answerRound.current = undefined;
      turnedRound.current = undefined;
      for (const kind of TOUCHES) removeEventListener(kind, touch, { capture: true });
      observer.disconnect();
      removeEventListener("resize", again);
      element?.removeEventListener("tracingchange", replaced);
      root?.removeEventListener("scroll", onScroll, { capture: true });
      tutor?.removeEventListener("scroll", onRead, { capture: true });
    };
  }, [onSheet, nth]);
  // Another step on the sheet: its statement is new unless it is the one shown last, as a step with none
  // of its own keeps it.
  const onWords = step !== undefined && marksOnWords(step);
  const opening = `${stageKey} ${afresh}`;
  useLayoutEffect(() => {
    if (!onSheet) {
      laying.current = undefined;
      return;
    }
    const last = laying.current;
    if (last?.at === at && last.stage === opening) return;
    const own = statementOf(shown);
    const unread = own !== "" && (opening !== last?.stage || own !== last.statement);
    laying.current = {
      at,
      statement: own === "" ? (last?.statement ?? "") : own,
      stage: opening,
      unread,
      touched: false,
      drawn: false,
      onWords,
      shown,
    };
  }, [onSheet, at, shown, onWords, opening]);
  // The widget stands under the step's paper, once it is drawn, where the widget serves the step.
  const laid =
    paper !== undefined && !turns && widget !== undefined && !down && stop?.kind === "step";
  // The state to go on from makes it no other widget: one that runs already keeps running.
  const hosted = useMemo(
    () =>
      widget !== undefined && resumed?.at === at && resumed.resume !== undefined
        ? { ...widget, resume: resumed.resume }
        : widget,
    [widget, resumed, at],
  );
  // Another widget, or none, on the paper: the state the last one told is not the new one's. A
  // widget is told from another by its segment, bundle and seed, not by the object that gives it.
  const standing = laid ? `${stop.segment} ${widget.src} ${widget.seed}` : undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the widget that stands changes with it.
  useEffect(() => {
    // One that goes on from a state tells it no more: it is the state the next step may begin on.
    const resume = standing === undefined ? undefined : hosted?.resume;
    lastTold.current =
      resume === undefined
        ? undefined
        : { from: sheet.current, version: resume.version, state: resume.state };
  }, [standing]);
  // Before the browser paints the new widget's panel under the paper of the step before.
  useLayoutEffect(() => {
    if (standing !== undefined) cover.current?.();
  }, [standing]);
  // The next step of the same widget keeps the room till its own card is laid, so that the sheet
  // moves once; but a sheet the learner has zoomed since is theirs, and the step's room begins there.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each step looks at the sheet it is given.
  useLayoutEffect(() => {
    if (whole.current?.element.zoom !== whole.current?.room.to.zoom) giveWhole();
  }, [at, opening, giveWhole]);
  // Another widget or a task has the sheet at the learner's zoom before it is laid by it: the zoom is
  // the page's, and a widget keeps the width it is first placed at. So has a window of another width,
  // which lays the paper anew; one of another height alone, as a phone's browser folds its bars, lays
  // none.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each widget gives back what it was given.
  useLayoutEffect(() => {
    let [width] = layoutOf();
    const turned = () => {
      const [now] = layoutOf();
      if (now !== width) {
        const room = whole.current !== undefined;
        giveWhole();
        turnedRound.current?.(room);
      }
      width = now;
    };
    const off = onWindow(turned);
    return () => {
      off();
      giveWhole();
    };
  }, [onSheet, standing, giveWhole]);
  // After the room above is given back: each sheet of the walk is one of its own.
  useSizeBack(sheet, onSheet ? `${nth}` : undefined, {
    onHeld: (turned) => {
      if (turned) turnedRound.current?.();
    },
  });
  // The step's picture, as tall as its stage's tallest, whatever words the step has of its own: the
  // strokes and the marks on the widget's parts stand on the paper from step to step, and do not move
  // with the panel under it. The paper shown stays till the picture is drawn, and where it could not
  // be. It is asked for before the screen is painted and comes in the same task, so that the step's
  // words, its paper and a sheet of its own are one change to the eye.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the sheet is the step's, by its place.
  useLayoutEffect(() => {
    if (phase !== "walk" || stop?.kind !== "step" || shown === undefined || stage === undefined) {
      return;
    }
    if (kindAwaited) return;
    let current = true;
    const own = stops.flatMap((each, i) =>
      i >= stage.first && i <= stage.last && each.kind === "step" && each.segment === stop.segment
        ? [stepOf(lesson, each)].filter((found) => found !== undefined)
        : [],
    );
    const lay = (picture?: StepPicture) => {
      if (!current) return;
      const old = sheet.current;
      const another =
        old !== null && (returns || (held.current?.element === old && held.current.on !== on));
      if (another) {
        held.current = undefined;
        // The zoom is the page's: the new sheet is laid by the learner's.
        giveWhole();
      }
      laidOn.current = on;
      flushSync(() => {
        if (picture !== undefined) {
          const { statement, words: places } = picture;
          setPaper({ stop: at, paper: { statement, source: "lesson", words: places } });
        }
        if (another) setNth((was) => was + 1);
        if (returns) setResumed({ ...resumed, laid: true });
      });
      // Its picture failed: nothing is waited for.
      if (picture === undefined) {
        sheet.current?.removeAttribute("paper-hidden");
        setCardStood(true);
      }
      if (!another || sheet.current === null) return;
      // The learner's, which no property of app's holds: the new sheet goes on with them.
      sheet.current.tool = old.tool;
      sheet.current.grid = old.grid;
    };
    void stepPicture(shown, own, {
      text: words.text(STAGE_KEYS[stage.key]),
      colours: CHIPS[stage.key],
    }).then(lay, () => lay());
    return () => {
      current = false;
    };
  }, [phase, at, afresh, stop, shown, stage, stops, lesson, words, kindAwaited]);
  // The step's picture on the sheet, which may resize nothing.
  const drawn = paper?.stop === at;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each step drawn asks for its round.
  useEffect(() => {
    if (!onSheet || !drawn) return;
    if (laying.current !== undefined) laying.current.drawn = true;
    round.current?.();
  }, [onSheet, drawn, at, opening, nth]);
  // What a step says over the plaque's row is read from its beginning: another step's, and each verdict
  // or line in the place of one; the options of a fork stay where the one picked was.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each step and each verdict begins anew.
  useLayoutEffect(() => {
    readNew(plaque.current, { over: true });
  }, [at, opening, step?.fork === undefined ? state.verdict : undefined]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a hint's question comes before what was said.
  useLayoutEffect(() => {
    if (state.hinted) readNew(plaque.current, { first: true });
  }, [state.hinted]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each option's words are new.
  useLayoutEffect(() => {
    if (state.said !== undefined) readNew(plaque.current, {});
  }, [state.said]);
  // An act answered, once what it says is laid.
  useEffect(() => {
    if (answers > 0) answerRound.current?.();
  }, [answers]);
  const done = phase === "end";
  const passed = done ? stages.length : stageAt(stages, reached);
  const kind = lesson.class === undefined ? undefined : catalogs.classes?.classes[lesson.class];
  const bar = (
    <StageBar
      stages={stages}
      shown={done ? stages.length - 1 : stageIndex}
      passed={passed}
      done={done}
      grownUp={
        lesson.for_adult === undefined ? undefined : (
          <ForAdult
            lesson={lesson}
            adult={lesson.for_adult}
            kind={kind}
            memo={catalogs.memo}
            reading={catalogs.read !== true}
            language={language}
            media={media}
          />
        )
      }
      {...(done
        ? {}
        : {
            onGoTo: (i: number) => {
              const opened = stages[i];
              if (opened === undefined) return;
              // Afresh: its sheet with no marks, and its steps with no verdict of the way before.
              const moved = opened.first === at && left.current[at] !== undefined;
              delete histories.current[opened.key];
              for (let place = opened.first; place <= opened.last; place++) {
                delete seen.current[place];
                delete left.current[place];
              }
              setSteps((was) => {
                const next = { ...was };
                for (let place = opened.first; place <= opened.last; place++) delete next[place];
                return next;
              });
              setAfresh((n) => n + 1);
              const to = pastStopped(stops, opened.first, over.stopped);
              go(Math.min(to, stops.length - 1));
              if (moved) setResumed({ at, laid: false });
            },
          })}
      onClosed={setNote}
    />
  );

  // A run ended otherwise than passed: the lesson's end as any lesson's, with what comes next.
  if (unusual !== undefined) {
    return (
      <LessonEnd
        reason={unusual.reason}
        title={lesson.title}
        language={language}
        module={
          manifest === undefined
            ? undefined
            : { id: manifest.id, title: manifest.title, icon: manifest.icon }
        }
        next={
          <LessonNext
            profileId={profileId}
            device={device}
            moduleId={moduleId}
            lesson={id}
            choice={unusual.choice}
          />
        }
      />
    );
  }

  // A task of the stage of practice still to do is a task of a module, on its own sheet.
  if (phase === "walk" && stop?.kind === "task" && !isOver(over, stop.segment)) {
    const held = opened.openAttempt;
    return (
      <SelfTask
        key={stop.segment}
        profileId={profileId}
        adult={adult}
        device={device}
        lessonRunId={runId}
        segment={stop.segment}
        held={held?.segment === stop.segment ? held.attemptId : undefined}
        onUnavailable={taskUnavailable}
        onDone={() => void taskDone()}
        onLeave={leave}
        pill={bar}
        title={lesson.title}
        heading={
          <span className="nt-top-title" {...lang}>
            {lesson.title}
          </span>
        }
      />
    );
  }

  const topBar = {
    back: <IconButton value="back" caption="lesson.leave" onClick={leave} />,
    under: bar,
    end: (
      <div className="nt-top-end">
        <LearnerMenu />
      </div>
    ),
  };
  const heading = (
    <span className="nt-top-title" {...lang}>
      {lesson.title}
    </span>
  );
  const footLines = (
    <>
      <p role="status" className="nt-error">
        {unsaved ? words.text("task.not-saved") : ""}
      </p>
      <p role="status" className="nt-hint">
        {note ?? ""}
      </p>
      {failure === undefined ? null : (
        <p role="alert" className="nt-error">
          {failureText(failure, words)}
        </p>
      )}
    </>
  );

  const technique =
    lesson.technique === undefined ? undefined : catalogs.techniques?.techniques[lesson.technique];

  // The lesson passed: its end over the whole screen under the top bar, with no sheet and no panel.
  if (done) {
    return (
      <Screen title={lesson.title} heading={heading} layout="task" bar={topBar}>
        <WalkEnd
          stages={stages}
          technique={technique}
          reading={lesson.technique !== undefined && catalogs.read !== true}
          language={language}
          media={media}
          onHome={leave}
        />
        <div className="nt-task-foot">{footLines}</div>
      </Screen>
    );
  }

  // The lines of the panel: the step's, its leading question once Hint gave it, a fork's words. On a
  // phone what the tutor answers stands in the place of the step's words where it may: with both the
  // plaque leaves the card too little room.
  const question = state.hinted && !state.right ? step?.leading_question : undefined;
  const replaced =
    narrow &&
    wordsGiveWay(step, stage?.key, {
      question: question !== undefined,
      answered: state.verdict !== undefined || state.said !== undefined,
      right: state.right,
    });
  const lines: { readonly text: string; readonly lesson: boolean }[] =
    stop?.kind === "task"
      ? [
          {
            // A stopped task is shown only as the lesson's last stop, with "lesson done" by Next.
            text: words.text(
              over.stopped.includes(stop.segment) ? "task.stopped" : "lesson.task-over",
            ),
            lesson: false,
          },
        ]
      : [
          ...(replaced ? [] : (step?.lines ?? [])).map((text) => ({
            text,
            lesson: true,
          })),
          ...(question === undefined ? [] : [{ text: question, lesson: true }]),
          ...(state.said === undefined ? [] : [{ text: state.said, lesson: true }]),
        ];
  const verdict: Verdict | undefined =
    phase === "walk" && down
      ? { kind: "info", title: "walk.not-yet", text: words.text("walk.failed"), lesson: false }
      : phase === "walk"
        ? state.verdict
        : undefined;

  // The primary button: Check while marks wait, else on — once the step is done.
  const waiting = phase === "walk" && stop?.kind === "step" && step !== undefined && !down;
  const stepDone =
    !waiting || step === undefined || state.right || (guesses(step) && state.pick !== undefined);
  // A single choice is judged at its tap, and Next waits for its right: no Check, but where the
  // sheet could not judge the tap yet, which no other tap on the same ring would send again. So is
  // Recognize's tap on a card; any other state waits for Check.
  const checking =
    waiting &&
    ((step?.marks !== undefined && (!picksAtTap(step) || state.unjudged === true)) ||
      (step?.state !== undefined && !judgedAtMove(step, stage?.key))) &&
    !state.right;
  const stageSteps = stage === undefined ? 0 : stage.last - stage.first + 1;
  const lastOfStage = stage !== undefined && at === stage.last;
  const primary: "walk.check" | "walk.to-box" | "walk.next-step" | "walk.next" = checking
    ? "walk.check"
    : phase === "walk" && stage?.key === "box" && lastOfStage && step?.fork !== undefined
      ? "walk.to-box"
      : phase === "walk" && stage?.key === "key" && !lastOfStage
        ? "walk.next-step"
        : "walk.next";
  // Check waits for the step's paper on marks, and for the widget laid on a state.
  const primaryOff =
    pending || (checking ? (step?.marks !== undefined ? paper?.stop !== at : !laid) : !stepDone);
  // None once a guess is made: it has no score, and nothing is left to look for.
  const mayHint =
    waiting &&
    !state.right &&
    !state.hinted &&
    state.pick === undefined &&
    step?.leading_question !== undefined;
  // "Not sure yet" on every guess once its widget is laid, so that a riddle is never passed unseen,
  // but where the scene offers it as an option of its own.
  const mayBeUnsure =
    waiting &&
    laid &&
    step !== undefined &&
    guesses(step) &&
    !offersUnsure(
      stop?.kind === "step"
        ? lesson.segments[stop.segment - 1]?.interactive?.scenes[step.view.scene]?.scene
        : undefined,
    );
  const role = step?.role;
  // How large the step's words are drawn on its paper, so that the element lays none too small to
  // read; told on a paper with none too, as the Box's why, for the words of its widget.
  const letters = { [PAPER_LETTERS]: String(stepLetters(statementWidth())) };

  return (
    <Screen title={lesson.title} heading={heading} layout="task" bar={topBar}>
      <div className="nt-task nt-task-paper nt-walk" data-phase={phase}>
        <div className="nt-task-work">
          {phase === "walk" && stop?.kind === "step" ? (
            <novatrail-canvas
              key={nth}
              ref={sheet}
              lang={screenLanguage}
              // As the sheet comes: the rounds take it off by hand, and no render puts it back.
              paper-hidden=""
              style={letters}
              {...(paper === undefined ? {} : { paper: paper.paper })}
              history={history}
              {...pens}
              // The manifest, its text language where its explanation language is, before the widget:
              // its init tells the widget the language of its own words.
              manifest={canvasManifest(manifest)}
              // Each of the widget's properties is always given: one left out goes to undefined,
              // which widgetActive refuses. Who takes the pointers comes before the widget, so that
              // its init says whether the moves are the learner's.
              widgetActive={laid && step !== undefined && widgetWaits(step)}
              widget={laid && !reloads ? hosted : undefined}
              widgetView={
                laid && !reloads
                  ? {
                      step: stop.step,
                      ...(state.option === undefined ? {} : { option: state.option }),
                    }
                  : undefined
              }
              // A step of tap sifts the widget's parts by taps, its strokes on them scratch; only the
              // parts its tap_on names take a tap, never a card shown as a clue.
              tapMark={step?.marks?.tap}
              tapOn={step?.marks?.tap_on}
              tapPick={picksAtTap(step)}
              tapJoined={step?.marks?.joined === true}
              // A step of words dots its places, and answers a press off them with app's line.
              wordStep={wordStep(step)}
              statementFramed={state.missed === true}
              onhistorychange={onHistory}
              onoffwords={offWords}
              onwidgetstate={onWidgetState}
              onwidgetfail={onWidgetFail}
            />
          ) : (
            <div className="nt-walk-sheet" />
          )}
          {phase === "walk" && stop?.kind === "step" && !cardStood ? <CardLoading /> : null}
        </div>
      </div>
      <TutorPanel
        plaque={{ ref: plaque }}
        kit={{ voicing: { language } }}
        above={
          phase !== "walk" ? undefined : role !== undefined && stage !== undefined ? (
            <div className="nt-walk-step">
              <span>{words.text("walk.step", { n: at - stage.first + 1, total: stageSteps })}</span>
              <span
                className="nt-walk-step-bars"
                style={{ "--nt-steps": stageSteps } as CSSProperties}
                aria-hidden="true"
              >
                {Array.from({ length: stageSteps }, (_, i) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: one bar a step, in order.
                    key={i}
                    data-state={
                      stage.first + i < at ? "passed" : stage.first + i === at ? "now" : "later"
                    }
                  />
                ))}
              </span>
              <span className="nt-walk-role" data-trap={state.trap}>
                {words.text(state.trap ? "walk.trap" : ROLE_KEYS[role])}
              </span>
            </div>
          ) : state.trap ? (
            // A step with no role, as a fork's or the box's, has no row of steps: the trap's chip
            // stands alone.
            <div className="nt-walk-step">
              <span className="nt-walk-role" data-trap={true}>
                {words.text("walk.trap")}
              </span>
            </div>
          ) : undefined
        }
        talk={
          <>
            {phase === "walk" && shown !== undefined ? (
              <p className="nt-hidden-label" {...lang}>
                {[
                  ...(shown.statement ?? []).map((piece) => piece.text),
                  " ",
                  shown.instruction ?? "",
                ]
                  .join("")
                  .trim()}
              </p>
            ) : null}
            {lines.map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one step, in order.
              <p key={i} className="nt-bubble" {...(line.lesson ? lang : {})}>
                {heldText(line.text)}
              </p>
            ))}
          </>
        }
        over={
          <>
            {footLines}
            <div role="status" className="nt-walk-said">
              {verdict === undefined ? null : (
                <div className="nt-walk-verdict" data-kind={verdict.kind}>
                  <span className="nt-walk-verdict-title">{words.text(verdict.title)}</span>
                  <span {...(verdict.lesson ? lang : {})}>{heldText(verdict.text)}</span>
                </div>
              )}
              {phase === "walk" &&
              stage?.key === "recognize" &&
              state.right &&
              kind !== undefined ? (
                <div className="nt-walk-signals">
                  <span className="nt-walk-signals-title">
                    {words.text("walk.signals", { title: kind.title })}
                  </span>
                  <ul {...lang}>
                    {kind.signals.map((signal) => (
                      <li key={signal}>{heldText(signal)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            {waiting && step?.fork !== undefined ? (
              <fieldset
                className="nt-walk-choices"
                data-layout={optionsInRow(step.fork) ? "row" : "lines"}
              >
                <legend>{words.text("walk.choose", { count: step.fork.options.length })}</legend>
                {pairsOf(step.fork).map((pair, nth) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the options never move.
                  <div key={nth} className="nt-walk-pair" data-alone={pair.length === 1}>
                    {pair.map((option, side) => {
                      const i = nth * 2 + side;
                      const picked = state.picked.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          className="nt-walk-choice"
                          data-half={optionInHalf(option)}
                          aria-pressed={picked}
                          data-tone={
                            picked ? (option.right === true ? "right" : "wrong") : undefined
                          }
                          onClick={() => pickOption(i)}
                          {...lang}
                        >
                          {heldText(option.text)}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </fieldset>
            ) : null}
            {mayBeUnsure ? (
              <fieldset className="nt-walk-choices">
                <legend>{words.text("walk.or")}</legend>
                <button
                  type="button"
                  className="nt-walk-choice"
                  aria-pressed={state.pick === UNSURE}
                  data-tone={state.pick === UNSURE ? "neutral" : undefined}
                  onClick={pickUnsure}
                >
                  {words.text("walk.unsure")}
                </button>
              </fieldset>
            ) : null}
          </>
        }
        acts={
          <>
            {mayHint ? (
              <button type="button" className="nt-walk-hint" onClick={hint}>
                {words.text("walk.hint")}
              </button>
            ) : null}
            {phase === "walk" && broken && origin !== undefined ? (
              <button type="button" className="nt-walk-again" onClick={loadAgain}>
                {words.text("boot.retry")}
              </button>
            ) : null}
            <button
              type="button"
              className="nt-walk-primary"
              aria-disabled={primaryOff}
              onClick={() => {
                if (primaryOff) return;
                if (checking) check();
                else next(over.stopped);
              }}
            >
              {words.text(primary)}
            </button>
          </>
        }
      />
    </Screen>
  );
}
