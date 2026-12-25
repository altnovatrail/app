// The synthetic lesson on signs as the player of a lesson that goes by stages opens it: api on
// connect-es's router — its run, its tasks begun by segment, "lesson done", the module's classes,
// techniques and memo —, the storage on the device's memory, the widgets' domain of a deployment
// on a port nothing answers, and the lesson drawn once the account and the key holder are open.

import {
  AttemptService,
  type SubmitWorkRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  CloseReason,
  EndedSegmentsSchema,
  RefusalSchema,
  RunEndReason,
  RunEndSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type BeginAttemptRequest,
  LearningService,
  LessonState,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { type ReactNode, useEffect, useState } from "react";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { DeploymentProvider } from "../boot/Boot.tsx";
import { Lesson } from "../lesson/Lesson.tsx";
import { KeyHolder } from "../ownkey/holder.ts";
import { KeyHolderProvider } from "../ownkey/OwnKeyContext.tsx";
import type { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { memoryDevice } from "./device.ts";
import { SIGNS, SIGNS_CLASSES, SIGNS_MEMO, SIGNS_TASK, SIGNS_TECHNIQUES } from "./lesson.ts";

export const SIGNS_ID = "olympiad-tasks-1/lesson/attributes";
/** The module's lessons: this one open, and two passed that give the box their techniques. */
const LESSONS = [
  {
    lesson: SIGNS_ID,
    title: "Find it by its signs",
    state: LessonState.OPEN,
    technique: "mark-off",
  },
  {
    lesson: "olympiad-tasks-1/lesson/counting",
    title: "Counting in a picture",
    state: LessonState.PASSED,
    technique: "point-say",
  },
  {
    lesson: "olympiad-tasks-1/lesson/balance",
    title: "Which is heavier",
    state: LessonState.PASSED,
    technique: "swap",
  },
];
const DIGEST = `sha256:${"2".repeat(64)}`;
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const view = (value: unknown, textLanguage = "") => ({
  json: encode(value),
  moduleFormatVersion: "0.12",
  textLanguage,
});

const MANIFEST: open.Manifest = {
  module_format_version: "0.12",
  id: "olympiad-tasks-1",
  version: "3.1.0",
  title: "Olympiad Maths",
  subject: "mathematics",
  audience: { age_categories: ["under_13"] },
  languages: { explanation: "en" },
  authors: [{ name: "NovaTrail" }],
  license: "Apache-2.0",
};

export interface WalkSetup {
  /** The task segments that ended, as api keeps them. */
  readonly ended?: readonly number[];
  /** The task segments not ended whose task is stopped, as the run read at the opening names them. */
  readonly stopped?: readonly number[];
  /**
   * The segments whose task was stopped since the run was read: a begin of each is refused with the
   * segments that are over, or with none named, and the run read again names them.
   */
  readonly stoppedSince?: { readonly segments: readonly number[]; readonly unsaid?: true };
  /** The open attempt's task was taken away: a Check, or its reading by "read", is refused so. */
  readonly away?: "check" | "read";
  /** The attempt the run has open, by its segment. */
  readonly open?: { readonly attemptId: string; readonly segment: number };
  /** A begin of an attempt is refused as one already there. */
  readonly beginTwice?: boolean;
  /** A begin of an attempt answers once this settles. */
  readonly beginAfter?: Promise<void>;
  /** "Lesson done" is refused once, these task segments not ended. */
  readonly taskLeft?: readonly number[];
  /** The stop the device keeps. */
  readonly kept?: number;
  /** api ended the run by this reason: "lesson done" is refused with it. */
  readonly over?: RunEndReason;
  /** "Lesson done" is refused as a task not ended, naming no segment: the run, read again, says. */
  readonly unsaid?: boolean;
  /** After "lesson done" is refused, the run read again is refused as ended, or cannot be read. */
  readonly reread?: "gone" | "down";
  /** The open attempt is read as the lesson's task on the cards, with this seed of api's; "" for none. */
  readonly task?: string;
  /** The open view of the task, in place of the lesson's own on the cards. */
  readonly taskView?: open.Task;
  /**
   * The segments whose task ended on another device since the run was read: a begin of each is refused
   * as not to be begun, with the segments that ended, or with none named.
   */
  readonly endedElsewhere?: { readonly segments: readonly number[]; readonly unsaid?: true };
  /** The attempt another device has begun for the segment: a begin finds it there, and the run names it. */
  readonly begunElsewhere?: string;
  /** The open view of the task of every attempt begun here: another instance of its template. */
  readonly viewAnew?: open.Task;
  /** The attempts closed elsewhere, by which a Check is refused. */
  readonly closed?: readonly string[];
  /** The attempts api says are closed when read. */
  readonly closedAtRead?: readonly string[];
  /** The device the lesson opens on, as another walk left it: a fresh one. */
  readonly device?: Device;
  /** The package's classes, techniques and memo cannot be read. */
  readonly noCatalogs?: boolean;
  /** The files of the package's device part api serves, by the end of their path; 404 for any other. */
  readonly files?: Readonly<Record<string, string>>;
  /** The widgets' domain that serves the bundles of `files`: none answers without it. */
  readonly widgets?: string;
  /** The lesson in place of the one on signs, under its id. */
  readonly lesson?: open.Lesson;
  /** The module's class catalog in place of the lesson on signs' own. */
  readonly classes?: open.Classes;
  /** The language api names the module's texts in: their explanation language unless given. */
  readonly textLanguage?: string;
}

/** The deployment the lesson runs in: its widgets' domain serves nothing, as no port 1 answers, unless a test names one. */
const DEPLOYMENT = {
  format: 2,
  api: "https://api.example.org",
  widgets: "http://127.0.0.1:1",
  signIn: {
    service: "firebase",
    apiKey: "synthetic-web-api-key",
    authDomain: "example-project.firebaseapp.com",
    projectId: "example-project",
    appId: "synthetic-web-app-id",
  },
} as const;

/** Its children once `ready` has settled, nothing before. */
function Ready({
  ready,
  children,
}: {
  readonly ready: Promise<void>;
  readonly children: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let current = true;
    void ready.then(() => {
      if (current) setShown(true);
    });
    return () => {
      current = false;
    };
  }, [ready]);
  return shown ? children : null;
}

/** The lesson on signs on profile p1, and what api was asked and began for it. */
export function walkFixture(setup: WalkSetup = {}) {
  const device = setup.device ?? memoryDevice().device;
  const ended = [...(setup.ended ?? [])];
  const stopped = [...(setup.stopped ?? [])];
  const submitted: SubmitWorkRequest[] = [];
  const attemptClosed = () =>
    refused(Code.FailedPrecondition, create(RefusalSchema, { cause: Cause.ATTEMPT_CLOSED }));
  /** The refusal of an attempt whose task was taken away, which ends its segment. */
  const takenAway = () => {
    const segment = setup.open?.segment;
    if (segment !== undefined && !ended.includes(segment)) ended.push(segment);
    return refused(
      Code.FailedPrecondition,
      create(RefusalSchema, {
        cause: Cause.ATTEMPT_CLOSED,
        data: { case: "closeReason", value: CloseReason.TASK_STOPPED },
      }),
    );
  };
  const asked: string[] = [];
  const begun: BeginAttemptRequest[] = [];
  const endedRuns: string[] = [];
  let refusedDone = false;
  let reread = false;
  const runOf = () => ({
    lessonRunId: "r1",
    lesson: view(setup.lesson ?? SIGNS, setup.textLanguage),
    packageDigest: DIGEST,
    endedSegments: [...ended],
    stoppedSegments: [...stopped],
    ...(setup.open === undefined
      ? {}
      : {
          openAttempt: {
            attemptId: (begun.length > 0 && setup.begunElsewhere) || setup.open.attemptId,
            segment: { lessonRunId: "r1", segment: setup.open.segment },
          },
        }),
  });
  const refused = (code: Code, refusal: ReturnType<typeof create<typeof RefusalSchema>>) =>
    new ConnectError("refused", code, undefined, [{ desc: RefusalSchema, value: refusal }]);
  const routes = (router: ConnectRouter) => {
    router.service(LearningService, {
      getLessonRun(request) {
        asked.push(`run ${request.lessonRunId}`);
        if (reread && setup.reread === "gone") {
          throw refused(
            Code.FailedPrecondition,
            create(RefusalSchema, {
              cause: Cause.RUN_ENDED,
              data: {
                case: "runEnd",
                value: create(RunEndSchema, { reason: RunEndReason.ABANDONED }),
              },
            }),
          );
        }
        if (reread && setup.reread === "down") throw new ConnectError("down", Code.Unavailable);
        return { run: runOf() };
      },
      completeLesson() {
        asked.push("lesson done");
        if (setup.over !== undefined) {
          throw refused(
            Code.FailedPrecondition,
            create(RefusalSchema, {
              cause: Cause.RUN_ENDED,
              data: { case: "runEnd", value: create(RunEndSchema, { reason: setup.over }) },
            }),
          );
        }
        if (setup.unsaid === true) {
          reread = true;
          throw refused(
            Code.FailedPrecondition,
            create(RefusalSchema, { cause: Cause.SEGMENTS_NOT_ENDED }),
          );
        }
        if (setup.taskLeft !== undefined && !refusedDone) {
          refusedDone = true;
          throw refused(
            Code.FailedPrecondition,
            create(RefusalSchema, {
              cause: Cause.SEGMENTS_NOT_ENDED,
              data: {
                case: "endedSegments",
                value: create(EndedSegmentsSchema, {
                  places: [...setup.taskLeft],
                  stoppedPlaces: [...stopped],
                }),
              },
            }),
          );
        }
        return { end: { reason: RunEndReason.PASSED } };
      },
      listLessons() {
        return { lessons: LESSONS, tileLesson: SIGNS_ID };
      },
      async beginAttempt(request) {
        begun.push(request);
        await setup.beginAfter;
        const elsewhere = setup.endedElsewhere;
        const segment = request.start.case === "segment" ? request.start.value.segment : undefined;
        if (elsewhere !== undefined && segment !== undefined) {
          if (elsewhere.segments.some((each) => each === segment || each > segment)) {
            for (const each of elsewhere.segments) if (!ended.includes(each)) ended.push(each);
            throw refused(
              Code.FailedPrecondition,
              create(RefusalSchema, {
                cause: Cause.SEGMENT_UNAVAILABLE,
                ...(elsewhere.unsaid === true
                  ? {}
                  : {
                      data: {
                        case: "endedSegments" as const,
                        value: create(EndedSegmentsSchema, { places: [...ended] }),
                      },
                    }),
              }),
            );
          }
        }
        const since = setup.stoppedSince;
        if (segment !== undefined && since?.segments.includes(segment) === true) {
          for (const each of since.segments) if (!stopped.includes(each)) stopped.push(each);
          throw refused(
            Code.FailedPrecondition,
            create(RefusalSchema, {
              cause: Cause.SEGMENT_UNAVAILABLE,
              ...(since.unsaid === true
                ? {}
                : {
                    data: {
                      case: "endedSegments" as const,
                      value: create(EndedSegmentsSchema, {
                        places: [...ended],
                        stoppedPlaces: [...stopped],
                      }),
                    },
                  }),
            }),
          );
        }
        if (setup.beginTwice === true || setup.begunElsewhere !== undefined) {
          throw refused(Code.AlreadyExists, create(RefusalSchema, { cause: Cause.ALREADY_EXISTS }));
        }
        return {
          attempt: {
            attemptId: `a${begun.length}`,
            packageDigest: DIGEST,
            ...(setup.viewAnew === undefined ? {} : { task: view(setup.viewAnew) }),
          },
        };
      },
      getOpenAttempt(request) {
        asked.push(`attempt ${request.attemptId}`);
        if (setup.away === "read" && request.attemptId === setup.open?.attemptId) throw takenAway();
        if (setup.closedAtRead?.includes(request.attemptId) === true) throw attemptClosed();
        if (setup.task !== undefined) {
          return {
            attempt: {
              wrongAnswers: 0,
              start: {
                task: view(
                  (request.attemptId === setup.open?.attemptId ? undefined : setup.viewAnew) ??
                    setup.taskView ??
                    SIGNS_TASK,
                ),
                packageDigest: DIGEST,
                widgetSeed: setup.task,
                ...(setup.taskView === undefined
                  ? { answerOptions: ["A", "B", "C", "D", "E"] }
                  : {}),
              },
            },
          };
        }
        throw new ConnectError("down", Code.Unavailable);
      },
    });
    router.service(AttemptService, {
      submitWork(request) {
        submitted.push(request);
        if (setup.away === "check" && request.attemptId === setup.open?.attemptId) {
          throw takenAway();
        }
        if (setup.closed?.includes(request.attemptId) === true) throw attemptClosed();
        return {
          items: [{ verdict: "correct", answerSlots: [] }],
          wrongAnswers: 0,
          solved: {},
        };
      },
    });
    const catalog = <T,>(value: T) => {
      if (setup.noCatalogs === true) throw new ConnectError("gone", Code.NotFound);
      return value;
    };
    router.service(PackageService, {
      getManifest: () => ({ manifest: view(MANIFEST, setup.textLanguage) }),
      getClasses: () =>
        catalog({ classes: view(setup.classes ?? SIGNS_CLASSES, setup.textLanguage) }),
      getTechniques: () => catalog({ techniques: view(SIGNS_TECHNIQUES) }),
      getMemo: () => catalog({ memo: view(SIGNS_MEMO) }),
    });
  };
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) => createRouterTransport(routes, { transport: { interceptors } }),
  });
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: { check: async () => {} } as unknown as PackageChecks,
    files: new DeviceFiles({
      api: "https://api.example.org",
      withdrawn: () => {},
      fetch: async (input) => {
        const url = String(input);
        const found = Object.entries(setup.files ?? {}).find(([end]) => url.endsWith(end));
        return found === undefined ? new Response("", { status: 404 }) : new Response(found[1]);
      },
    }),
  };
  const holder = new KeyHolder({
    read: async () => undefined,
    keep: async () => "saved",
    drop: async () => {},
  });
  const ready = (async () => {
    await setAccount(device, "account-1");
    if (setup.kept !== undefined) {
      const profile = await addProfile(device, "p1");
      await profile?.saveLesson({
        lessonId: SIGNS_ID,
        digest: DIGEST,
        passageId: "r1",
        view: setup.lesson ?? SIGNS,
        place: 1,
        demo: {},
        walk: { stop: setup.kept },
      });
    }
    await holder.open("p1");
  })();
  const element = (
    <Ready ready={ready}>
      <DeploymentProvider
        value={setup.widgets === undefined ? DEPLOYMENT : { ...DEPLOYMENT, widgets: setup.widgets }}
      >
        <ApiProvider value={api}>
          <KeyHolderProvider holder={holder}>
            <PackagesProvider value={packages}>
              <TaskOpeningProvider>
                <Lesson
                  profileId="p1"
                  open={{
                    kind: "run",
                    run: { lessonRunId: "r1", lesson: SIGNS_ID, packageDigest: DIGEST },
                  }}
                  device={device}
                  onBegan={() => {}}
                  onEnded={(runId) => endedRuns.push(runId)}
                />
              </TaskOpeningProvider>
            </PackagesProvider>
          </KeyHolderProvider>
        </ApiProvider>
      </DeploymentProvider>
    </Ready>
  );
  const kept = async () => (await openProfile(device, "p1"))?.readLesson(SIGNS_ID, DIGEST, "r1");
  return { element, ready, asked, begun, submitted, endedRuns, kept, device };
}
