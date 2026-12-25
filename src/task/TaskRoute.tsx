// The screen `#/task`: the attempt the learner has open, from memory, on the sheet of a task from
// paper. It shows the last attempt open until the learner leaves it — one begun anew on the sheet
// stays on that sheet, and one begun by "Try it again" or the engine's next task takes its place.
// `GetOpenAttempt` gives the attempt's start — the open view of its task and its package — with
// what api keeps of it: the option tapped by its last submission and its wrong answers; the screen
// takes the package's manifest and technique catalog from the shared cache,
// and the history of writing this device keeps from the profile's database. An attempt found closed
// is a screen of its own, with why, "Try it again" and Home, and one whose task was taken away a card
// of its own, with the next task in place of the same; one closed so, or unchecked, asks
// CheckPackages. One api does not know, or with no attempt open, goes home in place of itself, so
// that "back" does not come here again.
import { Cause, CloseReason } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { OpenAttempt } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { idempotencyKey } from "../api/keys.ts";
import { failureText } from "../api/words.ts";
import { HomeButton } from "../app/HomeButton.tsx";
import { ProfilePill } from "../app/LearnerMenu.tsx";
import { HOME, redirect } from "../app/router.ts";
import { Screen } from "../app/Screen.tsx";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { useStorage, useWidgets } from "../boot/Boot.tsx";
import { ReadFailed } from "../boot/Screens.tsx";
import { keyFor } from "../i18n/codes.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { seedOf } from "../lesson/interactive/walk.ts";
import { bundleSrc, readKind } from "../lesson/interactive/widget.ts";
import { type AttemptOrigin, noteOrigin, originOf } from "../next/origin.ts";
import { useKeyHolder } from "../ownkey/OwnKeyContext.tsx";
import { usePackages } from "../packages/PackagesContext.tsx";
import { type LessonSide, ModuleSheet, type Opened } from "../paper/ModuleSheet.tsx";
import { lastTryOf } from "../paper/moduleTask.ts";
import { SheetLoading } from "../paper/PaperScreen.tsx";
import { statementWidth, WIDEST } from "../paper/statement.ts";
import { answersOnWidget, widgetTakesPointers } from "../paper/widgetProps.ts";
import { CLOSED_KEYS, closedBy, takenAway } from "../solving/shared.ts";
import type { Device } from "../storage/device.ts";
import { type Attempt, addProfile, attemptOver, openProfile } from "../storage/profile.ts";
import { elsewhere } from "../works/bring.ts";
import { useWorks } from "../works/useWorks.ts";
import { useAttempt } from "./AttemptContext.tsx";
import { StoppedTask } from "./StoppedTask.tsx";

export function TaskRoute({
  profileId,
  adult,
}: {
  readonly profileId: string;
  /** Whether the learner is of the category `adult`. */
  readonly adult: boolean;
}) {
  const { device } = useStorage();
  const held = useAttempt();
  const [shown, setShown] = useState(held?.attemptId);
  const setAttempt = held?.setAttempt;
  // The attempt a sheet began anew in its place: the sheet goes on with it.
  const inPlace = useRef<string | undefined>(undefined);
  const onAttempt = useCallback(
    (attemptId: string | undefined, here?: true) => {
      if (here === true) inPlace.current = attemptId;
      setAttempt?.(attemptId);
    },
    [setAttempt],
  );
  // The attempt shown is the last one open: one begun on this screen takes the place of the one
  // that ended, which stays while none is.
  const open = held?.attemptId;
  useEffect(() => {
    if (open !== undefined && open !== inPlace.current) setShown(open);
  }, [open]);
  useEffect(() => {
    if (shown === undefined) redirect(HOME);
  }, [shown]);
  if (shown === undefined) return null;
  return (
    <Task
      key={shown}
      profileId={profileId}
      attemptId={shown}
      adult={adult}
      device={device}
      onAttempt={onAttempt}
    />
  );
}

type Read =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly failure: Failure }
  | {
      readonly status: "closed";
      readonly reason: CloseReason;
      readonly origin?: AttemptOrigin;
      /** The task's package, by what the device kept of the attempt. */
      readonly digest?: string;
      /** The module of a task taken away, by that package. */
      readonly moduleId?: string;
    }
  | { readonly status: "ready"; readonly opened: Opened };

export interface TaskProps {
  readonly profileId: string;
  readonly attemptId: string;
  /** Whether the learner is of the category `adult`. */
  readonly adult: boolean;
  readonly device: Device;
  /**
   * The learner's open attempt changed: a new one began, or this one ended; one begun anew on the
   * sheet, `inPlace`, stays on it.
   */
  readonly onAttempt: (attemptId: string | undefined, inPlace?: true) => void;
  /** The lesson whose task it is, in its stage of practice. */
  readonly lesson?: LessonSide;
}

/** The attempt read, on its sheet, or the screen of what became of it. */
export function Task({ profileId, attemptId, adult, device, onAttempt, lesson }: TaskProps) {
  const api = useApi();
  const { views, checks, files } = usePackages();
  const { words } = useLanguage();
  const works = useWorks(profileId);
  const widgets = useWidgets();
  const holder = useKeyHolder();
  const [read, setRead] = useState<Read>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry reads the attempt again.
  useEffect(() => {
    let current = true;
    setRead({ status: "loading" });
    void load().then(
      (opened) => {
        if (current) setRead({ status: "ready", opened });
      },
      async (reason: unknown) => {
        const failure = parseFailure(reason);
        const closed = closedBy(failure);
        if (closed !== undefined) {
          // A read a retry or StrictMode left behind erases nothing: the one that stays does.
          if (!current) return;
          // Try it again begins the task anew from where this attempt began.
          const was = await openProfile(device, profileId)
            .then((held) => held?.readAttempt(attemptId))
            .catch(() => undefined);
          const origin = was?.attempt.origin ?? originOf(attemptId);
          const stopped = closed === CloseReason.TASK_STOPPED;
          const digest = was?.attempt.digest;
          // Read before the check below, which may put the package out of the cache.
          const manifest =
            stopped && digest !== undefined
              ? await views.get(digest, "manifest").catch(() => undefined)
              : undefined;
          await attemptOver(device, profileId, attemptId, { works });
          if (stopped || closed === CloseReason.UNCHECKED) void checks.check();
          onAttempt(undefined);
          if (current) {
            setRead({
              status: "closed",
              reason: closed,
              ...(origin === undefined ? {} : { origin }),
              ...(digest === undefined ? {} : { digest }),
              ...(manifest === undefined ? {} : { moduleId: manifest.view.id }),
            });
          }
        } else if (failure.kind === "refused" && failure.cause === Cause.NOT_FOUND) {
          if (!current) return;
          onAttempt(undefined);
          redirect(HOME);
        } else if (current) setRead({ status: "failed", failure });
      },
    );
    return () => {
      current = false;
    };

    async function load(): Promise<Opened> {
      const answer: OpenAttempt | undefined = (
        await api.learning.getOpenAttempt({
          profileId,
          attemptId,
          screenLanguage: views.language,
          ...holder.routeFields(profileId),
        })
      ).attempt;
      const start = answer?.start;
      if (answer === undefined || start?.task === undefined) {
        throw new Error("api: an open attempt without its start");
      }
      const task = views.parseView(start.task.json, start.task.moduleFormatVersion) as open.Task;
      const last = lastTryOf(answer.lastAnswer);
      const digest = start.packageDigest;
      const [manifest, catalog, widget] = await Promise.all([
        views.get(digest, "manifest"),
        views.get(digest, "techniques"),
        widgetOf(task, digest, start.widgetSeed),
      ]);
      const profile =
        (await openProfile(device, profileId).catch(() => undefined)) ??
        (await addProfile(device, profileId).catch(() => undefined));
      const stored = await profile?.readAttempt(attemptId).catch(() => undefined);
      const kept = stored?.attempt.digest === digest ? stored : undefined;
      // What another device left on the server, and this one has not: brought on the sheet.
      const from = works.on()
        ? elsewhere(
            answer.workStoredAt,
            kept?.attempt,
            kept === undefined ? undefined : await profile?.work(attemptId),
          )
        : undefined;
      // The statement's width the attempt began with: its strokes lie on the words drawn so.
      const width = kept === undefined ? statementWidth() : (kept.attempt.statementWidth ?? WIDEST);
      // How it began: as the device kept it, else as this tab began it a moment ago.
      const origin = kept?.attempt.origin ?? originOf(attemptId);
      if (profile !== undefined && kept === undefined) {
        await profile.beginAttempt({
          attemptId,
          digest,
          task,
          statementWidth: width,
          ...(origin === undefined ? {} : { origin }),
        });
      }
      return {
        task,
        digest,
        manifest: manifest?.view,
        textLanguage:
          start.task.textLanguage === ""
            ? manifest?.view.languages.explanation
            : start.task.textLanguage,
        catalog: catalog?.view,
        profile,
        history: kept?.history ?? [],
        ...(from === undefined ? {} : { elsewhere: from }),
        statementWidth: width,
        ...(origin === undefined ? {} : { origin }),
        options: start.answerOptions,
        byTap: start.byTap,
        wordless: start.wordsNotAdmitted,
        answers: answer.items,
        wrongAnswers: answer.wrongAnswers,
        ...(last === undefined ? {} : { lastAnswer: last }),
        ...(widget === undefined ? {} : leftOn(widget, task, kept?.attempt)),
      };
    }

    /**
     * The widget of a task on a widget, from the widgets' domain the deployment names, by the kind
     * its package pins and the seed api drew for the attempt, else one the attempt's ID gives. A kind
     * whose files do not load leaves the task without its widget unless an answer slot is on it.
     */
    async function widgetOf(task: open.Task, digest: string, seed: string) {
      if (task.widget === undefined || widgets === undefined) return undefined;
      const answers = answersOnWidget(task);
      const kind = await readKind(files, digest, task.widget.kind).catch((reason: unknown) => {
        if (answers) throw reason;
        return undefined;
      });
      if (kind === undefined) return undefined;
      return {
        widget: {
          src: bundleSrc(widgets, digest, task.widget.kind),
          bundle: kind.bundle,
          scene: task.widget.scene,
          seed: seed === "" ? seedOf(attemptId) : seed,
        },
        active: widgetTakesPointers(task),
      };
    }
  }, [api, views, files, device, profileId, attemptId, attempt, widgets, holder, works]);

  const again = useAgain(
    profileId,
    attemptId,
    onAttempt,
    read.status === "closed" ? read.origin : undefined,
    lesson?.ahead === true ? undefined : lesson?.begin,
  );
  // A task that cannot be drawn ends the wait from Solve; one read, its sheet ends it as drawn.
  const { end } = useTaskOpening();
  const said = read.status === "failed" || read.status === "closed";
  useEffect(() => {
    if (said) end();
  }, [said, end]);

  if (read.status === "loading") return <SheetLoading />;
  if (read.status === "failed") {
    return (
      <>
        <ProfilePill className="nt-home-bar" />
        <ReadFailed failure={read.failure} onRetry={() => setAttempt((n) => n + 1)} home />
      </>
    );
  }
  // Taken away while it was open, or since it closed, which "Try it again" found out.
  const notAnew = again.failure !== undefined && takenAway(again.failure);
  if (read.status === "closed" && (read.reason === CloseReason.TASK_STOPPED || notAnew)) {
    const { moduleId, digest } = read;
    // Read at the press where it is not known yet: no other close needs the module.
    const moduleOf = async () => {
      if (moduleId !== undefined || digest === undefined) return moduleId;
      const manifest = await views.get(digest, "manifest").catch(() => undefined);
      return manifest?.view.id;
    };
    return (
      <StoppedTask
        anew={notAnew}
        profileId={profileId}
        device={device}
        moduleOf={moduleOf}
        origin={read.origin}
        lesson={lesson}
      />
    );
  }
  if (read.status === "closed") {
    // The screen has no bar of the learner: the profile's pill stands above.
    return (
      <>
        <ProfilePill className="nt-home-bar" />
        <Screen title={words.text("api.attempt-closed")}>
          {read.reason === CloseReason.UNSPECIFIED ? null : (
            <p>{words.text(keyFor(CLOSED_KEYS, read.reason))}</p>
          )}
          {again.failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(again.failure, words)}
            </p>
          )}
          <div className="nt-buttons">
            <button
              type="button"
              aria-disabled={again.pending}
              onClick={() => {
                if (!again.pending) again.start();
              }}
            >
              {words.text("task.again")}
            </button>
            <HomeButton />
          </div>
        </Screen>
      </>
    );
  }
  return (
    <ModuleSheet
      key={read.opened.digest}
      profileId={profileId}
      attemptId={attemptId}
      adult={adult}
      device={device}
      opened={read.opened}
      onAttempt={onAttempt}
      lesson={lesson}
    />
  );
}

/**
 * The widget to go on from what the learner left on it, where it takes the pointers, laid by the
 * seed it was left on; as it is where nothing was left, or on another instance of the task, as an
 * attempt begun anew may be of one.
 */
function leftOn(
  widget: NonNullable<Opened["widget"]>,
  task: open.Task,
  kept: Attempt | undefined,
): Pick<Opened, "widget" | "left"> {
  const left = kept?.widget;
  const same = JSON.stringify(kept?.task?.widget) === JSON.stringify(task.widget);
  if (!widget.active || left === undefined || !same) return { widget };
  const { seed, ...resume } = left;
  return { widget: { ...widget, widget: { ...widget.widget, seed, resume } }, left };
}

/**
 * "Try it again": `BeginAttempt` of the same task, with one key until it is done; in a lesson, of
 * its segment, by `beginSegment`.
 */
function useAgain(
  profileId: string,
  attemptId: string,
  onAttempt: (attemptId: string | undefined) => void,
  origin: AttemptOrigin | undefined,
  beginSegment: LessonSide["begin"] | undefined,
) {
  const api = useApi();
  const holder = useKeyHolder();
  const { language } = useLanguage();
  const key = useRef<string | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  const start = useCallback(() => {
    setPending(true);
    setFailure(undefined);
    const begin = async () => {
      if (beginSegment !== undefined) return (await beginSegment()).attemptId;
      key.current ??= idempotencyKey();
      const answer = await api.learning.beginAttempt({
        profileId,
        idempotencyKey: key.current,
        start: { case: "previousAttemptId", value: attemptId },
        screenLanguage: language,
        ...holder.routeFields(profileId),
      });
      key.current = undefined;
      return answer.attempt?.attemptId;
    };
    void begin()
      .then(
        (next) => {
          if (next === undefined) return;
          if (origin !== undefined) noteOrigin(next, origin);
          onAttempt(next);
        },
        (reason: unknown) => setFailure(parseFailure(reason)),
      )
      .finally(() => setPending(false));
  }, [api, holder, profileId, attemptId, language, onAttempt, origin, beginSegment]);
  return { start, pending, failure };
}
