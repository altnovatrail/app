// Every screen of app, in English, in Russian and in the pseudo-language, at a plain width and at
// 320 CSS px: no violation of WCAG 2.2 A and AA that axe-core finds, every target at least
// 44 × 44 CSS px, no sideways scroll and no text cut. Each screen is found by its role and name.
import "@altnovatrail/canvas";
import "@altnovatrail/skill-map";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import "../theme/theme.css";
import {
  AccountSchema,
  ConsentGiver,
  ConsentNeed,
  GetQuotaResponseSchema,
  ProfileSchema,
  type QuotaShareSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { TutorReply } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  ChoiceKind,
  CloseReason,
  EngineChoiceSchema,
  GoalEndReason,
  GoalSchema,
  ReasonCode,
  RunEndReason,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  LessonState,
  ListLessonsResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import {
  LegalService,
  LegalTextSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import {
  AnchorSkillHolding,
  GetPortraitLetterResponseSchema,
  GetSkillMapResponseSchema,
  ModuleAbilitySchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { userEvent } from "vitest/browser";
import { LearnerProvider } from "../account/AccountGate.tsx";
import { AddLearner, newFlow } from "../account/AddLearner.tsx";
import { ChooseScreen } from "../account/ChooseScreen.tsx";
import { InviteScreen, type TextsRead } from "../account/InviteScreen.tsx";
import { LearnerText } from "../account/LearnerText.tsx";
import { OwnConsent } from "../account/OwnConsent.tsx";
import { OwnerProfileScreen } from "../account/OwnerProfileScreen.tsx";
import { PinSheet } from "../account/PinSheet.tsx";
import { Renew } from "../account/Renew.tsx";
import type { RenewKind } from "../account/renewal.ts";
import { WithdrawOwn } from "../account/WithdrawOwn.tsx";
import { AdultSection } from "../adults/AdultSection.tsx";
import { DevicePage } from "../adults/DevicePage.tsx";
import { ProfilePage } from "../adults/ProfilePage.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { App } from "../app/App.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { HOME, LEGAL, TUTOR } from "../app/router.ts";
import { ShellBar } from "../app/Shell.tsx";
import {
  Framed,
  Held,
  Offline,
  OtherTab,
  ReadFailed,
  ReloadOffer,
  StorageGone,
  Unconfigured,
} from "../boot/Screens.tsx";
import { UpdateApp } from "../boot/UpdateApp.tsx";
import { CognitiveMapScreen } from "../cognitive/CognitiveMapScreen.tsx";
import { areaItem } from "../cognitive/goal.ts";
import type { Language } from "../i18n/language.ts";
import { WORDS, wordsOf } from "../i18n/words.ts";
import { LegalPages } from "../legal/LegalPages.tsx";
import { Example } from "../lesson/Example.tsx";
import { Explanation } from "../lesson/Explanation.tsx";
import { LessonEnd } from "../lesson/Lesson.tsx";
import { ContinueButton, LessonScreen, type LessonScreenProps } from "../lesson/LessonScreen.tsx";
import { NextStep } from "../next/NextStep.tsx";
import { KeyHolder } from "../ownkey/holder.ts";
import { KeyHolderProvider } from "../ownkey/OwnKeyContext.tsx";
import { LicensePages, licenseRoute } from "../packages/LicensePage.tsx";
import { type Packages, PackagesProvider } from "../packages/PackagesContext.tsx";
import { Camera } from "../paper/Camera.tsx";
import { Pick } from "../paper/Pick.tsx";
import { type ModuleSide, Solve } from "../paper/Solve.tsx";
import type { BegunTask } from "../paper/solve.ts";
import { SignInScreen } from "../signin/SignInScreen.tsx";
import { moduleMapRoute, SkillMapRoute } from "../skills/SkillMapScreen.tsx";
import { addProfile } from "../storage/profile.ts";
import { addDatabase, setAccount } from "../storage/registry.ts";
import { PROFILE_SCHEMA, profileDatabase } from "../storage/schema.ts";
import { CoursePage } from "../subjects/CoursePage.tsx";
import { type CourseInfo, grouped } from "../subjects/courses.ts";
import { LessonsRoute, lessonsRoute } from "../subjects/LessonsScreen.tsx";
import { HomeScreen } from "../subjects/MySubjects.tsx";
import type { ModuleAbout, ModuleCard, SkillList } from "../subjects/modules.ts";
import { CatalogScreen } from "../subjects/SubjectsPage.tsx";
import type { SkillCounts } from "../subjects/states.ts";
import { StoppedTask } from "../task/StoppedTask.tsx";
import {
  atRest,
  axeViolations,
  captionlessOffList,
  overflows,
  settledViolations,
  smallTargets,
  underSystem,
} from "../test/a11y.ts";
import { ability } from "../test/abilities.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { keepBySystem, WINDOWS } from "../test/insets.ts";
import { inLanguage } from "../test/language.tsx";
import { PSEUDO } from "../test/pseudo.ts";
import { fakeSpeech } from "../test/speech.ts";
import { WorksServer } from "../test/works.ts";
import { ReportProblem } from "../tutor/ReportProblem.tsx";
import { TutorPages } from "../tutor/TutorPage.tsx";
import { SpeechProvider, VoicingProvider } from "../voice/VoicingContext.tsx";

const OWNER = create(ProfileSchema, {
  profileId: "p1",
  owner: true,
  pseudonym: "Ёжик",
  ageCategory: "adult",
});

/** The owner, whose goals ended by each reason, the newest first, one goal twice. */
const ENDED = create(ProfileSchema, {
  profileId: "p1",
  owner: true,
  pseudonym: "Ёжик",
  ageCategory: "adult",
  goalEnds: [
    {
      area: "numbers",
      reason: GoalEndReason.REACHED,
      endedAt: timestampFromDate(new Date(2026, 10, 30)),
    },
    {
      area: "numbers",
      reason: GoalEndReason.REMOVED,
      endedAt: timestampFromDate(new Date(2026, 10, 27, 18, 42)),
    },
    {
      area: "logic",
      reason: GoalEndReason.REMOVED,
      endedAt: timestampFromDate(new Date(2026, 10, 27)),
    },
    {
      area: "space",
      reason: GoalEndReason.MONTH_OVER,
      endedAt: timestampFromDate(new Date(2026, 10, 24)),
    },
  ],
});

/** A child of the owner's whose goal ended, with none in force. */
const COMET_ENDED = create(ProfileSchema, {
  profileId: "c1",
  pseudonym: "Comet",
  avatar: "rocket",
  ageCategory: "under_13",
  goalEnds: ENDED.goalEnds.slice(0, 1),
});

/** A course of two grades, the first connected, and the card of its module. */
const A11Y_COURSE: CourseInfo = {
  courseId: "novatrail/olympiad-tasks",
  version: "1.0.0",
  title: "Olympiad Maths",
  description: "Tasks of olympiads, a module a grade.",
  subject: "mathematics",
  language: "en",
  languages: { explanation: "en", translations: [] },
  evolving: true,
  grades: [1, 2].map((grade) => ({ grade, moduleId: `novatrail/olympiad-tasks-${grade}` })),
};
const COURSE_CARDS: ModuleCard[] = [
  {
    moduleId: "novatrail/olympiad-tasks-1",
    digest: "sha256:1",
    title: "Olympiad Maths, grade 1",
    language: "en",
    skills: {
      mastered: 3,
      "time-to-review": 1,
      "in-progress": 2,
      "ready-to-start": 1,
      locked: 4,
      "needs-tutor": 0,
      "no-tasks": 0,
      "not-assessed": 0,
    },
    about: {
      subject: "mathematics",
      ageCategories: ["under_13"],
      grades: [1],
      version: "1.0.0",
      authors: ["The NovaTrail authors"],
      license: "Apache-2.0",
    },
    lesson: null,
  },
];

/** The owner chosen, as the gate gives the learner's screens. */
const CHOSEN = {
  learner: OWNER,
  switchLearner: () => {},
  signOut: () => {},
  openLegal: () => {},
  onSaved: () => {},
  onFailed: () => {},
};

/** Home with nothing connected, in the frame of its bar, and presses on buttons of the bar and its menu, in order. */
function homeWith(...buttons: string[]): [() => ReactNode, () => Promise<void>] {
  return [
    () => (
      <ApiProvider value={{} as Api}>
        <LearnerProvider value={CHOSEN}>
          <div className="nt-shell">
            <ShellBar place="home" />
            <HomeScreen connected={[]} />
          </div>
        </LearnerProvider>
      </ApiProvider>
    ),
    async () => {
      for (const button of buttons)
        await userEvent.click(document.querySelector(button) as HTMLElement);
      await expect.element(page.getByRole("dialog")).toBeVisible();
    },
  ];
}

/** Home of a child, their Help opened from the menu. */
function childHelp(): [() => ReactNode, () => Promise<void>] {
  const learner = create(ProfileSchema, {
    profileId: "c1",
    pseudonym: "Comet",
    avatar: "rocket",
    ageCategory: "under_13",
    country: "US",
  });
  const [, press] = homeWith(
    "button.nt-learner-pill",
    ".nt-menu-row:has(.nt-menu-more) ~ .nt-menu-row:has(.nt-menu-more)",
  );
  return [
    () => (
      <ApiProvider value={{} as Api}>
        <LearnerProvider value={{ ...CHOSEN, learner }}>
          <div className="nt-shell">
            <ShellBar place="home" />
            <HomeScreen connected={[]} />
          </div>
        </LearnerProvider>
      </ApiProvider>
    ),
    press,
  ];
}

/** Home in the frame of its bar with the ring of tutor time at this share, its pop-over opened. */
function ringOpen(
  name: string,
  share: MessageInitShape<typeof QuotaShareSchema>,
): [string, () => ReactNode, () => Promise<void>] {
  const api = {
    account: { getQuota: async () => create(GetQuotaResponseSchema, { share }) },
  } as unknown as Api;
  return [
    name,
    () => (
      <ApiProvider value={api}>
        <LearnerProvider value={CHOSEN}>
          <div className="nt-shell">
            <ShellBar place="home" />
            <HomeScreen connected={[]} />
          </div>
        </LearnerProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector(".nt-ring-btn")).not.toBeNull());
      await userEvent.click(document.querySelector(".nt-ring-btn") as HTMLElement);
      await expect.element(page.getByRole("dialog")).toBeVisible();
    },
  ];
}

/** "Report a problem" beside the words of a rung, with an api it never reaches. */
function report() {
  return (
    <ApiProvider value={{} as Api}>
      <ReportProblem
        profileId="p1"
        attemptId="a1"
        said={{ text: "Count the gaps.", reply: TutorReply.RUNG, rung: 1 }}
      />
    </ApiProvider>
  );
}

/** Presses the button with the words of a key, in whichever language of the test the screen is. */
async function press(
  key: "report.button" | "report.send" | "task.check" | "task.hint",
): Promise<void> {
  // None found is a failure, not a skip.
  const names = [WORDS.en, WORDS.ru, wordsOf(PSEUDO, "en")].map((each) => each.text(key));
  const button = [...document.querySelectorAll<HTMLButtonElement>("button")].find((each) =>
    names.includes(each.textContent ?? ""),
  );
  if (button === undefined) throw new Error(`no button ${key}`);
  await userEvent.click(button);
}

/** A task of a module with options, as the sheet lays them on its tracing paper. */
const CHOICE_TASK: open.Task = {
  id: "fruit",
  statement: [{ text: "Two apples and three pears are in a bowl. How many fruits?" }],
  canvas: { kind: "handwriting_sheet" },
  givens: ["Two apples", "Three pears"],
  unknown: "How many fruits",
  items: [{ answer_slots: [{ binding: "choice", options: ["4", "5"] }] }],
};

/** The sheet of a task of a module, its one task begun as given, with an api it never reaches. */
function moduleSheet(begun: Partial<BegunTask> = {}, side: Partial<ModuleSide> = {}) {
  const frame = { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 };
  return (
    <ApiProvider value={{} as Api}>
      <Solve
        profileId="p1"
        adult={false}
        tasks={[{ id: "module", frame, drawn: false, picked: true }]}
        begun={[
          {
            attemptId: "a1",
            taskId: "module",
            frame,
            drawn: false,
            crop: new Blob([], { type: "image/png" }),
            history: [],
            ...begun,
          },
        ]}
        onKeep={() => {}}
        onRenew={() => new Promise(() => {})}
        onHome={() => {}}
        module={{
          task: CHOICE_TASK,
          writes: false,
          language: "en",
          catalog: undefined,
          pill: null,
          onSolved: () => {},
          onNext: () => {},
          nexting: false,
          ...side,
        }}
      />
    </ApiProvider>
  );
}

/** The lesson player on a segment of a lesson of four, with the segment given. */
function lessonScreen(children: ReactNode, props: Partial<LessonScreenProps> = {}) {
  return (
    <LessonScreen
      title="Gaps and posts"
      language="en"
      course={{
        kinds: ["explanation", "example", "task", "explanation"],
        ended: new Set(),
        stopped: new Set(),
      }}
      place={2}
      shown={2}
      unsaved={false}
      pending={false}
      onContinue={() => {}}
      onGoTo={() => {}}
      onNote={() => {}}
      onLeave={() => {}}
      {...props}
    >
      {children}
    </LessonScreen>
  );
}

const noMedia = () => Promise.reject(new Error("no file in this test"));

/** The way to what the engine chose, which no press here sends: api is never called. */
function nextStep(props: Partial<Parameters<typeof NextStep>[0]> = {}) {
  return (
    <ApiProvider value={{} as Api}>
      <NextStep profileId="p1" {...props} />
    </ApiProvider>
  );
}

const choice = (kind: ChoiceKind) => create(EngineChoiceSchema, { choiceId: "c1", kind });

/** The policy's next version, synthetic, which applies from a day still to come. */
const NEXT_POLICY = create(LegalTextSchema, {
  id: "privacy-policy",
  version: 3,
  inForceSince: "2026-11-27",
  body: "# Privacy policy\n\n## Who we are\n\nThe operator, by post and by email.\n",
  summary: "We keep little, and say more of it.",
  summaryLanguage: "en",
  translation: "# Политика конфиденциальности\n\nМы храним мало.\n",
  translationLanguage: "ru",
});

/**
 * The legal texts of the account, synthetic: the policy with a translation and a table, and its
 * next version.
 */
const TEXTS: TextsRead = {
  status: "done",
  value: {
    next: [NEXT_POLICY],
    texts: [
      create(LegalTextSchema, {
        id: "privacy-policy",
        version: 2,
        body: "# Privacy Policy\n\n## What we keep\n\nLittle, and **not** for long.\n\n- one\n- two\n",
        summary: "We keep little.",
        summaryLanguage: "en",
        translation: "# Политика конфиденциальности\n\nМы храним мало.\n",
        translationLanguage: "ru",
      }),
      create(LegalTextSchema, {
        id: "terms-of-use",
        version: 1,
        body: "# Terms of Use\n\n| Who | What |\n|---|---|\n| You | Learn |\n",
        summary: "The terms.",
        summaryLanguage: "en",
      }),
    ],
  },
  retry: () => {},
};

/**
 * A whole invite code of api's form, synthetic, typed, and its step left for the statement and the
 * texts.
 */
async function agreeStep(): Promise<void> {
  await userEvent.type(document.querySelector("input") as HTMLElement, "N7VA-K2QM-9XB4-ZD3H");
  await submit();
}

/** Presses a form's button, so that every field shows its error. */
/**
 * A device where the owner keeps an unfinished attempt, and the other profile's database is at a
 * version newer than the build's, so that it cannot be read.
 */
async function seeded() {
  const { device, backend } = memoryDevice();
  await setAccount(device, "account-1");
  await (await addProfile(device, "p1"))?.beginAttempt({ attemptId: "a1", digest: "d1" });
  await addDatabase(device, profileDatabase("p2"), { kind: "profile", profileId: "p2" });
  await backend.open(
    profileDatabase("p2"),
    { version: PROFILE_SCHEMA.version + 1, stores: {} },
    {
      create: true,
      onLost: () => {},
    },
  );
  return device;
}

const SEEDED = await seeded();

function devicePage() {
  return (
    <ApiProvider value={routedApi(new WorksServer().routes)}>
      <ApiProvider value={{} as Api}>
        <DevicePage
          device={SEEDED}
          profiles={[OWNER, create(ProfileSchema, { profileId: "p2", pseudonym: "Аня" })]}
          onEraseAll={async () => "failed"}
          site={{
            estimate: async () => ({ usage: 1_500_000, quota: 120_000_000_000 }),
            persisted: async () => false,
            persist: async () => false,
          }}
        />
      </ApiProvider>
    </ApiProvider>
  );
}

/**
 * An api that gives the privacy policy with its translation and a table, as version 2 does, and its
 * next version.
 */
const POLICY_API = {
  legal: {
    getLegalTexts: async () => ({
      nextTexts: [NEXT_POLICY],
      texts: [
        create(LegalTextSchema, {
          id: "privacy-policy",
          version: 2,
          inForceSince: "2026-11-11",
          body: "# Privacy policy\n\n## Who we are\n\nALT EdTech LLC, a company, which you can reach:\n\n- by post;\n- by email.\n\n## How long we keep it\n\n| What we keep | How long |\n|---|---|\n| Messages to the operator's email, and our replies | 1 year after the message came or after our last reply to it, whichever is later |\n",
          summary: "Мы храним только то, без чего NovaTrail не работает.",
          summaryLanguage: "ru",
          translation: "# Политика конфиденциальности\n\nМы храним мало данных.\n",
          translationLanguage: "ru",
        }),
      ],
    }),
  },
} as unknown as Api;

/** An api that opens Anthropic alone to an own key. */
const KEY_API = {
  account: {
    listOwnKeyProviders: async () => ({
      providers: [{ provider: "anthropic", name: "Anthropic" }],
    }),
  },
} as unknown as Api;

/** The own key's page in the section, beside its list, with the owner open: a key connected, or none. */
function ownKeyPage(connected: boolean) {
  // A synthetic key: no provider issued it.
  let kept = connected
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
  void holder.open(OWNER.profileId);
  return (
    <ApiProvider value={KEY_API}>
      <KeyHolderProvider holder={holder}>
        <AdultSection
          route={{ screen: "adults", parts: ["own-key"] }}
          device={memoryDevice().device}
          profiles={[OWNER]}
          onSaved={() => {}}
          onFailed={() => {}}
          onEraseAll={async () => "erased"}
          onLegal={() => {}}
        />
      </KeyHolderProvider>
    </ApiProvider>
  );
}

/** An api of a profile whose cap is reached, beside the account's share: its page's tutor time. */
const QUOTA_API = {
  account: {
    getQuota: async () =>
      create(GetQuotaResponseSchema, {
        share: {
          profilePercent: 100,
          accountPercent: 85,
          capReached: true,
          nextFamilyDay: { seconds: 1_794_009_600n },
        },
      }),
  },
} as unknown as Api;

async function submit(): Promise<void> {
  const button = document.querySelector<HTMLButtonElement>("button[type=submit]");
  if (button !== null) await userEvent.click(button);
}

const D1 = `sha256:${"1".repeat(64)}`;
const D2 = `sha256:${"2".repeat(64)}`;

/** A catalog card's facts and skills: a module for grades 1 to 6, its skills in two tiers. */
const CATALOG_ABOUT: ModuleAbout = {
  subject: "mathematics",
  ageCategories: ["under_13"],
  grades: [1, 2, 3, 4, 5, 6],
  version: "0.1.0",
  authors: ["The NovaTrail authors"],
  license: "Apache-2.0",
};
const CATALOG_SKILLS: SkillList = {
  tiers: [
    { tier: 1, name: "Basics", skills: ["Counting on", "Even and odd", "Perimeter"] },
    { tier: 2, skills: ["Number patterns", "Logic puzzles"] },
  ],
  count: 5,
};
/** No skill in any state or mark. */
const NO_SKILLS: SkillCounts = {
  mastered: 0,
  "time-to-review": 0,
  "in-progress": 0,
  "ready-to-start": 0,
  locked: 0,
  "needs-tutor": 0,
  "no-tasks": 0,
  "not-assessed": 0,
};

/** The packages of a module whose manifest and files come at once: LICENSE with long lines. */
const LICENSED = {
  views: {
    get: async () => ({
      view: {
        title: "Number puzzles",
        version: "1.2.0",
        license: "Apache-2.0",
        languages: { explanation: "en" },
      },
      skillTiers: {},
    }),
    keptManifests: async () => new Map(),
  },
  files: {
    text: async (_: string, path: string) =>
      path === "LICENSE"
        ? `Apache License\n${"   You must give any other recipients of the Work or Derivative Works a copy of this License; and".repeat(2)}\n`
        : undefined,
  },
} as unknown as Packages;

/** The open views of a module with a skill graph of two skills, and of a module that teaches. */
/** The skills a module's card offers for its task skill. */
const PICKS = {
  suggested: [
    {
      skill: "example/number-puzzles/skill/gaps",
      title: "Gaps",
      status: "time-to-review" as const,
    },
  ],
  tiers: [
    {
      name: "Warm-up",
      skills: [
        {
          skill: "example/number-puzzles/skill/gaps",
          title: "Gaps",
          status: "time-to-review" as const,
        },
        {
          skill: "example/number-puzzles/skill/towers",
          title: "Towers",
          status: "locked" as const,
        },
        ...(["needs-tutor", "no-tasks"] as const).map((why) => ({
          skill: `example/number-puzzles/skill/${why}`,
          title: `A skill with none: ${why}`,
          status: why,
          noTasks: why,
        })),
      ],
    },
  ],
};

/** api with a module's lessons: one passed, one begun, two in any order. */
const LESSONS_API = {
  learning: {
    listLessons: async () =>
      create(ListLessonsResponseSchema, {
        lessons: [
          {
            lesson: "example/fair-shares/lesson/counting",
            title: "Counting",
            segments: 4,
            group: 0,
            state: LessonState.PASSED,
          },
          {
            lesson: "example/fair-shares/lesson/halves",
            title: "Halves",
            segments: 6,
            group: 1,
            state: LessonState.OPEN,
            endedSegments: [2],
          },
          {
            lesson: "example/fair-shares/lesson/thirds",
            title: "Thirds",
            segments: 5,
            group: 1,
            state: LessonState.NEW,
          },
        ],
        tileLesson: "example/fair-shares/lesson/halves",
      }),
  },
  module: {
    listConnectedModules: async () => ({
      modules: [{ moduleId: "example/fair-shares", packageDigest: D1 }],
    }),
  },
} as unknown as Api;

const MAPPED = {
  views: {
    get: async (digest: string, kind: string) =>
      kind === "skill-graph"
        ? {
            view: {
              skills: {
                counting: { title: "Counting", assessability: "verdict" },
                halves: {
                  title: "Halves",
                  assessability: "verdict",
                  prerequisites: ["counting", "core.multiplication-table"],
                },
              },
            },
            skillTiers: { counting: 1, halves: 2 },
          }
        : {
            view: {
              module_format_version: "0.6",
              id: digest === D1 ? "example/fair-shares" : "novatrail/tables",
              version: "1.0.0",
              title: digest === D1 ? "Fair shares" : "Таблица умножения",
              languages: { explanation: digest === D1 ? "en" : "ru" },
              // The bands of the level, which the adult's map corrects.
              ...(digest === D1
                ? {
                    bands: [
                      { id: "easy", title: "Easy" },
                      { id: "middle", title: "Middle" },
                      { id: "hard", title: "Hard" },
                    ],
                  }
                : {}),
            },
            skillTiers: {},
          },
    keptManifests: async () => new Map(),
  },
} as unknown as Packages;

/** An api of a profile with a module whose anchor skill is unknown, and a module that teaches it. */
const MAP_API = {
  module: {
    listConnectedModules: async () => ({
      modules: [
        { moduleId: "example/fair-shares", packageDigest: D1 },
        { moduleId: "novatrail/gone", packageDigest: "" },
      ],
    }),
    listCatalog: async () => ({ modules: [{ moduleId: "novatrail/tables", packageDigest: D2 }] }),
  },
  progress: {
    getSkillMap: async () =>
      create(GetSkillMapResponseSchema, {
        packageDigest: D1,
        skills: [{ skill: "counting", evidenceCount: 1 }],
        levelBand: "middle",
        levelSetAt: { seconds: 1_794_830_400n, nanos: 0 },
        anchorSkills: [
          {
            anchorSkill: "core.multiplication-table",
            holding: AnchorSkillHolding.UNKNOWN,
            teachingModules: ["novatrail/tables"],
          },
        ],
      }),
  },
} as unknown as Api;

/** The views of the module's map, with the area of each skill, as the cognitive map reads them. */
const AREAS_MAPPED = {
  views: {
    ...MAPPED.views,
    areaGraph: async (digest: string) => ({
      ...(await MAPPED.views.get(digest, "skill-graph")),
      skillAreas: { counting: "numbers", halves: "logic" },
    }),
  },
} as unknown as Packages;

/**
 * An api of a profile with one module on the cognitive map, with none connected, or with one
 * connected and none on the map; the indicators of Portrait, the Russian words longest.
 */
function cognitiveApi(profile: "map" | "unsolved" | "none" | "fell-out"): Api {
  return {
    module: {
      listConnectedModules: async () => ({
        modules: profile === "none" ? [] : [{ moduleId: "novatrail/gone", packageDigest: "" }],
      }),
    },
    progress: {
      // Two modules, the second with few tasks and no graph read: its ID its name.
      getAbilityProfile: async () => ({
        abilities:
          profile === "map"
            ? [
                ability("logic", "example/fair-shares", 62, 30, {
                  strongestSkill: "example/fair-shares/skill/halves",
                  strongestLevel: 80,
                  hardestSkill: "example/fair-shares/skill/halves",
                  hardestMissed: 2,
                  hardestTrap: { trap: "t", description: "halves the wrong whole" },
                }),
                ability("logic", "example/more-shares", 48, 9),
                ability("numbers", "example/fair-shares", 85, 25),
              ].map((pair) => create(ModuleAbilitySchema, pair))
            : profile === "unsolved"
              ? [
                  create(ModuleAbilitySchema, {
                    area: "logic",
                    moduleId: "example/fair-shares",
                    skillCount: 2,
                  }),
                ]
              : [],
      }),
      getCognitiveMap: async () =>
        profile === "map" || profile === "unsolved"
          ? {
              modules: [
                {
                  moduleId: "example/fair-shares",
                  packageDigest: D1,
                  skills:
                    profile === "map"
                      ? [{ skill: "counting", evidenceCount: 6, masteryBand: "b1" }]
                      : [],
                },
              ],
              windowStart: { masteredSkills: [] },
            }
          : { modules: [] },
      getIndicators: async () => ({
        windowDays: 3,
        current: {
          mastered: 1,
          dueForReview: 1,
          answeredAttempts: 5,
          firstTryAttempts: 4,
          hintedAttempts: 1,
          practiceDays: 3,
          practiceMinutes: 75,
        },
        weeks: [{ mastered: 1 }],
      }),
      // The tutor's letter, Refresh shut beneath it: its chips, actions, books and both lines.
      getPortraitLetter: async () =>
        create(GetPortraitLetterResponseSchema, {
          letter: {
            paragraphs: [
              {
                pieces: [
                  { text: "Logic", name: { case: "area", value: "logic" } },
                  { text: " is going best: " },
                  {
                    text: "Counting",
                    name: { case: "skill", value: "example/fair-shares/skill/counting" },
                  },
                  { text: " holds, and " },
                  {
                    text: "Thirds",
                    name: { case: "skill", value: "example/fair-shares/skill/thirds" },
                  },
                  { text: " is the hardest place." },
                ],
              },
            ],
            books: [
              {
                moduleId: "example/fair-shares",
                title: "Figures for Fun",
                author: "A. Writer",
                why: "Puzzles of trying every case.",
              },
            ],
            hardSkill: "example/fair-shares/skill/thirds",
            writtenAt: timestampFromDate(new Date(Date.UTC(2026, 11, 1, 10))),
            taskCount: 46,
            language: "en",
          },
          closed: Cause.NO_NEW_TASKS,
        }),
    },
    learning: {
      previewGoal: async () => ({
        skills: [
          {
            skill: "example/fair-shares/skill/halves",
            moduleId: "example/fair-shares",
            goalItem: 2,
          },
        ],
      }),
    },
  } as unknown as Api;
}

/** The photo of a page on the pick screen: a white picture, synthetic. */
const PAGE_PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#fff"/></svg>')}`;

/** The owner's children: Comet, and Pebble, whose profile waits for their own consent. */
const KIDS = [
  create(ProfileSchema, { profileId: "c1", pseudonym: "Comet", avatar: "rocket" }),
  create(ProfileSchema, { profileId: "c2", pseudonym: "Juniper", avatar: "leaf" }),
  create(ProfileSchema, {
    profileId: "c3",
    pseudonym: "Pebble",
    consent: { need: ConsentNeed.OWN },
  }),
];

/** An api of a child's progress: a mistake that repeats, and an attempt of each make. */
const CHILD_WORK_API = routedApi((router) => {
  router.service(ModuleService, { listConnectedModules: () => ({ modules: [] }) });
  router.service(ProgressService, {
    getProgress: () => ({
      repeatingTraps: [
        {
          trap: "example/fair-shares/trap/one-more",
          description: "Counts one part too many.",
          attemptCount: 2,
          lastClosedAt: { seconds: 1_796_200_000n },
        },
      ],
      attempts: [
        {
          task: "example/fair-shares/task/a",
          begunAt: { seconds: 1_796_200_000n },
          reasonCode: ReasonCode.CONSOLIDATION,
        },
        {
          task: "example/fair-shares/task/b",
          begunAt: { seconds: 1_796_199_000n },
          closeReason: CloseReason.CORRECT,
          skillTitles: ["Halves and quarters"],
          wrongAnswers: 2,
          reasonCode: ReasonCode.PROBE,
          grownUp: true,
        },
        {
          task: "example/fair-shares/task/c",
          begunAt: { seconds: 1_796_198_000n },
          closeReason: CloseReason.NOT_SUITABLE,
          lesson: "example/fair-shares/lesson/halves",
          lessonTitle: "Halves",
          reasonCode: ReasonCode.LESSON_CHOSEN,
        },
      ],
      nextPageToken: "more",
    }),
  });
});

/** The steps of adding a learner at one of them, Comet's, with parent-consent 2 in force. */
function adding(step: "pin" | "name" | "consent") {
  const flow = newFlow(step !== "pin", "US", "en");
  return (
    <ApiProvider
      value={routedApi((router) =>
        router.service(LegalService, {
          getLegalTexts: () => ({
            texts: [
              {
                id: "parent-consent",
                version: 2,
                inForceSince: "2026-12-17",
                body: "# A parent's consent\n",
                summary: "You ask NovaTrail to let your child learn.",
                summaryLanguage: "en",
              },
            ],
          }),
        }),
      )}
    >
      <AddLearner
        held={{
          current: {
            ...flow,
            step,
            swept: true,
            draft: { ...flow.draft, pseudonym: "Comet", age: 8 },
          },
        }}
        account={create(AccountSchema, { pinSet: step !== "pin" })}
        country="US"
        onPinSet={() => {}}
        onPinElsewhere={() => {}}
        onChanged={async () => {}}
        onClose={() => {}}
        onWhole={() => {}}
      />
    </ApiProvider>
  );
}

/** Pebble, who gave their own consent, or waits to give it. */
function pebble(need: ConsentNeed) {
  return create(ProfileSchema, {
    profileId: "c3",
    pseudonym: "Pebble",
    avatar: "star",
    ageCategory: "teen_13_15",
    consent: { giver: ConsentGiver.LEARNER, need },
  });
}

/** Pebble's own consent, with teen-consent 2 in force. */
function ownConsent() {
  return (
    <ApiProvider
      value={routedApi((router) =>
        router.service(LegalService, {
          getLegalTexts: () => ({
            texts: [
              {
                id: "teen-consent",
                version: 2,
                inForceSince: "2026-12-17",
                body: "# A teen's consent\n",
                summary: "You decide about your data, so NovaTrail asks you.",
                summaryLanguage: "en",
              },
            ],
          }),
        }),
      )}
    >
      <OwnConsent
        learner={pebble(ConsentNeed.OWN)}
        onGiven={() => {}}
        onFailed={() => {}}
        onNotNow={() => {}}
        onWhole={() => {}}
      />
    </ApiProvider>
  );
}

/** A text asked anew, one of three questions in a row, with what is new in its next version. */
function renew(kind: RenewKind) {
  return (
    <ApiProvider
      value={routedApi((router) =>
        router.service(LegalService, {
          getLegalTexts: () => ({
            texts: ["privacy-policy", "terms-of-use", "parent-consent", "teen-consent"].map(
              (id) => ({
                id,
                version: 3,
                inForceSince: "2026-12-24",
                body: "# A text\n",
                summary: "The gist.",
                summaryLanguage: "en",
                news: Array.from({ length: 6 }, (_, at) => ({
                  version: 3,
                  title: `Photos of pages ${at}`,
                  text: "NovaTrail sends a photo of a page to an AI, with no name. It can be wrong.",
                })),
              }),
            ),
          }),
        }),
      )}
    >
      <Renew
        kind={kind}
        profile={pebble(ConsentNeed.NONE)}
        accepted={new Map()}
        step={{ at: 1, of: 3 }}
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
    </ApiProvider>
  );
}

/** The gist read, in place of its skeleton. */
async function gistShown() {
  await vi.waitFor(() => {
    expect(document.querySelector("section.nt-gist")?.textContent).toContain("NovaTrail");
  });
}

const SCREENS: readonly [string, () => ReactNode, (() => Promise<void>)?][] = [
  ["framed", () => <Framed />],
  ["offline", () => <Offline onRetry={() => {}} />],
  ["held", () => <Held onRetry={() => {}} />],
  [
    "unconfigured",
    () => <Unconfigured detail="/deployment.json is refused by schema: signIn.measurementId" />,
  ],
  ["erased", () => <StorageGone trouble="erased" />],
  ["unreadable", () => <StorageGone trouble="unreadable" />],
  [
    "home with the offer to reload",
    () => (
      <>
        <ReloadOffer />
        <App />
      </>
    ),
  ],
  [
    "home under the app's update",
    () => (
      <>
        <UpdateApp onLater={() => {}} />
        <App />
      </>
    ),
  ],
  [
    "home under the app's update where the storage is a newer build's",
    () => (
      <>
        <UpdateApp why="storage" onLater={() => {}} />
        <App />
      </>
    ),
  ],
  [
    "the app's update on a screen whose read failed",
    () => <ReadFailed failure={{ kind: "stale" }} onRetry={() => {}} home shell />,
  ],
  ["another tab", () => <OtherTab />],
  [
    "sign-in",
    () => <SignInScreen onSignIn={async () => ({ kind: "closed" })} onLegal={() => {}} />,
  ],
  [
    "sign-in that the project refused, after a sign-out that left some",
    () => (
      <SignInScreen
        onSignIn={async () => ({ kind: "closed" })}
        result={{ kind: "unconfigured", code: "unauthorized-domain" }}
        left
        onLegal={() => {}}
      />
    ),
  ],
  [
    "invite code",
    () => (
      <InviteScreen
        texts={TEXTS}
        onCreate={async () => "done"}
        onLegal={() => {}}
        onSignOut={() => {}}
      />
    ),
  ],
  [
    "invite code's statement",
    () => (
      <InviteScreen
        texts={TEXTS}
        onCreate={async () => "done"}
        onLegal={() => {}}
        onSignOut={() => {}}
      />
    ),
    agreeStep,
  ],
  [
    "invite code that api did not take",
    () => (
      <InviteScreen
        texts={TEXTS}
        onCreate={async () => "code-not-accepted"}
        onLegal={() => {}}
        onSignOut={() => {}}
      />
    ),
    async () => {
      await agreeStep();
      for (const tick of document.querySelectorAll("input[type=checkbox]")) {
        await userEvent.click(tick);
      }
      await submit();
    },
  ],
  [
    "invite code's statement whose texts could not be read",
    () => (
      <InviteScreen
        texts={{ status: "failed", failure: { kind: "offline" }, retry: () => {} }}
        onCreate={async () => "done"}
        onLegal={() => {}}
        onSignOut={() => {}}
      />
    ),
    agreeStep,
  ],
  ["owner's profile", () => <OwnerProfileScreen onCreate={async () => "done"} />],
  [
    "owner's profile with the avatars open",
    () => <OwnerProfileScreen onCreate={async () => "done"} />,
    async () => {
      await userEvent.click(document.querySelector<HTMLButtonElement>(".nt-link") as HTMLElement);
    },
  ],
  [
    "owner's profile whose country api did not take",
    () => <OwnerProfileScreen onCreate={async () => "country-not-accepted"} />,
    async () => {
      await userEvent.type(document.querySelector("input") as HTMLElement, "Sam");
      await userEvent.click(
        document.querySelector<HTMLButtonElement>("button.nt-row") as HTMLElement,
      );
      await userEvent.click(document.querySelector(".nt-choice-list button") as HTMLElement);
      await submit();
    },
  ],
  [
    "choice of the learner",
    () => (
      <ChooseScreen profiles={[OWNER]} first={false} onChoose={() => {}} onSignOut={() => {}} />
    ),
  ],
  [
    "choice of the learner at three children, a teen's waiting for their consent",
    () => (
      <ChooseScreen
        profiles={[OWNER, ...KIDS]}
        first={false}
        onChoose={() => {}}
        onAdd={() => {}}
        onSignOut={() => {}}
      />
    ),
  ],
  [
    "the grown-ups' PIN over the choice of the learner",
    () => (
      <ApiProvider value={{} as Api}>
        <ChooseScreen
          profiles={[OWNER, ...KIDS.slice(0, 1)]}
          first={false}
          onChoose={() => {}}
          onAdd={() => {}}
          onSignOut={() => {}}
        />
        <PinSheet why="To add a learner" onRight={() => {}} onClose={() => {}} />
      </ApiProvider>
    ),
  ],
  ["adding a learner: the PIN at the first child", () => adding("pin")],
  ["adding a learner: the name", () => adding("name")],
  ["adding a learner: the owner's mark", () => adding("consent"), () => gistShown()],
  ["a teen's own consent", () => ownConsent(), () => gistShown()],
  ["the terms asked anew", () => renew("terms"), () => gistShown()],
  ["a parent's consent asked anew", () => renew("parent"), () => gistShown()],
  ["a teen's own consent asked anew", () => renew("own"), () => gistShown()],
  [
    "a learner's own text as their profile opens",
    () => (
      <LearnerText
        learner={pebble(ConsentNeed.NONE)}
        text={create(LegalTextSchema, {
          id: "teen-notice",
          version: 2,
          inForceSince: "2026-12-17",
          summary: "NovaTrail keeps what you did. You can take it with you.",
          summaryLanguage: "en",
        })}
        onWhole={() => {}}
        onRead={() => {}}
      />
    ),
  ],
  [
    "a teen's question before withdrawing their own consent",
    () => (
      <ApiProvider value={{} as Api}>
        <LearnerProvider value={{ ...CHOSEN, learner: pebble(ConsentNeed.NONE) }}>
          <HomeScreen connected={[]} />
          <WithdrawOwn
            learner={pebble(ConsentNeed.NONE)}
            onWithdrawn={() => {}}
            onFailed={() => {}}
            onClose={() => {}}
          />
        </LearnerProvider>
      </ApiProvider>
    ),
    async () => {
      await expect.element(page.getByRole("alertdialog")).toBeVisible();
    },
  ],
  [
    "Home, in the frame of its bar, with a card of each kind",
    () => (
      <ApiProvider value={{} as Api}>
        <LearnerProvider value={CHOSEN}>
          <div className="nt-shell">
            <ShellBar place="home" />
            <HomeScreen
              connected={[
                {
                  moduleId: "example/number-puzzles",
                  digest: "sha256:1",
                  title: "Number puzzles",
                  language: "en",
                  skills: {
                    mastered: 14,
                    "time-to-review": 3,
                    "in-progress": 6,
                    "ready-to-start": 9,
                    locked: 13,
                    "needs-tutor": 0,
                    "no-tasks": 0,
                    "not-assessed": 1,
                  },
                  picks: PICKS,
                  lesson: {
                    lesson: "example/number-puzzles/lesson/gaps",
                    title: "Gaps and posts",
                    step: 2,
                    steps: 6,
                    open: true,
                    passed: 1,
                    lessons: 8,
                  },
                },
                {
                  moduleId: "novatrail/fractions",
                  digest: "sha256:4",
                  title: "Fractions step by step",
                  language: "en",
                  sequential: true,
                  skills: {
                    mastered: 3,
                    "time-to-review": 1,
                    "in-progress": 1,
                    "ready-to-start": 1,
                    locked: 4,
                    "needs-tutor": 0,
                    "no-tasks": 0,
                    "not-assessed": 0,
                  },
                  picks: PICKS,
                  taskSkill: "example/number-puzzles/skill/gaps",
                  lesson: null,
                },
                { moduleId: "novatrail/gone", title: "novatrail/gone" },
              ]}
              failure={{ kind: "offline" }}
            />
          </div>
        </LearnerProvider>
      </ApiProvider>
    ),
  ],
  [
    "Home with the adult's Help open",
    // Help is the second row that leads further, after Settings.
    ...homeWith(
      "button.nt-learner-pill",
      ".nt-menu-row:has(.nt-menu-more) ~ .nt-menu-row:has(.nt-menu-more)",
    ),
  ],
  ["Home with the profile's menu open", ...homeWith("button.nt-learner-pill")],
  ["Home with a child's Help open", ...childHelp()],
  [
    "Home with the bell open on the goal's ends, a goal's earlier ones unfolded and the bar of a removal",
    () => (
      <ApiProvider value={{} as Api}>
        <LearnerProvider value={{ ...CHOSEN, learner: ENDED, children: [COMET_ENDED] }}>
          <div className="nt-shell">
            <ShellBar place="home" />
            <HomeScreen connected={[]} />
          </div>
        </LearnerProvider>
      </ApiProvider>
    ),
    async () => {
      // The dot stands on the bell while its ends are new.
      await userEvent.click(document.querySelector("button.nt-bell-new") as HTMLElement);
      await expect.element(page.getByRole("dialog")).toBeVisible();
      await userEvent.click(document.querySelector("button.nt-bell-more") as HTMLElement);
      await userEvent.click(document.querySelectorAll("button.nt-bell-remove")[1] as HTMLElement);
      await expect.element(page.getByRole("status")).toBeVisible();
    },
  ],
  [
    "Home with the choice of a module's task skill open",
    () => (
      <HomeScreen
        connected={[
          {
            moduleId: "example/number-puzzles",
            digest: "sha256:1",
            title: "Number puzzles",
            language: "en",
            picks: PICKS,
            lesson: null,
          },
        ]}
      />
    ),
    async () => {
      await userEvent.click(document.querySelector("button.nt-way-row") as HTMLElement);
      await expect.element(page.getByRole("dialog")).toBeVisible();
    },
  ],
  [
    "Home with a course, the list of its grades open",
    () => (
      <LearnerProvider value={CHOSEN}>
        <HomeScreen connected={COURSE_CARDS} courses={[A11Y_COURSE]} />
      </LearnerProvider>
    ),
    async () => {
      await pressByKey("button.nt-grade-pill");
      await expect.element(page.getByRole("dialog")).toBeVisible();
    },
  ],
  [
    "Home with a course, its mark Evolving open",
    () => <HomeScreen connected={COURSE_CARDS} courses={[A11Y_COURSE]} />,
    async () => {
      await pressByKey('button.nt-subject-kind[data-kind="evolving"]');
      await expect.element(page.getByRole("dialog")).toBeVisible();
    },
  ],
  ["the camera of a task from paper", () => <Camera onPhoto={() => {}} onClose={() => {}} />],
  [
    "the pick of a task from paper, a frame found and one drawn, the tutor's button in its bar",
    () => (
      <Pick
        photo={{ bytes: new Uint8Array(), width: 600, height: 800, url: PAGE_PHOTO }}
        tasks={[
          {
            id: "found-1",
            frame: { ymin: 75, xmin: 50, ymax: 225, xmax: 950 },
            drawn: false,
            picked: true,
          },
          {
            id: "drawn-1",
            frame: { ymin: 500, xmin: 50, ymax: 650, xmax: 950 },
            drawn: true,
            picked: false,
          },
        ]}
        onTasks={() => {}}
        finding={false}
        closed={false}
        starting={false}
        onStart={() => {}}
        onRetake={() => {}}
        onHome={() => {}}
        calls={
          <IconButton
            value="tutor"
            className="nt-call-tutor"
            aria-expanded={false}
            onClick={() => {}}
          />
        }
      />
    ),
  ],
  [
    "the solving of a task from paper, its sheet under the crop",
    () => (
      <ApiProvider value={{} as Api}>
        <Solve
          profileId="p1"
          adult={false}
          tasks={[
            {
              id: "found-1",
              frame: { ymin: 75, xmin: 50, ymax: 225, xmax: 950 },
              drawn: false,
              picked: true,
            },
            {
              id: "drawn-1",
              frame: { ymin: 500, xmin: 50, ymax: 650, xmax: 950 },
              drawn: true,
              picked: true,
            },
          ]}
          begun={[
            {
              attemptId: "a1",
              taskId: "found-1",
              frame: { ymin: 75, xmin: 50, ymax: 225, xmax: 950 },
              drawn: false,
              crop: new Blob([], { type: "image/png" }),
              history: [],
            },
            {
              attemptId: "a2",
              taskId: "drawn-1",
              frame: { ymin: 500, xmin: 50, ymax: 650, xmax: 950 },
              drawn: true,
              crop: new Blob([], { type: "image/png" }),
              history: [],
            },
          ]}
          onKeep={() => {}}
          onRenew={() => new Promise(() => {})}
          onAdd={() => {}}
          onHome={() => {}}
        />
      </ApiProvider>
    ),
  ],
  ["the sheet of a task of a module, its options on the tracing paper", () => moduleSheet()],
  [
    "the sheet of a task of a module with the voicing on, on a device with no voice for its language",
    () => (
      <SpeechProvider value={fakeSpeech([]).speech}>
        <VoicingProvider
          profile={create(ProfileSchema, {
            profileId: "p1",
            presentationStyle: { voicing: { enabled: true } },
          })}
          device={memoryDevice().device}
          place="task"
          onSaved={() => {}}
          onFailed={() => {}}
        >
          {moduleSheet()}
        </VoicingProvider>
      </SpeechProvider>
    ),
  ],
  [
    "the sheet of a task of a module after Not yet, an option chosen",
    () =>
      moduleSheet({
        chosen: 0,
        wrongAnswers: 1,
        verdict: { kind: "not-yet", read: "4", parts: [{ verdict: "not-yet" }], chose: true },
      }),
  ],
  [
    "the sheet of a task of a module answered by a tap, Check pressed with none",
    () =>
      moduleSheet(
        {},
        {
          options: { item: 1, slot: 1, options: ["4", "5"], bound: true },
          optionsOpen: true,
          wordless: true,
        },
      ),
    async () => {
      await press("task.check");
      const lines = [WORDS.en, WORDS.ru, wordsOf(PSEUDO, "en")].map((each) =>
        each.text("paper.choose-first-open"),
      );
      await vi.waitFor(() =>
        expect(lines).toContain(document.querySelector(".nt-card-line")?.textContent),
      );
    },
  ],
  [
    "the sheet of a task of a module where nobody answers a question, the tutor's panel by Hint",
    () => moduleSheet({}, { wordless: true }),
    async () => {
      await press("task.hint");
      await vi.waitFor(() => expect(document.querySelector(".nt-tutor-head")).toBeTruthy());
    },
  ],
  [
    "the sheet of a task of a module solved, with Next task",
    () =>
      moduleSheet(
        {
          chosen: 1,
          over: true,
          solved: true,
          verdict: { kind: "correct", read: "5", parts: [{ verdict: "correct" }], chose: true },
        },
        { nextNote: "The tutor has no task for this skill yet" },
      ),
  ],
  [
    "the sheet of a task of a module taken away while it was open",
    () => moduleSheet({ chosen: 0, over: true, stopped: true, verdict: { kind: "stopped" } }),
  ],
  [
    "a task taken away, opened again",
    () => (
      <ApiProvider value={{} as Api}>
        <StoppedTask anew={false} profileId="p1" device={memoryDevice().device} />
      </ApiProvider>
    ),
  ],
  [
    "the sheet of a task of a module whose work could not be read",
    () => moduleSheet({ verdict: { kind: "unreadable", reason: "several_final_answers" } }),
  ],
  [
    "the form of a report of the tutor's words, sent without a kind",
    () => (
      <main>
        <h1>Tutor</h1>
        {report()}
      </main>
    ),
    async () => {
      await press("report.button");
      await press("report.send");
    },
  ],
  [
    "lesson on an explanation, with its picture and numbered list",
    () =>
      lessonScreen(
        <Explanation
          parts={[
            { text: "A fence has posts and gaps between them." },
            { picture: "fence.png", alt: "A fence of four posts", width: 400, height: 100 },
            { numbered_list: ["Count the gaps.", "Add one for the posts."] },
          ]}
          language="en"
          media={noMedia}
        />,
        { place: 1, shown: 1 },
      ),
  ],
  [
    "lesson with its segments open, two passed and a task over",
    () =>
      lessonScreen(<p>A fence has posts and gaps between them.</p>, {
        course: {
          kinds: ["explanation", "example", "task", "explanation"],
          ended: new Set([3]),
          stopped: new Set(),
        },
        place: 4,
        shown: 1,
        module: "Number puzzles",
      }),
    async () => {
      await userEvent.click(
        document.querySelector<HTMLButtonElement>(".nt-segments-open") as HTMLElement,
      );
    },
  ],
  [
    "lesson on a worked example, back from its task, a write not saved",
    () =>
      lessonScreen(
        <Example
          example={{
            statement: [{ text: "A path is 20 m long, with a tree every 5 m." }],
            canvas: { kind: "handwriting_sheet", grid: "squares" },
            demo: [{ text: "20 ÷ 5 = 4 gaps." }, { text: "5 trees." }],
          }}
          manifest={undefined}
          media={noMedia}
          demo={{ opened: 1, hidden: false }}
          onDemo={() => {}}
          actions={<ContinueButton slot="actions" pending={false} onContinue={() => {}} />}
        />,
        { place: 3, shown: 2, unsaved: true, note: "Not open yet", onContinue: undefined },
      ),
  ],
  [
    "lesson on a task that ended, with Continue",
    () =>
      lessonScreen(<p>This task is over</p>, {
        course: {
          kinds: ["explanation", "example", "task", "explanation"],
          ended: new Set([3]),
          stopped: new Set(),
        },
        place: 4,
        shown: 3,
      }),
  ],
  [
    "lesson on a task being remade, after a request that failed",
    () =>
      lessonScreen(<p>This task is being remade with the lessons</p>, {
        place: 3,
        shown: 3,
        failure: { kind: "offline" },
        onContinue: undefined,
      }),
  ],
  [
    "lesson complete, with the next lesson",
    () => (
      <LessonEnd
        reason={RunEndReason.PASSED}
        title="Gaps and posts"
        language="en"
        module={{ id: "number-puzzles", title: "Number puzzles" }}
        next={nextStep({ choice: choice(ChoiceKind.LESSON) })}
      />
    ),
  ],
  [
    "lesson ended, with nothing more to offer",
    () => (
      <LessonEnd
        reason={RunEndReason.NOT_SUITABLE}
        next={nextStep({ choice: choice(ChoiceKind.NOTHING) })}
      />
    ),
  ],
  ["lesson ended by api", () => <LessonEnd reason={RunEndReason.ABANDONED} />],
  ["the legal pages, below their bar", () => <LegalPages route={LEGAL} back={HOME} />],
  [
    "the privacy policy as a page, with its translation and a table",
    () => (
      <ApiProvider value={POLICY_API}>
        <LegalPages route={{ ...LEGAL, parts: ["privacy-policy"] }} back={HOME} />
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector("table")).not.toBeNull());
    },
  ],
  [
    "the next version of the privacy policy as a page",
    () => (
      <ApiProvider value={POLICY_API}>
        <LegalPages route={{ ...LEGAL, parts: ["privacy-policy", "next"] }} back={HOME} />
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelectorAll("section[lang]")).toHaveLength(2));
    },
  ],
  [
    "who runs this copy, from the privacy policy",
    () => (
      <ApiProvider value={POLICY_API}>
        <LegalPages route={{ ...LEGAL, parts: ["operator"] }} back={HOME} />
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector("section[lang] ul")).not.toBeNull());
    },
  ],
  [
    "Accessibility",
    () => <LegalPages route={{ ...LEGAL, parts: ["accessibility"] }} back={HOME} />,
  ],
  [
    "the notices of third-party code",
    () => <LegalPages route={{ ...LEGAL, parts: ["notices"] }} back={HOME} />,
  ],
  [
    "Settings beside the owner's page",
    () => (
      <ApiProvider value={POLICY_API}>
        <AdultSection
          route={{ screen: "adults", parts: [] }}
          device={memoryDevice().device}
          profiles={[OWNER]}
          onSaved={() => {}}
          onFailed={() => {}}
          onEraseAll={async () => "erased"}
          onLegal={() => {}}
        />
      </ApiProvider>
    ),
    async () => {
      await page.viewport(1024, 640);
      await vi.waitFor(() =>
        expect(document.querySelector(".nt-set-side .nt-set-row")).not.toBeNull(),
      );
    },
  ],
  [
    "Own AI key, its form beside the section's list",
    () => ownKeyPage(false),
    async () => {
      await page.viewport(1024, 640);
      await vi.waitFor(() => expect(document.querySelector(".nt-set-field input")).not.toBeNull());
    },
  ],
  [
    "Own AI key connected, on its own as the phone shows it",
    () => ownKeyPage(true),
    async () => {
      await page.viewport(390, 844);
      await vi.waitFor(() =>
        expect(document.querySelector("[role=status] .nt-set-tile")).not.toBeNull(),
      );
    },
  ],
  [
    "a child's tasks and the mistakes that repeat, beside the section's list",
    () => (
      <ApiProvider value={CHILD_WORK_API}>
        <PackagesProvider value={MAPPED}>
          <AdultSection
            route={{ screen: "adults", parts: ["profile", "work"] }}
            device={memoryDevice().device}
            profiles={[OWNER, create(ProfileSchema, { profileId: "p2", pseudonym: "Аня" })]}
            opened="p2"
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "failed"}
            onLegal={() => {}}
          />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelectorAll(".nt-work-row")).toHaveLength(4));
    },
  ],
  [
    "This device in the section, beside its list",
    () => (
      <ApiProvider value={POLICY_API}>
        <AdultSection
          route={{ screen: "adults", parts: ["device"] }}
          device={SEEDED}
          profiles={[OWNER, create(ProfileSchema, { profileId: "p2", pseudonym: "Аня" })]}
          onSaved={() => {}}
          onFailed={() => {}}
          onEraseAll={async () => "failed"}
          onLegal={() => {}}
        />
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelectorAll("h3 ~ p").length).toBeGreaterThan(4));
    },
  ],
  [
    "This device, with a profile that keeps work and one that cannot be read",
    () => devicePage(),
    async () => {
      await vi.waitFor(() => expect(document.querySelectorAll("h3 ~ p").length).toBeGreaterThan(4));
    },
  ],
  [
    "This device asking before it erases everything",
    () => devicePage(),
    async () => {
      await vi.waitFor(() => expect(document.querySelectorAll("h3 ~ p").length).toBeGreaterThan(4));
      const buttons = document.querySelectorAll<HTMLButtonElement>("button");
      await userEvent.click(buttons[buttons.length - 1] as HTMLButtonElement);
      expect(document.querySelector("fieldset legend")).not.toBeNull();
    },
  ],
  [
    "a profile's page with its error",
    () => (
      <ApiProvider value={{} as Api}>
        <ProfilePage
          profile={{ ...OWNER, pseudonym: " " }}
          onSaved={() => {}}
          onFailed={() => {}}
        />
      </ApiProvider>
    ),
    submit,
  ],
  [
    "a profile's page with the tutor time of the profile and the account, its cap reached",
    () => (
      <ApiProvider value={QUOTA_API}>
        <ProfilePage profile={OWNER} onSaved={() => {}} onFailed={() => {}} />
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector(".nt-set-meter")).not.toBeNull());
    },
  ],
  ringOpen("Home with the ring of tutor time used today, its pop-over open", {
    profilePercent: 40,
  }),
  ringOpen("Home with the ring of tutor time none used, its pop-over open", { profilePercent: 0 }),
  ringOpen("Home with the ring of tutor time used up, its pop-over open", {
    profilePercent: 100,
    capReached: true,
    nextFamilyDay: { seconds: 1_794_009_600n },
  }),
  [
    "the lessons of a module, passed, begun, new and in any order",
    () => (
      <ApiProvider value={LESSONS_API}>
        <PackagesProvider value={MAPPED}>
          <LessonsRoute route={lessonsRoute("example/fair-shares")} profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await expect.element(page.getByRole("button", { name: /Halves/ })).toBeVisible();
    },
  ],
  [
    "Subjects with cards that say what their modules are",
    () => (
      <CatalogScreen
        connected={[
          {
            moduleId: "example/number-puzzles",
            digest: D1,
            title: "Number puzzles",
            language: "en",
            sequential: true,
            about: CATALOG_ABOUT,
            skillList: CATALOG_SKILLS,
            skills: { ...NO_SKILLS, mastered: 2, "in-progress": 1, locked: 2 },
          },
        ]}
        catalog={[
          {
            moduleId: "novatrail/physics",
            digest: D2,
            title: "Физика",
            language: "ru",
            about: { ...CATALOG_ABOUT, subject: "physics", grades: [] },
            skillList: CATALOG_SKILLS,
          },
        ]}
        onConnect={() => {}}
      />
    ),
  ],
  [
    "a module's skill map, a skill open, with a module to connect",
    () => (
      <ApiProvider value={MAP_API}>
        <PackagesProvider value={MAPPED}>
          <SkillMapRoute route={moduleMapRoute("example/fair-shares")} profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelectorAll("article")).toHaveLength(1));
      const root = await vi.waitFor(() => {
        const found = document.querySelector("novatrail-skill-map")?.shadowRoot;
        if (found?.querySelector("button.tile") == null) throw new Error("no map yet");
        return found;
      });
      [...root.querySelectorAll<HTMLButtonElement>("button.tile")]
        .find((tile) => tile.textContent?.startsWith("Counting"))
        ?.click();
      await vi.waitFor(() => expect(root.querySelector("button.practise")).not.toBeNull());
    },
  ],
  [
    "the cognitive map, its legend open",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await profileRow();
      document.querySelector<HTMLButtonElement>("button.nt-cog-q")?.click();
      await vi.waitFor(() =>
        expect(document.querySelector("dialog.nt-cog-legend[open]")).not.toBeNull(),
      );
    },
  ],
  [
    "the cognitive map, an ability's window open",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      (await profileRow("logic")).click();
      await vi.waitFor(() =>
        expect(document.querySelector("dialog.nt-cog-abpop[open]")).not.toBeNull(),
      );
    },
  ],
  [
    "the cognitive map, the sheet of an ability's skills open",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      (await profileRow("logic")).click();
      const skills = await vi.waitFor(() => {
        const found = document.querySelector<HTMLButtonElement>(
          "dialog.nt-cog-abpop[open] .nt-cog-ap-btn:last-child",
        );
        if (found === null) throw new Error("no window yet");
        return found;
      });
      skills.click();
      await vi.waitFor(() =>
        expect(document.querySelector("dialog.nt-cog-sheet[open] .nt-cog-skr")).not.toBeNull(),
      );
    },
  ],
  [
    "the cognitive map, the filter of modules open",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await profileRow();
      document.querySelector<HTMLButtonElement>("button.nt-cog-filter")?.click();
      await vi.waitFor(() =>
        expect(document.querySelector("dialog.nt-cog-flist[open]")).not.toBeNull(),
      );
    },
  ],
  [
    "the cognitive map, its Portrait with the tutor's letter",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" owner />
        </PackagesProvider>
      </ApiProvider>
    ),
    letterShown,
  ],
  [
    "a child's cognitive map, its goal set by a grown-up, its Portrait with the tutor's letter",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen
            profileId="p1"
            goal={create(GoalSchema, { items: [areaItem("numbers")] })}
            child
          />
        </PackagesProvider>
      </ApiProvider>
    ),
    letterShown,
  ],
  [
    "a child's cognitive map, the PIN asked in the profile's menu to remove the goal",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <LearnerProvider value={{ ...CHOSEN, learner: COMET_ENDED, settingsLocked: true }}>
          <div className="nt-shell">
            <ShellBar place="cognitive" />
            <PackagesProvider value={AREAS_MAPPED}>
              <CognitiveMapScreen
                profileId="p1"
                goal={create(GoalSchema, { items: [areaItem("numbers")] })}
                child
              />
            </PackagesProvider>
          </div>
        </LearnerProvider>
      </ApiProvider>
    ),
    async () => {
      await profileRow("logic");
      document.querySelector<HTMLButtonElement>("button.nt-goal-change")?.click();
      await vi.waitFor(() => expect(document.querySelector(".nt-menu-pin-why")).not.toBeNull());
    },
  ],
  [
    "the cognitive map, the report of the tutor's letter",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" owner />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await letterShown();
      document.querySelector<HTMLButtonElement>("button.nt-letter-wrong")?.click();
      await vi.waitFor(() =>
        expect(document.querySelector("dialog.nt-pop-report[open]")).not.toBeNull(),
      );
    },
  ],
  [
    "the cognitive map with a goal, an ability's window open with its goal's button",
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen
            profileId="p1"
            goal={create(GoalSchema, { items: [areaItem("numbers")] })}
            owner
          />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      (await profileRow("logic")).click();
      await vi.waitFor(() =>
        expect(document.querySelector("dialog.nt-cog-abpop[open] .nt-cog-ap-goal")).not.toBeNull(),
      );
    },
  ],
  ...["numbers", null].map((goal): [string, () => ReactNode, () => Promise<void>] => [
    `the cognitive map, its Next open ${goal === null ? "with no goal" : "with a goal"}`,
    () => (
      <ApiProvider value={cognitiveApi("map")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen
            profileId="p1"
            goal={goal === null ? undefined : create(GoalSchema, { items: [areaItem(goal)] })}
            owner
          />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      const next = await vi.waitFor(() => {
        const found = document.querySelector<HTMLButtonElement>(
          "button.nt-cog-next, button.nt-goal-next",
        );
        if (found === null || found.hasAttribute("aria-disabled")) throw new Error("no Next yet");
        return found;
      });
      next.click();
      await vi.waitFor(() =>
        expect(
          document.querySelector("dialog.nt-cog-queue[open] :is(.nt-goal-qi-n, .nt-goal-empty)"),
        ).not.toBeNull(),
      );
    },
  ]),
  [
    "the cognitive map with no subject connected",
    () => (
      <ApiProvider value={cognitiveApi("none")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector(".nt-cog-empty")).not.toBeNull());
    },
  ],
  [
    "the cognitive map with a subject connected and no task solved",
    () => (
      <ApiProvider value={cognitiveApi("unsolved")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector(".nt-cog-empty")).not.toBeNull());
    },
  ],
  [
    "the cognitive map with subjects connected and none on it",
    () => (
      <ApiProvider value={cognitiveApi("fell-out")}>
        <PackagesProvider value={AREAS_MAPPED}>
          <CognitiveMapScreen profileId="p1" />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector(".nt-cog-empty")).not.toBeNull());
    },
  ],
  [
    "the page on the AI tutor, below its bar",
    () => <TutorPages route={TUTOR} onOperator={() => {}} />,
  ],
  [
    "the license of a module, below its bar",
    () => (
      <ApiProvider value={{} as Api}>
        <PackagesProvider value={LICENSED}>
          <LicensePages route={licenseRoute(D1)} />
        </PackagesProvider>
      </ApiProvider>
    ),
    async () => {
      await vi.waitFor(() => expect(document.querySelector("pre")).not.toBeNull());
    },
  ],
  [
    "Subjects with a course, a grade not connected and its Connect",
    () => (
      <CatalogScreen
        connected={COURSE_CARDS}
        catalog={[
          ...COURSE_CARDS,
          {
            moduleId: "novatrail/olympiad-tasks-2",
            digest: D2,
            title: "Olympiad Maths, grade 2",
            about: CATALOG_ABOUT,
            skillList: CATALOG_SKILLS,
          },
        ]}
        courses={[A11Y_COURSE]}
        onConnect={() => {}}
      />
    ),
  ],
  [
    "the course's page, its grades as tiles",
    () => {
      const card = grouped([A11Y_COURSE], COURSE_CARDS, COURSE_CARDS).courses[0];
      if (card === undefined) throw new Error("no course");
      return <CoursePage card={card} onBack={() => {}} />;
    },
  ],
  [
    "Subjects with none connected and an empty catalog",
    () => <CatalogScreen connected={[]} catalog={[]} onConnect={() => {}} />,
  ],
];

const LANGUAGES: readonly [string, Language, typeof WORDS.en][] = [
  ["en", "en", WORDS.en],
  ["ru", "ru", WORDS.ru],
  ["pseudo", "en", wordsOf(PSEUDO, "en")],
];

afterEach(async () => {
  await page.viewport(1024, 768);
});

/**
 * Presses a button by the keyboard: a click would move the pointer, and a pointer left over a card's
 * squares opens their legend on hover, which Firefox does even while the pointer stands still.
 */
async function pressByKey(selector: string): Promise<void> {
  (document.querySelector(selector) as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
}

/** A row of the profile of abilities, of an area or the first, once the map is drawn. */
function profileRow(area?: string): Promise<HTMLButtonElement> {
  return vi.waitFor(() => {
    const found = document.querySelector<HTMLButtonElement>(
      area === undefined ? "button.nt-cog-ab" : `button.nt-cog-ab[data-area="${area}"]`,
    );
    if (found === null) throw new Error("no profile yet");
    return found;
  });
}

/** Portrait opened on the cognitive map, its indicators and the tutor's letter drawn. */
async function letterShown() {
  const tab = await vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].at(-1);
    expect(found).not.toHaveAttribute("aria-disabled");
    return found as HTMLButtonElement;
  });
  tab.click();
  await vi.waitFor(() =>
    expect(document.querySelector(".nt-port-tile .nt-hidden-label")).not.toBeNull(),
  );
  await vi.waitFor(() => expect(document.querySelector(".nt-letter-chip")).not.toBeNull());
}

/** A pattern of the words of a text, any space or none between its letters. */
function spaced(text: string): string {
  return [...text.replace(/\s+/g, "")]
    .map((letter) => letter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s*");
}

/**
 * The words a button shows, but those it hides from assistive technology — a dot between two — and
 * those it does not render at this width, as the tasks of an ability's row too narrow for them.
 */
function shownWords(button: Element): string {
  const copy = button.cloneNode(true) as Element;
  const copies = [...copy.querySelectorAll("*")];
  for (const [at, each] of [...button.querySelectorAll("*")].entries()) {
    if (each.getAttribute("aria-hidden") === "true" || !each.checkVisibility())
      copies[at]?.remove();
  }
  return copy.textContent ?? "";
}

describe.each(LANGUAGES)("the screens in %s", (_, language, words) => {
  // A screen whose words are not ready yet shows nothing for a moment: none of these is so.
  it.each(SCREENS)(
    "%s has no violation, small target or overflow, at 1024 and 320 px",
    async (_, screen, after) => {
      render(inLanguage(screen(), language, words));
      await after?.();
      for (const width of [1024, 320]) {
        await page.viewport(width, 640);
        // Two frames for what measures itself on a resize: the canvas's row of a worked example
        // takes its width from the element by a ResizeObserver.
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
        expect(await settledViolations(), `axe at ${width} px`).toEqual([]);
        // A panel still coming in is drawn scaled down: its targets are measured where they stand.
        await atRest();
        expect(smallTargets(), `targets at ${width} px`).toEqual([]);
        // The sheet comes to its place beside the tutor over several frames, more on a busy machine.
        await expect.poll(() => overflows(), { message: `layout at ${width} px` }).toEqual([]);
      }
      await expect.element(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(captionlessOffList(words), "buttons without a caption").toEqual([]);
      for (const button of page.getByRole("button").elements()) {
        // A button of the closed list is named by its caption, which it does not show; one
        // named beside its words, as the profile's pill, has its words in its name (2.5.3).
        const label = button.getAttribute("aria-label");
        const text = shownWords(button);
        // A name from the words runs them on with a space between the button's blocks, where
        // its text has none: the words, whatever space there is between them.
        await expect
          .element(button)
          .toHaveAccessibleName(label ?? new RegExp(`^\\s*${spaced(text)}\\s*$`));
        if (label !== null) expect(label).toContain(text);
      }
    },
  );
});

/** The fields whose text is under 16 px, to which WebKit on iOS zooms the page. */
function zoomedTo(): string[] {
  const kinds = ["checkbox", "radio", "range", "file"].map((kind) => `[type="${kind}"]`).join();
  return [...document.querySelectorAll<HTMLInputElement>(`input:not(${kinds}), textarea, select`)]
    .filter((field) => Number.parseFloat(getComputedStyle(field).fontSize) < 16)
    .map(
      (field) => `${field.className || field.id}: a text of ${getComputedStyle(field).fontSize}`,
    );
}

describe("the screens in the native shell's window", () => {
  it.each(SCREENS)(
    "%s has no target under what the system keeps, still fits the width, and has no field iOS would zoom to",
    async (_, screen, after) => {
      render(inLanguage(screen(), "en", WORDS.en));
      await after?.();
      for (const [name, [width, height, insets]] of Object.entries(WINDOWS)) {
        await page.viewport(width, height);
        const free = keepBySystem(insets);
        onTestFinished(free);
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
        await atRest();
        const found = () => [...underSystem(insets), ...overflows(), ...zoomedTo()];
        // The sheet comes to its place beside the tutor over several frames.
        await vi.waitUntil(() => found().length === 0, { timeout: 2000 }).catch(() => {});
        expect.soft(found(), name).toEqual([]);
        free();
      }
    },
  );
});

describe("the checks", () => {
  it("take app's own button in the canvas's slot, and leave the canvas's own tree to canvas", async () => {
    render(
      <novatrail-canvas
        lang="en"
        workedExample={{
          statement: [{ text: "A path is 20 m long, with a tree every 5 m." }],
          canvas: { kind: "handwriting_sheet", grid: "squares" },
          demo: [{ text: "20 ÷ 5 = 4 gaps." }],
        }}
      >
        <button
          type="button"
          slot="actions"
          style={{ minInlineSize: 0, minBlockSize: 0, inlineSize: "1rem", blockSize: "1rem" }}
        />
      </novatrail-canvas>,
    );
    // The slot stands in the element's row once the element has drawn it.
    await vi.waitFor(() => expect(document.querySelector("[slot]")?.assignedSlot).toBeTruthy());
    expect((await axeViolations()).map((line) => line.split(":")[0])).toContain("button-name");
    expect(smallTargets()).toHaveLength(1);
    // The canvas's own buttons, in its shadow tree, are canvas's to check.
    expect(
      document.querySelector("novatrail-canvas")?.shadowRoot?.querySelector("button"),
    ).toBeTruthy();
    expect(captionlessOffList(WORDS.en)).toEqual([""]);
  });
});
