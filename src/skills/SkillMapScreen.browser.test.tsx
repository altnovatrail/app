// The skill map in the browser: the element of skill-map in JSX, a route of no module going
// to Subjects, a module's map with the learner's view in the learner's language, Practise — taken at
// once by the cover of a task's opening, its window after 0.3 s — to
// SetTaskSkill with the skill, ChooseNext among the module's tasks and what the engine gives, the
// attempt open closed at once, nothing to give, the modules that teach an anchor skill whose
// holding is unknown with Connect, a module with no skill graph and a refusal, and the examples
// of a skill on its card, with their pictures — with api on connect-es's router, the open views on
// the device's memory and the files of the device part by the test's own fetch.
import "@altnovatrail/skill-map";
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  ChoiceKind,
  RefusalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type ChooseNextRequest,
  LearningService,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import {
  type ConnectedModuleSchema,
  type CourseSchema,
  ModuleService,
} from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import {
  type GetSkillExamplesResponseSchema,
  PackageService,
} from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  AnchorSkillHolding,
  type GetSkillMapRequest,
  type GetSkillMapResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { NovatrailSkillMap, SkillChooseEvent } from "@altnovatrail/skill-map";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { SKILL_MAP, SUBJECTS } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { en } from "../i18n/en.ts";
import { dateTimeFormat } from "../i18n/intl.ts";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider, useAttempt } from "../task/AttemptContext.tsx";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { expectLoaded, expectLoading, held } from "../test/loading.ts";
import "../theme/theme.css";
import { localSkill } from "./SkillMap.tsx";
import { moduleMapRoute, SkillMapRoute } from "./SkillMapScreen.tsx";

const SHARES = "example/fair-shares";
const TABLES = "novatrail/tables";
const GONE = "novatrail/gone";
const D1 = `sha256:${"1".repeat(64)}`;
const D2 = `sha256:${"2".repeat(64)}`;
const D3 = `sha256:${"3".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

function manifest(id: string, title: string, explanation = "en") {
  return { module_format_version: "0.6", id, version: "1.0.0", title, languages: { explanation } };
}

/**
 * Two skills of tier 1, one of them on an anchor skill of the shared taxonomy, the other with its
 * area of the cognitive map, as a graph's open view may give it.
 */
const GRAPH = {
  skills: {
    counting: { title: "Counting", assessability: "verdict", area: "logic" },
    halves: {
      title: "Halves",
      assessability: "verdict",
      prerequisites: ["core.multiplication-table"],
    },
  },
};
const TIERS = { counting: 1, halves: 1 };

const MANIFESTS: Readonly<Record<string, ReturnType<typeof manifest>>> = {
  [D1]: manifest(SHARES, "Fair shares"),
  [D2]: manifest(TABLES, "Таблица умножения", "ru"),
  [D3]: manifest("example/no-graph", "No graph"),
};

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

type SkillMap = MessageInitShape<typeof GetSkillMapResponseSchema>;

/** The anchor skill of the graph unknown, taught by a module of the catalog and one gone from it. */
const UNKNOWN: SkillMap = {
  packageDigest: D1,
  anchorSkills: [
    {
      anchorSkill: "core.multiplication-table",
      holding: AnchorSkillHolding.UNKNOWN,
      teachingModules: [TABLES, GONE],
    },
  ],
};

interface Setup {
  readonly connected?: MessageInitShape<typeof ConnectedModuleSchema>[];
  /** Each answer of GetSkillMap in turn, the last for the rest; throwing makes it fail. */
  readonly maps?: (() => SkillMap)[];
  /** What Practise gives. */
  readonly choice?: () =>
    | { kind: ChoiceKind; choiceId?: string }
    | Promise<{ kind: ChoiceKind; choiceId?: string }>;
  /** The attempt the learner has open outside a lesson. */
  readonly attempt?: string;
  readonly connect?: () => void | Promise<void>;
  /** What ListCatalog gives, in place of the multiplication table alone. */
  readonly catalog?: { moduleId: string; packageDigest: string }[];
  /** What ListCourses gives; none by default. */
  readonly courses?: MessageInitShape<typeof CourseSchema>[];
  /** ListCourses refuses, as an api without it would. */
  readonly noCourses?: true;
  /** What GetSkillExamples gives; none by default, and throwing makes it fail. */
  readonly skillExamples?: () => MessageInitShape<typeof GetSkillExamplesResponseSchema>;
  /** The answer to a file of the device part, by its address; 404 by default. */
  readonly file?: (url: string) => Promise<Response>;
  /** What GetSkillMap, ListConnectedModules and ListCatalog answer only once each is given. */
  readonly held?: {
    readonly map?: Promise<void>;
    readonly list?: Promise<void>;
    readonly catalog?: Promise<void>;
    readonly examples?: Promise<void>;
  };
}

/** The attempt open, as the task screen would take it. */
function Probe() {
  return <p data-testid="probe">{`attempt ${useAttempt()?.attemptId ?? "none"}`}</p>;
}

async function renderMap(
  route: { screen: string; parts: readonly string[] },
  setup: Setup = {},
  language: "en" | "ru" = "en",
) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  if (setup.attempt !== undefined) {
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({
      attemptId: setup.attempt,
      digest: D1,
      task: {
        id: "t",
        statement: [{ text: "A." }],
        canvas: { kind: "handwriting_sheet" },
        items: [{ answer_slots: [{ binding: "choice", options: ["1", "2"] }] }],
      },
    });
  }
  const maps: GetSkillMapRequest[] = [];
  const chosen: ChooseNextRequest[] = [];
  const asked: string[] = [];
  const fetched: string[] = [];
  const answers = setup.maps ?? [() => ({ packageDigest: D1 })];
  const routes = (router: ConnectRouter) => {
    router.service(ProgressService, {
      async getSkillMap(request) {
        maps.push(request);
        await setup.held?.map;
        const answer = answers[Math.min(maps.length, answers.length) - 1];
        return answer?.() ?? {};
      },
    });
    router.service(ModuleService, {
      listConnectedModules: async () => {
        await setup.held?.list;
        return { modules: setup.connected ?? [] };
      },
      async listCatalog() {
        asked.push("catalog");
        await setup.held?.catalog;
        return { modules: setup.catalog ?? [{ moduleId: TABLES, packageDigest: D2 }] };
      },
      listCourses: () => {
        if (setup.noCourses) throw new ConnectError("unimplemented", Code.Unimplemented);
        return { courses: setup.courses ?? [] };
      },
      setTaskSkill(request) {
        asked.push(`skill ${request.moduleId} ${request.skill}`);
        return {};
      },
      async connectModule(request) {
        asked.push(`connect ${request.moduleId}`);
        await setup.connect?.();
        return { modules: [{ moduleId: request.moduleId, packageDigest: D2 }] };
      },
    });
    router.service(LearningService, {
      async chooseNext(request) {
        chosen.push(request);
        return { choice: (await setup.choice?.()) ?? { kind: ChoiceKind.NOTHING } };
      },
      beginAttempt: () => ({ attempt: { attemptId: "a9", packageDigest: D1 } }),
    });
    router.service(PackageService, {
      getManifest: (request) => ({ manifest: view(MANIFESTS[request.packageDigest]) }),
      getSkillGraph: (request) =>
        request.packageDigest === D1 ? { skillGraph: view(GRAPH), skillTiers: TIERS } : {},
      async getSkillExamples() {
        await setup.held?.examples;
        return setup.skillExamples?.() ?? {};
      },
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
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({
      api: "https://api.example.org",
      withdrawn: () => {},
      fetch: async (url) => {
        fetched.push(String(url));
        return (await setup.file?.(String(url))) ?? new Response(null, { status: 404 });
      },
    }),
  };
  const learner = create(ProfileSchema, {
    profileId: "p1",
    ...(setup.attempt === undefined ? {} : { openAttempt: { attemptId: setup.attempt } }),
  });
  render(
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <AttemptProvider learner={learner}>
            <LessonProvider learner={learner}>
              <TaskOpeningProvider>
                <SkillMapRoute route={route} profileId="p1" device={device} />
              </TaskOpeningProvider>
              <Probe />
            </LessonProvider>
          </AttemptProvider>
        </PackagesProvider>
      </ApiProvider>,
      language,
    ),
  );
  return { device, maps, chosen, asked, fetched };
}

/** The element on the screen, once it has drawn its map. */
async function drawn(): Promise<NovatrailSkillMap> {
  return vi.waitFor(() => {
    const element = document.querySelector("novatrail-skill-map");
    if (element?.shadowRoot?.querySelector("button.tile") == null) throw new Error("no map yet");
    return element;
  });
}

/** Opens the card of a skill on the map by its tile. */
function openCard(element: NovatrailSkillMap, title: string) {
  const root = element.shadowRoot as ShadowRoot;
  const tile = [...root.querySelectorAll<HTMLButtonElement>("button.tile")].find((button) =>
    button.textContent?.startsWith(title),
  );
  if (tile === undefined) throw new Error(`no tile ${title}`);
  tile.click();
}

/** Opens a skill on the map, and presses its Practise. */
async function practise(element: NovatrailSkillMap, title: string): Promise<HTMLButtonElement> {
  const root = element.shadowRoot as ShadowRoot;
  const tile = [...root.querySelectorAll<HTMLButtonElement>("button.tile")].find((button) =>
    button.textContent?.startsWith(title),
  );
  tile?.click();
  const button = await vi.waitFor(() => {
    const found = root.querySelector<HTMLButtonElement>("button.practise");
    if (found === null || !found.isConnected) throw new Error("no Practise yet");
    return found;
  });
  button.focus();
  button.click();
  return button;
}

afterEach(() => {
  window.location.hash = "";
});

describe("<novatrail-skill-map> in JSX", () => {
  it("is the registered element, with its data as properties and its view and language as attributes", () => {
    const ref = createRef<NovatrailSkillMap>();
    const tiers = { counting: 1 };
    render(
      <novatrail-skill-map ref={ref} view="learner" lang="ru" heading-level="2" tiers={tiers} />,
    );
    const element = ref.current;
    expect(element).toBeInstanceOf(
      customElements.get("novatrail-skill-map") as CustomElementConstructor,
    );
    expect(element?.tiers).toBe(tiers);
    expect(element?.hasAttribute("tiers")).toBe(false);
    expect(["view", "lang", "heading-level"].map((name) => element?.getAttribute(name))).toEqual([
      "learner",
      "ru",
      "2",
    ]);
  });

  it("hands the choice of a skill to the listener named in lower case", () => {
    const chose = vi.fn<(event: SkillChooseEvent) => void>();
    const ref = createRef<NovatrailSkillMap>();
    render(<novatrail-skill-map ref={ref} view="learner" lang="en" onskillchoose={chose} />);
    const detail = { skill: `${SHARES}/skill/counting` };
    ref.current?.dispatchEvent(new CustomEvent("skillchoose", { detail }));
    expect(chose.mock.calls[0]?.[0].detail).toEqual(detail);
  });

  it("takes no element without its view or language, nor a language the build has not", () => {
    // Never rendered: tsc checks them, and an unused directive would fail ci-lint.
    const none = () => (
      // @ts-expect-error -- lang is no option: the map would speak English on any screen.
      <novatrail-skill-map view="learner" />
    );
    const other = () => (
      // @ts-expect-error -- "child" is no view of the map.
      <novatrail-skill-map view="child" lang="en" />
    );
    const german = () => (
      // @ts-expect-error -- "de" is no language of the build.
      <novatrail-skill-map view="adult" lang="de" />
    );
    expect([typeof none, typeof other, typeof german]).toEqual([
      "function",
      "function",
      "function",
    ]);
  });
});

describe("a skill's examples on its card", () => {
  /** An example whose statement holds a picture that comes and one that does not. */
  const PICTURED = {
    id: "t1",
    statement: [
      { text: "Share the sweets. " },
      { picture: "sweets.png", alt: "Six sweets", width: 240, height: 80 },
      { picture: "gone.png", alt: "Two plates" },
      { text: " " },
      // A picture that only decorates, and a part with neither text nor picture.
      { picture: "deco.png" },
      {},
    ],
  };
  const PLAIN = { id: "t2", statement: [{ text: "Count to five." }] };
  const LOADING = {
    skill: `${SHARES}/skill/counting`,
    state: "loading",
    tasks: [
      {
        lang: "en",
        statement: [
          { text: "Share the sweets." },
          { picture: null, alt: "Six sweets", width: 240, height: 80 },
          { picture: null, alt: "Two plates" },
          { picture: null, alt: "" },
        ],
      },
      { lang: "en", statement: [{ text: "Count to five." }] },
    ],
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("knows a skill of the module by its full ID, and none of another's", () => {
    expect(localSkill(SHARES, `${SHARES}/skill/counting`)).toBe("counting");
    expect(localSkill(SHARES, `${TABLES}/skill/counting`)).toBeUndefined();
  });

  it("gives the examples of the skill opened, by its local ID: their text at once, each picture loading, then its blob: address", async () => {
    const picture = held();
    const made = vi.spyOn(URL, "createObjectURL");
    const revoked = vi.spyOn(URL, "revokeObjectURL");
    const { fetched } = await renderMap(moduleMapRoute(SHARES), {
      skillExamples: () => ({
        skills: {
          counting: { tasks: [view(PICTURED), view(PLAIN)] },
          halves: { tasks: [view(PLAIN)] },
        },
      }),
      file: async (url) => {
        if (!url.endsWith("/media/sweets.png")) return new Response(null, { status: 404 });
        await picture.given;
        return new Response(new Blob(["png"], { type: "image/png" }));
      },
    });
    const element = await drawn();
    expect(element.examples).toBeNull();
    openCard(element, "Counting");
    await vi.waitFor(() => expect(element.examples).toEqual(LOADING));
    // Another card opened meanwhile: its examples, with no picture, are ready at once, and the
    // pictures of the first make no address when they come.
    openCard(element, "Halves");
    await vi.waitFor(() =>
      expect(element.examples).toEqual({
        skill: `${SHARES}/skill/halves`,
        state: "ready",
        tasks: [{ lang: "en", statement: [{ text: "Count to five." }] }],
      }),
    );
    picture.give();
    await vi.waitFor(() => expect(fetched.filter((url) => url.endsWith(".png"))).toHaveLength(3));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(made).not.toHaveBeenCalled();
    expect(element.examples?.skill).toBe(`${SHARES}/skill/halves`);
    openCard(element, "Counting");
    await vi.waitFor(() =>
      expect(element.examples).toMatchObject({ skill: `${SHARES}/skill/counting`, state: "ready" }),
    );
    const parts = element.examples?.tasks[0]?.statement;
    const url = made.mock.results[0]?.value as string;
    expect(url).toMatch(/^blob:/);
    expect(parts).toEqual([
      { text: "Share the sweets." },
      { picture: url, alt: "Six sweets", width: 240, height: 80 },
      { picture: null, alt: "Two plates" },
      { picture: null, alt: "" },
    ]);
    expect(fetched).toContain(
      `https://api.example.org/packages/${D1.replace(":", "-")}/device/media/sweets.png`,
    );
    // The card of the skill before lets its addresses go.
    expect(revoked).not.toHaveBeenCalled();
    openCard(element, "Halves");
    await vi.waitFor(() => expect(element.examples?.skill).toBe(`${SHARES}/skill/halves`));
    expect(revoked).toHaveBeenCalledWith(url);
    // The same card told again keeps its sheet; a skill of another module, or a key every object
    // has, has none.
    const told = (skill: string) =>
      element.dispatchEvent(new CustomEvent("skillopen", { detail: { skill } }));
    const sheet = element.examples;
    told(`${SHARES}/skill/halves`);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(element.examples).toBe(sheet);
    told(`${TABLES}/skill/halves`);
    await vi.waitFor(() => expect(element.examples).toBeNull());
    told(`${SHARES}/skill/halves`);
    await vi.waitFor(() => expect(element.examples?.skill).toBe(`${SHARES}/skill/halves`));
    told(`${SHARES}/skill/constructor`);
    await vi.waitFor(() => expect(element.examples).toBeNull());
  });

  it("gives the examples on the map of a module not connected too", async () => {
    await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => {
          throw new ConnectError("not connected", Code.NotFound);
        },
      ],
      catalog: [{ moduleId: SHARES, packageDigest: D1 }],
      noCourses: true,
      skillExamples: () => ({ skills: { halves: { tasks: [view(PLAIN)] } } }),
    });
    const element = await drawn();
    expect(element.skillMap).toBeNull();
    openCard(element, "Halves");
    await vi.waitFor(() =>
      expect(element.examples).toEqual({
        skill: `${SHARES}/skill/halves`,
        state: "ready",
        tasks: [{ lang: "en", statement: [{ text: "Count to five." }] }],
      }),
    );
  });

  it("draws the map before the examples come, and gives them to a card opened meanwhile", async () => {
    const examples = held();
    await renderMap(moduleMapRoute(SHARES), {
      held: { examples: examples.given },
      skillExamples: () => ({ skills: { halves: { tasks: [view(PLAIN)] } } }),
    });
    const element = await drawn();
    openCard(element, "Halves");
    await vi.waitFor(() =>
      expect(element.shadowRoot?.querySelector("button.practise")).not.toBeNull(),
    );
    expect(element.examples).toBeNull();
    examples.give();
    await vi.waitFor(() =>
      expect(element.examples).toEqual({
        skill: `${SHARES}/skill/halves`,
        state: "ready",
        tasks: [{ lang: "en", statement: [{ text: "Count to five." }] }],
      }),
    );
  });

  it("draws the map without examples where they do not come, and gives none when a card opens", async () => {
    const { asked } = await renderMap(moduleMapRoute(SHARES), {
      skillExamples: () => {
        throw new ConnectError("down", Code.Unavailable);
      },
    });
    const element = await drawn();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    openCard(element, "Counting");
    await vi.waitFor(() =>
      expect(element.shadowRoot?.querySelector("button.practise")).not.toBeNull(),
    );
    expect(element.examples).toBeNull();
    expect(asked).toEqual([]);
  });
});

describe("a route of no module", () => {
  it("goes to Subjects in place of itself, alone or with more parts than a module", async () => {
    window.location.hash = "#/skill-map";
    await renderMap(SKILL_MAP);
    await waitFor(() => expect(window.location.hash).toBe(`#/${SUBJECTS.screen}`));
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    window.location.hash = "#/skill-map/a/b";
    await renderMap({ ...SKILL_MAP, parts: ["a", "b"] });
    await waitFor(() => expect(window.location.hash).toBe(`#/${SUBJECTS.screen}`));
  });
});

describe("a module's map", () => {
  it("stands in the frame named by the module, under the heading, with Subjects back above it and the module beside it", async () => {
    await renderMap(moduleMapRoute(SHARES));
    await drawn();
    const frame = screen.getByRole("region", { name: "Skill map: Fair shares" });
    expect(frame).toContainElement(document.querySelector("novatrail-skill-map"));
    const heading = screen.getByRole("heading", { level: 1, name: "Skill map" });
    expect(heading.closest(".nt-screen-title")).toContainElement(
      screen.getByRole("button", { name: "Module: Fair shares" }),
    );
    expect(frame).not.toContainElement(heading);
    await userEvent.click(screen.getByRole("button", { name: "Subjects" }));
    expect(window.location.hash).toBe(`#/${SUBJECTS.screen}`);
  });

  it("gives the element the learner's view in the learner's language, by the learner's action", async () => {
    const { maps } = await renderMap(moduleMapRoute(SHARES), {}, "ru");
    const element = await drawn();
    expect(element.getAttribute("view")).toBe("learner");
    expect(element.getAttribute("lang")).toBe("ru");
    expect(element.getAttribute("heading-level")).toBe("2");
    expect(element.graph).toEqual(GRAPH);
    expect(element.tiers).toEqual(TIERS);
    expect(element.manifest?.id).toBe(SHARES);
    expect(element.skillMap?.packageDigest).toBe(D1);
    expect(maps[0]).toMatchObject({ profileId: "p1", moduleId: SHARES, action: Action.LEARNING });
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName("Карта навыков");
    expect(screen.getByRole("region", { name: "Карта навыков: Fair shares" })).toBeVisible();
    const module = screen.getByRole("button", { name: "Модуль: Fair shares" });
    expect(within(module).getByText("Fair shares")).toHaveAttribute("lang", "en");
    await expect.poll(() => document.title).toBe("Карта навыков: Fair shares — NovaTrail");
    // The map's own words are Russian, and its bands' headings are below the screen's.
    expect(element.shadowRoot?.querySelector("h2")).not.toBeNull();
    // An anchor skill is named in the screen's language too, by the shared taxonomy's dictionary.
    const anchor = [...(element.shadowRoot?.querySelectorAll("button.tile") ?? [])].find((tile) =>
      tile.textContent?.startsWith("Таблица умножения"),
    );
    expect(anchor?.querySelector(".title")?.closest("[lang]")?.getAttribute("lang")).toBe("ru");
    expect(screen.queryByRole("heading", { name: "Модули, которые можно подключить" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Предметы" }));
    expect(window.location.hash).toBe(`#/${SUBJECTS.screen}`);
  });

  it("makes the skill chosen, by its full ID, the module's task skill, and begins the task it gives", async () => {
    const { chosen, asked } = await renderMap(moduleMapRoute(SHARES), {
      choice: () => ({ kind: ChoiceKind.TASK, choiceId: "c1" }),
    });
    await practise(await drawn(), "Counting");
    await waitFor(() => expect(window.location.hash).toBe("#/task"));
    // No sheet here to end it: the wait stays on the task's screen until its sheet is drawn.
    expect(document.querySelector(".nt-opening")).not.toBeNull();
    expect(screen.getByTestId("probe")).toHaveTextContent("attempt a9");
    // The skill becomes the module's task skill, and the engine chooses among the module's tasks.
    expect(asked).toContain(`skill ${SHARES} ${SHARES}/skill/counting`);
    expect(chosen).toHaveLength(1);
    expect(chosen[0]?.moduleId).toBe(SHARES);
    expect(chosen[0]?.idempotencyKey).not.toBe("");
  });

  it("says when there is nothing to give for the skill", async () => {
    await renderMap(moduleMapRoute(SHARES));
    await practise(await drawn(), "Counting");
    expect(
      await screen.findByText("There is nothing more to offer for now", {
        selector: "[role=status]",
      }),
    ).toBeVisible();
    expect(window.location.hash).toBe("");
  });

  it("says why there is nothing when the AI is closed, as a sentence of its own", async () => {
    await renderMap(moduleMapRoute(SHARES), {
      choice: () => ({ kind: ChoiceKind.NOTHING, outcome: { cause: Cause.QUOTA } }),
    });
    await practise(await drawn(), "Counting");
    expect(
      await screen.findByText(
        /^There is nothing more to offer for now\. The tutor can't answer right now$/,
        { selector: "[role=status]" },
      ),
    ).toBeVisible();
  });

  it("takes Practise at once: the cover, the wait after 0.3 s, no other press, gone with nothing to give", async () => {
    let give: (choice: { kind: ChoiceKind }) => void = () => {};
    const { chosen, asked } = await renderMap(moduleMapRoute(SHARES), {
      choice: () => new Promise((resolve) => (give = resolve)),
    });
    const element = await drawn();
    // When the cover and the window come, by the mutations themselves: a loaded runner's late
    // polls would tell neither.
    const came: { cover?: number; card?: number } = {};
    const watch = new MutationObserver(() => {
      const now = performance.now();
      if (came.cover === undefined && document.querySelector(".nt-opening") !== null) {
        came.cover = now;
      }
      if (came.card === undefined && document.querySelector(".nt-opening-card") !== null) {
        came.card = now;
      }
    });
    watch.observe(document.body, { childList: true, subtree: true });
    const button = await practise(element, "Counting");
    // The clear cover first, before ChooseNext has answered; the window and its words after 0.3 s.
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    watch.disconnect();
    expect((came.card ?? 0) - (came.cover ?? Number.POSITIVE_INFINITY)).toBeGreaterThanOrEqual(250);
    expect(
      screen.getByText("Getting the task ready…", { selector: '[role="status"]' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(chosen).toHaveLength(1));
    button.click();
    give({ kind: ChoiceKind.NOTHING });
    expect(
      await screen.findByText("There is nothing more to offer for now", {
        selector: '.nt-hint[role="status"]',
      }),
    ).toBeVisible();
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(chosen).toHaveLength(1);
    expect(asked.filter((line) => line.startsWith("skill "))).toHaveLength(1);
  });

  it("lets the wait go where the choice fails, and says so", async () => {
    let fail: (reason: unknown) => void = () => {};
    await renderMap(moduleMapRoute(SHARES), {
      choice: () => new Promise((_, reject) => (fail = reject)),
    });
    await practise(await drawn(), "Counting");
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    fail(new ConnectError("down", Code.Internal));
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(window.location.hash).toBe("");
  });

  it("closes the attempt open at once, with no question", async () => {
    const { chosen, device } = await renderMap(moduleMapRoute(SHARES), {
      attempt: "a1",
      choice: () => ({ kind: ChoiceKind.LESSON, choiceId: "c2" }),
    });
    await practise(await drawn(), "Counting");
    await waitFor(() => expect(window.location.hash).toBe("#/lesson"));
    expect(screen.queryByRole("group")).toBeNull();
    expect(chosen).toHaveLength(1);
    expect(chosen[0]?.moduleId).toBe(SHARES);
    expect(screen.getByTestId("probe")).toHaveTextContent("attempt none");
    // The attempt closed, its work on the device went with it.
    expect(await (await openProfile(device, "p1"))?.readAttempt("a1")).toBeUndefined();
  });

  it("offers the modules that teach an anchor skill whose holding is unknown, and connects one", async () => {
    const { asked, maps } = await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => UNKNOWN,
        () => ({
          packageDigest: D1,
          anchorSkills: [
            {
              anchorSkill: "core.multiplication-table",
              holding: AnchorSkillHolding.NOT_HELD,
              teachingSkills: [`${TABLES}/skill/tables`],
            },
          ],
        }),
      ],
    });
    const offered = within(await screen.findByRole("region", { name: "Modules to connect" }));
    const tables = within(await offered.findByRole("article", { name: "Таблица умножения" }));
    expect(tables.getByRole("heading", { name: "Таблица умножения" })).toHaveAttribute(
      "lang",
      "ru",
    );
    expect(tables.getByText("Explanation language: Russian")).toBeVisible();
    // A module the catalog no longer gives is named by its ID, with no way to connect it.
    const gone = within(offered.getByRole("article", { name: GONE }));
    expect(gone.getByText("Not available now")).toBeVisible();
    expect(gone.queryByRole("button")).toBeNull();
    await userEvent.click(tables.getByRole("button", { name: "Connect" }));
    const done = await offered.findByText("Connected: it is on Home now");
    expect(done).toHaveFocus();
    expect(asked).toEqual(["catalog", `connect ${TABLES}`]);
    // The map's state is read again in place: the anchor skill is no longer unknown on it.
    await waitFor(() => expect(maps).toHaveLength(2));
    const element = await drawn();
    await waitFor(() =>
      expect(element.skillMap?.anchorSkills[0]?.holding).toBe(AnchorSkillHolding.NOT_HELD),
    );
    expect(screen.getByRole("region", { name: "Modules to connect" })).toBeVisible();
  });

  it("covers the screen with its words from the press of Connect till api answers, on both", async () => {
    const words = () =>
      screen.queryByText(en["subjects.connecting"], { selector: ".nt-opening-words" });
    let answer: () => void = () => {};
    const connect = () =>
      new Promise<void>((done) => {
        answer = done;
      });
    // A module that teaches an anchor skill, offered above the map.
    await renderMap(moduleMapRoute(SHARES), { maps: [() => UNKNOWN], connect });
    await userEvent.click(await screen.findByRole("button", { name: "Connect" }));
    await waitFor(() => expect(words()).toBeVisible());
    answer();
    const done = await screen.findByText("Connected: it is on Home now");
    await waitFor(() => expect(done).toHaveFocus());
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    cleanup();
    // The map of a module not connected.
    await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => {
          throw new ConnectError("not connected", Code.NotFound);
        },
        () => ({ packageDigest: D1 }),
      ],
      catalog: [{ moduleId: SHARES, packageDigest: D1 }],
      connect,
    });
    await userEvent.click(await screen.findByRole("button", { name: "Connect" }));
    await waitFor(() => expect(words()).toBeVisible());
    answer();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
  });

  it("says what a connection came to when it fails, and offers it again", async () => {
    let fail = true;
    await renderMap(moduleMapRoute(SHARES), {
      maps: [() => UNKNOWN],
      connect: () => {
        if (fail) throw new ConnectError("down", Code.Internal);
      },
    });
    const connect = await screen.findByRole("button", { name: "Connect" });
    await userEvent.click(connect);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This version of the app doesn't know this yet",
    );
    fail = false;
    await userEvent.click(connect);
    expect(await screen.findByText("Connected: it is on Home now")).toHaveFocus();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers nothing beside an anchor skill held or not held", async () => {
    const { asked } = await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => ({
          packageDigest: D1,
          anchorSkills: [
            {
              anchorSkill: "core.multiplication-table",
              holding: AnchorSkillHolding.HELD,
              teachingModules: [TABLES],
            },
          ],
        }),
      ],
    });
    await drawn();
    expect(screen.queryByRole("region", { name: "Modules to connect" })).toBeNull();
    expect(asked).toEqual([]);
  });

  it("says when an adult set the module's level, and says nothing when none did", async () => {
    const set = new Date(Date.UTC(2026, 10, 16, 12, 0));
    await renderMap(moduleMapRoute(SHARES), {
      maps: [() => ({ packageDigest: D1, levelBand: "b", levelSetAt: timestampFromDate(set) })],
    });
    await drawn();
    const day = dateTimeFormat("en", { dateStyle: "long" }).format(set);
    const line = screen.getByText(/^The level was set by an adult on/);
    expect(line).toHaveTextContent(`The level was set by an adult on ${day}`);
    expect(line.querySelector("time")).toHaveAttribute("datetime", set.toISOString());
    // The learner's screen has no correction of its own.
    expect(screen.queryByRole("button", { name: /^Easier|^Harder/ })).toBeNull();

    cleanup();
    await renderMap(moduleMapRoute(SHARES), {}, "ru");
    await drawn();
    expect(screen.queryByText(/Уровень поставил взрослый/)).toBeNull();
  });

  it("stands with the shapes of its bands and tiles while the map is read, in its frame", async () => {
    const { given, give } = held();
    await renderMap(moduleMapRoute(SHARES), { held: { map: given } });
    const frame = await screen.findByRole("region", { name: "Skill map" });
    expectLoading(frame, 12);
    give();
    await drawn();
    expectLoaded(frame);
  });

  it("stands with the shapes of the modules offered and of the modules connected while each is read", async () => {
    const catalog = held();
    const list = held();
    await renderMap(moduleMapRoute(SHARES), {
      maps: [() => UNKNOWN],
      connected: [{ moduleId: SHARES, packageDigest: D1 }],
      held: { catalog: catalog.given, list: list.given },
    });
    const offered = await screen.findByRole("region", { name: "Modules to connect" });
    expectLoading(offered, 6);
    catalog.give();
    expect(await within(offered).findByRole("article", { name: "Таблица умножения" })).toBeTruthy();
    expectLoaded(offered);
    await userEvent.click(await screen.findByRole("button", { name: "Module: Fair shares" }));
    const menu = await screen.findByRole("dialog", { name: "Connected modules" });
    expectLoading(menu, 4);
    list.give();
    expect(await within(menu).findByRole("button", { name: /Fair shares/ })).toBeTruthy();
    expectLoaded(menu);
  });

  it("goes to the map of another module chosen in the menu, and stays on choosing its own", async () => {
    await renderMap(moduleMapRoute(SHARES), {
      connected: [
        { moduleId: SHARES, packageDigest: D1 },
        { moduleId: TABLES, packageDigest: D2 },
      ],
    });
    window.location.hash = `#${moduleMapRoute(SHARES).screen}/${encodeURIComponent(SHARES)}`;
    const before = window.location.hash;
    await userEvent.click(await screen.findByRole("button", { name: "Module: Fair shares" }));
    let menu = within(await screen.findByRole("dialog", { name: "Connected modules" }));
    const own = await menu.findByRole("button", { name: /Fair shares/ });
    expect(own).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(own);
    expect(screen.queryByRole("dialog", { name: "Connected modules" })).toBeNull();
    expect(window.location.hash).toBe(before);
    await userEvent.click(screen.getByRole("button", { name: "Module: Fair shares" }));
    menu = within(await screen.findByRole("dialog", { name: "Connected modules" }));
    await userEvent.click(await menu.findByRole("button", { name: /Таблица умножения/ }));
    expect(window.location.hash).toBe(`#/skill-map/${encodeURIComponent(TABLES)}`);
    window.location.hash = "";
  });

  it.each([
    [1194, 834],
    [390, 844],
  ])(
    "lays the menu at %i wide as the mockup's: rows apart, the current told by its fill and tick, the frame below the pill",
    async (width, height) => {
      await page.viewport(width, height);
      try {
        await renderMap(moduleMapRoute(SHARES), {
          connected: [
            { moduleId: SHARES, packageDigest: D1 },
            { moduleId: TABLES, packageDigest: D2 },
          ],
        });
        const pill = await screen.findByRole("button", { name: "Module: Fair shares" });
        const frame = screen.getByRole("region", { name: "Skill map: Fair shares" });
        expect(
          frame.getBoundingClientRect().top - pill.getBoundingClientRect().bottom,
        ).toBeGreaterThanOrEqual(10);
        const heading = screen.getByRole("heading", { level: 1 }).getBoundingClientRect();
        const pillBox = pill.getBoundingClientRect();
        if (pillBox.top < heading.bottom) {
          expect(
            Math.abs(pillBox.top + pillBox.height / 2 - (heading.top + heading.height / 2)),
          ).toBeLessThan(1);
        }
        await userEvent.click(pill);
        const menu = within(await screen.findByRole("dialog", { name: "Connected modules" }));
        const own = await menu.findByRole("button", { name: /Fair shares/ });
        const other = await menu.findByRole("button", { name: /Таблица умножения/ });
        for (const row of [own, other]) {
          const style = getComputedStyle(row);
          expect(style.textDecorationLine).toBe("none");
          expect(style.borderTopColor).toBe("rgba(0, 0, 0, 0)");
          const title = row.querySelector("span[lang]")?.getBoundingClientRect();
          expect(title?.height).toBeLessThan(24);
          expect(title?.bottom).toBeLessThanOrEqual(row.getBoundingClientRect().bottom);
        }
        // Apart to the subpixel: a row's box may run a hundredth of a pixel into the next's.
        expect(own.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          other.getBoundingClientRect().top + 0.5,
        );
        expect(getComputedStyle(own).backgroundColor).not.toBe(
          getComputedStyle(other).backgroundColor,
        );
        expect(own.querySelector(".nt-menu-tick")).not.toBeNull();
      } finally {
        await page.viewport(414, 896);
      }
    },
  );

  it("says a module has no map without a skill graph", async () => {
    await renderMap(moduleMapRoute("example/no-graph"), { maps: [() => ({ packageDigest: D3 })] });
    expect(await screen.findByText("This subject has no skill map")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName("Skill map");
    expect(screen.getByRole("region", { name: "Skill map: No graph" })).toContainElement(
      screen.getByText("This subject has no skill map"),
    );
    expect(document.querySelector("novatrail-skill-map")).toBeNull();
  });

  it("draws the map of a grade not connected with no state, and connects it at once", async () => {
    const { maps, asked } = await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => {
          throw new ConnectError("not connected", Code.NotFound);
        },
        () => ({ packageDigest: D1 }),
      ],
      catalog: [{ moduleId: SHARES, packageDigest: D1 }],
      courses: [
        {
          courseId: "novatrail/olympiad-tasks",
          version: "1.0.0",
          title: "Olympiad Maths",
          subject: "mathematics",
          language: "en",
          evolving: true,
          grades: [{ grade: 2, moduleId: SHARES }],
        },
      ],
    });
    const off = "Not connected yet: the map shows what it teaches. Connect it to practise";
    expect(await screen.findByText(off)).toBeVisible();
    expect(screen.getByRole("region", { name: "Skill map: Fair shares" })).toBeTruthy();
    const element = await drawn();
    expect(element.skillMap).toBeNull();
    // Connect connects it at once, as on the grade's tile; the module stays at the heading while its
    // map is read again, so that the map's frame keeps its place.
    const module = screen.getByRole("button", { name: /Fair shares/ });
    const frame = screen.getByRole("region", { name: "Skill map: Fair shares" });
    const top = frame.getBoundingClientRect().top;
    const tops = new Set<number>();
    const seen = new MutationObserver(() => {
      if (module.isConnected) tops.add(frame.getBoundingClientRect().top);
      else tops.add(-1);
    });
    seen.observe(document.body, { childList: true, subtree: true });
    await userEvent.click(screen.getByRole("button", { name: "Connect grade 2" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await vi.waitFor(() => expect(asked).toContain(`connect ${SHARES}`));
    // Once it is connected, the map is read again, with its states.
    await vi.waitFor(() => expect(maps).toHaveLength(2));
    await vi.waitFor(() =>
      expect(document.querySelector("novatrail-skill-map")?.skillMap).not.toBeNull(),
    );
    seen.disconnect();
    expect([...tops]).toEqual([top]);
    expect(screen.queryByText(off)).toBeNull();
  });

  it("draws the map of a module not connected and of no course, and says a Connect that failed", async () => {
    let fail = true;
    const { maps } = await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => {
          throw new ConnectError("not connected", Code.NotFound);
        },
        () => ({ packageDigest: D1 }),
      ],
      catalog: [{ moduleId: SHARES, packageDigest: D1 }],
      noCourses: true,
      connect: () => {
        if (fail) throw new ConnectError("down", Code.Internal);
      },
    });
    const off = "Not connected yet: the map shows what it teaches. Connect it to practise";
    expect(await screen.findByText(off)).toBeVisible();
    // ListCourses refused: the map stands with no grade to connect, and says no failure of it.
    expect(screen.queryByRole("alert")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This version of the app doesn't know this yet",
    );
    expect(maps).toHaveLength(1);
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    await vi.waitFor(() => expect(maps).toHaveLength(2));
    await vi.waitFor(() => expect(screen.queryByText(off)).toBeNull());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says a map that did not come, with no map of the catalog's in its place", async () => {
    const { asked } = await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => {
          throw new ConnectError("down", Code.Unavailable);
        },
      ],
      catalog: [{ moduleId: SHARES, packageDigest: D1 }],
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("No connection");
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(asked).not.toContain("catalog");
    expect(document.querySelector("novatrail-skill-map")).toBeNull();
  });

  it("says what a refusal came to, and reads the map again on Try again", async () => {
    let refuse = true;
    const { maps } = await renderMap(moduleMapRoute(SHARES), {
      maps: [
        () => {
          if (refuse) throw refused(Code.NotFound, Cause.NOT_FOUND);
          return { packageDigest: D1 };
        },
      ],
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("This isn't there any more");
    expect(screen.getByRole("heading", { level: 1, name: "Skill map" })).toBeVisible();
    refuse = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await drawn();
    expect(maps).toHaveLength(2);
  });
});
