// Home and Subjects in the browser: on Home a card for each module connected with the states of
// its skills, the tile of its lesson and the tile of its tasks — Solve, the task in progress and the
// question before another closes, the choice of the task skill and its way back —, the
// task from paper and from a file, and no line of the tutor time, which is the frame's ring; on
// Subjects the cards by role and name, connecting and disconnecting, a module with no current
// version, an empty catalog and the refusals; with api on connect-es's router and the open views on
// the device's memory.
import {
  AccountService,
  ProfileSchema,
  type QuotaShareSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Cause,
  ChoiceKind,
  RefusalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  LearningService,
  LessonState,
  type ListLessonsResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import {
  type ConnectedModuleSchema,
  type CourseSchema,
  ModuleService,
} from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import {
  GetManifestResponseSchema,
  GetSkillGraphResponseSchema,
  PackageService,
} from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  GetSkillMapResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { useRoute } from "../app/router.ts";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { openCache } from "../storage/cache.ts";
import { openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { expectLoaded, expectLoading } from "../test/loading.ts";
import { restPointer } from "../test/pointer.ts";
import { MySubjects } from "./MySubjects.tsx";
import type { ModuleCard } from "./modules.ts";
import { connectAsked, openConnect } from "./pageRoute.ts";
import { CatalogScreen, SubjectsPage } from "./SubjectsPage.tsx";

beforeEach(restPointer);

const MATH = "example/number-puzzles";
const PHYSICS = "novatrail/physics";
const D1 = `sha256:${"1".repeat(64)}`;
const D2 = `sha256:${"2".repeat(64)}`;
const D0 = `sha256:${"0".repeat(64)}`;
/** The course of three grades, and the packages of their modules. */
const COURSE_ID = "novatrail/olympiad-tasks";
const GRADES = [1, 2, 3].map((grade) => `novatrail/olympiad-tasks-${grade}`) as [
  string,
  string,
  string,
];
const [G1, G2, G3] = [3, 4, 5].map((n) => `sha256:${String(n).repeat(64)}`) as [
  string,
  string,
  string,
];
const COURSE = {
  courseId: COURSE_ID,
  version: "1.0.0",
  title: "Olympiad Maths",
  description: "Tasks of olympiads, a module a grade.",
  subject: "mathematics",
  language: "en",
  evolving: true,
  grades: GRADES.map((moduleId, n) => ({ grade: n + 1, moduleId })),
};

const LEARNER = create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Ёжик" });

function manifest(
  id: string,
  title: string,
  explanation: string,
  tagline?: string,
  icon?: { glyph: string; colour: string },
) {
  const json = {
    module_format_version: "0.6",
    id,
    version: "1.0.0",
    title,
    ...(tagline === undefined ? {} : { tagline }),
    ...(icon === undefined ? {} : { icon }),
    subject: "mathematics",
    audience: { age_categories: ["under_13"], grades: [1, 2, 3, 4, 5, 6] },
    languages: { explanation },
    authors: [{ name: "The NovaTrail authors" }],
    license: "Apache-2.0",
  };
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

const MANIFESTS: Readonly<Record<string, ReturnType<typeof manifest>>> = {
  [D1]: manifest(MATH, "Number puzzles", "en"),
  [D2]: manifest(PHYSICS, "Физика", "ru"),
  [G1]: manifest(GRADES[0], "Olympiad Maths, grade 1", "en"),
  [G2]: manifest(GRADES[1], "Olympiad Maths, grade 2", "en", "Even and odd, and simple logic", {
    glyph: "die",
    colour: "orange",
  }),
  [G3]: manifest(GRADES[2], "Olympiad Maths, grade 3", "en"),
};

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

type Connected = MessageInitShape<typeof ConnectedModuleSchema>;

interface Setup {
  /** Subjects, the catalog's page, in place of Home. */
  page?: "subjects";
  /** The device Home keeps its choices on; none gives Home none. */
  device?: ReturnType<typeof memoryDevice>["device"];
  /** The profile's own grade. */
  grade?: number;
  connected?: Connected[];
  catalog?: { moduleId: string; packageDigest: string }[];
  /** What ListCourses gives. */
  courses?: MessageInitShape<typeof CourseSchema>[];
  /** ListCourses refuses, as an api without it would. */
  noCourses?: true;
  list?: () => void;
  connect?: (moduleId: string) => void | Promise<void>;
  /** Called on each manifest asked for; throwing makes it fail. */
  manifest?: (digest: string) => void;
  /** Called on GetExamples, which gives no examples; throwing makes it fail. */
  examples?: () => void;
  /** How many lessons GetManifest counts in a package, by its digest; without it, none. */
  lessonCounts?: Record<string, number>;
  /** The attempt the learner has open. */
  attempt?: string;
  /** What the cache keeps before the screen opens. */
  seed?: (device: ReturnType<typeof memoryDevice>["device"]) => Promise<void>;
  /** The lesson runs the learner has open. */
  runs?: { lessonRunId: string; lesson: string; packageDigest: string }[];
  /** The tiers of the skill graph of each version that has one. */
  tiers?: Record<string, Record<string, number>>;
  /** The skills of the skill graph of a version, by its digest: none but the tiers' without it. */
  graphs?: Record<string, unknown>;
  /** What GetSkillMap gives for a module, by its ID; without it, a module has no map. */
  maps?: Record<string, MessageInitShape<typeof GetSkillMapResponseSchema>>;
  /** The share GetQuota gives; throwing makes it fail. Without it, api has no GetQuota. */
  quota?: () => MessageInitShape<typeof QuotaShareSchema>;
  /** Called on ChooseNext, by the module asked for; throwing makes it fail. It gives nothing. */
  choose?: (moduleId: string) => void;
  /** The version of the module of the attempt open, by its digest. */
  openIn?: string;
  /** The local IDs of the primary skills of the attempt open's task. */
  openSkills?: string[];
  /** Called on GetOpenAttempt before it answers; throwing makes it fail, a promise waits. */
  openAnswer?: () => void | Promise<void>;
  /** What ListLessons gives for a module, by its ID; without it, the module has no lessons. */
  lessons?: Record<string, MessageInitShape<typeof ListLessonsResponseSchema>>;
  /** Called on SetTaskSkill; throwing makes it fail. */
  setSkill?: (skill: string) => void | Promise<void>;
}

/** Subjects, and over it the module page its route names. */
function RoutedSubjects() {
  const route = useRoute();
  return (
    <SubjectsPage
      profileId={LEARNER.profileId}
      {...(route.parts[0] === undefined ? {} : { moduleId: route.parts[0] })}
    />
  );
}

async function renderSubjects(setup: Setup, language: "en" | "ru" = "en") {
  window.history.replaceState(null, "", setup.page === "subjects" ? "#/subjects" : "#/home");
  const device = setup.device ?? memoryDevice().device;
  await setAccount(device, "account-1");
  await setup.seed?.(device);
  let connected = setup.connected ?? [];
  const asked: string[] = [];
  const stale = vi.fn();
  const routes = (router: ConnectRouter) => {
    router.service(ModuleService, {
      listConnectedModules(request) {
        asked.push(`list ${request.profileId}`);
        setup.list?.();
        return { modules: connected };
      },
      listCatalog(request) {
        asked.push(`catalog ${request.profileId}`);
        return { modules: setup.catalog ?? [] };
      },
      listCourses(request) {
        asked.push(`courses ${request.profileId}`);
        if (setup.noCourses) throw new ConnectError("unimplemented", Code.Unimplemented);
        return { courses: setup.courses ?? [] };
      },
      async connectModule(request) {
        asked.push(`connect ${request.moduleId}`);
        await setup.connect?.(request.moduleId);
        const digest = setup.catalog?.find((m) => m.moduleId === request.moduleId)?.packageDigest;
        connected = [...connected, { moduleId: request.moduleId, packageDigest: digest ?? "" }];
        return { modules: connected };
      },
      disconnectModule(request) {
        asked.push(`disconnect ${request.moduleId}`);
        connected = connected.filter((m) => m.moduleId !== request.moduleId);
        return { modules: connected };
      },
      async setTaskSkill(request) {
        asked.push(`skill ${request.moduleId} ${request.skill}`);
        await setup.setSkill?.(request.skill);
        connected = connected.map((m) =>
          m.moduleId === request.moduleId ? { ...m, taskSkill: request.skill } : m,
        );
        return { modules: connected };
      },
    });
    const quota = setup.quota;
    if (quota !== undefined) {
      router.service(AccountService, {
        getQuota(request) {
          asked.push(`quota ${request.profileId} ${request.action}`);
          return { share: quota() };
        },
      });
    }
    router.service(LearningService, {
      chooseNext(request) {
        asked.push("choose");
        setup.choose?.(request.moduleId);
        return { choice: { kind: ChoiceKind.NOTHING } };
      },
      listLessons(request) {
        asked.push(`lessons ${request.moduleId}`);
        return setup.lessons?.[request.moduleId] ?? {};
      },
      async getOpenAttempt(request) {
        asked.push(`attempt ${request.attemptId}`);
        await setup.openAnswer?.();
        if (setup.openIn === undefined) throw new ConnectError("none", Code.NotFound);
        const task = { id: "t", statement: [{ text: "A task." }], items: [] };
        return {
          attempt: {
            start: {
              attemptId: request.attemptId,
              task: {
                json: new TextEncoder().encode(JSON.stringify(task)),
                moduleFormatVersion: "0.6",
              },
              packageDigest: setup.openIn,
              skillIds: setup.openSkills ?? [],
            },
          },
        };
      },
    });
    router.service(ProgressService, {
      getSkillMap(request) {
        asked.push(`map ${request.moduleId} ${request.action}`);
        const map = setup.maps?.[request.moduleId];
        if (map === undefined) throw new ConnectError("no map", Code.NotFound);
        return map;
      },
    });
    router.service(PackageService, {
      getManifest(request) {
        setup.manifest?.(request.packageDigest);
        return create(GetManifestResponseSchema, {
          ...(MANIFESTS[request.packageDigest]
            ? { manifest: MANIFESTS[request.packageDigest] }
            : {}),
          lessonCount: setup.lessonCounts?.[request.packageDigest] ?? 0,
        });
      },
      getTechniques() {
        return {};
      },
      getExamples() {
        setup.examples?.();
        return {};
      },
      getSkillGraph(request) {
        const tiers = setup.tiers?.[request.packageDigest];
        return create(GetSkillGraphResponseSchema, {
          ...(tiers === undefined
            ? {}
            : {
                skillGraph: {
                  json: new TextEncoder().encode(
                    JSON.stringify(setup.graphs?.[request.packageDigest] ?? { skills: {} }),
                  ),
                  moduleFormatVersion: "0.6",
                },
                skillTiers: tiers,
              }),
        });
      },
    });
  };
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) => createRouterTransport(routes, { transport: { interceptors } }),
  });
  const views = new OpenViews({ api, device, stale: () => {} });
  const packages = {
    views,
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
  };
  const rendered = render(
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <AttemptProvider
            learner={
              setup.attempt === undefined
                ? LEARNER
                : create(ProfileSchema, {
                    profileId: LEARNER.profileId,
                    pseudonym: LEARNER.pseudonym,
                    openAttempt: { attemptId: setup.attempt },
                  })
            }
          >
            {setup.page === "subjects" ? (
              <RoutedSubjects />
            ) : setup.device !== undefined ? (
              <LearnerProvider
                value={{
                  learner: create(ProfileSchema, {
                    ...LEARNER,
                    ...(setup.grade === undefined ? {} : { grade: setup.grade }),
                  }),
                  switchLearner: () => {},
                  signOut: () => {},
                  openLegal: () => {},
                  onSaved: () => {},
                  onFailed: () => {},
                }}
              >
                <MySubjects profileId={LEARNER.profileId} device={device} />
              </LearnerProvider>
            ) : setup.runs === undefined ? (
              <MySubjects profileId={LEARNER.profileId} />
            ) : (
              <LessonProvider
                learner={create(ProfileSchema, {
                  profileId: LEARNER.profileId,
                  pseudonym: LEARNER.pseudonym,
                  openLessonRuns: setup.runs,
                })}
              >
                <MySubjects profileId={LEARNER.profileId} device={device} />
              </LessonProvider>
            )}
          </AttemptProvider>
        </PackagesProvider>
      </ApiProvider>,
      language,
    ),
  );
  return { asked, device, stale, unmount: rendered.unmount };
}

/** The card of a module, by the title it is labelled by. */
async function card(title: string) {
  return within(await screen.findByRole("article", { name: title }));
}

describe("Home", () => {
  it("says no module is connected, and offers no way in", async () => {
    await renderSubjects({});
    expect(await screen.findByText("No subjects are connected yet")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Solve/ })).toBeNull();
  });

  it("goes on with the task in progress by its module's Solve, and another's closes it at once", async () => {
    const choose = vi.fn();
    const { asked } = await renderSubjects({
      connected: [
        { moduleId: MATH, packageDigest: D1 },
        { moduleId: PHYSICS, packageDigest: D2 },
      ],
      attempt: "a1",
      openIn: D1,
      choose,
    });
    const math = await card("Number puzzles");
    await waitFor(() => expect(asked).toContain("attempt a1"));
    // The module of the attempt is read from its manifest: a frame or two after its answer.
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    await userEvent.click(
      math.getByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    await waitFor(() => expect(window.location.hash).toBe("#/task"));
    window.location.hash = "";
    expect(choose).not.toHaveBeenCalled();

    const physics = await card("Физика");
    await userEvent.click(physics.getByRole("button", { name: "Solve", description: "Физика" }));
    await waitFor(() => expect(choose).toHaveBeenCalledWith(PHYSICS));
    // No choice of the task skill opened: the card, its lesson with no squares, has no group.
    expect(physics.queryAllByRole("group")).toEqual([]);
    expect(await physics.findByText("There is nothing more to offer for now")).toBeVisible();
  });

  it("waits for the module of the task in progress, and closes nothing it could not read", async () => {
    const choose = vi.fn();
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let read: () => void | Promise<void> = () => answered;
    const { asked } = await renderSubjects({
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      attempt: "a1",
      openIn: D1,
      openSkills: ["counting"],
      openAnswer: () => read(),
      choose,
    });
    const math = await card("Number puzzles");
    const solve = async () =>
      userEvent.click(
        await math.findByRole("button", { name: "Solve", description: "Number puzzles" }),
      );
    await waitFor(() => expect(asked).toContain("attempt a1"));
    // Pressed before api has said whose the attempt is: the press waits, and closes nothing.
    await solve();
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    expect(choose).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#/home");
    answer();
    try {
      await waitFor(() => expect(window.location.hash).toBe("#/task"));
    } finally {
      window.location.hash = "#/home";
    }
    expect(choose).not.toHaveBeenCalled();
    cleanup();

    // A read that fails is said, and the next press asks again.
    read = () => {
      throw new ConnectError("down", Code.Unavailable);
    };
    const failed = await renderSubjects({
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      attempt: "a2",
      openIn: D1,
      openAnswer: () => read(),
      choose,
    });
    const again = await card("Number puzzles");
    await waitFor(() => expect(failed.asked).toContain("attempt a2"));
    await userEvent.click(
      await again.findByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    expect(await again.findByRole("alert")).toBeVisible();
    expect(choose).not.toHaveBeenCalled();
    read = () => {};
    await userEvent.click(
      await again.findByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    try {
      await waitFor(() => expect(window.location.hash).toBe("#/task"));
    } finally {
      window.location.hash = "#/home";
    }
    expect(choose).not.toHaveBeenCalled();
    cleanup();

    // An attempt api says is over has no work to lose: Solve asks the engine.
    read = () => {
      throw refused(Code.NotFound, Cause.NOT_FOUND);
    };
    await renderSubjects({
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      attempt: "a3",
      openIn: D1,
      openAnswer: () => read(),
      choose,
    });
    const over = await card("Number puzzles");
    await userEvent.click(
      await over.findByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    await waitFor(() => expect(choose).toHaveBeenCalledWith(MATH));
  });

  it("drops the list of a screen gone before it came", async () => {
    const { unmount, asked } = await renderSubjects({});
    unmount();
    await vi.waitFor(() => expect(asked).toEqual(["list p1", "catalog p1", "courses p1"]));
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("names a module by its ID when its manifest did not come, and asks again on a retry", async () => {
    let fail = true;
    await renderSubjects({
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      manifest: () => {
        if (fail) throw new ConnectError("down", Code.Unavailable);
      },
    });
    expect(await screen.findByRole("article", { name: MATH })).toBeTruthy();
    expect(
      screen.getByText("The names of some modules didn't come").closest("[role=status]"),
    ).not.toBeNull();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("article", { name: "Number puzzles" })).toBeTruthy();
    expect(screen.queryByText("The names of some modules didn't come")).toBeNull();
  });

  it("leaves the tutor being an AI to the tutor's panel, with no part of its own below the lists", async () => {
    await renderSubjects({ connected: [], catalog: [] }, "ru");
    await screen.findByText("Подключённых предметов пока нет");
    expect(screen.queryByRole("region", { name: "Наставник — это ИИ" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Как безопасно пользоваться наставником" }),
    ).toBeNull();
  });

  it("shows a failure no screen words otherwise, with a retry", async () => {
    await renderSubjects({
      list: () => {
        throw new ConnectError("gone", Code.Unimplemented);
      },
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "There is a new version of the app" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("Subjects", () => {
  it("takes no second press while a connection is under way, and keeps the focus where it was", async () => {
    let answer: () => void = () => {};
    const { asked } = await renderSubjects({
      page: "subjects",
      catalog: [
        { moduleId: MATH, packageDigest: D1 },
        { moduleId: PHYSICS, packageDigest: D2 },
      ],
      connect: () => new Promise<void>((resolve) => (answer = resolve)),
    });
    const maths = (await card("Number puzzles")).getByRole("button", { name: "Connect" });
    await userEvent.click(maths);
    expect(maths).toHaveAttribute("aria-disabled", "true");
    expect(document.activeElement).toBe(maths);
    // A press the browser lets through, as a screen reader's would: aria-disabled does not stop it.
    (await card("Физика")).getByRole("button", { name: "Connect" }).click();
    answer();
    await vi.waitFor(() =>
      expect(asked).toEqual(["list p1", "catalog p1", "courses p1", `connect ${MATH}`]),
    );
  });

  it("names a module by its ID when its manifest did not come, and asks again on a retry", async () => {
    let fail = true;
    let asked = 0;
    await renderSubjects({
      page: "subjects",
      catalog: [{ moduleId: MATH, packageDigest: D1 }],
      manifest: () => {
        asked += 1;
        if (fail) throw new ConnectError("down", Code.Unavailable);
      },
    });
    expect(await screen.findByRole("article", { name: MATH })).toBeTruthy();
    expect(
      screen.getByText("The names of some modules didn't come").closest("[role=status]"),
    ).not.toBeNull();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("article", { name: "Number puzzles" })).toBeTruthy();
    expect(screen.queryByText("The names of some modules didn't come")).toBeNull();
    expect(asked).toBeGreaterThan(1);
  });

  it("shows a language tag Intl cannot read as it is, rather than falling over", async () => {
    const bad = `sha256:${"9".repeat(64)}`;
    await renderSubjects({
      page: "subjects",
      catalog: [{ moduleId: "novatrail/odd", packageDigest: bad }],
      seed: async (device) => {
        const cache = await openCache(device);
        await cache?.put(bad, "manifest", {
          json: manifest("novatrail/odd", "Odd", "en_US").json,
          version: "0.6",
        });
      },
    });
    expect((await card("Odd")).getByText(/· en_US$/)).toBeTruthy();
  });

  it("opens a module's page over Subjects, inert beneath it, and gives the focus back as it goes", async () => {
    await renderSubjects({
      page: "subjects",
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      catalog: [{ moduleId: PHYSICS, packageDigest: D2 }],
    });
    const about = (await card("Number puzzles")).getByRole("button", { name: "About the module" });
    await userEvent.click(about);
    expect(window.location.hash).toBe(`#/subjects/${encodeURIComponent(MATH)}`);
    const page = within(await screen.findByRole("region", { name: "Number puzzles" }));
    const heading = await page.findByRole("heading", { level: 1, name: "Number puzzles" });
    await vi.waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.getByRole("main", { hidden: true })).toHaveAttribute("inert");
    // Connected: Continue, the map, and the one Disconnect.
    expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
    expect(page.getByRole("button", { name: "Disconnect the module" })).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Subjects" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("region", { name: "Number puzzles" })).toBeNull(),
    );
    expect(screen.getByRole("main")).not.toHaveAttribute("inert");
    await vi.waitFor(() => expect(document.activeElement).toBe(about));
    expect(window.location.hash).toBe("#/subjects");

    // A module of the catalog: Connect on its page connects it at once.
    await userEvent.click((await card("Физика")).getByRole("button", { name: "About the module" }));
    const physics = within(await screen.findByRole("region", { name: "Физика" }));
    await userEvent.click(await physics.findByRole("button", { name: "Connect" }));
    const go = await physics.findByRole("button", { name: "Continue" });
    await vi.waitFor(() => expect(document.activeElement).toBe(go));
  });

  it("fails a module's page while its manifest does not come, reads it again on Try again, and goes on from it", async () => {
    let fail = true;
    const choose = vi.fn();
    const examples = vi.fn(() => {
      throw new ConnectError("down", Code.Unavailable);
    });
    await renderSubjects({
      page: "subjects",
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      manifest: () => {
        if (fail) throw new ConnectError("down", Code.Unavailable);
      },
      examples,
      choose,
    });
    // Named by its ID, as its card is while the manifest does not come.
    const math = await card(MATH);
    await userEvent.click(math.getByRole("button", { name: "About the module" }));
    const page = within(await screen.findByRole("region", { name: MATH }));
    expect(await page.findByRole("alert")).toHaveTextContent("No connection");
    fail = false;
    await userEvent.click(page.getByRole("button", { name: "Try again" }));
    expect(await page.findByRole("list", { name: "The module in short" })).toBeVisible();
    // Examples that do not come leave their block out, and the page stands.
    await waitFor(() => expect(examples).toHaveBeenCalled());
    expect(page.queryByText("Example tasks")).toBeNull();
    expect(page.queryByRole("alert")).toBeNull();
    await userEvent.click(page.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(choose).toHaveBeenCalledWith(MATH));
    await userEvent.click(page.getAllByRole("button", { name: /skill map/i })[0] as HTMLElement);
    expect(window.location.hash).toBe(`#/skill-map/${encodeURIComponent(MATH)}`);
  });

  it("counts the lessons of a module connected or not by its package, and leaves out a count of none", async () => {
    const { asked } = await renderSubjects({
      page: "subjects",
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      catalog: [{ moduleId: PHYSICS, packageDigest: D2 }],
      lessonCounts: { [D2]: 3 },
    });
    await userEvent.click((await card("Физика")).getByRole("button", { name: "About the module" }));
    const physics = within(await screen.findByRole("region", { name: "Физика" }));
    const facts = within(await physics.findByRole("list", { name: "The module in short" }));
    expect(facts.getByText("Lessons").nextElementSibling?.textContent).toBe("3");
    expect(asked).not.toContain(`lessons ${PHYSICS}`);
    await userEvent.click(physics.getByRole("button", { name: "Subjects" }));
    await vi.waitFor(() => expect(screen.queryByRole("region", { name: "Физика" })).toBeNull());
    await userEvent.click(
      (await card("Number puzzles")).getByRole("button", { name: "About the module" }),
    );
    const maths = within(await screen.findByRole("region", { name: "Number puzzles" }));
    await maths.findByRole("button", { name: "Continue" });
    expect(maths.queryByText("Lessons")).toBeNull();
  });

  it("goes back to Subjects from a page opened by its address, after one opened from Subjects went", async () => {
    await renderSubjects({ page: "subjects", catalog: [{ moduleId: MATH, packageDigest: D1 }] });
    await userEvent.click(
      (await card("Number puzzles")).getByRole("button", { name: "About the module" }),
    );
    await screen.findByRole("region", { name: "Number puzzles" });
    // Left by the browser's Back, then another screen, then the page by its address.
    window.history.back();
    await vi.waitFor(() =>
      expect(screen.queryByRole("region", { name: "Number puzzles" })).toBeNull(),
    );
    window.location.hash = "#/home";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    window.location.hash = `#/subjects/${encodeURIComponent(MATH)}`;
    const page = within(await screen.findByRole("region", { name: "Number puzzles" }));
    await userEvent.click(page.getByRole("button", { name: "Subjects" }));
    await vi.waitFor(() => expect(window.location.hash).toBe("#/subjects"));
  });

  it("says a failed Connect on its own page alone", async () => {
    await renderSubjects({
      page: "subjects",
      catalog: [
        { moduleId: MATH, packageDigest: D1 },
        { moduleId: PHYSICS, packageDigest: D2 },
      ],
      connect: () => {
        throw new ConnectError("down", Code.Internal);
      },
    });
    await userEvent.click((await card("Физика")).getByRole("button", { name: "About the module" }));
    const physics = within(await screen.findByRole("region", { name: "Физика" }));
    await userEvent.click(await physics.findByRole("button", { name: "Connect" }));
    expect(await physics.findByRole("alert")).toBeVisible();
    await userEvent.click(physics.getByRole("button", { name: "Subjects" }));
    await vi.waitFor(() => expect(screen.queryByRole("region", { name: "Физика" })).toBeNull());
    await userEvent.click(
      (await card("Number puzzles")).getByRole("button", { name: "About the module" }),
    );
    const maths = within(await screen.findByRole("region", { name: "Number puzzles" }));
    await maths.findByRole("button", { name: "Connect" });
    expect(maths.queryByRole("alert")).toBeNull();
  });

  it("gives Subjects back for a module neither connected nor in the catalog", async () => {
    await renderSubjects({ page: "subjects", catalog: [{ moduleId: MATH, packageDigest: D1 }] });
    window.location.hash = "#/subjects/novatrail%2Fnowhere";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/subjects"));
    expect(await card("Number puzzles")).toBeTruthy();
  });

  it("connects a module from the catalog, and disconnects it", async () => {
    const { asked } = await renderSubjects({
      page: "subjects",
      catalog: [
        { moduleId: MATH, packageDigest: D1 },
        { moduleId: PHYSICS, packageDigest: D2 },
      ],
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Subjects" })).toBeTruthy();
    expect(await screen.findByText("No subjects are connected yet")).toBeTruthy();
    const more = within(screen.getByRole("region", { name: "More on this server" }));
    // Each card names its languages; the one in Russian alone says so to an English screen.
    const physics = await card("Физика");
    expect(physics.getByRole("heading", { level: 3 })).toHaveAttribute("lang", "ru");
    expect(physics.getByText("Mathematics · Grades 1–6 · Russian")).toBeTruthy();
    expect(
      physics.getByText("Explanation language: Russian · no English translation"),
    ).toBeTruthy();
    const maths = await card("Number puzzles");
    expect(maths.getByText("Mathematics · Grades 1–6 · English")).toBeTruthy();
    expect(maths.queryByText(/no English translation/)).toBeNull();
    const connect = maths.getByRole("button", { name: "Connect" });
    expect(connect).toHaveAccessibleDescription("Number puzzles");
    // Titles in the order of the language: Latin before Cyrillic in English.
    expect(more.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Number puzzles",
      "Физика",
    ]);

    // A card has no Disconnect: its page has.
    expect(screen.queryByRole("button", { name: /Disconnect/ })).toBeNull();
    expect(maths.getByRole("button", { name: "About the module" })).toHaveAccessibleDescription(
      "Number puzzles",
    );

    await userEvent.click(connect);
    const mine = within(await screen.findByRole("region", { name: "Connected · 1" }));
    const about = await mine.findByRole("button", { name: "About the module" });
    expect(about).toHaveAccessibleDescription("Number puzzles");
    // The focus went with the card to its new place: its About, the way to Disconnect.
    await vi.waitFor(() => expect(document.activeElement).toBe(about));
    expect(screen.queryByText("No subjects are connected yet")).toBeNull();
    expect(more.queryByRole("article", { name: "Number puzzles" })).toBeNull();

    // The module page disconnects it, and gives Subjects back.
    await userEvent.click(about);
    const page = within(await screen.findByRole("region", { name: "Number puzzles" }));
    await userEvent.click(await page.findByRole("button", { name: "Disconnect the module" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("region", { name: "Number puzzles" })).toBeNull(),
    );
    expect(await screen.findByText("No subjects are connected yet")).toBeTruthy();
    const back = await within(
      await more.findByRole("article", { name: "Number puzzles" }),
    ).findByRole("button", { name: "Connect" });
    await vi.waitFor(() => expect(document.activeElement).toBe(back));
    // The lists are not read again; the map of the module connected is read for its squares.
    expect(asked.filter((call) => !call.startsWith("map "))).toEqual([
      "list p1",
      "catalog p1",
      "courses p1",
      `connect ${MATH}`,
      `disconnect ${MATH}`,
    ]);
  });

  it("names a module with no current version by the manifest kept of an earlier one, or by its ID", async () => {
    await renderSubjects(
      {
        page: "subjects",
        connected: [
          { moduleId: MATH, packageDigest: "" },
          { moduleId: "novatrail/gone", packageDigest: "" },
        ],
        seed: async (device) => {
          const cache = await openCache(device);
          await cache?.put(D0, "manifest", { json: MANIFESTS[D1]?.json, version: "0.6" });
        },
      },
      "ru",
    );
    const maths = await card("Number puzzles");
    expect(maths.getByText("Язык объяснений: английский · перевода на русский нет")).toBeTruthy();
    expect(maths.getByText("Сейчас недоступен")).toBeTruthy();
    // No map for a module with no current version.
    expect(maths.queryByRole("button", { name: "Карта навыков" })).toBeNull();
    expect((await card("novatrail/gone")).getByText("Сейчас недоступен")).toBeTruthy();
    expect(
      await screen.findByText("Больше в каталоге для этого профиля пока ничего нет"),
    ).toBeTruthy();
    // Its page says so, and disconnects it: nothing else can be read of it.
    await userEvent.click((await card("novatrail/gone")).getByRole("button", { name: "О модуле" }));
    const page = within(await screen.findByRole("region", { name: "novatrail/gone" }));
    expect(page.getByText("Сейчас недоступен")).toBeVisible();
    expect(page.getByRole("button", { name: "Отключить модуль" })).toBeVisible();
    expect(page.queryByRole("term")).toBeNull();
  });

  it("names three of a module's skills, and the rest by tier in a pop-over with the way to its map", async () => {
    await renderSubjects({
      page: "subjects",
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      catalog: [{ moduleId: PHYSICS, packageDigest: D2 }],
      tiers: { [D1]: SKILL_TIERS, [D2]: { a: 1 } },
      graphs: {
        [D1]: { ...SKILLS, tiers: ["Basics", "Patterns"] },
        [D2]: { skills: { a: { title: "Сила", assessability: "verdict" } } },
      },
    });
    const maths = await card("Number puzzles");
    expect(await maths.findByText("Skills · 6")).toBeVisible();
    // A tier's skills by title, the first tier first.
    expect(
      maths
        .getAllByRole("listitem")
        .slice(0, 3)
        .map((item) => item.textContent),
    ).toEqual(["Counting", "Days and cycles", "Halves"]);
    const rest = maths.getByRole("button", { name: "+3 more" });
    expect(rest).toHaveAccessibleDescription("Number puzzles");
    await userEvent.click(rest);
    const dialog = within(screen.getByRole("dialog", { name: "Skills · 6" }));
    expect(dialog.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Basics",
      "Patterns",
      "Tier 3",
    ]);
    expect(dialog.getByText("Sums of rows")).toBeTruthy();
    await userEvent.click(dialog.getByRole("button", { name: "Open the skill map" }));
    expect(window.location.hash).toBe(`#/skill-map/${encodeURIComponent(MATH)}`);
    window.location.hash = "";
    // A module of one skill names it, with no chip of the rest; its head says how many, and nothing beside Connect.
    const physics = await card("Физика");
    expect(await physics.findByText("Сила")).toHaveAttribute("lang", "ru");
    expect(physics.queryByRole("button", { name: /more/ })).toBeNull();
    expect(physics.getByText("Skills · 1")).toBeVisible();
    expect(physics.queryByText("1 skill")).toBeNull();
  });

  it("leads from a module connected to its skill map", async () => {
    await renderSubjects({ page: "subjects", connected: [{ moduleId: MATH, packageDigest: D1 }] });
    const map = (await card("Number puzzles")).getByRole("button", { name: "Skill map" });
    expect(map).toHaveAccessibleDescription("Number puzzles");
    await userEvent.click(map);
    expect(window.location.hash).toBe(`#/skill-map/${encodeURIComponent(MATH)}`);
    window.location.hash = "";
  });

  it("marks a module whose skill graph is a chain, connected or not, and no other", async () => {
    await renderSubjects(
      {
        page: "subjects",
        connected: [{ moduleId: MATH, packageDigest: D1 }],
        catalog: [{ moduleId: PHYSICS, packageDigest: D2 }],
        tiers: { [D1]: { "counting-gaps": 1, "time-calendar": 2 }, [D2]: { a: 1, b: 1 } },
      },
      "ru",
    );
    // The mark comes once the graph has, after the card: a pill beside the title, not in the line.
    const maths = await card("Number puzzles");
    expect(await maths.findByText("Последовательный")).toBeVisible();
    expect(maths.getByText("Математика · 1–6 класс · английский")).toBeVisible();
    const physics = await card("Физика");
    expect(await physics.findByText("Адаптивный")).toBeVisible();
    expect(physics.getByText("Математика · 1–6 класс · русский")).toBeVisible();
    expect(physics.queryByText("Последовательный")).toBeNull();
  });

  it("tells a connection api refused, and offers to try again when it does not answer", async () => {
    let down = true;
    await renderSubjects({
      page: "subjects",
      catalog: [{ moduleId: MATH, packageDigest: D1 }],
      list: () => {
        if (down) throw new ConnectError("down", Code.Unavailable);
      },
      connect: () => {
        throw refused(Code.FailedPrecondition, Cause.NO_CURRENT_VERSION);
      },
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "No connection" }, { timeout: 15_000 }),
    ).toBeTruthy();
    down = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await userEvent.click((await card("Number puzzles")).getByRole("button", { name: "Connect" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This version of the module is no longer given",
    );
  }, 30_000);
});

describe("the tile of a module's lesson", () => {
  const GAPS = `${MATH}/lesson/gaps-and-posts`;
  const LEVERS = `${PHYSICS}/lesson/levers`;

  it("names the lesson begun, its Continue open, and leads to the module's lessons", async () => {
    const { asked } = await renderSubjects({
      connected: [
        { moduleId: MATH, packageDigest: D1 },
        { moduleId: PHYSICS, packageDigest: D2 },
      ],
      runs: [{ lessonRunId: "r1", lesson: GAPS, packageDigest: D1 }],
      lessons: {
        [MATH]: {
          lessons: [
            {
              lesson: GAPS,
              title: "Gaps and posts",
              segments: 4,
              state: LessonState.OPEN,
              endedSegments: [1],
            },
          ],
          tileLesson: GAPS,
        },
        [PHYSICS]: {
          lessons: [{ lesson: LEVERS, title: "Рычаги", segments: 3, state: LessonState.NEW }],
          tileLesson: LEVERS,
        },
      },
    });
    const math = within(
      await (await card("Number puzzles")).findByRole("region", { name: "Lesson" }),
    );
    expect(await math.findByText(/^Gaps and posts/)).toHaveAttribute("lang", "en");
    expect(asked).toContain(`lessons ${MATH}`);
    const physics = within(await (await card("Физика")).findByRole("region", { name: "Lesson" }));
    expect(await physics.findByText("Рычаги")).toBeVisible();
    expect(physics.getByRole("button", { name: "Continue", description: "Рычаги" })).toBeEnabled();
    expect(
      math.getByRole("button", { name: "Continue", description: "Gaps and posts" }),
    ).toBeEnabled();
    await userEvent.click(
      math.getByRole("button", {
        name: "Lesson · Next Gaps and posts",
        description: "Every lesson of Number puzzles",
      }),
    );
    expect(window.location.hash).toContain("#/lessons/");
  });

  it("is not there for a module with no lessons, whose tasks stand alone", async () => {
    const { asked } = await renderSubjects({ connected: [{ moduleId: MATH, packageDigest: D1 }] });
    const math = await card("Number puzzles");
    expect(
      await math.findByRole("button", { name: "Solve", description: "Number puzzles" }),
    ).toBeVisible();
    expect(math.queryByRole("region", { name: "Lesson" })).toBeNull();
    expect(asked).toContain(`lessons ${MATH}`);
  });
});

describe("the tutor time", () => {
  it("is not Home's: a module's card has no line or bar of it, and Home asks no share", async () => {
    const { asked } = await renderSubjects({
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      quota: () => ({ profilePercent: 40 }),
    });
    expect(await screen.findByRole("article", { name: "Number puzzles" })).toBeTruthy();
    const card = await screen.findByRole("article", { name: "Number puzzles" });
    expect(card.textContent).not.toMatch(/Tutor time|40/);
    expect(document.querySelector(".nt-quota-bar")).toBeNull();
    // The ring of the frame's top right asks it, not Home.
    expect(asked.filter((each) => each.startsWith("quota"))).toEqual([]);
  });
});

/** Six skills of one graph, one in each state and one not assessed. */
const SKILLS = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    halves: { title: "Halves", assessability: "verdict" },
    patterns: { title: "Patterns", assessability: "verdict", prerequisites: ["counting"] },
    rows: { title: "Sums of rows", assessability: "verdict", prerequisites: ["patterns"] },
    cycles: { title: "Days and cycles", assessability: "verdict" },
    words: { title: "Wording", assessability: "none" },
  },
};
const SKILL_TIERS = { counting: 1, halves: 1, patterns: 2, rows: 3, cycles: 1, words: 1 };
/** Counting mastered, Halves due for review, Patterns practised, the rest not begun. */
const STATED: MessageInitShape<typeof GetSkillMapResponseSchema> = {
  packageDigest: D1,
  skills: [
    { skill: "counting", evidenceCount: 4, masteryBand: "b1" },
    { skill: "halves", evidenceCount: 3, masteryBand: "b1", reviewDue: true },
    { skill: "patterns", evidenceCount: 2 },
    { skill: "rows" },
    { skill: "cycles" },
  ],
};
const ALL_STATES =
  "All the skills: Mastered: 1, Time to review: 1, In progress: 1, Ready to start: 1, Locked: 1, Not assessed: 1";

describe("the states of the skills", () => {
  it("are on a card connected as its map has them, by the learner's action, on Home and on Subjects", async () => {
    const setup = {
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      catalog: [{ moduleId: PHYSICS, packageDigest: D2 }],
      tiers: { [D1]: SKILL_TIERS },
      graphs: { [D1]: SKILLS },
      maps: { [MATH]: STATED },
    };
    const { asked, unmount } = await renderSubjects(setup);
    const math = await card("Number puzzles");
    // On Home the squares are the button of their legend.
    const dots = await math.findByRole("button", { name: ALL_STATES });
    // A cell for each skill in the colour of its state, by tier: Counting, Halves, Days and
    // cycles and Wording; Patterns; Sums of rows.
    const squares = [...dots.querySelectorAll("i")] as HTMLElement[];
    expect(squares.map((square) => square.dataset.state)).toEqual([
      "mastered",
      "time-to-review",
      "ready-to-start",
      "not-assessed",
      "in-progress",
      "locked",
    ]);
    expect(getComputedStyle(squares[0] as HTMLElement).backgroundColor).toBe("rgb(48, 161, 78)");
    expect([...dots.querySelectorAll(".nt-cells-name")].map((n) => n.textContent)).toEqual([
      "Tier 12/3",
      "Tier 20/1",
      "Tier 30/1",
    ]);
    expect(math.getByText("Adaptive")).toBeVisible();
    expect(math.getByText("2 of 5 mastered")).toBeVisible();
    expect(asked).toContain(`map ${MATH} 1`);
    unmount();
    // On Subjects the same squares, with the counts beside how many are mastered; none on a card
    // of the catalog, whose module is not the learner's.
    const subjects = await renderSubjects({ ...setup, page: "subjects" });
    const mine = await card("Number puzzles");
    expect(await mine.findByRole("img", { name: ALL_STATES })).toBeVisible();
    expect(mine.getByText("2 of 5 mastered · 1 in progress")).toBeVisible();
    // Its kind is the pill beside its title, as on Home, and no word of its line.
    expect(mine.getByRole("button", { name: "Adaptive: what it means" })).toBeVisible();
    expect(mine.queryByText(/· Adaptive/)).toBeNull();
    expect((await card("Физика")).queryByRole("img")).toBeNull();
    expect(subjects.asked).toContain(`map ${MATH} 1`);
    expect(subjects.asked.some((call) => call.startsWith(`map ${PHYSICS}`))).toBe(false);
  });

  it("are the ones the skill map draws on the same graph and answer", async () => {
    await import("@altnovatrail/skill-map");
    const { ModuleSkillMap } = await import("../skills/SkillMap.tsx");
    const map = {
      skillMap: create(GetSkillMapResponseSchema, STATED),
      graph: { view: SKILLS, skillTiers: SKILL_TIERS },
      manifest: JSON.parse(new TextDecoder().decode(MANIFESTS[D1]?.json)),
    } as Parameters<typeof ModuleSkillMap>[0]["map"];
    render(inLanguage(<ModuleSkillMap map={map} view="learner" headingLevel="2" />));
    const element = document.querySelector("novatrail-skill-map");
    const words = {
      Mastered: 0,
      "Time to review": 0,
      "In progress": 0,
      "Ready to start": 0,
      Locked: 0,
      "Not assessed": 0,
    };
    await waitFor(() => {
      const tiles = [...(element?.shadowRoot?.querySelectorAll("button[aria-expanded]") ?? [])];
      expect(tiles).toHaveLength(6);
      for (const word of Object.keys(words) as (keyof typeof words)[]) {
        words[word] = tiles.filter((tile) => tile.textContent?.includes(word)).length;
      }
    });
    // "Time to review" is no part of "Mastered", nor any word of another: each tile has one.
    expect(words).toEqual({
      Mastered: 1,
      "Time to review": 1,
      "In progress": 1,
      "Ready to start": 1,
      Locked: 1,
      "Not assessed": 1,
    });
  });

  it("are the mark of a skill not assessed for a module whose skills have no verdict, with no strip below", async () => {
    await renderSubjects(
      {
        connected: [{ moduleId: MATH, packageDigest: D1 }],
        tiers: { [D1]: { a: 1, b: 1 } },
        graphs: {
          [D1]: {
            skills: {
              a: { title: "A", assessability: "none" },
              b: { title: "B", assessability: "none" },
            },
          },
        },
        maps: { [MATH]: { packageDigest: D1 } },
      },
      "ru",
    );
    const math = await card("Number puzzles");
    const dots = await math.findByRole("button", { name: /^Все навыки/ });
    expect(math.getByText("Язык объяснений: английский")).toBeVisible();
    const squares = [...dots.querySelectorAll("i")] as HTMLElement[];
    expect(squares.map((square) => square.dataset.state)).toEqual(["not-assessed", "not-assessed"]);
    expect(math.queryByText("Наставник выбирает")).toBeNull();
    expect(math.queryByText("Текущий навык")).toBeNull();
  });

  it("are nothing on the card of a module whose graph has no skill", async () => {
    const { asked } = await renderSubjects({
      connected: [{ moduleId: MATH, packageDigest: D1 }],
      tiers: { [D1]: {} },
      maps: { [MATH]: { packageDigest: D1 } },
    });
    const math = await card("Number puzzles");
    await waitFor(() => expect(asked).toContain(`map ${MATH} 1`));
    expect(math.queryByRole("button", { name: /^All the skills/ })).toBeNull();
    expect(math.queryByText("Not assessed")).toBeNull();
  });

  it("leave the card as it is when its map does not come, and lead to the module's map", async () => {
    const { asked } = await renderSubjects({ connected: [{ moduleId: MATH, packageDigest: D1 }] });
    const math = await card("Number puzzles");
    await waitFor(() => expect(asked).toContain(`map ${MATH} 1`));
    expect(math.queryByRole("button", { name: /^All the skills/ })).toBeNull();
    const map = math.getByRole("button", { name: "Skill map" });
    expect(map).toHaveAccessibleDescription("Number puzzles");
    await userEvent.click(map);
    expect(window.location.hash).toBe(`#/skill-map/${encodeURIComponent(MATH)}`);
    window.location.hash = "";
  });
});

describe("the tile of a module's tasks", () => {
  const setup = {
    connected: [{ moduleId: MATH, packageDigest: D1 }],
    tiers: { [D1]: SKILL_TIERS },
    graphs: { [D1]: SKILLS },
    maps: { [MATH]: STATED },
  };

  /** The card of number puzzles once its squares are drawn, and the tile of its tasks. */
  async function tasksOf() {
    const math = await card("Number puzzles");
    await math.findByRole("button", { name: ALL_STATES });
    return { math, tasks: within(math.getByRole("region", { name: "Tasks" })) };
  }

  it("makes a skill chosen the module's task skill, and gives the choice back to the tutor", async () => {
    const { asked } = await renderSubjects(setup);
    const { tasks } = await tasksOf();
    expect(tasks.getByText(/^The tutor picks the skill/)).toBeVisible();
    await userEvent.click(
      tasks.getByRole("button", { description: "Choose which tasks to solve" }),
    );
    const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
    // Patterns, practised, among the skills suggested; Sums of rows locked.
    expect(
      pick.getByRole("button", { name: "Sums of rows, locked until the skills it builds on" }),
    ).toBeDisabled();
    await userEvent.click(pick.getAllByRole("button", { name: "Patterns" })[0] as HTMLElement);
    await waitFor(() => expect(asked).toContain(`skill ${MATH} ${MATH}/skill/patterns`));
    expect(await tasks.findByText("Tasks · your skill")).toBeVisible();
    expect(tasks.getByText(/^Patterns/)).toBeVisible();
    await userEvent.click(
      tasks.getByRole("button", { description: "Choose which tasks to solve" }),
    );
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: /The tutor chooses/ }),
    );
    await waitFor(() => expect(asked).toContain(`skill ${MATH} `));
    expect(await tasks.findByText(/^The tutor picks the skill/)).toBeVisible();
  });

  it("says on its card a choice of the skill refused", async () => {
    await renderSubjects({
      ...setup,
      setSkill: () => {
        throw new ConnectError("down", Code.Unavailable);
      },
    });
    const { math, tasks } = await tasksOf();
    await userEvent.click(
      tasks.getByRole("button", { description: "Choose which tasks to solve" }),
    );
    const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
    await userEvent.click(pick.getAllByRole("button", { name: "Patterns" })[0] as HTMLElement);
    expect(await math.findByRole("alert")).toHaveTextContent("No connection");
  });

  it("asks the engine among the module's tasks on Solve, and says when it gives nothing", async () => {
    const choose = vi.fn();
    await renderSubjects({ ...setup, choose });
    const { math, tasks } = await tasksOf();
    await userEvent.click(
      tasks.getByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    await waitFor(() => expect(choose).toHaveBeenCalledWith(MATH));
    expect(await math.findByText("There is nothing more to offer for now")).toBeVisible();
  });

  it("closes the task in progress of another skill once one is chosen, and goes on with one of the skill", async () => {
    const choose = vi.fn();
    const { asked } = await renderSubjects({
      ...setup,
      attempt: "a1",
      openIn: D1,
      openSkills: ["counting"],
      choose,
    });
    const { math, tasks } = await tasksOf();
    await userEvent.click(
      tasks.getByRole("button", { description: "Choose which tasks to solve" }),
    );
    const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
    await userEvent.click(pick.getAllByRole("button", { name: "Patterns" })[0] as HTMLElement);
    expect(await tasks.findByText("Tasks · your skill")).toBeVisible();
    await waitFor(() => expect(asked).toContain("attempt a1"));
    // The module of the attempt is read from its manifest: a frame or two after its answer.
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    await userEvent.click(
      tasks.getByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    // ChooseNext closes the attempt open and gives a task on the skill chosen.
    await waitFor(() => expect(choose).toHaveBeenCalledWith(MATH));
    expect(await math.findByText("There is nothing more to offer for now")).toBeVisible();
    expect(window.location.hash).not.toBe("#/task");
    cleanup();

    const again = vi.fn();
    const held = await renderSubjects({
      ...setup,
      connected: [{ moduleId: MATH, packageDigest: D1, taskSkill: `${MATH}/skill/patterns` }],
      attempt: "a1",
      openIn: D1,
      openSkills: ["counting", "patterns"],
      choose: again,
    });
    const same = (await tasksOf()).tasks;
    await waitFor(() => expect(held.asked).toContain("attempt a1"));
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    try {
      await userEvent.click(
        same.getByRole("button", { name: "Solve", description: "Number puzzles" }),
      );
      await waitFor(() => expect(window.location.hash).toBe("#/task"));
    } finally {
      window.location.hash = "";
    }
    expect(again).not.toHaveBeenCalled();
  });

  it("waits on Solve for a skill just chosen, so that the task in progress of another is not gone on with", async () => {
    let kept = () => {};
    const choose = vi.fn();
    const { asked } = await renderSubjects({
      ...setup,
      attempt: "a1",
      openIn: D1,
      openSkills: ["counting"],
      choose,
      setSkill: () =>
        new Promise<void>((settle) => {
          kept = settle;
        }),
    });
    const { tasks } = await tasksOf();
    await userEvent.click(
      tasks.getByRole("button", { description: "Choose which tasks to solve" }),
    );
    const pick = within(screen.getByRole("dialog", { name: "Which tasks to solve?" }));
    await userEvent.click(pick.getAllByRole("button", { name: "Patterns" })[0] as HTMLElement);
    await waitFor(() => expect(asked).toContain(`skill ${MATH} ${MATH}/skill/patterns`));
    await userEvent.click(
      tasks.getByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
    expect(choose).not.toHaveBeenCalled();
    expect(window.location.hash).not.toBe("#/task");
    kept();
    await waitFor(() => expect(choose).toHaveBeenCalledWith(MATH));
    expect(window.location.hash).not.toBe("#/task");
  });

  it("says on its card a choice that failed", async () => {
    await renderSubjects({
      ...setup,
      choose: () => {
        throw new ConnectError("down", Code.Unavailable);
      },
    });
    const { math, tasks } = await tasksOf();
    await userEvent.click(
      tasks.getByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    expect(await math.findByRole("alert")).toHaveTextContent("No connection");
  });

  it("goes to the module's page of the sheet for a module solved on it", async () => {
    await renderSubjects({ connected: [{ moduleId: MATH, packageDigest: D1, onSheet: true }] });
    const math = await card("Number puzzles");
    await userEvent.click(
      await math.findByRole("button", { name: "Solve", description: "Number puzzles" }),
    );
    expect(window.location.hash).toContain("paper");
    window.location.hash = "";
  });
});

describe("the foot of Home and the task from paper", () => {
  it("has no legend of the marks below the modules, nor its button on a phone: each card's squares open their own", async () => {
    for (const [width, height] of [
      [1194, 834],
      [390, 844],
    ] as const) {
      await page.viewport(width, height);
      const { unmount } = await renderSubjects({
        connected: [{ moduleId: MATH, packageDigest: D1 }],
      });
      await card("Number puzzles");
      expect(screen.queryByRole("region", { name: "What the marks mean" })).toBeNull();
      expect(screen.queryByRole("button", { name: "What the marks mean" })).toBeNull();
      expect(screen.queryByText("Not assessed")).toBeNull();
      unmount();
    }
    await page.viewport(1194, 834);
  });

  it("opens the camera of a new page from Tasks from my paper, whose words are never selected", async () => {
    await renderSubjects({}, "ru");
    const region = await screen.findByRole("region", { name: "Задачи с моей бумаги" });
    const paper = within(region);
    const sub = paper.getByText("Сфотографируйте страницу и решайте её задачи");
    expect(sub).toBeVisible();
    expect(getComputedStyle(region).userSelect).toBe("none");
    await userEvent.tripleClick(sub);
    expect(document.getSelection()?.toString()).toBe("");
    const button = paper.getByRole("button", { name: "Открыть камеру" });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(window.location.hash).toBe("#/paper");
    window.location.hash = "";
  });

  it("takes a picture of the device's from a file to the page to pick from, and says one it can't read", async () => {
    await renderSubjects({});
    const paper = within(await screen.findByRole("region", { name: "Tasks from my paper" }));
    expect(paper.getByText("Take a photo of a page and solve its tasks")).toBeVisible();
    expect(paper.getByRole("button", { name: "From a file" })).toBeEnabled();
    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"]',
    ) as HTMLInputElement;
    await userEvent.upload(input, new File(["not a picture"], "page.png", { type: "image/png" }));
    expect((await paper.findByRole("alert")).textContent).toMatch(/^This picture can.t be read/);
    const canvas = new OffscreenCanvas(8, 8);
    canvas.getContext("2d")?.fillRect(0, 0, 8, 8);
    const png = await canvas.convertToBlob({ type: "image/png" });
    await userEvent.upload(input, new File([png], "page.png", { type: "image/png" }));
    await waitFor(() => expect(window.location.hash).toBe("#/paper"));
    expect(paper.queryByRole("alert")).toBeNull();
    window.location.hash = "";
  });
});

describe("Subjects while its lists are read", () => {
  it("names a module's languages on its card, and says by a globe where none is the screen's", () => {
    const card = (moduleId: string, explanation: string, translations: string[]): ModuleCard => ({
      moduleId,
      digest: D1,
      title: moduleId,
      language: explanation,
      languages: { explanation, translations },
      about: {
        subject: "mathematics",
        ageCategories: ["under_13"],
        grades: [1],
        version: "1.0.0",
        authors: [],
        license: "Apache-2.0",
      },
    });
    render(
      inLanguage(
        <CatalogScreen
          connected={[]}
          catalog={[card("m/both", "ru", ["en"]), card("m/russian", "ru", [])]}
          onConnect={() => {}}
        />,
      ),
    );
    expect(screen.getByText("Mathematics · Grade 1 · Russian, English")).toBeTruthy();
    const notes = document.querySelectorAll(".nt-lang-note");
    expect([...notes].map((note) => note.textContent)).toEqual([
      "Explanation language: Russian · no English translation",
    ]);
    expect(notes[0]?.querySelector("svg")).not.toBeNull();
  });

  it("says that the catalog has nothing else once its modules are connected, as a new profile's are", async () => {
    const setup = { page: "subjects" as const, catalog: [{ moduleId: MATH, packageDigest: D1 }] };
    await renderSubjects({ ...setup, connected: [{ moduleId: MATH, packageDigest: D1 }] });
    expect(
      await screen.findByText("The catalog has nothing else for this profile yet"),
    ).toBeVisible();
    cleanup();
    await renderSubjects({ ...setup, catalog: [] });
    expect(
      await screen.findByText("The catalog has no modules for this profile yet"),
    ).toBeVisible();
  });

  it("stands with the shapes of the cards and of the count under their headings", () => {
    const screenOf = (lists: { connected?: []; catalog?: [] }) =>
      inLanguage(
        <CatalogScreen connected={lists.connected} catalog={lists.catalog} onConnect={() => {}} />,
      );
    const { rerender } = render(screenOf({}));
    expect(screen.getByRole("heading", { level: 1, name: "Subjects" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "More on this server" })).toBeTruthy();
    expect(screen.getAllByRole("status").filter((s) => s.textContent === "Loading")).toHaveLength(
      2,
    );
    expectLoading(document, 14);
    rerender(screenOf({ connected: [], catalog: [] }));
    expect(screen.getByRole("heading", { level: 2, name: "Connected · 0" })).toBeTruthy();
    expectLoaded(document);
  });
});

describe("a course", () => {
  const grades = (catalog: string[]) =>
    catalog.map((digest) => ({
      moduleId: GRADES[[G1, G2, G3].indexOf(digest)] as string,
      packageDigest: digest,
    }));

  it("is one card on Home for its grades connected: the profile's grade, then the one chosen, kept on the device", async () => {
    const { device } = memoryDevice();
    const setup: Setup = {
      device,
      grade: 3,
      connected: [...grades([G1, G3]), { moduleId: MATH, packageDigest: D1 }],
      catalog: grades([G2]),
      courses: [COURSE],
    };
    const first = await renderSubjects(setup);
    const course = await card("Olympiad Maths");
    // The course comes first, and its grades have no card of their own.
    const titles = () =>
      screen.getAllByRole("article").map((article) => article.getAttribute("aria-labelledby"));
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Olympiad Maths",
      "Number puzzles",
    ]);
    expect(titles()).toHaveLength(2);
    await userEvent.click(course.getByRole("button", { name: "Grade 3: choose the grade" }));
    const list = await screen.findByRole("dialog", { name: "Grades of Olympiad Maths" });
    expect(within(list).getByRole("button", { name: /^Grade 3/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const two = within(list).getByRole("button", {
      name: /Grade 2.*Not connected/,
      description: "Connect grades in Subjects",
    });
    expect(two).toBeVisible();
    // A grade not connected is signed by the icon of its module, which the catalog gives.
    expect(two.querySelector(".nt-grade-num[data-icon] svg")).not.toBeNull();
    expect(
      within(list)
        .getByRole("button", { name: /^Grade 1/ })
        .querySelector("svg"),
    ).toBeNull();
    await userEvent.click(within(list).getByRole("button", { name: /^Grade 1/ }));
    expect(await course.findByRole("button", { name: "Grade 1: choose the grade" })).toBeVisible();
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.courseGrades()).toEqual(
        new Map([[COURSE_ID, 1]]),
      ),
    );
    // Nothing of the choice goes to api.
    expect(first.asked.filter((call) => !/^(map|lessons) /.test(call))).toEqual([
      "list p1",
      "catalog p1",
      "courses p1",
    ]);
    first.unmount();

    // Home again on the same device: the grade chosen, not the profile's.
    await renderSubjects(setup);
    expect(
      await (await card("Olympiad Maths")).findByRole("button", {
        name: "Grade 1: choose the grade",
      }),
    ).toBeVisible();
  });

  it("stands among other courses by its title, on Home and on Subjects, and solves its grade by Solve", async () => {
    const choose = vi.fn();
    const physics = {
      ...COURSE,
      courseId: "novatrail/physics-course",
      title: "A physics course",
      grades: [{ grade: 7, moduleId: PHYSICS }],
    };
    const setup: Setup = {
      connected: [...grades([G1]), { moduleId: PHYSICS, packageDigest: D2 }],
      courses: [COURSE, physics],
      choose,
    };
    const titles = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    const home = await renderSubjects(setup);
    const course = await card("Olympiad Maths");
    await card("A physics course");
    expect(titles()).toEqual(["A physics course", "Olympiad Maths"]);
    await userEvent.click(await course.findByRole("button", { name: "Solve" }));
    await waitFor(() => expect(choose).toHaveBeenCalledWith(GRADES[0]));
    home.unmount();

    await renderSubjects({ ...setup, page: "subjects", catalog: grades([G1, G2, G3]) });
    await card("Olympiad Maths");
    await card("A physics course");
    expect(titles().indexOf("A physics course")).toBeLessThan(titles().indexOf("Olympiad Maths"));
  });

  it("leads from a grade not connected on Home to that grade's Connect in Subjects, the once", async () => {
    openConnect(GRADES[2]);
    expect(window.location.hash).toBe("#/subjects");
    const setup: Setup = {
      page: "subjects",
      connected: grades([G1]),
      catalog: grades([G1, G2, G3]),
      courses: [COURSE],
    };
    await renderSubjects(setup);
    const course = within(await screen.findByRole("article", { name: "Olympiad Maths" }));
    const third = within(course.getAllByRole("listitem")[2] as HTMLElement);
    const connect = third.getByRole("button", { name: "Connect" });
    await vi.waitFor(() => expect(connect).toHaveFocus());
    await expect(connect).toBeInViewport();
    // Subjects opened later begins where it always does.
    cleanup();
    await renderSubjects(setup);
    await screen.findByRole("article", { name: "Olympiad Maths" });
    expect(document.activeElement).not.toHaveAttribute("data-module");
  });

  it("forgets the grade chosen on Home once Subjects is left before its lists came", async () => {
    window.location.hash = "";
    openConnect(GRADES[2]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const gone = new Promise((resolve) =>
      window.addEventListener("hashchange", resolve, { once: true }),
    );
    window.location.hash = "#/";
    await gone;
    window.location.hash = "#/subjects";
    expect(connectAsked()).toBeUndefined();
  });

  it("says on a module's card what it teaches, in the language of its texts", async () => {
    await renderSubjects({
      page: "subjects",
      catalog: [
        { moduleId: GRADES[1], packageDigest: G2 },
        { moduleId: MATH, packageDigest: D1 },
      ],
    });
    const tagged = await card("Olympiad Maths, grade 2");
    expect(tagged.getByText("Even and odd, and simple logic")).toHaveAttribute("lang", "en");
    await card("Number puzzles");
    expect(document.querySelectorAll(".nt-catalog-tag")).toHaveLength(1);
  });

  it("is one card on Subjects, a tile a grade, which connects a grade at once and disconnects one", async () => {
    const { asked } = await renderSubjects({
      page: "subjects",
      connected: grades([G1]),
      catalog: [...grades([G1, G2, G3]), { moduleId: MATH, packageDigest: D1 }],
      courses: [COURSE],
      tiers: { [G2]: { a: 1 } },
      graphs: { [G2]: { skills: { a: { title: "Counting", assessability: "verdict" } } } },
    });
    const mine = within(await screen.findByRole("region", { name: "Connected · 1" }));
    const course = within(await mine.findByRole("article", { name: "Olympiad Maths" }));
    expect(course.getByText("Mathematics · Grades 1–3 · 1 of 3 connected")).toBeVisible();
    expect(course.getByText("Tasks of olympiads, a module a grade.")).toHaveAttribute("lang", "en");
    expect(course.getByRole("button", { name: /^Evolving/ })).toBeVisible();
    // The grades are tiles of the course, not cards of the catalog.
    const more = within(screen.getByRole("region", { name: "More on this server" }));
    expect(more.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Number puzzles",
    ]);
    const tiles = course.getAllByRole("listitem");
    expect(tiles.map((tile) => tile.querySelector(".nt-grade-name")?.textContent)).toEqual([
      "Grade 1",
      "Grade 2",
      "Grade 3",
    ]);
    expect(within(tiles[0] as HTMLElement).getByText("Connected")).toBeVisible();
    // A tile says its skills and its module's tagline, in its language, and no version.
    const tile = within(tiles[1] as HTMLElement);
    expect(await tile.findByText("1 skill")).toBeVisible();
    expect(tile.getByText("Even and odd, and simple logic")).toHaveAttribute("lang", "en");
    expect(course.queryByText(/Version/)).toBeNull();
    // Each grade has its skill map, a grade not connected too.
    const map = tile.getByRole("button", { name: "Skill map" });
    expect(map).toHaveAccessibleDescription("Grade 2");
    await userEvent.click(map);
    expect(window.location.hash).toBe(`#/skill-map/${encodeURIComponent(GRADES[1])}`);
    window.location.hash = "";

    // About the course: the course's page over Subjects — its ID, version, grades and language, no
    // authors, and its grades with no Connect —; a grade's page from it goes back to it, and it to Subjects, the
    // focus back on the link that opened each.
    const toCourse = course.getByRole("button", { name: "About the course" });
    await userEvent.click(toCourse);
    expect(window.location.hash).toBe(`#/subjects/${encodeURIComponent(COURSE_ID)}`);
    let coursePage = within(await screen.findByRole("region", { name: "Olympiad Maths" }));
    const heading = coursePage.getByRole("heading", { level: 1, name: "Olympiad Maths" });
    await vi.waitFor(() => expect(document.activeElement).toBe(heading));
    expect(coursePage.getByText("1 of 3 grades connected")).toBeVisible();
    const info = within(coursePage.getByRole("region", { name: "Information" }));
    for (const fact of [COURSE_ID, "1.0.0", "Grades 1–3", "English"]) {
      expect(info.getByText(fact)).toBeVisible();
    }
    expect(info.queryByText("Authors")).toBeNull();
    const onPage = within(coursePage.getByRole("region", { name: "Grades · 3" }));
    // The page tells of the course: its grades are connected in Subjects or on their own pages.
    expect(onPage.getAllByRole("listitem")).toHaveLength(3);
    expect(onPage.queryByRole("button", { name: "Connect" })).toBeNull();
    await userEvent.click(
      onPage.getAllByRole("button", { name: "About the module" })[1] as HTMLElement,
    );
    const gradePage = within(
      await screen.findByRole("region", { name: "Olympiad Maths, grade 2" }),
    );
    await userEvent.click(gradePage.getByRole("button", { name: "Olympiad Maths" }));
    coursePage = within(await screen.findByRole("region", { name: "Olympiad Maths" }));
    expect(window.location.hash).toBe(`#/subjects/${encodeURIComponent(COURSE_ID)}`);
    await vi.waitFor(() =>
      expect(document.activeElement).toHaveAttribute("data-module", GRADES[1]),
    );
    await userEvent.click(coursePage.getByRole("button", { name: "Subjects" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("region", { name: "Olympiad Maths" })).toBeNull(),
    );
    await vi.waitFor(() => expect(document.activeElement).toBe(toCourse));

    // Connect connects the grade at once, with no step between.
    const connect = course.getByRole("button", { name: "Connect", description: "Grade 2" });
    await userEvent.click(connect);
    expect(screen.queryByRole("dialog")).toBeNull();
    await vi.waitFor(() => expect(asked).toContain(`connect ${GRADES[1]}`));
    // The course is still one of the connected, and the focus is on the grade's About the module.
    expect(await screen.findByText("Mathematics · Grades 1–3 · 2 of 3 connected")).toBeVisible();
    expect(screen.getByRole("region", { name: "Connected · 1" })).toBeTruthy();
    const second = course.getAllByRole("listitem")[1] as HTMLElement;
    const toPage = within(second).getByRole("button", { name: "About the module" });
    expect(toPage).toHaveAccessibleDescription("Grade 2");
    await vi.waitFor(() => expect(document.activeElement).toBe(toPage));

    await userEvent.click(toPage);
    const page = within(await screen.findByRole("region", { name: "Olympiad Maths, grade 2" }));
    await userEvent.click(await page.findByRole("button", { name: "Disconnect the module" }));
    await vi.waitFor(() => expect(asked).toContain(`disconnect ${GRADES[1]}`));
    const again = await course.findByRole("button", { name: "Connect", description: "Grade 2" });
    await vi.waitFor(() => expect(document.activeElement).toBe(again));
  });

  it("explains its kind on Subjects in a pop-over on hover, as on Home", async () => {
    await renderSubjects({
      page: "subjects",
      connected: grades([G1]),
      catalog: grades([G1, G2]),
      courses: [COURSE],
      tiers: { [G1]: { a: 1 } },
      graphs: { [G1]: { skills: { a: { title: "Counting", assessability: "verdict" } } } },
    });
    const course = within(await screen.findByRole("article", { name: "Olympiad Maths" }));
    const adaptive = await course.findByRole("button", { name: "Adaptive: what it means" });
    await userEvent.hover(adaptive);
    const shown = await screen.findByRole("dialog", { name: "Adaptive" });
    expect(within(shown).getByText("The module adapts to the learner")).toBeVisible();
  });

  it("stands among the others on Subjects with no grade connected, and is no card on Home", async () => {
    // api gives the grades whose module is in the catalog.
    const two = { ...COURSE, grades: COURSE.grades.slice(0, 2) };
    await renderSubjects({ page: "subjects", catalog: grades([G1, G2]), courses: [two] });
    expect(await screen.findByText("No subjects are connected yet")).toBeVisible();
    const more = within(screen.getByRole("region", { name: "More on this server" }));
    expect(
      within(await more.findByRole("article", { name: "Olympiad Maths" })).getByText(
        "Mathematics · Grades 1–2 · 0 of 2 connected",
      ),
    ).toBeVisible();
  });

  it("leaves each module its own card where ListCourses refuses", async () => {
    await renderSubjects({
      connected: [...grades([G1]), { moduleId: MATH, packageDigest: D1 }],
      courses: [COURSE],
      noCourses: true,
    });
    expect(await screen.findByRole("article", { name: "Olympiad Maths, grade 1" })).toBeVisible();
    expect(screen.getByRole("article", { name: "Number puzzles" })).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says that the name of a grade's module did not come", async () => {
    const two = { ...COURSE, grades: COURSE.grades.slice(0, 2) };
    await renderSubjects({
      page: "subjects",
      catalog: grades([G1, G2]),
      courses: [two],
      manifest: (digest) => {
        if (digest === G2) throw new ConnectError("down", Code.Unavailable);
      },
    });
    expect(await screen.findByRole("article", { name: "Olympiad Maths" })).toBeVisible();
    expect(screen.getByText("The names of some modules didn't come")).toBeVisible();
  });

  it("is no card on Home with no grade connected", async () => {
    await renderSubjects({ device: memoryDevice().device, courses: [COURSE] });
    expect(await screen.findByText("No subjects are connected yet")).toBeVisible();
    expect(screen.queryByRole("article", { name: "Olympiad Maths" })).toBeNull();
  });
});
