// A task of a module the engine gave, on the sheet of a task from paper in the browser, with the
// canvas element itself: its text and picture drawn as the statement, the options api gave on the
// tracing paper, a tap of one sent at once as the answer with no work and what it came to drawn on
// it, the options as the attempt left them, the line of an own key's limit on a Check not checked,
// Check on a slot bound choice, "You chose" and Try again, the options open at once where a tap is
// the answer or the profile answers so, and the hints there with no AI, Correct and Next task by the engine,
// Check after Correct on a written answer, the pill of the task skill, the
// module's own hint, the panel's question field, and grown-up mode on its attempt; under "Show
// where" the rung's words asked at once with the strokes, an option tapped's too, the line marker
// laid from the crop of the strokes onto the work, its pop-over and More hint, and under
// "Questions only" the words and More hint in the panel; a task begun on
// the cognitive map, its way back to the map,
// Next task across the modules and the goal's area on its heading — with api on connect-es's
// router and the storage on the device's memory.
import "@altnovatrail/canvas";
import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ConsentScope,
  HintMode,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Action,
  type AskGrownUpRequest,
  type AskTutorRequest,
  AttemptService,
  type GetCheckProgressRequest,
  type GetCorrectAnswerWordsRequest,
  type GetRungWordsRequest,
  type GetRungWordsResponseSchema,
  MarkKind,
  type RaiseRungRequest,
  type RaiseRungResponseSchema,
  type ReportProblemRequest,
  type SubmitWorkRequest,
  type SubmitWorkResponseSchema,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  ChoiceKind,
  CloseReason,
  LimitCause,
  RefusalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { GetDebugResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/debug_pb.js";
import {
  type BeginAttemptRequest,
  type ChooseNextRequest,
  type GetOpenAttemptRequest,
  LearningService,
  type OpenAttemptSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import { ProgressService } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { WorkService } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { CanvasElement, HistoryEvent } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { type Timestamp, timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { type ReactNode, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { outcomeText } from "../api/words.ts";
import { formatHash } from "../app/hash.ts";
import { COGNITIVE_MAP } from "../app/router.ts";
import { TaskOpeningProvider, useTaskOpening } from "../app/TaskOpening.tsx";
import * as gate from "../debug/gate.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import { WORDS } from "../i18n/words.ts";
import { type AttemptOrigin, originOf } from "../next/origin.ts";
import { noKeyHolder } from "../ownkey/holder.ts";
import { KeyHolderProvider } from "../ownkey/OwnKeyContext.tsx";
import type { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { CARD_ROOM } from "../solving/parts.tsx";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { Task } from "../task/TaskRoute.tsx";
import { settledViolations, smallTargets } from "../test/a11y.ts";
import { routedApi } from "../test/api.ts";
import { busyPage } from "../test/busy.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSpeech, voice } from "../test/speech.ts";
import { WorksServer } from "../test/works.ts";
import type { Speech } from "../voice/speech.ts";
import { SpeechProvider, VoicingProvider } from "../voice/VoicingContext.tsx";
import type { LessonSide } from "./ModuleSheet.tsx";
import { PROGRESS_FIRST_MS } from "./progress.ts";
import {
  PAPER_LETTERS,
  statementPicture,
  statementPictureOf,
  statementWidth,
} from "./statement.ts";

beforeEach(async () => {
  await page.viewport(1194, 834);
});
afterEach(() => cleanup());

const D1 = `sha256:${"1".repeat(64)}`;
const MODULE = "example/olympiad";
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const SLOW = { timeout: 15_000 };

const MANIFEST = {
  module_format_version: "0.13",
  id: MODULE,
  version: "1.0.0",
  title: "Olympiad",
  subject: "mathematics",
  audience: { age_categories: ["under_13"], grades: [1, 2, 3] },
  languages: { explanation: "en" },
  authors: [{ name: "The NovaTrail authors" }],
  license: "Apache-2.0",
};

const TEXT = "The year begins in January. Which month comes after November?";

/** A task answered by an option alone, with a picture under its text. */
const CHOICE: open.Task = {
  id: "months",
  statement: [{ text: TEXT }, { picture: "calendar.png", alt: "A calendar", width: 120 }],
  canvas: { kind: "handwriting_sheet" },
  givens: ["The year begins in January"],
  unknown: "The month after November",
  items: [{ answer_slots: [{ binding: "choice", options: ["October", "December", "January"] }] }],
};

/** The options api gives with the attempt of `CHOICE`: the slot's own. */
const MONTHS = ["October", "December", "January"];

/** A task whose one answer is written anywhere, with the options api gives it. */
const COUNT: open.Task = {
  id: "count",
  statement: [{ text: "How many matches are in the picture?" }],
  canvas: { kind: "handwriting_sheet" },
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
};

/** A statement as tall as the room over a panel from below. */
const LONG: open.Task["statement"] = Array.from({ length: 9 }, (_, i) => ({
  text: `Row ${i + 1} has ${i + 3} matches.`,
}));

/** A task whose answer is written, with a question of its own. */
const WRITTEN: open.Task = {
  id: "sum",
  statement: [{ text: "Fill in the missing number." }],
  canvas: { kind: "handwriting_sheet" },
  items: [{ text: "14 + 28 =", answer_slots: [{ binding: "anywhere" }] }],
};

const SKILLS = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    months: { title: "Months", assessability: "verdict" },
  },
};

interface Setup {
  readonly task?: open.Task;
  /** The options api gives with the attempt: `CHOICE`'s own, none on another task. */
  readonly options?: readonly string[];
  /** The verdicts of the attempt's last submission, as it opens. */
  readonly answers?: MessageInitShape<typeof OpenAttemptSchema>["items"];
  /** The attempt's last answer, as it opens: the options left and the one taken out. */
  readonly lastAnswer?: { readonly answerOptions: string[]; readonly removedOption: string };
  readonly adult?: boolean;
  /** The calls api refuses, as unavailable. */
  readonly refuse?: readonly ("begin" | "skill")[];
  /** What of the module's skills does not come till the test says so; "gone", it is connected no more. */
  readonly skillsOf?: { down?: "lists" | "map" | "gone" | undefined };
  /** What the choice of the task skill waits on before api keeps it. */
  readonly skillHeld?: Promise<void>;
  /** ChooseNext gives a task of the module, not nothing. */
  readonly chooses?: boolean;
  /** The calls api answers that the task was taken away while it was open. */
  readonly away?: readonly ("work" | "hint" | "ask" | "grown" | "rung" | "raise" | "explain")[];
  /** The beginnings api refuses, whose task is given to nobody any more: a choice's ID, or an attempt's. */
  readonly gone?: readonly string[];
  /** The answer to a Check. */
  readonly answer?: (
    request: SubmitWorkRequest,
  ) => MessageInitShape<typeof SubmitWorkResponseSchema>;
  /** What a Check waits on before api answers it. */
  readonly held?: Promise<void>;
  /** What the words of a rung wait on before api gives them. */
  readonly wordsHeld?: Promise<void>;
  /** The language of the interface: English. */
  readonly language?: Language;
  /** The language api names the task's open view in; none, as an api before the text language. */
  readonly textLanguage?: string;
  /** The attempt the device already keeps, begun with this width of its statement, or none. */
  readonly kept?: { readonly statementWidth?: number; readonly origin?: AttemptOrigin };
  /** What the device already holds of its writing, and the server's works, where the consent names them. */
  readonly works?: {
    readonly server: WorksServer;
    readonly held?: readonly HistoryEvent[];
    /** When the server had all of it, by the device's mark. */
    readonly at?: string;
  };
  /** Solve waits for the task, whose statement's picture is not drawn the first time. */
  readonly undrawn?: true;
  /** The profile's hint mode is "Questions only"; none, "Show where", every profile's own. */
  readonly questionsOnly?: true;
  /** The consent does not name the learner's own questions, and its giver is asked anew. */
  readonly questionsClosed?: () => void;
  /** The synthesis of a profile whose voicing is on. */
  readonly speech?: Speech;
  /** The ladder ends: past its third rung api gives no words, and Hint gives the third's. */
  readonly ladder?: true;
  /** How the task's answer goes, as api says with the attempt. */
  readonly goes?: { readonly byTap?: boolean; readonly wordsNotAdmitted?: boolean };
  /** The same of the attempt begun anew on the sheet. */
  readonly goesAnew?: { readonly byTap?: boolean; readonly wordsNotAdmitted?: boolean };
  /** The open view of every attempt begun on the sheet: the same, or another instance of a template. */
  readonly taskAnew?: open.Task;
  /** An adult turned on "Answer by a tap" of the profile. */
  readonly answersByTap?: true;
  /** The provider of the key the tab holds. */
  readonly ownKey?: string;
  /** The words of a rung come with the line marker at this box of the crop of the strokes sent. */
  readonly marker?: readonly [number, number, number, number];
  /** What a request for the words of a rung comes to, by how many came before; none, its words. */
  readonly rung?: (n: number) => MessageInitShape<typeof GetRungWordsResponseSchema> | ConnectError;
  /** What a question comes to, by how many came before; none, its words. */
  readonly told?: (n: number) => string | ConnectError;
  /** The task is a lesson's, of its stage of practice. */
  readonly lesson?: true;
  /** What "More hint" comes with beside its words. */
  readonly raised?: MessageInitShape<typeof RaiseRungResponseSchema>;
}

/** Solve pressed: the wait for the task begins as the screen opens. */
function Pressed() {
  const { begin } = useTaskOpening();
  useEffect(() => {
    begin();
  }, [begin]);
  return null;
}

/** The task of the attempt open, as the screen has it: one begun anew in place stays on its sheet. */
function Shown({
  device,
  adult,
  attempts,
  lesson,
}: {
  readonly device: Device;
  readonly adult: boolean;
  readonly lesson?: LessonSide | undefined;
  readonly attempts: (string | undefined)[];
}) {
  const [shown, setShown] = useState("a1");
  return (
    <Task
      key={shown}
      profileId="p1"
      attemptId={shown}
      device={device}
      adult={adult}
      {...(lesson === undefined ? {} : { lesson })}
      onAttempt={(id, inPlace) => {
        attempts.push(id);
        if (id !== undefined && inPlace !== true) setShown(id);
      }}
    />
  );
}

/** The lesson whose task the sheet has. */
const LESSON: LessonSide = {
  onBack: () => {},
  onNext: () => {},
  begin: () => Promise.reject(new Error("no attempt is begun")),
  pill: <span>On your own</span>,
  title: "Months in a row",
  heading: "Months in a row",
};

/** A PNG of a calendar, 60 × 30, as the module's media gives it. */
async function calendarPng(): Promise<Blob> {
  const canvas = new OffscreenCanvas(60, 30);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context");
  context.fillStyle = "#336699";
  context.fillRect(0, 0, 60, 30);
  return canvas.convertToBlob({ type: "image/png" });
}

/** The profile's voicing on, by the synthesis given; none, and the screen is silent. */
function Voiced({
  speech,
  device,
  children,
}: {
  readonly speech: Speech | undefined;
  readonly device: Device;
  readonly children: ReactNode;
}) {
  if (speech === undefined) return children;
  const profile = create(ProfileSchema, {
    profileId: "p1",
    presentationStyle: { voicing: { enabled: true } },
  });
  return (
    <SpeechProvider value={speech}>
      <VoicingProvider
        profile={profile}
        device={device}
        place="task"
        onSaved={() => {}}
        onFailed={() => {}}
      >
        {children}
      </VoicingProvider>
    </SpeechProvider>
  );
}

const storedAtOf = (at: Timestamp | undefined) => (at === undefined ? {} : { workStoredAt: at });

async function renderSheet(setup: Setup = {}) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  const task = setup.task ?? CHOICE;
  if (setup.kept !== undefined) {
    const profile = await addProfile(device, "p1");
    if (profile === undefined) throw new Error("no profile");
    await profile.beginAttempt({ attemptId: "a1", digest: D1, task, ...setup.kept });
    const { held, at } = setup.works ?? {};
    if (held !== undefined) await profile.replaceHistory("a1", held);
    if (held !== undefined && at !== undefined) {
      await profile.markStored("a1", { history: held.length, submissions: 0, at });
    }
  }
  const submitted: SubmitWorkRequest[] = [];
  const begun: BeginAttemptRequest[] = [];
  const opened: GetOpenAttemptRequest[] = [];
  const chosen: ChooseNextRequest[] = [];
  const rungs: GetRungWordsRequest[] = [];
  const corrects: GetCorrectAnswerWordsRequest[] = [];
  const raises: RaiseRungRequest[] = [];
  const grown: AskGrownUpRequest[] = [];
  const asked: AskTutorRequest[] = [];
  const progress: GetCheckProgressRequest[] = [];
  const reports: ReportProblemRequest[] = [];
  const hints: string[] = [];
  const skills: string[] = [];
  const fetched: string[] = [];
  let taskSkill = "";
  let wrong = 0;
  const refused = (call: "begin" | "skill") => setup.refuse?.includes(call) === true;
  const unlessAway = (call: NonNullable<Setup["away"]>[number]) => {
    if (setup.away?.includes(call)) throw closedFor(CloseReason.TASK_STOPPED);
  };
  // The model places the first mistake only by the work sent.
  const marksOf = (worked: boolean) => {
    const box = setup.marker;
    if (box === undefined || !worked) return [];
    const [ymin, xmin, ymax, xmax] = box;
    return [
      {
        kind: MarkKind.LINE_MARKER,
        place: { case: "cropBox" as const, value: { ymin, xmin, ymax, xmax } },
      },
    ];
  };
  const api = routedApi((router) => {
    if (setup.works !== undefined) setup.works.server.routes(router);
    else {
      router.service(WorkService, {
        putWork: (request) => ({ work: { attemptId: request.work?.attemptId ?? "" } }),
      });
    }
    router.service(AccountService, {
      verifyPin: ({ pin }) => ({ check: { matches: pin === "5555", attemptsLeft: 2 } }),
    });
    router.service(LearningService, {
      getOpenAttempt: (request) => ({
        attempt: {
          start: {
            ...(opened.push(request) > 0 ? setup.goes : {}),
            attemptId: request.attemptId,
            task: {
              json: encode((request.attemptId === "a1" ? undefined : setup.taskAnew) ?? task),
              moduleFormatVersion: "0.13",
              ...(setup.textLanguage === undefined ? {} : { textLanguage: setup.textLanguage }),
            },
            packageDigest: D1,
            answerOptions: [...(setup.options ?? (task === CHOICE ? MONTHS : []))],
          },
          items: setup.answers ?? [],
          wrongAnswers: setup.lastAnswer === undefined ? 0 : 1,
          ...(setup.lastAnswer === undefined ? {} : { lastAnswer: setup.lastAnswer }),
          ...storedAtOf(setup.works?.server.works.get(request.attemptId)?.storedAt),
        },
      }),
      beginAttempt(request) {
        begun.push(request);
        if (refused("begin")) throw new ConnectError("a refusal", Code.InvalidArgument);
        const from = request.start.value;
        if (typeof from === "string" && setup.gone?.includes(from)) {
          throw refusalOf(Cause.NO_CURRENT_VERSION);
        }
        return {
          attempt: {
            attemptId: `a${begun.length + 1}`,
            packageDigest: D1,
            ...(setup.taskAnew === undefined
              ? {}
              : { task: { json: encode(setup.taskAnew), moduleFormatVersion: "0.13" } }),
            ...setup.goesAnew,
          },
        };
      },
      chooseNext(request) {
        chosen.push(request);
        if (setup.chooses) return { choice: { kind: ChoiceKind.TASK, choiceId: "choice-3" } };
        return { choice: { kind: ChoiceKind.NOTHING } };
      },
    });
    router.service(AttemptService, {
      async submitWork(request) {
        submitted.push(request);
        await setup.held;
        unlessAway("work");
        if (setup.answer !== undefined) {
          const given = setup.answer(request);
          wrong = given.wrongAnswers ?? wrong;
          return given;
        }
        const value = request.tappedChoices[0]?.value;
        const right = value === "December";
        if (!right) wrong += 1;
        const verdict = right ? "correct" : "not_yet";
        return {
          items: [
            {
              verdict,
              answerSlots: [
                { answerSlot: { item: 1, slot: 1 }, verdict, ...(value ? { value } : {}) },
              ],
            },
          ],
          wrongAnswers: wrong,
          ...(right
            ? {
                solved: {},
                next: {
                  next: {
                    case: "choice",
                    value: { kind: ChoiceKind.TASK, choiceId: "choice-2" },
                  },
                },
              }
            : {}),
        };
      },
      getCheckProgress(request) {
        progress.push(request);
        return { going: false };
      },
      async getRungWords(request) {
        rungs.push(request);
        await setup.wordsHeld;
        unlessAway("rung");
        if (setup.ladder && (request.wrongAnswers ?? 0) > 3) throw refusalOf(Cause.NO_MORE_WORDS);
        const given = setup.rung?.(rungs.length - 1);
        if (given instanceof ConnectError) throw given;
        return {
          rung: request.wrongAnswers ?? 1,
          words: "Count the months from January.",
          marks: marksOf(request.work !== undefined),
          ...given,
        };
      },
      raiseRung(request) {
        raises.push(request);
        unlessAway("raise");
        if (request.rung >= 3) throw refusalOf(Cause.NO_MORE_WORDS);
        // With no words of a model: the simpler case at once, the last rung.
        if (setup.goes?.wordsNotAdmitted) {
          return {
            rung: 3,
            words: "Try a simpler one first: which month comes after January?",
            outcome: { cause: Cause.NOT_ADMITTED },
          };
        }
        return {
          rung: request.rung + 1,
          words: `Hint ${request.rung + 1}: count on from November.`,
          marks: marksOf(request.work !== undefined),
          ...setup.raised,
        };
      },
      getCorrectAnswerWords(request) {
        corrects.push(request);
        return { words: "Well done: December closes the year." };
      },
      getHint({ attemptId }) {
        hints.push(attemptId);
        unlessAway("hint");
        return setup.ladder
          ? {
              hint: { case: "rung", value: { rung: 3, words: "Start from October.", lastRung: 3 } },
            }
          : {
              hint: { case: "techniques", value: { techniqueIds: ["count-on"] } },
              leadingQuestion: "Which month is the last one?",
            };
      },
      explainDifferently() {
        unlessAway("explain");
        return { words: "Start from October." };
      },
      reportProblem(request) {
        reports.push(request);
        return { reportId: "r1" };
      },
      askTutor(request) {
        asked.push(request);
        unlessAway("ask");
        const told = setup.told?.(asked.length - 1);
        if (told instanceof ConnectError) throw told;
        return { words: told ?? "Which month comes after November?" };
      },
      async askGrownUp(request) {
        grown.push(request);
        unlessAway("grown");
        return { words: "Done: the answer is circled.", strokes: [], erase: [] };
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => {
        if (setup.skillsOf?.down === "lists") {
          throw new ConnectError("a refusal", Code.InvalidArgument);
        }
        if (setup.skillsOf?.down === "gone") return { modules: [] };
        return {
          modules: [{ moduleId: MODULE, packageDigest: D1, ...(taskSkill ? { taskSkill } : {}) }],
        };
      },
      async setTaskSkill(request) {
        skills.push(request.skill);
        await setup.skillHeld;
        if (refused("skill")) throw new ConnectError("a refusal", Code.InvalidArgument);
        taskSkill = request.skill;
        return { modules: [{ moduleId: MODULE, packageDigest: D1, taskSkill }] };
      },
    });
    router.service(ProgressService, {
      getSkillMap: () => {
        if (setup.skillsOf?.down === "map") {
          throw new ConnectError("a refusal", Code.InvalidArgument);
        }
        return { packageDigest: D1, skills: [{ skill: "counting" }, { skill: "months" }] };
      },
    });
    router.service(PackageService, {
      getManifest: () => ({ manifest: { json: encode(MANIFEST), moduleFormatVersion: "0.13" } }),
      getTechniques: () => ({
        techniques: {
          json: encode({
            techniques: { "count-on": { title: "Count on", description: "One by one." } },
          }),
          moduleFormatVersion: "0.13",
        },
      }),
      getSkillGraph: () => ({
        skillGraph: { json: encode(SKILLS), moduleFormatVersion: "0.13" },
        skillTiers: { counting: 1, months: 1 },
      }),
    });
  });
  const picture = await calendarPng();
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: { check: vi.fn(async () => {}) } as unknown as PackageChecks,
    files: new DeviceFiles({
      api: "https://api.example.org",
      withdrawn: () => {},
      fetch: async (url) => {
        fetched.push(String(url));
        return new Response(picture);
      },
    }),
  };
  const attempts: (string | undefined)[] = [];
  const language = setup.language ?? "en";
  const learner = {
    learner: {
      profileId: "p1",
      hintMode: setup.questionsOnly ? HintMode.QUESTIONS_ONLY : HintMode.SHOW_WHERE,
      answerByTap: setup.answersByTap === true,
      consent: {
        giver: ConsentGiver.PARENT,
        need: ConsentNeed.NONE,
        renewalDue: setup.questionsClosed !== undefined,
        closed: [
          ...(setup.questionsClosed === undefined ? [] : [ConsentScope.OWN_QUESTIONS]),
          ...(setup.works === undefined ? [ConsentScope.STORED_WORKS] : []),
        ],
      },
    },
    ...(setup.questionsClosed === undefined ? {} : { answerRenewal: setup.questionsClosed }),
  } as unknown as Learner;
  const holder = noKeyHolder();
  if (setup.ownKey !== undefined) {
    vi.spyOn(holder, "routeFields").mockReturnValue({ ownKeyProvider: setup.ownKey });
  }
  const opening = () => (
    <TaskOpeningProvider>
      {setup.undrawn ? <Pressed /> : null}
      <Voiced speech={setup.speech} device={device}>
        <Shown
          device={device}
          adult={setup.adult ?? false}
          attempts={attempts}
          lesson={setup.lesson && LESSON}
        />
      </Voiced>
    </TaskOpeningProvider>
  );
  const screenOf = () =>
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <KeyHolderProvider holder={holder}>
            {setup.questionsOnly || setup.answersByTap || setup.works || setup.questionsClosed ? (
              <LearnerProvider value={learner}>{opening()}</LearnerProvider>
            ) : (
              opening()
            )}
          </KeyHolderProvider>
        </PackagesProvider>
      </ApiProvider>,
      language,
    );
  const { rerender } = render(screenOf());
  if (setup.undrawn) {
    await screen.findByRole("button", { name: WORDS[language].text("boot.retry") }, SLOW);
  } else {
    await screen.findByRole(
      "heading",
      {
        name: setup.lesson
          ? LESSON.title
          : new RegExp(`^${WORDS[language].text("paper.module-task")}`),
      },
      SLOW,
    );
  }
  // A tap comes at once, with no press of the browser, and the effects of the render that drew the
  // sheet would otherwise run after it — late under load, in WebKit — and put away what the tap
  // began. React runs a render's effects before it starts another: the same tree drawn again.
  rerender(screenOf());
  return {
    device,
    submitted,
    opened,
    begun,
    chosen,
    rungs,
    corrects,
    raises,
    grown,
    asked,
    hints,
    skills,
    fetched,
    attempts,
    progress,
    reports,
    checked: packages.checks.check as unknown as ReturnType<typeof vi.fn>,
  };
}

/** A refusal for this cause, as api sends one. */
function refusalOf(cause: Cause): ConnectError {
  return new ConnectError("a refusal", Code.FailedPrecondition, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

/** A refusal that the attempt has closed, with why, as api sends one. */
function closedFor(reason: CloseReason): ConnectError {
  return new ConnectError("a refusal", Code.FailedPrecondition, undefined, [
    {
      desc: RefusalSchema,
      value: create(RefusalSchema, {
        cause: Cause.ATTEMPT_CLOSED,
        data: { case: "closeReason", value: reason },
      }),
    },
  ]);
}

/** The sheet shown. */
function sheet(): CanvasElement & { zoom: number } {
  const element = document.querySelector<CanvasElement & { zoom: number }>("novatrail-canvas");
  if (element === null) throw new Error("no sheet");
  return element;
}

/**
 * The tracing paper where the element lays it once its picture is read, a little after the sheet
 * is drawn: an option tapped before then comes on a paper about to move, and the marks of its
 * words would stand on a work the sheet no longer shows.
 */
async function paperLaid(): Promise<void> {
  let was: string | undefined;
  await expect
    .poll(
      async () => {
        // The element hears of the window's new size with a frame, and lays the paper anew by it.
        for (let n = 0; n < 2; n += 1) await new Promise((done) => requestAnimationFrame(done));
        const now = JSON.stringify(sheet().tracing);
        // A picture not read yet leaves the paper at the place it is given before it is laid.
        const still = now === was && laidOut().box(".tracing-cover").height > 0;
        was = now;
        return still;
      },
      { interval: 250 },
    )
    .toBe(true);
}

/** The sheet and its options at rest: the same through frames that outlast its way, of 260 ms. */
async function sheetRests(): Promise<void> {
  const stands = () => {
    const { box, at } = laidOut();
    const { top, bottom } = box(".tracing-choices .options");
    return JSON.stringify([at(), top, bottom]);
  };
  for (let was: string | undefined; was !== stands(); ) {
    was = stands();
    await new Promise((done) => setTimeout(done, 400));
    for (let n = 0; n < 6; n += 1) await new Promise((done) => requestAnimationFrame(done));
  }
}

/**
 * Turns the window with the sheet laid on it, the page hearing of its new size before the canvas
 * does, as in a window of any browser. The tests' frame is sized by a style of the runner's page, and
 * in Firefox its canvas would hear first, its own `resize` coming a frame late: it is told here, as
 * soon as the frame has its size.
 */
async function turn(width: number, height: number): Promise<void> {
  const sized = new MutationObserver(() => {
    // The runner's page laid, and the frame in it.
    window.frameElement?.getBoundingClientRect();
    if (innerWidth === width) window.dispatchEvent(new Event("resize"));
  });
  sized.observe(window.parent.document.body, { attributeFilter: ["style"] });
  await page.viewport(width, height);
  sized.disconnect();
}

/** A tap on an option of the tracing paper, as the element tells one. */
function tap(option: number) {
  sheet().dispatchEvent(
    new CustomEvent("optiontap", { detail: { option }, bubbles: true, composed: true }),
  );
}

/**
 * A stroke on the sheet after those it holds, a line lower each, given to it and told as the
 * element tells one.
 */
function writeOn(element: CanvasElement) {
  const from = element.history.length;
  const write: HistoryEvent = {
    kind: "write",
    t: 30 + from,
    stroke: {
      id: from + 1,
      kind: "pen",
      points: [
        { x: 300, y: 900 + 100 * from, t: 10, p: 0.5 },
        { x: 340, y: 960 + 100 * from, t: 30, p: 0.5 },
      ],
    },
  };
  element.history = [...element.history, write];
  element.dispatchEvent(
    new CustomEvent("historychange", { detail: { from, events: [write] }, bubbles: true }),
  );
}

/** A press of the line marker, as the element tells one, at this place of the viewport. */
function pressMarker() {
  sheet().dispatchEvent(
    new CustomEvent("markpress", {
      detail: { mark: 0, rect: { x: 300, y: 300, width: 300, height: 44 } },
      bubbles: true,
      composed: true,
    }),
  );
}

const row = () => within(document.querySelector<HTMLElement>(".nt-task-row") as HTMLElement);
const panel = () => within(screen.getByRole("complementary", { name: "Tutor" }));

it("opens a module's task on the sheet: its text and picture drawn, the options api gave on the tracing paper", async () => {
  const { fetched } = await renderSheet();
  const paper = sheet().paper;
  expect(paper?.source).toBe("module");
  expect(paper?.options).toEqual(MONTHS);
  expect(sheet().chosen).toBeUndefined();
  expect(sheet().optionVerdicts).toEqual([null, null, null]);
  expect(sheet().reading).toBeUndefined();
  expect(fetched.some((url) => url.endsWith("media/calendar.png"))).toBe(true);
  // The picture of the text and the calendar is taller than the text's alone.
  const drawn = await createImageBitmap(paper?.statement as Blob);
  const text = await createImageBitmap(await statementPicture(TEXT));
  expect(drawn.width).toBe(text.width);
  expect(drawn.height).toBeGreaterThan(text.height);
  // No counter of a page's tasks: the pill of the task skill in its place.
  expect(screen.queryByRole("button", { name: /^Tasks, / })).toBeNull();
});

it("draws a picture that does not decode as nothing, and the text alone as before", async () => {
  const lost = new Blob(["not a picture"], { type: "image/png" });
  const alone = await createImageBitmap(await statementPictureOf([{ text: TEXT }]));
  const withLost = await createImageBitmap(
    await statementPictureOf([{ text: TEXT }, { picture: lost }]),
  );
  expect(withLost.height).toBe(alone.height);
  const wide = await createImageBitmap(
    await statementPictureOf([{ text: TEXT }, { picture: await calendarPng() }]),
  );
  expect(wide.height).toBeGreaterThan(alone.height);
});

it("draws a statement before a busy page's next task, and one with a picture as the picture is decoded", async () => {
  const calendar = await calendarPng();
  const busy = busyPage();
  await expect.poll(() => busy.tasks()).toBeGreaterThan(2);
  const before = busy.tasks();
  const text = await statementPictureOf([{ text: TEXT }]);
  expect(busy.tasks()).toBe(before);
  // The encoding the page puts off till it is idle never comes here: the statement waits for none.
  const late = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(() => {});
  onTestFinished(() => late.mockRestore());
  const whole = await statementPictureOf([{ text: TEXT }, { picture: calendar }]);
  const heightOf = async (picture: Blob) => (await createImageBitmap(picture)).height;
  expect(await heightOf(whole)).toBeGreaterThan(await heightOf(text));
});

/** Five options in one row, 163 CSS px each, a letter's mark over a square, at two pixels a px. */
async function optionsPng(): Promise<Blob> {
  const canvas = new OffscreenCanvas(1628, 348);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context");
  for (let n = 0; n < 5; n++) {
    context.fillRect(24 + n * 320 + 130, 30, 40, 30);
    context.fillRect(24 + n * 320 + 40, 90, 220, 220);
  }
  return canvas.convertToBlob({ type: "image/png" });
}

/** The inked runs of a row of a picture, by the share of its height the row lies at. */
async function runsAt(picture: Blob, share: number): Promise<number[]> {
  const bitmap = await createImageBitmap(picture);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, Math.round(bitmap.height * share), bitmap.width, 1);
  const runs: number[] = [];
  for (let x = 0, run = 0; x < bitmap.width; x++) {
    if ((data[x * 4] ?? 255) < 128) run++;
    else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  return runs;
}

it("draws a row of picture options in two rows on a phone's paper, and as the module drew it on a wide one", async () => {
  const picture = await optionsPng();
  const piece = { picture, width: 814 };
  const drawn = (options: number | undefined, width: number) =>
    statementPictureOf([options === undefined ? piece : { ...piece, options }], width);
  // 702 px across the five of them: three of 220 of the picture's pixels, 21 apart.
  const phone = await drawn(5, 798);
  const above = await runsAt(phone, 0.35);
  expect(above).toHaveLength(3);
  // On the screen of a phone 390 wide a px of it is 16 / 44 CSS px.
  for (const run of above) expect((run * 16) / 44).toBeGreaterThan(75);
  expect(await runsAt(phone, 0.8)).toHaveLength(2);
  // Its words name no options, or more than it shows, or the paper is wide: one row, as it was.
  for (const [options, width] of [
    [undefined, 798],
    [4, 798],
    [5, 1200],
  ] as const) {
    const same = await drawn(options, width);
    expect(await runsAt(same, 0.5)).toHaveLength(5);
    expect(new Uint8Array(await same.arrayBuffer())).toEqual(
      new Uint8Array(await (await drawn(undefined, width)).arrayBuffer()),
    );
  }
});

/** The device's screen, `width` × `height` CSS px, till the test ends. */
function onScreen(width: number, height: number): void {
  const across = vi.spyOn(window.screen, "width", "get").mockReturnValue(width);
  const down = vi.spyOn(window.screen, "height", "get").mockReturnValue(height);
  onTestFinished(() => {
    across.mockRestore();
    down.mockRestore();
  });
}

it("draws a statement on a phone in a narrower column, its letters 16 px on a paper across the screen", async () => {
  // The narrower side less the bar of tools and the gaps, at 16 px a letter of 44 px.
  for (const [side, width] of [
    [390, 798],
    [414, 864],
    [320, 640],
    [834, 1200],
    [1194, 1200],
  ] as const) {
    expect(statementWidth(side)).toBe(width);
  }
  const long = `${TEXT} ${TEXT}`;
  const narrow = await createImageBitmap(await statementPicture(long, 798));
  const wide = await createImageBitmap(await statementPicture(long, 1200));
  expect(narrow.width).toBe(798);
  expect(wide.width).toBe(1200);
  // The same letters on more lines.
  expect(narrow.height).toBeGreaterThan(wide.height);
  // The device's narrower side, a turn of it the same.
  onScreen(844, 390);
  expect((await createImageBitmap(await statementPicture(TEXT))).width).toBe(798);
});

for (const [width, height, drawn, letters] of [
  [390, 844, 798, "22.06"],
  [1194, 834, 1200, "14.67"],
] as const) {
  it(`draws a module's task ${drawn} px wide on a ${width} × ${height} screen, and tells the sheet its letters`, async () => {
    onScreen(width, height);
    await page.viewport(width, height);
    await renderSheet();
    const picture = await createImageBitmap(sheet().paper?.statement as Blob);
    expect(picture.width).toBe(drawn);
    expect(sheet().style.getPropertyValue(PAPER_LETTERS)).toBe(letters);
  });
}

it("keeps the width a module's attempt began with, so that its strokes lie on the same words", async () => {
  onScreen(390, 844);
  await page.viewport(390, 844);
  const { device } = await renderSheet();
  await expect.poll(() => sheet().paper).toBeDefined();
  const kept = await (await openProfile(device, "p1"))?.readAttempt("a1");
  expect(kept?.attempt.statementWidth).toBe(798);
});

for (const [kept, drawn, letters] of [
  [{ statementWidth: 864 }, 864, "20.37"],
  [{}, 1200, "14.67"],
] as const) {
  it(`draws a kept attempt's statement ${drawn} px wide on a phone, as it began`, async () => {
    onScreen(390, 844);
    await page.viewport(390, 844);
    await renderSheet({ kept });
    await expect.poll(() => sheet().paper).toBeDefined();
    const picture = await createImageBitmap(sheet().paper?.statement as Blob);
    expect(picture.width).toBe(drawn);
    expect(sheet().style.getPropertyValue(PAPER_LETTERS)).toBe(letters);
  });
}

it("draws a module's picture in the middle across, under its text at the left", async () => {
  const drawn = await createImageBitmap(
    await statementPictureOf([{ text: TEXT }, { picture: await calendarPng() }]),
  );
  const canvas = new OffscreenCanvas(drawn.width, drawn.height);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context");
  context.drawImage(drawn, 0, 0);
  // A row through the calendar, a solid blue, above the bottom margin.
  const row = context.getImageData(0, drawn.height - 60, drawn.width, 1).data;
  const blue: number[] = [];
  for (let x = 0; x < drawn.width; x++) {
    if ((row[x * 4 + 2] ?? 0) > 120 && (row[x * 4] ?? 255) < 100) blue.push(x);
  }
  const left = blue[0] ?? 0;
  const right = blue.at(-1) ?? 0;
  expect(right - left).toBeGreaterThan(100);
  expect(Math.abs(left - (drawn.width - 1 - right))).toBeLessThanOrEqual(1);
});

it("gives the sheet the manifest in the task's text language, which a widget's words follow", async () => {
  await renderSheet({ task: COUNT, textLanguage: "ru" });
  await expect.poll(() => sheet().manifest?.languages.explanation).toBe("ru");
  expect(sheet().manifest?.id).toBe(MODULE);
});

it("holds an option's % to its number on the sheet, and sends the option as it came", async () => {
  const { submitted } = await renderSheet({
    task: COUNT,
    options: ["12 %", "9 %", "10 %"],
    answer: () => ({ items: [], wrongAnswers: 0 }),
  });
  expect(sheet().paper?.options).toEqual(["12\u00a0%", "9\u00a0%", "10\u00a0%"]);
  tap(0);
  await expect.poll(() => submitted[0]?.tappedChoices[0]?.value).toBe("12 %");
});

it("sends an option tapped at once as the answer, with no work, and draws what it came to", async () => {
  const { submitted } = await renderSheet({
    task: COUNT,
    options: ["12", "9", "10", "13", "11"],
    answer: (request) => {
      const value = request.tappedChoices[0]?.value ?? "";
      const verdict = value === "10" ? "correct" : "not_yet";
      return {
        items: [{ verdict, answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict, value }] }],
        wrongAnswers: 1,
        ...(verdict === "correct" ? { solved: {} } : {}),
      };
    },
  });
  expect(sheet().paper?.options).toEqual(["12", "9", "10", "13", "11"]);
  writeOn(sheet());
  tap(0);
  await expect.poll(() => submitted.length).toBe(1);
  const sent = submitted[0];
  expect(sent?.tappedChoices.map((t) => [t.answerSlot?.item, t.answerSlot?.slot, t.value])).toEqual(
    [[1, 1, "12"]],
  );
  expect(sent?.work).toBeUndefined();
  // A module's task names the language of its texts on the sheet, not that of the words on paper.
  expect(sent?.textLanguage).toBe("en");
  expect(sent?.wordsLanguage).toBe("");
  // The sheet has the module's manifest, whose explanation language is the task's text language.
  expect(sheet().manifest).toMatchObject({ id: MODULE, languages: { explanation: "en" } });
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(screen.getByText("You chose 12")).toBeVisible();
  expect(sheet().chosen).toBe(0);
  expect(sheet().optionVerdicts).toEqual(["not_yet", null, null, null, null]);
  // The answer's work goes on after its card — the strokes beside it under Show where —: a tap
  // waits for it.
  await waitFor(() =>
    expect(row().getByRole("button", { name: "Check" })).toHaveAttribute("aria-disabled", "false"),
  );
  tap(2);
  await expect.poll(() => submitted.length).toBe(2);
  expect(submitted[1]?.tappedChoices[0]?.value).toBe("10");
  expect(await screen.findByText("Correct")).toBeVisible();
  expect(screen.getByText("You chose 10")).toBeVisible();
  expect(sheet().optionVerdicts).toEqual(["not_yet", null, "correct", null, null]);
});

it("shows the option tapped as chosen while it is checked, with no card of reading the work", async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { submitted, progress } = await renderSheet({ held });
  tap(0);
  await expect.poll(() => submitted.length).toBe(1);
  await waitFor(() => expect(sheet().chosen).toBe(0));
  // The canvas rings the option while its answer is under way.
  expect(sheet().optionChecking).toBe(true);
  expect(screen.getByText("Checking your answer…")).toBeInTheDocument();
  expect(screen.queryByText("Reading your work…")).toBeNull();
  expect(screen.queryByText("A picture of the work goes to be read.")).toBeNull();
  // No model reads an option: nobody asks how far a reading of it went.
  await new Promise((resolve) => setTimeout(resolve, PROGRESS_FIRST_MS + 500));
  expect(progress).toHaveLength(0);
  release();
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(screen.queryByText("Checking your answer…")).toBeNull();
  expect(sheet().optionChecking).toBe(false);
});

it("says no more that an option is checked once its check failed", async () => {
  const held = Promise.reject(new ConnectError("a refusal", Code.InvalidArgument));
  held.catch(() => {});
  const { submitted } = await renderSheet({ held });
  tap(0);
  await expect.poll(() => submitted.length).toBe(1);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("Checking your answer…")).toBeNull();
  expect(screen.queryByText("Reading your work…")).toBeNull();
  // No verdict came to end the ring: the screen ends it.
  expect(sheet().optionChecking).toBe(false);
});

it("opens the options as the attempt's last submission left them", async () => {
  await renderSheet({
    answers: [
      {
        verdict: "not_yet",
        answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict: "not_yet", value: "October" }],
      },
    ],
  });
  await waitFor(() => expect(sheet().chosen).toBe(0));
  expect(sheet().optionVerdicts).toEqual(["not_yet", null, null]);
});

/**
 * The answers of `CHOICE` as api gives them under its last answer: October, the first wrong option,
 * taken out, January and December left in that order; the key solves, and a wrong last answer — or
 * on a choice of two, `two`, the first wrong tap — uses the answers up, with the engine's next. Of
 * other options than the months, `left` are those left.
 */
function lastAnswered(two = false, left: readonly string[] = ["January", "December"]) {
  let wrong = 0;
  return (request: SubmitWorkRequest): MessageInitShape<typeof SubmitWorkResponseSchema> => {
    const value = request.tappedChoices[0]?.value ?? "";
    const right = value === "December";
    if (!right) wrong += 1;
    const verdict = right ? "correct" : "not_yet";
    const next = {
      next: { case: "choice" as const, value: { kind: ChoiceKind.TASK, choiceId: "choice-2" } },
    };
    return {
      items: [{ verdict, answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict, value }] }],
      wrongAnswers: wrong,
      ...(right
        ? { solved: {}, closed: CloseReason.CORRECT, next }
        : wrong === 1 && !two
          ? { lastAnswer: { answerOptions: [...left], removedOption: value } }
          : { closed: CloseReason.ANSWERS_USED_UP, next }),
    };
  };
}

it("gives the last answer on a wrong option: it leaves the band, the others blue under their line, and the card strikes it out", async () => {
  const { submitted, rungs } = await renderSheet({ answer: lastAnswered() });
  tap(0);
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(screen.getByText("Answer removed")).toBeVisible();
  const gone = document.querySelector(".nt-card-verdict del.nt-card-gone");
  expect(gone?.textContent).toBe("October");
  await waitFor(() => expect(sheet().paper?.options).toEqual(["January", "December"]));
  expect(sheet().optionTries).toEqual({
    state: "last",
    tries: 2,
    line: "One more try — the last one",
  });
  expect(sheet().chosen).toBeUndefined();
  expect(sheet().optionVerdicts).toEqual([null, null]);
  // The rung's words of the wrong answer, as always.
  await expect.poll(() => rungs.length).toBe(1);
  // The last answer: the second option is December now.
  tap(1);
  await expect.poll(() => submitted.length).toBe(2);
  expect(submitted[1]?.tappedChoices[0]?.value).toBe("December");
  expect(await screen.findByText("Correct")).toBeVisible();
  expect(sheet().optionTries).toBeUndefined();
  expect(sheet().optionVerdicts).toEqual([null, "correct"]);
});

describe("options that are an answer with its reason", () => {
  const REASONS = {
    en: [
      "Possible: first cut two rows of three, then build the last corner from the rest.",
      "Impossible: there are two more black cells, and each piece takes one of a colour.",
      "Impossible: we tried six different ways, and two cells were left over every time.",
      "Possible: there are 62 cells, an even number, so the pieces cover the whole board.",
      "Impossible: two corners are cut off, and no piece can lie beside a missing corner.",
    ],
    ru: [
      "Можно: сначала отрезать два ряда по три, а из остатка сложить последний уголок.",
      "Нельзя: чёрных клеток на две больше, а каждая фигурка берёт их поровну с белыми.",
      "Нельзя: мы пробовали шесть разных способов, и каждый раз оставались две клетки.",
      "Можно: клеток 62, это делится на два, значит, фигурок хватит на всю эту доску.",
      "Нельзя: у доски вырезаны два угла, и фигурку рядом с вырезом не положить никак.",
    ],
  };
  const TEXT = {
    en: "A board with two corner cells cut off. Do 31 dominoes cover it?",
    ru: "Доска без двух угловых клеток. Закроют ли её 31 костяшка домино?",
  };

  /** The five of them on a phone, their band open, and how many stand whole over the screen's foot. */
  async function reasoned(language: "en" | "ru", answer: Setup["answer"]) {
    onScreen(390, 844);
    await page.viewport(390, 844);
    await renderSheet({
      task: { ...CHOICE, statement: [{ text: TEXT[language] }] },
      options: REASONS[language],
      textLanguage: language,
      answer,
    });
    await paperLaid();
    sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
    return () => {
      const foot = document.querySelector(".nt-task-foot")?.getBoundingClientRect().top ?? 0;
      const options = sheet().shadowRoot?.querySelectorAll(".options button") ?? [];
      return Array.from(options, (one) => one.getBoundingClientRect()).filter(
        ({ top, bottom, height }) => height > 0 && top >= 0 && bottom <= foot,
      ).length;
    };
  }

  it.each(["en", "ru"] as const)(
    "are all in sight on a phone, and the card of the one taken out stays as low (%s)",
    async (language) => {
      const inSight = await reasoned(language, lastAnswered(false, REASONS[language].slice(1)));
      await expect.poll(inSight).toBe(5);
      tap(0);
      expect(await screen.findByText("Answer removed")).toBeVisible();
      await expect.poll(inSight).toBe(4);
      const gone = document.querySelector(".nt-card-verdict del.nt-card-gone") as HTMLElement;
      // Its first words on one line, the rest cut by "…"; a screen reader has them all.
      expect(gone.textContent).toBe(REASONS[language][0]);
      expect(gone.offsetHeight).toBe(22);
      expect(gone.scrollWidth).toBeGreaterThan(gone.clientWidth);
      const words = gone.closest(".nt-card-words") as HTMLElement;
      expect(words.scrollWidth).toBeLessThanOrEqual(words.clientWidth);
    },
  );

  it("are named on the card by no more than two lines", async () => {
    const inSight = await reasoned("en", (request) => ({
      items: [
        {
          verdict: "not_yet",
          answerSlots: [
            {
              answerSlot: { item: 1, slot: 1 },
              verdict: "not_yet",
              value: request.tappedChoices[0]?.value ?? "",
            },
          ],
        },
      ],
      wrongAnswers: 1,
    }));
    tap(0);
    const line = await screen.findByText(`You chose ${REASONS.en[0]}`);
    expect(line.scrollHeight).toBeGreaterThan(line.clientHeight);
    expect(line.clientHeight).toBeLessThan(40);
    await expect.poll(inSight).toBe(5);
  });
});

it("uses the answers up on a wrong last answer: a calm card with Next task alone, the band grey, Check reading nothing", async () => {
  const { submitted, rungs, begun } = await renderSheet({ answer: lastAnswered() });
  tap(0);
  expect(await screen.findByText("Answer removed")).toBeVisible();
  await waitFor(() => expect(sheet().paper?.options).toEqual(["January", "December"]));
  await expect.poll(() => rungs.length).toBe(1);
  tap(0);
  expect(await screen.findByText("Not this time")).toBeVisible();
  // Another option at the same place is another answer, under a key of its own.
  expect(submitted[1]?.tappedChoices[0]?.value).toBe("January");
  expect(submitted[1]?.idempotencyKey).not.toBe(submitted[0]?.idempotencyKey);
  expect(screen.getByText("This task will come back later — you’ll get it then")).toBeVisible();
  expect(document.querySelector(".nt-card-verdict")?.getAttribute("data-kind")).toBe("used-up");
  expect(sheet().optionTries).toEqual({ state: "spent", tries: 2, line: "No tries left" });
  expect(sheet().optionVerdicts).toEqual(["not_yet", null]);
  // No hint and no Try again; the card's Next task, and none in the row while the card stands.
  expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(row().queryByRole("button", { name: "Next task" })).toBeNull();
  const check = row().getByRole("button", { name: "Check" });
  expect(check.getAttribute("aria-disabled")).toBe("true");
  // Pressed all the same, as a screen reader may: it sends nothing.
  check.click();
  expect(submitted).toHaveLength(2);
  // No words of a rung after the answers are used up.
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(rungs).toHaveLength(1);
  // A stroke takes the card away: Next task stands in the row then.
  writeOn(sheet());
  await waitFor(() => expect(row().getByRole("button", { name: "Next task" })).toBeVisible());
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  // The wait for the next task covers the sheet, as after Correct.
  expect(document.querySelector(".nt-opening")).not.toBeNull();
  await expect.poll(() => begun.length).toBe(1);
  expect(begun[0]?.start).toEqual({ case: "choiceId", value: "choice-2" });
});

it("uses the answers of a choice of two up at its first wrong option, under one pip", async () => {
  await renderSheet({ answer: lastAnswered(true) });
  tap(0);
  expect(await screen.findByText("Not this time")).toBeVisible();
  expect(sheet().paper?.options).toEqual(MONTHS);
  expect(sheet().optionTries).toEqual({ state: "spent", tries: 1, line: "No tries left" });
  expect(sheet().optionVerdicts).toEqual(["not_yet", null, null]);
  expect(screen.queryByText("Answer removed")).toBeNull();
});

it("takes a refusal that the answers were used up for the close, and begins no attempt anew", async () => {
  const { submitted, begun, attempts } = await renderSheet({
    answer: () => {
      throw closedFor(CloseReason.ANSWERS_USED_UP);
    },
  });
  tap(0);
  expect(await screen.findByText("Not this time")).toBeVisible();
  expect(sheet().optionTries?.state).toBe("spent");
  expect(submitted).toHaveLength(1);
  expect(begun).toHaveLength(0);
  // Over on this device too.
  await waitFor(() => expect(attempts).toEqual([undefined]));
});

/** The card of a task taken away, with no verdict, no hint and nothing more to ask. */
async function takenAwayShown(opened: Awaited<ReturnType<typeof renderSheet>>) {
  expect(await screen.findByText("This task is closed")).toBeVisible();
  expect(
    screen.getByText("It was taken away, and it doesn’t count. Take the next one"),
  ).toBeVisible();
  // The card above the row or, while it is open, the panel's line; the cards the room measures by are
  // no card of the task, and grown-up mode's line says who asks.
  const kinds = [
    ...document.querySelectorAll(".nt-verdict-line, .nt-card-verdict:not(.nt-card-room *)"),
  ].map((each) => each.getAttribute("data-kind"));
  expect(kinds.filter((kind) => kind !== "grown")).toEqual(["stopped"]);
  // Said to a screen reader too, once, and no failure of the request.
  expect(
    screen.getByText(
      "This task is closed. It was taken away, and it doesn’t count. Take the next one",
    ),
  ).toHaveAttribute("role", "status");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByText("Not yet")).toBeNull();
  expect(screen.queryByRole("button", { name: "Hint" })).toBeNull();
  expect(row().queryByRole("button", { name: "Ask" })).toBeNull();
  expect(row().getByRole("button", { name: "Check" })).toHaveAttribute("aria-disabled", "true");
  // No attempt of the task begins anew, and it is over on this device too.
  expect(opened.begun).toHaveLength(0);
  await waitFor(() => expect(opened.attempts).toEqual([undefined]));
  // What api gives no more may be of the package too.
  expect(opened.checked).toHaveBeenCalledTimes(1);
}

/** What asks api in an open attempt, and how the learner comes to it. */
const ASKING: readonly {
  readonly call: NonNullable<Setup["away"]>[number];
  readonly setup?: Setup;
  readonly press: () => Promise<void>;
}[] = [
  { call: "work", press: async () => tap(0) },
  {
    call: "work",
    setup: { task: WRITTEN },
    press: async () => {
      writeOn(sheet());
      await userEvent.click(row().getByRole("button", { name: "Check" }));
    },
  },
  {
    call: "hint",
    press: () => userEvent.click(row().getByRole("button", { name: "Hint" })),
  },
  {
    call: "ask",
    press: async () => {
      await userEvent.click(row().getByRole("button", { name: "Ask" }));
      await userEvent.type(panel().getByRole("textbox"), "Which one is last?{Enter}");
    },
  },
  {
    call: "grown",
    setup: { adult: true },
    press: async () => {
      Object.assign(sheet(), { cropStrokes: vi.fn(() => []) });
      await userEvent.click(row().getByRole("button", { name: "Ask" }));
      await userEvent.click(panel().getByRole("button", { name: "Grown-up mode" }));
      await screen.findByRole("dialog", { name: "Grown-up mode" });
      await userEvent.keyboard("5555");
      const field = await panel().findByRole("textbox", { name: "Your question about the task" });
      await userEvent.type(field, "Circle{Enter}");
    },
  },
  {
    // The rung's words are asked for once the panel is open.
    call: "rung",
    setup: { questionsOnly: true },
    press: async () => {
      tap(0);
      await screen.findByText("Not yet");
      await userEvent.click(row().getByRole("button", { name: "Ask" }));
    },
  },
];

it.each(ASKING)("closes a task taken away calmly by the next request, $call", async (asking) => {
  const opened = await renderSheet({ away: [asking.call], ...asking.setup });
  await asking.press();
  // The panel, where the question was asked, covers the card on no screen of this width.
  await takenAwayShown(opened);
});

it("leaves the work of a task taken away and takes no option of it any more", async () => {
  const { submitted, begun, chosen } = await renderSheet({ away: ["work"], chooses: true });
  await paperLaid();
  writeOn(sheet());
  tap(0);
  expect(await screen.findByText("This task is closed")).toBeVisible();
  expect(sheet().history).toHaveLength(1);
  expect(sheet().paper?.options).toEqual(MONTHS);
  // No option is right, wrong or chosen: the answer sent was not judged.
  expect(sheet().optionVerdicts).toEqual([null, null, null]);
  expect(sheet().chosen).toBeUndefined();
  expect(sheet().optionTries?.state).toBe("spent");
  tap(1);
  row().getByRole("button", { name: "Check" }).click();
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(submitted).toHaveLength(1);
  // The way on is on the card alone, and asks the engine: no answer named what comes next.
  expect(row().queryByRole("button", { name: "Next task" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Next task" }));
  expect(document.querySelector(".nt-opening")).not.toBeNull();
  await expect.poll(() => begun.length).toBe(1);
  expect(chosen.map((each) => each.moduleId)).toEqual([MODULE]);
  expect(begun[0]?.start).toEqual({ case: "choiceId", value: "choice-3" });
});

it("closes the task calmly while its last words are on their way, in the panel too", async () => {
  const opened = await renderSheet({
    away: ["raise", "explain"],
    questionsOnly: true,
  });
  tap(0);
  expect(await screen.findByText("Not yet")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await panel().findByText("Count the months from January.");
  await userEvent.click(panel().getByRole("button", { name: "More hint" }));
  await takenAwayShown(opened);
  expect(screen.queryByText("Count the months from January.")).toBeNull();
});

it("closes a solved task calmly once an attempt of it anew is refused, what it came to left", async () => {
  const { begun, submitted } = await renderSheet({
    task: COUNT,
    options: ["12", "December", "10"],
    gone: ["a1"],
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(await screen.findByText("This task is closed")).toBeVisible();
  // Not that it does not count: the attempt solved does.
  expect(screen.getByText("It is not given any more. Take the next one")).toBeVisible();
  expect(screen.queryByText(/doesn’t count/)).toBeNull();
  expect(sheet().optionVerdicts).toEqual([null, "correct", null]);
  expect(begun).toHaveLength(1);
  expect(submitted).toHaveLength(1);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("asks the engine again where the task the answer named was taken away meanwhile", async () => {
  const { begun, chosen } = await renderSheet({ gone: ["choice-2"], chooses: true });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  await expect.poll(() => begun.length).toBe(2);
  expect(begun.map((each) => each.start.value)).toEqual(["choice-2", "choice-3"]);
  expect(chosen).toHaveLength(1);
  expect(screen.queryByText(REFUSED)).toBeNull();
});

it("tells a screen reader which option the last answer took out", async () => {
  await renderSheet({ answer: lastAnswered(), questionsOnly: true });
  tap(0);
  await screen.findByText("Answer removed");
  expect(screen.getByText("Not yet. Answer removed: October")).toHaveAttribute("role", "status");
});

it("opens on the last answer api keeps: the options left, blue, none chosen", async () => {
  await renderSheet({
    lastAnswer: { answerOptions: ["December", "January"], removedOption: "October" },
    answers: [
      {
        verdict: "not_yet",
        answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict: "not_yet", value: "October" }],
      },
    ],
  });
  await waitFor(() => expect(sheet().paper?.options).toEqual(["December", "January"]));
  expect(sheet().optionTries?.state).toBe("last");
  expect(sheet().chosen).toBeUndefined();
});

it("says when access comes back beside the tier's ceiling of an own key, and none beside the owner's limit", async () => {
  // The ceiling of the tier, back at 00:00 UTC on the first of a month three months on.
  const now = new Date();
  const returns = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 3, 1));
  const date = dateTimeFormat("en", { day: "numeric", month: "long" }).format(returns);
  const time = dateTimeFormat("en", { timeStyle: "short" }).format(returns);
  let limit: MessageInitShape<typeof SubmitWorkResponseSchema>["outcome"] = {
    cause: Cause.LIMIT_REACHED,
    ownKeyLimit: { cause: LimitCause.TIER, accessReturns: timestampFromDate(returns) },
  };
  await renderSheet({
    task: WRITTEN,
    answer: () => ({ items: [], wrongAnswers: 0, outcome: limit }),
  });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(
    await screen.findByText(
      `Your AI key has reached the limit of its usage tier at the provider. Access comes back on ${date} at ${time}`,
    ),
  ).toBeVisible();
  cleanup();

  limit = { cause: Cause.LIMIT_REACHED, ownKeyLimit: { cause: LimitCause.LIMIT } };
  await renderSheet({
    task: WRITTEN,
    answer: () => ({ items: [], wrongAnswers: 0, outcome: limit }),
  });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(
    await screen.findByText("The spending limit set for your AI key is reached"),
  ).toBeVisible();
  expect(screen.queryByText(/Access comes back/)).toBeNull();
});

it("says to choose an answer on Check of a slot bound choice, and sends nothing", async () => {
  const { submitted } = await renderSheet();
  // Open all the same, as the mockup draws it: its press says what is missing.
  const check = row().getByRole("button", { name: "Check" });
  expect(check).toHaveAttribute("aria-disabled", "false");
  writeOn(sheet());
  await userEvent.click(check);
  const card = await screen.findByText("Tap the list button on the task and choose one.");
  expect(
    within(card.parentElement as HTMLElement).getByText("Choose an answer first"),
  ).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  expect(screen.queryByText("Tap the list button on the task and choose one.")).toBeNull();
  expect(submitted).toHaveLength(0);
  // An option tapped goes at once, with no work.
  tap(0);
  await expect.poll(() => submitted.length).toBe(1);
  expect(submitted[0]?.work).toBeUndefined();
  expect(submitted[0]?.tappedChoices[0]?.value).toBe("October");
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(screen.getByText("You chose October")).toBeVisible();
  // Try again puts the card away; the option stays tapped, and what it came to.
  await userEvent.click(screen.getByRole("button", { name: WORDS.en.text("boot.retry") }));
  expect(screen.queryByText("Not yet")).toBeNull();
  expect(sheet().chosen).toBe(0);
  expect(sheet().optionVerdicts).toEqual(["not_yet", null, null]);
});

const COUNTS = ["12", "9", "10", "13", "11"];

it("opens the options at once on a task answered by a tap, and Check asks for one of them", async () => {
  const { submitted, opened } = await renderSheet({
    task: COUNT,
    options: COUNTS,
    goes: { byTap: true },
    ownKey: "anthropic",
  });
  // api says how the answer goes by the way the profile's work would go: the key held here.
  expect(opened[0]?.ownKeyProvider).toBe("anthropic");
  // As soon as the sheet has its size, by which they open.
  await waitFor(() => expect(sheet().paper).toMatchObject({ options: COUNTS, optionsOpen: true }));
  // A draft on the sheet is no answer.
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  const line = await screen.findByText("Tap one of the answers on the task.");
  expect(
    within(line.parentElement as HTMLElement).getByText("Choose an answer first"),
  ).toBeVisible();
  expect(submitted).toHaveLength(0);
  tap(1);
  await expect.poll(() => submitted.length).toBe(1);
  expect(submitted[0]?.work).toBeUndefined();
  expect(submitted[0]?.tappedChoices[0]?.value).toBe("9");
});

it("has no Check once a tap has answered right, where a tap alone is the answer, and leads on", async () => {
  await renderSheet({ answersByTap: true });
  expect(row().getByRole("button", { name: "Check" })).toBeVisible();
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  expect(row().queryByRole("button", { name: "Check" })).toBeNull();
  expect(row().getByRole("button", { name: "Next task" })).toBeVisible();
});

it("opens the options of a choice at once for a profile that answers by a tap, api saying nothing of it", async () => {
  const { opened } = await renderSheet({ answersByTap: true });
  expect(opened[0]?.ownKeyProvider).toBe("");
  await waitFor(() => expect(sheet().paper).toMatchObject({ options: MONTHS, optionsOpen: true }));
});

/** Statements that ask for one of "these", which are the options themselves. */
const OF_THESE = {
  en: "Which of these can be the number of beads?",
  ru: "Какое из этих чисел может быть числом бусин?",
} as const;

for (const language of ["en", "ru"] as const)
  it(`opens the options at once under a statement that asks for one of these, in ${language}`, async () => {
    const { submitted } = await renderSheet({
      task: { ...CHOICE, statement: [{ text: OF_THESE[language] }] },
      options: COUNTS,
      language,
    });
    await paperLaid();
    const { box } = laidOut();
    expect(sheet().paper).toMatchObject({ options: COUNTS, optionsOpen: true });
    expect(box(".tracing-choices .options").height).toBeGreaterThan(0);
    // Its Check asks for one of the answers in sight, not for a button there is none of.
    await userEvent.click(row().getByRole("button", { name: WORDS[language].text("task.check") }));
    expect(await screen.findByText(WORDS[language].text("paper.choose-first-open"))).toBeVisible();
    tap(0);
    await expect.poll(() => submitted[0]?.tappedChoices[0]?.value).toBe("12");
  });

it("keeps the options behind their button for anyone else, and a task without them has none to open", async () => {
  await renderSheet({ task: COUNT, options: COUNTS });
  expect(sheet().paper?.optionsOpen).toBeUndefined();
  cleanup();
  await renderSheet({ task: COUNT, options: [], answersByTap: true });
  expect(sheet().paper?.options).toBeUndefined();
  expect(sheet().paper?.optionsOpen).toBeUndefined();
});

it("gives the simpler case on More hint where no model may word a hint, sends no strokes and offers no other words", async () => {
  const { rungs, raises } = await renderSheet({
    task: COUNT,
    options: COUNTS,
    goes: { byTap: true, wordsNotAdmitted: true },
    marker: [0, 0, 1000, 1000],
  });
  await paperLaid();
  writeOn(sheet());
  tap(0);
  await expect.poll(() => rungs.length).toBe(1);
  // The strokes are for a model to read: none goes, and nobody looks for the place of the mistake.
  expect(rungs[0]?.work).toBeUndefined();
  expect(screen.queryByText(/The tutor is finding the place of the mistake/)).toBeNull();
  // The card of the verdict, with a Hint of its own, has come: it does not come amid the press.
  await expect.poll(() => screen.getAllByRole("button", { name: "Hint" })).toHaveLength(2);
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  expect(panel().queryByRole("button", { name: "Explain differently" })).toBeNull();
  await userEvent.click(panel().getByRole("button", { name: "More hint" }));
  expect(
    await panel().findByText("Try a simpler one first: which month comes after January?"),
  ).toBeVisible();
  expect(raises.map((each) => [each.rung, each.work])).toEqual([[1, undefined]]);
  // It is the last rung, and it is no failure: nothing says the tutor is not available.
  expect(panel().queryByRole("button", { name: "More hint" })).toBeNull();
  expect(panel().queryByText(/not available|isn't available|unavailable/i)).toBeNull();
});

it("has no Ask, no field and no grown-up mode where nobody answers a question, and Hint opens the panel again", async () => {
  let give: () => void = () => {};
  const { rungs, hints, submitted } = await renderSheet({
    options: [...MONTHS, "April"],
    questionsOnly: true,
    goes: { wordsNotAdmitted: true },
    wordsHeld: new Promise((done) => (give = done)),
  });
  const hint = () => row().getByRole("button", { name: "Hint" });
  const closePanel = async () => {
    await userEvent.click(panel().getByRole("button", { name: "Close" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("complementary", { name: "Tutor" })).toBeNull(),
    );
    // With no Ask the focus goes back to Hint.
    expect(hint()).toHaveFocus();
  };
  expect(row().queryByRole("button", { name: "Ask" })).toBeNull();
  await userEvent.click(hint());
  expect(panel().getByText(/^Take a hint: it helps with a question/)).toBeVisible();
  expect(panel().queryByText(/Ask about this task/)).toBeNull();
  expect(panel().queryByRole("textbox")).toBeNull();
  expect(panel().queryByRole("button", { name: "Grown-up mode" })).toBeNull();
  expect(await panel().findByText("Which month is the last one?")).toBeVisible();
  expect(hints).toHaveLength(1);
  // Opened again it holds the hint given, and asks for none.
  await closePanel();
  await userEvent.click(hint());
  expect(panel().getByText("Which month is the last one?")).toBeVisible();
  expect(hints).toHaveLength(1);
  // While the words of a wrong answer are on their way too.
  tap(0);
  await expect.poll(() => rungs.length).toBe(1);
  await closePanel();
  await userEvent.click(hint());
  give();
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  await closePanel();
  for (let wrong = 2; wrong <= 4; wrong++) {
    await expect.poll(() => submitted.length).toBe(wrong - 1);
    tap(0);
    await expect.poll(() => submitted.length).toBe(wrong);
    expect(await screen.findByText("Not yet")).toBeVisible();
  }
  // The fourth opens it by itself; closed, the last hint and the offer are a press of Hint away.
  const offer = "Call a grown-up — solve this task together.";
  expect(await panel().findByText(offer)).toBeInTheDocument();
  expect(await panel().findByText("Count the months from January.")).toBeInTheDocument();
  const asked = rungs.length;
  await closePanel();
  await userEvent.click(hint());
  expect(panel().getByText("Count the months from January.")).toBeInTheDocument();
  expect(panel().getByText(offer)).toBeInTheDocument();
  expect([hints.length, rungs.length]).toEqual([1, asked]);
  // Solved, neither Ask nor Hint stands: the focus of the panel closed goes to Next task.
  tap(1);
  expect(await panel().findByText("Correct")).toBeVisible();
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  await vi.waitFor(() => expect(row().getByRole("button", { name: "Next task" })).toHaveFocus());
  expect(row().queryByRole("button", { name: "Hint" })).toBeNull();
});

it("says what a closed panel holds as Hint opens it again, where nobody answers a question", async () => {
  const { speech, texts } = fakeSpeech([voice("Daniel", "en-GB")]);
  await renderSheet({ questionsOnly: true, goes: { wordsNotAdmitted: true }, speech });
  const hint = () => row().getByRole("button", { name: "Hint" });
  const closePanel = () => userEvent.click(panel().getByRole("button", { name: "Close" }));
  await userEvent.click(hint());
  await expect.poll(() => texts().join(" ")).toContain("Which month is the last one?");
  await closePanel();
  let before = texts().length;
  await userEvent.click(hint());
  expect(texts().slice(before).join(" ")).toContain("Which month is the last one?");
  await closePanel();
  // The words of a wrong answer came while the panel was closed: they are said as it opens.
  tap(0);
  expect(await screen.findByText("Not yet")).toBeVisible();
  await userEvent.click(hint());
  await expect.poll(() => texts().at(-1)).toBe("Count the months from January.");
  await closePanel();
  before = texts().length;
  await userEvent.click(hint());
  expect(texts().slice(before)).toEqual(["Count the months from January."]);
});

it("gives the focus of the panel closed to the card's Next task, the answers used up and no Ask", async () => {
  await renderSheet({ answer: lastAnswered(), goes: { wordsNotAdmitted: true } });
  tap(0);
  expect(await screen.findByText("Answer removed")).toBeVisible();
  await waitFor(() => expect(sheet().paper?.options).toEqual(["January", "December"]));
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  tap(0);
  expect(await panel().findByText("Not this time")).toBeVisible();
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  await vi.waitFor(() =>
    expect(document.querySelector(".nt-card-verdict .nt-card-button")).toHaveFocus(),
  );
});

it("keeps Ask, the field and grown-up mode where a model chosen in the debug mode answers", async () => {
  onTestFinished(() => {
    cleanup();
    gate.reset();
  });
  // The sheets before asked an api with no debug mode, which turns it off for the account.
  gate.reset();
  await gate.ask({
    getDebug: async () =>
      create(GetDebugResponseSchema, { choice: { first: { model: "claude-opus-5-5" } } }),
  } as unknown as Parameters<typeof gate.ask>[0]);
  const { asked } = await renderSheet({ goes: { wordsNotAdmitted: true } });
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(panel().getByText(/^Ask about this task by text or voice/)).toBeVisible();
  expect(panel().getByRole("button", { name: "Grown-up mode" })).toBeVisible();
  await userEvent.type(panel().getByRole("textbox"), "Which one is last?{Enter}");
  expect(await panel().findByText("Which month comes after November?")).toBeVisible();
  expect(asked).toHaveLength(1);
  await userEvent.click(panel().getByRole("button", { name: "Grown-up mode" }));
  const pad = within(await screen.findByRole("dialog", { name: "Grown-up mode" }));
  for (const digit of "5555") await userEvent.click(pad.getByRole("button", { name: digit }));
  expect(await panel().findByRole("button", { name: "Turn off" })).toBeVisible();
  // The choice taken back, nobody answers any more.
  act(() => gate.chose(false));
  expect(panel().queryByRole("textbox")).toBeNull();
  expect(panel().queryByRole("button", { name: "Grown-up mode" })).toBeNull();
  // A choice again brings the field, and grown-up mode by the PIN alone.
  act(() => gate.chose(true));
  expect(panel().getByRole("textbox")).toBeVisible();
  expect(panel().queryByRole("button", { name: "Turn off" })).toBeNull();
});

it("sends no strokes with the words of a hint where a model may read the work but word none", async () => {
  const { submitted, rungs, raises } = await renderSheet({
    task: COUNT,
    options: COUNTS,
    goes: { wordsNotAdmitted: true },
    marker: [0, 0, 1000, 1000],
  });
  await paperLaid();
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => rungs.length).toBe(1);
  expect(submitted[0]?.work?.surface.case).toBe("sheet");
  expect(rungs[0]?.work).toBeUndefined();
  expect(screen.queryByText(/The tutor is finding the place of the mistake/)).toBeNull();
  // The card of the verdict, with a Hint of its own, has come: it does not come amid the press.
  await expect.poll(() => screen.getAllByRole("button", { name: "Hint" })).toHaveLength(2);
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  await userEvent.click(await panel().findByRole("button", { name: "More hint" }));
  await expect.poll(() => raises.length).toBe(1);
  expect(raises[0]?.work).toBeUndefined();
});

it("takes how the answer goes anew from the attempt a Check begins anew, which keeps its strokes then", async () => {
  const { begun, submitted } = await renderSheet({
    task: COUNT,
    options: ["12", "December", "10"],
    goesAnew: { byTap: true, wordsNotAdmitted: true },
  });
  expect(sheet().paper?.optionsOpen).toBeUndefined();
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(await screen.findByText("Tap one of the answers on the task.")).toBeVisible();
  expect(begun).toHaveLength(1);
  expect(sheet().paper?.optionsOpen).toBe(true);
  // The option tapped before, and nothing of the Check.
  expect(submitted).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  tap(0);
  await expect.poll(() => submitted.length).toBe(2);
  expect(submitted[1]?.attemptId).toBe("a2");
  expect(submitted[1]?.work).toBeUndefined();
});

/** Where the sheet's tracing paper may reach down to, client pixels: above the card's room. */
function paperFloor(): number {
  const element = sheet();
  const column = element.shadowRoot?.querySelector(".column");
  if (column === null || column === undefined) throw new Error("no column");
  const bars = Number.parseFloat(getComputedStyle(column).paddingBottom);
  const room = Number.parseFloat(element.style.getPropertyValue(CARD_ROOM));
  return element.getBoundingClientRect().bottom - bars - room;
}

/** The top of the card above the row, client pixels. */
async function cardTop(title: string): Promise<number> {
  const card = (await screen.findByText(title)).closest(".nt-card-verdict");
  if (card === null) throw new Error("no card");
  return card.getBoundingClientRect().top;
}

for (const [width, height] of [
  [1194, 834],
  [834, 1194],
  [390, 844],
  [320, 640],
] as const)
  for (const language of ["en", "ru"] as const)
    it(`tells the sheet the room of a card above the row, which the card that comes keeps within, at ${width} × ${height} in ${language}`, async () => {
      await page.viewport(width, height);
      const words = WORDS[language];
      await renderSheet({ language, options: ["October", "December", "January 1st"] });
      // Check with no option tapped, then a wrong option tapped: each card stands below the floor.
      await userEvent.click(row().getByRole("button", { name: words.text("task.check") }));
      expect(await cardTop(words.text("paper.choose-first"))).toBeGreaterThanOrEqual(
        paperFloor() - 0.5,
      );
      tap(2);
      expect(await cardTop(words.text("task.not-yet"))).toBeGreaterThanOrEqual(paperFloor() - 0.5);
      // The room's cards are no text of the page, nor any button.
      expect(screen.getAllByText(words.text("task.not-yet"))).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: words.text("task.try-again") })).toHaveLength(1);
    });

for (const [width, height] of [
  [1194, 834],
  [390, 844],
  [320, 640],
] as const)
  for (const language of ["en", "ru"] as const)
    it(`keeps the cards of the last answer and of the answers used up within the room, at ${width} × ${height} in ${language}`, async () => {
      await page.viewport(width, height);
      const words = WORDS[language];
      await renderSheet({ language, answer: lastAnswered() });
      tap(0);
      await screen.findByText(words.text("task.answer-removed"));
      expect(await cardTop(words.text("task.not-yet"))).toBeGreaterThanOrEqual(paperFloor() - 0.5);
      await waitFor(() => expect(sheet().paper?.options).toEqual(["January", "December"]));
      tap(0);
      expect(await cardTop(words.text("task.used-up"))).toBeGreaterThanOrEqual(paperFloor() - 0.5);
    });

for (const [width, height] of [
  [1194, 834],
  [320, 640],
] as const)
  it(`keeps the cards of a written answer on a task with options within the room too, at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    await renderSheet({
      task: COUNT,
      options: ["12", "9", "10 matches in all"],
      answer: () => ({
        items: [
          {
            verdict: "not_yet",
            answerSlots: [
              { answerSlot: { item: 1, slot: 1 }, verdict: "not_yet", value: "10 matches in all" },
            ],
          },
        ],
        wrongAnswers: 1,
      }),
    });
    await userEvent.click(row().getByRole("button", { name: "Check" }));
    expect(await cardTop("Write your solution first")).toBeGreaterThanOrEqual(paperFloor() - 0.5);
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    writeOn(sheet());
    await userEvent.click(row().getByRole("button", { name: "Check" }));
    await screen.findByText("Read: 10 matches in all");
    expect(await cardTop("Not yet")).toBeGreaterThanOrEqual(paperFloor() - 0.5);
  });

it("tells the sheet no room of a card on a task with no options", async () => {
  await renderSheet({ task: COUNT, options: [] });
  expect(sheet().style.getPropertyValue(CARD_ROOM)).toBe("");
});

it("says to write first on a task whose answer is written", async () => {
  const { submitted } = await renderSheet({
    task: WRITTEN,
    answer: () => ({
      items: [
        {
          verdict: "not_yet",
          answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict: "not_yet", value: "32" }],
        },
      ],
      wrongAnswers: 1,
    }),
  });
  expect(sheet().paper?.options).toBeUndefined();
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  const card = await screen.findByText(
    "Write it with the pen on the sheet or on the task, then Check.",
  );
  expect(
    within(card.parentElement as HTMLElement).getByText("Write your solution first"),
  ).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => submitted.length).toBe(1);
  expect(submitted[0]?.tappedChoices).toEqual([]);
  expect(submitted[0]?.work?.surface.case).toBe("sheet");
  expect(await screen.findByText("Read: 32")).toBeVisible();
});

it("asks the rung's words once the panel opens under Questions only, and the words after Correct, with no work beside an option", async () => {
  const { rungs, corrects, raises } = await renderSheet({
    questionsOnly: true,
    marker: [0, 0, 500, 1000],
  });
  writeOn(sheet());
  tap(0);
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(rungs).toHaveLength(0);
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  expect(rungs[0]?.wrongAnswers).toBe(1);
  expect(rungs[0]?.work).toBeUndefined();
  // No marker: More hint stands at the panel's foot, and sends no work either.
  expect(sheet().marks).toBeUndefined();
  await userEvent.click(panel().getByRole("button", { name: "More hint" }));
  expect(await panel().findByText("Hint 2: count on from November.")).toBeVisible();
  expect(raises[0]?.rung).toBe(1);
  expect(raises[0]?.work).toBeUndefined();
  tap(1);
  expect(await panel().findByText("Well done: December closes the year.")).toBeVisible();
  expect(corrects).toHaveLength(1);
  expect(corrects[0]?.attemptId).toBe("a1");
  expect(corrects[0]?.work).toBeUndefined();
});

it("holds the first words of a child's last hint in sight on a small phone, the offer under them", async () => {
  await page.viewport(390, 664);
  const { rungs, submitted } = await renderSheet({ questionsOnly: true });
  for (let wrong = 1; wrong <= 4; wrong++) {
    expect(screen.queryByRole("complementary", { name: "Tutor" })).toBeNull();
    tap(0);
    await expect.poll(() => submitted.length).toBe(wrong);
    expect(await screen.findByText("Not yet")).toBeVisible();
  }
  await expect.poll(() => rungs.length).toBe(1);
  const said = await panel().findByText("Count the months from January.");
  const talk = said.closest(".nt-talk")?.getBoundingClientRect() ?? new DOMRect();
  expect(said.getBoundingClientRect().top).toBeGreaterThanOrEqual(talk.top);
  expect(panel().getByText("Call a grown-up — solve this task together.")).toBeInTheDocument();
});

it("shows a hint and an answer from their first words in a low panel, and the question at its foot", async () => {
  await page.viewport(390, 500);
  await renderSheet({ questionsOnly: true });
  tap(0);
  expect(await screen.findByText("Not yet")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  const said = await panel().findByText("Count the months from January.");
  const talk = said.closest(".nt-talk") as HTMLElement;
  /** How far the bubble's first line is under the conversation's top, or a line's end over its foot. */
  const from = (line: Element | null) =>
    (line as Element).getBoundingClientRect().top - talk.getBoundingClientRect().top;
  await expect.poll(() => from(said.closest(".nt-bubble"))).toBeGreaterThanOrEqual(-1);
  await userEvent.type(panel().getByRole("textbox"), "Which one?");
  await userEvent.click(panel().getByRole("button", { name: "Send" }));
  const answer = await panel().findByText("Which month comes after November?");
  await expect.poll(() => from(answer.closest(".nt-bubble"))).toBeGreaterThanOrEqual(-1);
  expect(from(answer)).toBeLessThan(talk.getBoundingClientRect().height);
});

/** Words longer than a phone's half of the window. */
const LONG_WORDS = Array.from({ length: 150 }, () => "months").join(" ");
/** Whether the note under the conversation stands whole in its room. */
const noteInSight = () => {
  const note = document.querySelector(".nt-talk .nt-talk-note")?.getBoundingClientRect();
  const talk = document.querySelector(".nt-talk")?.getBoundingClientRect();
  if (note === undefined || talk === undefined) return false;
  return note.top >= talk.top && note.bottom <= talk.bottom + 1;
};

it("says at the foot that a question failed, under a long answer to the one before", async () => {
  await page.viewport(390, 844);
  const { asked } = await renderSheet({
    questionsOnly: true,
    told: (n) => (n === 0 ? LONG_WORDS : new ConnectError("a refusal", Code.InvalidArgument)),
  });
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  for (const [n, question] of ["Which one?", "And now?"].entries()) {
    await userEvent.type(panel().getByRole("textbox"), question);
    await userEvent.click(panel().getByRole("button", { name: "Send" }));
    await expect.poll(() => asked.length).toBe(n + 1);
    if (n === 0) await panel().findByText(LONG_WORDS);
  }
  await waitFor(() => expect(document.querySelector(".nt-talk .nt-talk-note")).not.toBeNull());
  await expect.poll(noteInSight).toBe(true);
});

it("says a failure at the foot under a child's long last hint too", async () => {
  await page.viewport(390, 844);
  const { rungs, submitted } = await renderSheet({
    questionsOnly: true,
    rung: () => ({ words: LONG_WORDS }),
    told: () => new ConnectError("a refusal", Code.InvalidArgument),
  });
  for (let wrong = 1; wrong <= 4; wrong++) {
    tap(0);
    await expect.poll(() => submitted.length).toBe(wrong);
    expect(await screen.findByText("Not yet")).toBeVisible();
  }
  await expect.poll(() => rungs.length).toBe(1);
  const said = await panel().findByText(LONG_WORDS);
  const talk = said.closest(".nt-talk") as HTMLElement;
  const from = () => said.getBoundingClientRect().top - talk.getBoundingClientRect().top;
  await expect.poll(from).toBeGreaterThanOrEqual(-1);
  await userEvent.type(panel().getByRole("textbox"), "Which one?");
  await userEvent.click(panel().getByRole("button", { name: "Send" }));
  await waitFor(() => expect(document.querySelector(".nt-talk .nt-talk-note")).not.toBeNull());
  await expect.poll(noteInSight).toBe(true);
});

it("shows the last rung's words again at a wrong answer past it, their other words spent", async () => {
  const { rungs } = await renderSheet({ questionsOnly: true, ladder: true, adult: true });
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  for (let wrong = 1; wrong <= 3; wrong++) {
    tap(0);
    await expect.poll(() => rungs.length).toBe(wrong);
    expect(await panel().findByText("Count the months from January.")).toBeVisible();
  }
  await userEvent.click(panel().getByRole("button", { name: "Explain differently" }));
  expect(await panel().findByText("Start from October.")).toBeVisible();
  tap(0);
  await expect.poll(() => rungs.length).toBe(4);
  // Refused as given, the words come by Hint's request, on the same rung.
  expect(await panel().findByText("Start from October.")).toBeVisible();
  await waitFor(() =>
    expect(panel().queryByRole("button", { name: "Explain differently" })).toBeNull(),
  );
  expect(panel().queryByRole("button", { name: "More hint" })).toBeNull();
});

it("asks the rung's words at once under Show where, and lays the line marker from the strokes' crop on the work", async () => {
  const { rungs, raises, submitted } = await renderSheet({
    task: COUNT,
    options: ["12", "9", "10", "13", "11"],
    marker: [0, 0, 500, 1000],
  });
  writeOn(sheet());
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => submitted.length).toBe(1);
  // The words are asked at once, the panel closed, with the strokes the Check sent.
  await expect.poll(() => rungs.length).toBe(1);
  expect(rungs[0]?.work).toEqual(submitted[0]?.work);
  expect(rungs[0]?.work?.surface.case).toBe("sheet");
  expect(screen.queryByRole("complementary", { name: "Tutor" })).toBeNull();
  expect(
    await screen.findByText("Tap the yellow marker for a hint", { selector: ".nt-card-line" }),
  ).toBeVisible();
  // The model's box, the upper half of the strokes' crop, lies where that crop lies on the work.
  const work = await sheet().exportWork();
  if (work === null || !("strokesBox" in work) || work.strokesBox === undefined)
    throw new Error("no crop of the strokes");
  const [top, left, bottom, right] = work.strokesBox;
  await waitFor(() =>
    expect(sheet().marks?.marks).toEqual([
      {
        kind: "line_marker",
        at: { box: [top, left, Math.round(top + (bottom - top) / 2), right] },
        name: "Tutor's mark: where the mistake is. Open the hint",
      },
    ]),
  );
  expect(sheet().marks?.submission).toEqual(work.submission);
  // Its press opens the rung's words at it; the panel keeps none of them.
  pressMarker();
  const hint = await screen.findByRole("dialog", { name: "Tutor's hint, hint 1 of 3" });
  expect(within(hint).getByText("Count the months from January.")).toBeVisible();
  // More hint sends the Check's work again, the sheet as it was.
  await userEvent.click(within(hint).getByRole("button", { name: "More hint" }));
  const second = await screen.findByRole("dialog", { name: "Tutor's hint, hint 2 of 3" });
  expect(within(second).getByText("Hint 2: count on from November.")).toBeVisible();
  expect(raises[0]?.rung).toBe(1);
  expect(raises[0]?.work).toEqual(submitted[0]?.work);
  await userEvent.click(within(second).getByRole("button", { name: "More hint" }));
  const last = await screen.findByRole("dialog", { name: "Tutor's hint, hint 3 of 3" });
  expect(within(last).queryByRole("button", { name: "More hint" })).toBeNull();
  // Escape closes it; the press of the marker opens it again.
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  // Other work takes the marker away: the rung's words stand in the panel then.
  writeOn(sheet());
  await waitFor(() => expect(sheet().marks).toBeUndefined());
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(await panel().findByText("Hint 3: count on from November.")).toBeVisible();
  expect(raises).toHaveLength(2);
});

it("sends the strokes on the sheet with the words of an option tapped under Show where", async () => {
  const { rungs, submitted, raises } = await renderSheet({
    task: COUNT,
    options: ["12", "9", "10", "13", "11"],
    marker: [0, 0, 1000, 1000],
  });
  await paperLaid();
  writeOn(sheet());
  tap(0);
  await expect.poll(() => rungs.length).toBe(1);
  // The tap goes alone; its rung's words read the strokes, so that the model places the mistake.
  expect(submitted[0]?.work).toBeUndefined();
  expect(submitted[0]?.tappedChoices[0]?.value).toBe("12");
  expect(rungs[0]?.work?.surface.case).toBe("sheet");
  await waitFor(() => expect(sheet().marks?.marks[0]?.kind).toBe("line_marker"));
  // Hint opens the marker's pop-over, where the words are.
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  const hint = await screen.findByRole("dialog", { name: "Tutor's hint, hint 1 of 3" });
  expect(within(hint).getByText("Count the months from January.")).toBeVisible();
  expect(raises).toHaveLength(0);
});

it("keeps the line marker where the paper is held beside the work in a window turned", async () => {
  await page.viewport(820, 1180);
  await renderSheet({ task: WRITTEN, marker: [0, 0, 500, 1000] });
  await paperLaid();
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await waitFor(() => expect(sheet().marks?.marks[0]?.kind).toBe("line_marker"));
  const { tracing } = sheet();
  if (tracing === undefined) throw new Error("no paper lies on the sheet");
  window.dispatchEvent(new Event("resize"));
  // As the canvas brings a paper into sight: its marks go with it, and then it tells.
  const moved = { ...tracing, at: [tracing.at[0], tracing.at[1] + 80] as const };
  sheet().tracing = moved;
  sheet().marks = undefined;
  sheet().dispatchEvent(new CustomEvent("tracingchange", { detail: moved, bubbles: true }));
  await waitFor(() => expect(sheet().marks?.marks[0]?.kind).toBe("line_marker"));
  expect(sheet().tracing).toEqual(tracing);
  pressMarker();
  expect(await screen.findByRole("dialog", { name: "Tutor's hint, hint 1 of 3" })).toBeVisible();
});

/** The words of the module's own a rung has when the own key gave none, and the outcome beside them. */
const LIMITED = {
  words: "Which month is the last one?",
  marks: [],
  outcome: { cause: Cause.LIMIT_REACHED, ownKeyLimit: { cause: LimitCause.LIMIT } },
};
const LIMIT_LINE = "The spending limit set for your AI key is reached";

/** The button of the tutor's panel by its name, if it stands. */
const panelButton = (name: string) => panel().queryByRole("button", { name });

/** The panel open, and a wrong answer written on the sheet: its rung's words come at once. */
async function wrongInPanel() {
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await panel().findByText(LIMITED.words);
}

it("asks a rung's words again, once the own key gave none, in the place of Explain differently", async () => {
  const { rungs, submitted, raises } = await renderSheet({
    task: WRITTEN,
    marker: [0, 0, 500, 1000],
    rung: (n) => (n < 2 ? LIMITED : {}),
  });
  await wrongInPanel();
  expect(panel().getByText(LIMIT_LINE)).toBeVisible();
  expect(panelButton("Explain differently")).toBeNull();
  const again = panel().getByRole("button", { name: "Ask again" });
  // The layout's width: the panel may still be opening, drawn at a scale below one.
  const wide = again.offsetWidth;
  expect(panelButton("More hint")).toBeVisible();
  // The same outcome: the words, why and the button stay. A request of its own each time.
  await userEvent.click(again);
  await expect.poll(() => rungs.length).toBe(2);
  await waitFor(() => expect(again).toHaveAttribute("aria-disabled", "false"));
  expect(panel().getByText(LIMITED.words)).toBeVisible();
  expect(panel().getByText(LIMIT_LINE)).toBeVisible();
  // More written since: the work the program read goes all the same.
  writeOn(sheet());
  await userEvent.click(again);
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  expect(panel().queryByText(LIMITED.words)).toBeNull();
  expect(panel().queryByText(LIMIT_LINE)).toBeNull();
  expect(rungs).toHaveLength(3);
  expect(new Set(rungs.map((each) => each.idempotencyKey)).size).toBe(3);
  for (const each of rungs) {
    expect(each.wrongAnswers).toBe(1);
    expect(each.work).toEqual(submitted[0]?.work);
  }
  expect(raises).toHaveLength(0);
  // Asked in the panel, the words stay in it. The button gave way in its place: as wide, in focus.
  expect(sheet().marks).toBeUndefined();
  expect(panelButton("Ask again")).toBeNull();
  const explain = panel().getByRole("button", { name: "Explain differently" });
  expect(explain.offsetWidth).toBe(wide);
  expect(explain).toHaveFocus();
});

it("holds Ask again back until the checks of the key open, then lets it go again with its key after a failure", async () => {
  let until = new Date(0);
  const { rungs } = await renderSheet({
    task: WRITTEN,
    rung: (n) => {
      if (n === 1) return new ConnectError("no answer", Code.Internal);
      if (n > 1) return {};
      until = new Date(Date.now() + 5000);
      const nextKeyCheck = timestampFromDate(until);
      return { ...LIMITED, outcome: { cause: Cause.KEY_CHECKS_EXHAUSTED, nextKeyCheck } };
    },
  });
  await wrongInPanel();
  expect(panel().getByText(/^Too many tries with AI keys\. You can try again/)).toBeVisible();
  const again = panel().getByRole("button", { name: "Ask again" });
  expect(again).toHaveAttribute("aria-disabled", "true");
  again.click();
  await waitFor(() => expect(again).toHaveAttribute("aria-disabled", "false"), { timeout: 10_000 });
  expect(Date.now()).toBeGreaterThanOrEqual(until.getTime());
  expect(rungs).toHaveLength(1);
  await userEvent.click(again);
  await expect.poll(() => rungs.length).toBe(2);
  await waitFor(() => expect(again).toHaveAttribute("aria-disabled", "false"));
  // What failed may have reached api: its key goes once more.
  await userEvent.click(again);
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  expect(rungs[2]?.idempotencyKey).toBe(rungs[1]?.idempotencyKey);
  expect(rungs[1]?.idempotencyKey).not.toBe(rungs[0]?.idempotencyKey);
});

it("asks again at the line marker the words of a rung More hint gave without the own key", async () => {
  const { rungs, raises, submitted } = await renderSheet({
    task: WRITTEN,
    marker: [0, 0, 500, 1000],
    raised: LIMITED,
    rung: (n) => (n === 0 ? {} : { rung: 2, words: "Count on from November." }),
  });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await waitFor(() => expect(sheet().marks?.marks[0]?.kind).toBe("line_marker"));
  pressMarker();
  const hint = await screen.findByRole("dialog", { name: "Tutor's hint, hint 1 of 3" });
  await userEvent.click(within(hint).getByRole("button", { name: "More hint" }));
  const second = await screen.findByRole("dialog", { name: "Tutor's hint, hint 2 of 3" });
  expect(await within(second).findByText(LIMITED.words)).toBeVisible();
  expect(within(second).getByText(LIMIT_LINE)).toBeVisible();
  await userEvent.click(within(second).getByRole("button", { name: "Ask again" }));
  expect(await within(second).findByText("Count on from November.")).toBeVisible();
  expect(within(second).queryByText(LIMIT_LINE)).toBeNull();
  // The rung is raised already: its words are asked, not a rung after it.
  expect(raises).toHaveLength(1);
  expect(rungs).toHaveLength(2);
  expect(rungs[1]?.wrongAnswers).toBe(1);
  expect(rungs[1]?.work).toEqual(submitted[0]?.work);
  expect(within(second).getByRole("button", { name: "Explain differently" })).toHaveAttribute(
    "aria-disabled",
    "false",
  );
});

it("sends the strokes beside an option tapped with Ask again only while the sheet is as it was", async () => {
  const { rungs } = await renderSheet({ task: COUNT, options: COUNTS, rung: () => LIMITED });
  await paperLaid();
  writeOn(sheet());
  tap(0);
  await expect.poll(() => rungs.length).toBe(1);
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await panel().findByText(LIMIT_LINE);
  const again = panel().getByRole("button", { name: "Ask again" });
  await userEvent.click(again);
  await expect.poll(() => rungs.length).toBe(2);
  expect(rungs[1]?.work).toEqual(rungs[0]?.work);
  expect(rungs[1]?.work).toBeDefined();
  await waitFor(() => expect(again).toHaveAttribute("aria-disabled", "false"));
  writeOn(sheet());
  await userEvent.click(again);
  await expect.poll(() => rungs.length).toBe(3);
  expect(rungs[2]?.work).toBeUndefined();
});

it("says a moment's failure after Ask again, and reads the attempt again once it moved on", async () => {
  const { hints } = await renderSheet({
    task: WRITTEN,
    ladder: true,
    rung: (n) => (n === 0 ? LIMITED : refusalOf(Cause.NOT_CURRENT)),
  });
  await wrongInPanel();
  await userEvent.click(panel().getByRole("button", { name: "Ask again" }));
  expect(await panel().findByText("Start from October.")).toBeVisible();
  expect(hints).toHaveLength(1);
  expect(panelButton("Ask again")).toBeNull();
  expect(panel().queryByText(LIMIT_LINE)).toBeNull();
  cleanup();

  await renderSheet({
    task: WRITTEN,
    rung: (n) => (n === 0 ? LIMITED : { ...LIMITED, outcome: { cause: Cause.AI_FAILURE } }),
  });
  await wrongInPanel();
  await userEvent.click(panel().getByRole("button", { name: "Ask again" }));
  await waitFor(() => expect(panelButton("Ask again")).toBeNull());
  expect(panel().getByText(LIMITED.words)).toBeVisible();
  expect(panel().queryByText(LIMIT_LINE)).toBeNull();
  expect(panel().getByText(outcomeText({ cause: Cause.AI_FAILURE }, WORDS.en))).toBeVisible();
});

it("says the tutor finds the place of a mistake only while words that read strokes are awaited", async () => {
  let release = () => {};
  const wordsHeld = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { rungs } = await renderSheet({
    task: COUNT,
    options: ["12", "9", "10", "13", "11"],
    marker: [0, 0, 1000, 1000],
    wordsHeld,
  });
  await paperLaid();
  // An option tapped with nothing written: the words come with no strokes, and no marker can.
  tap(0);
  await expect.poll(() => rungs.length).toBe(1);
  expect(rungs[0]?.work).toBeUndefined();
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(screen.queryByText("The tutor is finding the place of the mistake…")).toBeNull();
  release();
  // The words come, and with no strokes no line marker comes with them.
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  expect(sheet().marks).toBeUndefined();
});

it("says the tutor finds the place of a mistake while the words of an option tapped beside strokes are awaited", async () => {
  let release = () => {};
  const wordsHeld = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { rungs } = await renderSheet({
    task: COUNT,
    options: ["12", "9", "10", "13", "11"],
    marker: [0, 0, 1000, 1000],
    wordsHeld,
  });
  await paperLaid();
  writeOn(sheet());
  tap(0);
  await expect.poll(() => rungs.length).toBe(1);
  expect(await screen.findByText(/The tutor is finding the place of the mistake/)).toBeVisible();
  release();
  await waitFor(() => expect(sheet().marks?.marks[0]?.kind).toBe("line_marker"));
});

it("says a statement whose picture was not drawn, with no wait over it, and draws it on Try again", async () => {
  const drawn = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValueOnce("data:,");
  onTestFinished(() => drawn.mockRestore());
  await renderSheet({ undrawn: true });
  expect(drawn).toHaveBeenCalled();
  await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
  expect(screen.getByRole("button", { name: WORDS.en.text("task.home") })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: WORDS.en.text("boot.retry") }));
  expect(
    await screen.findByRole("heading", { name: WORDS.en.text("paper.module-task") }, SLOW),
  ).toBeVisible();
});

it("measures the room of the cards of two options with the same words, each a card of its own", async () => {
  const errors = vi.spyOn(console, "error");
  onTestFinished(() => errors.mockRestore());
  await renderSheet({ options: ["May", "May", "June"] });
  const room = document.querySelector(".nt-card-room");
  // "You chose" each option, three, "Answer removed" with each, the answers used up, and "Choose an
  // answer first".
  expect(room?.children).toHaveLength(8);
  expect(errors.mock.calls.flat().join(" ")).not.toMatch(/same key/);
});

it("goes on to the task the answer named on Next task, or asks the engine in the task skill", async () => {
  const { begun, chosen, attempts } = await renderSheet();
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await waitFor(() => expect(attempts).toEqual([undefined]));
  // Its words alone, with no arrow beside them, where the row fits them on one line.
  const next = row().getByRole("button", { name: "Next task" });
  const arrow = next.querySelector("svg");
  expect(arrow === null || getComputedStyle(arrow).display === "none").toBe(true);
  expect(document.querySelector(".nt-opening")).toBeNull();
  await userEvent.click(next);
  // The wait for the next task covers the sheet till that task is drawn in its place.
  expect(document.querySelector(".nt-opening")).not.toBeNull();
  await expect.poll(() => begun.length).toBe(1);
  expect(begun[0]?.start).toEqual({ case: "choiceId", value: "choice-2" });
  expect(chosen).toHaveLength(0);
});

it("asks the engine among the module's tasks when the answer named none, and says it gave nothing", async () => {
  const { chosen, begun } = await renderSheet({
    answer: () => ({
      solved: {},
      items: [
        {
          verdict: "correct",
          answerSlots: [
            { answerSlot: { item: 1, slot: 1 }, verdict: "correct", value: "December" },
          ],
        },
      ],
    }),
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  await expect.poll(() => chosen.length).toBe(1);
  expect(chosen[0]?.moduleId).toBe(MODULE);
  expect(await screen.findByText(/^There is nothing more to offer for now/)).toBeVisible();
  expect(begun).toHaveLength(0);
  expect(document.querySelector(".nt-opening")).toBeNull();
});

it("begins the task anew on the same sheet on a Check after Correct", async () => {
  const { begun, submitted, attempts } = await renderSheet({
    task: COUNT,
    options: ["12", "December", "10"],
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => submitted.length).toBe(2);
  expect(begun[0]?.start).toEqual({ case: "previousAttemptId", value: "a1" });
  expect(submitted[1]?.attemptId).toBe("a2");
  expect(submitted[1]?.work?.surface.case).toBe("sheet");
  expect(submitted[1]?.tappedChoices).toEqual([]);
  expect(attempts).toContain("a2");
  expect(sheet().chosen).toBe(1);
});

it("goes on on the same sheet with the same task, and opens another instance of a template as its own", async () => {
  // The same view, its members in another order.
  const { canvas, ...rest } = COUNT;
  const same = await renderSheet({ task: COUNT, options: MONTHS, taskAnew: { canvas, ...rest } });
  const again = async () => {
    tap(1);
    expect(await screen.findByText("Correct")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    writeOn(sheet());
    await userEvent.click(row().getByRole("button", { name: "Check" }));
  };
  const first = sheet();
  await again();
  await expect.poll(() => same.submitted.map((each) => each.attemptId)).toEqual(["a1", "a2"]);
  expect(sheet()).toBe(first);
  cleanup();

  const statement = [{ text: "How many matches are left?" }];
  const other = await renderSheet({
    task: COUNT,
    options: MONTHS,
    taskAnew: { ...COUNT, statement },
  });
  const before = sheet();
  await again();
  await waitFor(() => expect(other.opened.map((each) => each.attemptId)).toContain("a2"));
  await expect.poll(() => document.querySelector("novatrail-canvas")).not.toBe(before);
  await expect.poll(() => sheet()?.paper).toBeDefined();
  // No answer of the instance before is on it, none was sent on it, and its own is judged on it.
  expect(sheet().history).toEqual([]);
  expect(sheet().chosen).toBeUndefined();
  expect(other.submitted.map((each) => each.attemptId)).toEqual(["a1"]);
  tap(1);
  await expect.poll(() => other.submitted.map((each) => each.attemptId)).toEqual(["a1", "a2"]);
});

it("names the task skill in a pill that opens the choice of it", async () => {
  const { skills } = await renderSheet();
  const pill = await screen.findByRole(
    "button",
    { description: "Choose which tasks to solve" },
    SLOW,
  );
  expect(pill).toHaveTextContent("The tutor picks");
  expect(pill.querySelector(".nt-skill-sign")).toHaveAttribute("data-own", "false");
  await userEvent.click(pill);
  const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
  await userEvent.click(pick.getAllByRole("button", { name: "Months" })[0] as HTMLElement);
  await waitFor(() => expect(skills).toEqual([`${MODULE}/skill/months`]));
  await waitFor(() => expect(pill).toHaveTextContent("Months"));
  expect(pill.querySelector(".nt-skill-sign")).toHaveAttribute("data-own", "true");
});

it("has the flag of a report last in the bar, of this attempt, and keeps it once the task is over", async () => {
  const { reports } = await renderSheet({ adult: true });
  await screen.findByRole("button", { description: "Choose which tasks to solve" }, SLOW);
  const bar = within(document.querySelector<HTMLElement>(".nt-solve-nav") as HTMLElement);
  expect(bar.getAllByRole("button").at(-1)).toHaveAccessibleName("Report this task");
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(bar.getByRole("button", { name: "Report this task" }));
  await userEvent.click(
    await screen.findByRole("radio", { name: "The program judged the answer wrongly" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Thank you: the report is sent")).toBeVisible();
  expect(reports).toHaveLength(1);
  expect(reports[0]).toMatchObject({
    attemptId: "a1",
    action: Action.LEARNING,
    reply: TutorReply.TASK,
    words: "",
  });
});

it("keeps the flag of a task taken away, behind the PIN in a child's profile", async () => {
  await renderSheet({ away: ["work"] });
  tap(0);
  expect(await screen.findByText("This task is closed")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Report this task, behind the PIN" }));
  const pad = within(await screen.findByRole("dialog", { name: "For grown-ups" }));
  expect(pad.getByText("Only a grown-up can report a task. Call yours over")).toBeVisible();
  expect(screen.queryByRole("form", { name: "Report this task" })).toBeNull();
});

it("says in the pill that the skill did not load, and reads it again", async () => {
  for (const down of ["lists", "map"] as const) {
    const skillsOf: Setup["skillsOf"] = { down };
    await renderSheet({ skillsOf });
    const failed = await screen.findByRole(
      "button",
      { name: "Skill didn't load. Try again" },
      SLOW,
    );
    expect(document.querySelector(".nt-skill-loading")).toBeNull();
    skillsOf.down = undefined;
    await userEvent.click(failed);
    expect(
      await screen.findByRole("button", { description: "Choose which tasks to solve" }, SLOW),
    ).toHaveTextContent("The tutor picks");
    cleanup();
  }
});

it("has no pill, and waits for none, on a task of a module no longer connected", async () => {
  await renderSheet({ skillsOf: { down: "gone" } });
  await waitFor(() => expect(document.querySelector(".nt-skill-loading")).toBeNull());
  expect(document.querySelector(".nt-skill-pill")).toBeNull();
  const bar = within(document.querySelector<HTMLElement>(".nt-solve-nav") as HTMLElement);
  expect(bar.getAllByRole("button")).toHaveLength(1);
  expect(bar.getByRole("button", { name: "Report this task, behind the PIN" })).toBeVisible();
});

it("asks for a task of the skill just chosen once api has kept it, not for the one the answer named", async () => {
  let kept = () => {};
  const { chosen, begun, skills } = await renderSheet({
    skillHeld: new Promise((settle) => {
      kept = settle;
    }),
    chooses: true,
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(
    await screen.findByRole("button", { description: "Choose which tasks to solve" }, SLOW),
  );
  const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
  await userEvent.click(pick.getAllByRole("button", { name: "Months" })[0] as HTMLElement);
  await waitFor(() => expect(skills).toHaveLength(1));
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
  expect(chosen).toHaveLength(0);
  expect(begun).toHaveLength(0);
  kept();
  await expect.poll(() => begun.length).toBe(1);
  expect(chosen).toHaveLength(1);
  expect(begun[0]?.start.value).toBe("choice-3");
});

/** The boxes of the sheet's parts, and where its zoom and its scroll stand. */
function laidOut() {
  const root = sheet().shadowRoot as ShadowRoot;
  const viewport = root.querySelector(".viewport") as HTMLElement;
  return {
    box: (part: string) => (root.querySelector(part) as Element).getBoundingClientRect(),
    at: () => [sheet().zoom, Math.round(viewport.scrollLeft), Math.round(viewport.scrollTop)],
  };
}
const place = () => screen.getByRole("complementary", { name: "Tutor" }).getAttribute("data-place");

it("draws the sheet back and moves it out from under the tutor's panel beside it, and gives it back as it closes", async () => {
  await page.viewport(1194, 834);
  await renderSheet({ task: COUNT });
  await paperLaid();
  const { box, at } = laidOut();
  await expect.poll(() => Math.round(box(".tracing-cover").width)).toBe(800);
  expect(at()).toEqual([1, 0, 0]);
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  // Between the bar of tools and the panel, 12 from either: a card of 800 in a room of 686.
  await expect.poll(() => Math.round(box(".tracing-cover").right)).toBe(766);
  await expect.poll(() => sheet().zoom).toBe(0.857);
  expect(Math.abs(box(".tracing-cover").left - box(".tools").right - 12)).toBeLessThanOrEqual(1);
  expect(place()).toBe("beside");
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  await expect.poll(at).toEqual([1, 0, 0]);
});

it("keeps the learner's own zoom, given to the sheet while the panel is open", async () => {
  await page.viewport(1194, 834);
  await renderSheet({ task: COUNT });
  await paperLaid();
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  await expect.poll(() => sheet().zoom).toBe(0.857);
  await expect.poll(() => laidOut().at()[1]).toBeGreaterThan(200);
  // As by Zoom in of the bar of tools.
  sheet().zoom = 1.25;
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  await new Promise((done) => setTimeout(done, 400));
  expect(sheet().zoom).toBe(1.25);
  // The zoom is the page's: the next test starts at the fit.
  sheet().zoom = 1;
});

it("gives the page's zoom back at once as the task goes on the sheet's way back", async () => {
  await page.viewport(1194, 834);
  await renderSheet({ task: COUNT });
  await paperLaid();
  const element = sheet();
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  await expect.poll(() => element.zoom).toBe(0.857);
  panel().getByRole("button", { name: "Close" }).click();
  await waitFor(() => expect(screen.queryByRole("complementary", { name: "Tutor" })).toBeNull());
  cleanup();
  expect(element.zoom).toBe(1);
});

it("opens the panel from below where the card has no room beside it, the whole of it over the panel as its options open", async () => {
  await page.viewport(834, 1194);
  await renderSheet({ task: { ...COUNT, statement: LONG }, options: ["12", "9", "10"] });
  await paperLaid();
  const { box, at } = laidOut();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await waitFor(() => expect(place()).toBe("below"));
  expect(sheet().hasAttribute("tools-hidden")).toBe(true);
  // Its first words are in sight while no options stand open.
  await expect.poll(() => box(".tracing-cover").top).toBeGreaterThanOrEqual(0);
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await expect
    .poll(() => 1194 * 0.49 - box(".tracing-choices .options").bottom)
    .toBeGreaterThanOrEqual(11);
  expect(box(".tracing-choices .options").top).toBeGreaterThan(60);
  // The whole card goes over the panel, its beginning under the bar, a little back in scale.
  expect(box(".tracing-cover").top).toBeGreaterThan(62);
  await expect.poll(() => sheet().zoom).toBeLessThan(1);
  expect(sheet().zoom).toBeGreaterThan(0.85);
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  expect(sheet().hasAttribute("tools-hidden")).toBe(false);
  await expect.poll(() => at()[0]).toBe(1);
});

/** How far the options reach under what stands at the foot, px: the verdict's card, or the panel. */
const hidden = (over: string) => {
  const card = document.querySelector(over)?.getBoundingClientRect();
  if (card === undefined) throw new Error(`no ${over}`);
  return laidOut().box(".tracing-choices .options").bottom - card.top;
};
/** A statement whose paper the element lays as tall as the room over the cards' own. */
const full = (words: number) => [
  { text: Array.from({ length: words }, () => "matches").join(" ") },
];

for (const [width, height, words] of [
  [1194, 834, 70],
  [390, 844, 90],
] as const)
  it(`keeps the options left clear of the card that says one was taken out, where they stood, at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    const task = { ...CHOICE, statement: full(words) };
    // As many rows of options before the wrong one is taken out as after.
    await renderSheet({ task, options: ["May", "June", "July"], answer: lastAnswered() });
    await paperLaid();
    const { box, at } = laidOut();
    sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
    // The sheet stands still once it has brought the options opened over the room of the cards.
    await waitFor(() => expect(box(".tracing-choices .options").height).toBeGreaterThan(0));
    await waitFor(() =>
      expect(box(".tracing-choices .options").bottom).toBeLessThanOrEqual(paperFloor() + 0.5),
    );
    const stood = box(".tracing-choices .options").bottom;
    const [, , from = 0] = at();
    tap(0);
    await screen.findByText("Answer removed");
    await waitFor(() => expect(sheet().paper?.options).toHaveLength(2));
    // The band grows after the card has come: nothing is hidden till then.
    await waitFor(() => expect(at()[2]).toBeGreaterThan(from));
    await waitFor(() => expect(hidden(".nt-task-foot > .nt-card-verdict")).toBeLessThanOrEqual(1));
    // By no more than the band has grown.
    expect(box(".tracing-choices .options").bottom).toBeGreaterThanOrEqual(stood - 2);
    // A scroll of the learner's stays theirs, the card still there.
    const viewport = sheet().shadowRoot?.querySelector(".viewport") as HTMLElement;
    sheet().dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
    viewport.scrollTop = from;
    await new Promise((done) => setTimeout(done, 100));
    expect(at()[2]).toBe(from);
  });

it("opens a task whole over the row where the button of its options would lie under it, till a touch", async () => {
  await page.viewport(390, 844);
  const task = { ...CHOICE, statement: full(160) };
  await renderSheet({ task, options: ["May", "June", "July"] });
  await paperLaid();
  const { box, at } = laidOut();
  const over = () =>
    (document.querySelector(".nt-task-row")?.getBoundingClientRect().top ?? 0) -
    box(".tracing-choices .reveal").bottom;
  await expect.poll(() => at()[0]).toBeLessThan(1);
  await expect.poll(over).toBeGreaterThanOrEqual(0);
  expect(at()[0]).toBeGreaterThanOrEqual(0.85);
  const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
  await expect.poll(() => box(".tracing-cover").top).toBeGreaterThanOrEqual(bar);
  cleanup();
  expect((document.createElement("novatrail-canvas") as CanvasElement).zoom).toBe(1);
});

for (const [width, height] of [
  [844, 390],
  [820, 1180],
] as const)
  it(`gives the learner's zoom back to a task drawn back so as the window is turned to ${width} × ${height}`, async () => {
    await page.viewport(390, 844);
    await renderSheet({
      task: { ...CHOICE, statement: full(160) },
      options: ["May", "June", "July"],
    });
    await paperLaid();
    await expect.poll(() => sheet().zoom).toBeLessThan(1);
    await turn(width, height);
    await expect.poll(() => sheet().zoom).toBe(1);
    await new Promise((done) => setTimeout(done, 300));
    expect(sheet().zoom).toBe(1);
  });

it("opens the options of a task drawn back so where it stands, a finger's target there still", async () => {
  await page.viewport(390, 844);
  await renderSheet({ task: { ...CHOICE, statement: full(160) }, options: ["5", "6", "7"] });
  await paperLaid();
  await expect.poll(() => sheet().zoom).toBeLessThan(1);
  await sheetRests();
  const { at, box } = laidOut();
  const stood = [at(), box(".tracing-cover"), box(".tracing-choices")];
  const reveal = sheet().shadowRoot?.querySelector(".tracing-choices .reveal") as HTMLElement;
  await userEvent.click(reveal);
  await sheetRests();
  expect([at(), box(".tracing-cover"), box(".tracing-choices")]).toEqual(stood);
  await waitFor(() => {
    const options = [
      ...(sheet().shadowRoot?.querySelectorAll(".tracing-choices .options button") ?? []),
    ].map((option) => option.getBoundingClientRect());
    expect(options).toHaveLength(3);
    const foot = document.querySelector(".nt-task-row")?.getBoundingClientRect().top ?? 0;
    for (const { width, height, bottom } of options) {
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44 * 0.8);
      expect(bottom).toBeLessThanOrEqual(foot);
    }
  });
  expect(sheet().shadowRoot?.querySelector(".tracing-choices.open")).not.toBeNull();
  cleanup();
  expect((document.createElement("novatrail-canvas") as CanvasElement).zoom).toBe(1);
});

/** How far the paper begins under the top bar, and the options end above `over`, px. */
const clear = (over: string) => {
  const { box } = laidOut();
  const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
  const foot = document.querySelector(over)?.getBoundingClientRect().top ?? Number.NaN;
  return [box(".tracing-cover").top - bar, foot - box(".tracing-choices .options").bottom] as const;
};
const ROW = ".nt-task-row";
const CARD = ".nt-task-foot > .nt-card-verdict";

for (const [width, height, words] of [
  [390, 844, 110],
  [390, 844, 130],
  [1180, 820, 190],
] as const)
  it(`moves neither the paper nor the sheet as the options open, into the room of a card too, at ${width} × ${height} of ${words} words`, async () => {
    await page.viewport(width, height);
    await renderSheet({ task: { ...CHOICE, statement: full(words) }, options: COUNTS });
    await paperLaid();
    const { at } = laidOut();
    const room = sheet().style.getPropertyValue(CARD_ROOM);
    await sheetRests();
    // What each frame shows on the way.
    const shown: number[] = [];
    let looks = true;
    const look = () => {
      shown.push(laidOut().box(".tracing-cover").top);
      if (looks) requestAnimationFrame(look);
    };
    look();
    sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
    await waitFor(() =>
      expect(laidOut().box(".tracing-choices .options").height).toBeGreaterThan(0),
    );
    await sheetRests();
    looks = false;
    // The paper's own margin alone may lie under the bar.
    const [top, foot] = clear(ROW);
    expect(top).toBeGreaterThanOrEqual(-8);
    expect(foot).toBeGreaterThanOrEqual(0);
    expect(Math.max(...shown) - Math.min(...shown)).toBeLessThanOrEqual(0.01);
    expect(sheet().style.getPropertyValue(CARD_ROOM)).toBe(room);
    // A card that comes hides no option, and as it is put away the statement is back.
    const [, , stood] = at();
    tap(0);
    await screen.findByText("Not yet");
    await sheetRests();
    if (width < 600) expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await sheetRests();
    expect(Math.abs((at()[2] ?? 0) - (stood ?? 0))).toBeLessThanOrEqual(1);
  });

for (const [width, height, words] of [
  [390, 844, 110],
  [1180, 820, 190],
] as const)
  it(`begins a tall sheet whose options stand open at its statement, clear of a card, at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    const statement = [...full(words), { text: OF_THESE.en }];
    await renderSheet({ task: { ...CHOICE, statement }, options: COUNTS });
    await paperLaid();
    await sheetRests();
    const { box, at } = laidOut();
    expect(box(".tracing-choices .options").height).toBeGreaterThan(0);
    expect(clear(ROW)[0]).toBeGreaterThanOrEqual(0);
    const stood = at();
    // A card that comes hides no option, and as it is put away the statement is back.
    tap(0);
    await screen.findByText("Not yet");
    await sheetRests();
    if (width < 600) expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await sheetRests();
    expect(Math.abs((at()[2] ?? 0) - (stood[2] ?? 0))).toBeLessThanOrEqual(1);
  });

for (const [width, height, words] of [
  [390, 844, 110],
  [1180, 820, 190],
] as const)
  it(`opens the options by the paper as it is laid, its picture read before the browser tells of the sheet's size, at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    // As on a busy device, whose first frame comes after the picture: nobody is told of a size till then.
    let told = false;
    const waits: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class extends ResizeObserver {
        constructor(call: ResizeObserverCallback) {
          super((entries, observer) => {
            if (told) call(entries, observer);
            else waits.push(() => call(entries, observer));
          });
        }
      },
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const statement = [...full(words), { text: OF_THESE.en }];
    await renderSheet({ task: { ...CHOICE, statement }, options: COUNTS });
    await waitFor(() => expect(sheet().paper).toBeDefined());
    const picture = sheet().paper?.statement as Blob;
    // The element has begun to read it already, and reads its pixels after that.
    for (let n = 0; n < 3; n += 1) (await createImageBitmap(picture)).close();
    await new Promise((done) => setTimeout(done, 200));
    told = true;
    for (const tell of waits) tell();
    await paperLaid();
    await sheetRests();
    const { box, at } = laidOut();
    const option = box(".tracing-choices .options button").height;
    expect(option).toBeGreaterThanOrEqual(43);
    expect(option).toBeLessThan(56);
    // A card that comes and goes leaves the sheet at its statement.
    const stood = at();
    tap(0);
    await screen.findByText("Not yet");
    await sheetRests();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await sheetRests();
    expect(Math.abs((at()[2] ?? 0) - (stood[2] ?? 0))).toBeLessThanOrEqual(1);
  });

for (const [width, height, before] of [
  [390, 844, 1180],
  [1180, 820, 390],
] as const)
  it(`lets the canvas lay the paper of a task opened before the window tells of its size, at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    // As a busy browser does: the page is laid out in the new window, and `innerWidth` is the old one's.
    const late = vi.spyOn(window, "innerWidth", "get").mockReturnValue(before);
    onTestFinished(() => late.mockRestore());
    let laid = 0;
    const lays = () => {
      laid += 1;
    };
    window.addEventListener("tracingchange", lays, true);
    onTestFinished(() => window.removeEventListener("tracingchange", lays, true));
    const opened = new MutationObserver(() => {
      if (document.querySelector("novatrail-canvas") === null) return;
      opened.disconnect();
      window.dispatchEvent(new Event("resize"));
    });
    opened.observe(document.body, { childList: true, subtree: true });
    onTestFinished(() => opened.disconnect());
    const statement = [...full(110), { text: OF_THESE.en }];
    await renderSheet({ task: { ...CHOICE, statement }, options: COUNTS });
    await waitFor(() => expect(laid).toBeGreaterThan(0));
    late.mockRestore();
    window.dispatchEvent(new Event("resize"));
    await paperLaid();
    await sheetRests();
    // At the sheet's right edge, its words large enough to read, and an option near the 44 px of a
    // finger: the canvas measures it by a scale on the way, a few px off. Measured before the paper is laid
    // at all, it would have 30 px here and 86 on the phone.
    const { box } = laidOut();
    expect(Math.abs(width - 16 - box(".tracing-cover").right)).toBeLessThanOrEqual(1);
    expect(box(".tracing-cover").width).toBeGreaterThan(200);
    const option = box(".tracing-choices .options button").height;
    expect(option).toBeGreaterThan(36);
    expect(option).toBeLessThan(56);
  });

it("clears the options of a tall sheet from the card of a Check with nothing written, and brings the statement back", async () => {
  await page.viewport(390, 844);
  await renderSheet({ task: { ...COUNT, statement: full(130) }, options: COUNTS });
  await paperLaid();
  const { at } = laidOut();
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const [, , stood = 0] = at();
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  const line = await screen.findByText("Write your solution first");
  await sheetRests();
  expect(at()[2]).toBeGreaterThan(stood);
  expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
  const card = line.closest<HTMLElement>(".nt-card-verdict") as HTMLElement;
  await userEvent.click(within(card).getByRole("button", { name: "OK" }));
  await sheetRests();
  expect(Math.abs((at()[2] ?? 0) - stood)).toBeLessThanOrEqual(1);
});

it("brings the statement back as the card is put away after the tutor's window stood over it", async () => {
  await page.viewport(390, 844);
  await renderSheet({ task: { ...CHOICE, statement: full(130) }, options: COUNTS });
  await paperLaid();
  const { at } = laidOut();
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const [, , stood = 0] = at();
  tap(0);
  await screen.findByText("Not yet");
  await sheetRests();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await sheetRests();
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  await sheetRests();
  expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await sheetRests();
  expect(Math.abs((at()[2] ?? 0) - stood)).toBeLessThanOrEqual(1);
});

it("leaves the statement in sight under a card the options are clear of, in a window grown taller since", async () => {
  await page.viewport(390, 700);
  await renderSheet({ task: { ...CHOICE, statement: full(90) }, options: COUNTS });
  await paperLaid();
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  await page.viewport(390, 900);
  await sheetRests();
  const [, , stood] = laidOut().at();
  tap(0);
  await screen.findByText("Not yet");
  await sheetRests();
  expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
  expect(laidOut().at()[2]).toBe(stood);
});

it("leaves the sheet where the learner has it as the card that moved it is put away", async () => {
  await page.viewport(390, 844);
  await renderSheet({ task: { ...CHOICE, statement: full(130) }, options: COUNTS });
  await paperLaid();
  const { at } = laidOut();
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const [, , stood = 0] = at();
  tap(0);
  await screen.findByText("Not yet");
  await sheetRests();
  const [, , moved = 0] = at();
  expect(moved).toBeGreaterThan(stood);
  sheet().dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await sheetRests();
  expect(at()[2]).toBe(moved);
  // Turned, the window lays the paper anew, over the whole room of a card.
  await turn(400, 844);
  await sheetRests();
  tap(1);
  await screen.findByText("Not yet");
  await sheetRests();
  expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
});

it("brings the statement back after a second wrong option pressed under the first one's card", async () => {
  await page.viewport(390, 844);
  let answers: () => void = () => {};
  let held = Promise.resolve();
  await renderSheet({
    task: { ...CHOICE, statement: full(130) },
    options: COUNTS,
    get held() {
      return held;
    },
  });
  await paperLaid();
  const { at } = laidOut();
  const root = sheet().shadowRoot as ShadowRoot;
  root.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const [, , stood = 0] = at();
  const options = root.querySelectorAll<HTMLElement>(".tracing-choices .options button");
  const shown: number[] = [];
  let looks = true;
  const look = () => {
    shown.push(at()[2] ?? 0);
    if (looks) requestAnimationFrame(look);
  };
  for (const option of [0, 1]) {
    await userEvent.click(options[option] as HTMLElement);
    if (option === 1) {
      await waitFor(() => expect(document.querySelector(CARD)).toBeNull());
      await sheetRests();
      answers();
    }
    await waitFor(() => expect(sheet().optionVerdicts?.[option]).toBe("not_yet"));
    await screen.findByText("Not yet");
    await sheetRests();
    expect(at()[2]).toBeGreaterThan(stood);
    expect(clear(CARD)[1]).toBeGreaterThanOrEqual(-1);
    if (option === 1) break;
    held = new Promise((resolve) => {
      answers = resolve;
    });
    look();
  }
  looks = false;
  // While the second is on its way, with no card, the sheet waits for the next where it stands.
  expect(Math.max(...shown) - Math.min(...shown)).toBeLessThanOrEqual(1);
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await sheetRests();
  expect(Math.abs((at()[2] ?? 0) - stood)).toBeLessThanOrEqual(1);
});

it("goes back to where a drag begun on an option has the sheet, not to where it stood before", async () => {
  await page.viewport(390, 844);
  await renderSheet({ task: { ...COUNT, statement: full(130) }, options: COUNTS });
  await paperLaid();
  const { at } = laidOut();
  const root = sheet().shadowRoot as ShadowRoot;
  root.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const [, , stood = 0] = at();
  tap(0);
  await screen.findByText("Not yet");
  await sheetRests();
  const [, , moved = 0] = at();
  const option = root.querySelector(".tracing-choices .options button");
  const finger = { bubbles: true, composed: true, isPrimary: true, pointerId: 7 };
  option?.dispatchEvent(new PointerEvent("pointerdown", finger));
  (root.querySelector(".viewport") as HTMLElement).scrollTop = moved - 30;
  option?.dispatchEvent(new PointerEvent("pointercancel", finger));
  await sheetRests();
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await screen.findByText("Write your solution first");
  await sheetRests();
  expect(at()[2]).toBeGreaterThan(moved - 30);
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  // The verdict's card is under that one.
  await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await sheetRests();
  expect(moved - 30 - stood).toBeGreaterThan(5);
  expect(Math.abs((at()[2] ?? 0) - (moved - 30))).toBeLessThanOrEqual(1);
});

it("brings the statement back no further than leaves the options above the line of a Check that failed", async () => {
  await page.viewport(390, 844);
  let fail: (cause: ConnectError) => void = () => {};
  const held = new Promise<void>((_, reject) => {
    fail = reject;
  });
  await renderSheet({ task: { ...COUNT, statement: full(130) }, options: COUNTS, held });
  await paperLaid();
  const { at } = laidOut();
  writeOn(sheet());
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const [, , stood = 0] = at();
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await waitFor(() => expect(document.querySelector(CARD)).not.toBeNull());
  await sheetRests();
  expect(at()[2]).toBeGreaterThan(stood);
  fail(new ConnectError("a refusal", Code.InvalidArgument));
  await screen.findByText(REFUSED);
  await sheetRests();
  expect(document.querySelector(CARD)).toBeNull();
  expect(clear(".nt-task-foot > .nt-error")[1]).toBeGreaterThanOrEqual(-1);
});

it("keeps the options above the line of a tap on one of them that failed, where no card stood before", async () => {
  await page.viewport(390, 844);
  let fail: (cause: ConnectError) => void = () => {};
  let held: Promise<void> | undefined = new Promise<void>((_, reject) => {
    fail = reject;
  });
  await renderSheet({
    task: { ...CHOICE, statement: full(130) },
    options: COUNTS,
    get held() {
      return held;
    },
  });
  await paperLaid();
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await sheetRests();
  const { at } = laidOut();
  const [, , stood = 0] = at();
  tap(0);
  await sheetRests();
  // A pen that came down meanwhile writes on a sheet that stands.
  const surface = sheet().shadowRoot?.querySelector(".tracing-cover");
  const pen = { bubbles: true, composed: true, isPrimary: true, pointerId: 7, pointerType: "pen" };
  surface?.dispatchEvent(new PointerEvent("pointerdown", pen));
  fail(new ConnectError("a refusal", Code.InvalidArgument));
  await screen.findByText(REFUSED);
  await sheetRests();
  expect(at()[2]).toBe(stood);
  surface?.dispatchEvent(new PointerEvent("pointercancel", pen));
  await expect.poll(() => at()[2]).toBeGreaterThan(stood);
  await sheetRests();
  expect(document.querySelector(CARD)).toBeNull();
  expect(clear(".nt-task-foot > .nt-error")[1]).toBeGreaterThanOrEqual(-1);
  // The statement comes back as the card of the next answer leaves.
  held = undefined;
  tap(1);
  await screen.findByText("Not yet");
  await sheetRests();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await sheetRests();
  expect(Math.abs((at()[2] ?? 0) - stood)).toBeLessThanOrEqual(1);
});

/** Whether this part of the sheet's options stands clear between the top bar and the card over the row. */
const inSight = (part: string) => {
  const { box } = laidOut();
  const { left, right, top, bottom } = box(part);
  const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
  const card = document.querySelector(".nt-task-foot > .nt-card-verdict")?.getBoundingClientRect();
  if (card === undefined || bottom === top) return false;
  return top >= bar && bottom <= card.top && left >= box(".tools").right && right <= innerWidth;
};

for (const [width, height, words, lesson] of [
  [390, 844, 260, undefined],
  [1180, 820, 460, undefined],
  [390, 844, 260, true],
] as const)
  it(`brings the button of the options into sight on a Check that asks for one, on a ${lesson ? "lesson's " : ""}task taller than the screen at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    const { submitted } = await renderSheet({
      task: { ...CHOICE, statement: full(words) },
      options: MONTHS,
      ...(lesson && { lesson }),
    });
    await paperLaid();
    writeOn(sheet());
    const { box, at } = laidOut();
    const reveal = ".tracing-choices .reveal";
    expect(box(reveal).top).toBeGreaterThan(height);
    const before = { tracing: sheet().tracing, history: sheet().history };
    const [zoom] = at();
    const check = row().getByRole("button", { name: "Check" });
    await userEvent.click(check);
    await expect.poll(() => inSight(reveal)).toBe(true);
    await sheetRests();
    expect(inSight(reveal)).toBe(true);
    // By a scroll alone: the paper and the strokes lie where they lay on the sheet, at its zoom.
    expect({ tracing: sheet().tracing, history: sheet().history }).toEqual(before);
    expect(at()[0]).toBe(zoom);
    // Once: a sheet the learner takes back stays so, till another Check.
    const viewport = sheet().shadowRoot?.querySelector(".viewport") as HTMLElement;
    viewport.scrollTop = 0;
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    await sheetRests();
    expect(at()[2]).toBe(0);
    await userEvent.click(check);
    await expect.poll(() => inSight(reveal)).toBe(true);
    // The options opened from there stand in sight too, and a Check moves nothing any more.
    await sheetRests();
    sheet().shadowRoot?.querySelector<HTMLElement>(reveal)?.click();
    await expect.poll(() => inSight(".tracing-choices .options")).toBe(true);
    await sheetRests();
    const stood = at();
    await userEvent.click(check);
    await sheetRests();
    expect(at()).toEqual(stood);
    expect(submitted).toHaveLength(0);
  });

it("brings the options that stand open into sight on such a Check, at the learner's own zoom", async () => {
  await page.viewport(390, 844);
  await renderSheet({
    task: { ...CHOICE, statement: full(260) },
    options: MONTHS,
    answersByTap: true,
  });
  await paperLaid();
  sheet().zoom = 1.25;
  await sheetRests();
  const options = ".tracing-choices .options";
  expect(laidOut().box(options).top).toBeGreaterThan(844);
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => laidOut().at()[2]).toBeGreaterThan(0);
  await sheetRests();
  const card = document.querySelector(".nt-task-foot > .nt-card-verdict") as HTMLElement;
  expect(laidOut().box(options).bottom).toBeLessThanOrEqual(card.getBoundingClientRect().top);
  expect(sheet().zoom).toBe(1.25);
  // The zoom is the page's: the next test starts at the fit.
  sheet().zoom = 1;
});

for (const [width, height] of [
  [390, 844],
  [1180, 820],
] as const)
  it(`moves no sheet whose options' button is in sight on such a Check, at ${width} × ${height}`, async () => {
    await page.viewport(width, height);
    await renderSheet();
    await paperLaid();
    const stood = laidOut().at();
    await userEvent.click(row().getByRole("button", { name: "Check" }));
    await screen.findByText("Choose an answer first");
    await sheetRests();
    expect(inSight(".tracing-choices .reveal")).toBe(true);
    expect(laidOut().at()).toEqual(stood);
  });

it("leaves the sheet as it stands where the card hides no option", async () => {
  await page.viewport(390, 844);
  await renderSheet({ answer: lastAnswered() });
  await paperLaid();
  tap(0);
  await screen.findByText("Answer removed");
  await waitFor(() => expect(sheet().paper?.options).toHaveLength(2));
  await new Promise((done) => setTimeout(done, 100));
  expect(laidOut().at()).toEqual([1, 0, 0]);
});

it("keeps the options left clear of the open panel from below too", async () => {
  await page.viewport(390, 844);
  const task = { ...CHOICE, statement: full(70) };
  await renderSheet({ task, options: ["May", "June", "July"], answer: lastAnswered() });
  await paperLaid();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await waitFor(() => expect(place()).toBe("below"));
  sheet().shadowRoot?.querySelector<HTMLElement>(".tracing-choices .reveal")?.click();
  await expect
    .poll(() => 844 * 0.49 - laidOut().box(".tracing-choices .options").bottom)
    .toBeGreaterThanOrEqual(11);
  const band = laidOut().box(".tracing-choices").height;
  tap(0);
  await waitFor(() => expect(sheet().paper?.options).toHaveLength(2));
  // By the line of the last answer.
  await expect.poll(() => laidOut().box(".tracing-choices").height).toBeGreaterThan(band + 1);
  await expect
    .poll(() => 844 * 0.49 - laidOut().box(".tracing-choices .options").bottom)
    .toBeGreaterThanOrEqual(11);
  // And stay so once the sheet has come to rest, whatever moved it.
  await sheetRests();
  expect(844 * 0.49 - laidOut().box(".tracing-choices .options").bottom).toBeGreaterThanOrEqual(11);
});

it("goes on in the same panel as the window is turned, its question half written kept", async () => {
  await page.viewport(1194, 834);
  await renderSheet({ task: COUNT });
  await paperLaid();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await waitFor(() => expect(place()).toBe("beside"));
  await expect.poll(() => sheet().zoom).toBe(0.857);
  const aside = screen.getByRole("complementary", { name: "Tutor" });
  await userEvent.type(panel().getByRole("textbox"), "Where do I");
  await turn(834, 1194);
  await waitFor(() => expect(place()).toBe("below"));
  expect(screen.getByRole("complementary", { name: "Tutor" })).toBe(aside);
  expect(panel().getByRole("textbox")).toHaveValue("Where do I");
  // The sheet stands by the learner's own zoom, the card whole in the window.
  const { box, at } = laidOut();
  await expect.poll(at).toEqual([1, 0, 0]);
  await expect.poll(() => box(".tracing-cover").right).toBeLessThanOrEqual(834);
  await turn(1194, 834);
  await waitFor(() => expect(place()).toBe("beside"));
  await expect.poll(() => Math.round(box(".tracing-cover").right)).toBeLessThanOrEqual(766);
  expect(panel().getByRole("textbox")).toHaveValue("Where do I");
});

it("gives the module's own hint, and no Show the solution", async () => {
  await renderSheet();
  await userEvent.click(row().getByRole("button", { name: "Hint" }));
  expect(await panel().findByText("Which month is the last one?")).toBeVisible();
  expect(panel().getByText("Count on")).toBeVisible();
  expect(panel().getByText("The year begins in January")).toBeVisible();
  expect(panel().queryByRole("button", { name: /Show the solution/ })).toBeNull();
});

it("has the panel of a task from paper, whose field asks on the module's attempt with no work", async () => {
  const { asked } = await renderSheet();
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(
    panel().getByText(
      "Ask about this task by text or voice, or take a hint: the tutor answers with a question, never with the answer. A program checks every answer.",
    ),
  ).toBeVisible();
  const field = panel().getByRole("textbox", { name: "Your question about the task" });
  await userEvent.type(field, "Where do I start?{Enter}");
  expect(await panel().findByText("Which month comes after November?")).toBeVisible();
  expect(asked).toHaveLength(1);
  expect(asked[0]?.attemptId).toBe("a1");
  expect(asked[0]?.question).toBe("Where do I start?");
  expect(asked[0]?.work).toBeUndefined();
});

it("holds who opens the learner's own questions in the field's place, and the field in grown-up mode", async () => {
  const answer = vi.fn();
  await renderSheet({ questionsClosed: answer });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(panel().queryByRole("textbox")).toBeNull();
  await userEvent.click(
    panel().getByRole("button", { name: "Your own questions open when your grown-up says yes" }),
  );
  const window = within(
    await screen.findByRole("alertdialog", { name: "Your grown-up says yes first" }),
  );
  await userEvent.click(window.getByRole("button", { name: "I’m the grown-up: answer" }));
  expect(answer).toHaveBeenCalledOnce();
  // A grown-up's own request is no question of the learner's.
  await userEvent.click(panel().getByRole("button", { name: "Grown-up mode" }));
  const pad = within(await screen.findByRole("dialog", { name: "Grown-up mode" }));
  for (const digit of "5555") await userEvent.click(pad.getByRole("button", { name: digit }));
  expect(
    await panel().findByRole("textbox", { name: "Your question about the task" }),
  ).toBeVisible();
});

it("asks in grown-up mode on the module's attempt with the paper's work", async () => {
  const { grown } = await renderSheet({ adult: true });
  const element = sheet();
  Object.assign(element, {
    cropStrokes: vi.fn(() => [{ id: 1, points: [300, 900, 340, 960] }]),
    drawTutor: vi.fn(() => Promise.resolve()),
  });
  writeOn(element);
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  await userEvent.click(panel().getByRole("button", { name: "Grown-up mode" }));
  const pad = within(await screen.findByRole("dialog", { name: "Grown-up mode" }));
  for (const digit of "5555") await userEvent.click(pad.getByRole("button", { name: digit }));
  const field = await panel().findByRole("textbox", { name: "Your question about the task" });
  await userEvent.type(field, "Circle the answer{Enter}");
  expect(await panel().findByText("Done: the answer is circled.")).toBeVisible();
  expect(grown[0]?.attemptId).toBe("a1");
  const work = grown[0]?.work?.surface;
  if (work?.case !== "paper") throw new Error("no work of the paper");
  expect(work.value.statement).toEqual(
    new Uint8Array(await (sheet().paper as { statement: Blob }).statement.arrayBuffer()),
  );
  expect(work.value.crop.length).toBeGreaterThan(0);
});

const REFUSED = "This version of the app doesn't know this yet";

it("says why Next task failed to begin the engine's task, and why the skill was not kept", async () => {
  const { chosen, begun, skills } = await renderSheet({
    chooses: true,
    refuse: ["begin", "skill"],
    answer: () => ({
      solved: {},
      items: [
        {
          verdict: "correct",
          answerSlots: [
            { answerSlot: { item: 1, slot: 1 }, verdict: "correct", value: "December" },
          ],
        },
      ],
    }),
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  await expect.poll(() => begun.length).toBe(1);
  expect(chosen).toHaveLength(1);
  expect(begun[0]?.start).toEqual({ case: "choiceId", value: "choice-3" });
  const note = await screen.findByText(REFUSED);
  expect(document.querySelector(".nt-opening")).toBeNull();
  expect(note).toBeVisible();
  // The panel open says it itself: one from below would hide the screen's foot.
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(panel().getByText(REFUSED)).toBeVisible();
  expect(screen.getAllByText(REFUSED)).toHaveLength(1);
  await userEvent.click(panel().getByRole("button", { name: "Close" }));
  const pill = await screen.findByRole(
    "button",
    { description: "Choose which tasks to solve" },
    SLOW,
  );
  await userEvent.click(pill);
  const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
  await userEvent.click(pick.getAllByRole("button", { name: "Months" })[0] as HTMLElement);
  await waitFor(() => expect(skills).toEqual([`${MODULE}/skill/months`]));
  // The note goes as the choice is asked, and comes back with its refusal.
  expect(await screen.findByText(REFUSED)).toBeVisible();
  expect(pill).toHaveTextContent("The tutor picks");
});

/** The answer of a Check that solves the task, and what comes next, if anything. */
function solvedWith(next?: MessageInitShape<typeof SubmitWorkResponseSchema>["next"]) {
  return () => ({
    solved: {},
    items: [
      {
        verdict: "correct",
        answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict: "correct", value: "December" }],
      },
    ],
    ...(next === undefined ? {} : { next }),
  });
}

it("names on its heading the area of the goal its choice led to", async () => {
  await renderSheet({
    kept: { origin: { map: true, across: true, goal: { kind: "area", value: "logic" } } },
  });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Task of the module · To the goal · Logic and reasoning",
    }),
  ).toBeInTheDocument();
  expect(sheet().paper?.goal).toBe("To the goal · Logic and reasoning");
});

it("names no goal on a task its choice led to a skill, as an older device keeps it", async () => {
  await renderSheet({
    kept: {
      origin: { map: true, across: true, goal: { kind: "skill", value: `${MODULE}/skill/months` } },
    },
  });
  expect(screen.getByRole("heading", { level: 1, name: "Task of the module" })).toBeInTheDocument();
  expect(sheet().paper?.goal).toBeUndefined();
});

it("names no goal on a task its choice did not lead to the goal, and goes Back Home", async () => {
  await renderSheet({});
  expect(screen.getByRole("heading", { level: 1, name: "Task of the module" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Back to Home" })).toBeVisible();
  expect(sheet().paper?.goal).toBeUndefined();
});

it("leads Back to the cognitive map from a task the map began", async () => {
  await renderSheet({ kept: { origin: { map: true } } });
  await userEvent.click(screen.getByRole("button", { name: "Back to the map" }));
  expect(window.location.hash).toBe(formatHash(COGNITIVE_MAP));
  window.location.hash = "";
});

it("asks the engine across all the modules after a task chosen so, unless a skill was chosen", async () => {
  const { chosen } = await renderSheet({
    kept: { origin: { map: true, across: true } },
    answer: solvedWith(),
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  await expect.poll(() => chosen.length).toBe(1);
  expect(chosen[0]?.moduleId).toBe("");
});

it("asks in the module once a skill is chosen in the pill, and keeps that on the device", async () => {
  const { chosen, device, skills } = await renderSheet({
    kept: { origin: { map: true, across: true } },
    answer: solvedWith(),
  });
  await userEvent.click(
    await screen.findByRole("button", { description: "Choose which tasks to solve" }, SLOW),
  );
  const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
  await userEvent.click(pick.getAllByRole("button", { name: "Months" })[0] as HTMLElement);
  await waitFor(() => expect(skills).toEqual([`${MODULE}/skill/months`]));
  // A reload reads the attempt as it goes on now, not across the modules again.
  await expect
    .poll(async () => (await (await openProfile(device, "p1"))?.readAttempt("a1"))?.attempt.origin)
    .toEqual({ map: true });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  await expect.poll(() => chosen.length).toBe(1);
  expect(chosen[0]?.moduleId).toBe(MODULE);
});

it("begins the next task as begun from where this one was, toward the area its choice names", async () => {
  const { begun } = await renderSheet({
    kept: { origin: { map: true, across: true } },
    answer: solvedWith({
      next: {
        case: "choice",
        value: {
          kind: ChoiceKind.TASK,
          choiceId: "choice-2",
          goalItem: { item: { case: "area", value: "logic" } },
        },
      },
    }),
  });
  tap(1);
  expect(await screen.findByText("Correct")).toBeVisible();
  await userEvent.click(row().getByRole("button", { name: "Next task" }));
  await expect.poll(() => begun.length).toBe(1);
  await expect
    .poll(() => originOf("a2"))
    .toEqual({
      map: true,
      across: true,
      goal: { kind: "area", value: "logic" },
    });
});

/** A line of ink at a height of the sheet, as another device kept it. */
function inkAt(id: number, y: number): HistoryEvent {
  const points = [300, 360, 420, 480].map((x, i) => ({ x, y, t: i, p: 0.5 }));
  return { kind: "write", t: id * 5, stroke: { id, kind: "pen", points } };
}

describe("a task begun on another device", () => {
  const down = () => new ConnectError("the network failed", Code.Unavailable);
  const CONTEXT = { digest: "x", tracing: { at: [120, 40], scale: 1, hidden: false } };
  const taken = (server: WorksServer, statementWidth = 864) =>
    server.keep("a1", {
      history: [inkAt(1, 900), inkAt(2, 1000)],
      submissions: [{ context: CONTEXT, historyLength: 2 }],
      statementWidth,
    });

  it("brings its work, taking no writing meanwhile, and goes on from it", async () => {
    const server = new WorksServer();
    taken(server);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.before = (call) => (call === "get" ? held : undefined);
    const { device, submitted } = await renderSheet({ task: COUNT, works: { server } });
    const loading = await screen.findByText("Bringing what you wrote on your other device…");
    expect(loading.getAttribute("role")).toBe("status");
    expect(document.querySelectorAll(".nt-carry-lines > .nt-sk")).toHaveLength(3);
    // The sheet takes nothing, and neither do Check, Hint and Ask.
    expect(sheet().closest("[inert]")).not.toBeNull();
    for (const name of ["Check", "Hint", "Ask"]) {
      const button = screen.getByRole("button", { name });
      expect(button.getAttribute("aria-disabled")).toBe("true");
      button.click();
    }
    expect(submitted).toEqual([]);
    expect(screen.queryByText("Write your answer first")).toBeNull();
    const row = document.querySelector(".nt-task-row") as HTMLElement;
    const before = row.getBoundingClientRect();
    expect(await settledViolations()).toEqual([]);
    release();
    await screen.findByText("Here is what you wrote on your other device. Go on!");
    expect(sheet().history).toHaveLength(2);
    expect(sheet().tracing).toEqual(CONTEXT.tracing);
    expect(sheet().closest("[inert]")).toBeNull();
    expect(document.querySelector(".nt-carry-lines")).toBeNull();
    // The words are drawn as wide as they were there: the strokes lie on them.
    const picture = await createImageBitmap(sheet().paper?.statement as Blob);
    expect(picture.width).toBe(864);
    // Nothing of the row moved.
    expect(row.getBoundingClientRect().top).toBe(before.top);
    // The device holds it now, and the next Check sends all of it, over the one it came from.
    const profile = await openProfile(device, "p1");
    expect((await profile?.work("a1"))?.history).toHaveLength(2);
    writeOn(sheet());
    await vi.waitFor(() => expect(screen.queryByText(/Go on!/)).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Check" }));
    await vi.waitFor(() => expect(submitted).toHaveLength(1));
    await vi.waitFor(() => expect(server.history("a1")).toHaveLength(3));
    expect(server.works.get("a1")?.submissions).toHaveLength(2);
  });

  it("goes to the server with an option tapped too, which another device goes on from", async () => {
    const server = new WorksServer();
    await renderSheet({ works: { server } });
    writeOn(sheet());
    tap(0);
    expect(await screen.findByText("Not yet")).toBeVisible();
    await vi.waitFor(() => expect(server.history("a1")).toHaveLength(1));
    expect(server.works.get("a1")?.submissions).toHaveLength(0);
  });

  it("not come, tries again, or begins a clean sheet, whose work takes the place of that one", async () => {
    const server = new WorksServer();
    taken(server);
    server.before = (call) => {
      server.failing = call === "get" ? down() : undefined;
    };
    const { device, submitted } = await renderSheet({ task: COUNT, works: { server } });
    const note = await screen.findByRole("alert");
    expect(note.textContent).toBe(
      "No connection. What you wrote on your other device has not come. It is safe on the server.",
    );
    expect(sheet().closest("[inert]")).not.toBeNull();
    expect(await settledViolations()).toEqual([]);
    expect(smallTargets()).toEqual([]);
    // The client repeats a read by itself a few times before it is a failure.
    const asked = server.asked.length;
    screen.getByRole("button", { name: "Try again" }).click();
    await vi.waitFor(() => expect(server.asked.length).toBeGreaterThan(asked));
    (await screen.findByRole("button", { name: "Start on a clean sheet" })).click();
    await vi.waitFor(() => expect(sheet().closest("[inert]")).toBeNull());
    expect(screen.queryByText(/your other device/)).toBeNull();
    expect(sheet().history).toEqual([]);
    const profile = await openProfile(device, "p1");
    await vi.waitFor(async () =>
      expect((await profile?.mark("a1"))?.stored?.at).toBe(server.at("a1")),
    );
    writeOn(sheet());
    await userEvent.click(screen.getByRole("button", { name: "Check" }));
    await vi.waitFor(() => expect(submitted).toHaveLength(1));
    await vi.waitFor(() => expect(server.history("a1")).toHaveLength(1));
  });

  it("goes on with the older part here when the rest does not come, and never on a clean sheet then", async () => {
    const server = new WorksServer();
    server.keep("a1", { history: [inkAt(1, 900)] });
    const held = [inkAt(1, 900)];
    const at = server.at("a1") as string;
    taken(server);
    server.before = (call) => {
      server.failing = call === "get" ? down() : undefined;
    };
    await renderSheet({ task: COUNT, kept: {}, works: { server, held, at } });
    await screen.findByRole("alert");
    expect(sheet().history).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Start on a clean sheet" })).toBeNull();
    screen.getByRole("button", { name: "Go on with what is here" }).click();
    await vi.waitFor(() => expect(sheet().closest("[inert]")).toBeNull());
    expect(sheet().history).toHaveLength(1);
  });

  it("leaves a newer record of this device as it is, asking for nothing", async () => {
    const server = new WorksServer();
    server.keep("a1", { history: [inkAt(1, 900)] });
    const held = [inkAt(1, 900), inkAt(2, 1000), inkAt(3, 1100)];
    await renderSheet({ task: COUNT, kept: {}, works: { server, held } });
    expect(sheet().history).toHaveLength(3);
    expect(server.asked).toEqual([]);
    expect(document.querySelector(".nt-carry")).toBeNull();
  });
});
