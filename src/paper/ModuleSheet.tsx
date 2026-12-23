// A task of a module the engine gave, solved on the sheet of a task from paper — the screen of
// solving itself, with one task and no counter: its statement the module's text and its items'
// drawn as a picture, its pictures from the module's media under it, and on the tracing paper the
// options of its answer api gave, behind "Answer options" or open at once where a tap is the answer,
// with the one tapped and what each came to. Its history and each Check's context go to the
// profile's database as the attempt's, and to the server by `PutWork` while the storage of works is
// on; a Check after Correct begins the same task anew on the same sheet, and another instance of a
// template on a sheet of its own. Once
// it is solved, Next task goes to what the answer said comes next, or asks the engine again in the
// module's task skill — across all the modules after a task the engine chose so, until the pill
// chooses a skill —; the pill at the top right chooses that skill. A task the cognitive map began
// leads Back to the map, and one chosen toward the goal for the tutor has the words of its area,
// "To the goal · Logic and reasoning".
import type { ItemVerdict, Next } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { EngineChoice } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { AttemptStart } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import type {
  HistoryChangeEvent,
  HistoryEvent,
  Widget,
  WidgetStateEvent,
} from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { idempotencyKey } from "../api/keys.ts";
import { outcomeOf } from "../api/outcome.ts";
import { failureText, outcomeText } from "../api/words.ts";
import { ProfilePill } from "../app/LearnerMenu.tsx";
import { COGNITIVE_MAP, HOME, navigate } from "../app/router.ts";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { ReadFailed } from "../boot/Screens.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { sameJson } from "../lesson/interactive/walk.ts";
import { givenOf } from "../next/choice.ts";
import { type AttemptOrigin, attemptGoalOf, goalSign, noteOrigin } from "../next/origin.ts";
import { useEngine } from "../next/useEngine.ts";
import { useKeyHolder } from "../ownkey/OwnKeyContext.tsx";
import { usePackages } from "../packages/PackagesContext.tsx";
import { canvasManifest } from "../packages/views.ts";
import type { Device } from "../storage/device.ts";
import { attemptOver, type Profile, type WidgetLeft } from "../storage/profile.ts";
import { SkillPill } from "../subjects/SkillPick.tsx";
import { useModules } from "../subjects/useModules.ts";
import { type Brought, bring, type Elsewhere } from "../works/bring.ts";
import { useCarry } from "../works/useCarry.ts";
import { useWorks } from "../works/useWorks.ts";
import { rowFrame } from "./module.ts";
import { answerOptionsOf, judgedOf, shownOf, statementPiecesOf, writesOn } from "./moduleTask.ts";
import { SheetLoading } from "./PaperScreen.tsx";
import type { PageTask } from "./page.ts";
import { Solve } from "./Solve.tsx";
import type { BegunTask, LastTry } from "./solve.ts";
import { statementPictureOf, WIDEST } from "./statement.ts";

/** What the screen read of the attempt the sheet opens. */
export interface Opened {
  readonly task: open.Task;
  readonly digest: string;
  readonly manifest: open.Manifest | undefined;
  /**
   * The language of the task's texts, as api named it with its open view, else the manifest's
   * explanation language; none with neither.
   */
  readonly textLanguage: string | undefined;
  readonly catalog: open.Techniques | undefined;
  readonly profile: Profile | undefined;
  /** The history of writing this device keeps of the attempt. */
  readonly history: readonly HistoryEvent[];
  /** The width its statement is drawn at, px, which the attempt began with; the device's if none. */
  readonly statementWidth?: number;
  /** The options of its answer api gave with it, `AttemptStart.answer_options`. */
  readonly options: readonly string[];
  /** Its answer goes by a tap of an option alone, `AttemptStart.by_tap`: no writing is asked. */
  readonly byTap?: boolean;
  /** No model may word a hint on it for the profile, `AttemptStart.words_not_admitted`. */
  readonly wordless?: boolean;
  /** The verdicts of its last submission, as api keeps them. */
  readonly answers: readonly ItemVerdict[];
  /** Its wrong answers, as api counts them. */
  readonly wrongAnswers: number;
  /** Its last answer, once a wrong option was tapped: the options left and the one taken out. */
  readonly lastAnswer?: LastTry;
  /** How it began, where this device began it. */
  readonly origin?: AttemptOrigin;
  /** The widget of a task on a widget, served from the widgets' domain, and whether it takes the pointers. */
  readonly widget?: { readonly widget: Widget; readonly active: boolean };
  /** What the learner left on that widget, which `widget` goes on from. */
  readonly left?: WidgetLeft;
  /** Its work the server keeps from another device, which this one has yet to bring. */
  readonly elsewhere?: Elsewhere;
}

/** An attempt of a lesson's task segment: begun just now, or found open there. */
export interface SegmentAttempt {
  readonly attemptId: string;
  /** Its task and how its answer goes, where api began it now. */
  readonly begun?: Pick<AttemptStart, "task" | "packageDigest" | "byTap" | "wordsNotAdmitted">;
}

/**
 * A task of a lesson's stage of practice: Back leads to the lesson, the pill says which task of the
 * stage it is, and once it is solved Next goes on with the lesson, not to the engine's next task.
 */
export interface LessonSide {
  readonly onBack: () => void;
  readonly onNext: () => void;
  /**
   * Begins an attempt of the task for its segment, in place of one closed before the segment ended:
   * one begun by the attempt before is outside the lesson, and would not end the segment. Refused
   * when the lesson has gone on elsewhere, and then the lesson leaves the task by itself.
   */
  readonly begin: () => Promise<SegmentAttempt>;
  /** The segment has ended, solved, and this attempt is another past it: Next stands from the first. */
  readonly ahead?: boolean;
  readonly pill: ReactNode;
  /** The lesson's title, and its heading in the top bar. */
  readonly title: string;
  readonly heading: ReactNode;
}

/** The one task of the sheet, by the key the screen of solving knows it by. */
const TASK_ID = "module";
/** The same task on a sheet drawn anew, a work of another device having come at another width. */
const BROUGHT_ID = "module-brought";
const tasksOf = (id: string): readonly PageTask[] => [
  { id, frame: rowFrame(0), drawn: false, picked: true },
];
const TASKS = tasksOf(TASK_ID);
const BROUGHT = tasksOf(BROUGHT_ID);

export function ModuleSheet({
  profileId,
  attemptId,
  adult,
  device,
  opened,
  onAttempt,
  lesson,
}: {
  readonly profileId: string;
  readonly attemptId: string;
  readonly adult: boolean;
  readonly device: Device;
  readonly opened: Opened;
  /** The learner's open attempt changed: one begun anew on this sheet, `inPlace`, stays on it. */
  readonly onAttempt: (attemptId: string | undefined, inPlace?: true) => void;
  /** The lesson whose task it is, if it is one. */
  readonly lesson?: LessonSide | undefined;
}) {
  const api = useApi();
  const holder = useKeyHolder();
  const { files, views } = usePackages();
  const { language, words } = useLanguage();
  const works = useWorks(profileId);
  const engine = useEngine(profileId, device);
  const modules = useModules(profileId, false);
  const { task, manifest, profile, origin } = opened;
  const moduleId = manifest?.id;
  const sign = useMemo(() => goalSign(origin?.goal, words, language), [origin, words, language]);
  // How the task began as it goes on now: across all the modules until a task skill is chosen.
  const began = useRef(origin);
  // How its answer goes, as api said when the attempt began: one begun anew on the sheet says anew.
  const [goes, setGoes] = useState({
    byTap: opened.byTap === true,
    wordless: opened.wordless === true,
  });
  /** The same for a Check that began the attempt anew, before the sheet is drawn again. */
  const tapAlone = useRef(goes.byTap);
  const options = useMemo(
    () => answerOptionsOf(task, opened.options, goes.byTap),
    [task, opened.options, goes.byTap],
  );
  // The options stand open where a tap is the answer, or the profile answers so: on a slot bound
  // `choice` api says nothing of it, since an option alone is its answer for everyone.
  const optionsOpen = useLearner()?.learner.answerByTap === true || goes.byTap;
  const [begun, setBegun] = useState<readonly BegunTask[] | undefined>(undefined);
  // A statement whose picture could not be drawn, as its media did not come, and each try again.
  const [unread, setUnread] = useState<Failure | undefined>(undefined);
  const [tries, setTries] = useState(0);
  // The wait from Solve or Next task ends as the sheet is drawn, or as it cannot be.
  const { begin, end } = useTaskOpening();
  const drawn = begun !== undefined || unread !== undefined;
  // The width the statement is drawn at: a work brought from another device lies on that one's.
  const [width, setWidth] = useState(opened.statementWidth);
  const read = () =>
    bring(api, profileId, profile, {
      attemptId,
      digest: opened.digest,
      task,
      // A build from before the width was sent drew every statement at the widest.
      statementWidth: WIDEST,
      ...(origin === undefined ? {} : { origin }),
    });
  /**
   * The work brought, on the sheet: the same screen, its picture by the work's width. With another
   * picture the sheet is a new one, on which a task's widget loads anew: under a paper that changes,
   * its frame is gone.
   */
  const onBrought = async ({ history, statementWidth, tracing }: Brought) => {
    const crop =
      statementWidth === width
        ? undefined
        : await statementPictureOf(
            await statementPiecesOf(task, files.media(opened.digest)),
            statementWidth,
          );
    setWidth(statementWidth);
    setBegun((before) =>
      before?.map((was) => ({
        ...was,
        history,
        ...(crop === undefined ? {} : { crop, taskId: BROUGHT_ID }),
        ...(tracing === undefined ? {} : { tracing }),
      })),
    );
  };
  const carrying = useCarry({
    from: opened.elsewhere,
    ready: begun !== undefined,
    read,
    onBrought,
    // On a clean sheet the next work sent takes the place of the very one that did not come. With an
    // older part of it here nothing is let go of: the server's stands until the two are compared.
    onWithout: async ({ at, held }) => {
      if (!held) await profile?.cleanSheet(attemptId, at).catch(() => {});
    },
  });
  // The line that it is here goes once the learner goes on with it.
  const gone =
    carrying?.status === "here" &&
    (begun?.[0]?.history !== carrying.history || begun[0].sent !== undefined);
  const carry = gone ? undefined : carrying;
  useEffect(() => {
    if (drawn) end();
  }, [drawn, end]);
  const { skillAsked } = modules;
  const [next, setNext] = useState<EngineChoice | undefined>(undefined);
  const [nexting, setNexting] = useState(false);
  const [nextNote, setNextNote] = useState<string | undefined>(undefined);
  // The attempt the history goes to: the latest, also while React has not drawn it yet.
  const current = useRef(attemptId);
  const renewKey = useRef<string | undefined>(undefined);
  // What the learner left on a widget that takes the pointers, kept with the attempt.
  const left = useRef(opened.left);
  // The package's files, for the pictures of the techniques a hint shows: one function for the
  // package, so that a picture is not read again on every drawing.
  const media = useMemo(() => files.media(opened.digest), [files, opened.digest]);
  // A widget on the sheet lays its own words in the language of the manifest canvas is given.
  const sheetManifest = useMemo(
    () => canvasManifest(manifest, opened.textLanguage),
    [manifest, opened.textLanguage],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the sheet is drawn once, as it opens, and again on a try.
  useEffect(() => {
    let live = true;
    setUnread(undefined);
    statementPiecesOf(task, files.media(opened.digest))
      .then((pieces) => statementPictureOf(pieces, opened.statementWidth))
      .then((crop) => {
        if (!live) return;
        setBegun([
          {
            attemptId,
            taskId: TASK_ID,
            frame: rowFrame(0),
            drawn: false,
            crop,
            history: opened.history,
            wrongAnswers: opened.wrongAnswers,
            ...(opened.lastAnswer === undefined ? {} : { lastAnswer: opened.lastAnswer }),
            ...judgedOf(shownOf(options, opened.lastAnswer), opened.answers),
          },
        ]);
      })
      .catch((reason: unknown) => {
        if (live) setUnread(parseFailure(reason));
      });
    return () => {
      live = false;
    };
  }, [tries]);

  /** The task changed: each Check answered sends its context once, the device keeping it too. */
  const keep = useCallback(
    (_taskId: string, update: (task: BegunTask) => BegunTask) =>
      setBegun((before) => {
        const was = before?.[0];
        if (was === undefined) return before;
        const now = update(was);
        const sent = now.sent ?? [];
        for (const each of sent.slice((was.sent ?? []).length)) {
          void profile
            ?.addSubmission(now.attemptId, each.context, each.historyLength)
            .then(() => works.put(profile, now.attemptId))
            .catch(() => {});
        }
        // An option tapped judges the answer with no context to keep: what is written goes all the same.
        const judged = now.verdict !== undefined && now.verdict !== was.verdict;
        if (judged && now.over !== true && sent.length === (was.sent ?? []).length) {
          if (profile !== undefined) void works.put(profile, now.attemptId);
        }
        return [now];
      }),
    [profile, works],
  );

  const onHistory = useCallback(
    (event: HistoryChangeEvent) => {
      if (profile === undefined) return;
      const at = current.current;
      const sheet = event.target as { readonly history?: BegunTask["history"] } | null;
      void profile
        .appendHistory(at, event.detail)
        .then((saved) =>
          saved === "missed" ? profile.replaceHistory(at, sheet?.history ?? []) : saved,
        );
    },
    [profile],
  );

  const seed = opened.widget?.widget.seed;
  const onWidgetState = useCallback(
    ({ detail: { state, version } }: WidgetStateEvent) => {
      if (seed === undefined) return;
      left.current = { state, version, seed };
      void profile?.keepWidget(current.current, left.current);
    },
    [profile, seed],
  );

  const beginSegment = lesson?.ahead === true ? undefined : lesson?.begin;
  /**
   * Begun anew after its attempt closed: the same task, on the same sheet, with its work. A template
   * begun anew may be another instance, judged by its own key: it opens as a task of its own, with
   * nothing of this one's on it, and what was to be sent on it is not.
   */
  const renew = useCallback(
    async (was: BegunTask): Promise<string> => {
      // In a lesson the segment is begun again while it has not ended; solved here, it has.
      const { attemptId: now, begun: goesNow } =
        beginSegment === undefined || was.solved === true
          ? await beginAgain(was.attemptId)
          : await beginSegment();
      const view = goesNow?.task;
      if (
        view !== undefined &&
        !(
          goesNow?.packageDigest === opened.digest &&
          sameJson(views.parseView(view.json, view.moduleFormatVersion), task)
        )
      ) {
        if (began.current !== undefined) noteOrigin(now, began.current);
        onAttempt(now);
        throw new Error("the task begun anew is another instance");
      }
      // One gone on with elsewhere has its own answers left, and maybe its own work here, as in
      // another tab: it is opened as it stands, never taken for one begun now.
      const joined = goesNow === undefined;
      const held = joined && (await profile?.readAttempt(now).catch(() => undefined)) !== undefined;
      if (profile !== undefined && !held) {
        await profile
          .beginAttempt({
            attemptId: now,
            digest: opened.digest,
            task,
            ...(width === undefined ? {} : { statementWidth: width }),
            ...(began.current === undefined ? {} : { origin: began.current }),
            ...(left.current === undefined ? {} : { widget: left.current }),
          })
          .catch(() => {});
        await profile.replaceHistory(now, was.history).catch(() => {});
      }
      if (joined) {
        onAttempt(now);
        throw new Error("the attempt goes on as it was left elsewhere");
      }
      current.current = now;
      tapAlone.current = goesNow.byTap;
      setGoes({ byTap: goesNow.byTap, wordless: goesNow.wordsNotAdmitted });
      setBegun((before) =>
        before?.map(({ over: _, sent: __, ...rest }) => ({ ...rest, attemptId: now })),
      );
      setNext(undefined);
      setNextNote(undefined);
      onAttempt(now, true);
      return now;

      async function beginAgain(previous: string): Promise<SegmentAttempt> {
        renewKey.current ??= idempotencyKey();
        const answer = await api.learning.beginAttempt({
          profileId,
          idempotencyKey: renewKey.current,
          start: { case: "previousAttemptId", value: previous },
          screenLanguage: language,
          ...holder.routeFields(profileId),
        });
        renewKey.current = undefined;
        const begun = answer.attempt;
        if (begun === undefined || begun.attemptId === "") throw new Error("api began no attempt");
        return { attemptId: begun.attemptId, begun };
      }
    },
    [
      api,
      holder,
      profileId,
      language,
      profile,
      views,
      opened.digest,
      width,
      task,
      onAttempt,
      beginSegment,
    ],
  );

  /**
   * Solved, or its answers used up: the attempt is over, its work off the device and on the server
   * while the storage is on.
   */
  const solved = useCallback(
    (comes: Next | undefined) => {
      if (comes?.next.case === "choice") setNext(comes.next.value);
      void attemptOver(device, profileId, current.current, {
        ...(profile === undefined ? {} : { held: profile }),
        works,
      }).then(() => onAttempt(undefined));
    },
    [device, profileId, profile, works, onAttempt],
  );

  /**
   * How the next task begins: from where this one did, across the modules while this one goes so,
   * and toward the goal's area its choice names.
   */
  const onward = useCallback((given: EngineChoice): AttemptOrigin => {
    const goalOf = attemptGoalOf(given.goalItem);
    return {
      ...(began.current?.map === true ? { map: true } : {}),
      ...(began.current?.across === true ? { across: true } : {}),
      ...(goalOf === undefined ? {} : { goal: goalOf }),
    };
  }, []);

  /**
   * Next task: the one the answer named, or the engine's again — in the task skill, or across the
   * modules after a task chosen so, or once a skill just chosen in the pill is kept, which the task
   * the answer named is not of.
   */
  const onNext = useCallback(() => {
    if (nexting || moduleId === undefined) return;
    setNexting(true);
    setNextNote(undefined);
    // The next task takes this sheet's place: the wait shows till it is drawn.
    begin();
    void (async () => {
      try {
        const asked = skillAsked(moduleId);
        await asked;
        if (asked === undefined && next !== undefined && givenOf(next) !== "nothing")
          return await engine.act(next, undefined, onward(next));
        const given = await engine.choose(
          began.current?.across === true ? "" : moduleId,
          undefined,
        );
        if (given === undefined || givenOf(given) === "nothing") {
          end();
          const outcome = given === undefined ? undefined : outcomeOf(given.outcome);
          setNext(undefined);
          setNextNote(
            [words.text("next.nothing"), outcome === undefined ? "" : outcomeText(outcome, words)]
              .filter((part) => part !== "")
              .join(". "),
          );
          return;
        }
        await engine.act(given, undefined, onward(given));
      } catch (reason) {
        end();
        setNextNote(failureText(parseFailure(reason), words));
      } finally {
        setNexting(false);
      }
    })();
  }, [nexting, moduleId, next, engine, words, begin, end, onward, skillAsked]);

  const card = modules.connected?.find((each) => each.moduleId === moduleId);
  // A module no longer connected, or one with no skills, has no choice of them: no pill waits for it.
  const unskilled =
    modules.connected !== undefined &&
    (card === undefined ||
      (card.picks === undefined && card.counting !== true && card.uncounted !== true));
  const { setTaskSkill } = modules;
  const onTaskSkill = useCallback(
    (skill: string) => {
      if (moduleId === undefined) return;
      setNextNote(undefined);
      setTaskSkill(moduleId, skill).then(
        // The task Next task asks for is one of the skill chosen now, in this module.
        () => {
          if (began.current?.across === true) {
            const { across: _, ...rest } = began.current;
            began.current = rest;
            // A reload reads it so, not across again.
            noteOrigin(current.current, rest);
            void profile?.keepOrigin(current.current, rest);
          }
          setNext(undefined);
        },
        (reason: unknown) => setNextNote(failureText(parseFailure(reason), words)),
      );
    },
    [moduleId, setTaskSkill, words, profile],
  );

  if (unread !== undefined) {
    return (
      <>
        <ProfilePill className="nt-home-bar" />
        <ReadFailed failure={unread} onRetry={() => setTries((n) => n + 1)} home />
      </>
    );
  }
  if (begun === undefined) return <SheetLoading />;
  return (
    <Solve
      profileId={profileId}
      adult={adult}
      tasks={begun[0]?.taskId === BROUGHT_ID ? BROUGHT : TASKS}
      begun={begun}
      onKeep={keep}
      onRenew={renew}
      onHome={lesson?.onBack ?? (() => navigate(origin?.map === true ? COGNITIVE_MAP : HOME))}
      onHistory={onHistory}
      module={{
        task,
        ...(lesson !== undefined
          ? { back: "lesson" as const, nextCaption: "lesson.next" as const }
          : origin?.map === true
            ? { back: "map" as const }
            : {}),
        ...(opened.widget === undefined ? {} : { widget: opened.widget }),
        ...(opened.widget?.active === true ? { onWidgetState } : {}),
        ...(sign === undefined ? {} : { goalSign: sign }),
        ...(options === undefined ? {} : { options, optionsOpen }),
        tapAlone: () => tapAlone.current,
        wordless: goes.wordless,
        writes: !goes.byTap && writesOn(task),
        language: opened.textLanguage,
        ...(sheetManifest === undefined ? {} : { manifest: sheetManifest }),
        catalog: opened.catalog,
        media,
        statementWidth: width,
        ...(carry === undefined ? {} : { carry }),
        ...(lesson !== undefined
          ? { pill: lesson.pill }
          : unskilled
            ? {}
            : {
                pill: (
                  <SkillPill
                    card={card}
                    failed={modules.failed !== undefined || card?.uncounted === true}
                    onRetry={modules.retry}
                    onTaskSkill={onTaskSkill}
                  />
                ),
              }),
        ...(lesson === undefined
          ? {}
          : { lessonHead: { title: lesson.title, heading: lesson.heading } }),
        onSolved: solved,
        onNext: lesson?.onNext ?? onNext,
        ...(lesson?.ahead === true ? { ahead: true } : {}),
        nexting: lesson === undefined && nexting,
        nextNote: lesson === undefined ? nextNote : undefined,
      }}
    />
  );
}
