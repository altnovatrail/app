// A task of a module the engine gave, on the sheet of a task from paper in the browser, with the
// canvas element itself: its text and picture drawn as the statement, the options api gave on the
// tracing paper, a tap of one sent at once as the answer with no work and what it came to drawn on
// it, the options as the attempt left them, the line of an own key's limit on a Check not checked,
// Check on a slot bound choice, "You chose" and Try again, Correct and Next task by the engine,
// Check after Correct on a written answer, the pill of the task skill, the
// module's own hint, no question field but in grown-up mode, and grown-up mode on its attempt; an
// essay on a lined sheet, its strokes by SubmitEssay, its feedback in the panel, Done with the
// criteria of its rubric and Next task; a task begun on the cognitive map, its way back to the map,
// Next task across the modules and the goal's item on its heading — with api on connect-es's
// router and the storage on the device's memory.
import "@altnovatrail/canvas";
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type AskGrownUpRequest,
  type AskTutorRequest,
  AttemptService,
  type DoneRequest,
  type GetCheckProgressRequest,
  type GetCorrectAnswerWordsRequest,
  type GetRungWordsRequest,
  SubmissionEnd,
  type SubmitEssayRequest,
  type SubmitEssayResponseSchema,
  type SubmitWorkRequest,
  type SubmitWorkResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  ChoiceKind,
  type GoalItem,
  LimitCause,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type BeginAttemptRequest,
  type ChooseNextRequest,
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
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { formatHash } from "../app/hash.ts";
import { COGNITIVE_MAP } from "../app/router.ts";
import { TaskOpeningProvider, useTaskOpening } from "../app/TaskOpening.tsx";
import { areaItem } from "../cognitive/goal.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import { WORDS } from "../i18n/words.ts";
import { type AttemptOrigin, originOf } from "../next/origin.ts";
import type { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { CARD_ROOM } from "../solving/parts.tsx";
import { addProfile, openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { Task } from "../task/TaskRoute.tsx";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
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
  module_format_version: "0.6",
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

/** A task of a workbook, whose answer is written. */
const WRITTEN: open.Task = {
  id: "sum",
  statement: [{ text: "Fill in the missing number." }],
  canvas: { kind: "workbook" },
  items: [{ line: [{ text: "14 + 28 =" }, { binding: "box" }] }],
};

const SKILLS = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    months: { title: "Months", assessability: "verdict" },
  },
};

/** A short essay with a rubric: its answer slot bound `sheet`. */
const ESSAY: open.Task = {
  id: "umbrella",
  statement: [{ text: "A shop sells an umbrella that can talk. Write three first sentences." }],
  canvas: { kind: "handwriting_sheet", grid: "lines" },
  items: [{ answer_slots: [{ binding: "sheet" }] }],
};

const FEEDBACK = "The first sentence makes a reader want to go on.";

interface Setup {
  readonly task?: open.Task;
  /** The options api gives with the attempt: `CHOICE`'s own, none on another task. */
  readonly options?: readonly string[];
  /** The verdicts of the attempt's last submission, as it opens. */
  readonly answers?: MessageInitShape<typeof OpenAttemptSchema>["items"];
  /** How many submissions of the essay api counts as the attempt opens. */
  readonly submissions?: number;
  /** The answer to a submission of an essay. */
  readonly essay?: () => MessageInitShape<typeof SubmitEssayResponseSchema>;
  readonly adult?: boolean;
  /** The calls api refuses, as unavailable. */
  readonly refuse?: readonly ("essay" | "done" | "begin" | "skill")[];
  /** ChooseNext gives a task of the module, not nothing. */
  readonly chooses?: boolean;
  /** The answer to a Check. */
  readonly answer?: (
    request: SubmitWorkRequest,
  ) => MessageInitShape<typeof SubmitWorkResponseSchema>;
  /** What a Check waits on before api answers it. */
  readonly held?: Promise<void>;
  /** The language of the interface: English. */
  readonly language?: Language;
  /** The attempt the device already keeps, begun with this width of its statement, or none. */
  readonly kept?: { readonly statementWidth?: number; readonly origin?: AttemptOrigin };
  /** The goal for the tutor of the learner's profile, as the session holds it; with none, no session. */
  readonly goal?: readonly GoalItem[];
  /** Solve waits for the task, whose statement's picture is not drawn the first time. */
  readonly undrawn?: true;
}

/** The session of the learner whose profile has the goal given. */
function sessionOf(goal: readonly GoalItem[]) {
  return {
    learner: create(ProfileSchema, { profileId: "p1", owner: true, goal: { items: [...goal] } }),
    switchLearner: () => {},
    signOut: () => {},
    openLegal: () => {},
    onSaved: () => {},
    onFailed: () => {},
  };
}

/** Solve pressed: the wait for the task begins as the screen opens. */
function Pressed() {
  const { begin } = useTaskOpening();
  useEffect(() => {
    begin();
  }, [begin]);
  return null;
}

/** A PNG of a calendar, 60 × 30, as the module's media gives it. */
async function calendarPng(): Promise<Blob> {
  const canvas = new OffscreenCanvas(60, 30);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context");
  context.fillStyle = "#336699";
  context.fillRect(0, 0, 60, 30);
  return canvas.convertToBlob({ type: "image/png" });
}

async function renderSheet(setup: Setup = {}) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  const task = setup.task ?? CHOICE;
  if (setup.kept !== undefined) {
    const profile = await addProfile(device, "p1");
    if (profile === undefined) throw new Error("no profile");
    await profile.beginAttempt({ attemptId: "a1", digest: D1, task, ...setup.kept });
  }
  const submitted: SubmitWorkRequest[] = [];
  const begun: BeginAttemptRequest[] = [];
  const chosen: ChooseNextRequest[] = [];
  const rungs: GetRungWordsRequest[] = [];
  const corrects: GetCorrectAnswerWordsRequest[] = [];
  const grown: AskGrownUpRequest[] = [];
  const asked: AskTutorRequest[] = [];
  const essays: SubmitEssayRequest[] = [];
  const dones: DoneRequest[] = [];
  const progress: GetCheckProgressRequest[] = [];
  const skills: string[] = [];
  const fetched: string[] = [];
  let taskSkill = "";
  let wrong = 0;
  const refused = (call: "essay" | "done" | "begin" | "skill") =>
    setup.refuse?.includes(call) === true;
  const api = routedApi((router) => {
    router.service(WorkService, {
      putWork: (request) => ({ work: { attemptId: request.work?.attemptId ?? "" } }),
    });
    router.service(LearningService, {
      getOpenAttempt: (request) => ({
        attempt: {
          start: {
            attemptId: request.attemptId,
            task: { json: encode(task), moduleFormatVersion: "0.6" },
            packageDigest: D1,
            answerOptions: [...(setup.options ?? (task === CHOICE ? MONTHS : []))],
          },
          items: setup.answers ?? [],
          wrongAnswers: 0,
          essaySubmissions: Array.from({ length: setup.submissions ?? 0 }, () => ({
            end: SubmissionEnd.FEEDBACK,
          })),
        },
      }),
      beginAttempt(request) {
        begun.push(request);
        if (refused("begin")) throw new ConnectError("a refusal", Code.InvalidArgument);
        return { attempt: { attemptId: `a${begun.length + 1}`, packageDigest: D1 } };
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
      submitEssay(request) {
        essays.push(request);
        if (refused("essay")) throw new ConnectError("a refusal", Code.InvalidArgument);
        return setup.essay?.() ?? { end: SubmissionEnd.FEEDBACK, feedback: FEEDBACK };
      },
      done(request) {
        dones.push(request);
        if (refused("done")) throw new ConnectError("a refusal", Code.InvalidArgument);
        return {
          solved: { criteria: ["Three different first sentences", "One sentence is ringed"] },
          next: { next: { case: "choice", value: { kind: ChoiceKind.TASK, choiceId: "essay-2" } } },
        };
      },
      getCheckProgress(request) {
        progress.push(request);
        return { going: false };
      },
      getRungWords(request) {
        rungs.push(request);
        return { rung: request.wrongAnswers ?? 1, words: "Count the months from January." };
      },
      getCorrectAnswerWords(request) {
        corrects.push(request);
        return { words: "Well done: December closes the year." };
      },
      getHint: () => ({
        hint: { case: "techniques", value: { techniqueIds: ["count-on"] } },
        leadingQuestion: "Which month is the last one?",
      }),
      askTutor(request) {
        asked.push(request);
        return { words: "Which month comes after November?" };
      },
      async askGrownUp(request) {
        grown.push(request);
        return { words: "Done: the answer is circled.", strokes: [], erase: [] };
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => ({
        modules: [{ moduleId: MODULE, packageDigest: D1, ...(taskSkill ? { taskSkill } : {}) }],
      }),
      setTaskSkill(request) {
        skills.push(request.skill);
        if (refused("skill")) throw new ConnectError("a refusal", Code.InvalidArgument);
        taskSkill = request.skill;
        return { modules: [{ moduleId: MODULE, packageDigest: D1, taskSkill }] };
      },
    });
    router.service(ProgressService, {
      getSkillMap: () => ({
        packageDigest: D1,
        skills: [{ skill: "counting" }, { skill: "months" }],
      }),
    });
    router.service(PackageService, {
      getManifest: () => ({ manifest: { json: encode(MANIFEST), moduleFormatVersion: "0.6" } }),
      getSolvingSteps: () => ({}),
      getTechniques: () => ({
        techniques: {
          json: encode({
            techniques: { "count-on": { title: "Count on", description: "One by one." } },
          }),
          moduleFormatVersion: "0.6",
        },
      }),
      getSkillGraph: () => ({
        skillGraph: { json: encode(SKILLS), moduleFormatVersion: "0.6" },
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
  const taskOf = () => (
    <Task
      profileId="p1"
      attemptId="a1"
      device={device}
      adult={setup.adult ?? false}
      onAttempt={(id) => attempts.push(id)}
    />
  );
  const screenOf = () =>
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <TaskOpeningProvider>
            {setup.undrawn ? <Pressed /> : null}
            {setup.goal === undefined ? (
              taskOf()
            ) : (
              <LearnerProvider value={sessionOf(setup.goal)}>{taskOf()}</LearnerProvider>
            )}
          </TaskOpeningProvider>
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
      { name: new RegExp(`^${WORDS[language].text("paper.module-task")}`) },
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
    begun,
    chosen,
    rungs,
    corrects,
    grown,
    asked,
    skills,
    fetched,
    attempts,
    essays,
    dones,
    progress,
  };
}

/** The sheet shown. */
function sheet(): CanvasElement {
  const element = document.querySelector<CanvasElement>("novatrail-canvas");
  if (element === null) throw new Error("no sheet");
  return element;
}

/** A tap on an option of the tracing paper, as the element tells one. */
function tap(option: number) {
  sheet().dispatchEvent(
    new CustomEvent("optiontap", { detail: { option }, bubbles: true, composed: true }),
  );
}

/** A stroke on the sheet, given to it and told as the element tells one. */
function writeOn(element: CanvasElement) {
  const write: HistoryEvent = {
    kind: "write",
    t: 30,
    stroke: {
      id: 1,
      kind: "pen",
      points: [
        { x: 300, y: 900, t: 10, p: 0.5 },
        { x: 340, y: 960, t: 30, p: 0.5 },
      ],
    },
  };
  element.history = [write];
  element.dispatchEvent(
    new CustomEvent("historychange", { detail: { from: 0, events: [write] }, bubbles: true }),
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
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(screen.getByText("You chose 12")).toBeVisible();
  expect(sheet().chosen).toBe(0);
  expect(sheet().optionVerdicts).toEqual(["not_yet", null, null, null, null]);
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

it("asks the rung's words once the panel opens, and the words after Correct, with no work beside an option", async () => {
  const { rungs, corrects } = await renderSheet();
  tap(0);
  expect(await screen.findByText("Not yet")).toBeVisible();
  expect(rungs).toHaveLength(0);
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  expect(await panel().findByText("Count the months from January.")).toBeVisible();
  expect(rungs[0]?.wrongAnswers).toBe(1);
  expect(rungs[0]?.work).toBeUndefined();
  tap(1);
  expect(await panel().findByText("Well done: December closes the year.")).toBeVisible();
  expect(corrects).toHaveLength(1);
  expect(corrects[0]?.attemptId).toBe("a1");
  expect(corrects[0]?.work).toBeUndefined();
});

it("says a statement whose picture was not drawn, with no wait over it, and draws it on Try again", async () => {
  const toBlob = HTMLCanvasElement.prototype.toBlob;
  const drawn = vi
    .spyOn(HTMLCanvasElement.prototype, "toBlob")
    .mockImplementationOnce((done) => done(null));
  onTestFinished(() => {
    HTMLCanvasElement.prototype.toBlob = toBlob;
  });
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
  // "You chose" each option, three, and "Choose an answer first".
  expect(room?.children).toHaveLength(4);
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

it("opens an essay on a lined sheet, its topic on the tracing paper, Done locked between Hint and Check", async () => {
  const { essays } = await renderSheet({ task: ESSAY });
  expect(sheet().grid).toBe("lines");
  expect(sheet().paper?.source).toBe("module");
  expect(sheet().paper?.options).toBeUndefined();
  const names = row()
    .getAllByRole("button")
    .map((button) => button.textContent);
  expect(names.slice(-3)).toEqual(["Hint", "Done", "Check"]);
  // Check first, which a press of Done right after the sheet opens could not come before.
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(await screen.findByText("Write your essay first")).toBeVisible();
  expect(screen.getByText("Write it here with the pen, then Check.")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  const done = row().getByRole("button", { name: "Done" });
  expect(done).toHaveAttribute("aria-disabled", "true");
  expect(done).toHaveAccessibleDescription("Done opens once the essay has been sent");
  // Playwright takes aria-disabled for disabled: the press as the learner's, which the screen takes.
  done.click();
  expect(await screen.findByText("Write the essay, then send it with Check.")).toBeVisible();
  expect(essays).toHaveLength(0);
});

it("sends an essay's strokes by SubmitEssay on Check, and its feedback stands in the panel", async () => {
  const { essays, submitted } = await renderSheet({ task: ESSAY });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(await screen.findByText("Feedback")).toBeVisible();
  expect(
    screen.getByText("The feedback is in the tutor's panel. Write again, or tap Done."),
  ).toBeVisible();
  expect(essays).toHaveLength(1);
  expect(submitted).toHaveLength(0);
  expect(essays[0]?.attemptId).toBe("a1");
  expect([...(essays[0]?.crop ?? []).slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  // The words are the panel's, marked feedback; the panel has no question field.
  expect(screen.queryByText(FEEDBACK)).toBeNull();
  expect(row().getByRole("button", { name: "Done" })).toHaveAttribute("aria-disabled", "false");
  await userEvent.click(row().getByRole("button", { name: "Ask" }));
  const words = await panel().findByText(FEEDBACK);
  expect(within(words.parentElement as HTMLElement).getByText("Feedback")).toBeVisible();
  expect(
    panel().getByText(
      "Take a hint, or Check: the tutor gives feedback by the essay's criteria, and never writes it for you.",
    ),
  ).toBeVisible();
  expect(panel().queryByRole("textbox", { name: "Your question about the task" })).toBeNull();
  // Check again is another submission, with a key of its own.
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => essays.length).toBe(2);
  expect(essays[1]?.idempotencyKey).not.toBe(essays[0]?.idempotencyKey);
});

it("says why an essay gave no feedback, on its card", async () => {
  await renderSheet({
    task: ESSAY,
    essay: () => ({ end: SubmissionEnd.UNREADABLE, reason: "illegible" }),
  });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  expect(await screen.findByText("Can't read this")).toBeVisible();
  expect(screen.getByText("It can't be made out")).toBeVisible();
  expect(row().getByRole("button", { name: "Done" })).toHaveAttribute("aria-disabled", "false");
});

it("ends an essay by Done: the criteria of its rubric in the panel, then Next task by the engine", async () => {
  const { dones, begun, attempts } = await renderSheet({ task: ESSAY });
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  const card = (await screen.findByText("Feedback")).closest(".nt-card-verdict") as HTMLElement;
  await userEvent.click(within(card).getByRole("button", { name: "Done" }));
  await expect.poll(() => dones.length).toBe(1);
  expect(dones[0]?.attemptId).toBe("a1");
  expect(await panel().findByText("It was finished with Done")).toBeVisible();
  const criteria = panel().getByRole("region", { name: "What the feedback looked at" });
  expect(
    within(criteria)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Three different first sentences", "One sentence is ringed"]);
  // The feedback stays in the panel; the card and Done go, and Next task comes.
  expect(panel().getByText(FEEDBACK)).toBeVisible();
  expect(document.querySelector(".nt-card-verdict")).toBeNull();
  expect(row().queryByRole("button", { name: "Done" })).toBeNull();
  await waitFor(() => expect(attempts).toEqual([undefined]));
  await userEvent.click(panel().getByRole("button", { name: "Next task" }));
  await expect.poll(() => begun.length).toBe(1);
  expect(begun[0]?.start).toEqual({ case: "choiceId", value: "essay-2" });
});

it("opens Done at once on an essay api has a submission of", async () => {
  const { dones } = await renderSheet({ task: ESSAY, submissions: 1 });
  const done = row().getByRole("button", { name: "Done" });
  expect(done).toHaveAttribute("aria-disabled", "false");
  await userEvent.click(done);
  await expect.poll(() => dones.length).toBe(1);
});

const REFUSED = "This version of the app doesn't know this yet";

it("says why an essay's Check failed, and asks for strokes first on a sheet with none", async () => {
  const { essays } = await renderSheet({ task: ESSAY, refuse: ["essay"] });
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  const card = await screen.findByText("Write it here with the pen, then Check.");
  expect(
    within(card.parentElement as HTMLElement).getByText("Write your essay first"),
  ).toBeVisible();
  expect(essays).toHaveLength(0);
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  writeOn(sheet());
  await userEvent.click(row().getByRole("button", { name: "Check" }));
  await expect.poll(() => essays.length).toBe(1);
  expect(await screen.findByText(REFUSED)).toBeVisible();
  expect(row().getByRole("button", { name: "Done" })).toHaveAttribute("aria-disabled", "true");
});

it("says why Done failed, and keeps Done", async () => {
  const { dones } = await renderSheet({ task: ESSAY, submissions: 1, refuse: ["done"] });
  await userEvent.click(row().getByRole("button", { name: "Done" }));
  await expect.poll(() => dones.length).toBe(1);
  expect(await screen.findByText(REFUSED)).toBeVisible();
  expect(row().getByRole("button", { name: "Done" })).toBeVisible();
});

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

it("names on its heading the item of the goal it leads to, by its number in the goal now", async () => {
  await renderSheet({
    kept: { origin: { map: true, across: true, goal: { kind: "area", value: "logic" } } },
    goal: [areaItem("numbers"), areaItem("logic")],
  });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Task of the module · Goal 2 · Logic and reasoning",
    }),
  ).toBeInTheDocument();
  expect(sheet().paper?.goal).toBe("Goal 2 · Logic and reasoning");
});

it("names the item alone once the goal holds it no more", async () => {
  await renderSheet({
    kept: { origin: { map: true, across: true, goal: { kind: "area", value: "logic" } } },
    goal: [areaItem("numbers")],
  });
  expect(
    screen.getByRole("heading", { level: 1, name: "Task of the module · Logic and reasoning" }),
  ).toBeInTheDocument();
  expect(sheet().paper?.goal).toBe("Logic and reasoning");
});

it("names no item on a task its choice did not lead to the goal, and goes Back Home", async () => {
  await renderSheet({ goal: [areaItem("logic")] });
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

it("begins the next task as begun from where this one was, toward the item its choice names", async () => {
  const { begun } = await renderSheet({
    kept: { origin: { map: true, across: true } },
    answer: solvedWith({
      next: {
        case: "choice",
        value: {
          kind: ChoiceKind.TASK,
          choiceId: "choice-2",
          goalItem: { item: { case: "skill", value: `${MODULE}/skill/months` } },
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
      goal: { kind: "skill", value: `${MODULE}/skill/months`, title: "Months" },
    });
});
