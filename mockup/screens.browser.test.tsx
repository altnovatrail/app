// app's screens against the interface mockup: each entry draws a screen as the screen tests
// do, synthetic and with no api, at each size of the mockup, and compares its regions with the
// mockup's state of the same name in the same engine. An entry with `until` is a screen not brought
// to the mockup yet: its differences are reported in mockup/out/ and not held. Without it, every
// difference but those a region's `differs` names fails the test.
import {
  AccountSchema,
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ConsentScope,
  type Profile,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Action,
  AttemptService,
  MarkKind,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  CloseReason,
  type Goal,
  type GoalEnd,
  GoalEndReason,
  GoalEndSchema,
  GoalSchema,
  LimitCause,
  ReasonCode,
  RunEndReason,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { DebugService } from "@altnovatrail/contracts/novatrail/api/v1/debug_pb.js";
import {
  LearningService,
  LessonState,
  ListLessonsResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import {
  LegalService,
  type LegalText,
  LegalTextSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  type AttemptRecordSchema,
  type GetPortraitLetterResponseSchema,
  type GetProgressResponseSchema,
  ProgressService,
  type WritePortraitLetterResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import {
  type StoredWork,
  WorkKind,
  WorkService,
} from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { CanvasElement, HistoryEvent, SheetSubmission } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, type ServiceImpl } from "@connectrpc/connect";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type ReactNode, useEffect, useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@altnovatrail/canvas";
import "../src/theme/theme.css";
import cardsBundle from "../parts/widgets/cards.bundle.json?raw";
import cardsHandles from "../parts/widgets/cards.handles.json?raw";
import { type Learner, LearnerProvider } from "../src/account/AccountGate.tsx";
import { AccountOff } from "../src/account/AccountOff.tsx";
import { type AddFlow, AddLearner, newFlow } from "../src/account/AddLearner.tsx";
import { AgeAgain, ageFlow } from "../src/account/AgeAgain.tsx";
import { ChooseScreen } from "../src/account/ChooseScreen.tsx";
import { InviteScreen, type TextsRead } from "../src/account/InviteScreen.tsx";
import { type KeepFrom, KeepWorks } from "../src/account/KeepWorks.tsx";
import { LearnerText } from "../src/account/LearnerText.tsx";
import { NewPin } from "../src/account/NewPin.tsx";
import { OffCard, OwnOff } from "../src/account/OffWindows.tsx";
import { OwnConsent } from "../src/account/OwnConsent.tsx";
import { OwnerProfileScreen } from "../src/account/OwnerProfileScreen.tsx";
import { PinSheet } from "../src/account/PinSheet.tsx";
import { Renew } from "../src/account/Renew.tsx";
import type { RenewKind } from "../src/account/renewal.ts";
import { AdultSection } from "../src/adults/AdultSection.tsx";
import { ApiProvider } from "../src/api/ApiContext.tsx";
import "@altnovatrail/skill-map/week";
import type { Api } from "../src/api/client.ts";
import { IconButton } from "../src/app/IconButton.tsx";
import { COGNITIVE_MAP, HOME as HOME_ROUTE, type Route, useRoute } from "../src/app/router.ts";
import { type Place, ShellBar } from "../src/app/Shell.tsx";
import { TaskOpeningProvider } from "../src/app/TaskOpening.tsx";
import { Waiting } from "../src/app/Waiting.tsx";
import { StorageProvider } from "../src/boot/Boot.tsx";
import { CognitiveMapScreen } from "../src/cognitive/CognitiveMapScreen.tsx";
import { type Exported, ExportWindow } from "../src/export/ExportWindow.tsx";
import readings from "../src/export/vectors.json" with { type: "json" };
import { pack, writeZip } from "../src/export/zip.ts";
import type { Language } from "../src/i18n/language.ts";
import { WORDS } from "../src/i18n/words.ts";
import { LegalPages } from "../src/legal/LegalPages.tsx";
import { Example } from "../src/lesson/Example.tsx";
import { Explanation } from "../src/lesson/Explanation.tsx";
import { LessonEnd } from "../src/lesson/Lesson.tsx";
import { LessonNext } from "../src/lesson/LessonNext.tsx";
import { ContinueButton, LessonScreen } from "../src/lesson/LessonScreen.tsx";
import { type AttemptOrigin, noteOrigin } from "../src/next/origin.ts";
import { KeyHolder } from "../src/ownkey/holder.ts";
import { KeyHolderProvider } from "../src/ownkey/OwnKeyContext.tsx";
import { DeviceFiles } from "../src/packages/files.ts";
import { type Packages, PackagesProvider } from "../src/packages/PackagesContext.tsx";
import { OpenViews } from "../src/packages/views.ts";
import { FreshSignIn } from "../src/signin/FreshSignIn.tsx";
import { SignInProvider } from "../src/signin/SignInContext.tsx";
import { SignInScreen } from "../src/signin/SignInScreen.tsx";
import { MapScreen } from "../src/skills/SkillMapScreen.tsx";
import type { HintGiven } from "../src/solving/Hint.tsx";
import type { Device as Storage } from "../src/storage/device.ts";
import { addProfile, type KeptKey } from "../src/storage/profile.ts";
import { setAccount } from "../src/storage/registry.ts";
import { CoursePage } from "../src/subjects/CoursePage.tsx";
import { type CourseInfo, grouped } from "../src/subjects/courses.ts";
import { LessonsRoute, lessonsRoute } from "../src/subjects/LessonsScreen.tsx";
import { ModulePage } from "../src/subjects/ModulePage.tsx";
import { HomeScreen } from "../src/subjects/MySubjects.tsx";
import type {
  LessonSquare,
  ModuleAbout,
  ModuleCard,
  SkillList,
  SkillPick,
  SkillPicks,
} from "../src/subjects/modules.ts";
import { CatalogScreen } from "../src/subjects/SubjectsPage.tsx";
import type { DotTier, SkillCounts, SkillStatus, TasksDone } from "../src/subjects/states.ts";
import type { PageParts } from "../src/subjects/useModulePage.ts";
import { Task } from "../src/task/TaskRoute.tsx";
import { routedApi } from "../src/test/api.ts";
import { memoryDevice } from "../src/test/device.ts";
import { inLanguage } from "../src/test/language.tsx";
import { fakeSignIn } from "../src/test/signin.ts";
import { fakeSpeech, voice } from "../src/test/speech.ts";
import { type WalkSetup, walkFixture } from "../src/test/walk.tsx";
import { WorksServer } from "../src/test/works.ts";
import { SpeechProvider, VoicingProvider } from "../src/voice/VoicingContext.tsx";
import { WorksWindow } from "../src/works/WorksWindow.tsx";
import { ABILITY_MODULES, abilityMap, abilityModules, abilityProfile } from "./abilities.ts";
import {
  BRIEF_GOAL,
  BRIEF_HISTORY,
  BRIEF_MAP,
  BRIEF_MODULES,
  briefIndicators,
  briefLetter,
  briefSkill,
  FRESH_HISTORY,
  FRESH_MAP,
  YOUNG_MAP,
} from "./brief.ts";
import { LEARNER_GISTS, NEWS } from "./notices.ts";
import { DEVICES, type Device, type Difference, type Region, SIZES } from "./regions.ts";

declare module "vitest/browser" {
  interface BrowserCommands {
    mockupCompare: (
      state: string,
      device: Device,
      regions: readonly Region[],
    ) => Promise<Difference[]>;
    mouseStroke: (points: readonly (readonly [x: number, y: number])[]) => Promise<void>;
    widgetShown: (card: string) => Promise<void>;
    widgetsDomain: () => Promise<string>;
    widgetTap: (card: string, column?: string) => Promise<void>;
  }
}

interface Compared {
  /** The state of the mockup's table «Screens and states». */
  readonly state: string;
  readonly draw: () => ReactNode;
  /** Its regions, by the device where a difference is one size's alone. */
  readonly regions: readonly Region[] | ((device: Device) => readonly Region[]);
  /** Why the screen is not brought to the mockup yet, in words: its differences are reported, not held. */
  readonly until?: string;
  /** What a screen that draws in an effect waits for before it is read: its last element shown. */
  readonly settle?: () => Promise<unknown>;
  /** The sizes it is compared at, when not both. */
  readonly devices?: readonly Device[];
}

/**
 * The mockup draws Ask in the bottom row of a lesson; app's lesson has no tutor — its explanations
 * and examples begin no attempt, of which the tutor is asked —, so its row holds no Ask and stands
 * narrower round its middle (Д58).
 */
const NO_ASK =
  "a lesson of app has no tutor to ask yet: Ask is not in its row, which is narrower (Д58)";

const noMedia = () => Promise.reject(new Error("no file in this test"));

/** The mockup's first task of olympiad maths, on a squared sheet: the dots in rows. */
const DOTS: open.Task = {
  id: "dots",
  statement: [
    {
      text: "Row 1 has 2 dots, row 2 has 5 dots, and row 3 has 8 dots: each row has 3 more dots than the row before. How many dots are there in row 10?",
    },
  ],
  canvas: { kind: "handwriting_sheet", grid: "squares" },
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
  givens: ["Row 1 has 2 dots.", "Each row has 3 more dots than the row before."],
  unknown: "How many dots there are in row 10.",
};

/** The mockup's hint on its first task before a wrong answer: a technique and the leading question. */
const DOTS_HINT: HintGiven = {
  techniques: [],
  question: "How many steps of 3 are there from row 1 to row 10?",
};

/** The mockup's first rung on its first task, after "32", and the same in other words. */
const DOTS_RUNG = "Count the steps again: from row 1 to row 10, how many times are 3 dots added?";
const DOTS_ALT = "Write rows 1 to 4 in a table. How many 3s come by row 4?";

/**
 * What a screen says aloud by, as a learner's: a voice for English on this device, so that Read
 * aloud is on, as the mockup's.
 */
function speaking(children: ReactNode) {
  return (
    <SpeechProvider value={fakeSpeech([voice("English", "en-GB")]).speech}>
      <VoicingProvider
        profile={create(ProfileSchema, { profileId: "p1" })}
        device={memoryDevice().device}
        place="lesson"
        onSaved={() => {}}
        onFailed={() => {}}
      >
        {children}
      </VoicingProvider>
    </SpeechProvider>
  );
}

/** Read aloud is on once the device's record of voicing is read. */
async function readAloudOn() {
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Read aloud" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    ),
  );
}

/** The mockup's lesson of olympiad maths, at a segment: its four segments, none ended. */
function lesson(place: number, children: ReactNode) {
  return inLanguage(
    speaking(
      <LessonScreen
        title="Number patterns"
        language="en"
        module="Olympiad maths 1–6"
        course={{ kinds: ["explanation", "example", "task", "task"], ended: new Set() }}
        place={place}
        shown={place}
        unsaved={false}
        pending={false}
        {...(place === 1 ? { onContinue: () => {} } : {})}
        onGoTo={() => {}}
        onNote={() => {}}
        onLeave={() => {}}
      >
        {children}
      </LessonScreen>,
    ),
  );
}

/** The lesson's explanation, its paragraphs and its list; Continue in the row below it. */
function explanation() {
  return lesson(
    1,
    <Explanation
      parts={[
        {
          text: "Some rows of numbers grow by the same amount each time: 1, 3, 5, 7, … grows by 2.",
        },
        { text: "To find a number far along the row, count the steps from the first number." },
        { numbered_list: ["Find what is added each time.", "Count the steps.", "Add the amount."] },
      ]}
      language="en"
      media={noMedia}
    />,
  );
}

/** A lesson's worked example, its parts open so far; its Continue in the canvas's row. */
function workedExample(opened = 0) {
  return () =>
    lesson(
      2,
      <Example
        example={{
          statement: [{ text: "One square takes 4 matches. How many do 6 squares in a row take?" }],
          canvas: { kind: "handwriting_sheet", grid: "squares" },
          demo: [
            { text: "Each new square adds 3 matches." },
            { text: "From 1 square to 6 there are 5 steps." },
            { text: "4 + 5 × 3 = 19." },
            { text: "Answer: 19 matches." },
          ],
        }}
        manifest={undefined}
        media={noMedia}
        demo={opened === 0 ? undefined : { opened, hidden: false }}
        onDemo={() => {}}
        actions={<ContinueButton slot="actions" pending={false} onContinue={() => {}} />}
      />,
    );
}

/** The end of the lesson, done: the module's tile, its title, its next lesson and Solve. */
function lessonEnd() {
  return inLanguage(
    <ApiProvider value={LESSONS_API}>
      <LessonEnd
        reason={RunEndReason.PASSED}
        title="Number patterns"
        language="en"
        module={{ id: "number-puzzles", title: "Olympiad maths 1–6" }}
        next={
          <LessonNext
            profileId="p1"
            moduleId={OLYMPIAD}
            lesson={`${OLYMPIAD}/lesson/number-patterns`}
          />
        }
      />
    </ApiProvider>,
  );
}

/** The widgets' domain of the run, which serves the kind `cards` as widgets released it. */
let widgets = "";
beforeAll(async () => {
  widgets = await commands.widgetsDomain();
});

/** The synthetic lesson on signs over its widget, at its first stop, or where `setup` opens it. */
function signs(setup: WalkSetup = {}) {
  const files = { "cards.bundle.json": cardsBundle, "cards.handles.json": cardsHandles };
  return () => inLanguage(speaking(walkFixture({ widgets, files, ...setup }).element));
}

/** The lesson's sheet. */
const signsSheet = () => document.querySelector("novatrail-canvas") as CanvasElement;

/** The lesson on signs drawn: its title, the tutor's panel with its words, and its widget's card. */
async function signsShown(card = "A") {
  await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
  await within(screen.getByRole("complementary", { name: "Tutor" })).findByRole("button", {
    name: /^(Next|Check|Put it in the box)$/,
  });
  await commands.widgetShown(card);
}

/** The panel's main button, able to be pressed, pressed. */
async function signsPress(name: string) {
  const panel = within(screen.getByRole("complementary", { name: "Tutor" }));
  const button = await panel.findByRole("button", { name });
  await waitFor(() => expect(button.getAttribute("aria-disabled")).not.toBe("true"));
  await userEvent.click(button);
}

/** Check pressed until the sheet could judge the step, as its widget's parts may still be moving. */
async function signsCheck(title: string) {
  const panel = within(screen.getByRole("complementary", { name: "Tutor" }));
  await waitFor(
    async () => {
      await signsPress("Check");
      await panel.findByText(title, {}, { timeout: 500 });
    },
    { timeout: 20_000 },
  );
}

/** Cards tapped, or cells of the table, each once the sheet holds the mark of the one before. */
async function signsTap(...parts: readonly (string | readonly [card: string, column: string])[]) {
  for (const part of parts) {
    const before = signsSheet().history.length;
    await waitFor(
      async () => {
        if (typeof part === "string") await commands.widgetTap(part);
        else await commands.widgetTap(...part);
        await waitFor(() => expect(signsSheet().history.length).toBeGreaterThan(before), {
          timeout: 3_000,
        });
      },
      { timeout: 20_000 },
    );
  }
}

/** A card tapped that is a choice, till the panel says what of it: a tap comes to nothing while the sheet is being laid. */
async function signsChoose(card: string, said: string | RegExp) {
  await waitFor(
    async () => {
      await commands.widgetTap(card);
      await screen.findByText(said, {}, { timeout: 3_000 });
    },
    { timeout: 20_000 },
  );
}

/** Where the tracing paper stands once it has stood there for a while: a stroke goes by its words. */
async function paperStill(): Promise<DOMRect | undefined> {
  const place = () =>
    signsSheet().shadowRoot?.querySelector(".tracing-cover")?.getBoundingClientRect();
  let still = place();
  await waitFor(
    async () => {
      const before = still;
      await new Promise((later) => setTimeout(later, 300));
      still = place();
      expect(JSON.stringify(still)).toBe(JSON.stringify(before));
    },
    { timeout: 10_000 },
  );
  return still;
}

/** A line drawn under a word of the step's statement by its ID, or a tap of the pen off the words. */
async function signsMark(word: string | undefined) {
  await waitFor(() => expect(signsSheet().wordStep).toBe(true));
  const paper = signsSheet().paper;
  const cover = await paperStill();
  if (paper === undefined || cover === undefined) throw new Error("no step's paper is laid");
  const box = paper.words?.find((each) => each.id === word)?.box;
  if (box === undefined) {
    const at = [cover.right - 20, cover.top + 20] as const;
    return commands.mouseStroke([at, at]);
  }
  const scale = cover.width / (await createImageBitmap(paper.statement)).width;
  const y = cover.top + (box.y + box.height * 0.6) * scale;
  const x = (share: number) => cover.left + (box.x + box.width * share) * scale;
  const before = signsSheet().history.length;
  // Drawn again where the sheet, still being laid, took none of it.
  await waitFor(
    async () => {
      await commands.mouseStroke([0, 0.25, 0.5, 0.75, 1].map((share) => [x(share), y] as const));
      await waitFor(() => expect(signsSheet().history.length).toBeGreaterThan(before));
    },
    { timeout: 20_000 },
  );
}

/** Key's first step right: both signs of the question marked, and Check. */
async function signsNoticed() {
  await signsShown();
  await signsMark("horns");
  await signsMark("no-hat");
  await signsCheck("Correct");
}

/** Key's step `step`, 2 to 4, the steps before it done. */
async function signsAtKey(step: 2 | 3 | 4) {
  await signsNoticed();
  await signsPress("Next step");
  await screen.findByText("Step 2 of 4");
  if (step === 2) return;
  await signsTap("C", "D");
  await signsCheck("Correct");
  await signsPress("Next step");
  await screen.findByText("Step 3 of 4");
  if (step === 3) return;
  await signsTap("A", "E");
  await signsCheck("Correct");
  await signsPress("Next step");
  await screen.findByText("Step 4 of 4");
}

/** The table of signs filled in by taps, ✓ by one and ✗ by two, but for `but`, a cell and its taps. */
async function signsTable(but?: readonly [cell: string, taps: number]) {
  const taps = { A: [1, 2], B: [1, 1], C: [2, 2], D: [2, 1], E: [1, 2] };
  for (const [card, each] of Object.entries(taps)) {
    for (const [i, column] of (["horns", "no hat"] as const).entries()) {
      const count = but?.[0] === `${card} ${column}` ? but[1] : (each[i] ?? 0);
      for (let n = 0; n < count; n += 1) await signsTap([card, column]);
    }
  }
}

/** Key's first step, a press of the pen off the words: app's line and the frame, no verdict. */
async function signsMissed() {
  await signsShown();
  await signsMark(undefined);
  await within(screen.getByRole("complementary", { name: "Tutor" })).findByText("Off the words");
}

/** The lesson drawn at its Box, put in right, and the reason chosen, which app asks as a step of its own. */
async function signsWhy() {
  await signsShown();
  await signsTap("A", "B", "D", "E");
  await signsCheck("Correct");
  await signsPress("Next");
  await userEvent.click(
    await screen.findByRole("button", { name: "It has stripes and two eyes, like every Bip" }),
  );
}

/** The lesson drawn at its Box, to its end. */
async function signsBoxed() {
  await signsWhy();
  await signsPress("Put it in the box");
  await screen.findByRole("heading", { level: 2, name: "Lesson complete" });
}

/** The sheet of a lesson's step in app, which leaves the mockup's card no edge to compare. */
const SIGNS_WINDOW =
  "app's sheet is the whole window under its bars; the mockup's is a card inset beside the tool bar";

/** The widget on the tracing paper, whose place and size are the paper's. */
const SIGNS_PAPER =
  "canvas lays the widget on the tracing paper, by the paper's own scale and with no edge of its own";

/** The plaque in the middle, and all that stands in it. */
const SIGNS_CENTRE =
  "the plaque stands in the middle of app's window, 16 above its foot, and the mockup's in the middle of its inset sheet";

/** The plaque beside the column of the paper, and all that stands in it. */
const SIGNS_COLUMN =
  "beside the column the plaque is as wide as canvas's paper leaves, and the mockup's as its own column does";

/** The reason asked in the Box, after its verdict. */
const SIGNS_WHY =
  "app asks why in a step of its own, where the verdict on the cards has gone; the mockup keeps it over the reasons";

/** The signals of a class told, which stand elsewhere than in the mockup. */
const SIGNS_SIGNALS =
  "app says the signals of the class in the plaque, over the tutor's words: the widget's scene has no place for them, as the mockup's panel has";

/** The regions of the lesson on signs: its bar, the sheet and the tutor's panel. */
const SIGNS_REGIONS: readonly Region[] = [
  {
    name: "the stages of the lesson, under its title",
    mockup: { css: 'button[aria-label^="The stages of the lesson"] > span:last-child' },
    app: { css: 'button[aria-label^="The stages of the lesson"]' },
    followsText: "start",
    differs: {
      what: ["y", "height", "background", "radius"],
      by: "app's button is the line alone, 44 high as a target; the mockup's holds the title too",
    },
  },
  {
    name: "the sheet",
    mockup: { css: '[data-sheet="1"]' },
    app: { css: ".nt-task-work" },
    differs: { what: ["box", "border", "radius"], by: SIGNS_WINDOW },
  },
  {
    name: "the widget",
    mockup: { css: '[data-widget="cards"]' },
    app: { css: ".widget-panel" },
    differs: { what: ["box", "border", "radius"], by: SIGNS_PAPER },
  },
  {
    name: "the tutor's plaque",
    mockup: { css: '[role="region"][aria-label="Tutor"]' },
    app: { css: ".nt-tutor-panel" },
  },
  {
    name: "the tutor's words",
    mockup: { css: '[role="region"][aria-label="Tutor"] p >> nth=0' },
    app: { css: ".nt-tutor-panel .nt-bubble >> nth=0" },
    followsText: "start",
  },
  {
    name: "the primary button",
    mockup: { css: '[role="region"][aria-label="Tutor"] button >> nth=-1' },
    app: { css: "button.nt-walk-primary" },
  },
];

/** The step's Hint, before it was taken. */
const SIGNS_HINT: Region = {
  name: "Hint",
  mockup: { role: "button", name: "Hint" },
  app: { css: "button.nt-walk-hint" },
};

/** The verdict of a step, or what is kept of a guess. */
const SIGNS_VERDICT: readonly Region[] = [
  {
    name: "the verdict",
    mockup: { css: '[role="status"]' },
    app: { css: ".nt-walk-verdict" },
    differs: {
      what: ["font-size"],
      by: "the verdict holds its words in its lines, each of a size of its own",
    },
  },
  {
    name: "the verdict's title",
    mockup: { css: '[role="status"] > span:first-child' },
    app: { css: ".nt-walk-verdict-title" },
    followsText: "start",
  },
];

/** The step's place in Key, and the chip of its role. */
const SIGNS_STEP: readonly Region[] = [
  {
    name: "the step's place in Key",
    mockup: { css: '[role="region"][aria-label="Tutor"] span:text-matches("^Step \\\\d of 4$")' },
    app: { css: ".nt-walk-step > span:first-child" },
    followsText: "start",
  },
  {
    name: "the step's role",
    mockup: {
      css: '[role="region"][aria-label="Tutor"] span:text-matches("^(Notice|Try|Conclude|Record|Trap)$")',
    },
    app: { css: ".nt-walk-role" },
    followsText: "start",
  },
];

/**
 * The regions of a lesson's step: the bar, the sheet, the widget and the plaque, with `more` of
 * what the plaque holds. On the iPad the plaque's place is app's own; `beside` the column, its
 * width and the lines its words take too.
 */
function signsRegions(
  more: readonly Region[],
  beside = false,
): (device: Device) => readonly Region[] {
  const regions = [...SIGNS_REGIONS, ...more];
  // What the first three show stands outside the plaque.
  const place = (region: Region, i: number) =>
    i < 3
      ? region
      : differing(region, beside ? ["box"] : ["x", "y"], beside ? SIGNS_COLUMN : SIGNS_CENTRE);
  return (device) => (device === "ipad" ? regions.map(place) : regions);
}

/** The stages' pop-over, from the line under the lesson's title, and For the grown-up at its foot. */
const STAGES_POP: readonly Region[] = [
  ...SIGNS_REGIONS.slice(0, 1),
  {
    name: "the pop-over of the stages",
    mockup: { role: "dialog", name: "The stages of the lesson" },
    app: { role: "dialog", name: "The stages of the lesson" },
  },
  {
    name: "For the grown-up",
    mockup: { css: 'button:has(span:text-is("For the grown-up"))' },
    app: { css: "button.nt-stage-adult" },
  },
];

/** The grown-up's card in the place of the stages: its frame and its heading. */
const ADULT_POP: readonly Region[] = [
  {
    name: "the grown-up's card",
    mockup: { role: "dialog", name: "For the grown-up" },
    app: { role: "dialog", name: "For the grown-up" },
  },
  {
    name: "the card's heading",
    mockup: { css: '[role="dialog"] span:text-is("For the grown-up")' },
    app: { css: "dialog .nt-pop-walk-title" },
    followsText: "start",
  },
];

/** The stages' pop-over opened from the line under the lesson's title. */
async function stagesOpened() {
  await userEvent.click(screen.getByRole("button", { name: /^The stages of the lesson: now / }));
  await screen.findByRole("dialog", { name: "The stages of the lesson" });
}

/** For the grown-up pressed at the foot of the stages: the card in their place. */
async function adultOpened() {
  await stagesOpened();
  await userEvent.click(screen.getByRole("button", { name: /^For the grown-up/ }));
  await screen.findByRole("dialog", { name: "For the grown-up" });
}

/** The regions of the lesson's end: its heading, the box's front and Back to Home. */
const SIGNS_END: readonly Region[] = [
  {
    name: "Lesson complete",
    mockup: { css: ':text-is("Lesson complete")' },
    app: { css: "#nt-walk-end-title" },
    followsText: "centre",
  },
  {
    name: "the box's front",
    mockup: { css: ':text-is("In your box of techniques")' },
    app: { css: ".nt-walk-end-front-title" },
    followsText: "centre",
  },
  {
    name: "Back to Home",
    mockup: { role: "button", name: "Back to Home" },
    app: { role: "button", name: "Back to Home" },
  },
];

/** The element's own buttons drawn, its shadow tree holding the toolbar. */
async function canvasDrawn() {
  await waitFor(() =>
    expect(
      document
        .querySelector("novatrail-canvas")
        ?.shadowRoot?.querySelector('[role="toolbar"] button'),
    ).toBeTruthy(),
  );
}

/**
 * The element's own buttons drawn, its shadow tree holding the toolbar, and the page scrolled to
 * the element's top, where the mockup's sheet stands: the bar's band is then the window's.
 */
async function barDrawn() {
  let element: Element | null = null;
  await waitFor(() => {
    element = document.querySelector("novatrail-canvas");
    expect(element?.shadowRoot?.querySelector('[role="toolbar"] button')).toBeTruthy();
  });
  (element as Element | null)?.scrollIntoView({ block: "start" });
}

/**
 * Why the canvas's bar stands lower than the mockup has it, the sheet scrolled to the top: the line
 * of "Read aloud" and the voicing stands above the element, where the mockup has the statement's card
 * and its speaker (В74 in run/QUESTIONS.md).
 */
const PLACED = "canvas places its bar 6 above the mockup's";

/** A button the bar shows by its icon alone: the font of its caption, out of sight, is not drawn. */
const ICON_ALONE = "the caption is out of sight";

/** The canvas's bar of glass on a task from paper, its first tool and the hand. */
const SHEET_BAR: readonly Region[] = [
  {
    name: "the tool bar",
    mockup: { css: 'div.glass:has(> button[aria-label="Hand"])' },
    app: { role: "toolbar", name: "Task from paper buttons" },
    differs: { what: ["y", "font-size"], by: `${PLACED}; ${ICON_ALONE}` },
  },
  {
    name: "the pen, the tool in use",
    mockup: { role: "button", name: "Pen" },
    app: { role: "radio", name: "Pen" },
    differs: { what: ["y", "font-size", "font-weight"], by: `${PLACED}; ${ICON_ALONE}` },
  },
  {
    name: "the hand",
    mockup: { role: "button", name: "Hand" },
    app: { role: "radio", name: "Hand" },
    differs: { what: ["y", "font-size", "font-weight"], by: `${PLACED}; ${ICON_ALONE}` },
  },
];

/** The privacy policy and the terms of use in force, synthetic, as the agreement's step reads them. */
const ACCOUNT_TEXTS: TextsRead = {
  status: "done",
  value: {
    texts: (["privacy-policy", "terms-of-use"] as const).map((id) =>
      create(LegalTextSchema, {
        id,
        version: 1,
        inForceSince: "2026-11-11",
        body: "# A text\n\nIts words.\n",
        summary: "In short, its words.",
        summaryLanguage: "en",
      }),
    ),
    // The policy's next version, as the mockup's, which its sheet names.
    next: [
      create(LegalTextSchema, {
        id: "privacy-policy",
        version: 2,
        inForceSince: "2026-11-27",
        body: "# A text\n\nIts new words.\n",
        summary: "In short, its new words.",
        summaryLanguage: "en",
      }),
    ],
  },
  retry: () => {},
};

/** The way in: the sign-in, and nothing comes of Google's window. */
function signIn(linked = false) {
  return inLanguage(
    <SignInScreen onSignIn={() => new Promise(() => {})} linked={linked} onLegal={() => {}} />,
  );
}

/** The invite code, and nothing comes of "Create account". */
function invite() {
  return inLanguage(
    <InviteScreen
      texts={ACCOUNT_TEXTS}
      onCreate={() => new Promise(() => {})}
      onLegal={() => {}}
      onSignOut={() => {}}
    />,
  );
}

/** The owner's profile, and nothing comes of "Continue". */
function owner() {
  return inLanguage(<OwnerProfileScreen onCreate={() => new Promise(() => {})} />);
}

/** api by the routing transport: no legal text has a next version. */

/** The mockup's code, synthetic, of api's form, pasted as its boxes take it. */
async function codeTyped() {
  await userEvent.fill(screen.getByRole("textbox", { name: "Invite code" }), "N7VA-K2QM-9XB4-ZD3H");
}

/** The code typed and taken on to the statement and the texts. */
async function agreeing() {
  await codeTyped();
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("heading", { name: "Create your account" });
}

/**
 * Why a part of a step's card stands lower or higher than the mockup's: the card stands where the
 * mockup's does, but its words are app's own, without the mockup's full stops, so what follows
 * them moves.
 */
const SHIFTED = "app's own words, without the mockup's full stops";

/** Why a card taller than the sign-in's own stands higher in app than in the mockup. */
const MIDDLE =
  "app keeps the card in the middle of the screen at any height, the mockup hangs it from one line";

/** The way to the legal pages, at the card's foot: one button that names them all. */
const LEGAL_WAY: Region = {
  name: "the way to the legal texts",
  mockup: { role: "button", name: "Privacy and legal information" },
  app: { role: "button", name: "Privacy and legal information" },
  followsText: "centre",
  differs: { what: ["y"], by: SHIFTED },
};

/** The sky's trail to the spark: at the left, of its own size, and on a phone out of view past the left edge. */
const ART: Region = {
  name: "the trail",
  mockup: { css: ".ph-sky" },
  app: { css: ".nt-sky" },
  differs: { what: ["missing"], by: "on a phone the trail is out of view, past the left edge" },
};

/** The card of a step on the sky. */
const CARD: Region = {
  name: "the card",
  mockup: { css: ".ph-card" },
  app: { css: ".nt-welcome .nt-column" },
  differs: { what: ["height"], by: SHIFTED },
};

/** The primary button of a step, and what stands above it in the card. */
function primary(mockup: string, app: string): Region {
  return {
    name: `the primary button, ${app}`,
    mockup: { role: "button", name: mockup },
    app: { role: "button", name: app },
    differs: { what: ["y"], by: SHIFTED },
  };
}

const SIGN_IN: readonly Region[] = [
  ART,
  CARD,
  {
    name: "the heading",
    mockup: { css: '.ph-card > div:text-is("Sign in")' },
    app: { role: "heading", name: "Sign in" },
    followsText: "start",
  },
  {
    name: "the line for grown-ups",
    mockup: { css: 'div:has(> span:text("Accounts are for grown-ups"))' },
    app: { css: ".nt-note" },
    differs: { what: ["y"], by: SHIFTED },
  },
  LEGAL_WAY,
];

/** "Back" at the top of a step's card: from the code it signs out, from the statement to the code. */
const BACK: Region = {
  name: "Back",
  mockup: { css: '.ph-card button:text-is("Back")' },
  app: { role: "button", name: "Back" },
  followsText: "start",
};

/** A step's heading, as each side words it, and the line below it, given as app words it. */
function heading(mockup: string, app: string, lead: string): Region[] {
  return [
    {
      name: "the heading",
      mockup: { css: `.ph-card > div:text-is("${mockup}")` },
      app: { role: "heading", name: app },
      followsText: "start",
    },
    {
      name: "the line below the heading",
      mockup: { css: `.ph-card > div:text-is("${lead}.")` },
      app: { css: ".nt-welcome .nt-lead" },
      followsText: "start",
    },
  ];
}

/** Why a box is ringed in one and not the other: app rings it while its field has the focus. */
const FOCUSED =
  "app rings the box the next character goes to while the field has the focus, the last once the code is whole";

/**
 * The code's four boxes of four characters, the row and its first and last box: empty, the
 * mockup rings the first, and filled, none, where app rings the box of the field's caret.
 */
function code(filled: boolean): Region[] {
  const ring: Pick<Region, "differs"> = { differs: { what: ["border"], by: FOCUSED } };
  return [
    BACK,
    ...heading(
      "You’re invited",
      "You're invited",
      "NovaTrail is in a closed preview. Enter the code from your invitation",
    ),
    {
      name: "the code",
      mockup: { css: ".ph-codes" },
      app: { css: ".nt-code-shown" },
    },
    {
      name: "the code's first box",
      mockup: { css: ".ph-codes > .ph-code >> nth=0" },
      app: { css: ".nt-code-shown > .nt-code-box >> nth=0" },
      ...(filled ? {} : ring),
    },
    {
      name: "the code's last box",
      mockup: { css: ".ph-codes > .ph-code >> nth=-1" },
      app: { css: ".nt-code-shown > .nt-code-box >> nth=-1" },
      ...(filled ? ring : {}),
    },
  ];
}

/** The line below the boxes: how to give the code. */
const CODE_HINT: Region = {
  name: "the code's hint",
  mockup: { text: "Tap the boxes to paste the code from your invitation" },
  app: { text: "Tap the boxes to paste the code from your invitation" },
  followsText: "start",
};

/** The mockup's line once the code is filled, which app never says before api has answered. */
const CODE_ACCEPTED: Region = {
  name: "the code's line once filled",
  mockup: { text: "Code accepted" },
  app: { text: "Code accepted" },
  differs: {
    what: ["missing"],
    by: "api alone takes a code, on Create account: app keeps its hint until then",
  },
};

/**
 * Why a tick's mark differs: it holds no words, so its font size draws nothing; and unticked, app
 * draws the ring alone, where the mockup draws its tick in white too.
 */
const NO_WORDS = "the mark holds no words";
const RING_ALONE = "unticked, app draws the ring alone, with no tick in it";

/** The statement's step: its ticks, round, each mark of 24 in a target of 44, and the note below. */
function agree(ticked: boolean): Region[] {
  const mark: Pick<Region, "differs"> = {
    differs: ticked
      ? { what: ["font-size"], by: NO_WORDS }
      : { what: ["font-size", "colour"], by: `${NO_WORDS}; ${RING_ALONE}` },
  };
  return [
    ART,
    CARD,
    BACK,
    ...heading(
      "Create your account",
      "Create your account",
      "One account holds your own profile and your children’s. Only you sign in",
    ),
    {
      name: "the ticks",
      mockup: { css: 'div:has(> button[role="checkbox"]):has(> div > button[role="checkbox"])' },
      app: { css: ".nt-ticks" },
    },
    {
      name: "the statement's tick",
      mockup: { css: 'button[role="checkbox"] > span:first-child >> nth=0' },
      app: { css: ".nt-tick-mark >> nth=0" },
      ...mark,
    },
    {
      name: "the texts' tick",
      mockup: { css: 'button[role="checkbox"] > span:first-child >> nth=1' },
      app: { css: ".nt-tick-mark >> nth=1" },
      ...mark,
    },
    {
      name: "the note on the texts' language",
      mockup: { text: "Each text is in English, the one in force" },
      app: { text: "Each text is in English, the one in force" },
      followsText: "start",
    },
    LEGAL_WAY,
  ];
}

/** The owner's column: its heading, the avatar, its button, the card of the fields. */
const OWNER: readonly Region[] = [
  {
    name: "the heading",
    mockup: { css: ".ph-owncol > div:first-child" },
    app: { role: "heading", name: "Your learner profile" },
    followsText: "centre",
  },
  {
    name: "the avatar",
    mockup: { css: 'span:has(> svg[width="54"])' },
    app: { css: ".nt-avatar-profile" },
  },
  {
    name: "the fields",
    mockup: { css: "div:has(> label)" },
    app: { css: ".nt-rows" },
  },
];

/** Why the avatars stand lower: 12 below their button, and the phone's sheet with its ×. */
const AVATARS_HUNG = "the pop-over 12 below its button, the phone's sheet with its ×";

/** The summary of version 2 of parent-consent, as the mockup's gist has it word for word. */
const PARENT_GIST =
  "You ask NovaTrail to let your child learn. ALT EdTech LLC, in Texas, is the controller. We keep a pseudonym, an avatar, the age category and country, the profile's settings, the tutor's goal you may set and what your child has done — never a name, birth date or photo — in the US. The work stays on the device; to be checked, its picture goes, with no name or ID, to OpenAI or Anthropic. An AI letter from counts, not work, may err; you both read it. Data goes to our providers alone, but by law or to save a life. Your child is told the tutor is an AI, that you see their progress, and where to find help. You consent by your mark below; we keep it and the text version. It verifies nobody, so only the operator's family's children learn. You may deactivate the profile: data kept, no learning, deleted 12 months on unless returned. Name no child in email. Withdrawing, in one step, deletes the profile; the consent record stays 5 years, a problem report a year.";

/** api for the steps of adding a learner: version 2 of parent-consent in force, and nothing else. */
const CHILDREN_API = routedApi((router) =>
  router.service(LegalService, {
    getLegalTexts: () => ({
      texts: [
        create(LegalTextSchema, {
          id: "parent-consent",
          version: 2,
          inForceSince: "2026-12-17",
          body: "# A parent's consent\n",
          summary: PARENT_GIST,
          summaryLanguage: "en",
        }),
      ],
    }),
  }),
);

/** The mockup's children, synthetic: Comet, Juniper, and Pebble, whose profile waits for them. */
const KIDS = [
  create(ProfileSchema, { profileId: "c1", pseudonym: "Comet", avatar: "rocket" }),
  create(ProfileSchema, { profileId: "c2", pseudonym: "Juniper", avatar: "leaf" }),
  create(ProfileSchema, {
    profileId: "c3",
    pseudonym: "Pebble",
    avatar: "star",
    consent: { need: ConsentNeed.OWN },
  }),
];

/** "Who's learning?" with the owner and the first `kids` of the mockup's children. */
function whoWith(kids: number) {
  return () =>
    inLanguage(
      <ChooseScreen
        profiles={[
          create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Sam", avatar: "wave" }),
          ...KIDS.slice(0, kids),
        ]}
        first={false}
        onChoose={() => {}}
        onAdd={() => {}}
        onSignOut={() => {}}
      />,
    );
}

/** The grown-ups' PIN over "Who's learning?" with Comet, opened for the owner's profile or adding. */
function whoPin(why: string) {
  return () => (
    <>
      {whoWith(1)()}
      {inLanguage(
        <ApiProvider value={CHILDREN_API}>
          <PinSheet why={why} onRight={() => {}} onClose={() => {}} onForgot={() => {}} />
        </ApiProvider>,
      )}
    </>
  );
}

/** The summary of version 2 of teen-consent, as the mockup's gist has it word for word. */
const TEEN_GIST =
  "You have reached the age at which you decide about your data, so NovaTrail asks you; if a parent consented before, you confirm or withdraw it here. ALT EdTech LLC, in Texas, is the controller. We keep a pseudonym, an avatar, your age category and country, your settings, the tutor's goal the adult may set, and what you have done — never your name, date of birth or school — in the US. Your work stays on your device; to be checked, its picture goes, with no name or ID, to OpenAI or Anthropic. The tutor is an AI; the adult sees your progress, and both of you your map. From counts of what you did, never your work, an AI writes a letter; it may err; you and the adult read it; your export holds it. Keeping your works on our server is your own choice, asked separately; say no, and you are not asked again for a year. Withdrawing, in one step in your profile, deletes it and its data; the adult can delete it too, or deactivate it: kept, no learning, deleted 12 months on unless returned.";

/** api for a learner's own consent: version 2 of teen-consent in force, or a read that never ends. */
const TEEN_API = routedApi((router) =>
  router.service(LegalService, {
    getLegalTexts: () => ({
      texts: [
        create(LegalTextSchema, {
          id: "teen-consent",
          version: 2,
          inForceSince: "2026-12-17",
          body: "# A teen's consent\n",
          summary: TEEN_GIST,
          summaryLanguage: "en",
        }),
      ],
    }),
  }),
);
const TEEN_READING = routedApi((router) =>
  router.service(LegalService, { getLegalTexts: () => new Promise<never>(() => {}) }),
);

/** Pebble, the mockup's teen, whose profile waits for their own consent, or who gave it. */
function pebble(need: ConsentNeed): Profile {
  return create(ProfileSchema, {
    profileId: "c3",
    pseudonym: "Pebble",
    avatar: "star",
    ageCategory: "teen_13_15",
    consent: { giver: ConsentGiver.LEARNER, need },
  });
}

/** Pebble's own consent, the step their waiting profile opens on. */
function ownConsent(api: Api) {
  return () =>
    inLanguage(
      <ApiProvider value={api}>
        <OwnConsent
          learner={pebble(ConsentNeed.OWN)}
          onGiven={() => {}}
          onFailed={() => {}}
          onNotNow={() => {}}
          onWhole={() => {}}
        />
      </ApiProvider>,
    );
}

/** The card of a learner's own consent, its heading and its avatar. */
const OWN_CARD: readonly Region[] = [
  {
    name: "the card",
    mockup: { css: ".ph-owncol" },
    app: { css: ".nt-profiles-top ~ .nt-column" },
  },
  addHeading("Your consent"),
  { name: "the avatar", mockup: { css: ".ph-owncol > span" }, app: { css: ".nt-avatar-profile" } },
];

/** The steps of adding a learner, from the flow given: the first at the PIN, or past it. */
function adding(flow?: Partial<AddFlow>, pinSet = true) {
  return () => {
    const held = {
      current:
        flow === undefined
          ? undefined
          : {
              ...newFlow(true, "US", "en"),
              swept: true,
              ...flow,
              draft: { ...newFlow(true, "US", "en").draft, ...flow.draft },
            },
    };
    return inLanguage(
      <ApiProvider value={CHILDREN_API}>
        <AddLearner
          held={held}
          account={create(AccountSchema, { pinSet })}
          country="US"
          onPinSet={() => {}}
          onPinElsewhere={() => {}}
          onChanged={async () => {}}
          onClose={() => {}}
          onWhole={() => {}}
        />
      </ApiProvider>,
    );
  };
}

/** Comet named, with the mockup's avatar, past step 1. */
const COMET = {
  pseudonym: "Comet",
  avatar: "rocket",
  language: "en",
  age: undefined,
  country: "US",
};

/** The card of the steps and its bar, on every step. */
function addCard(step: string): Region[] {
  return [
    {
      name: "the card",
      mockup: { css: ".ph-owncol" },
      app: { css: ".nt-profiles-top ~ .nt-column" },
    },
    {
      name: "the step",
      mockup: { text: step },
      app: { text: step },
      followsText: "centre",
    },
    {
      name: "Close",
      mockup: { css: '.ph-owncol header button[aria-label="Close"]' },
      app: { css: ".nt-add-bar button.nt-icon-only" },
    },
  ];
}

/** The heading of a step. */
function addHeading(mockup: string, app = mockup): Region {
  return {
    name: "the heading",
    mockup: { text: mockup },
    app: { role: "heading", name: app },
    followsText: "centre",
  };
}

/** The keypad of the PIN set at the first child. */
const ADD_KEYS: readonly Region[] = [
  { name: "the key 1", mockup: { role: "button", name: "1" }, app: { role: "button", name: "1" } },
  {
    name: "the delete key",
    mockup: { role: "button", name: "Delete" },
    app: { role: "button", name: "Delete" },
  },
];

/** The device the mockup names where app says "this device". */
function deviceName(device: Device): string {
  return device === "phone" ? "phone" : "iPad";
}

/**
 * Why the cards stand lower on a phone: the mockup's row has a fixed top, under which its line in
 * two lines fits; app's row follows the line.
 */
const ROW_FOLLOWS = "the row of cards follows the line above it, which takes two lines on a phone";

/** "Who's learning?" with children: its heading, its line, the owner's card and its lock. */
function whoChildren(device: Device, mockup: string, app: string): Region[] {
  const row: Partial<Region> =
    device === "phone" ? { differs: { what: ["y"], by: ROW_FOLLOWS } } : {};
  return [
    {
      name: "the heading",
      mockup: { text: "Who’s learning?" },
      app: { role: "heading", name: "Who is learning?" },
      followsText: "centre",
    },
    {
      name: "the line under the heading",
      mockup: { text: mockup },
      app: { text: app },
      followsText: "centre",
      differs: {
        what: ["x", "y", "width", "height"],
        by: `${SHIFTED}; "this device" for the mockup's device; the lead's own line height`,
      },
    },
    {
      name: "the owner's profile",
      mockup: { css: ".ph-prow > button.pf:first-of-type" },
      app: { css: ".nt-learners > li:first-child" },
      ...row,
    },
    {
      name: "the lock on the owner's avatar",
      mockup: {
        css: '.ph-prow > button.pf:first-of-type .ph-pav > span[style*="border-radius: 19px"]',
      },
      app: { css: ".nt-learners > li:first-child .nt-learner-lock" },
      ...row,
    },
    {
      name: "Comet's profile",
      mockup: { css: ".ph-prow > button.pf:nth-of-type(2)" },
      app: { css: ".nt-learners > li:nth-child(2)" },
      ...row,
    },
  ];
}

/**
 * Why the colours of the PIN's card differ: its white is 0.96 over what holds it in the DOM — the
 * mockup's sky, app's page under the top layer —, and the mockup's heading and line inherit the
 * sky's white text.
 */
const SHEET_OVER =
  "the card's white over its DOM parent: the mockup's sky, app's page under the top layer";

/**
 * Why the PIN's card stands 10 taller and its parts lower: app's heading and what it opens keep
 * their own line heights, and what it opens is in app's words; the card stays in the middle.
 */
const PIN_LINES = "app's heading and line at their own line heights, the line in app's words";

/** The PIN's card over "Who's learning?", with the way to a forgotten PIN at its foot. */
function pinCard(mockup: string, app: string): Region[] {
  const lower = { what: ["y", "background", "colour"] as const, by: `${PIN_LINES}; ${SHEET_OVER}` };
  return [
    {
      name: "the PIN's card",
      mockup: { css: ".ph-sheetx" },
      app: { css: "dialog.nt-pin-sheet" },
      differs: {
        what: ["y", "height", "background", "colour", "font-size"],
        by: `${PIN_LINES}; ${SHEET_OVER}`,
      },
    },
    {
      name: "the heading",
      mockup: { text: "Enter your PIN" },
      app: { role: "heading", name: "Enter your PIN" },
      followsText: "centre",
      differs: lower,
    },
    {
      name: "what it opens",
      mockup: { text: mockup },
      app: { text: app },
      followsText: "centre",
      differs: {
        what: ["x", "y", "width", "height", "background", "colour"],
        by: `${SHIFTED}; "this device"; ${PIN_LINES}; ${SHEET_OVER}`,
      },
    },
    {
      name: "the key 1",
      mockup: { role: "button", name: "1" },
      app: { role: "button", name: "1" },
      differs: lower,
    },
    {
      name: "Forgot the PIN",
      mockup: { role: "button", name: "Forgot the PIN? Sign in again" },
      app: { role: "button", name: "Forgot the PIN? Sign in again" },
      followsText: "centre",
      differs: lower,
    },
  ];
}

/** The words of the fresh sign-in where a child is there and no PIN yet, in app's words. */
const PIN_NONE =
  "No PIN is set yet. Sign in with Google to set one: it shows that a grown-up is here";

/** "Forgot the PIN?" pressed: the fresh sign-in over "Who's learning?" with Comet. */
function whoForgot(
  why = "To set a new PIN, sign in with Google once more: it shows that the account’s grown-up is here",
) {
  return (
    <>
      {whoWith(1)()}
      {inLanguage(
        <SignInProvider value={fakeSignIn("uid-1")}>
          <FreshSignIn
            why={why}
            waiting="signin.signing"
            act={async () => undefined}
            onDone={() => {}}
            onClose={() => {}}
          />
        </SignInProvider>,
      )}
    </>
  );
}

/** The new PIN past the fresh sign-in, on the dark card of adding a learner; `first`, the account's first. */
function newPin(first = false) {
  return inLanguage(
    <ApiProvider value={CHILDREN_API}>
      <NewPin first={first} onSet={() => {}} onSignInAgain={() => {}} onClose={() => {}} />
    </ApiProvider>,
  );
}

/** What the PIN opens over the owner's card, in app's words. */
const PIN_OWNER = "Your profile opens with the grown-ups’ PIN while children learn on this device";

/** The line under the heading while the account holds a child, in app's words. */
const WHO_LOCKED = "Choose a profile. Yours opens with the PIN while children learn on this device";

/** "Add a learner" on "Who's learning?". */
function addCardOn(device: Device): Region[] {
  return [
    {
      name: "Add a learner",
      mockup: { css: "button.ph-addp" },
      app: { css: ".nt-learner-add" },
      ...(device === "phone" ? { differs: { what: ["y"], by: ROW_FOLLOWS } } : {}),
    },
  ];
}

/**
 * The policy and the terms in force, synthetic, and the policy's next version, as api gives them;
 * and a fifth of today's tutor time used, renewing tomorrow at 08:00, as the mockup's ring has it.
 */
/** Today's tutor time of the frame's ring: a fifth used, renewed at 8 tomorrow. */
function quotaAnswer() {
  const renews = new Date();
  renews.setDate(renews.getDate() + 1);
  renews.setHours(8, 0, 0, 0);
  return { share: { profilePercent: 20, nextFamilyDay: timestampFromDate(renews) } };
}

function legalRoutes(router: ConnectRouter) {
  router.service(AccountService, { getQuota: () => quotaAnswer() });
  router.service(LegalService, {
    getLegalTexts: () => ({
      texts: [
        create(LegalTextSchema, {
          id: "privacy-policy",
          version: 2,
          inForceSince: "2026-11-11",
          body: "# Privacy policy\n\nIts words.\n",
          summary: "In short, what is kept, why, and for how long.",
          summaryLanguage: "en",
        }),
        create(LegalTextSchema, {
          id: "terms-of-use",
          version: 1,
          inForceSince: "2026-11-10",
          body: "# Terms of use\n\nIts words.\n",
          summary: "In short, the agreement between the adult and the operator.",
          summaryLanguage: "en",
        }),
      ],
      nextTexts: [
        create(LegalTextSchema, {
          id: "privacy-policy",
          version: 3,
          inForceSince: "2026-11-27",
          body: "# Privacy policy\n\nIts next words.\n",
          summary: "In short, what changes.",
          summaryLanguage: "en",
        }),
      ],
    }),
  });
}

const LEGAL_API = routedApi(legalRoutes);

/** A legal page, opened from home, its text read. */
function legalShown(page: string) {
  const route: Route = { screen: "legal", parts: [page] };
  return () =>
    inLanguage(
      <ApiProvider value={LEGAL_API}>
        <LegalPages route={route} back={HOME_ROUTE} />
      </ApiProvider>,
    );
}

/** A text's sheet over the statement, opened by its name's link, as the mockup's. */
function sheetOver(link: string) {
  return async () => {
    await agreeing();
    await userEvent.click(screen.getByRole("link", { name: link }));
    await screen.findByRole("dialog", { name: link });
  };
}

/**
 * Why the page Accessibility differs from the mockup's sheet: the way back to the list of the legal
 * pages, which the mockup has no list for, before the heading; the whole page open, as it is one of
 * its own. The texts' sheets give the texts api gives, where the mockup's are a sample.
 */
const LISTED = "the way back to the list of the legal pages before the heading";
const OPEN = 'the whole page open, not behind "Read the full text"';
const FROM_API = "the texts come from api, the mockup's are a sample (its «Where it differs»)";

/** The sheet, its heading, the chip under it and its close, of a legal page of that heading. */
function sheetOf(title: string): readonly Region[] {
  return [
    {
      name: "the sheet",
      mockup: { css: ".ph-legal" },
      app: { css: "main.nt-sheet > .nt-column" },
      differs: { what: ["height", "font-size"], by: `${OPEN}; its text at 15, as the gist's` },
    },
    {
      name: "the heading",
      mockup: { css: ".ph-legal > div:first-child > div > span:first-child" },
      app: { role: "heading", name: title },
      followsText: "start",
      differs: { what: ["x"], by: LISTED },
    },
    {
      name: "the chip",
      mockup: { css: ".ph-legal .ph-chip" },
      app: { css: ".nt-version-chip" },
      followsText: "start",
      // On a phone the way back leaves the chip less room, and its words wrap.
      differs: { what: ["x", "height"], by: LISTED },
    },
    {
      name: "the close",
      mockup: { css: ".ph-legal .ib" },
      app: { role: "button", name: "Close" },
      differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
    },
    {
      name: "Read the full text",
      mockup: { role: "button", name: "Read the full text" },
      app: { role: "button", name: "Read the full text" },
      differs: { what: ["missing"], by: OPEN },
    },
  ];
}

/** A text's sheet over the screen: its card, head, gist, and its foot. */
function textSheet(title: string): readonly Region[] {
  return [
    {
      name: "the sheet",
      mockup: { css: ".ph-legal" },
      app: { css: "dialog.nt-legal-sheet" },
      differs: { what: ["y", "height"], by: FROM_API },
    },
    {
      name: "the heading",
      mockup: { css: ".ph-legal > div:first-child > div > span:first-child" },
      app: { role: "heading", name: title },
      followsText: "start",
    },
    {
      name: "the chip",
      mockup: { css: ".ph-legal .ph-chip" },
      app: { css: ".nt-legal-sheet .nt-version-chip" },
      followsText: "start",
    },
    {
      name: "the close",
      mockup: { css: ".ph-legal .ib" },
      app: { role: "button", name: "Close" },
      differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
    },
    {
      name: "the gist's caption",
      mockup: { css: ".ph-legal > div:nth-child(2)" },
      app: { css: ".nt-legal-sheet .nt-sheet-caption" },
      followsText: "start",
    },
    {
      name: "the gist",
      mockup: { css: ".ph-gist" },
      app: { css: ".nt-legal-gist" },
      differs: { what: ["y", "height"], by: FROM_API },
    },
    {
      name: "the English text in force",
      mockup: { text: "The English text is the one in force" },
      app: { css: ".nt-in-force" },
      differs: { what: ["missing"], by: "the line is on a screen in another language alone" },
    },
    {
      name: "Read the full text",
      mockup: { role: "button", name: "Read the full text" },
      app: { role: "button", name: "Read the full text" },
      differs: { what: ["y"], by: FROM_API },
      // The link's blue of app, ACCENT_TEXT below, which is defined after this list is drawn.
      contrast: [{ property: "colour", mockup: "#0071e3", app: "#0066cc" }],
    },
  ];
}

const LEGAL_TEXTS: readonly Compared[] = [
  {
    state: "legal-privacy",
    draw: invite,
    settle: sheetOver("Privacy Policy"),
    regions: [
      ...textSheet("Privacy Policy"),
      {
        name: "the next version",
        mockup: { css: '.ph-legal > div[style*="F5F5F7"]' },
        app: { css: ".nt-legal-sheet .nt-sheet-note" },
        differs: {
          what: ["y", "height"],
          by: `${FROM_API}; the way to the next version's page in it`,
        },
      },
    ],
  },
  {
    state: "legal-terms",
    draw: invite,
    settle: sheetOver("Terms of Use"),
    regions: textSheet("Terms of Use"),
  },
  {
    state: "legal-access",
    draw: legalShown("accessibility"),
    regions: [
      ...sheetOf("Accessibility").filter((region) => region.name !== "Read the full text"),
      {
        name: "the standard's caption",
        mockup: { css: ".ph-legal > div:nth-child(2)" },
        app: { css: "h2.nt-sheet-caption:first-of-type" },
        followsText: "start",
      },
      {
        name: "the standard",
        mockup: { css: ".ph-gist" },
        app: { css: "h2.nt-sheet-caption:first-of-type + p" },
        differs: { what: ["height"], by: "the words of the accessibility standard" },
      },
    ],
  },
];

/**
 * Why the spark differs in its colour and size of text: app draws the name's mark, `Spark`, in the
 * text's colour at 1em, where the mockup gives its SVG a fill and a size of its own — the same fill
 * and 36 either way.
 */
const MARK = "the name's mark, Spark, drawn in the text's colour at 1em: the mockup's fill and 36";

/** The wait on a ground, once its spark has come. */
function waiting(ground: "sky" | "page"): Compared {
  return {
    state: ground === "sky" ? "wait" : "wait-home",
    draw: () => inLanguage(<Waiting ground={ground} />),
    settle: () => screen.findByText("Loading"),
    regions: [
      {
        name: "the spark's halo",
        mockup: { css: ".ph-waitspark" },
        app: { css: ".nt-wait-spark" },
        differs: { what: ["colour", "font-size"], by: MARK },
      },
      {
        name: "the spark",
        mockup: { css: ".ph-waitspark > svg" },
        app: { css: ".nt-wait-spark svg" },
        differs: { what: ["colour", "font-size"], by: MARK },
      },
    ],
  };
}

const WAY_IN: readonly Compared[] = [
  waiting("sky"),
  waiting("page"),
  {
    state: "signin",
    draw: () => signIn(),
    regions: [...SIGN_IN, primary("Sign in with Google", "Sign in with Google")],
  },
  {
    state: "signin-link-left",
    draw: () => signIn(true),
    regions: [
      ...SIGN_IN.map((region) => differing(region, ["y"], MIDDLE)),
      {
        name: "that the link with Google may be there",
        mockup: { css: '.ph-card div[role="status"]' },
        app: { css: '.nt-column [role="status"]' },
        followsText: "start",
        differs: { what: ["y"], by: MIDDLE },
      },
      primary("Sign in with Google", "Sign in with Google"),
    ],
  },
  {
    state: "signin-signing",
    draw: () => signIn(),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Sign in with Google" })),
    regions: [...SIGN_IN, primary("Signing in with Google…", "Signing in with Google…")],
  },
  {
    state: "invite",
    draw: invite,
    regions: [ART, CARD, ...code(false), CODE_HINT, primary("Continue", "Continue"), LEGAL_WAY],
  },
  {
    state: "invite-filled",
    draw: invite,
    settle: codeTyped,
    regions: [ART, CARD, ...code(true), CODE_ACCEPTED, primary("Continue", "Continue"), LEGAL_WAY],
  },
  {
    state: "agree",
    draw: invite,
    settle: agreeing,
    regions: [...agree(false), primary("Create account", "Create account")],
  },
  {
    state: "agree-ticked",
    draw: invite,
    settle: async () => {
      await agreeing();
      await userEvent.click(screen.getByRole("checkbox", { name: "I am 18 or older" }));
      await userEvent.click(
        screen.getByRole("checkbox", {
          name: "I agree to the Terms of Use and the Privacy Policy",
        }),
      );
    },
    regions: [...agree(true), primary("Create account", "Create account")],
  },
  {
    state: "owner",
    draw: owner,
    regions: [
      ...OWNER,
      {
        name: "Continue",
        mockup: { role: "button", name: "Continue" },
        app: { role: "button", name: "Continue" },
      },
    ],
  },
  {
    state: "owner-avatars",
    draw: owner,
    settle: () => userEvent.click(screen.getByRole("button", { name: "Choose an avatar" })),
    regions: [
      ...OWNER,
      {
        name: "the avatars",
        mockup: { role: "radiogroup", name: "Avatar" },
        app: { role: "dialog", name: "Choose an avatar" },
        differs: { what: ["y", "height"], by: AVATARS_HUNG },
      },
      {
        name: "the first avatar",
        mockup: { role: "radio", name: "Peak" },
        app: { role: "button", name: "Peak" },
        differs: { what: ["y"], by: AVATARS_HUNG },
      },
    ],
  },
  {
    state: "owner-countries",
    draw: owner,
    settle: () => userEvent.click(screen.getByRole("button", { name: "Country Choose a country" })),
    regions: [
      ...OWNER,
      {
        name: "the countries",
        mockup: { role: "listbox", name: "Country" },
        app: { role: "dialog", name: "Country" },
        differs: {
          what: ["x", "y", "height"],
          by: "every country of the part consent-age/, not the mockup's five, hung from the row («Where it differs»)",
        },
      },
    ],
  },
  {
    state: "owner-filled",
    draw: owner,
    settle: async () => {
      await userEvent.type(screen.getByRole("textbox", { name: "Pseudonym" }), "Sam");
      await userEvent.click(screen.getByRole("button", { name: "Choose an avatar" }));
      await userEvent.click(screen.getByRole("button", { name: "Wave" }));
      await userEvent.click(screen.getByRole("button", { name: "Country Choose a country" }));
      await userEvent.click(screen.getByRole("button", { name: "United States" }));
    },
    regions: [
      ...OWNER,
      {
        name: "Continue",
        mockup: { role: "button", name: "Continue" },
        app: { role: "button", name: "Continue" },
      },
    ],
  },
  {
    state: "who",
    draw: () =>
      inLanguage(
        <ChooseScreen
          profiles={[
            create(ProfileSchema, {
              profileId: "p1",
              owner: true,
              pseudonym: "Sam",
              avatar: "wave",
            }),
          ]}
          first={false}
          onChoose={() => {}}
          onAdd={() => {}}
          onSignOut={() => {}}
        />,
      ),
    regions: [
      {
        name: "the heading",
        mockup: { text: "Who’s learning?" },
        app: { role: "heading", name: "Who is learning?" },
        followsText: "centre",
      },
      {
        name: "Sign out",
        mockup: { role: "button", name: "Sign out" },
        app: { role: "button", name: "Sign out" },
        followsText: "end",
      },
      {
        name: "Start, on the owner's card",
        mockup: { css: "button.pf:not(.ph-addp) .ph-pstart" },
        app: { css: ".nt-learners > li:first-child .nt-learner-start" },
      },
      {
        name: "the owner's profile",
        mockup: { css: "button.pf:not(.ph-addp)" },
        app: { css: ".nt-learners > li:first-child" },
      },
      {
        name: "Add a learner",
        mockup: { css: "button.ph-addp" },
        app: { css: ".nt-learner-add" },
      },
    ],
  },
  {
    state: "add-pin",
    draw: adding(undefined, false),
    regions: [
      ...addCard("Before the first child"),
      addHeading("Set a PIN for grown-ups"),
      ...ADD_KEYS,
    ],
  },
  {
    state: "add-pin-again",
    draw: adding(undefined, false),
    settle: async () => {
      for (const digit of "1234") {
        await userEvent.click(screen.getByRole("button", { name: digit }));
      }
      await screen.findByRole("heading", { name: "Enter the PIN again" });
    },
    regions: [
      ...addCard("Before the first child"),
      addHeading("Enter the PIN again"),
      {
        name: "Back",
        mockup: { css: ".ph-owncol header > button:first-child" },
        app: { css: ".nt-add-bar > button.nt-back" },
      },
      ...ADD_KEYS,
    ],
  },
  {
    state: "add-name",
    draw: adding(),
    regions: [
      ...addCard("Add a learner · 1 of 3"),
      addHeading("A new learner"),
      {
        name: "the avatar",
        mockup: { css: ".ph-owncol > span" },
        app: { css: ".nt-avatar-profile" },
      },
      {
        name: "the fields",
        mockup: { css: ".ph-owncol > div:has(label)" },
        app: { css: ".nt-rows" },
      },
      {
        name: "Continue",
        mockup: { role: "button", name: "Continue" },
        app: { role: "button", name: "Continue" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "add-avatars",
    draw: adding(),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Choose an avatar" })),
    regions: [
      ...addCard("Add a learner · 1 of 3"),
      {
        name: "the avatars",
        mockup: { role: "radiogroup", name: "Avatar" },
        app: { role: "dialog", name: "Choose an avatar" },
        differs: { what: ["y", "height"], by: AVATARS_HUNG },
      },
    ],
  },
  {
    state: "add-age",
    draw: adding({ step: "age", draft: COMET }),
    regions: [
      ...addCard("Add a learner · 2 of 3"),
      addHeading("Age and country"),
      {
        name: "the fields",
        mockup: { css: ".ph-owncol > div:has(button[aria-expanded])" },
        app: { css: ".nt-rows" },
      },
      {
        name: "Continue",
        mockup: { role: "button", name: "Continue" },
        app: { role: "button", name: "Continue" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "add-ages",
    draw: adding({ step: "age", draft: COMET }),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Age Choose" })),
    regions: [
      ...addCard("Add a learner · 2 of 3"),
      {
        name: "the ages",
        mockup: { role: "listbox", name: "Age in years" },
        app: { role: "dialog", name: "Age in years" },
        differs: { what: ["x", "y", "height"], by: AVATARS_HUNG },
      },
    ],
  },
  {
    state: "add-consent",
    draw: adding({ step: "consent", draft: { ...COMET, age: 8 } }),
    settle: () => screen.findByText(PARENT_GIST),
    regions: [
      ...addCard("Add a learner · 3 of 3"),
      addHeading("A parent’s consent"),
      {
        name: "the gist",
        mockup: { role: "region", name: "The gist of the parent’s consent" },
        app: { role: "region", name: "The gist of the parent’s consent" },
      },
      {
        name: "the owner's mark",
        mockup: { role: "checkbox", name: "I am Comet’s parent or legal guardian and I agree" },
        app: { css: ".nt-add-mark" },
      },
      {
        name: "Create the profile",
        mockup: { role: "button", name: "Create the profile" },
        app: { role: "button", name: "Create the profile" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "add-consent-ticked",
    draw: adding({ step: "consent", draft: { ...COMET, age: 8 }, mark: true }),
    settle: () => screen.findByText(PARENT_GIST),
    regions: [
      ...addCard("Add a learner · 3 of 3"),
      {
        name: "Create the profile",
        mockup: { role: "button", name: "Create the profile" },
        app: { role: "button", name: "Create the profile" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  ...DEVICES.flatMap((device): Compared[] => {
    const locked = `Choose a profile. Yours opens with the PIN while children learn on this ${deviceName(device)}.`;
    return [
      {
        state: "who-1",
        devices: [device],
        draw: whoWith(1),
        regions: [...whoChildren(device, locked, WHO_LOCKED), ...addCardOn(device)],
      },
      {
        state: "who-pin",
        devices: [device],
        draw: whoPin(PIN_OWNER),
        regions: pinCard(
          `Your profile opens with the grown-ups’ PIN while children learn on this ${deviceName(device)}.`,
          PIN_OWNER,
        ),
      },
      {
        state: "who-2",
        devices: [device],
        draw: whoWith(2),
        regions: [...whoChildren(device, locked, WHO_LOCKED), ...addCardOn(device)],
      },
    ];
  }),
  {
    state: "who-add-pin",
    draw: whoPin("To add a learner"),
    regions: pinCard("To add a learner.", "To add a learner"),
  },
  ...(
    [
      ["who-pin-new", false, "Set a new PIN"],
      ["who-pin-first", true, "Set a PIN for grown-ups"],
    ] as const
  ).map(
    ([state, first, heading]): Compared => ({
      state,
      draw: () => newPin(first),
      regions: [
        ...addCard("A new PIN").filter((region) => region.name !== "the step"),
        {
          // "A new PIN" is in the heading too: the bar's step by its place.
          name: "the step",
          mockup: { css: ".ph-owncol header > span:last-of-type" },
          app: { css: ".nt-add-bar > .nt-add-step" },
          followsText: "centre",
        },
        addHeading(heading),
        ...ADD_KEYS,
      ],
    }),
  ),
  {
    state: "add-teen",
    draw: adding({
      step: "teen",
      teen: { pseudonym: "Pebble", avatar: "star", country: "US" },
    }),
    regions: [
      ...addCard("Add a learner"),
      addHeading("Pebble agrees in their profile"),
      {
        name: "the avatar",
        mockup: { css: ".ph-owncol > span" },
        app: { css: ".nt-avatar-profile" },
      },
      {
        name: "Done",
        mockup: { role: "button", name: "Done" },
        app: { role: "button", name: "Done" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "who-3",
      devices: [device],
      draw: whoWith(3),
      regions: [
        ...whoChildren(
          device,
          "3 of 3 children. To add another, delete a profile in Settings.",
          "3 of 3 children. To add another, delete a profile in Settings",
        ),
        {
          name: "Pebble's profile",
          mockup: { css: ".ph-prow > button.pf:nth-of-type(4)" },
          app: { css: ".nt-learners > li:nth-child(4)" },
          ...(device === "phone" ? { differs: { what: ["y"], by: ROW_FOLLOWS } } : {}),
        },
      ],
    }),
  ),
];

/** The counts of a module's skills: the five states, then the marks. */
function counts(states: readonly number[]): SkillCounts {
  const [mastered = 0, review = 0, progress = 0, ready = 0, locked = 0] = states;
  return {
    mastered,
    "time-to-review": review,
    "in-progress": progress,
    "ready-to-start": ready,
    locked,
    "needs-tutor": 0,
    "no-tasks": 0,
    "not-assessed": 0,
  };
}

const OLYMPIAD = "example/number-puzzles";

/**
 * The states of the mockup's skills by their letters: mastered, review, in progress, start, locked,
 * and no tasks for the profile while its tasks need the tutor.
 */
const STATUS: Record<string, SkillStatus> = {
  m: "mastered",
  r: "time-to-review",
  p: "in-progress",
  s: "ready-to-start",
  l: "locked",
  n: "needs-tutor",
};

/** The mockup's skills of olympiad maths, tier by tier, each `title:state`. */
const OLYMPIAD_TIERS: readonly (readonly [string, string])[] = [
  [
    "Tier 1 · Basics",
    "Counting on:m|Even and odd:m|Perimeter:m|Comparing numbers:m|Shapes and sides:m|Measuring length:m|Clocks:m|Coins and change:r|Left and right:m|Simple sequences:m|Counting figures:m|Adding in your head:m",
  ],
  [
    "Tier 2 · Patterns",
    "Number patterns:r|Days and cycles:p|Areas of shapes:r|Arithmetic tricks:m|Parity:m|Ordering:m|Enumeration:p|Gaps and boundaries:s|Cubes and paper:s|Symmetry:p|Matchstick puzzles:s|Calendar and age:p",
  ],
  [
    "Tier 3 · Reasoning",
    "Sums of rows:p|Unknowns by balance:s|Pigeonhole principle:l|Knights and liars:l|Grid figures:l|Parts and shares:s|Logic puzzles:p|Overlapping groups:s|Working backwards:s|Motion problems:s|Divisibility:s",
  ],
  [
    "Tier 4 · Olympiad",
    "Staircases:l|Weighing and pouring:l|Winning strategies:l|Percentages:l|Ratios and sharing:l|Remainders and cycles:l|Invariants:l|Colouring arguments:l|Handshakes:l|Extreme principle:l",
  ],
];

/** A module's choice of a task skill, from its tiers: the first three to suggest, as app picks them. */
function picksOf(moduleId: string, tiers: readonly (readonly [string, string])[]): SkillPicks {
  const grouped = tiers.map(([name, list]) => ({
    name,
    skills: list.split("|").map((each): SkillPick => {
      const [title = "", state = "s"] = each.split(":");
      const id = title.toLowerCase().replaceAll(" ", "-");
      return {
        skill: `${moduleId}/skill/${id}`,
        title,
        status: STATUS[state] ?? "ready-to-start",
        ...(state === "n" ? { noTasks: "needs-tutor" as const } : {}),
      };
    }),
  }));
  const all = grouped.flatMap((tier) => tier.skills);
  const order: readonly SkillStatus[] = ["time-to-review", "in-progress", "ready-to-start"];
  return {
    suggested: order.flatMap((state) => all.filter((each) => each.status === state)).slice(0, 3),
    tiers: grouped,
  };
}

/**
 * A skill's tasks as the mockup's demo has them: a pool of 5 to 9 by the skill's name, all of it
 * done once the skill is mastered or to review, some of it in progress, none before; a skill with no
 * tasks for the profile has no pool.
 */
function tasksOf(title: string, status: SkillStatus): TasksDone | undefined {
  if (status === "needs-tutor") return undefined;
  const n = [...title].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  const all = 5 + (n % 5);
  if (status === "mastered" || status === "time-to-review") return { done: all, all };
  return { done: status === "in-progress" ? 1 + (n % (all - 2)) : 0, all };
}

/** A module's cells by tier, from its tiers, each named as the mockup names it, without its number. */
function dotsFrom(tiers: readonly (readonly [string, string])[]): DotTier[] {
  return tiers.map(([name, list], i) => ({
    tier: i + 1,
    name: name.replace(/^Tier \d+ · /, ""),
    dots: list.split("|").map((each) => {
      const [title = "", state = "s"] = each.split(":");
      const status = STATUS[state] ?? "ready-to-start";
      const tasks = tasksOf(title, status);
      return { title, status, ...(tasks === undefined ? {} : { tasks }) };
    }),
  }));
}

/**
 * A module's pool from its tiers, as the mockup's demo counts it for the ring of its tasks: each
 * skill's by its local ID, and the module's the sum of them — the demo's skills share no task.
 */
function poolFrom(tiers: readonly (readonly [string, string])[]): {
  readonly tasks: TasksDone;
  readonly skillTasks: ReadonlyMap<string, TasksDone>;
} {
  const skillTasks = new Map<string, TasksDone>();
  for (const [, list] of tiers) {
    for (const each of list.split("|")) {
      const [title = "", state = "s"] = each.split(":");
      const tasks = tasksOf(title, STATUS[state] ?? "ready-to-start");
      if (tasks !== undefined) skillTasks.set(title.toLowerCase().replaceAll(" ", "-"), tasks);
    }
  }
  const pools = [...skillTasks.values()];
  const sum = (key: keyof TasksDone) => pools.reduce((total, each) => total + each[key], 0);
  return { tasks: { done: sum("done"), all: sum("all") }, skillTasks };
}

/**
 * Olympiad maths as Juniper has it, whose age category the deployment admits no AI for: Enumeration,
 * whose tasks the tutor alone reads, has no tasks for her, and the skills built on it are ready to
 * start.
 */
const NO_TASKS_TIERS = OLYMPIAD_TIERS.map(
  ([name, list]) =>
    [
      name,
      list
        .replace("Enumeration:p", "Enumeration:n")
        .replace(/(Pigeonhole principle|Knights and liars|Grid figures):l/g, "$1:s"),
    ] as const,
);

/** A square of a lesson of olympiad maths: its ID as the mockup's list names it, its state, tier and steps. */
function square(
  title: string,
  state: LessonSquare["state"],
  tier: number,
  steps: number,
  step = 1,
): LessonSquare {
  const lesson = `${OLYMPIAD}/lesson/${title.toLowerCase().replaceAll(" ", "-")}`;
  return { lesson, title, state, tier, step, steps };
}

/**
 * The mockup's module of the first slice: the states of its skills, the lesson its tile names, and
 * a square for each of its lessons in the mockup's list, by the tier of its skill map.
 */
const MODULES: readonly ModuleCard[] = [
  {
    moduleId: OLYMPIAD,
    title: "Olympiad maths 1–6",
    skills: counts([14, 3, 6, 9, 13]),
    picks: picksOf(OLYMPIAD, OLYMPIAD_TIERS),
    skillDots: dotsFrom(OLYMPIAD_TIERS),
    ...poolFrom(OLYMPIAD_TIERS),
    lesson: {
      lesson: `${OLYMPIAD}/lesson/number-patterns`,
      title: "Number patterns",
      step: 2,
      steps: 4,
      open: true,
      passed: 3,
      lessons: 8,
      squares: [
        square("Counting on", "passed", 1, 3),
        square("Even and odd", "passed", 1, 3),
        square("Clocks", "passed", 1, 4),
        square("Number patterns", "begun", 2, 4, 2),
        square("Days and cycles", "new", 2, 4),
        square("Areas of shapes", "new", 2, 3),
        square("Sums of rows", "new", 3, 5),
        square("Pigeonhole principle", "new", 4, 4),
      ],
    },
  },
].map((card, i) => ({
  ...card,
  digest: `sha256:${String(i + 1).repeat(64)}`,
  language: "en",
  languages: { explanation: "en", translations: ["ru"] },
}));

/** A lesson of the mockup's list: its title, its state, its steps, its group and its technique. */
function listed(title: string, state: LessonState, steps: number, group: number, technique = "") {
  return {
    lesson: `${OLYMPIAD}/lesson/${title.toLowerCase().replaceAll(" ", "-")}`,
    title,
    steps,
    group,
    state,
    technique,
    // The lesson begun goes on at its second step, as the tile on Home has it.
    endedSegments: state === LessonState.OPEN ? [1] : [],
  };
}

/** The mockup's lessons of olympiad maths, in the author's order, and the one Home's tile names. */
const OLYMPIAD_LESSONS = create(ListLessonsResponseSchema, {
  lessons: [
    listed("Counting on", LessonState.PASSED, 3, 0, "point-say"),
    listed("Even and odd", LessonState.PASSED, 3, 0, "pair-up"),
    listed("Clocks", LessonState.PASSED, 4, 0, "count-hops"),
    listed("Number patterns", LessonState.OPEN, 4, 1),
    listed("Days and cycles", LessonState.NEW, 4, 2),
    listed("Areas of shapes", LessonState.NEW, 3, 2),
    listed("Sums of rows", LessonState.NEW, 5, 3),
    listed("Pigeonhole principle", LessonState.NEW, 4, 4),
  ],
  tileLesson: `${OLYMPIAD}/lesson/number-patterns`,
});

/** api of the lessons' page and the lesson's end: the frame's, olympiad maths connected, its lessons. */
const LESSONS_API = routedApi((router) => {
  legalRoutes(router);
  router.service(LearningService, { listLessons: () => OLYMPIAD_LESSONS });
  router.service(ModuleService, {
    listConnectedModules: () => ({
      modules: [{ moduleId: OLYMPIAD, packageDigest: `sha256:${"1".repeat(64)}` }],
    }),
  });
});

/** A technique of the mockup's box, its picture of the mockup's proportions. */
function boxed(title: string, description: string, width: number, height: number) {
  return { title, description, picture: { picture: `${title}.png`, alt: title, width, height } };
}

/** The mockup's techniques of the three lessons passed. */
const OLYMPIAD_TECHNIQUES = {
  techniques: {
    "point-say": boxed(
      "Point and say",
      "Touch each thing in turn with a finger and say it aloud. It helps with every first try.",
      380,
      124,
    ),
    "pair-up": boxed(
      "Pair them up",
      "Join the things two by two. If one is left alone, there is an odd number of them.",
      350,
      112,
    ),
    "count-hops": boxed(
      "Count the hops",
      "Hop from one number to the next and count the hops, not the number you start on.",
      350,
      112,
    ),
  },
};

/**
 * The package of olympiad maths on the device: its manifest and its techniques; the files of their
 * pictures do not come, each its grey shape.
 */
const OLYMPIAD_PACKAGE = {
  views: {
    get: async (_digest: string, kind: string) =>
      kind === "manifest"
        ? {
            view: {
              module_format_version: "0.6",
              id: OLYMPIAD,
              version: "1.0.0",
              title: "Olympiad maths 1–6",
              languages: { explanation: "en" },
            },
          }
        : kind === "techniques"
          ? { view: OLYMPIAD_TECHNIQUES }
          : undefined,
  },
  files: { media: () => () => Promise.reject(new Error("no files")) },
} as unknown as Packages;

/** api by the routing transport: nothing is asked of it until a press. */
const QUIET = routedApi(() => {});

/** The learner of the mockup, Sam, the owner: an adult, with an avatar of the set. */
const SAM = {
  learner: create(ProfileSchema, {
    profileId: "p1",
    owner: true,
    pseudonym: "Sam",
    avatar: "wave",
    ageCategory: "adult",
  }),
  switchLearner: () => {},
  signOut: () => {},
  openLegal: () => {},
  onSaved: () => {},
  onFailed: () => {},
};

/**
 * The board's seven ends of goals, `cogEnds`, the newest first: Numbers reached; Creativity with
 * nothing left to do; Numbers set and removed three times in one evening, the ends its line folds;
 * Logic removed; and Space's month over, of a goal set on 24 October. Each at its moment of the
 * device's time zone, so that the day and time the bell shows are the mockup's in any of them.
 */
const GOAL_ENDS: readonly GoalEnd[] = [
  ["numbers", GoalEndReason.REACHED, "2026-11-30T16:05"],
  ["creativity", GoalEndReason.NOTHING_LEFT, "2026-11-29T09:12"],
  ["numbers", GoalEndReason.REMOVED, "2026-11-27T18:42"],
  ["numbers", GoalEndReason.REMOVED, "2026-11-27T18:40"],
  ["numbers", GoalEndReason.REMOVED, "2026-11-27T18:31"],
  ["logic", GoalEndReason.REMOVED, "2026-11-27T18:20"],
  ["space", GoalEndReason.MONTH_OVER, "2026-11-24T11:30"],
].map(([area, reason, at]) =>
  create(GoalEndSchema, {
    area: area as string,
    reason: reason as GoalEndReason,
    endedAt: timestampFromDate(new Date(`${at}:00`)),
  }),
);

/** Sam, whose goals ended so. */
function samEnded(ends: readonly GoalEnd[]): Learner {
  return { ...SAM, learner: create(ProfileSchema, { ...SAM.learner, goalEnds: [...ends] }) };
}

/** A card or a bar, whose words are its own regions': the size of its own text is not drawn. */
const NO_TEXT = "no text of its own: the body's 14 px";

/** The accent as the words of a link or a row on the pop-over's glass (the README's «Contrast»). */
const ACCENT_TEXT = [{ property: "colour", mockup: "#0071e3", app: "#0066cc" }] as const;

/** The tutor's panel: 344 at the right of the iPad, a sheet over the lower half of the phone. */
const PANEL: Region = {
  name: "Thetutor's panel",
  mockup: { css: ".ph-tutor" },
  app: { css: "aside.nt-tutor-panel" },
  differs: { what: ["font-size"], by: NO_TEXT },
};

/** The panel's head: the tutor's sign and name, the quota's line, the speaker. */
const PANEL_HEAD: Region = {
  name: "the panel's head",
  mockup: { css: ".ph-tuthead" },
  app: { css: ".nt-tutor-head" },
  differs: { what: ["font-size"], by: NO_TEXT },
};

/**
 * A button of the tutor's foot and of the line marker's pop-over by its words: the mockup, and app
 * where one gives way to another, lay them over the unseen words of the wider of the two.
 */
const wordsOver = (words: string) => `button:has(span > span:first-child:text-is("${words}"))`;

/** Hint at the panel's foot. */
const HINT_ACT: Region = {
  name: "Hint, at the panel's foot",
  mockup: { css: `.ph-tutor ${wordsOver("Hint")}` },
  app: { css: '.nt-tutor-acts button:text-is("Hint")' },
  followsText: "start",
  contrast: ACCENT_TEXT,
};

/** "Explain differently" beside it, once a rung is said. */
const EXPLAIN_ACT: Region = {
  name: "Explain differently",
  mockup: { css: `.ph-tutor ${wordsOver("Explain differently")}` },
  app: {
    css: `.nt-tutor-acts ${wordsOver("Explain differently")}`,
  },
  followsText: "start",
  contrast: ACCENT_TEXT,
};

/** "Report a problem" under the tutor's newest words. */
const REPORT_OPEN: Region = {
  name: "Report a problem",
  mockup: { css: '.ph-tutor button:text-is("Report a problem") >> nth=-1' },
  app: { css: "button.nt-report-open" },
  followsText: "start",
};

/** The phone's grabber, at the top of the sheet. */
const GRABBER: Region = {
  name: "the grabber",
  mockup: { css: ".ph-grab" },
  app: { css: ".nt-tutor-grab" },
  differs: {
    what: ["colour", "radius", "font-size", "font-weight"],
    by: "app's grabber shows the icon of what it does, Full screen or Half screen, of the closed list of buttons without a caption, where the mockup draws a bar",
  },
};

/**
 * Why the panel's foot, and what scrolls above it, stand lower on a task of a module: the mockup's
 * question field is under the foot on every screen, where app has it on a task from paper alone.
 */
const NO_FIELD = "the mockup's question field under the foot, app's on a task from paper alone";

/** The regions the question field's room moves: the foot's buttons and the report under the words. */
const OVER_FIELD = new Set([HINT_ACT.name, EXPLAIN_ACT.name, REPORT_OPEN.name]);

/**
 * The panel's regions on a task of a module: the grabber on a phone, and Hint at the foot on a phone
 * alone, since from 600 px the row's Hint stands beside the open panel on both sides.
 */
function panelOf(device: Device, ...regions: readonly Region[]): readonly Region[] {
  const phone = device === "phone";
  return [
    PANEL,
    ...regions
      .filter((region) => phone || region !== HINT_ACT)
      .map((region) => (OVER_FIELD.has(region.name) ? differing(region, ["y"], NO_FIELD) : region)),
    ...(phone ? [GRABBER] : []),
  ];
}

/**
 * The verdict's card above the row: the foot's own, not one its room of the cards measures, laid
 * out unseen.
 */
const VERDICT_CARD = ".nt-task-foot > .nt-card-verdict";

/** The verdict's card, 460 wide above the row. */
function card(why?: string): Region {
  return {
    name: "the verdict's card",
    mockup: { css: ".ph-verdict" },
    app: { css: VERDICT_CARD },
    differs:
      why === undefined
        ? { what: ["font-size"], by: NO_TEXT }
        : { what: ["x", "y", "height", "font-size"], by: `${why}; ${NO_TEXT}` },
  };
}

/** The card's title, as its words follow. */
const CARD_TITLE: Region = {
  name: "the card's title",
  mockup: { css: ".ph-vtext > span:first-child" },
  app: { css: `${VERDICT_CARD} .nt-card-title` },
  followsText: "start",
};

/** A screen in the frame of the row of places, as App lays it, for the learner Sam; its bell tells of the policy's next version. */
function framed(
  place: Place,
  child: ReactNode,
  api: Api = LEGAL_API,
  learner: Learner = SAM,
  language: Language = "en",
) {
  return inLanguage(
    <ApiProvider value={api}>
      <LearnerProvider value={learner}>
        <div className="nt-shell">
          <ShellBar place={place} />
          {child}
        </div>
      </LearnerProvider>
    </ApiProvider>,
    language,
  );
}

/**
 * Home with the mockup's module, a fifth of today's tutor time used in the ring of its frame;
 * "Solving history" stands for its pop-over, which reads the device's pages: its button and the mockup's two pages on its corner.
 */
function home() {
  return framed("home", <OwnHome />);
}

/** Juniper's Home, where olympiad maths has a skill with no tasks for her. */
function homeNoTasks() {
  return framed(
    "home",
    <OwnHome
      modules={MODULES.map((card, i) =>
        i === 0
          ? {
              ...card,
              skills: { ...counts([14, 3, 5, 12, 10]), "needs-tutor": 1 },
              picks: picksOf(OLYMPIAD, NO_TASKS_TIERS),
              skillDots: dotsFrom(NO_TASKS_TIERS),
              ...poolFrom(NO_TASKS_TIERS),
            }
          : card,
      )}
    />,
  );
}

/** A tap on the cell of a skill of a module's card on Home, which opens the skill's hint and keeps it. */
function hintOf(skill: string, state: string) {
  return async () => {
    const at = MODULES.findIndex((card) =>
      card.skillDots?.some((tier) => tier.dots.some((dot) => dot.title === skill)),
    );
    const cells = screen.getAllByRole("button", { name: /^All the skills: / })[at] as HTMLElement;
    const n = (MODULES[at]?.skillDots ?? [])
      .flatMap((tier) => tier.dots)
      .findIndex((dot) => dot.title === skill);
    // The pointer a state before left may stand on another skill's cell, whose hint, a pop-over
    // opened by hovering, would take the click: it leaves for a heading, and that hint closes.
    await userEvent.hover(screen.getByRole("heading", { name: "Tasks from my paper" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(cells.querySelector(`i[data-n="${n}"]`) as HTMLElement);
    await screen.findByRole("dialog", { name: `${skill}, ${state}` });
    // The focus in the hint scrolls nothing, and the mockup's page stays at its top.
    window.scrollTo(0, 0);
  };
}

/**
 * A skill's hint, open from its cell on a module's card: beside the cell on the iPad, the sheet on a
 * phone; its head, and `more` of its state's line, the row of its tasks done and their bar.
 */
function hintRegions(
  skill: string,
  state: string,
  more: readonly ("line" | "count")[] = [],
): readonly Region[] {
  return [
    {
      name: "the skill's hint",
      mockup: { css: `div.nt-skill-hint[aria-label="${skill}, ${state}"]` },
      app: { role: "dialog", name: `${skill}, ${state}` },
      differs: { what: ["background", "border", "font-size"], by: `${OVER_INERT}; ${NO_TEXT}` },
    },
    {
      name: "the cell of its state",
      mockup: { css: ".nt-skill-hint .nt-hint-head .nt-cell" },
      app: { css: ".nt-skill-hint .nt-hint-head .nt-cell" },
    },
    {
      name: "the skill's title",
      mockup: { css: ".nt-hint-head b" },
      app: { css: ".nt-hint-title" },
      followsText: "start",
    },
    {
      name: "its state's word",
      mockup: { css: ".nt-hint-head b + span" },
      app: { css: ".nt-hint-state" },
      followsText: "start",
    },
    ...(more.includes("line")
      ? ([
          {
            name: "the state's line",
            mockup: { css: ".nt-hint-line" },
            app: { css: ".nt-hint-line" },
            differs: { what: ["background"], by: GLASS_SEES_THROUGH },
          },
        ] satisfies Region[])
      : []),
    ...(more.includes("count")
      ? ([
          {
            name: "Tasks done",
            mockup: { css: ".nt-hint-count span" },
            app: { css: ".nt-hint-count span" },
            followsText: "start",
          },
          {
            name: "how many of how many",
            mockup: { css: ".nt-hint-count b" },
            app: { css: ".nt-hint-done" },
            followsText: "end",
          },
          {
            name: "the bar of the tasks done",
            mockup: { css: ".nt-hint-bar" },
            app: { css: ".nt-hint-bar" },
          },
          {
            name: "its share done",
            mockup: { css: ".nt-hint-bar i" },
            app: { css: ".nt-hint-fill" },
          },
        ] satisfies Region[])
      : []),
  ];
}

/** Home whose modules keep the task skill chosen on them, as MySubjects has api keep it. */
function OwnHome({ modules = MODULES }: { readonly modules?: readonly ModuleCard[] }) {
  const [cards, setCards] = useState(modules);
  return (
    <HomeScreen
      connected={cards}
      onTaskSkill={(card, skill) =>
        setCards((all) =>
          all.map((each) =>
            each.moduleId === card.moduleId ? { ...each, taskSkill: skill } : each,
          ),
        )
      }
      onFile={() => {}}
      pages={
        <IconButton
          value="solving-history"
          className="nt-paper-pages"
          mark={
            <span className="nt-paper-count" aria-hidden="true">
              2
            </span>
          }
        />
      }
    />
  );
}

/** The lessons of olympiad maths, from the row of its lesson on Home. */
function lessonsPage() {
  return framed(
    "home",
    <PackagesProvider value={OLYMPIAD_PACKAGE}>
      <LessonsRoute route={lessonsRoute(OLYMPIAD)} profileId="p1" />
    </PackagesProvider>,
    LESSONS_API,
  );
}

/** The row of places from 600, the tab bar on a phone, and the pills at the right: Home's frame. */
function frameOf(device: Device): readonly Region[] {
  return [
    {
      name: device === "ipad" ? "the row of places" : "the tab bar",
      mockup: { css: "nav.nt-nav" },
      app: { css: "nav.nt-nav" },
      differs: { what: ["font-size"], by: NO_TEXT },
    },
    {
      name: "Home, the place shown",
      mockup: { css: 'nav button[aria-current="page"]' },
      app: { css: 'nav a[aria-current="page"]' },
    },
    {
      name: "the cognitive map",
      mockup: { css: "nav button:has-text('Cognitive map')" },
      app: { css: "nav a:has-text('Cognitive map')" },
    },
    {
      name: "the tutor, shut",
      mockup: { css: '.nt-top-pills button[aria-disabled="true"]' },
      app: { css: '.nt-top-pills button[aria-disabled="true"]' },
      differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
    },
    {
      name: "the pills at the right",
      mockup: { css: ".nt-top-pills" },
      app: { css: ".nt-top-pills" },
      followsText: "end",
      differs: { what: ["font-size"], by: NO_TEXT },
    },
    PILL,
  ];
}

/** The first module's two tiles: its lesson, with Continue, and its tasks, with Solve. */
const TILES: readonly Region[] = [
  {
    name: "the tile of its lesson",
    mockup: { css: '.nt-subject:first-child .nt-mode[data-mode="lesson"]' },
    app: { css: '.nt-subject:first-child .nt-way[data-mode="lesson"]' },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the lesson's title",
    mockup: { css: '.nt-subject:first-child [data-mode="lesson"] .nt-mode-title' },
    app: { css: '.nt-subject:first-child [data-mode="lesson"] .nt-way-title' },
    followsText: "start",
  },
  {
    name: "Continue",
    mockup: { css: '.nt-subject:first-child [data-mode="lesson"] .nt-mode-go' },
    app: { css: '.nt-subject:first-child [data-mode="lesson"] .nt-way-go' },
  },
  {
    name: "the tile of its tasks",
    mockup: { css: '.nt-subject:first-child .nt-mode[data-mode="tasks"]' },
    app: { css: '.nt-subject:first-child .nt-way[data-mode="tasks"]' },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the row of the task skill",
    mockup: { css: '.nt-subject:first-child [data-mode="tasks"] button.nt-mode-row' },
    app: { css: '.nt-subject:first-child [data-mode="tasks"] button.nt-way-row' },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "Solve",
    mockup: { css: '.nt-subject:first-child [data-mode="tasks"] .nt-mode-go' },
    app: { css: '.nt-subject:first-child [data-mode="tasks"] .nt-way-go' },
  },
];

const HOME: readonly Region[] = [
  {
    name: "the heading",
    mockup: { css: "h1" },
    app: { role: "heading", name: "Home" },
    followsText: "start",
  },
  {
    name: "A task from my paper",
    mockup: { css: ".nt-paper" },
    app: { css: ".nt-paper" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "From a file",
    mockup: { css: "button.nt-paper-file" },
    app: { css: "button.nt-paper-file" },
  },
  {
    name: "the first module",
    mockup: { css: ".nt-subject:first-child" },
    app: { css: ".nt-subject:first-child" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "its squares",
    mockup: { css: ".nt-subject:first-child .nt-cells" },
    app: { css: ".nt-subject:first-child .nt-cells" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  ...TILES,
];

/** The profile's pill, whose width follows the pseudonym; on a phone its avatar alone. */
const PILL: Region = {
  name: "the profile's pill",
  mockup: { role: "button", name: "Sam, profile menu" },
  app: { role: "button", name: "Sam, profile menu" },
  followsText: "end",
};

/**
 * Why a colour of a pop-over is read lighter: it is a modal dialog, which makes what it stands on
 * inert, out of the reading's reach, so its glass is read over white.
 */
const OVER_INERT = "a modal dialog, over nothing the reading takes";

/** A pop-over of the frame, by its name on either side. */
function popOver(name: string, mockup: string, app = mockup): Region {
  return {
    name,
    mockup: { css: `div.nt-pop[aria-label="${mockup}"]` },
    app: { role: "dialog", name: app },
    differs: { what: ["background", "border", "font-size"], by: `${OVER_INERT}; ${NO_TEXT}` },
  };
}

/**
 * Why which tasks to solve stands elsewhere on the iPad: with no room under its tile in the window,
 * app's modal dialog stands from the window's top and hangs from the tile's start, as each of its
 * pop-overs; the mockup's hangs under the tile, at its end, past the window's edge.
 */
const PICK_PLACED = "a modal dialog kept in the window, hung from its tile's start";

/** Which tasks to solve, open from the first module's tile: the tutor's choice and the skills. */
const PICK: readonly Region[] = [
  {
    name: "which tasks to solve",
    mockup: { css: 'div.nt-pop.nt-pick[aria-label="Which tasks to solve?"]' },
    app: { role: "dialog", name: "Which tasks to solve?" },
    differs: { what: ["background", "border", "font-size"], by: `${OVER_INERT}; ${NO_TEXT}` },
  },
  {
    name: "its title",
    mockup: { css: ".nt-pick-title" },
    app: { css: ".nt-pick-title" },
    followsText: "start",
  },
  {
    name: "the tutor chooses",
    mockup: { css: "button.nt-pick-ai" },
    app: { css: "button.nt-pick-ai" },
    differs: { what: ["background"], by: OVER_INERT },
  },
  {
    name: "a skill suggested",
    mockup: { css: ".nt-pick-group:first-of-type button.nt-pick-chip:first-child" },
    app: { css: ".nt-pick-group:first-of-type button.nt-pick-chip:first-child" },
    differs: { what: ["background"], by: OVER_INERT },
  },
];

/** In which tasks to solve, a skill with no tasks for the profile: its chip shut, and why under its tier. */
const PICK_NO_TASKS: readonly Region[] = [
  {
    name: "the skill with no tasks, shut",
    mockup: { css: 'button.nt-pick-chip[aria-label^="Enumeration,"]' },
    app: { css: 'button.nt-pick-chip[aria-label^="Enumeration,"]' },
    differs: { what: ["background"], by: OVER_INERT },
  },
  {
    name: "why, under its tier",
    mockup: { css: ".nt-pick-why" },
    app: { css: ".nt-pick-why" },
    followsText: "start",
  },
];

/** Why a small button is taller than the mockup's: app gives every button a target of 44. */
const TARGET_44 =
  "a target of 44 px, as every button of app's, its pill drawn inside a transparent edge where the mockup's button is smaller";

/** The lessons of a module: Home back, Techniques, the heading, the module, and the rows of its groups. */
const LESSONS: readonly Region[] = [
  {
    name: "Home, back",
    mockup: { css: 'main button:text-is("Home")' },
    app: { css: "button.nt-back-link" },
    followsText: "start",
  },
  {
    name: "Techniques",
    mockup: { css: 'button[aria-label^="Techniques:"]' },
    app: { css: "button.nt-box-open" },
    followsText: "end",
    differs: { what: ["height", "y", "radius"], by: TARGET_44 },
  },
  {
    name: "the heading",
    mockup: { css: 'h1:text-is("Lessons of the module")' },
    app: { role: "heading", name: "Lessons of the module" },
    followsText: "start",
  },
  {
    name: "the module",
    mockup: { css: "main h1 + span" },
    app: { css: "p.nt-lessons-module" },
    followsText: "start",
  },
  {
    name: "the first group",
    mockup: { css: "main section:first-of-type" },
    app: { css: "section.nt-lessons-group:first-of-type" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the lesson begun",
    mockup: { css: 'button[aria-label^="Number patterns"]' },
    app: { css: 'button.nt-lessons-row:has(.nt-lessons-sub[data-state="begun"])' },
  },
  {
    name: "the last lesson",
    mockup: { css: 'button[aria-label^="Pigeonhole principle"]' },
    app: { css: "section.nt-lessons-group:last-of-type button.nt-lessons-row" },
  },
];

/** The module's box from Techniques: its frame, its heading and the first technique. */
const LESSONS_BOX: readonly Region[] = [
  {
    name: "the box",
    mockup: { role: "dialog", name: "Techniques" },
    app: { role: "dialog", name: "Techniques" },
  },
  {
    name: "the box's heading",
    mockup: { css: '[role="dialog"][aria-label="Techniques"] span:text-is("Techniques")' },
    app: { css: "dialog .nt-pop-walk-title" },
    followsText: "start",
  },
  {
    name: "the first technique",
    mockup: {
      css: '[role="dialog"][aria-label="Techniques"] > div:has(> div[role="img"]) >> nth=0',
    },
    app: { css: ".nt-box-technique >> nth=0" },
  },
];

/**
 * Why Help stands taller than the mockup: its first item says that the AI checks a task from
 * paper and a program the rest, a line the mockup has not taken yet.
 */
const AI_CHECKS = "the line that the AI checks a task from paper, which the mockup has not";

/** Why the text under a child's "If something makes you sad or scared" stands lower than the mockup's. */
const TWO_LINES =
  "its heading of two lines keeps their height, where the mockup's row of the button does not grow";

/** Help's way to the page on the tutor, for every learner. */
const SAFELY: Region = {
  name: "How to use the AI tutor safely",
  mockup: { role: "button", name: "How to use the AI tutor safely" },
  app: { role: "button", name: "How to use the AI tutor safely" },
  followsText: "start",
  differs: { what: ["background", "y"], by: `${OVER_INERT}; ${AI_CHECKS}` },
};

/** The adult's Help in the profile's menu, in its rows' place, with the way back to them. */
const HELP: readonly Region[] = [
  PILL,
  {
    ...popOver("the profile's menu on Help", "Help", "Profile menu"),
    differs: {
      what: ["background", "border", "font-size", "height"],
      by: `${OVER_INERT}; ${NO_TEXT}; ${AI_CHECKS}`,
    },
  },
  {
    name: "back to the menu",
    mockup: { role: "button", name: "Profile" },
    app: { role: "button", name: "Profile" },
    followsText: "start",
    differs: { what: ["background"], by: OVER_INERT },
  },
  {
    name: "The tutor is an AI",
    mockup: { css: 'div.nt-pop span:text-is("The tutor is an AI")' },
    app: { css: ".nt-help-item:first-of-type > b" },
    followsText: "start",
    differs: { what: ["background", "y"], by: `${OVER_INERT}; ${AI_CHECKS}` },
  },
  SAFELY,
  {
    name: "Privacy Policy",
    mockup: { role: "button", name: "Privacy Policy" },
    app: { role: "button", name: "Privacy Policy" },
    followsText: "start",
    differs: { what: ["background"], by: OVER_INERT },
  },
];

/**
 * Why a row of the phone's sheet is of another white: the mockup's sheet is white at 0.98 and shows
 * what lies under it, where app's card of what comes next stands taller, its way to what comes
 * next at its foot.
 */
const SHEET_SEES_THROUGH = "the mockup's sheet at 0.98 shows Home under it, of other heights";

/** The profile's menu, open: who is learning, Switch learner, Settings, Help and Sign out. */
const MENU: readonly Region[] = [
  PILL,
  popOver("the profile's menu", "Profile", "Profile menu"),
  ...["Switch learner", "Settings", "Help", "Sign out"].map(
    (name): Region => ({
      name,
      mockup: { role: "button", name },
      app: { role: "button", name },
      differs: { what: ["background"], by: SHEET_SEES_THROUGH },
    }),
  ),
];

/** Pebble's Home, once they gave their own consent, Settings behind the PIN; their works kept or not. */
function teenHome(workStorage = false) {
  return framed("home", <OwnHome />, LEGAL_API, {
    ...SAM,
    learner: { ...pebble(ConsentNeed.NONE), workStorage },
    settingsLocked: true,
    askKeeping: () => {},
  });
}

/** Comet, the mockup's child under 13, whose consent a parent gave. */
const COMET_CHILD = create(ProfileSchema, {
  profileId: "c1",
  pseudonym: "Comet",
  avatar: "rocket",
  ageCategory: "under_13",
  country: "US",
  consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.NONE },
});

/** Comet chosen, Settings behind the PIN. */
const COMET_LEARNER: Learner = { ...SAM, learner: COMET_CHILD, settingsLocked: true };

/** Comet's Home. */
function childHome() {
  return framed("home", <OwnHome />, LEGAL_API, COMET_LEARNER);
}

/** A device with a voice for each language of the screens, as the mockup's: no line on its lack. */
const VOICED = fakeSpeech([voice("English", "en-GB"), voice("Milena", "ru-RU")]).speech;

/** Comet's Home, their screens in this language. */
function helpHome(language: Language) {
  const child = { ...SAM, learner: COMET_CHILD, settingsLocked: true };
  return (
    <SpeechProvider value={VOICED}>
      {framed("home", <OwnHome />, LEGAL_API, child, language)}
    </SpeechProvider>
  );
}

/** Comet's menu, opened, and Help in its rows' place. */
async function childHelpOpen(language: Language) {
  const ru = language === "ru";
  await userEvent.click(
    screen.getByRole("button", { name: ru ? "Comet, меню профиля" : "Comet, profile menu" }),
  );
  await userEvent.click(screen.getByRole("button", { name: ru ? "Помощь" : "Help" }));
}

/** Comet's menu, opened. */
const childMenuOpen = () =>
  userEvent.click(screen.getByRole("button", { name: "Comet, profile menu" }));

/** A child's menu: its pill, the menu, and its rows, Settings behind the PIN among them. */
function childMenu(name: string, rows: readonly string[]): Region[] {
  return [
    {
      ...PILL,
      mockup: { role: "button", name: `${name}, profile menu` },
      app: { role: "button", name: `${name}, profile menu` },
    },
    popOver("the profile's menu", "Profile", "Profile menu"),
    ...rows.map(
      (row): Region => ({
        name: row,
        mockup: { role: "button", name: row },
        app: { role: "button", name: row },
        differs: { what: ["background"], by: SHEET_SEES_THROUGH },
      }),
    ),
  ];
}

/** A child's menu, their own text among its rows. */
const CHILD_MENU = childMenu("Comet", [
  "Switch learner",
  "Settings, behind the PIN",
  "Help",
  "What we keep about you",
  "Sign out",
]);

/** A teen's menu, once they agreed: Export my profile and Withdraw my consent before Sign out. */
const TEEN_MENU = childMenu("Pebble", [
  "Switch learner",
  "Settings, behind the PIN",
  "Help",
  "What we keep about you",
  "Export my profile",
  "Withdraw my consent",
  "Sign out",
]).concat({
  name: "the switch of keeping the works",
  mockup: { role: "switch", name: "Keep my works on the server" },
  app: { role: "switch", name: "Keep my works on the server" },
  differs: { what: ["background"], by: SHEET_SEES_THROUGH },
});

/** The words of a child's Help a region is found by, in each language of the mockup's states. */
const HELP_WORDS = {
  en: {
    title: "Help",
    menu: "Profile menu",
    back: "Profile",
    who: "Who is the tutor?",
    sad: "If something makes you sad or scared",
    turn: "Tell a grown-up you trust right away",
    read: "Read aloud",
    name: "Your name stays yours",
    safely: "How to use the AI tutor safely",
  },
  ru: {
    title: "Помощь",
    menu: "Меню профиля",
    back: "Профиль",
    who: "Кто такой наставник?",
    sad: "Если тебе грустно или страшно",
    turn: "Сразу расскажи взрослому, которому доверяешь",
    read: "Озвучить",
    name: "Твоё имя — только твоё",
    safely: "Как безопасно пользоваться ИИ-наставником",
  },
} as const;

/** A child's Help in the menu's place: who the tutor is, where to turn, the made-up name. */
function childHelp(language: Language): Region[] {
  const words = HELP_WORDS[language];
  const moved = `${OVER_INERT}; ${AI_CHECKS}; ${TWO_LINES}`;
  const text = (name: string, mockup: string, app: string): Region => ({
    name,
    mockup: { css: `.nt-menu-help ${mockup}` },
    app: { css: `.nt-help ${app}` },
    followsText: "start",
    differs: { what: ["background", "y"], by: moved },
  });
  return [
    {
      ...popOver("the profile's menu on Help", words.title, words.menu),
      differs: {
        what: ["background", "border", "font-size", "height", "y"],
        by: `${OVER_INERT}; ${NO_TEXT}; ${AI_CHECKS}; ${TWO_LINES}`,
      },
    },
    {
      name: "back to the menu",
      mockup: { role: "button", name: words.back },
      app: { role: "button", name: words.back },
      followsText: "start",
      differs: { what: ["background", "y"], by: moved },
    },
    text(words.who, `span:text-is("${words.who}")`, ".nt-help-item:first-of-type > b"),
    text("where to turn", `span:text-is("${words.sad}")`, ".nt-help-turn-head > b"),
    {
      name: words.read,
      mockup: { css: `.nt-menu-help button[aria-label="${words.read}"]` },
      app: { role: "button", name: words.read },
      differs: {
        what: ["background", "y", "font-size", "font-weight"],
        by: `${moved}; ${ICON_BUTTON}`,
      },
    },
    text("whom to tell", `span:text("${words.turn}")`, ".nt-help-turn > span"),
    text(words.name, `span:text-is("${words.name}")`, `b:text-is("${words.name}")`),
    {
      ...SAFELY,
      name: words.safely,
      mockup: { role: "button", name: words.safely },
      app: { role: "button", name: words.safely },
    },
  ];
}

/** The grown-ups' PIN in the menu's place: its heading, its line and the key 1. */
const MENU_PIN: readonly Region[] = [
  popOver("the profile's menu on the PIN", "For grown-ups", "Profile menu"),
  {
    name: "For grown-ups",
    mockup: { text: "For grown-ups" },
    app: { role: "heading", name: "For grown-ups" },
    followsText: "centre",
    differs: { what: ["background"], by: OVER_INERT },
  },
  {
    name: "Enter the PIN",
    mockup: { text: "Enter the PIN" },
    app: { text: "Enter the PIN" },
    followsText: "centre",
    differs: { what: ["background"], by: OVER_INERT },
  },
  {
    name: "the key 1",
    mockup: { role: "button", name: "1" },
    app: { role: "button", name: "1" },
    differs: { what: ["background"], by: OVER_INERT },
  },
];

/** The notifications, open: nothing new yet. */
const BELL: readonly Region[] = [
  {
    name: "the bell",
    mockup: { role: "button", name: "Notifications" },
    app: { role: "button", name: "Notifications" },
    differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
  },
  popOver("the notifications", "Notifications"),
];

/** Why a tile of the bell differs in its font size: it holds an icon, whose size it sets, no words. */
const ICON_TILE = "the tile holds an icon, no words: its font size is the icon's";

/** Why a title of the bell is lighter: app's bold is 600, as the mockup's «The style» names it. */
const BOLD_600 =
  "bold 600, as the mockup's «The style» names it; the mockup's <b> is the browser's 700";

/** Why a part of the bell is of another white: the mockup's pop-over at 0.98 shows the map under it. */
const GLASS_SEES_THROUGH = "the mockup's pop-over, white at 0.98, shows what lies under it";

/** Why an icon button of the bell differs in its font size and weight: it holds an icon, no words. */
const ICON_BUTTON = "an icon alone, no words: its font size and weight are the button's";

/** The heading's trash, there while a line is. */
const BELL_CLEAR: Region = {
  name: "Remove all notifications",
  mockup: { css: "button.nt-bell-clear" },
  app: { css: "button.nt-bell-clear" },
  differs: {
    what: ["font-size", "font-weight", "background"],
    by: `${ICON_BUTTON}; ${GLASS_SEES_THROUGH}`,
  },
};

/** A caption of the bell's sections, the n-th from 0. */
function bellCaption(n: number, what: string): Region {
  return {
    name: `the caption ${what}`,
    mockup: { css: `.nt-bell-caption >> nth=${n}` },
    app: { css: `.nt-bell-caption >> nth=${n}` },
    followsText: "start",
    differs: { what: ["background"], by: GLASS_SEES_THROUGH },
  };
}

/** The line of the text's next version under Documents: its tile, title, button and ×. */
const BELL_TEXT: readonly Region[] = (() => {
  const line = ".nt-bell-list > .nt-bell-item >> nth=0";
  const what = "the text's next version";
  return [
    {
      name: `${what}, its tile`,
      mockup: { css: `${line} >> .nt-bell-tile` },
      app: { css: `${line} >> .nt-bell-tile` },
      differs: { what: ["font-size"], by: ICON_TILE },
    },
    {
      name: `${what}, its title`,
      mockup: { css: `${line} >> .nt-bell-text > b` },
      app: { css: `${line} >> .nt-bell-text > b` },
      followsText: "start",
      differs: { what: ["font-weight", "background"], by: `${BOLD_600}; ${GLASS_SEES_THROUGH}` },
    },
    {
      name: `${what}, Read version 3`,
      mockup: { css: `${line} >> .nt-bell-read` },
      app: { css: `${line} >> .nt-bell-read` },
      followsText: "start",
      differs: { what: ["background"], by: GLASS_SEES_THROUGH },
    },
    {
      name: `${what}, its ×`,
      mockup: { css: `${line} >> .nt-bell-remove` },
      app: { css: `${line} >> .nt-bell-remove` },
      differs: {
        what: ["font-size", "font-weight", "background"],
        by: `${ICON_BUTTON}; ${GLASS_SEES_THROUGH}`,
      },
    },
  ];
})();

/**
 * A goal's line of the bell, the n-th from 0: the button to the map, its tile, the area's title, how
 * the goal ended with its day, its ×, and its "N more" where it has earlier ends.
 */
function bellGoal(n: number, what: string, more = false): Region[] {
  const line = `.nt-bell-goal >> nth=${n}`;
  return [
    {
      name: `${what}, its button to the map`,
      mockup: { css: `${line} >> .nt-bell-open` },
      app: { css: `${line} >> .nt-bell-open` },
      differs: { what: ["background", "font-weight"], by: `${GLASS_SEES_THROUGH}; ${NO_TEXT}` },
    },
    {
      name: `${what}, its tile`,
      mockup: { css: `${line} >> .nt-bell-tile` },
      app: { css: `${line} >> .nt-bell-tile` },
      differs: { what: ["font-size"], by: ICON_TILE },
    },
    {
      name: `${what}, its area`,
      mockup: { css: `${line} >> .nt-bell-text > b` },
      app: { css: `${line} >> .nt-bell-text > b` },
      followsText: "start",
      differs: { what: ["font-weight", "background"], by: `${BOLD_600}; ${GLASS_SEES_THROUGH}` },
    },
    {
      name: `${what}, how it ended and the day`,
      mockup: { css: `${line} >> .nt-bell-text > span[data-kind]` },
      app: { css: `${line} >> .nt-bell-text > span[data-kind]` },
      followsText: "start",
      differs: { what: ["background"], by: GLASS_SEES_THROUGH },
    },
    {
      name: `${what}, its ×`,
      mockup: { css: `${line} >> .nt-bell-remove` },
      app: { css: `${line} >> .nt-bell-remove` },
      differs: {
        what: ["font-size", "font-weight", "background"],
        by: `${ICON_BUTTON}; ${GLASS_SEES_THROUGH}`,
      },
    },
    ...(more
      ? [
          {
            name: `${what}, its N more`,
            mockup: { css: `${line} >> .nt-bell-more` },
            app: { css: `${line} >> .nt-bell-more` },
            followsText: "start",
            differs: { what: ["background"], by: GLASS_SEES_THROUGH },
          } satisfies Region,
        ]
      : []),
  ];
}

/** The line of a child's goal that ended, the n-th from 0: its tile, whose and which, how, the next one's place and ×. */
function bellChild(n: number, what: string): Region[] {
  const line = `.nt-bell-list > .nt-bell-item >> nth=${n}`;
  return [
    {
      name: `${what}, its tile`,
      mockup: { css: `${line} >> .nt-bell-tile` },
      app: { css: `${line} >> .nt-bell-tile` },
      differs: { what: ["font-size"], by: ICON_TILE },
    },
    {
      name: `${what}, whose and which`,
      mockup: { css: `${line} >> .nt-bell-text > b` },
      app: { css: `${line} >> .nt-bell-text > b` },
      followsText: "start",
      differs: { what: ["font-weight", "background"], by: `${BOLD_600}; ${GLASS_SEES_THROUGH}` },
    },
    {
      name: `${what}, how it ended and the day`,
      mockup: { css: `${line} >> .nt-bell-text > span[data-kind]` },
      app: { css: `${line} >> .nt-bell-text > span[data-kind]` },
      followsText: "start",
      differs: { what: ["background"], by: GLASS_SEES_THROUGH },
    },
    {
      name: `${what}, where the next one is set`,
      mockup: { css: `${line} >> .nt-bell-text > span:last-child` },
      app: { css: `${line} >> .nt-bell-text > span:last-child` },
      followsText: "start",
      differs: { what: ["background"], by: GLASS_SEES_THROUGH },
    },
    {
      name: `${what}, its ×`,
      mockup: { css: `${line} >> .nt-bell-remove` },
      app: { css: `${line} >> .nt-bell-remove` },
      differs: {
        what: ["font-size", "font-weight", "background"],
        by: `${ICON_BUTTON}; ${GLASS_SEES_THROUGH}`,
      },
    },
  ];
}

/** Home of the owner, in the language given: the goals of Comet and of Juniper ended, no text's next version. */
function childrenEnded(language: Language) {
  const child = (profileId: string, pseudonym: string, ends: readonly GoalEnd[]) =>
    create(ProfileSchema, { profileId, pseudonym, ageCategory: "under_13", goalEnds: [...ends] });
  return framed(
    "home",
    <OwnHome />,
    NO_NEXT_API,
    {
      ...SAM,
      children: [
        child("c1", "Comet", GOAL_ENDS.slice(0, 1)),
        child("c2", "Juniper", GOAL_ENDS.slice(-1)),
      ],
    },
    language,
  );
}

/** The goals of the board's ends, newest first, as `cog-bell` shows them: one line each. */
const BOARD_GOALS = [
  "Numbers and counting",
  "Creativity",
  "Logic and reasoning",
  "Space and shapes",
] as const;

/** On the computer's window app's pop-over hangs from the bell's start, where the mockup's ends at its end. */
function hungOn(device: Device, regions: readonly Region[]): Region[] {
  return device === "desktop"
    ? regions.map((region) => (region === BELL[0] ? region : differing(region, ["x"], HUNG)))
    : [...regions];
}

/**
 * The bell open on the text's next version under Documents, then under Goals a line for each of
 * the first `goals` of the board, the newest first; the first, Numbers, folding its earlier ends
 * where `more` says so.
 */
function bellEnded(device: Device, goals: number, more = false): Region[] {
  return bellGoals(device, BOARD_GOALS.slice(0, goals), more);
}

/** The bell open on the text's next version, then a line for each of these goals. */
function bellGoals(device: Device, names: readonly string[], more = false): Region[] {
  return hungOn(device, [
    ...BELL,
    BELL_CLEAR,
    bellCaption(0, "Documents"),
    ...BELL_TEXT,
    bellCaption(1, "Goals"),
    ...names.flatMap((name, i) => bellGoal(i, `«${name}»`, more && i === 0)),
  ]);
}

/** The bell of `cog-bell` with its first goal's earlier ends unfolded: each with its day and time. */
function bellEarlier(device: Device): Region[] {
  return [
    ...bellEnded(device, 4, true),
    ...hungOn(
      device,
      [0, 1, 2].map(
        (n): Region => ({
          name: `the earlier end ${n + 1} of Numbers`,
          mockup: { css: `.nt-bell-earlier > li >> nth=${n}` },
          app: { css: `.nt-bell-earlier > li >> nth=${n}` },
          differs: { what: ["background"], by: GLASS_SEES_THROUGH },
        }),
      ),
    ),
  ];
}

/** The bar of a removal at the pop-over's foot: its words and Undo. */
function bellUndo(device: Device): Region[] {
  return hungOn(device, [
    {
      name: "the bar of a removal",
      mockup: { css: ".nt-bell-undo" },
      app: { css: ".nt-bell-undo" },
    },
    {
      name: "the bar's words",
      mockup: { css: ".nt-bell-undo > span" },
      app: { css: ".nt-bell-undo > span" },
      followsText: "start",
    },
    {
      name: "Undo",
      mockup: { css: ".nt-bell-undo > button" },
      app: { css: ".nt-bell-undo > button" },
      followsText: "end",
    },
  ]);
}

/** The bell with nothing in it: "Nothing new yet". */
const BELL_NONE: Region = {
  name: "Nothing new yet",
  mockup: { css: ".nt-bell-none" },
  app: { css: ".nt-bell-none" },
  differs: { what: ["background", "font-size"], by: `${GLASS_SEES_THROUGH}; ${NO_TEXT}` },
};

/** The ring of tutor time at the top right, a fifth used, and its pop-over. */
const QUOTA: readonly Region[] = [
  {
    name: "the ring of tutor time",
    mockup: { role: "button", name: "Tutor time: 20% used today" },
    app: { role: "button", name: "Tutor time: 20% used today" },
    differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
  },
  {
    ...popOver("the pop-over of tutor time", "Tutor time"),
    differs: {
      what: ["x", "y", "height", "background", "border", "font-size"],
      by: `the mockup's DEMO row of shares at its foot, which app has not; ${OVER_INERT}; ${NO_TEXT}`,
    },
  },
];

/** The facts of a module of the mockup's Subjects: its subject and grades, by the NovaTrail authors. */
function aboutOf(subject: string, grades: number[]): ModuleAbout {
  return {
    subject,
    ageCategories: ["under_13"],
    grades,
    version: "0.1.0",
    authors: ["The NovaTrail authors"],
    license: "Apache-2.0",
  };
}

/** Skills of a module by tier: the three the mockup's card names first, and the rest to its count. */
function skillsOf(named: string[], count: number): SkillList {
  const rest = Array.from({ length: count - named.length }, (_, i) => `Skill ${i + 1}`);
  return { tiers: [{ tier: 1, skills: [...named, ...rest] }], count };
}

/** The check board's languages as the mockup's has them: Russian, and its English translation. */
const BOARD_LANGUAGES = { explanation: "ru", translations: ["en"] };

/** The check board with Russian alone, a module with no translation into the screen's language. */
const RUSSIAN_ALONE = { language: "ru", languages: { explanation: "ru", translations: [] } };

/**
 * Subjects, the catalog, with the mockup's module connected and the check board to connect: with its
 * English translation, or with Russian alone.
 */
function subjects(alone = false) {
  const about: readonly Pick<ModuleCard, "about" | "skillList">[] = [
    {
      about: {
        ...aboutOf("mathematics", [1, 2, 3, 4, 5, 6]),
        tagline:
          "Olympiad problems for grades 1–6: patterns, logic, shapes and reasoning, each task at a band of its own.",
      },
      skillList: skillsOf(["Number patterns", "Logic puzzles", "Perimeter"], 45),
    },
  ];
  const connected = MODULES.map((card, i) => ({ ...card, ...about[i] }));
  const board: ModuleCard = {
    moduleId: "novatrail/check-board",
    title: "Introductory block",
    digest: `sha256:${"4".repeat(64)}`,
    language: "en",
    languages: BOARD_LANGUAGES,
    ...(alone ? RUSSIAN_ALONE : {}),
    about: {
      ...aboutOf("mathematics", []),
      ageCategories: ["adult"],
      tagline:
        "The eleven tasks of the tutor’s check board, solved on the sheet of a task from paper; the AI checks each one.",
    },
    skillList: skillsOf(["Arithmetic", "Word problems", "Equations"], 3),
  };
  return framed(
    "subjects",
    <CatalogScreen connected={connected} catalog={[...connected, board]} onConnect={() => {}} />,
  );
}

/** Why a card of Subjects is a line shorter than the mockup's on the phone, and all of it higher. */
const MARK_ALONE =
  "on the phone the mark that does not fit beside a module's title shows its icon alone in app, and wraps under it in the mockup";

const SUBJECTS_REGIONS: readonly Region[] = [
  {
    name: "the heading",
    mockup: { css: 'h1:text-is("Subjects")' },
    app: { role: "heading", name: "Subjects" },
    followsText: "start",
  },
  {
    name: "the first module connected",
    mockup: { css: 'div[data-card="Olympiad maths 1–6"]' },
    app: { css: "section:first-of-type .nt-catalog-card:first-child" },
    differs: { what: ["font-size", "height"], by: `${NO_TEXT}; ${MARK_ALONE}` },
  },
  {
    name: "its line of what it teaches",
    mockup: { css: 'div[data-card="Olympiad maths 1–6"] > span:nth-of-type(2)' },
    app: { css: "section:first-of-type .nt-catalog-card:first-child .nt-catalog-tag" },
    followsText: "start",
    differs: { what: ["y"], by: MARK_ALONE },
  },
  {
    name: "its About the module",
    mockup: { css: 'div[data-card="Olympiad maths 1–6"] button[aria-label^="About the module"]' },
    app: {
      css: "section:first-of-type .nt-catalog-card:first-child .nt-catalog-ways > button[data-about]",
    },
    followsText: "end",
    differs: { what: ["y"], by: MARK_ALONE },
  },
];

/**
 * The mockup's course "Olympiad Maths": each grade, its version, its skills by state and its
 * lesson — grade 1's alone, the others have none.
 */
const COURSE_ID = "novatrail/olympiad-tasks";

const COURSE_GRADES: readonly (readonly [
  number,
  string,
  readonly number[],
  string | null,
  string,
])[] = [
  [
    1,
    "1.2.0",
    [14, 0, 0, 0, 0],
    "Find it by its signs",
    "Counting, patterns and the first logic puzzles",
  ],
  [2, "1.4.0", [8, 1, 3, 2, 2], null, "Even and odd, simple logic and the first enumeration"],
  [3, "1.1.0", [2, 1, 4, 5, 6], null, "Enumeration, clocks and calendars, figures on a grid"],
  [4, "1.0.0", [0, 0, 0, 4, 14], null, "Working backwards, weighings and the first invariants"],
  [5, "1.0.0", [0, 0, 0, 3, 16], null, "Pigeonholes, divisibility and logic tables"],
  [6, "1.0.0", [0, 0, 0, 3, 17], null, "Invariants, colourings and the first proofs"],
];

const COURSE: CourseInfo = {
  courseId: COURSE_ID,
  version: "1.0.0",
  title: "Olympiad Maths",
  description:
    "Olympiad problems by grade. Each grade is a module of its own, and the higher grades build on the skills of the lower ones. AI writes the tasks, and the course improves as learners work.",
  subject: "mathematics",
  language: "en",
  languages: { explanation: "en", translations: ["ru"] },
  evolving: true,
  grades: COURSE_GRADES.map(([grade]) => ({ grade, moduleId: `${COURSE_ID}/grade-${grade}` })),
};

/** Each grade's icon, as the mockup's course draws it: the glyph of its topic on a colour of its own. */
const GRADE_ICONS = [
  { glyph: "scales", colour: "pink" },
  { glyph: "die", colour: "orange" },
  { glyph: "clock", colour: "green" },
  { glyph: "back-arrow", colour: "teal" },
  { glyph: "pigeonholes", colour: "indigo" },
  { glyph: "checkerboard", colour: "purple" },
] as const;

/**
 * A grade's skills as the mockup's course lays them out, having no map of its own: in the order of
 * the states, a third each in the tiers Foundations, Rules and Hard problems.
 */
function courseDots(states: readonly number[]): DotTier[] {
  const order: readonly SkillStatus[] = [
    "mastered",
    "time-to-review",
    "in-progress",
    "ready-to-start",
    "locked",
  ];
  const statuses = states.flatMap((n, i) =>
    Array.from({ length: n }, () => order[i] as SkillStatus),
  );
  const third = Math.ceil(statuses.length / 3);
  return ["Foundations", "Rules", "Hard problems"]
    .map((name, t) => ({
      tier: t + 1,
      name,
      dots: statuses
        .slice(t * third, (t + 1) * third)
        .map((status, i) => ({ title: `Skill ${t * third + i + 1}`, status })),
    }))
    .filter((tier) => tier.dots.length > 0);
}

/**
 * The module of each grade of the course, as api gives its card: grade 6 is not connected. Grade
 * 1's lesson is the interactive one on the sheet, not begun, of six steps, its one square in the
 * first tier, Foundations; the other grades have no lesson.
 */
const COURSE_MODULES: readonly ModuleCard[] = COURSE_GRADES.map(
  ([grade, version, states, lesson, tagline]) => {
    const moduleId = `${COURSE_ID}/grade-${grade}`;
    const total = states.reduce((sum, each) => sum + each, 0);
    return {
      moduleId,
      title: `Olympiad Maths, grade ${grade}`,
      icon: GRADE_ICONS[grade - 1],
      digest: `sha256:${String(grade).repeat(64)}`,
      language: "en",
      skills: counts(states),
      picks: picksOf(moduleId, [["Tier 1", "Number patterns:r|Enumeration:p|Parity:s"]]),
      skillDots: courseDots(states),
      // The demo's grade has no tasks of its own: its tile counts those of olympiad maths.
      ...poolFrom(OLYMPIAD_TIERS),
      lesson:
        lesson === null
          ? null
          : {
              lesson: `${moduleId}/lesson/attributes`,
              title: lesson,
              step: 1,
              steps: 6,
              open: false,
              passed: 0,
              lessons: 1,
              squares: [
                {
                  lesson: `${moduleId}/lesson/attributes`,
                  title: lesson,
                  state: "new",
                  tier: 1,
                  step: 1,
                  steps: 6,
                },
              ],
            },
      about: { ...aboutOf("mathematics", [grade]), version, tagline },
      skillList: skillsOf([], total),
    };
  },
);

const COURSE_CONNECTED = COURSE_MODULES.slice(0, 5);

/** Home with the course connected, grades 1 to 5, showing grade 3, and the mockup's modules after it. */
function homeCourse() {
  return framed(
    "home",
    <HomeScreen
      connected={[...COURSE_CONNECTED, ...MODULES]}
      catalog={COURSE_MODULES.slice(5)}
      courses={[COURSE]}
      grades={new Map([[COURSE_ID, 3]])}
      onGrade={() => {}}
      onFile={() => {}}
      pages={
        <IconButton
          value="solving-history"
          className="nt-paper-pages"
          mark={
            <span className="nt-paper-count" aria-hidden="true">
              2
            </span>
          }
        />
      }
    />,
  );
}

/** Home with the course on grade 1: its lesson Find it by its signs, not begun, its one square. */
function homeCourseSigns() {
  return framed(
    "home",
    <HomeScreen
      connected={[...COURSE_CONNECTED, ...MODULES]}
      courses={[COURSE]}
      grades={new Map([[COURSE_ID, 1]])}
      onGrade={() => {}}
      onFile={() => {}}
    />,
  );
}

/** Subjects with the course, its grades 1 to 5 connected and grade 6 to connect, before the modules. */
function subjectsCourse() {
  return framed(
    "subjects",
    <CatalogScreen
      connected={[...COURSE_CONNECTED, ...MODULES]}
      catalog={[...COURSE_MODULES, ...MODULES]}
      courses={[COURSE]}
      onConnect={() => {}}
    />,
  );
}

/**
 * Why a pop-over of the course stands elsewhere on the iPad: app's hangs from its button's start and
 * keeps in the window, as each of its pop-overs; the mockup's stands where its demo puts it.
 */
const HUNG = "a pop-over hung from its button's start and kept in the window";

/** The regions in a pop-over, on the iPad standing where app hangs it. */
function placed(device: Device, regions: readonly Region[]): readonly Region[] {
  return device === "ipad" ? regions.map((region) => differing(region, ["x", "y"], HUNG)) : regions;
}

/** The course's card on Home, showing grade 3, and the list of its grades open from its pill. */
const HOME_COURSE = (device: Device): readonly Region[] => [
  {
    name: "the course's card",
    mockup: { css: ".nt-subject:first-child" },
    app: { css: ".nt-subject:first-child" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the pill of its grade",
    mockup: { css: "button.nt-grade-pill" },
    app: { css: "button.nt-grade-pill" },
    followsText: "start",
    differs: { what: ["height", "y", "radius"], by: TARGET_44 },
  },
  ...placed(device, [
    popOver("the grades of the course", "Grades of Olympiad Maths"),
    {
      name: "the grade shown, ticked",
      mockup: { css: 'button.nt-grade-opt[aria-selected="true"]' },
      app: { css: 'button.nt-grade-opt[aria-pressed="true"]' },
    },
    {
      name: "the number of the grade not connected",
      mockup: { css: '.nt-grade-num[data-off="true"]' },
      app: { css: '.nt-grade-num[data-off="true"]' },
    },
    {
      name: "Connect grades in Subjects",
      mockup: { css: "button.nt-grades-link" },
      app: { css: "button.nt-grades-link" },
    },
  ]),
];

/** The course's mark Evolving on Home, and what it means, open from it. */
const HOME_EVOLVING = (device: Device): readonly Region[] => [
  {
    name: "the mark Evolving",
    mockup: { css: 'button.nt-subject-kind[data-kind="evolving"]' },
    app: { css: 'button.nt-subject-kind[data-kind="evolving"]' },
    followsText: "start",
  },
  ...placed(device, [
    differing(popOver("what Evolving means", "Evolving"), ["height"], `Got it is ${TARGET_44}`),
    {
      name: "its badge, the sparkle",
      mockup: { css: '.nt-kind-badge[data-kind="evolving"]' },
      app: { css: '.nt-kind-badge[data-kind="evolving"]' },
    },
    {
      name: "Got it",
      mockup: { css: "button.nt-kind-ok" },
      app: { css: "button.nt-kind-ok" },
      differs: { what: ["y", "height", "radius"], by: TARGET_44 },
    },
  ]),
];

/** The course's card in Subjects, across the width, a row a grade. */
const SUBJECTS_COURSE: readonly Region[] = [
  {
    name: "the heading",
    mockup: { css: 'h1:text-is("Subjects")' },
    app: { role: "heading", name: "Subjects" },
    followsText: "start",
  },
  {
    name: "the course's card",
    mockup: { css: "article.nt-course" },
    app: { css: "li.nt-course" },
    differs: { what: ["height", "font-size"], by: `${TARGET_44}; ${NO_TEXT}` },
  },
  {
    name: "its line",
    mockup: { css: ".nt-course-line" },
    app: { css: ".nt-course-line" },
    followsText: "start",
  },
  {
    name: "About the course",
    mockup: { css: "button.nt-course-about" },
    app: { css: "button.nt-course-about" },
    followsText: "start",
  },
  {
    name: "the tile of grade 1",
    mockup: { css: ".nt-grade:first-child" },
    app: { css: ".nt-grade:first-child" },
    differs: { what: ["height", "font-size"], by: `${TARGET_44}; ${NO_TEXT}` },
  },
  {
    name: "its Connected",
    mockup: { css: ".nt-grade:first-child .nt-course-on" },
    app: { css: ".nt-grade:first-child .nt-course-on" },
    followsText: "end",
  },
  {
    name: "its tagline",
    mockup: { css: ".nt-grade:first-child .nt-grade-tag" },
    app: { css: ".nt-grade:first-child .nt-grade-tag" },
    followsText: "start",
  },
  {
    name: "its About the module",
    mockup: { css: '.nt-grade:first-child button[aria-label^="About the module"]' },
    app: { css: ".nt-grade:first-child .nt-grade-foot > button:first-child" },
    followsText: "start",
  },
  {
    name: "Connect of grade 6",
    mockup: { css: "button.nt-course-btn.nt-course-sm" },
    app: { css: "button.nt-course-connect" },
    followsText: "end",
    differs: {
      what: ["x", "y", "height", "radius"],
      by: TARGET_44,
    },
  },
];

/** The mockup's pages of modules: their manifests in format 0.6, their skills and what api counts. */
const OLYMPIAD_PAGE_MANIFEST = {
  module_format_version: "0.6",
  id: OLYMPIAD,
  title: "Olympiad maths 1–6",
  tagline: "Puzzles with one idea inside: find it, and the answer follows.",
  description: [
    "Problems that look simple and hide one idea: matches that share their sides, months that wrap round the year, rows that grow by the same step. Each task asks the learner to find that idea, not to count faster.",
    "The tasks grow with the learner, band by band, and a skill opens once the skills it builds on are mastered. A program checks every answer; the tutor asks a question and never gives the answer away.",
  ],
  subject: "mathematics",
  audience: { age_categories: ["under_13", "adult"], grades: [1, 2, 3, 4, 5, 6] },
  version: "0.1.0",
  languages: { explanation: "en", translations: ["ru"] },
  authors: [{ name: "The NovaTrail authors" }],
  license: "Apache-2.0",
  bands: [
    { id: "b1", title: "Grades 1–2" },
    { id: "b2", title: "3–4" },
    { id: "b3", title: "5–6" },
  ],
  dependencies: ["core.division-with-remainder", "core.fractions-of-a-whole"],
} as unknown as open.Manifest;

/** A skill graph of tiers, each `[name, titles]`, and the count of each skill's tasks by its order. */
function graphOf(
  tiers: readonly (readonly [string, readonly string[]])[],
  count: (n: number) => number,
): Pick<PageParts, "graph" | "counts"> {
  const skills: Record<string, { title: string }> = {};
  const skillTiers: Record<string, number> = {};
  const bySkill: Record<string, number> = {};
  let n = 0;
  tiers.forEach(([, titles], tier) => {
    for (const title of titles) {
      const id = title.toLowerCase().replaceAll(" ", "-");
      skills[id] = { title };
      skillTiers[id] = tier + 1;
      bySkill[id] = count(n++);
    }
  });
  const tasks = Object.values(bySkill).reduce((sum, each) => sum + each, 0);
  return {
    graph: {
      view: { tiers: tiers.map(([name]) => name), skills } as unknown as open.SkillGraph,
      skillTiers,
    },
    counts: { tasks, bySkill },
  };
}

/** A task of the mockup's examples: its statement alone. */
function exampleTask(id: string, text: string): open.Task {
  return { ...DOTS, id, statement: [{ text }] };
}

const OLYMPIAD_SKILLS = OLYMPIAD_TIERS.map(
  ([name, list]) =>
    [
      name.split(" · ")[1] ?? name,
      list.split("|").map((each) => each.split(":")[0] ?? ""),
    ] as const,
);

const OLYMPIAD_PAGE: PageParts = {
  manifest: OLYMPIAD_PAGE_MANIFEST,
  ...graphOf(OLYMPIAD_SKILLS, (n) => 6 + ((n * 7) % 11)),
  techniques: {
    techniques: Object.fromEntries(
      [
        "Draw the problem",
        "Make a table",
        "Start with small numbers",
        "List systematically",
        "Work from the end",
        "Look for a pattern",
        "Suppose the opposite",
        "Watch the parity",
        "Pigeons and pigeonholes",
        "Mirror the moves",
      ].map((title, n) => [`t${n}`, { title }]),
    ),
  } as unknown as open.Techniques,
  examples: [
    {
      task: exampleTask(
        "matches",
        "Each line in the picture is a match. How many matches are in the picture?",
      ),
      bandId: "b1",
      difficulty: 2,
      skillIds: ["matchstick-puzzles"],
    },
    {
      task: exampleTask("months", "It is November now. Which month will it be in 2 months?"),
      bandId: "b2",
      difficulty: 1,
      skillIds: ["calendar-and-age"],
    },
    {
      task: exampleTask("dots", DOTS.statement[0]?.text ?? ""),
      bandId: "b3",
      difficulty: 3,
      skillIds: ["number-patterns"],
    },
  ],
  lessons: 8,
};

const BOARD_SKILLS = [["Tasks", ["Arithmetic", "Word problems", "Equations"]]] as const;
const BOARD_COUNTS = [4, 5, 2];

const BOARD_PAGE: PageParts = {
  manifest: {
    ...OLYMPIAD_PAGE_MANIFEST,
    id: "novatrail/check-board",
    title: "Introductory block",
    tagline: "Ready-made tasks to try the sheet and the tutor on.",
    description: [
      "A fixed set of tasks, the same for everyone and always in the same order — arithmetic, word problems and equations —, each solved on the sheet of a task from paper. The AI reads each solution and checks it.",
    ],
    selection: "fixed",
    audience: { age_categories: ["adult"] },
    languages: BOARD_LANGUAGES,
    bands: [{ id: "board", title: "Tasks of the board" }],
    dependencies: undefined,
  } as unknown as open.Manifest,
  textLanguage: "en",
  ...graphOf(BOARD_SKILLS, (n) => BOARD_COUNTS[n] ?? 0),
  examples: [
    {
      task: exampleTask(
        "albums",
        "A notebook costs 14 roubles, and an album costs 3 times as much. How much do 2 albums and 5 notebooks cost together?",
      ),
      bandId: "board",
      difficulty: 2,
      skillIds: ["word-problems"],
    },
    {
      task: exampleTask("equation", "Solve the equation 3x + 1 = 7."),
      bandId: "board",
      difficulty: 1,
      skillIds: ["equations"],
    },
  ],
};

const BOARD_CARD: ModuleCard = {
  moduleId: "novatrail/check-board",
  title: "Introductory block",
  digest: `sha256:${"4".repeat(64)}`,
  language: "en",
  languages: BOARD_LANGUAGES,
  sheet: true,
  sheetSolved: Array.from({ length: 11 }, () => false),
  skillList: skillsOf(["Arithmetic", "Word problems", "Equations"], 3),
};

/** The check board with Russian alone: its page in its explanation language. */
const BOARD_RU_CARD: ModuleCard = { ...BOARD_CARD, ...RUSSIAN_ALONE };
const BOARD_RU_PAGE: PageParts = {
  ...BOARD_PAGE,
  manifest: { ...BOARD_PAGE.manifest, languages: { explanation: "ru" } },
  textLanguage: "ru",
};

/** Grade 6 of the course, not connected: the olympiad module's texts and its first 20 skills. */
const GRADE_PAGE: PageParts = {
  ...OLYMPIAD_PAGE,
  manifest: {
    ...OLYMPIAD_PAGE_MANIFEST,
    id: `${COURSE_ID}/grade-6`,
    title: "Olympiad Maths, grade 6",
    tagline: "Olympiad problems for grade 6, which AI writes from the idea of each topic.",
    description: [COURSE.description],
    audience: { age_categories: ["under_13"], grades: [6] },
    bands: [{ id: "b1", title: "Grade 6" }],
    dependencies: undefined,
  } as unknown as open.Manifest,
  ...graphOf(
    [
      [OLYMPIAD_SKILLS[0]?.[0] ?? "", OLYMPIAD_SKILLS[0]?.[1] ?? []],
      [OLYMPIAD_SKILLS[1]?.[0] ?? "", (OLYMPIAD_SKILLS[1]?.[1] ?? []).slice(0, 8)],
    ],
    (n) => 6 + ((n * 7) % 11),
  ),
  lessons: 1,
};

/** The module page over Subjects, inert beneath it with the row of places. */
function modulePage(
  card: ModuleCard,
  read: PageParts | "loading",
  own: boolean,
  grade?: number,
  back?: string,
) {
  return () => {
    const connected = MODULES.filter((each) => own || each.moduleId !== card.moduleId);
    return inLanguage(
      <ApiProvider value={LEGAL_API}>
        <LearnerProvider value={SAM}>
          <div className="nt-shell">
            <ShellBar place="subjects" inert />
            <CatalogScreen
              connected={connected}
              catalog={[...MODULES, BOARD_CARD]}
              onConnect={() => {}}
              inert
            />
            <ModulePage
              card={card}
              own={own}
              page={read === "loading" ? { status: "loading" } : { status: "done", read }}
              {...(grade === undefined ? {} : { grade: { courseId: COURSE_ID, grade } })}
              {...(back === undefined ? {} : { back })}
              onBack={() => {}}
              onMap={() => {}}
              onLicense={() => {}}
              onContinue={() => {}}
              onConnect={() => {}}
              onDisconnect={() => {}}
              onRetry={() => {}}
            />
          </div>
        </LearnerProvider>
      </ApiProvider>,
    );
  };
}

/**
 * Why a tile's letter reads otherwise: app draws it by CSS from the tile's data-glyph, as on every
 * tile of a module, decoration hidden from assistive technology; a shape holds no letter.
 */
const GLYPH = "the tile's letter drawn by CSS from its data-glyph, and none in a shape";

/** The course's page over Subjects, inert beneath it with the row of places: grades 1 to 5 connected. */
function coursePage() {
  const connected = [...COURSE_CONNECTED, ...MODULES];
  const catalog = [...COURSE_MODULES, ...MODULES];
  const card = grouped([COURSE], connected, catalog).courses[0];
  if (card === undefined) throw new Error("no course");
  return inLanguage(
    <ApiProvider value={LEGAL_API}>
      <LearnerProvider value={SAM}>
        <div className="nt-shell">
          <ShellBar place="subjects" inert />
          <CatalogScreen
            connected={connected}
            catalog={catalog}
            courses={[COURSE]}
            onConnect={() => {}}
            inert
          />
          <CoursePage card={card} onBack={() => {}} />
        </div>
      </LearnerProvider>
    </ApiProvider>,
  );
}

/** The course's page: its top row, header and facts, a tile of its grades, and Information. */
const COURSE_PAGE: readonly Region[] = [
  {
    name: "Subjects, back",
    mockup: { css: ".nt-mp-bar button.nt-mp-pill:first-child" },
    app: { css: ".nt-mp-bar button.nt-mp-pill:first-child" },
    followsText: "start",
  },
  {
    name: "the course's tile",
    mockup: { css: ".nt-mp-head .nt-mp-tile" },
    app: { css: ".nt-mp-head .nt-mp-tile" },
    differs: { what: ["colour", "font-size", "font-weight"], by: GLYPH },
  },
  {
    name: "the title",
    mockup: { css: ".nt-mp-head h1" },
    app: { css: ".nt-mp-head h1" },
    followsText: "start",
  },
  {
    name: "the line",
    mockup: { css: ".nt-mp-line" },
    app: { css: ".nt-mp-line" },
    followsText: "start",
  },
  {
    name: "the grades connected",
    mockup: { css: ".nt-mp-progress" },
    app: { css: ".nt-mp-progress" },
    followsText: "start",
  },
  { name: "the facts", mockup: { css: "ul.nt-mp-facts" }, app: { css: "ul.nt-mp-facts" } },
  {
    name: "the tile of grade 1",
    mockup: { css: ".nt-mp-grades .nt-grade:first-child" },
    app: { css: ".nt-mp-grades .nt-grade:first-child" },
    differs: { what: ["height", "font-size"], by: `${TARGET_44}; ${NO_TEXT}` },
  },
];

/** The page in place, once it has come in from the right. */
async function pageIn() {
  await waitFor(() => expect(document.querySelector(".nt-mp h1")).not.toBeNull());
  await Promise.all(
    document
      .getAnimations()
      .filter((each) => (each as CSSAnimation).animationName === "nt-push")
      .map((each) => each.finished),
  );
}

/** The page's top row and header: the regions every state of the page has. */
function pageHead(map: boolean, read: boolean): Region[] {
  const regions: Region[] = [
    {
      name: "Subjects, back",
      mockup: { css: ".nt-mp-bar button.nt-mp-pill:first-child" },
      app: { css: ".nt-mp-bar button.nt-mp-pill:first-child" },
      followsText: "start",
    },
  ];
  if (map) {
    regions.push({
      name: "the skill map",
      mockup: { css: ".nt-mp-bar button.nt-mp-pill:nth-child(2)" },
      app: { css: ".nt-mp-bar button.nt-mp-pill:nth-child(2)" },
      followsText: "end",
    });
  }
  if (!read) return regions;
  const words = (name: string, css: string): Region => ({
    name,
    mockup: { css },
    app: { css },
    followsText: "start",
  });
  return [
    ...regions,
    {
      name: "the module's tile",
      mockup: { css: ".nt-mp-head .nt-mp-tile" },
      app: { css: ".nt-mp-head .nt-mp-tile" },
      differs: { what: ["colour", "font-size", "font-weight"], by: GLYPH },
    },
    words("the title", ".nt-mp-head h1"),
    words("the tagline", ".nt-mp-tagline"),
    words("the line", ".nt-mp-line"),
    words("Continue or Connect", "button.nt-mp-go"),
    { name: "the facts", mockup: { css: "ul.nt-mp-facts" }, app: { css: "ul.nt-mp-facts" } },
  ];
}

/** Why the foot of a page stands elsewhere: what is above it holds the test's own module. */
const PAGE_TEXTS =
  "the blocks above hold the synthetic module's texts, and its examples no picture, which the mockup draws";

/** Disconnect the module, at the foot of a connected module's page. */
const PAGE_OFF: Region = {
  name: "Disconnect the module",
  mockup: { css: "button.nt-mp-off" },
  app: { css: "button.nt-mp-off" },
  followsText: "start",
  differs: { what: ["y"], by: PAGE_TEXTS },
};

/** The shapes of the page while the module is read. */
const PAGE_LOADING: readonly Region[] = [
  ...pageHead(true, false),
  {
    name: "the shapes of the page",
    mockup: { css: ".nt-mp-wait" },
    app: { css: ".nt-mp-wait" },
  },
  {
    name: "the shape of the tile",
    mockup: { css: ".nt-mp-wait .nt-mp-tile" },
    app: { css: ".nt-mp-wait .nt-mp-tile" },
    differs: { what: ["colour", "font-size", "font-weight"], by: GLYPH },
  },
];

/** A module's skill map in the mockup's frame, the map itself a line: skill-map draws it. */
function skillMap(title: string) {
  return () =>
    framed(
      "subjects",
      <MapScreen
        title={`Skill map: ${title}`}
        profileId="p1"
        module={{ moduleId: "example/number-puzzles", title, language: "en" }}
      >
        <p>Choose a skill on the map to practise it.</p>
      </MapScreen>,
    );
}

/** A module of the brief, or of its tab Skills, by its digest. */
function moduleOf(digest: string) {
  return [...BRIEF_MODULES, ...ABILITY_MODULES].find((each) => each.digest === digest);
}

/** The open views of the brief's modules, by their digests, as the shared cache gives them. */
const BRIEF_PACKAGES = {
  views: {
    get: async (digest: string, kind: string) => {
      const module = moduleOf(digest);
      if (module === undefined) return undefined;
      return kind === "manifest"
        ? { view: module.manifest, skillTiers: {} }
        : { view: module.graph, skillTiers: module.tiers, skillAreas: module.areas };
    },
    areaGraph: async (digest: string) => {
      const module = moduleOf(digest);
      return module === undefined
        ? undefined
        : { view: module.graph, skillTiers: module.tiers, skillAreas: module.areas };
    },
  },
} as unknown as Packages;

/** Five skills of the brief, the preview of its goal, as many as the mockup's Next lists. */
const BRIEF_NEXT: readonly string[] = [
  "Truth and lies",
  "Light and shade",
  "Euler circles",
  "Fractions",
  "Trying every case",
];

/** The brief's preview of the goal: its Next, the same whatever the goal's area. */
function briefPreview() {
  return BRIEF_NEXT.map((name) => {
    const skill = briefSkill(name);
    return { skill, moduleId: skill.slice(0, skill.indexOf("/skill/")) };
  });
}

/**
 * The cognitive map in the frame, the brief's learner on it, the account's owner: its modules,
 * none, its answer held while the map is read, a profile younger than a week, with no goal, or one
 * of 17 days, with no start of a month; its goal, the board's unless another or none is given; its history,
 * the brief's twelve weeks, held while it is worked out, or not read; its indicators, the profile's,
 * held while they are read, or not read; the preview of the goal by the brief's Next, or with no
 * skill in it, and SetGoal answering with the goal it was given, for the board's month, or held.
 */
/**
 * The letter's writings held for a snapshot: let go after each state, since a writing holds the
 * device's lock of the profile's letter till it ends, and the next state's would wait on it.
 */
const heldWritings: (() => void)[] = [];

/**
 * The modules of the tab Skills connected, one to four: its brief's map, connected modules and
 * profile.
 */
type Stage = 1 | 2 | 3 | 4;

/** What GetPortraitLetter and WritePortraitLetter give: an answer, one held, or no connection. */
interface LetterAnswers {
  readonly read: MessageInitShape<typeof GetPortraitLetterResponseSchema> | "held";
  readonly write?: MessageInitShape<typeof WritePortraitLetterResponseSchema> | "held" | "failed";
}

/** The board's goal, its month the same, on another area. */
function goalOn(area: string): Goal {
  return create(GoalSchema, {
    items: [{ item: { case: "area", value: area } }],
    ...(BRIEF_GOAL.setAt === undefined ? {} : { setAt: BRIEF_GOAL.setAt }),
    ...(BRIEF_GOAL.until === undefined ? {} : { until: BRIEF_GOAL.until }),
  });
}

function cognitiveMap(
  answer: "brief" | "none" | "held" | "fresh" | "young" | Stage,
  goal: Goal | null = BRIEF_GOAL,
  history: "brief" | "held" | "failed" = "brief",
  indicators: "brief" | "held" | "failed" = "brief",
  letter?: LetterAnswers,
  saving: "answered" | "held" = "answered",
  learner: Learner = SAM,
  preview: "brief" | "empty" | "held" | "failed" = "brief",
) {
  const child = learner.learner.ageCategory !== "adult";
  const { api, map } = cognitiveParts(
    answer,
    goal,
    history,
    indicators,
    letter,
    saving,
    preview,
    child,
  );
  return (language?: Language) => framed("cognitive", map, api, learner, language);
}

/** The api of the cognitive map, as `cognitiveMap` has it, and its screen. */
function cognitiveParts(
  answer: "brief" | "none" | "held" | "fresh" | "young" | Stage,
  goal: Goal | null,
  history: "brief" | "held" | "failed",
  indicators: "brief" | "held" | "failed",
  letter: LetterAnswers | undefined,
  saving: "answered" | "held",
  preview: "brief" | "empty" | "held" | "failed" = "brief",
  child = false,
) {
  const api = routedApi((router) => {
    legalRoutes(router);
    router.service(ProgressService, {
      getCognitiveMap: () =>
        answer === "held"
          ? new Promise<never>(() => {})
          : answer === "none"
            ? {}
            : answer === "fresh"
              ? FRESH_MAP
              : answer === "young"
                ? YOUNG_MAP
                : typeof answer === "number"
                  ? abilityMap(answer)
                  : BRIEF_MAP,
      // The tab Skills of the brief at its stage; Progress and Portrait keep RAW's map.
      getAbilityProfile: () =>
        answer === "held"
          ? new Promise<never>(() => {})
          : answer === "none"
            ? {}
            : {
                abilities: abilityProfile(
                  typeof answer === "number" ? answer : 4,
                  answer === "fresh",
                ),
              },
      getMapHistory: () => {
        if (history === "failed") throw new ConnectError("down", Code.Unavailable);
        if (history === "held") return new Promise<never>(() => {});
        return answer === "fresh" ? FRESH_HISTORY : BRIEF_HISTORY;
      },
      getIndicators: () => {
        if (indicators === "failed") throw new ConnectError("down", Code.Unavailable);
        if (indicators === "held") return new Promise<never>(() => {});
        return briefIndicators(answer === "fresh" || answer === "young" ? answer : "brief");
      },
      getPortraitLetter: () =>
        letter === undefined || letter.read === "held" ? new Promise<never>(() => {}) : letter.read,
      writePortraitLetter: () => {
        const write = letter?.write ?? "held";
        if (write === "failed") throw new ConnectError("down", Code.Unavailable);
        if (write !== "held") return write;
        return new Promise<never>((_, gone) =>
          heldWritings.push(() => gone(new ConnectError("let go", Code.Canceled))),
        );
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => ({
        modules:
          answer === "none"
            ? []
            : typeof answer === "number"
              ? abilityModules(answer)
              : (BRIEF_MAP.modules ?? []).map(({ moduleId, packageDigest }) => ({
                  moduleId,
                  packageDigest,
                })),
      }),
    });
    router.service(LearningService, {
      previewGoal: () => {
        if (preview === "failed") throw new ConnectError("down", Code.Unavailable);
        if (preview === "held") return new Promise<never>(() => {});
        return { skills: goal === null || preview === "empty" ? [] : briefPreview() };
      },
    });
    router.service(AccountService, {
      getQuota: () => quotaAnswer(),
      verifyPin: () => ({ check: { matches: true } }),
      setGoal: (request) => {
        if (saving === "held") return new Promise<never>(() => {});
        const items = request.goal?.items ?? [];
        return {
          profile: {
            profileId: "p1",
            owner: true,
            ...(items.length === 0 ? {} : { goal: { ...BRIEF_GOAL, items } }),
          },
        };
      },
    });
  });
  const map = (
    <PackagesProvider value={BRIEF_PACKAGES}>
      <TaskOpeningProvider>
        <CognitiveMapScreen
          profileId="p1"
          owner={!child}
          child={child}
          goal={answer === "none" || answer === "fresh" || goal === null ? undefined : goal}
        />
      </TaskOpeningProvider>
    </PackagesProvider>
  );
  return { api, map };
}

/** The text's next version seen on this device, as the mockup's `bellSeen` holds it. */
function legalSeen() {
  window.localStorage.setItem("novatrail.bell.seen", JSON.stringify(["privacy-policy@3"]));
}

/** Home, whose bell holds the board's newest end of a goal, not yet seen, the text's version seen. */
function homeEnded() {
  legalSeen();
  return framed("home", <OwnHome />, LEGAL_API, samEnded(GOAL_ENDS.slice(0, 1)));
}

/**
 * Home, and the cognitive map once the address is the map's, as App routes them: one frame, its
 * bell the same, so that what it has shown stays shown.
 */
function HomeOrMap({ map }: { readonly map: ReactNode }) {
  const onMap = useRoute().screen === COGNITIVE_MAP.screen;
  return (
    <div className="nt-shell">
      <ShellBar place={onMap ? "cognitive" : "home"} />
      {onMap ? map : <OwnHome />}
    </div>
  );
}

/** The cognitive map of Sam, whose goals ended as the board's seven ends. */
const boardEnded = cognitiveMap(
  4,
  BRIEF_GOAL,
  "brief",
  "brief",
  undefined,
  "answered",
  samEnded(GOAL_ENDS),
);

/** The bell opened on the map once its profile is drawn, its goals' lines shown. */
async function bellOnMap() {
  await profileDrawn();
  await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
  await screen.findByText("Removed: a month passed");
}

/** api of the frame whose legal texts have no next version. */
const NO_NEXT_API = routedApi((router: ConnectRouter) => {
  router.service(AccountService, { getQuota: () => quotaAnswer() });
  router.service(LegalService, { getLegalTexts: () => ({ texts: [], nextTexts: [] }) });
});

/** Home of `homeEnded`, the map behind its bell's end. */
function homeThenMap() {
  legalSeen();
  window.location.hash = "";
  const { api, map } = cognitiveParts(4, BRIEF_GOAL, "brief", "brief", undefined, "answered");
  return inLanguage(
    <ApiProvider value={api}>
      <LearnerProvider value={samEnded(GOAL_ENDS.slice(0, 1))}>
        <HomeOrMap map={map} />
      </LearnerProvider>
    </ApiProvider>,
  );
}

/** The profile of abilities drawn, its rows in it. */
async function profileDrawn() {
  await waitFor(() => expect(document.querySelector("button.nt-cog-ab")).toBeTruthy(), {
    timeout: 5000,
  });
}

/** The profile drawn, and on the phone the first skill toward the goal on the goal's card. */
async function goalDrawn() {
  await profileDrawn();
  await waitFor(() => expect(document.querySelector(".nt-goal-next .nt-sk")).toBeNull(), {
    timeout: 5000,
  });
}

/** The cognitive map's head: the place shown, the heading, its line, the tabs and "?". */
function cogHead(device: Device, line: boolean): Region[] {
  return [
    {
      name: "the cognitive map, the place shown",
      mockup: { css: 'nav button[aria-current="page"]' },
      app: { css: 'nav a[aria-current="page"]' },
    },
    {
      name: "the heading",
      mockup: { css: ".cm-h1" },
      app: { css: ".nt-screen-titles > h1" },
      followsText: "start",
    },
    ...(line
      ? [
          {
            name: "the line of counts",
            mockup: { css: ".cm-sum" },
            app: { css: ".nt-cog-sum" },
            followsText: "start" as const,
          },
        ]
      : []),
    {
      name: "the tabs",
      mockup: { css: ".cm-tabs" },
      app: { css: ".nt-cog-tabs" },
    },
    {
      name: "the tab shown",
      mockup: { css: '.cm-tab[aria-selected="true"]' },
      app: { css: '.nt-cog-tab[aria-selected="true"] > .nt-cog-tab-face' },
    },
    ...(device === "ipad"
      ? [
          {
            name: "Next",
            mockup: { css: "button.cm-next" },
            app: { css: "button.nt-cog-next" },
            followsText: "start" as const,
          },
        ]
      : []),
    {
      name: "?, the legend's button",
      mockup: { css: "button.cm-q" },
      app: { css: "button.nt-cog-q" },
    },
  ];
}

/** Next on the phone: the last row of the goal's card. */
const NEXT_ROW: Region = {
  name: "the first skill toward the goal",
  mockup: { css: ".cm-goal .cm-next-row" },
  app: { css: ".nt-goal-next" },
};

/**
 * The goal for the tutor: its frame, its name, its area's chip, its level and day beside it, and
 * Remove the goal, or with no goal the line in their place; on the phone the first skill toward
 * the goal. While the map is read, the shapes of the chip, its words and Remove the goal.
 */
function cogGoal(device: Device, chips: boolean, busy = false): Region[] {
  const parts: Region[] = busy
    ? [
        {
          name: "the chip's shape",
          mockup: { css: ".cm-goal .cm-chips .cm-sk >> nth=0" },
          app: { css: ".nt-goal-chips .nt-sk >> nth=0" },
        },
        {
          name: "the shape of its level and day",
          mockup: { css: ".cm-goal .cm-chips .cm-sk >> nth=1" },
          app: { css: ".nt-goal-chips .nt-sk >> nth=1" },
        },
        {
          name: "the shape of Remove the goal",
          mockup: { css: ".cm-goal .cm-sk.cm-change" },
          app: { css: ".nt-goal-sk-change" },
        },
      ]
    : chips
      ? [
          {
            name: "the goal's area",
            mockup: { css: ".cm-goal .cm-chip" },
            app: { css: ".nt-goal-chip" },
            followsText: "start",
          },
          {
            name: "its level and day",
            mockup: { css: ".cm-goal .cm-chip-meta" },
            app: { css: ".nt-goal-meta" },
            followsText: "start",
          },
          {
            name: "Remove the goal",
            mockup: { css: ".cm-goal button.cm-change" },
            app: { css: "button.nt-goal-change" },
            followsText: "end",
          },
        ]
      : [
          {
            name: "no goal",
            mockup: { css: ".cm-goal .cm-none" },
            app: { css: ".nt-goal-none" },
            followsText: "start",
          },
        ];
  return [
    { name: "the goal", mockup: { css: ".cm-goal" }, app: { css: ".nt-goal" } },
    {
      name: "the goal's name",
      mockup: { css: ".cm-goal-label" },
      app: { css: ".nt-goal-label" },
      followsText: "start",
    },
    ...parts,
    ...(device === "phone" ? [NEXT_ROW] : []),
  ];
}

/**
 * The profile of abilities on Skills: its card, the filter's button where there are two modules or
 * more, the heads, the first row and its parts — its name, tag, step, chip of the month, four steps
 * and, but on the phone, modules —, and the last row. While it is read, the shapes of the filter and
 * of the rows. The phone has no heads.
 */
function cogProfile(
  device: Device,
  options: { readonly busy?: boolean; readonly filter?: boolean } = {},
): Region[] {
  const { busy = false, filter = true } = options;
  const heads: Region[] =
    device === "phone"
      ? []
      : [{ name: "the heads", mockup: { css: ".cm-ab-head" }, app: { css: ".nt-cog-ab-head" } }];
  if (busy) {
    return [
      {
        name: "the profile's shapes",
        mockup: { css: '.cm-prof[aria-busy="true"]' },
        app: { css: '.nt-cog-prof[aria-busy="true"]' },
      },
      {
        name: "the filter's shape",
        mockup: { css: ".cm-prof-top .cm-sk" },
        app: { css: ".nt-cog-prof-top .nt-sk" },
      },
      ...heads,
      {
        name: "the first row's shapes",
        mockup: { css: ".cm-ab:not(.cm-ab-head) >> nth=0" },
        app: { css: ".nt-cog-ab:not(.nt-cog-ab-head) >> nth=0" },
      },
      {
        name: "the last row's shapes",
        mockup: { css: ".cm-ab:not(.cm-ab-head) >> nth=-1" },
        app: { css: ".nt-cog-ab:not(.nt-cog-ab-head) >> nth=-1" },
      },
    ];
  }
  return [
    {
      name: "the profile",
      mockup: { css: ".cm-prof:not([aria-busy])" },
      app: { css: ".nt-cog-prof:not([aria-busy])" },
    },
    ...(filter
      ? [
          {
            name: "the filter's button",
            mockup: { css: "button.cm-filter" },
            app: { css: "button.nt-cog-filter" },
            followsText: "end" as const,
          },
        ]
      : []),
    ...heads,
    {
      name: "the first row",
      mockup: { css: "button.cm-ab >> nth=0" },
      app: { css: "button.nt-cog-ab >> nth=0" },
    },
    {
      name: "the first row's name",
      mockup: { css: "button.cm-ab .cm-ab-n >> nth=0" },
      app: { css: "button.nt-cog-ab .nt-cog-ab-n >> nth=0" },
      followsText: "start",
    },
    {
      name: "the first row's tag",
      mockup: { css: "button.cm-ab .cm-ab-tag >> nth=0" },
      app: { css: "button.nt-cog-ab .nt-cog-ab-tag >> nth=0" },
      followsText: "start",
    },
    {
      name: "the first row's step",
      mockup: { css: "button.cm-ab .cm-step >> nth=0" },
      app: { css: "button.nt-cog-ab .nt-cog-step >> nth=0" },
      followsText: "start",
    },
    {
      name: "the first row's chip of the month",
      mockup: { css: "button.cm-ab .cm-trend >> nth=0" },
      app: { css: "button.nt-cog-ab .nt-cog-trend >> nth=0" },
      followsText: "end",
    },
    {
      name: "the first row's four steps",
      mockup: { css: "button.cm-ab .cm-steps >> nth=0" },
      app: { css: "button.nt-cog-ab .nt-cog-steps >> nth=0" },
    },
    ...(device === "phone"
      ? []
      : [
          {
            name: "the first row's modules",
            mockup: { css: "button.cm-ab .cm-ab-src >> nth=0" },
            app: { css: "button.nt-cog-ab .nt-cog-ab-src >> nth=0" },
          },
        ]),
    {
      name: "the last row",
      mockup: { css: "button.cm-ab >> nth=-1" },
      app: { css: "button.nt-cog-ab >> nth=-1" },
    },
  ];
}

/**
 * An ability's window: its frame, title and line, its modules, its shares, its skills, its buttons
 * — the goal's, then Skills —, and the row pressed under it, unless `row` is false. Under them,
 * where the button sets a goal, what a goal is; where the ability is confident already, no goal's
 * button, and why.
 */
function abilityWindow(goal: "set" | "remove" | "note", row = true): Region[] {
  return [
    ...(row
      ? [
          {
            name: "the row pressed",
            mockup: { css: 'button.cm-ab[aria-expanded="true"]' },
            app: { css: 'button.nt-cog-ab[aria-expanded="true"]' },
          },
        ]
      : []),
    { name: "the window", mockup: { css: ".cm-abpop" }, app: { css: "dialog.nt-cog-abpop" } },
    {
      name: "the window's title",
      mockup: { css: ".cm-ap-title" },
      app: { css: ".nt-cog-ap-title" },
      followsText: "start",
    },
    {
      name: "the window's line",
      mockup: { css: ".cm-ap-line" },
      app: { css: ".nt-cog-abpop .nt-cog-pop-line" },
      followsText: "start",
    },
    { name: "by module", mockup: { css: ".cm-ap-mods" }, app: { css: ".nt-cog-ap-mods" } },
    { name: "the shares", mockup: { css: ".cm-ap-tiles" }, app: { css: ".nt-cog-ap-tiles" } },
    { name: "the skills named", mockup: { css: ".cm-ap-sk" }, app: { css: ".nt-cog-ap-sk" } },
    ...(goal !== "note"
      ? [
          {
            name: "the goal's button",
            mockup: { css: ".cm-ap-acts > button >> nth=0" },
            app: { css: ".nt-cog-ap-acts > button >> nth=0" },
          },
        ]
      : []),
    {
      name: "Skills",
      mockup: { css: ".cm-ap-acts > button >> nth=-1" },
      app: { css: ".nt-cog-ap-acts > button >> nth=-1" },
    },
    ...(goal !== "remove"
      ? [
          {
            name: goal === "set" ? "what a goal is" : "why no goal",
            mockup: { css: ".cm-abpop .cm-fine" },
            app: { css: ".nt-cog-ap-note" },
            followsText: "start" as const,
          },
        ]
      : []),
  ];
}

/** The sheet of an ability's skills: its frame, title, line, first module and first skill. */
const SKILLS_SHEET: readonly Region[] = [
  { name: "the sheet", mockup: { css: ".cm-sheet" }, app: { css: "dialog.nt-cog-sheet" } },
  {
    name: "the sheet's title",
    mockup: { css: "#cm-sheet-title" },
    app: { css: ".nt-cog-sheet-title" },
    followsText: "start",
  },
  {
    name: "the sheet's line",
    mockup: { css: ".cm-sheet .cm-pop-sub" },
    app: { css: ".nt-cog-sheet .nt-cog-pop-line" },
    followsText: "start",
  },
  {
    name: "the first module",
    mockup: { css: ".cm-skm-h >> nth=0" },
    app: { css: ".nt-cog-skm-h >> nth=0" },
  },
  {
    name: "the first skill",
    mockup: { css: ".cm-skr >> nth=0" },
    app: { css: ".nt-cog-skr >> nth=0" },
  },
];

/** The filter's list: its frame, All modules and the first module. */
const FILTER_LIST: readonly Region[] = [
  { name: "the list", mockup: { css: ".cm-flist" }, app: { css: "dialog.nt-cog-flist" } },
  {
    name: "All modules",
    mockup: { css: ".cm-flist .cm-opt >> nth=0" },
    app: { css: ".nt-cog-flist .nt-cog-opt >> nth=0" },
  },
  {
    name: "the first module",
    mockup: { css: ".cm-flist .cm-opt >> nth=1" },
    app: { css: ".nt-cog-flist .nt-cog-opt >> nth=1" },
  },
];

/** An ability's row tapped, once the profile is drawn, and its window open. */
async function abilityOpen(name: string) {
  await goalDrawn();
  const row = [...document.querySelectorAll<HTMLButtonElement>("button.nt-cog-ab")].find(
    (each) => each.querySelector(".nt-cog-ab-n")?.textContent === name,
  );
  if (row === undefined) throw new Error(`no row «${name}»`);
  await userEvent.click(row);
  await waitFor(() => expect(document.querySelector("dialog.nt-cog-abpop[open]")).toBeTruthy());
}

/** The filter's list opened, once the profile is drawn; each module named tapped in turn. */
async function filterChosen(...modules: string[]) {
  await goalDrawn();
  await userEvent.click(document.querySelector("button.nt-cog-filter") as HTMLElement);
  const list = await screen.findByRole("dialog", { name: "Modules" });
  for (const name of modules) {
    await userEvent.click(within(list).getByRole("button", { name: new RegExp(`^${name}`) }));
  }
}

/**
 * Next pressed, once the map is drawn, and its pop-over's preview read; or, where the preview is held
 * or fails, `until` there: its shapes, or its failure.
 */
async function nextOpen(until?: string) {
  if (until === undefined) await goalDrawn();
  else await profileDrawn();
  const next = document.querySelector<HTMLButtonElement>("button.nt-cog-next, button.nt-goal-next");
  if (next === null) throw new Error("no Next");
  await userEvent.click(next);
  await waitFor(
    () => {
      const pop = document.querySelector("dialog.nt-cog-queue[open]");
      if (until !== undefined) {
        expect(document.querySelector(until)).toBeTruthy();
        expect(pop).toBeTruthy();
        return;
      }
      expect(pop?.querySelector(".nt-sk")).toBeNull();
      expect(pop?.querySelector(".nt-goal-qi, .nt-goal-empty")).toBeTruthy();
    },
    { timeout: 5000 },
  );
}

/** What Next is by, under its title: the goal, toward which a list follows. */
const NEXT_BY: Region = {
  name: "what Next is by",
  mockup: { css: ".cm-queue .cm-pop-sub" },
  app: { css: ".nt-cog-queue-sub" },
};

/**
 * The same over a preview with no skill in it, found by its words whole: its box is the same
 * whatever it says, and the words of a list would promise one here.
 */
const NEXT_BY_ALONE: Region = {
  name: "what Next is by, the goal alone",
  mockup: { css: '.cm-queue .cm-pop-sub:text-is("The goal “Strategy”")' },
  app: { css: '.nt-cog-queue-sub:text-is("The goal “Strategy”")' },
};

/** The words in the place of Next's list, as the report names them. */
function noList(name: string): Region {
  return {
    name,
    mockup: { css: ".cm-queue .cm-empty" },
    app: { css: ".nt-cog-queue .nt-goal-empty" },
  };
}

/** The shapes of Next's list while it is read: its first row and its last, and the three of a row. */
const NEXT_SHAPES: readonly Region[] = [
  ...(["first", "last"] as const).map((which) => ({
    name: `the ${which} row of shapes`,
    mockup: { css: `.cm-queue .cm-qi-sk >> nth=${which === "first" ? 0 : 4}` },
    app: { css: `.nt-cog-queue .nt-goal-qi >> nth=${which === "first" ? 0 : 4}` },
  })),
  {
    name: "the swatch's shape",
    mockup: { css: ".cm-queue .cm-sk.cm-qi-sw >> nth=0" },
    app: { css: ".nt-cog-queue .nt-sk.nt-goal-qi-sw >> nth=0" },
  },
  {
    name: "the name's shape",
    mockup: { css: ".cm-queue .cm-qi-w > .cm-sk >> nth=0" },
    app: { css: ".nt-cog-queue .nt-goal-qi-w > .nt-sk >> nth=0" },
  },
  {
    name: "the module's shape",
    mockup: { css: ".cm-queue .cm-qi-w > .cm-sk >> nth=1" },
    app: { css: ".nt-cog-queue .nt-goal-qi-w > .nt-sk >> nth=1" },
  },
];

/** What stands in the place of Next's list where its read failed: why, and Try again. */
const NEXT_FAILURE: readonly Region[] = [
  {
    name: "why the list is not there",
    mockup: { css: ".cm-queue .cm-err" },
    app: { css: ".nt-cog-queue [role='alert']" },
    followsText: "start",
  },
  {
    name: "Try again",
    mockup: { css: '.cm-queue button:text-is("Try again")' },
    app: { css: '.nt-cog-queue button:text-is("Try again")' },
    followsText: "start",
  },
];

/** The shape in the place of the first skill, on the phone's row of Next. */
const NEXT_ROW_SHAPE: Region = {
  name: "the first skill's shape",
  mockup: { css: ".cm-next-row .cm-sk" },
  app: { css: ".nt-goal-next .nt-sk" },
};

/** The line under Next's list, there while it is read too. */
const NEXT_TURNS: Region = {
  name: "the line under the list",
  mockup: { css: ".cm-queue .cm-fine >> nth=0" },
  app: { css: ".nt-cog-queue .nt-goal-fine >> nth=0" },
  followsText: "start",
};

/**
 * Next's pop-over: its frame and title, then what it is by and its first skill and the line under
 * the list, or what it is by and that no skill leads to the goal now, or no goal, and Start.
 */
function nextPop(kind: "list" | "empty" | "none" | "loading" | "error"): Region[] {
  return [
    { name: "Next's pop-over", mockup: { css: ".cm-queue" }, app: { css: "dialog.nt-cog-queue" } },
    {
      name: "its title",
      mockup: { css: "#cm-queue-title" },
      app: { css: ".nt-cog-queue-title" },
      followsText: "start",
    },
    ...(kind === "none"
      ? [noList("no goal")]
      : kind === "empty"
        ? [NEXT_BY_ALONE, noList("no skill toward the goal")]
        : kind === "loading"
          ? [NEXT_BY, ...NEXT_SHAPES, NEXT_TURNS]
          : kind === "error"
            ? [NEXT_BY, ...NEXT_FAILURE]
            : [
                NEXT_BY,
                {
                  name: "the first skill",
                  mockup: { css: ".cm-qi >> nth=0" },
                  app: { css: ".nt-cog-queue .nt-goal-qi >> nth=0" },
                },
                NEXT_TURNS,
              ]),
    {
      name: "Start",
      mockup: { css: ".cm-q-acts .cm-go >> nth=0" },
      app: { css: "button.nt-cog-go >> nth=0" },
    },
  ];
}

/**
 * skill-map mixes the row pressed of the map of a week from the ink, or on the phone the accent,
 * into the paper: a shade off the mockup's grey and blue.
 */
const ROW_PRESSED = "skill-map's row pressed, the ink or the accent mixed into the paper";

/** The map's Progress opened by its tab, and the map of the week drawn. */
async function progressOpen() {
  await goalDrawn();
  await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
  await waitFor(
    () =>
      expect(
        document.querySelector("novatrail-skill-week")?.shadowRoot?.querySelector("button.row"),
      ).toBeTruthy(),
    { timeout: 5000 },
  );
}

/** The slider of the week bar set to a week, as a tap on it does. */
function weekChosen(week: number) {
  const slider = screen.getByRole("slider");
  fireEvent.change(slider, { target: { value: String(week) } });
}

/**
 * The week's counts under the chart hold two lines, so that an area's name chosen on a row that
 * takes a line more or less moves nothing under them: the mockup's take the lines of their words,
 * one for a short name.
 */
const COUNTS_HELD =
  "the week's counts holding two lines, where the mockup's take one for a short name";

/**
 * The chart: its key, the plot, the week's counts and what the goal did under it, and in the plot
 * the week chosen, the dot of the area chosen and the goal's first mark. Busy, the plot's shape and
 * the counts' and the goal's.
 */
function chart(busy: boolean): Region[] {
  return busy
    ? [
        { name: "the chart's key", mockup: { css: ".cm-chart-key" }, app: { css: ".nt-prog-key" } },
        {
          name: "the plot's shape",
          mockup: { css: ".cm-plot .cm-sk" },
          app: { css: ".nt-prog-sk-plot" },
        },
        {
          name: "the counts' shape",
          mockup: { css: ".cm-chart-sum" },
          app: { css: ".nt-prog-sum" },
          differs: { what: ["height"], by: COUNTS_HELD },
        },
        {
          name: "the shape of what the goal did",
          mockup: { css: ".cm-chart > .cm-sk" },
          app: { css: ".nt-prog-sk-effect" },
          differs: { what: ["y"], by: COUNTS_HELD },
        },
      ]
    : [
        { name: "the chart's key", mockup: { css: ".cm-chart-key" }, app: { css: ".nt-prog-key" } },
        { name: "the plot", mockup: { css: ".cm-plot" }, app: { css: ".nt-prog-plot" } },
        {
          name: "the week chosen",
          mockup: { css: ".cm-cursor" },
          app: { css: ".nt-prog-cursor" },
        },
        {
          name: "the dot of the area chosen",
          mockup: { css: ".cm-dot >> nth=1" },
          app: { css: '.nt-prog-dot[data-line="area"]' },
        },
        {
          name: "the goal's first mark",
          mockup: { css: ".cm-mark >> nth=0" },
          app: { css: ".nt-prog-mark >> nth=0" },
        },
        {
          name: "the week's counts",
          mockup: { css: ".cm-chart-sum" },
          app: { css: ".nt-prog-sum" },
          differs: { what: ["height"], by: COUNTS_HELD },
        },
        {
          name: "what the goal did",
          mockup: { css: ".cm-effect" },
          app: { css: ".nt-prog-effect" },
          differs: { what: ["y", "height"], by: COUNTS_HELD },
        },
      ];
}

/**
 * Progress: the week bar — on the phone its title and what the week gave —, Play, a week back, the
 * slider and what the week gave; the chart's card, title and chart; the map's card, title and first
 * row. Busy, the shapes stand where those will.
 */
function progress(device: Device, busy = false): Region[] {
  const phone = device === "phone";
  // On the phone the chart stands over the map: where it ends, the map follows it.
  const under = phone ? { differs: { what: ["y"] as const, by: COUNTS_HELD } } : {};
  return [
    { name: "the week bar", mockup: { css: ".cm-weekbar" }, app: { css: ".nt-prog-bar" } },
    {
      name: busy ? "Play by week, taking no press" : "Play by week",
      mockup: { css: "button.cm-play" },
      app: { css: "button.nt-prog-play" },
      followsText: "start",
    },
    {
      name: "a week back",
      mockup: { css: "button.cm-back" },
      app: { css: "button.nt-prog-back" },
    },
    { name: "the slider", mockup: { css: ".cm-slider" }, app: { css: ".nt-prog-slider" } },
    ...(busy
      ? []
      : [
          {
            name: "what the week gave",
            mockup: { css: phone ? ".cm-wb-head .cm-gain" : ".cm-wb-gain .cm-gain" },
            app: { css: ".nt-prog-gain" },
            followsText: "start" as const,
          },
          ...(phone
            ? [
                {
                  name: "the week's title",
                  mockup: { css: ".cm-wb-head .cm-card-title" },
                  app: { css: ".nt-prog-bar-head .nt-prog-title" },
                  followsText: "start" as const,
                },
              ]
            : []),
        ]),
    {
      name: "the chart's card",
      mockup: { css: ".cm-chart" },
      app: { css: ".nt-prog-chart" },
      ...(phone ? { differs: { what: ["height"] as const, by: COUNTS_HELD } } : {}),
    },
    {
      name: "the chart's title",
      mockup: { css: "#cm-chart-title" },
      app: { css: ".nt-prog-chart .nt-prog-title" },
      followsText: "start",
    },
    ...chart(busy),
    { name: "the map's card", mockup: { css: ".cm-wmap" }, app: { css: ".nt-prog-map" }, ...under },
    {
      name: "the map's title",
      mockup: { css: phone || !busy ? "#cm-wmap-title" : "#cm-wmap-title .cm-sk" },
      app: {
        css: phone || !busy ? ".nt-prog-map .nt-prog-title" : ".nt-prog-map .nt-prog-title .nt-sk",
      },
      followsText: "start",
      ...under,
    },
    {
      name: "the first area's row",
      mockup: { css: ".cm-row >> nth=0" },
      app: { css: busy ? ".nt-prog-row >> nth=0" : "novatrail-skill-week button.row >> nth=0" },
      differs: { what: [...(phone ? (["y"] as const) : []), "background"], by: ROW_PRESSED },
    },
  ];
}

/** The map's Portrait opened by its tab, and its indicators read. */
async function portraitOpen() {
  await goalDrawn();
  await userEvent.click(screen.getByRole("tab", { name: "Portrait" }));
  await waitFor(
    () => expect(document.querySelector(".nt-port-tile .nt-hidden-label")).toBeTruthy(),
    {
      timeout: 5000,
    },
  );
}

/**
 * Portrait: the indicators' grid, the first, the second and the last — on the phone the first
 * across, the second under it —, and of the first and the last their name, value, sparkline and
 * line. Busy, the names and the shapes of the values, sparklines and lines.
 */
function portrait(busy = false): Region[] {
  const parts = (n: number, which: string): Region[] => [
    {
      name: `the ${which} indicator's name`,
      mockup: { css: `.cm-kpi-t >> nth=${n}` },
      app: { css: `.nt-port-name >> nth=${n}` },
      followsText: "start",
    },
    ...(busy
      ? [
          {
            name: `the shape of the ${which} indicator's value`,
            mockup: { css: `.cm-kpi-v .cm-sk >> nth=${n}` },
            app: { css: `.nt-port-sk-value >> nth=${n}` },
          },
          {
            name: `the shape of the ${which} sparkline`,
            mockup: { css: `.cm-sk.cm-spark >> nth=${n}` },
            app: { css: `.nt-sk.nt-port-spark >> nth=${n}` },
          },
          {
            name: `the shape of the ${which} indicator's line`,
            mockup: { css: `.cm-kpi-d .cm-sk >> nth=${n}` },
            app: { css: `.nt-port-sk-line >> nth=${n}` },
          },
        ]
      : [
          {
            name: `the ${which} indicator's value`,
            mockup: { css: `.cm-kpi-v >> nth=${n}` },
            app: { css: `.nt-port-value >> nth=${n}` },
            followsText: "start" as const,
          },
          {
            name: `the ${which} sparkline`,
            mockup: { css: `svg.cm-spark >> nth=${n}` },
            app: { css: `svg.nt-port-spark >> nth=${n}` },
          },
          {
            name: `the ${which} indicator's line`,
            mockup: { css: `.cm-kpi-d >> nth=${n}` },
            app: { css: `.nt-port-line >> nth=${n}` },
            followsText: "start" as const,
          },
        ]),
  ];
  return [
    { name: "the indicators", mockup: { css: ".cm-kpis" }, app: { css: ".nt-port-tiles" } },
    {
      name: "the first indicator",
      mockup: { css: ".cm-kpi >> nth=0" },
      app: { css: ".nt-port-tile >> nth=0" },
    },
    {
      name: "the second indicator",
      mockup: { css: ".cm-kpi >> nth=1" },
      app: { css: ".nt-port-tile >> nth=1" },
    },
    {
      name: "the last indicator",
      mockup: { css: ".cm-kpi >> nth=4" },
      app: { css: ".nt-port-tile >> nth=4" },
    },
    ...parts(0, "first"),
    ...parts(4, "last"),
  ];
}

/** The card in place of the indicators not read: as large as their rows, its words and Try again. */
function portraitFailed(): Region[] {
  return [
    { name: "the card", mockup: { css: ".cm-kpi-fail" }, app: { css: ".nt-port-fail" } },
    {
      name: "No connection.",
      mockup: { css: ".cm-kpi-fail .cm-err" },
      app: { css: ".nt-port-fail .nt-error" },
      followsText: "centre",
    },
    {
      name: "Try again",
      mockup: { css: ".cm-kpi-fail button" },
      app: { css: ".nt-port-fail button" },
    },
  ];
}

/** The letter's card drawn: its words stand. */
async function letterDrawn() {
  await waitFor(() => expect(document.querySelector(".nt-letter-chip")).toBeTruthy(), {
    timeout: 5000,
  });
}

/** Portrait opened with the letter: the indicators read and what `ready` names drawn. */
function letterOpen(ready: string) {
  return async () => {
    await portraitOpen();
    await waitFor(() => expect(document.querySelector(ready)).toBeTruthy(), { timeout: 5000 });
  };
}

/** Refresh tapped on the letter drawn, and what `ready` names drawn. */
function refreshed(ready: string) {
  return async () => {
    await portraitOpen();
    await letterDrawn();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(document.querySelector(ready)).toBeTruthy(), { timeout: 5000 });
  };
}

/** The brief's next family day: tomorrow at 08:00 by the device's clock. */
function tomorrowAt8(): Date {
  const at = new Date();
  at.setDate(at.getDate() + 1);
  at.setHours(8, 0, 0, 0);
  return at;
}

/**
 * The tutor's letter on Portrait: its card, the AI's mark, its title and Refresh; its first and last
 * paragraphs, the first chip and the hardest place's, its actions and the line of who wrote it —
 * busy, the shapes of its first line, its last paragraph, its actions and that line —; the books,
 * their title, the first and the note; and at the card's bottom the line of why or of the writing,
 * or the failure with Try again.
 */
function portraitLetter(busy: boolean, bottom?: "why" | "fail", books = true): Region[] {
  return [
    { name: "the letter's card", mockup: { css: ".cm-letter" }, app: { css: ".nt-letter" } },
    { name: "the AI's mark", mockup: { css: ".cm-ai" }, app: { css: ".nt-letter-ai" } },
    {
      name: "the letter's title",
      mockup: { css: "#cm-letter-title" },
      app: { css: ".nt-letter-title" },
      followsText: "start",
    },
    {
      name: "Refresh",
      mockup: { css: ".cm-refresh > span" },
      app: { css: ".nt-letter-refresh > span" },
    },
    ...(busy
      ? [
          {
            name: "the shape of the letter's first line",
            mockup: { css: ".cm-l-text .cm-l-line >> nth=0" },
            app: { css: ".nt-letter-text .nt-letter-line >> nth=0" },
          },
          {
            name: "the shapes of the letter's last paragraph",
            mockup: { css: ".cm-l-text .cm-lp >> nth=2" },
            app: { css: ".nt-letter-text .nt-letter-p >> nth=2" },
          },
          {
            name: "the shapes of the actions",
            mockup: { css: ".cm-l-acts" },
            app: { css: ".nt-letter-acts" },
          },
          {
            name: "the shape of the line of who wrote it",
            mockup: { css: ".cm-l-foot" },
            app: { css: ".nt-letter-foot" },
          },
        ]
      : [
          {
            name: "the letter's first paragraph",
            mockup: { css: ".cm-lp >> nth=0" },
            app: { css: ".nt-letter-p >> nth=0" },
          },
          {
            name: "the letter's last paragraph",
            mockup: { css: ".cm-lp >> nth=2" },
            app: { css: ".nt-letter-p >> nth=2" },
          },
          {
            name: "the first chip, an area",
            mockup: { css: ".cm-lc >> nth=0" },
            app: { css: ".nt-letter-chip >> nth=0" },
          },
          {
            name: "the hardest place's chip",
            mockup: { css: ".cm-lc >> nth=3" },
            app: { css: ".nt-letter-chip >> nth=3" },
          },
          {
            name: "the letter's actions",
            mockup: { css: ".cm-l-acts" },
            app: { css: ".nt-letter-acts" },
          },
          {
            name: "Review",
            mockup: { css: ".cm-l-acts > button >> nth=0" },
            app: { css: ".nt-letter-act >> nth=0" },
            followsText: "start" as const,
          },
          {
            name: "the line of who wrote it",
            mockup: { css: ".cm-l-foot" },
            app: { css: ".nt-letter-foot" },
            followsText: "start" as const,
          },
        ]),
    ...(books
      ? [
          { name: "the books", mockup: { css: ".cm-books" }, app: { css: ".nt-letter-books" } },
          {
            name: "What to read",
            mockup: { css: ".cm-books-title" },
            app: { css: ".nt-letter-books-title" },
            followsText: "start" as const,
          },
          {
            name: "the first book",
            mockup: { css: ".cm-book >> nth=0" },
            app: { css: ".nt-letter-book >> nth=0" },
          },
          {
            name: "the books' note",
            mockup: { css: ".cm-books-note" },
            app: { css: ".nt-letter-books-note" },
            followsText: "start" as const,
          },
        ]
      : []),
    ...(bottom === "why"
      ? [
          {
            name: "the line at the card's bottom",
            mockup: { css: ".cm-l-why" },
            app: { css: ".nt-letter-why" },
            followsText: "start" as const,
          },
        ]
      : bottom === "fail"
        ? [
            {
              name: "the writing's failure",
              mockup: { css: ".cm-l-fail .cm-err" },
              app: { css: ".nt-letter-fail .nt-error" },
              followsText: "start" as const,
            },
            {
              name: "Try again",
              mockup: { css: ".cm-l-fail button" },
              app: { css: ".nt-letter-fail button" },
              followsText: "start" as const,
            },
          ]
        : []),
  ];
}

/** A card in the letter's place: its title and Open Skills, or the failure and Try again. */
function letterCardInPlace(failed: boolean): Region[] {
  return [
    { name: "the card", mockup: { css: ".cm-port-empty" }, app: { css: ".nt-letter-empty" } },
    ...(failed
      ? [
          {
            name: "No connection.",
            mockup: { css: ".cm-port-empty .cm-err" },
            app: { css: ".nt-letter-empty .nt-error" },
            followsText: "centre" as const,
          },
          {
            name: "Try again",
            mockup: { css: ".cm-port-empty button" },
            app: { css: ".nt-letter-empty button" },
            followsText: "centre" as const,
          },
        ]
      : [
          {
            name: "the card's title",
            mockup: { css: ".cm-port-empty .cm-card-title" },
            app: { css: ".nt-letter-empty h2" },
            followsText: "centre" as const,
          },
          {
            name: "Open Skills",
            mockup: { css: ".cm-port-empty .cm-change" },
            app: { css: ".nt-letter-empty .nt-cog-open" },
            followsText: "centre" as const,
          },
        ]),
  ];
}

/** The card in place of Progress — no history yet, or not read — its words and its button. */
function progressCard(failed: boolean): Region[] {
  return failed
    ? [
        { name: "the card", mockup: { css: ".cm-prog-fail" }, app: { css: ".nt-prog-fail" } },
        {
          name: "No connection.",
          mockup: { css: ".cm-prog-fail .cm-err" },
          app: { css: ".nt-prog-fail .nt-error" },
          followsText: "centre",
        },
        {
          name: "Try again",
          mockup: { css: ".cm-prog-fail button" },
          app: { css: ".nt-prog-fail button" },
        },
      ]
    : [
        {
          name: "the card",
          mockup: { css: "section:has(#cm-empty-title)" },
          app: { css: ".nt-prog-empty" },
        },
        {
          name: "the card's title",
          mockup: { css: "#cm-empty-title" },
          app: { css: ".nt-prog-empty .nt-prog-title" },
          followsText: "centre",
        },
        {
          name: "Open Skills",
          mockup: { css: "section:has(#cm-empty-title) .cm-change" },
          app: { css: "button.nt-cog-open" },
        },
      ];
}

/**
 * Portrait's letter in its states, on the iPad, the phone and the computer's window: the letter,
 * its shapes while read or written, why Refresh is shut, its failure, and the cards in its place.
 */
const LETTER: readonly Compared[] = (Object.keys(SIZES) as Device[]).flatMap(
  (device): Compared[] => [
    {
      state: "cog-portrait-letter",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("dec") },
      }),
      settle: letterOpen(".nt-letter-chip"),
      regions:
        device === "desktop"
          ? portraitLetter(false)
          : [
              ...cogHead(device, true),
              ...cogGoal(device, true),
              ...portrait(),
              ...portraitLetter(false),
            ],
    },
    {
      state: "cog-portrait-letter-loading",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "held", { read: "held" }),
      settle: async () => {
        await goalDrawn();
        await userEvent.click(screen.getByRole("tab", { name: "Portrait" }));
        await waitFor(() => expect(document.querySelector(".nt-letter .nt-sk")).toBeTruthy());
      },
      regions: [...(device === "desktop" ? [] : portrait(true)), ...portraitLetter(true)],
    },
    {
      state: "cog-portrait-writing",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("dec") },
        write: "held",
      }),
      settle: refreshed(".nt-letter-why"),
      regions: portraitLetter(true, "why"),
    },
    {
      state: "cog-portrait-letter-month",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("nov"), due: true },
        write: "held",
      }),
      settle: letterOpen(".nt-letter-why"),
      regions: portraitLetter(true, "why"),
    },
    {
      state: "cog-portrait-letter-no-tasks",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("now"), closed: Cause.NO_NEW_TASKS },
      }),
      settle: letterOpen(".nt-letter-why"),
      regions: portraitLetter(false, "why"),
    },
    {
      state: "cog-portrait-letter-today",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("now"), closed: Cause.LETTER_TODAY },
      }),
      settle: letterOpen(".nt-letter-why"),
      regions: portraitLetter(false, "why"),
    },
    {
      state: "cog-portrait-letter-quota",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: {
          letter: briefLetter("dec"),
          closed: Cause.QUOTA,
          nextFamilyDay: timestampFromDate(tomorrowAt8()),
        },
      }),
      settle: letterOpen(".nt-letter-why"),
      regions: portraitLetter(false, "why"),
    },
    {
      state: "cog-portrait-letter-no-ai",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { closed: Cause.QUOTA, nextFamilyDay: timestampFromDate(tomorrowAt8()) },
      }),
      settle: letterOpen(".nt-letter-empty"),
      regions: letterCardInPlace(false),
    },
    {
      state: "cog-portrait-letter-failed",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("dec") },
        write: { letter: briefLetter("dec"), outcome: { cause: Cause.AI_FAILURE } },
      }),
      settle: refreshed(".nt-letter-fail"),
      regions: portraitLetter(false, "fail"),
    },
    {
      state: "cog-portrait-letter-failed-none",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { due: true },
        write: "failed",
      }),
      settle: letterOpen(".nt-letter-empty .nt-error"),
      regions: letterCardInPlace(true),
    },
    {
      state: "cog-portrait-letter-empty",
      devices: [device],
      draw: cognitiveMap("fresh", BRIEF_GOAL, "brief", "brief", {
        read: { closed: Cause.NO_PORTRAIT },
      }),
      settle: letterOpen(".nt-letter-empty"),
      regions: [...(device === "desktop" ? [] : portrait()), ...letterCardInPlace(false)],
    },
    {
      state: "cog-portrait-letter-thin",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { closed: Cause.NO_PORTRAIT },
      }),
      settle: letterOpen(".nt-letter-empty"),
      regions: letterCardInPlace(false),
    },
    {
      state: "cog-portrait-letter-thin-kept",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("nov"), closed: Cause.NO_PORTRAIT },
      }),
      settle: letterOpen(".nt-letter-why"),
      regions: portraitLetter(false, "why"),
    },
    {
      state: "cog-portrait-report",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("dec") },
      }),
      settle: async () => {
        await letterOpen(".nt-letter-chip")();
        fireEvent.click(screen.getByRole("button", { name: "something is wrong here" }));
        await screen.findByRole("dialog", { name: "Report a problem" });
      },
      regions: [
        {
          name: "the form of the report",
          mockup: { css: ".ph-report" },
          app: { css: ".nt-pop-report" },
          differs: {
            what: ["y", "height", "font-size"],
            by: `its options are app's radio buttons of 44, and the letter's words stand in their paragraphs and books, where the mockup's run in one: the form is taller, and on a phone the mockup's sheet runs past the screen's top where app's stops under it and scrolls; ${NO_TEXT}`,
          },
        },
      ],
    },
    {
      state: "cog-portrait-letter-no-books",
      devices: [device],
      draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", {
        read: { letter: briefLetter("dec", false) },
      }),
      settle: letterOpen(".nt-letter-chip"),
      regions: portraitLetter(false, undefined, false),
    },
  ],
);

/** A child's cognitive map, its letter as given: Comet's, the goal a grown-up's. */
const childMap = (letter?: LetterAnswers) =>
  cognitiveMap(4, BRIEF_GOAL, "brief", "brief", letter, "answered", COMET_LEARNER);

/** The PIN of the profile's menu, with what a screen asked it for, and with what to know of it. */
function pinFor(why: string, note = false): Region[] {
  const line = (name: string, mockup: string, css: string): Region => ({
    name,
    mockup: { text: mockup },
    app: { css },
    followsText: "centre",
    differs: { what: ["background"], by: OVER_INERT },
  });
  return [
    ...MENU_PIN,
    line("what the PIN is for", why, ".nt-menu-pin-why"),
    ...(note
      ? [
          line(
            "what to expect of a goal's month",
            "Few master an area in a month. When the month ends, the goal can be set again",
            ".nt-menu-pin-note",
          ),
        ]
      : []),
  ];
}

/**
 * A child's cognitive map: the goal set by a grown-up and its changes behind the PIN of the
 * profile's menu, and Portrait's letter, whose report asks it too, and its words where the child's
 * age has no AI.
 */
const COGNITIVE_CHILD: readonly Compared[] = DEVICES.flatMap((device): Compared[] => {
  const letter = { read: { letter: briefLetter("dec") } };
  const wrong = { name: /^something is wrong here\s*, behind the PIN$/ };
  return [
    {
      state: "later-cog",
      devices: [device],
      draw: childMap(),
      settle: goalDrawn,
      regions: [
        ...cogGoal(device, true),
        {
          name: "who set the goal",
          mockup: { css: ".cm-goal-by" },
          app: { css: ".nt-goal-by" },
          followsText: "start",
        },
      ],
    },
    {
      state: "later-cog-ability",
      devices: [device],
      draw: childMap(),
      settle: () => abilityOpen("Space and shapes"),
      regions: abilityWindow("remove", false),
    },
    {
      state: "later-cog-pin",
      devices: [device],
      draw: childMap(),
      settle: async () => {
        await abilityOpen("Space and shapes");
        await userEvent.click(
          screen.getByRole("button", { name: /^★ Make it the goal instead\s*, behind the PIN$/ }),
        );
        await screen.findByRole("heading", { name: "For grown-ups" });
      },
      regions: pinFor("To set the goal for the tutor", true),
    },
    {
      state: "later-cog-portrait",
      devices: [device],
      draw: childMap(letter),
      settle: letterOpen(".nt-letter-chip"),
      regions: [
        ...portraitLetter(false),
        {
          name: "something is wrong here",
          mockup: { css: ".cm-wrong" },
          app: { css: ".nt-letter-wrong" },
        },
      ],
    },
    {
      state: "later-cog-portrait-shut",
      devices: [device],
      draw: childMap({ read: { ...letter.read, closed: Cause.NOT_ADMITTED } }),
      settle: letterOpen(".nt-letter-why"),
      regions: portraitLetter(false, "why"),
    },
    {
      state: "later-cog-portrait-no-ai",
      devices: [device],
      draw: childMap({ read: { closed: Cause.NOT_ADMITTED } }),
      settle: letterOpen(".nt-letter-empty"),
      regions: letterCardInPlace(false),
    },
    {
      state: "later-cog-report-pin",
      devices: [device],
      draw: childMap(letter),
      settle: async () => {
        await letterOpen(".nt-letter-chip")();
        fireEvent.click(screen.getByRole("button", wrong));
        await screen.findByRole("heading", { name: "For grown-ups" });
      },
      regions: pinFor("To report the tutor’s letter"),
    },
  ];
});

const COGNITIVE: readonly Compared[] = DEVICES.flatMap((device): Compared[] => [
  {
    state: "cog",
    devices: [device],
    draw: cognitiveMap(4),
    settle: goalDrawn,
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...cogProfile(device)],
  },
  {
    state: "cog-loading",
    devices: [device],
    draw: cognitiveMap("held"),
    settle: () => waitFor(() => expect(document.querySelector(".nt-cog-prof")).toBeTruthy()),
    regions: [
      ...cogHead(device, false),
      ...cogGoal(device, true, true),
      ...cogProfile(device, { busy: true }),
    ],
  },
  {
    state: "cog-ability",
    devices: [device],
    draw: cognitiveMap(4),
    settle: () => abilityOpen("Logic and reasoning"),
    regions: abilityWindow("set"),
  },
  {
    state: "cog-ability-goal",
    devices: [device],
    draw: cognitiveMap(4),
    settle: () => abilityOpen("Strategy"),
    // The last row on the phone: the tap scrolls it up to the sheet, the mockup's stands below it.
    regions: abilityWindow("remove", device !== "phone"),
  },
  {
    state: "cog-ability-confident",
    devices: [device],
    draw: cognitiveMap(4),
    settle: () => abilityOpen("Numbers and counting"),
    regions: abilityWindow("note"),
  },
  {
    state: "cog-goal-saving",
    devices: [device],
    draw: cognitiveMap(4, BRIEF_GOAL, "brief", "brief", undefined, "held"),
    settle: async () => {
      await abilityOpen("Logic and reasoning");
      await userEvent.click(screen.getByRole("button", { name: "★ Make it the goal instead" }));
      await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeTruthy());
    },
    regions: [
      {
        name: "the window over the screen",
        mockup: { css: ".ph-opening-card" },
        app: { css: ".nt-opening-card" },
      },
      {
        name: "what is being done",
        mockup: { css: ".ph-opening-card > span >> nth=1" },
        app: { css: ".nt-opening-words" },
        followsText: "centre",
      },
    ],
  },
  {
    state: "cog-skills",
    devices: [device],
    draw: cognitiveMap(4),
    settle: async () => {
      await abilityOpen("Logic and reasoning");
      await userEvent.click(
        document.querySelector("button.nt-cog-ap-btn[aria-haspopup]") as HTMLElement,
      );
      await waitFor(() => expect(document.querySelector("dialog.nt-cog-sheet[open]")).toBeTruthy());
    },
    regions: SKILLS_SHEET,
  },
  {
    state: "cog-filter",
    devices: [device],
    draw: cognitiveMap(4),
    settle: () => filterChosen(),
    regions: [...cogProfile(device), ...FILTER_LIST],
  },
  {
    state: "cog-filter-two",
    devices: [device],
    draw: cognitiveMap(4),
    settle: async () => {
      await filterChosen("Visual geometry", "Algorithmics");
      // Numbers and counting has no task in them: its row goes, and nothing names it.
      await waitFor(() =>
        expect(document.querySelector(".nt-cog-prof")).not.toHaveTextContent(
          "Numbers and counting",
        ),
      );
    },
    regions: [...cogProfile(device), ...FILTER_LIST],
  },
  {
    state: "cog-filter-one",
    devices: [device],
    draw: cognitiveMap(4),
    settle: async () => {
      await filterChosen("Olympiad maths");
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(document.querySelector("dialog.nt-cog-flist[open]")).toBeNull());
    },
    regions: cogProfile(device),
  },
  {
    state: "cog-one",
    devices: [device],
    draw: cognitiveMap(1, null),
    settle: goalDrawn,
    regions: [
      ...cogHead(device, true),
      ...cogGoal(device, false),
      ...cogProfile(device, { filter: false }),
    ],
  },
  {
    state: "cog-new",
    devices: [device],
    draw: cognitiveMap(3, null),
    settle: goalDrawn,
    regions: [...cogHead(device, true), ...cogGoal(device, false), ...cogProfile(device)],
  },
  {
    state: "cog-goal",
    devices: [device],
    draw: cognitiveMap(4, goalOn("logic")),
    settle: goalDrawn,
    regions: [...cogGoal(device, true), ...cogProfile(device)],
  },
  {
    state: "cog-goal-none",
    devices: [device],
    draw: cognitiveMap(4, null),
    settle: goalDrawn,
    regions: [...cogGoal(device, false), ...cogProfile(device)],
  },
  {
    state: "cog-legend",
    devices: [device],
    draw: cognitiveMap(4),
    settle: async () => {
      await profileDrawn();
      await userEvent.click(
        screen.getByRole("button", { name: "What do the colours and marks mean?" }),
      );
    },
    regions: [
      {
        name: "the legend",
        mockup: { css: ".cm-legend" },
        app: { css: "dialog.nt-cog-legend" },
      },
      {
        name: "the legend's title",
        mockup: { css: ".cm-leg-title" },
        app: { css: ".nt-cog-legend-title" },
        followsText: "start",
      },
    ],
  },
  {
    state: "cog-next",
    devices: [device],
    draw: cognitiveMap("brief"),
    settle: nextOpen,
    regions: nextPop("list"),
  },
  {
    state: "cog-next-loading",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", undefined, "answered", SAM, "held"),
    settle: () => nextOpen(".nt-goal-qs .nt-sk"),
    regions: [...nextPop("loading"), ...(device === "phone" ? [NEXT_ROW, NEXT_ROW_SHAPE] : [])],
  },
  {
    state: "cog-next-error",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", undefined, "answered", SAM, "failed"),
    settle: () => nextOpen(".nt-cog-queue [role='alert']"),
    regions: [...nextPop("error"), ...(device === "phone" ? [NEXT_ROW] : [])],
  },
  {
    state: "cog-next-empty",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "brief", undefined, "answered", SAM, "empty"),
    settle: nextOpen,
    regions: [...nextPop("empty"), ...(device === "phone" ? [NEXT_ROW] : [])],
  },
  {
    state: "cog-next-none",
    devices: [device],
    draw: cognitiveMap("brief", null),
    settle: nextOpen,
    regions: nextPop("none"),
  },
  {
    state: "cog-progress",
    devices: [device],
    draw: cognitiveMap("brief"),
    settle: progressOpen,
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...progress(device)],
  },
  {
    state: "cog-progress-week",
    devices: [device],
    draw: cognitiveMap("brief"),
    settle: async () => {
      await progressOpen();
      weekChosen(9);
      const row = [
        ...(document
          .querySelector("novatrail-skill-week")
          ?.shadowRoot?.querySelectorAll<HTMLElement>("button.row") ?? []),
      ].find((each) => each.querySelector(".name")?.textContent === "Creativity");
      row?.click();
      await waitFor(() => expect(row).toHaveAttribute("aria-pressed", "true"));
    },
    regions: progress(device),
  },
  {
    state: "cog-progress-quiet",
    devices: [device],
    draw: cognitiveMap("brief"),
    settle: async () => {
      await progressOpen();
      await userEvent.click(screen.getByRole("button", { name: "A week back" }));
      await screen.findByText("Nothing new this week");
    },
    regions: progress(device),
  },
  {
    state: "cog-progress-playing",
    devices: [device],
    draw: cognitiveMap("brief"),
    settle: async () => {
      await progressOpen();
      weekChosen(5);
      // The next week's step held for the snapshot, as the mockup holds it; Testing Library's
      // waits would hold too, on a timer of their own.
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      await userEvent.click(screen.getByRole("button", { name: "Play by week" }));
      expect(screen.getByRole("button", { name: "Pause" })).toBeVisible();
    },
    regions: progress(device),
  },
  {
    state: "cog-progress-loading",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "held"),
    settle: async () => {
      await goalDrawn();
      await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
      await waitFor(() => expect(document.querySelector(".nt-prog-rows")).toBeTruthy());
    },
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...progress(device, true)],
  },
  {
    state: "cog-progress-error",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "failed"),
    settle: async () => {
      await goalDrawn();
      await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
      await screen.findByRole("alert");
    },
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...progressCard(true)],
  },
  {
    state: "cog-progress-empty",
    devices: [device],
    draw: cognitiveMap("fresh"),
    settle: async () => {
      await goalDrawn();
      await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
      await screen.findByRole("heading", { name: "No history yet" });
    },
    regions: [...cogHead(device, true), ...cogGoal(device, false), ...progressCard(false)],
  },
  {
    state: "cog-portrait",
    devices: [device],
    draw: cognitiveMap("brief"),
    settle: portraitOpen,
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...portrait()],
  },
  {
    state: "cog-portrait-loading",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "held"),
    settle: async () => {
      await goalDrawn();
      await userEvent.click(screen.getByRole("tab", { name: "Portrait" }));
      await waitFor(() => expect(document.querySelector(".nt-port-sk-value")).toBeTruthy());
    },
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...portrait(true)],
  },
  {
    state: "cog-portrait-empty",
    devices: [device],
    draw: cognitiveMap("fresh"),
    settle: portraitOpen,
    regions: [...cogHead(device, true), ...cogGoal(device, false), ...portrait()],
  },
  {
    state: "cog-portrait-young",
    devices: [device],
    draw: cognitiveMap("young"),
    settle: portraitOpen,
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...portrait()],
  },
  {
    state: "cog-portrait-error",
    devices: [device],
    draw: cognitiveMap("brief", BRIEF_GOAL, "brief", "failed"),
    settle: async () => {
      await goalDrawn();
      await userEvent.click(screen.getByRole("tab", { name: "Portrait" }));
      await screen.findByRole("alert");
    },
    regions: [...cogHead(device, true), ...cogGoal(device, true), ...portraitFailed()],
  },
  {
    state: "cog-fresh",
    devices: [device],
    draw: cognitiveMap("fresh"),
    settle: async () => {
      await goalDrawn();
      await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
      await userEvent.click(await screen.findByRole("button", { name: "Open Skills" }));
      await profileDrawn();
    },
    regions: [
      ...cogHead(device, true),
      ...cogGoal(device, false),
      ...cogProfile(device, { filter: false }),
    ],
  },
  {
    state: "cog-empty",
    devices: [device],
    draw: cognitiveMap("none"),
    settle: () => screen.findByRole("heading", { name: "No subjects yet" }),
    regions: [
      {
        name: "the heading",
        mockup: { css: ".cm-h1" },
        app: { css: ".nt-screen-titles > h1" },
        followsText: "start",
      },
      {
        name: "the card",
        mockup: { css: "section:has(#cm-none-title)" },
        app: { css: ".nt-cog-empty" },
      },
      {
        name: "the card's title",
        mockup: { css: "#cm-none-title" },
        app: { css: ".nt-cog-empty-title" },
        followsText: "centre",
      },
      {
        name: "Open Subjects",
        mockup: { css: "section:has(#cm-none-title) .cm-change" },
        app: { css: "button.nt-cog-open" },
      },
    ],
  },
]);

/** The skill map's head and its frame. */
const MAP: readonly Region[] = [
  {
    name: "Subjects, back",
    mockup: { css: 'button:text-is("Subjects")' },
    app: { css: "button.nt-back-link" },
    followsText: "start",
  },
  {
    name: "the heading",
    mockup: { css: 'h1:text-is("Skill map")' },
    app: { role: "heading", name: "Skill map" },
    followsText: "start",
  },
  {
    name: "the module",
    mockup: { css: 'button[aria-label^="Module: "]' },
    app: { css: "button.nt-module-pill" },
    followsText: "start",
  },
  {
    name: "the frame",
    mockup: { css: ".ph-mapframe" },
    app: { css: ".nt-map-frame" },
    differs: {
      what: ["y", "height", "font-size"],
      by: `the legend above the frame is skill-map's, inside it; ${NO_TEXT}`,
    },
  },
];

/** The lesson's top bar: its pill, Back that leaves the lesson, and its heading of two lines. */
const LESSON_BAR: readonly Region[] = [
  {
    name: "the top bar",
    mockup: { css: 'div.glass:has(> button[aria-label="Leave the lesson"])' },
    app: { css: ".nt-top-pill" },
    followsText: "start",
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "Leave the lesson",
    mockup: { css: 'div.glass > button[aria-label="Leave the lesson"]' },
    app: { css: '.nt-top-pill button[aria-label="Leave the lesson"]' },
    differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
  },
  {
    name: "the heading, which opens the segments",
    mockup: { css: "button.ph-ttl" },
    app: { css: ".nt-top-heading" },
    followsText: "start",
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the lesson's title",
    mockup: { css: "button.ph-ttl > span:first-child" },
    app: { css: ".nt-top-heading .nt-top-title" },
    followsText: "start",
  },
];

/** Ask in a lesson's row: the mockup's alone. */
const ASK_IN_LESSON: Region = {
  name: "Ask",
  mockup: { css: 'button:text-is("Ask")' },
  app: { css: 'button:text-is("Ask")' },
  differs: { what: ["missing"], by: NO_ASK },
};

/** The row of glass at the bottom, and its Continue. */
const LESSON_ROW: readonly Region[] = [
  {
    name: "the row",
    mockup: { css: ".ph-row" },
    app: { css: ".nt-lesson-row" },
    followsText: "centre",
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "Continue",
    mockup: { role: "button", name: "Continue" },
    app: { role: "button", name: "Continue" },
    followsText: "centre",
    differs: { what: ["x"], by: NO_ASK },
  },
  ASK_IN_LESSON,
];

/** The format gives a segment no title of its own: the caption is its kind. */
const NO_SEGMENT_TITLE = "a segment has no title in the format";

/** The explanation's card of reading, its caption and Read aloud. */
const EXPLANATION: readonly Region[] = [
  {
    name: "the card",
    mockup: { css: ".ph-read" },
    app: { css: '.nt-segment-body[data-kind="explanation"]' },
  },
  {
    name: "its caption",
    mockup: { css: '.ph-read span:text-is("Explanation")' },
    app: { css: ".nt-segment-body > h2" },
    followsText: "start",
  },
  {
    name: "Read aloud",
    mockup: { css: '.ph-read button[aria-label="Read aloud"]' },
    app: { css: '.nt-segment-body button[aria-label="Read aloud"]' },
    differs: { what: ["y", "font-size", "font-weight"], by: `${NO_SEGMENT_TITLE}; ${ICON_ALONE}` },
  },
];

/** Why the pop-over is shorter: the mockup's DEMO switch of the tutor's time is not the app's. */
const NO_DEMO = 'the mockup\'s switch "DEMO Tutor time used up" (its README, the last row)';

/** The segments' pop-over, its first segment and the way out of the lesson. */
const SEGMENTS: readonly Region[] = [
  {
    name: "the pop-over",
    mockup: { css: 'div.glass.nt-pop:has(nav[aria-label="Segments of the lesson"])' },
    app: { role: "dialog", name: "Segments of the lesson" },
    differs: { what: ["y", "height", "font-size"], by: `${NO_DEMO}; ${NO_TEXT}` },
  },
  {
    name: "the first segment",
    mockup: { css: 'nav[aria-label="Segments of the lesson"] > button:first-of-type' },
    app: { css: ".nt-segment-list > li:first-child > button" },
    differs: { what: ["y", "font-size", "font-weight"], by: `${NO_DEMO}; ${NO_TEXT}` },
  },
  {
    name: "Leave the lesson, in the pop-over",
    mockup: { css: 'div.nt-pop button.row:text-is("Leave the lesson")' },
    app: { css: ".nt-segments-leave" },
    followsText: "start",
    differs: { what: ["y"], by: NO_DEMO },
  },
];

/**
 * Why the canvas's row is wider on a phone: it keeps the line between Demo and the lesson's
 * Continue, which the mockup's phone hides; and why Next is paler with every part open: canvas pales
 * a button that does not act by its colour, the mockup by its opacity.
 */
const ROW_LINE = "the canvas's row keeps its line on a phone";
const PALE = "canvas pales a button that does not act by its colour, not its opacity";

/** The canvas's row of a worked example on a device, all its parts open or not. */
function exampleRow(device: Device, open = false): readonly Region[] {
  const phone = device === "phone";
  return EXAMPLE_ROW.map((region) => {
    const what: ("x" | "colour")[] = [];
    const by: string[] = [];
    if (region.name === "Next" || region.name === "Continue") {
      what.push("x");
      by.push(NO_ASK, ...(phone ? [ROW_LINE] : []));
    }
    if (open && region.name === "Next") {
      what.push("colour");
      by.push(PALE);
    }
    return what.length === 0 ? region : { ...region, differs: { what, by: by.join("; ") } };
  });
}

/** The canvas's row of a worked example: Next, Demo and the lesson's Continue. */
const EXAMPLE_ROW: readonly Region[] = [
  {
    name: "the row of Next, Demo and Continue",
    mockup: { css: 'div.glass:has(> button:text-is("Next"))' },
    app: { css: ".tools.row" },
    followsText: "centre",
    // Its words are its buttons', compared below.
    differs: { what: ["font-size"], by: "no text of its own" },
  },
  {
    name: "Next",
    mockup: { role: "button", name: "Next" },
    app: { role: "button", name: "Next" },
    followsText: "start",
  },
  {
    name: "Continue",
    mockup: { role: "button", name: "Continue" },
    app: { role: "button", name: "Continue" },
    followsText: "end",
  },
  ASK_IN_LESSON,
];

/** The end of the lesson: its card, the tile, the title, the line and the two ways on. */
const LESSON_END: readonly Region[] = [
  {
    name: "the card",
    mockup: { css: ".ph-endcard" },
    app: { css: ".nt-end > .nt-column" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the module's tile",
    mockup: { css: ".ph-endcard > span:first-child" },
    app: { css: ".nt-end-tile" },
    differs: { what: ["font-size", "font-weight"], by: "the letter is drawn by CSS" },
  },
  {
    name: "the lesson's title",
    mockup: { css: ".ph-endcard h1" },
    app: { css: ".nt-end h1" },
    followsText: "centre",
  },
  {
    name: "Lesson complete",
    mockup: { css: '.ph-endcard span:text-is("Lesson complete")' },
    app: { css: ".nt-end-done" },
    followsText: "centre",
  },
  {
    name: "Next lesson",
    mockup: { role: "button", name: "Next lesson" },
    app: { role: "button", name: "Next lesson" },
  },
  {
    name: "Solve",
    mockup: { role: "button", name: "Solve" },
    app: { role: "button", name: "Solve" },
  },
  {
    name: "Back to Home",
    mockup: { role: "button", name: "Back to Home" },
    app: { role: "button", name: "Back to Home" },
    contrast: ACCENT_TEXT,
  },
];

/** A region that differs as well by what `what` and `by` name. */
function differing(
  region: Region,
  what: NonNullable<Region["differs"]>["what"],
  by: string,
): Region {
  return {
    ...region,
    differs: {
      what: [...(region.differs?.what ?? []), ...what],
      by: region.differs === undefined ? by : `${by}; ${region.differs.by}`,
    },
  };
}

/** "Try again" in the card of "Not yet". */
const TRY_AGAIN: Region = {
  name: "Try again",
  mockup: { css: '.ph-verdict button:text-is("Try again")' },
  app: { role: "button", name: "Try again" },
  followsText: "end",
  contrast: ACCENT_TEXT,
};

/** Settings, the section for adults, at the hash: Sam's account, its owner and the children given. */
function SettingsDrawn({ kids = [] }: { readonly kids?: readonly Profile[] }) {
  const route = useRoute();
  const [profiles, setProfiles] = useState<readonly Profile[]>(() => [SAM.learner, ...kids]);
  return (
    <AdultSection
      route={route.screen === "adults" ? route : { screen: "adults", parts: [] }}
      device={memoryDevice().device}
      profiles={profiles}
      onSaved={() => {}}
      onFailed={() => {}}
      onEraseAll={async () => "erased"}
      onLegal={() => {}}
      onAdd={() => {}}
      onRestate={() => {}}
      onDeleted={(gone) => setProfiles((now) => now.filter((each) => each.profileId !== gone))}
      onAccountChanged={() => {}}
      onAccountDeleted={() => {}}
    />
  );
}

/** The steps of the export's window, as the mockup's states name them. */
type ExportStep = "build" | "again" | "stopped" | "changing" | "old" | "failed" | "ready" | "saved";

/** The time the mockup's file is named by, and the time its works were stored at. */
const EXPORTED_AT = new Date(2026, 11, 17, 12);
const STORED_AT = "2026-11-10T10:45:00Z";
/** A picture of one point, and a history of nothing: what a stored work holds. */
const POINT = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (each) => each.charCodeAt(0),
);

/** api's part of a vector of the format, its profile with so many works stored, by the ID asked for. */
async function exportPart(account: boolean, works: number, profileId = "p-1") {
  const files = readings.accepted[account ? 0 : 1]?.files as unknown as Record<string, unknown>;
  const packed = [];
  for (const [file, value] of Object.entries(files)) {
    if (!file.startsWith("api/")) continue;
    const named = Array.from({ length: works }, (_, n) => ({
      attempt_id: `attempt-${n + 1}`,
      kind: "handwriting",
      stored_at: STORED_AT,
      size_bytes: 168,
    }));
    const whole = file.includes("/profiles/")
      ? { ...(value as object), profile_id: profileId, works: named }
      : value;
    const text = typeof whole === "string" ? whole : JSON.stringify(whole);
    const name = file.slice(4).replace("p-1", profileId);
    packed.push(await pack({ name, bytes: new TextEncoder().encode(text) }));
  }
  return new Uint8Array(await writeZip(packed, EXPORTED_AT).arrayBuffer());
}

/**
 * api of an export that comes to a step and stays there: the works given until it, as many as the
 * mockup counts, and then a work that never comes, one changed, or no connection.
 */
function exportApi(
  step: ExportStep,
  more: () => Partial<ServiceImpl<typeof AccountService>> = () => ({}),
) {
  let given = 0;
  const answer = async (account: boolean, works: number, profileId?: string) => ({
    part: await exportPart(account, works, profileId),
    exportFormatVersion: step === "old" ? "15" : "14",
  });
  let stopsAt = 3;
  return routedApi((router) => {
    router.service(AccountService, {
      ...more(),
      exportProfile: ({ profileId }) => answer(false, 12, profileId),
      exportAccount: () => {
        stopsAt = 9;
        return answer(true, 16);
      },
    });
    router.service(WorkService, {
      getWork: async ({ attemptId }) => {
        given += 1;
        const goes = step === "ready" || step === "saved" || step === "failed";
        if (step === "again" && given > 1) await new Promise(() => {});
        if (step === "build" && given > stopsAt) await new Promise(() => {});
        if (step === "stopped" && given > stopsAt) throw new ConnectError("down", Code.Unavailable);
        const changed = step === "again" || step === "changing";
        return {
          work: {
            attemptId,
            kind: WorkKind.HANDWRITING,
            history: new TextEncoder().encode("[]"),
            picture: goes && step === "failed" ? new Uint8Array() : POINT,
            storedAt: timestampFromDate(changed ? EXPORTED_AT : new Date(STORED_AT)),
          },
        };
      },
    });
  });
}

/** A device in memory at the mockup's day, under Boot's own name. */
function OnDevice({ children }: { readonly children: ReactNode }) {
  const [storage] = useState(() => {
    const { device, state } = memoryDevice();
    state.time = EXPORTED_AT.getTime();
    return { device, signIn: "failed" as const };
  });
  return <StorageProvider value={storage}>{children}</StorageProvider>;
}

/** The export's window at a step, over what it is opened on. */
function exporting(step: ExportStep, of: Exported, under?: () => ReactNode) {
  return () => (
    <>
      {under?.()}
      {inLanguage(
        <OnDevice>
          <ApiProvider value={exportApi(step)}>
            <ExportWindow of={of} onSaved={() => {}} onFailed={() => {}} onClose={() => {}} />
          </ApiProvider>
        </OnDevice>,
      )}
    </>
  );
}

/** The file handed over: the browser's own download of it is stood in for. */
async function saveFile(): Promise<void> {
  const save = await screen.findByRole("button", { name: "Save the file" });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await userEvent.click(save);
  click.mockRestore();
}

/** The export's window by its title: its frame, its first button and its last. */
const exportRegions = (name: string, more: readonly Region[] = []): readonly Region[] => [
  {
    name: "the window",
    mockup: { role: "dialog", name },
    app: { role: "dialog", name },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "its last button",
    mockup: { css: "[role=dialog][aria-labelledby=ex-title] button:last-of-type" },
    app: { css: "dialog[open] .nt-ask-actions > button:last-of-type" },
  },
  ...more,
];
/** Its main button, above the last. */
const EXPORT_MAIN: Region = {
  name: "its main button",
  mockup: { css: "[role=dialog][aria-labelledby=ex-title] button:first-of-type" },
  app: { css: "dialog[open] .nt-ask-act[data-tone=main]" },
};
/** The bar of the works copied, and their count. */
const EXPORT_COUNT: readonly Region[] = [
  {
    name: "the bar",
    mockup: { css: "[role=dialog][aria-labelledby=ex-title] .st-meter" },
    app: { css: ".nt-export-meter" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the count",
    mockup: { css: "[role=dialog][aria-labelledby=ex-title] .st-meter + p" },
    app: { css: ".nt-export-count" },
  },
];
/** The file's card and its tile. */
const EXPORT_FILE: readonly Region[] = [
  {
    name: "the file's card",
    mockup: { css: "[role=dialog][aria-labelledby=ex-title] > span" },
    app: { css: ".nt-export-file" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "the file's tile",
    mockup: { css: "[role=dialog][aria-labelledby=ex-title] > span > span:first-child" },
    app: { css: ".nt-export-tile" },
    differs: {
      what: ["font-size"],
      by: "app's icons are as tall as the letters of what they stand in",
    },
  },
];

/** api of a child's deletion: `DeleteProfile` answers "deleted". */
const DELETING = exportApi("ready", () => ({ deleteProfile: () => ({}) }));

/** Settings from its page given: its list, or a page of it; with the mockup's first children given, or those named. */
function settings(
  route: readonly string[] = [],
  kids: number | readonly Profile[] = 0,
  api: Api | undefined = undefined,
) {
  return () => {
    window.location.hash = `#/adults${route.map((part) => `/${part}`).join("")}`;
    const shown = typeof kids === "number" ? KIDS.slice(0, kids) : kids;
    return inLanguage(
      <SignInProvider value={fakeSignIn("uid-1")}>
        <OnDevice>
          <ApiProvider value={api ?? (shown.length === 0 ? QUIET : DELETING)}>
            <SettingsDrawn kids={shown} />
          </ApiProvider>
        </OnDevice>
      </SignInProvider>,
    );
  };
}

/** An attempt of a child's page Tasks and mistakes: its day back from today, and its time. */
const childAttempt = (
  daysAgo: number,
  hour: number,
  minute: number,
  init: MessageInitShape<typeof AttemptRecordSchema>,
): MessageInitShape<typeof AttemptRecordSchema> => {
  const now = new Date();
  const at = timestampFromDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute),
  );
  return { task: `${OLYMPIAD}/task/t1`, begunAt: at, chosenAt: at, ...init };
};
/** The words of the mockup's module on its page Tasks and mistakes, in a language of its own. */
const CHILD_WORK = {
  en: {
    figures: "How many triangles or squares",
    numbers: "Pyramids, magic figures, targets",
    heavier: "Which is heavier",
    gaps: "Posts and gaps",
    signs: "Find it by its signs",
    traps: [
      [
        "Counts only the small pieces that the lines cut, and none of the figures made of several pieces, the whole figure among them.",
        "Big figures count too. Look for the ones made of small pieces.",
      ],
      [
        "Lands one place, step or thing too far or too short. Counts the starting day, hour or square as a step, gives every post of a line a gap, or misses or adds one when counting on.",
        "Count again slowly, one step at a time. Does the start count?",
      ],
    ],
  },
  ru: {
    figures: "Сколько треугольников или квадратов",
    numbers: "Пирамиды, магические фигуры, мишени",
    heavier: "Что тяжелее",
    gaps: "Столбы и промежутки",
    signs: "Найди по признакам",
    traps: [
      [
        "Считает только маленькие части, на которые режут линии, и не считает фигуры из нескольких частей, в том числе всю фигуру.",
        "Большие фигуры тоже считаются. Найди фигуры из маленьких частей.",
      ],
      [
        "Попадает на одно место, шаг или предмет дальше или ближе, чем нужно. Считает шагом начальный день, час или клетку, даёт каждому столбу линии по промежутку или при счёте дальше теряет либо добавляет один.",
        "Посчитай ещё раз медленно, шаг за шагом. Считается ли начало?",
      ],
    ],
  },
} as const;

/** What GetProgress answers of Comet: the mockup's two mistakes and the attempts of two days, more behind them. */
function childProgress(language: Language): MessageInitShape<typeof GetProgressResponseSchema> {
  const said = CHILD_WORK[language];
  const solved = (skill: string, wrongAnswers = 0) => ({
    closeReason: CloseReason.CORRECT,
    skillTitles: [skill],
    wrongAnswers,
  });
  return {
    repeatingTraps: said.traps.map(([description, trapAdvice], i) => ({
      trap: `${OLYMPIAD}/trap/t${i + 1}`,
      description,
      trapAdvice,
      attemptCount: 3 - i,
      lastClosedAt: childAttempt(21 + 3 * i, 17, 0, {}).begunAt,
    })),
    attempts: [
      childAttempt(0, 16, 20, { reasonCode: ReasonCode.CONSOLIDATION }),
      childAttempt(0, 16, 5, { ...solved(said.figures, 2), reasonCode: ReasonCode.TO_GOAL }),
      childAttempt(0, 15, 52, { ...solved(said.numbers), reasonCode: ReasonCode.NEW_SKILL }),
      childAttempt(21, 17, 31, {
        ...solved(said.heavier),
        reasonCode: ReasonCode.REPETITION,
        grownUp: true,
      }),
      childAttempt(21, 17, 20, {
        closeReason: CloseReason.LEFT,
        reasonCode: ReasonCode.SKILL_CHOSEN,
      }),
      childAttempt(21, 17, 8, { ...solved(said.gaps, 1), reasonCode: ReasonCode.TO_GOAL }),
      childAttempt(21, 16, 45, {
        ...solved(said.signs),
        lesson: `${OLYMPIAD}/lesson/signs`,
        lessonTitle: said.signs,
        reasonCode: ReasonCode.LESSON_CHOSEN,
      }),
    ],
    nextPageToken: "more",
  };
}

/** A child's page Tasks and mistakes: read, being read, not read, or with nothing solved. */
function childWork(
  step: "read" | "loading" | "failed" | "none" = "read",
  language: Language = "en",
) {
  return () => {
    window.location.hash = "#/adults";
    const api = routedApi((router) => {
      router.service(AccountService, {});
      router.service(ModuleService, {
        listConnectedModules: () => ({
          modules: [{ moduleId: OLYMPIAD, packageDigest: "sha256:0" }],
        }),
      });
      router.service(ProgressService, {
        getProgress: async () => {
          if (step === "loading") await new Promise(() => {});
          if (step === "failed") throw new ConnectError("down", Code.Unavailable);
          return step === "none" ? {} : childProgress(language);
        },
      });
    });
    return inLanguage(
      <SignInProvider value={fakeSignIn("uid-1")}>
        <OnDevice>
          <ApiProvider value={api}>
            <PackagesProvider value={OLYMPIAD_PACKAGE}>
              <SettingsDrawn kids={KIDS} />
            </PackagesProvider>
          </ApiProvider>
        </OnDevice>
      </SignInProvider>,
      language,
    );
  };
}

/** Comet's page Tasks and mistakes, opened from the list by its rows, no row under the pointer. */
async function openWork(language: Language = "en"): Promise<void> {
  const words = WORDS[language];
  await userEvent.click(await screen.findByRole("button", { name: /^Comet / }));
  await userEvent.click(await screen.findByRole("button", { name: words.text("progress.title") }));
  await screen.findByRole("heading", { level: 1, name: words.text("progress.title") });
  await away();
}
/** The page read, its rows drawn. */
async function workRead(language: Language = "en"): Promise<void> {
  await openWork(language);
  await screen.findByText(CHILD_WORK[language].heavier);
}

/** The page's nth group in app, not of the list beside it. */
const WORK_SEC = (group: number) =>
  `main section.nt-set-sec:nth-of-type(${group}):not(.nt-set-side *)`;
/** A row of the page: its nth group's nth row. */
const workRow = (name: string, group: number, nth: number, more: Partial<Region> = {}): Region => ({
  name,
  mockup: { css: `.st-kid > .st-sec:nth-of-type(${group}) .st-row:nth-of-type(${nth})` },
  app: {
    css: `${WORK_SEC(group)} > .nt-set-group > .nt-set-row:nth-of-type(${nth})`,
  },
  ...more,
});
/** The page's regions, by language: the mistakes, a day, a row of each make. */
const WORK_REGIONS: readonly Region[] = [
  {
    name: "the group of the mistakes",
    mockup: { css: ".st-kid > .st-sec:nth-of-type(1) .st-group" },
    app: { css: `${WORK_SEC(1)} > .nt-set-group` },
  },
  {
    name: "the caption of the first day",
    mockup: { css: ".st-kid > .st-sec:nth-of-type(2) .st-head" },
    app: { css: `${WORK_SEC(2)} > .nt-set-head` },
    followsText: "start",
  },
  {
    name: "the first day's group",
    mockup: { css: ".st-kid > .st-sec:nth-of-type(2) .st-group" },
    app: { css: `${WORK_SEC(2)} > .nt-set-group` },
  },
  workRow("a task solved with mistakes", 2, 2),
  {
    name: "an attempt of grown-up mode",
    mockup: { css: ".st-kid .st-row:has(.st-mark)" },
    app: { css: ".nt-work-row:has(.nt-work-grown)" },
  },
  {
    name: "the words of grown-up mode",
    mockup: { css: ".st-kid .st-mark" },
    app: { css: ".nt-work-grown" },
    followsText: "start",
  },
];
/** The window of a mistake. */
const trapWindow = (name: string, done: string): readonly Region[] => [
  {
    name: "the window",
    mockup: { role: "dialog", name },
    app: { role: "dialog", name },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "its button",
    mockup: { role: "button", name: done },
    app: { role: "button", name: done },
  },
];

/** The api of the own key's page: Anthropic alone takes one, as the mockup draws it. */
const KEY_API = routedApi((router) =>
  router.service(AccountService, {
    listOwnKeyProviders: () => ({ providers: [{ provider: "anthropic", name: "Anthropic" }] }),
  }),
);

/** The own key's page with Sam's profile open: a key connected and kept, or none. */
function ownKey(connected: boolean) {
  return () => {
    window.location.hash = "#/adults/own-key";
    // A synthetic key: no provider issued it.
    let kept: KeptKey | undefined = connected
      ? { provider: "anthropic", name: "Anthropic", key: "sk-ant-synthetic-7f3a", last4: "7f3a" }
      : undefined;
    const holder = new KeyHolder({
      read: async () => kept,
      keep: async (_, key) => {
        kept = key;
        return "saved";
      },
      drop: async () => {
        kept = undefined;
      },
    });
    void holder.open(SAM.learner.profileId);
    return inLanguage(
      <ApiProvider value={KEY_API}>
        <KeyHolderProvider holder={holder}>
          <SettingsDrawn />
        </KeyHolderProvider>
      </ApiProvider>,
    );
  };
}

/** Why the page's heading is wider than the mockup's: it names whose page it is. */
const WHOSE =
  "the heading of a profile's page says whose it is, \"Profile: Sam\", the mockup's the name";
/** Why a row's words are not the mockup's: app keeps the words of its documents. */
const APP_WORDS =
  'app\'s own words: "This device", "Pseudonym", "Default mode", the mockup\'s "This iPad", "Name", "Each task begins"';
/** Why the close is not the mockup's: app's close of its closed list of icon buttons, on every sheet. */
const CLOSE = "app's close of its closed list of icon buttons, its glass ring a shadow";
/** Why Save waiting for a change is darker than the mockup's: its words keep the contrast of text. */
const SAVE_WAITS =
  "Save waiting for a change keeps the contrast of text, 4.5:1, the mockup's the grey of a switched-off control";

/** The section's list: its heading, its close, the owner's row, Add a learner, the group of the device and the link Privacy. */
function listOf(device: Device): readonly Region[] {
  const side = device === "ipad" ? ".nt-set-side" : "main.nt-settings-list";
  return [
    {
      name: "the heading Settings",
      mockup: { css: ".st-sidehead h1" },
      app: { css: device === "ipad" ? ".nt-set-side-title" : "main h1" },
      followsText: "start",
    },
    {
      name: "the close",
      mockup: { role: "button", name: "Close the settings" },
      app: { role: "button", name: "Close the settings" },
      differs: {
        what: [
          "border",
          "font-size",
          "font-weight",
          // On a phone app's close is filled, as every close of a page alone is.
          ...(device === "ipad" ? [] : (["background"] as const)),
        ],
        by: CLOSE,
      },
    },
    {
      name: "the owner's row",
      mockup: { css: '.st-side .st-prof[aria-label^="Sam, your profile"]' },
      app: { css: `${side} .nt-set-profiles .nt-set-row:first-child` },
    },
    {
      name: "the group of the device, the language and the key",
      mockup: { css: ".st-side > .st-group:nth-child(3)" },
      app: { css: `${side} > section:nth-of-type(2) > .nt-set-group` },
      differs: {
        what: ["height"],
        by: "the own key is the owner's as an adult learner: Sam's account has it",
      },
    },
    {
      name: "the quiet link Privacy",
      mockup: { css: ".st-side > button" },
      app: { css: `${side} > p.nt-set-foot > button` },
    },
    {
      name: "the row Account",
      mockup: { role: "button", name: "Account" },
      app: { role: "button", name: "Account" },
    },
    {
      name: "Add a learner",
      mockup: { css: ".st-side button.st-row:has(#st-add-sub)" },
      app: { css: `${side} .nt-set-add` },
    },
  ];
}

/**
 * The pointer and the focus leave the list's rows, which the mockup draws neither hovered nor
 * focused: the pointer a state before left over a row, and a deletion puts the focus on the first.
 */
async function away(): Promise<void> {
  const heading = document.querySelector<HTMLElement>(".nt-set-side-title, main h1");
  if (heading !== null) await userEvent.hover(heading);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/** Why a child's row of the age stands lower: app's pseudonym is a field with its note above it. */
const AGE_LOWER =
  "app's pseudonym is a field of its own group with its note under it, the mockup's a row";
/** Why a child's Delete profile stands elsewhere on its page: what stands above it differs. */
const DELETE_LOWER =
  "app's page holds the notes of its pseudonym and voicing and its tutor time above it";

/** The question of a deletion and the fresh sign-in, the mockup's window and app's dialog. */
const askWindow = (name: string): Region => ({
  name: "the window",
  mockup: { role: "alertdialog", name },
  app: { role: "alertdialog", name },
  differs: { what: ["font-size"], by: NO_TEXT },
});

/**
 * A profile's page beside the list or alone: its bar, Save — waiting for a change, or lit by one —,
 * its avatar and its group of hints.
 */
/** The group Language of a profile's page: a tick a language, the profile's own ticked. */
const LANGUAGE_GROUP: Region = {
  name: "the group Language",
  mockup: { css: ".st-col > .st-sec:has(.st-label[lang=ru]) > .st-group" },
  app: { css: "form > section:has(label[lang=ru]) > .nt-set-group" },
  differs: { what: ["y"], by: APP_WORDS },
};

const profilePage = (lit: boolean): readonly Region[] => [
  {
    name: "the page's heading",
    mockup: { css: ".st-bar h2" },
    app: { css: "main h1" },
    followsText: "centre",
    differs: { what: ["x"], by: WHOSE },
  },
  {
    name: "Save",
    mockup: { css: ".st-save" },
    app: { css: ".nt-set-save" },
    followsText: "end",
    ...(lit ? { contrast: ACCENT_TEXT } : { differs: { what: ["colour"], by: SAVE_WAITS } }),
  },
  {
    name: "the avatar",
    mockup: { css: ".st-av-big" },
    app: { css: ".nt-set-hero .nt-avatar" },
  },
  LANGUAGE_GROUP,
  {
    name: "the group Hints",
    mockup: { css: ".st-col > .st-sec:nth-child(4) > .st-group" },
    app: { css: "form > section:nth-of-type(3) > .nt-set-group" },
    differs: { what: ["y"], by: APP_WORDS },
  },
  {
    name: "the group Answers",
    mockup: { css: ".st-col > .st-sec:nth-child(5) > .st-group" },
    app: { css: "form > section:nth-of-type(4) > .nt-set-group" },
    differs: { what: ["y"], by: APP_WORDS },
  },
];

/** Opens a profile's page from the list by its name: on the iPad beside it, on the phone in its place. */
async function openProfileRow(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole("button", { name: new RegExp(`^${name} `) }));
  await screen.findByRole("heading", { level: 1, name: `Profile: ${name}` });
}

/** Comet's page, its deletion pressed and, past the question, Delete. */
async function toDelete(signIn: boolean): Promise<void> {
  await openProfileRow("Comet");
  await userEvent.click(screen.getByRole("button", { name: "Delete profile" }));
  if (signIn) await userEvent.click(screen.getByRole("button", { name: "Delete" }));
}

/** The mockup's children a year on: Comet shut till the age is given again, Juniper's due, Pebble waiting. */
const AGE_KIDS = [
  create(ProfileSchema, {
    profileId: "c1",
    pseudonym: "Comet",
    avatar: "rocket",
    country: "US",
    consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.AGE },
  }),
  create(ProfileSchema, {
    profileId: "c2",
    pseudonym: "Juniper",
    avatar: "leaf",
    country: "US",
    ageCheckDue: true,
  }),
  KIDS[2] ?? create(ProfileSchema),
];

/** Why the parts under the line stand lower: app's line names "United States", the mockup's "the United States". */
const CONFIRM_LEDE = "the line above in app's words, its own line height";
/** Why the withdrawal's red is not the mockup's: app's red on the sky, which its contrast test holds. */
const SKY_RED = "app's red on the sky, --nt-sky-error, held to 4.5:1 by its contrast test";

const SETTINGS: readonly Compared[] = [
  ...DEVICES.map(
    (device): Compared => ({
      state: "settings",
      devices: [device],
      draw: settings(),
      regions: [...listOf(device), ...(device === "ipad" ? profilePage(false) : [])],
    }),
  ),
  ...DEVICES.flatMap((device): Compared[] => {
    const side = device === "ipad" ? ".nt-set-side" : "main.nt-settings-list";
    const row = (n: number, name: string): Region => ({
      name,
      mockup: { css: `.st-side .st-group:nth-child(2) > button.st-prof:nth-child(${n})` },
      app: { css: `${side} .nt-set-profiles .nt-set-row:nth-child(${n})` },
    });
    return [
      {
        state: "settings-children",
        devices: [device],
        draw: settings([], 2),
        settle: away,
        regions: [...listOf(device), row(2, "Comet's row"), row(3, "Juniper's row")],
      },
      {
        state: "settings-full",
        devices: [device],
        draw: settings([], 3),
        settle: away,
        regions: [...listOf(device), row(4, "Pebble's row, waiting for their own consent")],
      },
      {
        state: "settings-deleted",
        devices: [device],
        // The list as the deletion leaves it: Juniper and Pebble, and the row open again.
        draw: settings([], 3),
        settle: async () => {
          await toDelete(true);
          await userEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
          await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
          await screen.findByText("A child or a teen");
          await away();
        },
        regions: [...listOf(device), row(2, "Juniper's row")],
      },
    ];
  }),
  {
    state: "settings-child-age",
    draw: settings([], AGE_KIDS),
    settle: () => openProfileRow("Juniper"),
    regions: [
      {
        name: "the page's heading",
        mockup: { css: ".st-bar h2" },
        app: { css: "main h1" },
        followsText: "centre",
        differs: { what: ["x"], by: WHOSE },
      },
      {
        name: "Age and country",
        mockup: { css: ".st-col > section.st-sec:nth-of-type(2) .st-row" },
        app: { role: "button", name: "Age and country United States" },
        differs: { what: ["y"], by: AGE_LOWER },
      },
    ],
  },
  {
    state: "settings-child",
    draw: settings([], 3),
    settle: () => openProfileRow("Comet"),
    regions: [
      {
        name: "the page's heading",
        mockup: { css: ".st-bar h2" },
        app: { css: "main h1" },
        followsText: "centre",
        differs: { what: ["x"], by: WHOSE },
      },
      {
        name: "the avatar",
        mockup: { css: ".st-av-big" },
        app: { css: ".nt-set-hero .nt-avatar" },
      },
      {
        name: "Tasks and mistakes",
        mockup: { role: "button", name: "Tasks and mistakes" },
        app: { role: "button", name: "Tasks and mistakes" },
        differs: { what: ["y"], by: AGE_LOWER },
      },
      {
        name: "Export the profile",
        mockup: { role: "button", name: "Export the profile" },
        app: { role: "button", name: "Export the profile" },
        contrast: ACCENT_TEXT,
        differs: { what: ["y"], by: DELETE_LOWER },
      },
      {
        name: "Deactivate profile",
        mockup: { role: "button", name: "Deactivate profile" },
        app: { role: "button", name: "Deactivate profile" },
        differs: { what: ["y"], by: DELETE_LOWER },
      },
      {
        name: "Delete profile",
        mockup: { role: "button", name: "Delete profile" },
        app: { role: "button", name: "Delete profile" },
        differs: { what: ["y"], by: DELETE_LOWER },
      },
    ],
  },
  ...(["en", "ru"] as const).flatMap((language): Compared[] => {
    const ending = language === "en" ? "" : "-ru";
    const words = WORDS[language];
    return [
      {
        state: `settings-work${ending}`,
        draw: childWork("read", language),
        settle: () => workRead(language),
        regions: WORK_REGIONS,
      },
      {
        state: `settings-work-mistake${ending}`,
        draw: childWork("read", language),
        settle: async () => {
          await workRead(language);
          const [first] = CHILD_WORK[language].traps;
          await userEvent.click(screen.getByText(first[0]));
          await screen.findByRole("dialog", { name: words.text("progress.trap-title") });
        },
        regions: trapWindow(words.text("progress.trap-title"), words.text("progress.done")),
      },
      {
        state: `settings-work-none${ending}`,
        draw: childWork("none", language),
        settle: async () => {
          await openWork(language);
          await screen.findByText(words.text("progress.none"));
        },
        regions: [
          {
            name: "the card of nothing solved",
            mockup: { css: ".st-none" },
            app: { css: ".nt-work-none" },
            differs: {
              what: ["font-size", "colour"],
              by: "no text of its own: its lines have theirs",
            },
          },
          {
            name: "its first line",
            mockup: { css: ".st-none b" },
            app: { css: ".nt-work-none-title" },
            followsText: "centre",
          },
          {
            name: "its second line",
            mockup: { css: ".st-none span" },
            app: { css: ".nt-work-none-title + p" },
            followsText: "centre",
          },
        ],
      },
    ];
  }),
  {
    state: "settings-work-loading",
    draw: childWork("loading"),
    settle: () => openWork(),
    regions: [
      {
        name: "the shapes of the mistakes",
        mockup: { css: ".st-kid > .st-sec:nth-of-type(1) .st-group" },
        app: { css: `${WORK_SEC(1)} > .nt-set-group` },
      },
      {
        name: "the shapes of the attempts",
        mockup: { css: ".st-kid > .st-sec:nth-of-type(2) .st-group" },
        app: { css: `${WORK_SEC(2)} > .nt-set-group` },
      },
    ],
  },
  {
    state: "settings-work-failed",
    draw: childWork("failed"),
    settle: async () => {
      await openWork();
      await screen.findByRole("button", { name: "Try again" }, { timeout: 30_000 });
    },
    regions: [
      {
        name: "the card of the failure",
        mockup: { css: ".st-fail" },
        app: { css: ".nt-work-failed" },
      },
      {
        name: "Try again",
        mockup: { role: "button", name: "Try again" },
        app: { role: "button", name: "Try again" },
        followsText: "centre",
        differs: {
          what: ["y", "font-size"],
          by: "app's one look of a part not read, on every screen",
        },
      },
    ],
  },
  {
    state: "settings-delete",
    draw: settings([], 3),
    settle: () => toDelete(false),
    regions: [
      askWindow("Delete Comet’s profile?"),
      askButton("its Delete", 1, "danger"),
      askButton("its Export first", 2, "link"),
      {
        name: "its Cancel",
        mockup: { css: "[role=alertdialog] button:last-of-type" },
        app: { css: "[role=alertdialog] button.nt-ask-plain" },
      },
    ],
  },
  {
    state: "settings-delete-signin",
    draw: settings([], 3),
    settle: () => toDelete(true),
    regions: [
      askWindow("Sign in again"),
      {
        name: "Google's button",
        mockup: { css: "[role=alertdialog] button:nth-of-type(1)" },
        app: { css: "[role=alertdialog] button.nt-ask-google" },
      },
      {
        name: "its Cancel",
        mockup: { css: "[role=alertdialog] button:last-of-type" },
        app: { css: "[role=alertdialog] button.nt-ask-plain" },
      },
    ],
  },
  ...(
    [
      ["who-pin-forgot", undefined],
      ["who-pin-none", PIN_NONE],
    ] as const
  ).map(
    ([state, why]): Compared => ({
      state,
      draw: () => whoForgot(why),
      regions: [
        askWindow("Sign in again"),
        {
          name: "Google's button",
          mockup: { css: "[role=alertdialog] button:nth-of-type(1)" },
          app: { css: "[role=alertdialog] button.nt-ask-google" },
        },
        {
          name: "its Cancel",
          mockup: { css: "[role=alertdialog] button:last-of-type" },
          app: { css: "[role=alertdialog] button.nt-ask-plain" },
        },
      ],
    }),
  ),
  {
    state: "settings-profile",
    draw: settings(),
    settle: async () => {
      // The phone's list leads to the page; on the iPad it stands beside the list.
      const row = screen.queryByRole("button", { name: "Sam Your profile", current: false });
      if (document.querySelector(".nt-set-side") === null && row !== null)
        await userEvent.click(row);
      await userEvent.click(await screen.findByRole("radio", { name: "Questions only" }));
    },
    regions: profilePage(true),
  },
  {
    state: "settings-language",
    draw: settings([], 3),
    settle: async () => {
      await openProfileRow("Comet");
      await userEvent.click(screen.getByRole("radio", { name: "Русский" }));
    },
    regions: [LANGUAGE_GROUP],
  },
  {
    state: "settings-unsaved",
    draw: settings(),
    settle: async () => {
      const row = screen.queryByRole("button", { name: "Sam Your profile", current: false });
      if (document.querySelector(".nt-set-side") === null && row !== null)
        await userEvent.click(row);
      await userEvent.click(await screen.findByRole("radio", { name: "Questions only" }));
      // The phone's page leaves by its way back, the iPad's by the close: the question is the same.
      const back = document.querySelector<HTMLElement>(".nt-set-back");
      await userEvent.click(back ?? screen.getByRole("button", { name: "Close the settings" }));
    },
    regions: [
      {
        name: "the question, Save changes?",
        mockup: { role: "alertdialog", name: "Save changes?" },
        app: { role: "alertdialog", name: "Save changes?" },
        differs: { what: ["font-size"], by: NO_TEXT },
      },
      {
        name: "its Save",
        mockup: { css: "[role=alertdialog] button:nth-of-type(1)" },
        app: { css: "[role=alertdialog] button.nt-unsaved-save" },
      },
      {
        name: "its Don’t Save",
        mockup: { css: "[role=alertdialog] button:nth-of-type(2)" },
        app: { css: "[role=alertdialog] button.nt-unsaved-drop" },
      },
    ],
  },
  {
    state: "settings-device",
    draw: settings(["device"]),
    regions: [
      {
        name: "the page's heading",
        mockup: { css: ".st-bar h2" },
        app: { css: "main h1" },
        followsText: "centre",
        differs: { what: ["x"], by: APP_WORDS },
      },
    ],
  },
];

/** The page's heading, in the middle of its bar. */
const KEY_HEADING: Region = {
  name: "the page's heading",
  mockup: { css: ".st-bar h2" },
  app: { css: "main h1" },
  followsText: "centre",
};

/** The group under the key's form or its actions: what happens to the key, four rows. */
const ABOUT_KEY: Region = {
  name: "the group About the key",
  mockup: { css: ".st-col > .st-sec:last-child > .st-group" },
  app: { css: ".nt-set-about > .nt-set-group" },
};

/** "Who's learning?" a year on. */
function whoAgeDue() {
  return inLanguage(
    <ChooseScreen
      profiles={[
        create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Sam", avatar: "wave" }),
        ...AGE_KIDS,
      ]}
      first={false}
      onChoose={() => {}}
      onAdd={() => {}}
      onSignOut={() => {}}
    />,
  );
}

/** The steps of Comet's age given again, at the step given. */
function ageAgain(step: "age" | "consent", age?: number, mark = false) {
  return () => {
    const comet = AGE_KIDS[0] ?? create(ProfileSchema);
    const first = ageFlow(comet);
    const held = {
      current: {
        ...first,
        step,
        mark,
        draft: { ...first.draft, ...(age === undefined ? {} : { age }) },
      },
    };
    return inLanguage(
      <ApiProvider value={CHILDREN_API}>
        <AgeAgain
          held={held}
          profile={comet}
          onRestated={() => {}}
          onFailed={() => {}}
          onClose={() => {}}
          onWhole={() => {}}
        />
      </ApiProvider>,
    );
  };
}

/** Pebble, whose parent's consent stands, asked for their own. */
function teenConfirm() {
  return inLanguage(
    <ApiProvider value={TEEN_API}>
      <OwnConsent
        learner={create(ProfileSchema, {
          profileId: "c3",
          pseudonym: "Pebble",
          avatar: "star",
          ageCategory: "from_consent_to_18",
          country: "US",
          consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.OWN },
        })}
        onGiven={() => {}}
        onFailed={() => {}}
        onNotNow={() => {}}
        onWhole={() => {}}
        onWithdrawn={() => {}}
      />
    </ApiProvider>,
  );
}

/** The age given again, and a teen whose parent's consent stands. */
const AGE_AGAIN: readonly Compared[] = [
  ...DEVICES.map(
    (device): Compared => ({
      state: "who-age-due",
      devices: [device],
      draw: whoAgeDue,
      regions: [
        ...whoChildren(
          device,
          "3 of 3 children. To add another, delete a profile in Settings.",
          "3 of 3 children. To add another, delete a profile in Settings",
        ),
        {
          name: "the lock on Comet's avatar",
          mockup: {
            css: '.ph-prow > button.pf:nth-of-type(2) .ph-pav > span[style*="border-radius: 19px"]',
          },
          app: { css: ".nt-learners > li:nth-child(2) .nt-learner-lock" },
          ...(device === "phone" ? { differs: { what: ["y"], by: ROW_FOLLOWS } } : {}),
        },
        {
          name: "Juniper's profile",
          mockup: { css: ".ph-prow > button.pf:nth-of-type(3)" },
          app: { css: ".nt-learners > li:nth-child(3)" },
          ...(device === "phone" ? { differs: { what: ["y"], by: ROW_FOLLOWS } } : {}),
        },
      ],
    }),
  ),
  {
    state: "who-age-pin",
    draw: whoPin("To give Comet’s age again"),
    regions: pinCard("To give Comet’s age again.", "To give Comet’s age again"),
  },
  {
    state: "who-age",
    draw: ageAgain("age"),
    regions: [
      ...addCard("Comet’s age · 1 of 2"),
      addHeading("Age and country"),
      {
        name: "the fields",
        mockup: { css: ".ph-owncol > div:has(button[aria-expanded])" },
        app: { css: ".nt-rows" },
      },
      {
        name: "Continue",
        mockup: { role: "button", name: "Continue" },
        app: { role: "button", name: "Continue" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "who-age-consent",
    draw: ageAgain("consent", 9, true),
    settle: () => screen.findByText(PARENT_GIST),
    regions: [
      ...addCard("Comet’s age · 2 of 2"),
      addHeading("A parent’s consent"),
      {
        name: "the gist",
        mockup: { role: "region", name: "The gist of the parent’s consent" },
        app: { role: "region", name: "The gist of the parent’s consent" },
      },
      {
        name: "the owner's mark",
        mockup: { role: "checkbox", name: "I am Comet’s parent or legal guardian and I agree" },
        app: { css: ".nt-add-mark" },
      },
      {
        name: "Give the age",
        mockup: { role: "button", name: "Give the age" },
        app: { role: "button", name: "Give the age" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "teen-confirm",
    draw: teenConfirm,
    settle: () => screen.findByText(TEEN_GIST),
    regions: [
      ...OWN_CARD,
      {
        name: "the gist",
        mockup: { role: "region", name: "The gist of your consent" },
        app: { role: "region", name: "The gist of your consent" },
        differs: { what: ["y"], by: CONFIRM_LEDE },
      },
      {
        name: "I agree",
        mockup: { role: "button", name: "I agree" },
        app: { role: "button", name: "I agree" },
        differs: { what: ["y"], by: `${SHIFTED}; ${CONFIRM_LEDE}` },
      },
      {
        name: "Withdraw my consent",
        mockup: { role: "button", name: "Withdraw my consent" },
        app: { role: "button", name: "Withdraw my consent" },
        followsText: "centre",
        differs: { what: ["y", "colour"], by: `${SHIFTED}; ${CONFIRM_LEDE}; ${SKY_RED}` },
      },
    ],
  },
  {
    state: "teen-confirm-withdraw",
    draw: teenConfirm,
    settle: async () => {
      await screen.findByText(TEEN_GIST);
      await userEvent.click(screen.getByRole("button", { name: "Withdraw my consent" }));
    },
    regions: [
      askWindow("Withdraw your consent, Pebble?"),
      askButton("its Withdraw", 1, "danger"),
      askButton("its Export first", 2, "link"),
    ],
  },
];

/** A teen's own consent, and its withdrawal from their menu. */
const OWN_CONSENT: readonly Compared[] = [
  {
    state: "teen-consent",
    draw: ownConsent(TEEN_API),
    settle: () => screen.findByText(TEEN_GIST),
    regions: [
      ...OWN_CARD,
      {
        name: "the gist",
        mockup: { role: "region", name: "The gist of your consent" },
        app: { role: "region", name: "The gist of your consent" },
      },
      {
        name: "I agree",
        mockup: { role: "button", name: "I agree" },
        app: { role: "button", name: "I agree" },
        differs: { what: ["y"], by: SHIFTED },
      },
      {
        name: "Not now",
        mockup: { role: "button", name: "Not now" },
        app: { role: "button", name: "Not now" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "teen-consent-loading",
    draw: ownConsent(TEEN_READING),
    regions: [
      ...OWN_CARD,
      {
        name: "the gist's shapes",
        mockup: { css: ".ph-gistbox[aria-busy]" },
        app: { css: ".nt-gist[aria-busy]" },
      },
      {
        name: "I agree, shut",
        mockup: { role: "button", name: "I agree" },
        app: { role: "button", name: "I agree" },
        differs: { what: ["y"], by: SHIFTED },
      },
    ],
  },
  {
    state: "teen-consent-menu",
    draw: () => teenHome(),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Pebble, profile menu" })),
    regions: TEEN_MENU,
  },
  {
    state: "teen-consent-withdraw",
    draw: () => teenHome(),
    settle: async () => {
      await userEvent.click(screen.getByRole("button", { name: "Pebble, profile menu" }));
      await userEvent.click(screen.getByRole("button", { name: "Withdraw my consent" }));
    },
    regions: [
      askWindow("Withdraw your consent, Pebble?"),
      askButton("its Withdraw", 1, "danger"),
      askButton("its Export first", 2, "link"),
      {
        name: "its Cancel",
        mockup: { css: "[role=alertdialog] button:last-of-type" },
        app: { css: "[role=alertdialog] button.nt-ask-plain" },
      },
    ],
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "teen-consent-withdrawn",
      devices: [device],
      draw: whoWith(2),
      regions: [
        ...whoChildren(
          device,
          `Choose a profile. Yours opens with the PIN while children learn on this ${deviceName(device)}.`,
          WHO_LOCKED,
        ),
        ...addCardOn(device),
      ],
    }),
  ),
];

/** The version in force of a text written for a learner, or of the consent to keeping works. */
function learnersText(id: keyof typeof LEARNER_GISTS, language: Language): LegalText {
  return create(LegalTextSchema, {
    id,
    version: 2,
    inForceSince: "2026-12-17",
    body: "# A text\n",
    summary: LEARNER_GISTS[id][language],
    summaryLanguage: language,
  });
}

/** api with the texts written for a learner and the consent to keeping works, in one language. */
function learnersTexts(language: Language) {
  return routedApi((router) =>
    router.service(LegalService, {
      getLegalTexts: () => ({
        texts: (["child-notice", "teen-notice", "storage-consent"] as const).map((id) =>
          learnersText(id, language),
        ),
      }),
    }),
  );
}

/** A learner's own text as their profile opens for the first time. */
function ownText(learner: Profile, id: "child-notice" | "teen-notice", language: Language = "en") {
  return () =>
    inLanguage(
      <SpeechProvider value={VOICED}>
        <LearnerText
          learner={learner}
          text={learnersText(id, language)}
          onWhole={() => {}}
          onRead={() => {}}
        />
      </SpeechProvider>,
      language,
    );
}

/** The question of keeping Pebble's works, from their menu, after their consent or by the signal. */
function keeping(from: KeepFrom, language: Language = "en") {
  return () =>
    inLanguage(
      <ApiProvider value={learnersTexts(language)}>
        <KeepWorks
          learner={pebble(ConsentNeed.NONE)}
          from={from}
          onSwitched={() => {}}
          onFailed={() => {}}
          onLeave={() => {}}
          onWhole={() => {}}
        />
      </ApiProvider>,
      language,
    );
}

/** A button on the dark card, by the same words on both sides. */
const cardButton = (name: string): Region => ({
  name,
  mockup: { role: "button", name },
  app: { role: "button", name },
});

/** The way to the whole text: in Russian app has the words of its other screens. */
const wholeText = (language: Language): Region =>
  language === "en"
    ? cardButton("Read the whole text")
    : {
        name: "the whole text",
        mockup: { role: "button", name: "Прочитать весь текст" },
        app: { role: "button", name: "Прочесть текст целиком" },
        followsText: "centre",
      };

/** The card of a learner's own text or of a question to them: its avatar, heading and first line. */
function learnerCard(title: string): Region[] {
  return [
    {
      name: "the card",
      mockup: { css: ".ph-owncol" },
      app: { css: ".nt-profiles-top ~ .nt-column" },
    },
    {
      name: "the avatar",
      mockup: { css: ".ph-owncol > span" },
      app: { css: ".nt-avatar-profile" },
    },
    addHeading(title),
    {
      name: "the line under the heading",
      mockup: { css: ".ph-owncol > h1 + p" },
      app: { css: "p.nt-lead" },
      followsText: "centre",
    },
    {
      name: "the last line",
      mockup: { css: ".ph-owncol > p:last-child" },
      app: { css: ":is(.nt-own-text, .nt-keep) > p.nt-hint:last-of-type" },
      followsText: "centre",
    },
  ];
}

/** A learner's own text on its card. */
const ownTextRegions = (title: string, read: string, whole: Language, ok: string): Region[] => [
  ...learnerCard(title),
  cardButton(read),
  {
    name: "the frame of the text",
    mockup: { css: ".ph-noticebox" },
    app: { css: ".nt-own-text > .nt-gist" },
  },
  {
    name: "its first sentence",
    mockup: { css: ".ph-noticebox p:first-of-type" },
    app: { css: ".nt-own-text > .nt-gist > p:first-of-type" },
  },
  wholeText(whole),
  cardButton(ok),
];

/** The question of keeping the works on its card; with the export first where an adult had it on. */
function keepRegions(language: Language, first: boolean): Region[] {
  const ru = language === "ru";
  return [
    ...learnerCard(ru ? "Хранить твои работы на нашем сервере?" : "Keep your works on our server?"),
    {
      name: "what a no does",
      mockup: { css: ".ph-keepcol > p:nth-of-type(2)" },
      app: { css: ".nt-keep > p.nt-keep-line:nth-of-type(1)" },
    },
    {
      name: "what a yes does",
      mockup: { css: ".ph-keepcol > p:nth-of-type(3)" },
      app: { css: ".nt-keep > p.nt-keep-line:nth-of-type(2)" },
    },
    {
      name: "the gist",
      mockup: { css: ".ph-keepgist" },
      app: { css: ".nt-keep > .nt-gist" },
    },
    wholeText(language),
    cardButton(ru ? "Нет, не хранить" : "No, don’t keep them"),
    cardButton(ru ? "Да, хранить" : "Yes, keep them"),
    ...(first
      ? [
          cardButton(ru ? "Сначала выгрузить мой профиль" : "Export my profile first"),
          cardButton(ru ? "Не сейчас" : "Not now"),
        ]
      : []),
  ];
}

/** Why the card of the longest question is taller in app on a phone. */
const CARD_SCROLLS = "the mockup's card ends at the screen's foot and scrolls, app's page scrolls";

const keepShown = () => waitFor(() => expect(document.querySelector(".nt-gist > p")).toBeTruthy());

/** A learner's own text, and the question of keeping their works that they answer themselves. */
const LEARNERS_WORD: readonly Compared[] = [
  {
    state: "notice-child",
    draw: ownText(COMET_CHILD, "child-notice"),
    regions: ownTextRegions("For you", "Read aloud", "en", "Got it"),
  },
  {
    state: "notice-child-ru",
    draw: ownText(COMET_CHILD, "child-notice", "ru"),
    regions: ownTextRegions("Для тебя", "Озвучить", "ru", "Понятно"),
  },
  {
    state: "notice-child-menu",
    draw: childHome,
    settle: childMenuOpen,
    regions: CHILD_MENU,
  },
  {
    state: "notice-child-again",
    draw: () => (
      <SpeechProvider value={VOICED}>
        {framed("home", <OwnHome />, learnersTexts("en"), {
          ...SAM,
          learner: COMET_CHILD,
          settingsLocked: true,
        })}
      </SpeechProvider>
    ),
    settle: async () => {
      await childMenuOpen();
      await userEvent.click(screen.getByRole("button", { name: "What we keep about you" }));
      await screen.findByRole("button", { name: "Read aloud" });
    },
    regions: [
      ...textSheet("For you").map((region) =>
        region.name === "the close"
          ? { ...region, mockup: { css: ".ph-legal .ib:last-of-type" } }
          : region,
      ),
      {
        name: "the speaker",
        mockup: { css: ".ph-legal .ib:first-of-type" },
        app: { role: "button", name: "Read aloud" },
        differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
      },
    ],
  },
  {
    state: "notice-teen",
    draw: ownText(
      create(ProfileSchema, { ...pebble(ConsentNeed.NONE), ageCategory: "from_13_to_consent" }),
      "teen-notice",
    ),
    regions: ownTextRegions("For you", "Read aloud", "en", "Got it"),
  },
  {
    state: "teen-keep",
    draw: keeping("menu"),
    settle: keepShown,
    regions: keepRegions("en", false),
  },
  {
    state: "teen-keep-ru",
    draw: keeping("menu", "ru"),
    settle: keepShown,
    regions: keepRegions("ru", false),
  },
  {
    state: "teen-keep-on",
    draw: () => teenHome(true),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Pebble, profile menu" })),
    regions: TEEN_MENU,
  },
  {
    state: "teen-confirm-keep",
    draw: keeping("confirm"),
    settle: keepShown,
    regions: keepRegions("en", true),
  },
  {
    state: "teen-confirm-keep-ru",
    draw: keeping("confirm", "ru"),
    settle: keepShown,
    regions: keepRegions("ru", true).map((region) =>
      region.name === "the card"
        ? { ...region, differs: { what: ["height"], by: CARD_SCROLLS } }
        : region,
    ),
  },
  {
    state: "teen-keep-signal",
    draw: keeping("signal"),
    regions: [
      ...learnerCard("We stop keeping your works"),
      cardButton("OK"),
      cardButton("Export my profile first"),
      cardButton("Not now"),
    ],
  },
  {
    state: "settings-teen-works",
    draw: settings([], [...KIDS.slice(0, 2), pebble(ConsentNeed.NONE)]),
    settle: () => openProfileRow("Pebble"),
    regions: [
      {
        name: "who decides about the works",
        mockup: { text: "Pebble decides about keeping works" },
        app: { text: "Pebble decides about keeping works" },
        followsText: "start",
        differs: { what: ["y"], by: DELETE_LOWER },
      },
      {
        name: "how they stand",
        mockup: { text: "Off: Pebble’s works are only on the device." },
        app: { text: "Off: Pebble’s works are only on the device." },
        followsText: "start",
        differs: { what: ["y"], by: DELETE_LOWER },
      },
    ],
  },
];

const OWN_KEY: readonly Compared[] = [
  {
    state: "settings-key",
    draw: ownKey(false),
    // The pointer a menu’s row left over Connect leaves it.
    settle: async () => {
      await screen.findByRole("button", { name: "AI provider Anthropic" });
      await away();
    },
    regions: [
      KEY_HEADING,
      {
        name: "the group of the provider and the key",
        mockup: { css: ".st-col > .st-sec:nth-child(1) > .st-group" },
        app: { css: "form > section:nth-of-type(1) > .nt-set-group" },
      },
      {
        name: "the switch Keep on this device",
        mockup: { css: ".st-col > .st-sec:nth-child(2) .st-switch" },
        app: { css: "form > section:nth-of-type(2) .nt-set-switch" },
      },
      {
        name: "Connect, waiting for a key",
        mockup: { css: ".st-col > .st-sec:nth-child(3) .st-action" },
        app: { css: "form > section:nth-of-type(3) .nt-set-action" },
        followsText: "centre",
      },
      ABOUT_KEY,
    ],
  },
  {
    state: "settings-key-on",
    draw: ownKey(true),
    settle: () => screen.findByText("Key ending in 7f3a"),
    regions: [
      KEY_HEADING,
      {
        name: "the key connected",
        mockup: { css: ".st-col > .st-sec:nth-child(1) > .st-group" },
        app: { css: '.nt-set-group:has(> [role="status"])' },
      },
      {
        name: "Remove key",
        mockup: { role: "button", name: "Remove key" },
        app: { role: "button", name: "Remove key" },
        followsText: "centre",
      },
      ABOUT_KEY,
    ],
  },
];

/** A task of the olympiad module with a choice: which month comes after November. */
const MONTHS: open.Task = {
  id: "months",
  statement: [{ text: "The year begins in January. Which month comes after November?" }],
  canvas: { kind: "handwriting_sheet", grid: "squares" },
  items: [{ answer_slots: [{ binding: "choice", options: ["October", "December", "January"] }] }],
};

/** The options api gives with the task of dots, in the mockup's order: its key 29, and its trap 32. */
const DOTS_OPTIONS = ["30", "32", "26", "29", "28"];

/** How api answers a module's task as the mockup's states draw it. */
interface ModuleDrawn {
  readonly task?: open.Task;
  /** The learner's own task skill: none while the tutor picks. */
  readonly own?: string;
  /** The answer to a Check; none, and Check waits for ever. */
  readonly answer?: "not-yet" | "correct" | "unchecked";
  /** The Check goes on to a later model while it is read. */
  readonly closer?: boolean;
  /** How this tab began the attempt: from the map, across the modules, toward an item. */
  readonly origin?: AttemptOrigin;
  /** The words of a rung, and of More hint, never come: the tutor is finding, or writing. */
  readonly finding?: boolean;
  readonly writing?: boolean;
  /** Of a child's profile. */
  readonly child?: boolean;
  /** The wrong answer is the task's fourth, its rung the ladder's last. */
  readonly fourth?: boolean;
  /** No model is admitted to word a hint or to answer a question for the profile. */
  readonly wordless?: boolean;
  /** The work of another device the server keeps, with the storage on; and the learner's language. */
  readonly works?: WorksServer;
  readonly language?: Language;
  /**
   * Why the learner's own key gives no words, those of a rung or, `from` the second, of More hint's:
   * the module's own come, till Ask again brings the tutor's, or, `going`, awaits them.
   */
  readonly keyless?: { readonly cause: Cause; readonly from?: 2; readonly going?: true };
}

/**
 * The line marker of "Show where": on the crop of the strokes `strokeOn` gives, the box that stands
 * on the iPad where the mockup draws its marker, 363 from the left with its foot at 400.5.
 */
const DOTS_MARKER = [
  {
    kind: MarkKind.LINE_MARKER,
    place: { case: "cropBox" as const, value: { ymin: 28, xmin: 55, ymax: 111, xmax: 441 } },
  },
];
/** The second rung's words, which More hint brings. */
const DOTS_RUNG_2 = "Row 1 has its 2 dots already: how many steps of 3 come after it?";

/** The module's own words of the two rungs, which come when the own key gives none. */
const OWN_RUNG =
  "Count the matches of the first square. How many new ones does each next square need?";
const OWN_RUNG_2 =
  "The squares share their sides. Count the matches standing up, then those lying down.";

/** The skills of the olympiad module as api gives them: its graph, its tiers and the learner's map. */
function olympiadSkills() {
  const skills: Record<string, { title: string; assessability: string; prerequisites?: string[] }> =
    {};
  const tiers: Record<string, number> = {};
  const stated: {
    skill: string;
    evidenceCount?: number;
    masteryBand?: string;
    reviewDue?: boolean;
  }[] = [];
  let first = "";
  OLYMPIAD_TIERS.forEach(([, list], tier) => {
    for (const each of list.split("|")) {
      const [title = "", state = "s"] = each.split(":");
      const id = title.toLowerCase().replaceAll(" ", "-");
      if (first === "" && state === "s") first = id;
      skills[id] = {
        title,
        assessability: "verdict",
        ...(state === "l" ? { prerequisites: [first] } : {}),
      };
      tiers[id] = tier + 1;
      stated.push(
        state === "m" || state === "r"
          ? {
              skill: id,
              evidenceCount: 4,
              masteryBand: "b1",
              ...(state === "r" ? { reviewDue: true } : {}),
            }
          : state === "p"
            ? { skill: id, evidenceCount: 2 }
            : { skill: id },
      );
    }
  });
  return { skills, tiers, stated };
}

const MODULE_DIGEST = `sha256:${"1".repeat(64)}`;

/** api of a module's task on the sheet, as the mockup's states have it. */
const workStoredAt = (work: StoredWork | undefined) =>
  work?.storedAt === undefined ? {} : { workStoredAt: work.storedAt };

function moduleApi({
  task = DOTS,
  own,
  answer,
  closer = false,
  finding = false,
  writing = false,
  fourth = false,
  wordless = false,
  works,
  keyless,
}: ModuleDrawn) {
  const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const { skills, tiers, stated } = olympiadSkills();
  const taskSkill =
    own === undefined ? "" : `${OLYMPIAD}/skill/${own.toLowerCase().replaceAll(" ", "-")}`;
  const verdict = answer === "correct" ? "correct" : "not_yet";
  const value =
    task === MONTHS
      ? answer === "correct"
        ? "December"
        : "October"
      : answer === "correct"
        ? "29"
        : "32";
  const closed = {
    cause: keyless?.cause,
    ...(keyless?.cause === Cause.LIMIT_REACHED ? { ownKeyLimit: { cause: LimitCause.LIMIT } } : {}),
    ...(keyless?.cause === Cause.KEY_CHECKS_EXHAUSTED
      ? { nextKeyCheck: timestampFromDate(new Date(Date.now() + 60_000)) }
      : {}),
  };
  let asked = 0;
  return routedApi((router) => {
    // Sam has the debug right, as the mockup draws its button at the row's start.
    router.service(DebugService, { getDebug: () => ({}) });
    works?.routes(router);
    router.service(AccountService, {
      getQuota: () => ({ share: { profilePercent: 30 } }),
      verifyPin: ({ pin }) => ({ check: { matches: pin === "5555", attemptsLeft: 2 } }),
    });
    router.service(LearningService, {
      getOpenAttempt: (request) => ({
        attempt: {
          start: {
            attemptId: request.attemptId,
            task: { json: encode(task), moduleFormatVersion: "0.6" },
            packageDigest: MODULE_DIGEST,
            answerOptions: task === MONTHS ? ["October", "December", "January"] : [...DOTS_OPTIONS],
            wordsNotAdmitted: wordless,
          },
          ...workStoredAt(works?.works.get(request.attemptId)),
        },
      }),
    });
    router.service(AttemptService, {
      async submitWork() {
        if (answer === undefined) return new Promise<never>(() => {});
        if (answer === "unchecked") {
          const renews = new Date(Date.now() + 3 * 3_600_000);
          return { outcome: { cause: Cause.QUOTA, nextFamilyDay: timestampFromDate(renews) } };
        }
        return {
          items: [{ verdict, answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict, value }] }],
          wrongAnswers: answer === "correct" ? 0 : fourth ? 4 : 1,
          ...(answer === "correct" ? { solved: {} } : {}),
        };
      },
      ...(closer ? { getCheckProgress: () => ({ going: true, model: 1, models: 3 }) } : {}),
      getRungWords: (request) =>
        finding || (keyless?.going === true && asked > 0)
          ? new Promise<never>(() => {})
          : keyless !== undefined && keyless.from === undefined
            ? asked++ === 0
              ? { rung: 1, lastRung: 3, words: OWN_RUNG, outcome: closed }
              : { rung: 1, lastRung: 3, words: DOTS_RUNG }
            : {
                rung: fourth ? 3 : 1,
                lastRung: 3,
                words: DOTS_RUNG,
                ...(request.work === undefined ? {} : { marks: DOTS_MARKER }),
              },
      raiseRung: (request) =>
        writing
          ? new Promise<never>(() => {})
          : {
              rung: request.rung + 1,
              ...(keyless === undefined
                ? { words: DOTS_RUNG_2 }
                : { words: OWN_RUNG_2, outcome: closed }),
              ...(request.work === undefined ? {} : { marks: DOTS_MARKER }),
            },
      getCorrectAnswerWords: () => ({ words: "That's it — well done. What helped you most here?" }),
      explainDifferently: () => ({ words: DOTS_ALT }),
      getHint: () => ({
        hint: { case: "techniques", value: { techniqueIds: [] } },
        leadingQuestion: DOTS_HINT.question ?? "",
      }),
    });
    router.service(ModuleService, {
      listConnectedModules: () => ({
        modules: [{ moduleId: OLYMPIAD, packageDigest: MODULE_DIGEST, taskSkill }],
      }),
    });
    router.service(ProgressService, {
      getSkillMap: () => ({ packageDigest: MODULE_DIGEST, skills: stated }),
    });
    router.service(PackageService, {
      getManifest: () => ({
        manifest: {
          json: encode({
            module_format_version: "0.6",
            id: OLYMPIAD,
            version: "1.0.0",
            title: "Olympiad maths 1–6",
            subject: "mathematics",
            audience: { age_categories: ["under_13"], grades: [1, 2, 3, 4, 5, 6] },
            languages: { explanation: "en" },
            authors: [{ name: "The NovaTrail authors" }],
            license: "Apache-2.0",
          }),
          moduleFormatVersion: "0.6",
        },
      }),
      getTechniques: () => ({}),
      getSkillGraph: () => ({
        skillGraph: { json: encode({ skills }), moduleFormatVersion: "0.6" },
        skillTiers: tiers,
      }),
    });
  });
}

/** The task of a module on the sheet of a task from paper, for Sam, an adult, with api as drawn. */
function aModule(drawn: ModuleDrawn = {}) {
  return () => {
    if (drawn.origin !== undefined) noteOrigin("a1", drawn.origin);
    const api = moduleApi(drawn);
    const { device } = memoryDevice();
    const packages = {
      views: new OpenViews({ api, device, stale: () => {} }),
      checks: { check: async () => {} },
      files: new DeviceFiles({
        api: "https://api.example.org",
        withdrawn: () => {},
        fetch: async () => new Response(null, { status: 404 }),
      }),
    } as unknown as Packages;
    return inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <LearnerProvider
            value={
              drawn.works === undefined
                ? SAM
                : { ...SAM, learner: { ...SAM.learner, workStorage: true } }
            }
          >
            <Task
              profileId="p1"
              attemptId="a1"
              device={device}
              adult={drawn.child !== true}
              onAttempt={() => {}}
            />
          </LearnerProvider>
        </PackagesProvider>
      </ApiProvider>,
      drawn.language,
    );
  };
}

/** A child's fourth wrong answer, and "Report a problem" at the tutor's words pressed: the PIN asked. */
async function childReport() {
  await checkPressed();
  await screen.findByText(DOTS_RUNG, {}, { timeout: 10_000 });
  const reports = screen.getAllByRole("button", { name: "Report a problem, behind the PIN" });
  await userEvent.click(reports.at(-1) as HTMLElement);
  await screen.findByRole("dialog", { name: "For grown-ups" });
}

/** The sheet drawn, with its bar, and the pill named. */
async function moduleDrawn() {
  await barDrawn();
  await waitFor(() => expect(document.querySelector(".nt-skill-name")).toBeTruthy(), {
    timeout: 10_000,
  });
}

/** The sheets that have laid a new task's paper by the window and told where. */
const laid = new WeakSet<EventTarget>();
document.addEventListener("tracingchange", (event) => {
  if (event.target !== null) laid.add(event.target);
});

/**
 * The sheet, once it has told where the paper lies. No learner answers before: a task with work or
 * an answer and no place of its paper takes the one of tasks kept before canvas told it, elsewhere.
 */
async function paperLaid(): Promise<CanvasElement> {
  return waitFor(() => {
    const element = document.querySelector<CanvasElement>("novatrail-canvas");
    if (element === null || !laid.has(element)) throw new Error("the paper is not laid yet");
    return element;
  });
}

/** A stroke on the sheet, given to it and told as the element tells one. */
function strokeOn(element: CanvasElement) {
  const write: HistoryEvent = {
    kind: "write",
    t: 30,
    stroke: {
      id: 1,
      kind: "pen",
      points: [
        { x: 500, y: 700, t: 10, p: 0.5 },
        { x: 900, y: 800, t: 30, p: 0.5 },
      ],
    },
  };
  element.history = [write];
  element.dispatchEvent(
    new CustomEvent("historychange", { detail: { from: 0, events: [write] }, bubbles: true }),
  );
}

/** An option of the tracing paper tapped, as the element tells a tap. */
function optionTapped(option: number) {
  document
    .querySelector("novatrail-canvas")
    ?.dispatchEvent(
      new CustomEvent("optiontap", { detail: { option }, bubbles: true, composed: true }),
    );
}

/** The work written, then Check pressed. */
async function checkPressed() {
  await moduleDrawn();
  strokeOn(await paperLaid());
  await waitFor(() =>
    expect(document.querySelector("button.nt-check-button")).toHaveAttribute(
      "aria-disabled",
      "false",
    ),
  );
  await userEvent.click(screen.getByRole("button", { name: "Check" }));
}

/** Check pressed on the work written, or with `choose` that option tapped: the card that comes. */
async function checked(choose?: number) {
  if (choose !== undefined) {
    await moduleDrawn();
    await paperLaid();
    // An option tapped is the answer at once, with no Check; the screen's effects run first.
    await new Promise((resolve) => setTimeout(resolve, 0));
    optionTapped(choose);
    await waitFor(() => expect(document.querySelector(VERDICT_CARD)).toBeTruthy());
    return;
  }
  await checkPressed();
  await waitFor(() => expect(document.querySelector(VERDICT_CARD)).toBeTruthy());
}

/** "Not yet", and the line marker under the first line once the rung's words came. */
async function marked() {
  await checked();
  await screen.findByText(
    "Tap the yellow marker for a hint",
    { exact: false, selector: ".nt-card-line" },
    { timeout: 10_000 },
  );
}

/** The line marker pressed, as the element tells a press at it: its pop-over, open. */
async function markerOpened(): Promise<HTMLElement> {
  await marked();
  const element = document.querySelector<CanvasElement>("novatrail-canvas");
  const node = element?.shadowRoot?.querySelector("g.marker");
  await waitFor(() => expect(node?.getBoundingClientRect().width).toBeGreaterThan(0));
  const { x, y, width, height } = node?.getBoundingClientRect() ?? new DOMRect();
  element?.dispatchEvent(
    new CustomEvent("markpress", {
      detail: { mark: 0, rect: { x, y, width, height } },
      bubbles: true,
      composed: true,
    }),
  );
  return screen.findByRole("dialog", { name: /^Tutor's hint/ });
}

/**
 * The line marker's pop-over on a device: its frame, the flag of a report and the close in its head,
 * "Explain differently" — `off` once it was asked, or while words come — and "More hint". While
 * words come, `writing`, app takes the flag off the head: the words it reports are being replaced.
 */
function markerPop(device: Device, { off = false, writing = false } = {}): readonly Region[] {
  const phone = device === "phone";
  const inside = 'div.nt-in[role="dialog"]';
  const button = { followsText: "start" } as const;
  const head = { differs: { what: ["font-size", "font-weight"], by: ICON_ALONE } } as const;
  return [
    {
      name: "the line marker's pop-over",
      mockup: { css: inside },
      app: { css: "dialog.nt-pop-marker" },
      differs: { what: ["font-size"], by: NO_TEXT },
    },
    ...(phone
      ? []
      : [
          {
            name: "its arrow at the marker",
            mockup: { css: `${inside} > span[aria-hidden="true"]` },
            app: { css: "dialog.nt-pop-marker > .nt-marker-arrow" },
            differs: { what: ["font-size"] as const, by: NO_TEXT },
          },
        ]),
    {
      name: "the flag of a report",
      mockup: { css: `${inside} button[aria-label="Report a problem with these words"]` },
      app: { css: 'dialog.nt-pop-marker button[aria-label="Report a problem"]' },
      ...(writing
        ? {
            differs: {
              what: ["missing"] as const,
              by: "app takes the flag off the head while the words it reports are being replaced",
            },
          }
        : head),
    },
    {
      name: "the close",
      mockup: { css: `${inside} button[aria-label="Close the hint"]` },
      app: { css: "dialog.nt-pop-marker button.nt-marker-close" },
      ...head,
    },
    {
      name: "Explain differently, in the pop-over",
      mockup: { css: `${inside} ${wordsOver("Explain differently")}` },
      app: {
        css: `dialog.nt-pop-marker ${wordsOver("Explain differently")}`,
      },
      ...button,
      ...(off ? {} : { contrast: ACCENT_TEXT }),
    },
    {
      name: "More hint",
      mockup: { css: `${inside} button:text-is("More hint")` },
      app: { css: 'dialog.nt-pop-marker button:text-is("More hint")' },
      ...button,
    },
  ];
}

/** A region of the tutor's panel, not of the debug window, which the mockup draws beside it. */
function inTutor(region: Region): Region {
  return "css" in region.mockup
    ? { ...region, mockup: { css: `.ph-tutor ${region.mockup.css}` } }
    : region;
}

/** The panel's regions on a module's task on the sheet, as `panelOf` gives them. */
function sheetPanelOf(device: Device, ...regions: readonly Region[]): readonly Region[] {
  return panelOf(device, ...regions).map((region) =>
    region === PANEL_HEAD || region === GRABBER ? inTutor(region) : region,
  );
}

/** Ask again, which the mockup draws over the unseen words of the button whose place it takes. */
function askAgain(place: "panel" | "pop", off = false): Region {
  const button = wordsOver("Ask again");
  return {
    name: "Ask again",
    mockup: {
      css: place === "panel" ? `.ph-tutor ${button}` : `div.nt-in[role="dialog"] ${button}`,
    },
    app: { css: `${place === "panel" ? ".nt-tutor-acts" : "dialog.nt-pop-marker"} ${button}` },
    followsText: "start",
    ...(off ? {} : { contrast: ACCENT_TEXT }),
  };
}

/** The words in the panel, not the status line's of a screen reader. */
const SAID = ".nt-bubble-words p";

/** The panel after a wrong answer written, its rung's words the module's own. */
async function keylessInPanel() {
  await checked();
  await userEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByText(OWN_RUNG, { selector: SAID });
}

/** Why the row's buttons stand apart from the mockup's. */
const ROW_APART =
  "the row of a task from paper: a line after the debug button, Check's padding, and Ask's word wherever the row fits it, where the mockup's phone gives its sign alone";

/** The row of a task from paper and of a module's: Ask, Hint and Check. */
const SHEET_ROW: readonly Region[] = [
  {
    name: "the row",
    mockup: { css: ".ph-row" },
    app: { css: ".nt-task-row" },
    followsText: "centre",
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "Ask",
    mockup: { css: ".ph-row button.ph-ask" },
    app: { css: ".nt-task-row button.nt-ask" },
    followsText: "start",
    contrast: ACCENT_TEXT,
    differs: { what: ["x"], by: ROW_APART },
  },
  {
    name: "Hint",
    mockup: { css: '.ph-row button:text-is("Hint")' },
    app: { css: '.nt-task-row button:text-is("Hint")' },
    followsText: "start",
    differs: { what: ["x"], by: ROW_APART },
  },
  {
    name: "Check",
    mockup: { css: '.ph-row button:text-is("Check")' },
    app: { css: ".nt-task-row button:text-is('Check')" },
    followsText: "end",
    differs: { what: ["x"], by: ROW_APART },
  },
];

/** Why the offer stands at another height on the phone, where the conversation is longer than its room. */
const TALK_ROLLED =
  "app rolls the conversation to the first words of the hint, the mockup keeps it at its end";

/** The offer to call a grown-up, under the last hint of a child's fourth wrong answer. */
const CALL_OFFER: Region = {
  name: "the offer to call a grown-up",
  mockup: { css: ".ph-tutor .ph-call" },
  app: { css: ".nt-call-grown-up" },
};

/** The pill of the task skill at the top right, in place of a page's counter. */
const SKILL_PILL: Region = {
  name: "the pill of the task skill",
  mockup: { css: 'button[aria-label$="choose which tasks to solve"]' },
  app: { css: "button.nt-skill-pill" },
  followsText: "end",
};

/** Next task in the row, once the task is solved. */
const ROW_NEXT: Region = {
  name: "Next task",
  mockup: { css: '.ph-row button:text-is("Next task")' },
  app: { css: ".nt-task-row button.nt-row-next" },
  followsText: "end",
  differs: { what: ["x"], by: ROW_APART },
};

/** Why the card of a Check the quota left unread stands apart from the mockup's. */
const QUOTA_CARD =
  "the card of a task from paper: its line says when the tutor's time comes back, and Hint stands in it";

/** The task the cognitive map's Start began across the modules, toward the area Logic. */
const GOAL_TASK: AttemptOrigin = {
  map: true,
  across: true,
  goal: { kind: "area", value: "strategy" },
};

/** canvas lays the tracing paper, and the sign above its corner, by its own rule. */
const PAPER_AT = "canvas lays the tracing paper 12 px right of the mockup's on the iPad";

/** The sign over the task, as canvas draws it on the tracing paper. */
const SIGN: Region = {
  name: "the sign over the task",
  mockup: { css: ".ph-tsign" },
  app: { css: ".tracing-sign" },
  differs: { what: ["x"], by: PAPER_AT },
};

/** The note above the row of a task begun on another device, and the row under it. */
function carryRegions(language: Language, failed: boolean): Region[] {
  const row = SHEET_ROW.filter(({ name }) => name === "the row");
  const words = WORDS[language];
  const button = (name: string): Region => ({
    name,
    mockup: { css: `.ph-carry button:text-is("${name}")` },
    app: { css: `.nt-carry button:text-is("${name}")` },
    followsText: "centre",
    differs: { what: ["y"], by: FOOT_GAP },
  });
  return [
    ...(language === "en" ? row : []),
    {
      name: "the note",
      mockup: { css: ".ph-carry" },
      app: { css: ".nt-carry" },
      differs: { what: ["y"], by: FOOT_GAP },
    },
    ...(failed ? [button(words.text("common.retry")), button(words.text("carry.clean"))] : []),
  ];
}
/** Why the note stands two higher: the foot of app keeps 14 between its cards and the row. */
const FOOT_GAP = "app keeps 14 between the row and what stands over it, the mockup 12";

function elsewhereServer(change: (server: WorksServer) => void = () => {}): WorksServer {
  const server = new WorksServer();
  const points = [500, 700, 900].map((x, i) => ({ x, y: 700 + 30 * i, t: 16 * i, p: 0.5 }));
  server.keep("a1", {
    history: [{ kind: "write", t: 48, stroke: { id: 1, kind: "pen", points } }],
  });
  change(server);
  return server;
}
const failing = (server: WorksServer) => {
  server.before = (call) => {
    server.failing =
      call === "get" ? new ConnectError("the network failed", Code.Unavailable) : undefined;
  };
};
const noteDrawn = () =>
  waitFor(() => expect(document.querySelector(".nt-carry")).toBeTruthy(), { timeout: 10_000 });

/** A task begun on another device: its work on its way, here, and not come. */
const CARRY: readonly Compared[] = [
  {
    state: "carry-loading",
    draw: aModule({
      works: elsewhereServer((server) => {
        server.before = (call) => (call === "get" ? new Promise<void>(() => {}) : undefined);
      }),
    }),
    settle: async () => {
      await noteDrawn();
      await waitFor(() =>
        expect(document.querySelector(".nt-carry-lines > [data-fits]")).toBeTruthy(),
      );
    },
    regions: [
      ...carryRegions("en", false),
      {
        name: "the shape of the first line",
        mockup: { css: "i.nt-sk[style*='border-radius: 8px'] >> nth=0" },
        app: { css: ".nt-carry-lines > .nt-sk >> nth=0" },
        differs: {
          what: ["background", "font-size", "radius", "y"],
          by: "app's one shape of what loads, laid under the task's paper, as tall as its words",
        },
      },
    ],
  },
  ...(["en", "ru"] as const).flatMap((language): Compared[] => {
    const tail = language === "en" ? "" : "-ru";
    return [
      {
        state: `carry${tail}`,
        draw: aModule({ works: elsewhereServer(), language }),
        settle: () =>
          waitFor(
            () =>
              expect(document.querySelector(".nt-carry")).toHaveTextContent(
                WORDS[language].text("carry.here"),
              ),
            { timeout: 10_000 },
          ),
        regions: carryRegions(language, false),
      },
      {
        state: `carry-failed${tail}`,
        draw: aModule({ works: elsewhereServer(failing), language }),
        settle: () =>
          waitFor(() => expect(document.querySelector(".nt-carry-main")).toBeTruthy(), {
            timeout: 10_000,
          }),
        regions: carryRegions(language, true),
      },
    ];
  }),
];

/** The states of the mockup's task of a module, on the sheet of a task from paper. */
const MODULE_TASKS: readonly Compared[] = [
  {
    state: "module-task",
    draw: aModule(),
    settle: moduleDrawn,
    regions: [...SHEET_BAR, ...SHEET_ROW, SKILL_PILL],
  },
  {
    state: "goal-task",
    draw: aModule({ origin: GOAL_TASK }),
    settle: moduleDrawn,
    regions: [...SHEET_BAR, SIGN, SKILL_PILL],
  },
  {
    state: "module-task-skill",
    draw: aModule(),
    settle: async () => {
      await moduleDrawn();
      await userEvent.click(document.querySelector("button.nt-skill-pill") as HTMLElement);
    },
    regions: [
      SKILL_PILL,
      ...PICK.map((region) =>
        region.name === "a skill suggested"
          ? differing(
              region,
              ["x", "y"],
              "Thechoice of Home's tile, whose lines above the skills stand farther apart than the mockup draws them at the pill",
            )
          : region,
      ),
    ],
  },
  {
    state: "module-task-own",
    draw: aModule({ own: "Number patterns" }),
    settle: async () => {
      await moduleDrawn();
      await waitFor(() =>
        expect(document.querySelector(".nt-skill-name")).toHaveTextContent("Number patterns"),
      );
    },
    regions: [SKILL_PILL],
  },
  {
    state: "module-task-option-wrong",
    draw: aModule({ answer: "not-yet" }),
    settle: () => checked(DOTS_OPTIONS.indexOf("32")),
    regions: [card(), CARD_TITLE, TRY_AGAIN],
  },
  {
    state: "module-task-option-correct",
    draw: aModule({ answer: "correct" }),
    settle: () => checked(DOTS_OPTIONS.indexOf("29")),
    regions: [card(), CARD_TITLE, ROW_NEXT],
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-hint",
      devices: [device],
      draw: aModule(),
      settle: async () => {
        await moduleDrawn();
        await userEvent.click(
          within(document.querySelector(".nt-task-row") as HTMLElement).getByRole("button", {
            name: "Hint",
          }),
        );
        await screen.findByText(DOTS_HINT.question ?? "");
      },
      regions: sheetPanelOf(device, PANEL_HEAD, HINT_ACT),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "later-task-call",
      devices: [device],
      draw: aModule({ answer: "not-yet", child: true, fourth: true }),
      settle: async () => {
        // The panel it opens holds the verdict, in place of the card.
        await checkPressed();
        await screen.findByText(DOTS_RUNG, {}, { timeout: 10_000 });
      },
      regions: sheetPanelOf(
        device,
        PANEL_HEAD,
        device === "phone" ? differing(CALL_OFFER, ["y"], TALK_ROLLED) : CALL_OFFER,
        HINT_ACT,
      ),
    }),
  ),
  {
    state: "later-task-report-pin",
    draw: aModule({ answer: "not-yet", child: true, fourth: true }),
    settle: () => childReport(),
    regions: [
      {
        name: "the pad of the PIN",
        mockup: { css: "[role=dialog]:has(button:text-is('5'))" },
        app: { css: "dialog.nt-pin[open]" },
        differs: { what: ["font-size"], by: NO_TEXT },
      },
      {
        name: "what it is for",
        mockup: { text: "Enter the PIN to report the tutor’s words" },
        app: { css: "dialog.nt-pin[open] .nt-pin-line" },
        followsText: "centre",
      },
    ],
  },
  {
    state: "later-task-report-form",
    draw: aModule({ answer: "not-yet", child: true, fourth: true }),
    settle: async () => {
      await childReport();
      await userEvent.keyboard("5555");
      await screen.findByRole("form", { name: "Report a problem with these words" });
    },
    regions: [
      {
        name: "the form of the report",
        mockup: { css: ".ph-report" },
        app: { css: ".nt-pop-report" },
        differs: {
          what: ["y", "height", "font-size"],
          by: `its options are app's radio buttons of 44, where the mockup's are rows of 44 with a circle of 20, and its field is of more lines: the form is taller, and on a phone its sheet rises higher; ${NO_TEXT}`,
        },
      },
    ],
  },
  {
    state: "later-task-no-ai",
    draw: aModule({ child: true, wordless: true }),
    settle: moduleDrawn,
    regions: SHEET_ROW.filter((region) => region.name !== "Ask"),
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "later-task-no-ai-hint",
      devices: [device],
      draw: aModule({ child: true, wordless: true }),
      settle: async () => {
        await moduleDrawn();
        await userEvent.click(screen.getByRole("button", { name: "Hint" }));
        await screen.findByText(DOTS_HINT.question ?? "");
      },
      regions: sheetPanelOf(device, PANEL_HEAD, HINT_ACT),
    }),
  ),
  {
    state: "module-task-not-yet",
    draw: aModule({ answer: "not-yet" }),
    settle: marked,
    regions: [...SHEET_ROW, card(), CARD_TITLE, TRY_AGAIN],
  },
  {
    state: "module-task-correct",
    draw: aModule({ answer: "correct" }),
    settle: () => checked(),
    regions: [card(), CARD_TITLE, ROW_NEXT],
  },
  {
    state: "module-task-reading",
    draw: aModule(),
    settle: () => checked(),
    regions: [card(), CARD_TITLE],
  },
  {
    state: "module-task-reading-closer",
    draw: aModule({ closer: true }),
    settle: async () => {
      await checked();
      await waitFor(
        () =>
          expect(document.querySelector(`${VERDICT_CARD} .nt-card-title`)).toHaveTextContent(
            "Looking more closely…",
          ),
        { timeout: 10_000 },
      );
    },
    regions: [card(), CARD_TITLE],
  },
  {
    state: "module-task-finding",
    draw: aModule({ answer: "not-yet", finding: true }),
    settle: async () => {
      await checked();
      await screen.findByText("The tutor is finding the place of the mistake…", { exact: false });
    },
    regions: [...SHEET_ROW, card(), CARD_TITLE, TRY_AGAIN],
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-marker",
      devices: [device],
      draw: aModule({ answer: "not-yet" }),
      settle: async () => {
        await markerOpened();
      },
      regions: markerPop(device),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-more-writing",
      devices: [device],
      draw: aModule({ answer: "not-yet", writing: true }),
      settle: async () => {
        const pop = await markerOpened();
        await userEvent.click(within(pop).getByRole("button", { name: "More hint" }));
        await within(pop).findByText("The tutor is writing…");
      },
      regions: markerPop(device, { off: true, writing: true }),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-marker-2",
      devices: [device],
      draw: aModule({ answer: "not-yet" }),
      settle: async () => {
        const pop = await markerOpened();
        await userEvent.click(within(pop).getByRole("button", { name: "More hint" }));
        await screen.findByText(DOTS_RUNG_2);
      },
      regions: markerPop(device),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-rung",
      devices: [device],
      draw: aModule({ answer: "not-yet" }),
      settle: async () => {
        await marked();
        await userEvent.click(screen.getByRole("button", { name: "Ask" }));
      },
      regions: sheetPanelOf(device, PANEL_HEAD, HINT_ACT),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-alt",
      devices: [device],
      draw: aModule({ answer: "not-yet" }),
      settle: async () => {
        const pop = await markerOpened();
        await userEvent.click(within(pop).getByRole("button", { name: "Explain differently" }));
        await within(pop).findByText(DOTS_ALT);
      },
      regions: markerPop(device, { off: true }),
    }),
  ),
  ...(
    [
      ["again-limit", Cause.LIMIT_REACHED],
      ["again-refused", Cause.KEY_REFUSED],
      ["again-checks", Cause.KEY_CHECKS_EXHAUSTED],
    ] as const
  ).flatMap(([state, cause]) =>
    DEVICES.map(
      (device): Compared => ({
        state,
        devices: [device],
        draw: aModule({ answer: "not-yet", keyless: { cause } }),
        settle: keylessInPanel,
        regions: sheetPanelOf(
          device,
          PANEL_HEAD,
          HINT_ACT,
          askAgain("panel", cause === Cause.KEY_CHECKS_EXHAUSTED),
        ),
      }),
    ),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "again-writing",
      devices: [device],
      draw: aModule({
        answer: "not-yet",
        keyless: { cause: Cause.LIMIT_REACHED, going: true },
      }),
      settle: async () => {
        await keylessInPanel();
        await userEvent.click(screen.getByRole("button", { name: "Ask again" }));
        await screen.findByText("The tutor is writing…");
      },
      regions: sheetPanelOf(device, PANEL_HEAD, HINT_ACT, askAgain("panel", true)),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "again-answered",
      devices: [device],
      draw: aModule({ answer: "not-yet", keyless: { cause: Cause.LIMIT_REACHED } }),
      settle: async () => {
        await keylessInPanel();
        await userEvent.click(screen.getByRole("button", { name: "Ask again" }));
        await screen.findByText(DOTS_RUNG, { selector: SAID });
      },
      regions: sheetPanelOf(device, PANEL_HEAD, HINT_ACT, EXPLAIN_ACT),
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "again-marker",
      devices: [device],
      draw: aModule({ answer: "not-yet", keyless: { cause: Cause.LIMIT_REACHED, from: 2 } }),
      settle: async () => {
        const pop = await markerOpened();
        await userEvent.click(within(pop).getByRole("button", { name: "More hint" }));
        await within(pop).findByText(OWN_RUNG_2);
      },
      regions: [
        ...markerPop(device).filter((region) => !region.name.startsWith("Explain differently")),
        askAgain("pop"),
      ],
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "module-task-report",
      devices: [device],
      draw: aModule({ answer: "not-yet" }),
      settle: async () => {
        const pop = await markerOpened();
        await userEvent.click(within(pop).getByRole("button", { name: "Report a problem" }));
      },
      regions: [
        {
          name: "the form of the report",
          mockup: { css: ".ph-report" },
          app: { css: ".nt-pop-report" },
          differs: {
            what: [
              "y",
              "height",
              "font-size",
              ...(device === "ipad" ? (["background", "border"] as const) : []),
            ],
            by: `its options are app's radio buttons of 44, where the mockup's are rows of 44 with a circle of 20: the form is taller, and on a phone its sheet rises higher; on the iPad the marker's yellow shows through the glass at the middle of the mockup's form, the white pop-over at the middle of app's; ${NO_TEXT}`,
          },
        },
      ],
    }),
  ),
  {
    state: "module-task-full",
    devices: ["phone"],
    draw: aModule({ answer: "not-yet" }),
    settle: async () => {
      await marked();
      await userEvent.click(screen.getByRole("button", { name: "Ask" }));
      await userEvent.click(screen.getByRole("button", { name: "Full screen" }));
    },
    regions: sheetPanelOf("phone", PANEL_HEAD, HINT_ACT),
  },
  {
    state: "module-task-quota",
    draw: aModule({ answer: "unchecked" }),
    settle: () => checked(),
    regions: [card(QUOTA_CARD), differing(CARD_TITLE, ["y"], QUOTA_CARD)],
  },
  {
    state: "module-choice",
    draw: aModule({ task: MONTHS }),
    settle: moduleDrawn,
    regions: [...SHEET_BAR, ...SHEET_ROW, SKILL_PILL],
  },
  {
    state: "module-choice-empty",
    draw: aModule({ task: MONTHS }),
    settle: async () => {
      await moduleDrawn();
      await userEvent.click(screen.getByRole("button", { name: "Check" }));
      await waitFor(() => expect(document.querySelector(VERDICT_CARD)).toBeTruthy());
    },
    regions: [...SHEET_ROW, card(), CARD_TITLE],
  },
  {
    state: "module-choice-wrong",
    draw: aModule({ task: MONTHS, answer: "not-yet" }),
    settle: () => checked(0),
    regions: [card(), CARD_TITLE, TRY_AGAIN],
  },
  {
    state: "module-choice-correct",
    draw: aModule({ task: MONTHS, answer: "correct" }),
    settle: () => checked(1),
    regions: [card(), CARD_TITLE, ROW_NEXT],
  },
  {
    state: "module-long",
    draw: aModule(),
    settle: moduleDrawn,
    regions: [...SHEET_BAR, ...SHEET_ROW, SKILL_PILL],
  },
];

/** Why a deactivated child's page has its rows higher: no avatar to change. */
const OFF_PAGE = "a deactivated child's page offers no avatar to change: nothing of it changes";

/** The mockup's day of a deactivation, at noon, and the day api deletes it a year after. */
const OFF_DAYS = {
  deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
  deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
};

/** Comet, deactivated by the owner. */
const COMET_OFF = create(ProfileSchema, {
  profileId: "c1",
  pseudonym: "Comet",
  avatar: "rocket",
  deactivation: OFF_DAYS,
});

/** Pebble, who agreed in their own profile: deactivated with Comet, or with the account alone. */
function pebbleSelf(off: boolean): Profile {
  return create(ProfileSchema, {
    profileId: "c3",
    pseudonym: "Pebble",
    avatar: "star",
    consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
    ...(off ? { deactivation: OFF_DAYS } : {}),
  });
}

/** The mockup's three children with Comet deactivated, and Pebble as the state has them. */
function offKids(pebble: Profile = KIDS[2] ?? create(ProfileSchema)): Profile[] {
  return [COMET_OFF, KIDS[1] ?? create(ProfileSchema), pebble];
}

/** "Who's learning?" with the children given, and what stands over it. */
function whoOver(kids: readonly Profile[], over?: () => ReactNode) {
  return () => (
    <>
      {inLanguage(
        <ChooseScreen
          profiles={[SAM.learner, ...kids]}
          first={false}
          onChoose={() => {}}
          onAdd={() => {}}
          onSignOut={() => {}}
        />,
      )}
      {over === undefined
        ? null
        : inLanguage(
            <SignInProvider value={fakeSignIn("uid-1")}>
              <ApiProvider value={CHILDREN_API}>{over()}</ApiProvider>
            </SignInProvider>,
          )}
    </>
  );
}

/** Sam's account deactivated, with the children given. */
function accountOff(kids: readonly Profile[]) {
  return () =>
    inLanguage(
      <SignInProvider value={fakeSignIn("uid-1")}>
        <ApiProvider value={QUIET}>
          <AccountOff
            account={create(AccountSchema, {
              accountId: "a1",
              profiles: [SAM.learner, ...kids],
              deactivation: OFF_DAYS,
            })}
            onSignOut={() => {}}
            onReactivated={() => {}}
            onDeleted={() => {}}
            onWithdrawn={() => {}}
            onFailed={() => {}}
          />
        </ApiProvider>
      </SignInProvider>,
    );
}

/**
 * Why a question's line says "12 months from now" where the mockup names the day: api gives the
 * day only with its answer, and app does not count it itself.
 */
const NO_DAY_YET =
  "the line says 12 months from now: api gives the day of the deletion only with its answer";

/**
 * Why the PIN of a child's deactivation and return is not the mockup's window: app asks it by its
 * one sheet of the grown-ups' PIN, as on "Who's learning?", with its own keys and line heights.
 */
const ONE_PIN = "app asks the PIN by its one sheet of the grown-ups' PIN, as on Who's learning";

/** The PIN of a child's deactivation or return in Settings, over the child's page. */
function settingsPin(mockup: string, app: string): Region[] {
  const sheet = {
    what: ["x", "y", "width", "height", "background", "colour"] as const,
    by: ONE_PIN,
  };
  return [
    {
      name: "the PIN's window",
      mockup: { role: "dialog", name: "Enter your PIN" },
      app: { css: "dialog.nt-pin-sheet" },
      differs: { ...sheet, what: [...sheet.what, "radius", "font-size", "border"] },
    },
    {
      name: "the heading",
      mockup: { text: "Enter your PIN" },
      app: { role: "heading", name: "Enter your PIN" },
      followsText: "centre",
      differs: { ...sheet, what: [...sheet.what, "font-size"] },
    },
    {
      name: "what it opens",
      mockup: { text: mockup },
      app: { text: app },
      followsText: "centre",
      differs: { ...sheet, by: `${SHIFTED}; ${ONE_PIN}` },
    },
    {
      name: "the key 1",
      mockup: { role: "button", name: "1" },
      app: { role: "button", name: "1" },
      differs: { ...sheet, what: [...sheet.what, "radius", "font-size", "font-weight", "border"] },
    },
  ];
}

/** A question's button by its place in the mockup's window, and by its colour in app's. */
function askButton(name: string, nth: number, tone: string, lower?: string): Region {
  return {
    name,
    mockup: { css: `[role=alertdialog] button:nth-of-type(${nth})` },
    app: { css: `[role=alertdialog] button.nt-ask-act[data-tone="${tone}"]` },
    ...(lower === undefined ? {} : { differs: { what: ["y"], by: lower } }),
  };
}

/** A question's Cancel, the last of its buttons. */
function askCancel(lower?: string): Region {
  return {
    name: "its Cancel",
    mockup: { css: "[role=alertdialog] button:last-of-type" },
    app: { css: "[role=alertdialog] button.nt-ask-plain" },
    ...(lower === undefined ? {} : { differs: { what: ["y"], by: lower } }),
  };
}

/** The fresh sign-in of the account: its window, Google's button and Cancel. */
const FRESH_SIGN_IN: readonly Region[] = [
  askWindow("Sign in again"),
  {
    name: "Google's button",
    mockup: { css: "[role=alertdialog] button:nth-of-type(1)" },
    app: { css: "[role=alertdialog] button.nt-ask-google" },
  },
  askCancel(),
];

/** A deactivated account's card: its frame, its sign, its heading and Reactivate, and the sign-out. */
const OFF_CARD: readonly Region[] = [
  {
    name: "the card",
    mockup: { css: ".ph-offcol" },
    app: { css: ".nt-profiles-top ~ .nt-column" },
  },
  {
    name: "the pause sign",
    mockup: { css: ".ph-offcol > span" },
    app: { css: ".nt-off-mark" },
  },
  addHeading("The account is deactivated"),
  {
    name: "Reactivate",
    mockup: { role: "button", name: "Reactivate" },
    app: { role: "button", name: "Reactivate" },
  },
  {
    name: "Export the account",
    mockup: { role: "button", name: "Export the account" },
    app: { role: "button", name: "Export the account" },
  },
  {
    name: "Delete the account",
    mockup: { role: "button", name: "Delete the account" },
    app: { role: "button", name: "Delete the account" },
    followsText: "centre",
    differs: { what: ["colour"], by: SKY_RED },
  },
  {
    name: "Sign out",
    mockup: { role: "button", name: "Sign out" },
    app: { role: "button", name: "Sign out" },
    followsText: "end",
  },
];

/** A deactivated child's window on "Who's learning?": its frame and its greyed avatar. */
function offWindow(name: string): Region[] {
  return [
    {
      name: "the window",
      mockup: { role: "alertdialog", name },
      app: { role: "alertdialog", name },
      differs: { what: ["font-size"], by: NO_TEXT },
    },
    {
      name: "the greyed avatar",
      mockup: { css: "[role=alertdialog] > span" },
      app: { css: "[role=alertdialog] .nt-ask-avatar > .nt-avatar" },
    },
  ];
}

const COMET_EXPORTED: Exported = { what: "profile", profile: KIDS[0] ?? create(ProfileSchema) };

/** The export of a profile and of the account: its window at each step, and the question it goes back to. */
/** The rows of the mockup's list: the module of each work and where it lies. */
const WORK_ROWS = {
  en: ["Olympiad maths 1–6", "Olympiad maths 1–6", "Fractions step by step", "Number patterns"],
  ru: [
    "Олимпиадная математика 1–6",
    "Олимпиадная математика 1–6",
    "Дроби шаг за шагом",
    "Числовые закономерности",
  ],
} as const;

/** The server's works as the mockup lists them: the newest first, the first and the third here too. */
function worksServer(language: Language = "en"): WorksServer {
  const server = new WorksServer();
  [3, 2, 1, 0].forEach((i) => {
    const title = WORK_ROWS[language][i] ?? "";
    const attemptId = `w${i}`;
    server.keep(attemptId, { history: ["x".repeat(280_000)] });
    server.titles.set(attemptId, title);
  });
  return server;
}

/** A device with the works of the mockup's list it holds, and the two that are on it alone. */
async function worksDevice(server: WorksServer): Promise<Storage> {
  const { device } = memoryDevice();
  await setAccount(device, "a1");
  const profile = await addProfile(device, "c1");
  const context = {} as SheetSubmission;
  for (const attemptId of ["w0", "w2", "l0", "l1"]) {
    await profile?.beginAttempt({ attemptId, digest: MODULE_DIGEST });
    await profile?.addSubmission(attemptId, context, 0);
    const at = server.at(attemptId);
    if (at !== undefined) await profile?.markStored(attemptId, { history: 0, submissions: 1, at });
  }
  await profile?.markUnsent("l0", "offline");
  await profile?.markUnsent("l1", "too-large");
  return device;
}

/** The window of the works over its device, once that is filled. */
function WorksDrawn({ server }: { readonly server: WorksServer }) {
  const [device, setDevice] = useState<Storage | undefined>(undefined);
  useEffect(() => {
    void worksDevice(server).then(setDevice);
  }, [server]);
  return device === undefined ? null : (
    <WorksWindow
      profileId="c1"
      name="Comet"
      action={Action.ADULT}
      device={device}
      onClose={() => {}}
    />
  );
}

function worksOver(language: Language = "en", change: (server: WorksServer) => void = () => {}) {
  return () => {
    const server = worksServer(language);
    change(server);
    return inLanguage(
      <ApiProvider value={routedApi(server.routes)}>
        <WorksDrawn server={server} />
      </ApiProvider>,
      language,
    );
  };
}

/** The red of the words that erase, dark enough on the grey of their button. */
const ERASE_RED = [{ property: "colour", mockup: "#d70015", app: "#c4000f" }] as const;

const WORKS_WINDOW: readonly Region[] = [
  {
    name: "the window",
    mockup: { css: "[role=dialog][aria-labelledby=wk-title]" },
    app: { css: "dialog.nt-works" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "its heading",
    mockup: { css: "#wk-title" },
    app: { css: "dialog.nt-works h2" },
    followsText: "start",
  },
  {
    name: "whose they are",
    mockup: { css: "#wk-title + span" },
    app: { css: ".nt-works-head p" },
    followsText: "start",
  },
  {
    name: "the close",
    mockup: { css: "[aria-labelledby=wk-title] button >> nth=0" },
    app: { css: ".nt-works-head button" },
    differs: { what: ["font-size", "font-weight"], by: ICON_ALONE },
  },
];

const WORKS_LIST: readonly Region[] = [
  ...WORKS_WINDOW,
  {
    name: "the server's caption",
    mockup: { css: "[aria-labelledby=wk-title] section:first-of-type h3" },
    app: { css: ".nt-works-list > section:first-of-type h3" },
    followsText: "start",
    contrast: [{ property: "colour", mockup: "#6e6e73", app: "#636366" }],
  },
  {
    name: "the first row",
    mockup: { css: "[aria-labelledby=wk-title] section:first-of-type button >> nth=0" },
    app: { css: "button.nt-works-row >> nth=0" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "its tile",
    mockup: {
      css: "[aria-labelledby=wk-title] section:first-of-type button > span:first-child >> nth=0",
    },
    app: { css: "button.nt-works-row .nt-set-tile >> nth=0" },
    differs: {
      what: ["font-size", "font-weight", "background"],
      by: "app's one tile and its blue",
    },
  },
  {
    name: "its module",
    mockup: {
      css: "[aria-labelledby=wk-title] section:first-of-type button > span:nth-child(2) > span:first-child >> nth=0",
    },
    app: { css: "button.nt-works-row .nt-works-name >> nth=0" },
  },
  {
    name: "where it lies",
    mockup: {
      css: "[aria-labelledby=wk-title] section:first-of-type button > span:nth-child(2) > span:last-child >> nth=0",
    },
    app: { css: "button.nt-works-row .nt-works-where >> nth=0" },
  },
];

const WORKS_OPEN: readonly Region[] = [
  ...WORKS_WINDOW,
  {
    name: "the picture",
    mockup: { css: "[aria-labelledby=wk-title] svg[role=img]" },
    app: { css: ".nt-works-picture" },
    differs: { what: ["font-size"], by: NO_TEXT },
  },
  {
    name: "Erase from the server",
    mockup: { css: "[aria-labelledby=wk-title] svg[role=img] + button" },
    app: { css: "button.nt-works-erase" },
    contrast: ERASE_RED,
  },
];

const WORKS_ASK: readonly Region[] = [
  {
    name: "the question's window",
    mockup: { css: "[role=alertdialog][aria-labelledby=wk-ask]" },
    app: { css: "[role=alertdialog]" },
    differs: {
      what: ["font-size", "y", "height"],
      by: "app asks every question by its one window, whose line is of 13",
    },
  },
  {
    name: "Erase",
    mockup: { css: "[aria-labelledby=wk-ask] button:nth-of-type(1)" },
    app: { css: "[role=alertdialog] button.nt-ask-act" },
    differs: { what: ["y"], by: "app asks every question by its one window, whose line is of 13" },
  },
];

const listDrawn = () =>
  waitFor(() => expect(document.querySelectorAll(".nt-works-list > section")).toHaveLength(2));
/** The second work of the list, which this device does not hold, opened. */
async function workOpen() {
  await listDrawn();
  await userEvent.click(document.querySelectorAll("button.nt-works-row")[1] as HTMLElement);
  await waitFor(() => expect(document.querySelector("button.nt-works-erase")).toBeTruthy());
}
async function workAsked() {
  await workOpen();
  await userEvent.click(document.querySelector("button.nt-works-erase") as HTMLElement);
}

/** Comet with the storage on, among the mockup's children. */
const KEPT_KIDS = KIDS.map((kid) => (kid.profileId === "c1" ? { ...kid, workStorage: true } : kid));

/** The works on the server: the ways to their list, the list, one work and its erasure. */
const WORKS: readonly Compared[] = [
  {
    state: "works-row",
    draw: settings([], KEPT_KIDS, routedApi(worksServer().routes)),
    settle: async () => {
      await openProfileRow("Comet");
      await screen.findByRole("button", { name: "Works on the server 4" });
    },
    regions: [
      {
        name: "the row",
        mockup: { css: '.st-row:has-text("Works on the server") >> nth=0' },
        app: { css: 'button.nt-set-row:has-text("Works on the server")' },
        differs: { what: ["y"], by: DELETE_LOWER },
      },
    ],
  },
  ...(["en", "ru"] as const).flatMap((language): Compared[] => {
    const tail = language === "en" ? "" : "-ru";
    return [
      { state: `works${tail}`, draw: worksOver(language), settle: listDrawn, regions: WORKS_LIST },
      {
        state: `works-open${tail}`,
        draw: worksOver(language),
        settle: workOpen,
        regions: WORKS_OPEN,
      },
      {
        state: `works-erase${tail}`,
        draw: worksOver(language),
        settle: workAsked,
        regions: WORKS_ASK,
      },
    ];
  }),
  {
    state: "works-loading",
    draw: worksOver("en", (server) => {
      server.before = () => new Promise(() => {});
    }),
    settle: () => screen.findByText("Loading"),
    regions: [
      ...WORKS_WINDOW,
      {
        name: "the shapes of the rows",
        mockup: {
          css: "[aria-labelledby=wk-title] [aria-hidden=true][style*='border-radius: 16px']",
        },
        app: { css: ".nt-works-loading" },
        differs: { what: ["font-size"], by: NO_TEXT },
      },
    ],
  },
  {
    state: "works-failed",
    draw: worksOver("en", (server) => {
      server.failing = new ConnectError("the network failed", Code.Unavailable);
    }),
    settle: () => screen.findByRole("button", { name: "Try again" }),
    regions: [
      ...WORKS_WINDOW,
      {
        name: "what failed",
        mockup: { css: "[aria-labelledby=wk-title] [role=alert]" },
        app: { css: ".nt-works-failed > p" },
        followsText: "centre",
      },
      {
        name: "Try again",
        mockup: { css: "[aria-labelledby=wk-title] [role=alert] + button" },
        app: { css: "button.nt-works-main" },
      },
    ],
  },
  {
    state: "works-empty",
    draw: () =>
      inLanguage(
        <ApiProvider value={routedApi(new WorksServer().routes)}>
          <WorksWindow
            profileId="c1"
            name="Comet"
            action={Action.ADULT}
            device={memoryDevice().device}
            onClose={() => {}}
          />
        </ApiProvider>,
      ),
    settle: () => screen.findByText("No works on the server yet"),
    regions: [
      ...WORKS_WINDOW,
      {
        name: "that there is none",
        mockup: { text: "No works on the server yet" },
        app: { css: ".nt-works-none > p:first-child" },
        followsText: "centre",
      },
    ],
  },
  {
    state: "works-teen-menu",
    draw: () => teenHome(true),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Pebble, profile menu" })),
    regions: [
      {
        name: "My works on the server",
        mockup: { css: '.nt-menu-row:has-text("My works on the server") >> nth=0' },
        app: { css: '.nt-menu-row:has-text("My works on the server") >> nth=0' },
        differs: { what: ["background"], by: SHEET_SEES_THROUGH },
      },
    ],
  },
];

const EXPORT: readonly Compared[] = [
  {
    state: "settings-export",
    draw: exporting("build", COMET_EXPORTED),
    settle: () => screen.findByText("Works copied: 3 of 12"),
    regions: exportRegions("Exporting Comet’s profile…", EXPORT_COUNT),
  },
  {
    state: "settings-export-again",
    draw: exporting("again", COMET_EXPORTED),
    settle: async () => {
      await screen.findByText(/^A work changed on another device/);
      await screen.findByText("Works copied: 0 of 12");
    },
    regions: exportRegions("Exporting Comet’s profile…", EXPORT_COUNT),
  },
  {
    state: "settings-export-stopped",
    draw: exporting("stopped", COMET_EXPORTED),
    settle: () => screen.findByRole("dialog", { name: "The export has stopped" }),
    regions: exportRegions("The export has stopped", [EXPORT_MAIN]),
  },
  {
    state: "settings-export-changing",
    draw: exporting("changing", COMET_EXPORTED),
    settle: () => screen.findByRole("dialog", { name: "The works are still changing" }),
    regions: exportRegions("The works are still changing", [EXPORT_MAIN]),
  },
  {
    state: "settings-export-reload",
    draw: exporting("old", COMET_EXPORTED),
    settle: () => screen.findByRole("dialog", { name: "NovaTrail has been updated" }),
    regions: exportRegions("NovaTrail has been updated", [EXPORT_MAIN]),
  },
  {
    state: "settings-export-failed",
    draw: exporting("failed", COMET_EXPORTED),
    settle: () => screen.findByRole("dialog", { name: "The file could not be made" }),
    regions: exportRegions("The file could not be made", [EXPORT_MAIN]),
  },
  {
    state: "settings-export-ready",
    draw: exporting("ready", COMET_EXPORTED),
    settle: () => screen.findByRole("dialog", { name: "The file is ready" }),
    regions: exportRegions("The file is ready", [EXPORT_MAIN, ...EXPORT_FILE]),
  },
  {
    state: "settings-export-saved",
    draw: exporting("saved", COMET_EXPORTED),
    settle: saveFile,
    regions: exportRegions("Check your downloads", [EXPORT_MAIN, ...EXPORT_FILE]),
  },
  {
    state: "settings-delete-export",
    draw: settings([], 3),
    settle: async () => {
      await toDelete(false);
      await userEvent.click(screen.getByRole("button", { name: "Export first" }));
      await saveFile();
      await screen.findByRole("button", { name: "Back to the question" });
    },
    regions: exportRegions("Check your downloads", [EXPORT_MAIN, ...EXPORT_FILE]),
  },
  {
    state: "settings-delete-exported",
    draw: settings([], 3),
    settle: async () => {
      await toDelete(false);
      await userEvent.click(screen.getByRole("button", { name: "Export first" }));
      await saveFile();
      await userEvent.click(await screen.findByRole("button", { name: "Back to the question" }));
    },
    regions: [
      askWindow("Delete Comet’s profile?"),
      askButton("its Delete", 1, "danger"),
      askButton("its Export again", 2, "link"),
      askCancel(),
    ],
  },
  {
    state: "settings-account-export",
    draw: exporting("build", { what: "account" }),
    settle: () => screen.findByText("Works copied: 9 of 16"),
    regions: exportRegions("Exporting the account…", EXPORT_COUNT),
  },
  {
    state: "account-off-export",
    draw: exporting("build", { what: "account" }, accountOff(KIDS)),
    settle: () => screen.findByText("Works copied: 9 of 16"),
    regions: exportRegions("Exporting the account…", EXPORT_COUNT),
  },
  {
    state: "teen-export",
    draw: exporting(
      "ready",
      { what: "profile", profile: pebble(ConsentNeed.NONE), own: true },
      teenHome,
    ),
    settle: () => screen.findByRole("dialog", { name: "The file is ready" }),
    regions: exportRegions("The file is ready", [EXPORT_MAIN, ...EXPORT_FILE]),
  },
];

/** The deactivation of a child's profile and of the account, in Settings, on "Who's learning?" and on its own screen. */
const DEACTIVATION: readonly Compared[] = [
  {
    state: "settings-deactivate",
    draw: settings([], 3),
    settle: async () => {
      await openProfileRow("Comet");
      await userEvent.click(screen.getByRole("button", { name: "Deactivate profile" }));
    },
    regions: [
      {
        name: "the window",
        mockup: { role: "alertdialog", name: "Deactivate Comet’s profile?" },
        app: { role: "alertdialog", name: "Deactivate Comet’s profile?" },
        differs: { what: ["font-size", "y", "height"], by: `${NO_TEXT}; ${NO_DAY_YET}` },
      },
      askButton("its Deactivate", 1, "pause", NO_DAY_YET),
      askCancel(NO_DAY_YET),
    ],
  },
  {
    state: "settings-deactivate-pin",
    draw: settings([], 3),
    settle: async () => {
      await openProfileRow("Comet");
      await userEvent.click(screen.getByRole("button", { name: "Deactivate profile" }));
      await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));
    },
    regions: settingsPin("To deactivate Comet’s profile.", "To deactivate Comet’s profile"),
  },
  {
    state: "settings-child-off",
    draw: settings([], offKids()),
    settle: () => openProfileRow("Comet"),
    regions: [
      {
        name: "the page's heading",
        mockup: { css: ".st-bar h2" },
        app: { css: "main h1" },
        followsText: "centre",
        differs: { what: ["x"], by: WHOSE },
      },
      {
        name: "the avatar",
        mockup: { css: ".st-av-big" },
        app: { css: ".nt-set-hero .nt-avatar" },
      },
      {
        name: "Reactivate profile",
        mockup: { role: "button", name: "Reactivate profile" },
        app: { role: "button", name: "Reactivate profile" },
        contrast: ACCENT_TEXT,
        differs: { what: ["y"], by: OFF_PAGE },
      },
      {
        name: "Export the profile",
        mockup: { role: "button", name: "Export the profile" },
        app: { role: "button", name: "Export the profile" },
        contrast: ACCENT_TEXT,
        differs: { what: ["y"], by: OFF_PAGE },
      },
      {
        name: "Delete profile",
        mockup: { role: "button", name: "Delete profile" },
        app: { role: "button", name: "Delete profile" },
        differs: { what: ["y"], by: OFF_PAGE },
      },
    ],
  },
  {
    state: "settings-reactivate-pin",
    draw: settings([], offKids()),
    settle: async () => {
      await openProfileRow("Comet");
      await userEvent.click(screen.getByRole("button", { name: "Reactivate profile" }));
    },
    regions: settingsPin("To reactivate Comet’s profile.", "To reactivate Comet’s profile"),
  },
  {
    state: "settings-account",
    draw: settings(["account"], 3),
    regions: [
      {
        name: "the page's heading",
        mockup: { css: ".st-bar h2" },
        app: { css: "main h1" },
        followsText: "centre",
      },
      {
        name: "Export the account",
        mockup: { role: "button", name: "Export the account" },
        app: { role: "button", name: "Export the account" },
        contrast: ACCENT_TEXT,
      },
      {
        name: "Deactivate account",
        mockup: { role: "button", name: "Deactivate account" },
        app: { role: "button", name: "Deactivate account" },
      },
      {
        name: "Delete account",
        mockup: { role: "button", name: "Delete account" },
        app: { role: "button", name: "Delete account" },
      },
    ],
  },
  {
    state: "settings-account-deactivate",
    draw: settings(["account"], 3),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Deactivate account" })),
    regions: [
      {
        name: "the window",
        mockup: { role: "alertdialog", name: "Deactivate the account?" },
        app: { role: "alertdialog", name: "Deactivate the account?" },
        differs: {
          what: ["font-size", "y", "height"],
          by: `${NO_TEXT}; ${NO_DAY_YET}`,
        },
      },
      askButton("its Deactivate", 1, "pause", NO_DAY_YET),
      askCancel(NO_DAY_YET),
    ],
  },
  {
    state: "settings-account-signin",
    draw: settings(["account"], 3),
    settle: async () => {
      await userEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
      await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));
    },
    regions: FRESH_SIGN_IN,
  },
  { state: "account-off", draw: accountOff(KIDS), regions: OFF_CARD },
  {
    state: "account-off-reactivate",
    draw: accountOff(KIDS),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Reactivate" })),
    regions: FRESH_SIGN_IN,
  },
  {
    state: "account-off-delete",
    draw: accountOff(KIDS),
    settle: () => userEvent.click(screen.getByRole("button", { name: "Delete the account" })),
    regions: [askWindow("Delete the account?"), askButton("its Delete", 1, "danger"), askCancel()],
  },
  {
    state: "account-off-own",
    draw: accountOff([COMET_OFF, KIDS[1] ?? create(ProfileSchema), pebbleSelf(false)]),
    regions: [
      ...OFF_CARD.filter((region) => region.name !== "the card"),
      {
        name: "Pebble's Withdraw consent",
        mockup: { role: "button", name: "Withdraw Pebble’s consent" },
        app: { role: "button", name: "Withdraw Pebble’s consent" },
        differs: { what: ["colour"], by: SKY_RED },
      },
      {
        name: "Pebble's Export",
        mockup: { role: "button", name: "Export Pebble’s profile" },
        app: { role: "button", name: "Export Pebble’s profile" },
      },
    ],
  },
  {
    state: "account-off-withdraw",
    draw: accountOff([COMET_OFF, KIDS[1] ?? create(ProfileSchema), pebbleSelf(false)]),
    settle: () =>
      userEvent.click(screen.getByRole("button", { name: "Withdraw Pebble’s consent" })),
    regions: [
      askWindow("Withdraw your consent, Pebble?"),
      askButton("its Withdraw", 1, "danger"),
      askCancel(),
    ],
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "who-off",
      devices: [device],
      draw: whoOver(offKids()),
      regions: [
        ...whoChildren(
          device,
          "3 of 3 children. To add another, delete a profile in Settings.",
          "3 of 3 children. To add another, delete a profile in Settings",
        ).filter((region) => region.name !== "Comet's profile"),
        ...offCardOn(device),
      ],
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "who-off-pin",
      devices: [device],
      draw: whoOver(offKids(), () => (
        <PinSheet
          why="To open Comet’s deactivated profile"
          onRight={() => {}}
          onClose={() => {}}
          onForgot={() => {}}
        />
      )),
      regions: pinCard(
        "To open Comet’s deactivated profile.",
        "To open Comet’s deactivated profile",
      ),
    }),
  ),
  {
    state: "who-off-card",
    draw: whoOver(offKids(), () => (
      <OffCard
        profile={COMET_OFF}
        onReactivated={() => {}}
        onDeleted={() => {}}
        onFailed={() => {}}
        onClose={() => {}}
      />
    )),
    regions: [
      ...offWindow("Comet’s profile is deactivated"),
      askButton("its Reactivate", 1, "main"),
      askButton("its Export the profile", 2, "link"),
      askButton("its Delete the profile", 3, "caution"),
      askCancel(),
    ],
  },
  {
    state: "who-off-own",
    draw: whoOver([COMET_OFF, KIDS[1] ?? create(ProfileSchema), pebbleSelf(true)], () => (
      <OwnOff
        profile={pebbleSelf(true)}
        onWithdrawn={() => {}}
        onFailed={() => {}}
        onGrownUp={() => {}}
        onClose={() => {}}
      />
    )),
    regions: [
      ...offWindow("Pebble’s profile is deactivated"),
      askButton("its Export my profile", 1, "main"),
      askButton("its Withdraw my consent", 2, "caution"),
      askButton("its A grown-up", 3, "link"),
      askCancel(),
    ],
  },
];

/** Comet's muted card, in its place among the three: its frame, its lock and "Open". */
function offCardOn(device: Device): Region[] {
  const row: Partial<Region> =
    device === "phone" ? { differs: { what: ["y"], by: ROW_FOLLOWS } } : {};
  return [
    {
      name: "Comet's muted card",
      mockup: { css: ".ph-prow > button.pf:nth-of-type(2)" },
      app: { css: ".nt-learners > li:nth-child(2)" },
      ...row,
    },
    {
      name: "the lock on Comet's avatar",
      mockup: {
        css: '.ph-prow > button.pf:nth-of-type(2) .ph-pav > span[style*="border-radius: 19px"]',
      },
      app: { css: ".nt-learners > li:nth-child(2) .nt-learner-lock" },
      ...row,
    },
    {
      name: "Open, a pill of glass",
      mockup: { css: ".ph-prow > button.pf:nth-of-type(2) .ph-pstart" },
      app: { css: ".nt-learners > li:nth-child(2) .nt-learner-start" },
      ...row,
    },
  ];
}

/** api for a text asked anew: the next versions in force, with what is new in each. */
const RENEW_API = routedApi((router) =>
  router.service(LegalService, {
    getLegalTexts: () => ({
      texts: Object.entries(NEWS).map(([id, news]) => {
        const version = id === "privacy-policy" ? 7 : 3;
        return create(LegalTextSchema, {
          id,
          version,
          inForceSince: "2026-12-24",
          body: "# A text\n",
          summary: "The gist.",
          summaryLanguage: "en",
          news: news.map(([title, text]) => ({ version, title, text })),
        });
      }),
    }),
  }),
);

/** A text asked anew of the profile given, one of the questions in a row or alone. */
function renew(kind: RenewKind, profile: Profile, api: Api = RENEW_API, at?: number) {
  return () =>
    inLanguage(
      <ApiProvider value={api}>
        <Renew
          kind={kind}
          profile={profile}
          accepted={
            new Map([
              ["privacy-policy", 6],
              ["terms-of-use", 2],
              ["parent-consent", 2],
              ["teen-consent", 2],
            ])
          }
          {...(at === undefined ? {} : { step: { at, of: 3 } })}
          done={{
            onAccount: () => {},
            onProfile: () => {},
            onWithdrawn: () => {},
            onAccountDeleted: () => {},
          }}
          onFailed={() => {}}
          onNotNow={() => {}}
          onWhole={() => {}}
        />
      </ApiProvider>,
    );
}

/** The card of a text asked anew: its heading, its avatar and the two answers. */
function renewCard(heading: string, yes: string, no: string): readonly Region[] {
  return [
    {
      name: "the card",
      mockup: { css: ".ph-owncol" },
      app: { css: ".nt-profiles-top ~ .nt-column" },
      differs: {
        what: ["height"],
        by: "a card higher than the window scrolls with app's page, in the mockup inside itself",
      },
    },
    addHeading(heading),
    {
      name: "the avatar",
      mockup: { css: ".ph-owncol > span:first-child" },
      app: { css: ".nt-avatar-profile" },
    },
    ...[yes, no].map(
      (name): Region => ({
        name,
        mockup: { role: "radio", name },
        app: { css: `.nt-renew-answer:has(span:text-is("${name}"))` },
        differs: { what: ["y"], by: SHIFTED },
      }),
    ),
    {
      name: "Continue",
      mockup: { role: "button", name: "Continue" },
      app: { role: "button", name: "Continue" },
      differs: { what: ["y"], by: SHIFTED },
    },
  ];
}

const TERMS_ASKED = renewCard(
  "New terms and privacy policy",
  "I accept the terms of use and the privacy policy",
  "I don’t accept",
);

/** A child whose parent has not answered the consent asked anew: photos of pages closed. */
const COMET_ASKED: Learner = {
  ...SAM,
  learner: create(ProfileSchema, {
    profileId: "c1",
    pseudonym: "Comet",
    avatar: "rocket",
    ageCategory: "under_13",
    consent: {
      giver: ConsentGiver.PARENT,
      need: ConsentNeed.NONE,
      renewalDue: true,
      closed: [ConsentScope.PAGE_PHOTOS, ConsentScope.OWN_QUESTIONS],
    },
  }),
  answerRenewal: () => {},
};

/** The legal texts asked anew: the owner's, a parent's for a child, a learner's own. */
const ASKED_ANEW: readonly Compared[] = [
  {
    state: "renew-terms",
    draw: renew("terms", SAM.learner, RENEW_API, 1),
    settle: () => screen.findByText("Tasks from paper."),
    regions: TERMS_ASKED,
  },
  {
    state: "renew-terms-loading",
    draw: renew("terms", SAM.learner, TEEN_READING, 1),
    regions: TERMS_ASKED,
  },
  {
    state: "renew-child",
    draw: renew("parent", KIDS[0] ?? create(ProfileSchema), RENEW_API, 2),
    settle: () => screen.findByText("Photos of pages."),
    regions: renewCard(
      "Comet: your consent again",
      "I am Comet’s parent or legal guardian and I agree",
      "No: pause Comet’s profile",
    ),
  },
  {
    state: "renew-teen",
    draw: renew("own", pebble(ConsentNeed.NONE)),
    settle: () => screen.findByText("Photos of pages."),
    regions: renewCard("Your consent again", "I agree", "No: delete my profile"),
  },
  {
    state: "renew-less-home",
    draw: () => framed("home", <OwnHome />, LEGAL_API, COMET_ASKED),
    regions: [
      {
        name: "A task from my paper",
        mockup: { css: ".nt-paper" },
        app: { css: ".nt-paper" },
        differs: { what: ["font-size"], by: NO_TEXT },
      },
      {
        name: "Ask a grown-up",
        mockup: { role: "button", name: "Ask a grown-up" },
        app: { role: "button", name: "Ask a grown-up" },
      },
    ],
  },
];

const SCREENS: readonly Compared[] = [
  ...WAY_IN,
  ...LEGAL_TEXTS,
  ...SETTINGS,
  ...DEACTIVATION,
  ...EXPORT,
  ...WORKS,
  ...OWN_CONSENT,
  ...ASKED_ANEW,
  ...LEARNERS_WORD,
  ...AGE_AGAIN,
  ...OWN_KEY,
  ...DEVICES.map(
    (device): Compared => ({
      state: "home",
      devices: [device],
      draw: home,
      // The pointer a state before left where the cognitive map's place now stands: it leaves
      // for a heading, so that the place is not drawn hovered.
      settle: () => userEvent.hover(screen.getByRole("heading", { name: "Tasks from my paper" })),
      regions: [...frameOf(device), ...HOME],
    }),
  ),
  ...DEVICES.flatMap((device): Compared[] => [
    {
      state: "home-dots",
      devices: [device],
      draw: home,
      settle: hintOf("Logic puzzles", "In progress"),
      regions: hintRegions("Logic puzzles", "In progress", ["line", "count"]),
    },
    {
      state: "later-home-dots-no-tasks",
      devices: [device],
      draw: homeNoTasks,
      settle: hintOf("Enumeration", "Needs the tutor"),
      regions: hintRegions("Enumeration", "Needs the tutor", ["line"]),
    },
  ]),
  ...DEVICES.map(
    (device): Compared => ({
      state: "home-tasks",
      devices: [device],
      draw: home,
      settle: () =>
        userEvent.click(
          screen.getAllByRole("button", {
            description: "Choose which tasks to solve",
          })[0] as HTMLElement,
        ),
      regions:
        device === "ipad" ? PICK.map((region) => differing(region, ["x", "y"], PICK_PLACED)) : PICK,
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "later-tasks-no-tasks",
      devices: [device],
      draw: homeNoTasks,
      settle: () =>
        userEvent.click(
          screen.getAllByRole("button", {
            description: "Choose which tasks to solve",
          })[0] as HTMLElement,
        ),
      regions:
        device === "ipad"
          ? [...PICK, ...PICK_NO_TASKS].map((region) => differing(region, ["x", "y"], PICK_PLACED))
          : [...PICK, ...PICK_NO_TASKS],
    }),
  ),
  {
    state: "home-tasks-own",
    draw: home,
    settle: async () => {
      await userEvent.click(
        screen.getAllByRole("button", {
          description: "Choose which tasks to solve",
        })[0] as HTMLElement,
      );
      const pick = screen.getByRole("dialog", { name: "Which tasks to solve?" });
      // The first is the chip of the skills suggested, as the mockup presses it.
      await userEvent.click(
        within(pick).getAllByRole("button", { name: "Number patterns" })[0] as HTMLElement,
      );
      // The focus back on the row scrolls the page on a phone; the mockup's stays at its top. The
      // pointer leaves the chip's place first: with the page at its top, what stands under that
      // place opens on hover in WebKit and scrolls the page back down.
      await userEvent.hover(screen.getByRole("heading", { name: "Tasks from my paper" }));
      window.scrollTo(0, 0);
    },
    regions: TILES,
  },
  {
    state: "lessons",
    draw: lessonsPage,
    settle: () => screen.findByRole("button", { name: /Pigeonhole principle/ }),
    regions: LESSONS,
  },
  {
    state: "lessons-box",
    draw: lessonsPage,
    settle: async () => {
      await userEvent.click(
        await screen.findByRole("button", {
          name: "Techniques 3 in the box of Olympiad maths 1–6",
        }),
      );
      await screen.findAllByRole("img", { name: "Count the hops" });
    },
    regions: LESSONS_BOX,
  },
  {
    state: "home-switch",
    draw: home,
    settle: () => userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" })),
    regions: MENU,
  },
  {
    state: "later-switch",
    draw: childHome,
    settle: childMenuOpen,
    regions: CHILD_MENU,
  },
  {
    state: "later-help",
    draw: () => helpHome("en"),
    settle: () => childHelpOpen("en"),
    regions: childHelp("en"),
  },
  {
    state: "later-help-ru",
    draw: () => helpHome("ru"),
    settle: () => childHelpOpen("ru"),
    regions: childHelp("ru"),
  },
  {
    state: "later-grownups",
    draw: childHome,
    settle: async () => {
      await childMenuOpen();
      await userEvent.click(screen.getByRole("button", { name: "Settings, behind the PIN" }));
    },
    regions: MENU_PIN,
  },
  {
    state: "home-help",
    draw: home,
    settle: async () => {
      await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
      await userEvent.click(screen.getByRole("button", { name: "Help" }));
    },
    regions: HELP,
  },
  {
    state: "home-bell",
    draw: home,
    settle: () => userEvent.click(screen.getByRole("button", { name: "Notifications" })),
    regions: [...BELL, BELL_CLEAR, bellCaption(0, "Documents"), ...BELL_TEXT],
  },
  {
    state: "home-bell-keep",
    draw: () => framed("home", <OwnHome />, LEGAL_API, { ...SAM, storing: true }),
    settle: async () => {
      await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
      await screen.findByText(/turn that off in Settings/);
    },
    regions: [...BELL, BELL_CLEAR, bellCaption(0, "Documents"), ...BELL_TEXT],
  },
  {
    state: "home-bell-none",
    draw: () => framed("home", <OwnHome />, NO_NEXT_API),
    settle: async () => {
      await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
      await screen.findByText("Nothing new yet");
    },
    regions: [...BELL, BELL_NONE],
  },
  {
    state: "home-bell-goal",
    draw: homeEnded,
    settle: async () => {
      const bell = screen.getByRole("button", { name: "Notifications" });
      await waitFor(() => expect(bell).toHaveAccessibleDescription("1 new"));
      await userEvent.click(bell);
      await waitFor(() => expect(bell).not.toHaveAccessibleDescription("1 new"));
    },
    regions: bellEnded("ipad", 1),
  },
  ...(["en", "ru"] as const).map(
    (language): Compared => ({
      state: language === "en" ? "home-bell-child" : "home-bell-child-ru",
      draw: () => childrenEnded(language),
      settle: async () => {
        const [bell, goals] =
          language === "en" ? ["Notifications", "Children's goals"] : ["Уведомления", "Цели детей"];
        await userEvent.click(screen.getByRole("button", { name: bell }));
        await screen.findByText(goals);
      },
      regions: [
        ...(language === "en" ? BELL : []),
        BELL_CLEAR,
        bellCaption(0, "Children's goals"),
        ...bellChild(0, "Comet's goal"),
        ...bellChild(1, "Juniper's goal"),
      ],
    }),
  ),
  ...DEVICES.map(
    (device): Compared => ({
      state: "cog-bell-open",
      devices: [device],
      draw: homeThenMap,
      settle: async () => {
        await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
        await userEvent.click(await screen.findByRole("button", { name: /^Numbers and counting/ }));
        await goalDrawn();
      },
      regions: [...cogHead(device, true), ...cogGoal(device, true), ...cogProfile(device)],
    }),
  ),
  ...(Object.keys(SIZES) as Device[]).map(
    (device): Compared => ({
      state: "cog-bell",
      devices: [device],
      draw: boardEnded,
      settle: bellOnMap,
      regions: bellEnded(device, 4),
    }),
  ),
  ...(Object.keys(SIZES) as Device[]).map(
    (device): Compared => ({
      state: "cog-bell-more",
      devices: [device],
      draw: boardEnded,
      settle: async () => {
        await bellOnMap();
        await userEvent.click(screen.getByRole("button", { name: "3 more" }));
      },
      regions: bellEarlier(device),
    }),
  ),
  ...(Object.keys(SIZES) as Device[]).map(
    (device): Compared => ({
      state: "cog-bell-removed",
      devices: [device],
      draw: boardEnded,
      settle: async () => {
        await bellOnMap();
        await userEvent.click(
          screen.getByRole("button", { name: "Remove the notifications of the goal “Creativity”" }),
        );
      },
      regions: [
        ...bellGoals(device, ["Numbers and counting", "Logic and reasoning", "Space and shapes"]),
        ...bellUndo(device),
      ],
    }),
  ),
  ...(Object.keys(SIZES) as Device[]).map(
    (device): Compared => ({
      state: "cog-bell-cleared",
      devices: [device],
      draw: boardEnded,
      settle: async () => {
        await bellOnMap();
        await userEvent.click(screen.getByRole("button", { name: "Remove all notifications" }));
      },
      regions: hungOn(device, [...BELL, BELL_NONE, ...bellUndo(device)]),
    }),
  ),
  {
    state: "home-quota",
    draw: home,
    settle: async () =>
      userEvent.click(await screen.findByRole("button", { name: "Tutor time: 20% used today" })),
    regions: QUOTA,
  },
  ...DEVICES.map(
    (device): Compared => ({
      state: "subjects",
      devices: [device],
      draw: () => subjects(),
      regions: [
        ...frameOf(device).filter((region) => region.name !== "Home, the place shown"),
        ...SUBJECTS_REGIONS,
      ],
    }),
  ),
  ...DEVICES.flatMap((device): Compared[] => [
    {
      state: "home-course",
      devices: [device],
      draw: homeCourse,
      settle: () =>
        userEvent.click(screen.getByRole("button", { name: "Grade 3: choose the grade" })),
      regions: HOME_COURSE(device),
    },
    {
      state: "home-evolving",
      devices: [device],
      draw: homeCourse,
      settle: () =>
        userEvent.click(
          screen.getByRole("button", { name: "Evolving: AI runs this course. What it means" }),
        ),
      regions: HOME_EVOLVING(device),
    },
  ]),
  { state: "subjects-course", draw: subjectsCourse, regions: SUBJECTS_COURSE },
  {
    state: "subjects-no-translation",
    draw: () => subjects(true),
    regions: [
      {
        name: "the check board's line",
        mockup: { css: 'div[data-card="Introductory block"] .nt-lang-note' },
        app: { css: ".nt-catalog-card .nt-lang-note" },
        followsText: "start",
        differs: { what: ["y"], by: MARK_ALONE },
      },
    ],
  },
  {
    state: "module-page",
    draw: modulePage(
      { ...(MODULES[0] as ModuleCard), skillList: skillsOf([], 45) },
      OLYMPIAD_PAGE,
      true,
    ),
    settle: pageIn,
    regions: [
      ...pageHead(true, true),
      PAGE_OFF,
      {
        name: "the license, which leads to its text",
        mockup: { css: '.nt-mp-info button:text-is("Apache-2.0")' },
        app: { css: "button.nt-mp-license" },
        followsText: "start",
        differs: { what: ["y"], by: PAGE_TEXTS },
      },
    ],
  },
  {
    state: "module-page-loading",
    draw: modulePage(MODULES[0] as ModuleCard, "loading", true),
    settle: pageIn,
    regions: PAGE_LOADING,
  },
  {
    state: "module-page-connect",
    draw: modulePage(BOARD_CARD, BOARD_PAGE, false),
    settle: pageIn,
    regions: pageHead(false, true),
  },
  {
    state: "module-page-board",
    draw: modulePage(BOARD_CARD, BOARD_PAGE, true),
    settle: pageIn,
    regions: [...pageHead(false, true), PAGE_OFF],
  },
  {
    state: "module-page-no-translation",
    draw: modulePage(BOARD_RU_CARD, BOARD_RU_PAGE, false),
    settle: pageIn,
    regions: [
      ...pageHead(false, true),
      {
        name: "the note of no translation",
        mockup: { css: ".nt-mp-lang" },
        app: { css: ".nt-mp-lang" },
        followsText: "start",
      },
    ],
  },
  { state: "course-page", draw: coursePage, settle: pageIn, regions: COURSE_PAGE },
  {
    state: "course-page-grade",
    draw: modulePage(COURSE_MODULES[5] as ModuleCard, GRADE_PAGE, false, 6, "Olympiad Maths"),
    settle: pageIn,
    regions: pageHead(false, true),
  },
  {
    state: "module-page-grade",
    draw: modulePage(COURSE_MODULES[5] as ModuleCard, GRADE_PAGE, false, 6),
    settle: pageIn,
    regions: pageHead(false, true),
  },
  ...COGNITIVE,
  ...COGNITIVE_CHILD,
  ...LETTER,
  { state: "map", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  // A skill of an ability's sheet tapped: its module's skill map.
  { state: "cog-skills-map", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  // A skill chosen: its card is skill-map's, at the foot of the window; the head and the frame stay.
  { state: "map-skill", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  { state: "map-skill-locked", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  // Its examples whose pictures load: the sheet in the card is skill-map's too.
  { state: "map-skill-examples-loading", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  // A skill with no tasks for the profile: grey, its legend's line and its card are skill-map's.
  { state: "later-map-no-tasks", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  { state: "later-map-no-tasks-skill", draw: skillMap("Olympiad maths 1–6"), regions: MAP },
  ...MODULE_TASKS,
  ...CARRY,
  {
    state: "lesson",
    draw: explanation,
    settle: readAloudOn,
    regions: [...LESSON_BAR, ...EXPLANATION, ...LESSON_ROW],
  },
  {
    state: "lesson-segments",
    draw: explanation,
    settle: async () => {
      await readAloudOn();
      await userEvent.click(
        screen.getByRole("button", { name: "Explanation · 1 of 4: segments of the lesson" }),
      );
    },
    regions: [...LESSON_BAR, ...SEGMENTS],
  },
  ...DEVICES.map((device) => ({
    state: "example",
    devices: [device],
    draw: workedExample(),
    settle: canvasDrawn,
    regions: [...LESSON_BAR, ...exampleRow(device)],
  })),
  ...DEVICES.map((device) => ({
    state: "example-demo",
    devices: [device],
    draw: workedExample(4),
    settle: canvasDrawn,
    regions: [...LESSON_BAR, ...exampleRow(device, true)],
  })),
  { state: "lesson-end", draw: lessonEnd, regions: LESSON_END },
  {
    state: "home-course-signs",
    draw: homeCourseSigns,
    settle: () => userEvent.hover(screen.getByRole("heading", { name: "Tasks from my paper" })),
    regions: [
      {
        name: "the course's card",
        mockup: { css: ".nt-subject:first-child" },
        app: { css: ".nt-subject:first-child" },
      },
    ],
  },
  {
    state: "signs-riddle",
    draw: signs(),
    settle: () => signsShown(),
    regions: signsRegions([SIGNS_HINT]),
  },
  {
    state: "signs-riddle-picked",
    draw: signs(),
    settle: async () => {
      await signsShown();
      await signsChoose("E", /^You chose E\./);
    },
    regions: signsRegions([...SIGNS_VERDICT], true),
  },
  {
    state: "signs-stages",
    draw: signs(),
    settle: async () => {
      await signsShown();
      await stagesOpened();
    },
    regions: STAGES_POP,
  },
  {
    state: "signs-adult",
    draw: signs(),
    settle: async () => {
      await signsShown();
      await adultOpened();
    },
    regions: ADULT_POP,
  },
  {
    state: "signs-empty",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsShown();
      await signsCheck("The sheet is empty");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP, SIGNS_HINT]),
  },
  {
    state: "signs-key-1-lit",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsShown();
      await signsMark("horns");
    },
    regions: signsRegions([...SIGNS_STEP, SIGNS_HINT]),
  },
  {
    state: "signs-key-1-miss",
    draw: signs({ kept: 1 }),
    settle: signsMissed,
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP, SIGNS_HINT]),
  },
  {
    state: "signs-key-1-right",
    draw: signs({ kept: 1 }),
    settle: signsNoticed,
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP]),
  },
  {
    state: "signs-key-2-not-yet",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(2);
      await signsTap("A", "C");
      await signsCheck("Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP, SIGNS_HINT]),
  },
  {
    state: "signs-key-2-hint",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(2);
      await signsPress("Hint");
      await screen.findByText("Point at each card and ask: horns?");
    },
    regions: signsRegions([...SIGNS_STEP]),
  },
  {
    state: "signs-key-3-trap",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(3);
      await signsTap("E");
      await signsCheck("Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP, SIGNS_HINT]),
  },
  {
    state: "signs-key-3-right",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(3);
      await signsTap("A", "E");
      await signsCheck("Correct");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP]),
  },
  {
    state: "signs-key-4-not-yet",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(4);
      await signsTable(["A no hat", 1]);
      await signsCheck("Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP, SIGNS_HINT], true),
  },
  {
    state: "signs-key-4-empty",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(4);
      await signsTable(["D no hat", 0]);
      await signsCheck("Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP, SIGNS_HINT], true),
  },
  {
    state: "signs-key-4-right",
    draw: signs({ kept: 1 }),
    settle: async () => {
      await signsAtKey(4);
      await signsTable();
      await signsCheck("Correct");
    },
    regions: signsRegions([...SIGNS_VERDICT, ...SIGNS_STEP], true),
  },
  {
    state: "signs-fork-trap",
    draw: signs({ kept: 5 }),
    settle: async () => {
      await signsShown();
      await signsTap("A", "B", "C");
      await signsCheck("Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, SIGNS_HINT]),
  },
  {
    state: "signs-fork-right",
    draw: signs({ kept: 5 }),
    settle: async () => {
      await signsShown();
      await signsTap("A", "B");
      await signsCheck("Correct");
    },
    regions: signsRegions([...SIGNS_VERDICT]),
  },
  {
    state: "signs-recognize-wrong",
    draw: signs({ ended: [2, 3, 4, 5], kept: 10 }),
    settle: async () => {
      await signsShown("apples");
      await signsChoose("tree", "Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, SIGNS_HINT]),
  },
  {
    state: "signs-recognize-right",
    draw: signs({ ended: [2, 3, 4, 5], kept: 10 }),
    settle: async () => {
      await signsShown("apples");
      await signsChoose("basket", "Correct");
    },
    regions: (device) =>
      signsRegions([...SIGNS_VERDICT])(device).map((region, i) =>
        i < 3 ? region : differing(region, ["box"], SIGNS_SIGNALS),
      ),
  },
  {
    state: "signs-box",
    draw: signs({ ended: [2, 3, 4, 5], kept: 11 }),
    settle: () => signsShown(),
    regions: signsRegions([SIGNS_HINT]),
  },
  {
    state: "signs-box-not-yet",
    draw: signs({ ended: [2, 3, 4, 5], kept: 11 }),
    settle: async () => {
      await signsShown();
      await signsTap("A", "B", "C");
      await signsCheck("Not yet");
    },
    regions: signsRegions([...SIGNS_VERDICT, SIGNS_HINT], true),
  },
  {
    state: "signs-box-right",
    draw: signs({ ended: [2, 3, 4, 5], kept: 11 }),
    settle: signsWhy,
    regions: (device) =>
      signsRegions(
        [],
        true,
      )(device).map((region) =>
        region.name === "the tutor's plaque" ? differing(region, ["box"], SIGNS_WHY) : region,
      ),
  },
  {
    state: "signs-end",
    draw: signs({ ended: [2, 3, 4, 5], kept: 11 }),
    settle: signsBoxed,
    regions: SIGNS_END,
  },
  {
    state: "signs-end-stages",
    draw: signs({ ended: [2, 3, 4, 5], kept: 11 }),
    settle: async () => {
      await signsBoxed();
      await stagesOpened();
    },
    regions: STAGES_POP,
  },
  {
    state: "signs-end-adult",
    draw: signs({ ended: [2, 3, 4, 5], kept: 11 }),
    settle: async () => {
      await signsBoxed();
      await adultOpened();
    },
    regions: ADULT_POP,
  },
];

afterEach(() => {
  window.location.hash = "";
  vi.useRealTimers();
  for (const letGo of heldWritings.splice(0)) letGo();
});

describe.each(Object.keys(SIZES) as Device[])("on %s", (device) => {
  const compared = SCREENS.filter(
    (screen) => screen.devices?.includes(device) ?? DEVICES.includes(device),
  );
  it.each(compared)("$state as the mockup", async ({ state, draw, regions, until, settle }) => {
    const [width, height] = SIZES[device];
    await page.viewport(width, height);
    render(draw());
    // As the mockup's page sets data-ready: the screen drawn, its fonts loaded, a frame painted.
    await settle?.();
    await document.fonts.ready;
    await new Promise((painted) => requestAnimationFrame(painted));
    const differences = await commands.mockupCompare(
      state,
      device,
      typeof regions === "function" ? regions(device) : regions,
    );
    if (until === undefined) expect(differences.filter((d) => d.by === undefined)).toEqual([]);
  });
});
