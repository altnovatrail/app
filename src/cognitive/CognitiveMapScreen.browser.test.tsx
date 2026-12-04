// The cognitive map in the browser: the element of skill-map in JSX, the shapes while it is read,
// the line of counts with and without the start of the month, the learner's action and the device's
// time zone in each request and "UTC" in place of a zone api does not know, the tabs and the
// arrows among them, the legend and the key, a skill's window and its Practise — the task skill of its module
// and the next task of that module, with a warning while an attempt is open —, the map of a
// profile with no module, the modules it leaves out, and a failure with Try again — with api on
// connect-es's router and the open views on the device's memory.
import "@altnovatrail/skill-map/mosaic";
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { ChoiceKind } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type ChooseNextRequest,
  LearningService,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import {
  type ConnectedModuleSchema,
  ModuleService,
} from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  type GetCognitiveMapRequest,
  type GetCognitiveMapResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { NovatrailSkillMosaic, SkillSelectEvent } from "@altnovatrail/skill-map/mosaic";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { type Api, createApi } from "../api/client.ts";
import { formatHash } from "../app/hash.ts";
import { COGNITIVE_MAP, SUBJECTS, TASK } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { expectLoaded, expectLoading, held } from "../test/loading.ts";
import "../theme/theme.css";
import { CognitiveMapRoute } from "./CognitiveMapScreen.tsx";
import { deviceZone, FALLBACK_ZONE, readCognitiveMap } from "./read.ts";

const SHARES = "example/fair-shares";
const WORDS = "example/words";
const GONE = "example/gone";
const PAPER = "example/paper";
const D1 = `sha256:${"1".repeat(64)}`;
const D2 = `sha256:${"2".repeat(64)}`;
const D4 = `sha256:${"4".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

function manifest(id: string, title: string, explanation = "en", selection = "adaptive") {
  return {
    module_format_version: "0.6",
    id,
    version: "1.0.0",
    title,
    languages: { explanation },
    selection,
  };
}

const MANIFESTS: Readonly<Record<string, ReturnType<typeof manifest>>> = {
  [D1]: manifest(SHARES, "Fair shares"),
  [D2]: manifest(WORDS, "Слова", "ru"),
  [D4]: manifest(PAPER, "Paper set", "en", "fixed"),
};

/** Two skills of tier 1 in two areas, and one of tier 2 built on the first. */
const GRAPH = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    halves: { title: "Halves", assessability: "verdict" },
    thirds: { title: "Thirds", assessability: "verdict", prerequisites: ["counting"] },
  },
};
const TIERS = { counting: 1, halves: 1, thirds: 2 };
const AREAS = { counting: "logic", halves: "numbers", thirds: "logic" };

const full = (skill: string) => `${SHARES}/skill/${skill}`;

type CognitiveAnswer = MessageInitShape<typeof GetCognitiveMapResponseSchema>;

/** Counting mastered, Halves mastered and due for review, Thirds ready; Counting mastered a month ago. */
const MAP: CognitiveAnswer = {
  modules: [
    {
      moduleId: SHARES,
      packageDigest: D1,
      skills: [
        { skill: "counting", evidenceCount: 6, masteryBand: "b1" },
        { skill: "halves", evidenceCount: 5, masteryBand: "b1", reviewDue: true },
      ],
    },
  ],
  windowStart: { masteredSkills: [full("counting")] },
};

interface Setup {
  /** Each answer of GetCognitiveMap in turn, the last for the rest; throwing makes it fail. */
  readonly maps?: ((request: GetCognitiveMapRequest) => CognitiveAnswer)[];
  readonly connected?: MessageInitShape<typeof ConnectedModuleSchema>[];
  /** The digests whose graph api fails to give. */
  readonly graphFails?: readonly string[];
  /** The attempt the learner has open outside a lesson. */
  readonly attempt?: string;
  /** GetCognitiveMap answers only once this is given. */
  readonly hold?: Promise<void>;
  /** SetTaskSkill fails. */
  readonly skillFails?: boolean;
  /** ChooseNext answers only once this is given. */
  readonly chooseHold?: Promise<void>;
  /** ChooseNext fails, once held. */
  readonly chooseFails?: boolean;
  /** ChooseNext gives nothing to open. */
  readonly nothing?: boolean;
  /** The graph of both modules in place of GRAPH. */
  readonly graph?: unknown;
  /** Told of each ListConnectedModules. */
  readonly onList?: () => void;
}

function routesOf(
  setup: Setup,
  log: { maps: GetCognitiveMapRequest[]; chosen: ChooseNextRequest[]; asked: string[] },
) {
  const answers = setup.maps ?? [() => MAP];
  return (router: ConnectRouter) => {
    router.service(ProgressService, {
      async getCognitiveMap(request) {
        log.maps.push(request);
        await setup.hold;
        const answer = answers[Math.min(log.maps.length, answers.length) - 1];
        return answer?.(request) ?? {};
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => {
        setup.onList?.();
        return { modules: setup.connected ?? [{ moduleId: SHARES, packageDigest: D1 }] };
      },
      setTaskSkill(request) {
        log.asked.push(`skill ${request.moduleId} ${request.skill}`);
        if (setup.skillFails === true) throw new ConnectError("down", Code.Unavailable);
        return {};
      },
    });
    router.service(LearningService, {
      async chooseNext(request) {
        log.chosen.push(request);
        await setup.chooseHold;
        if (setup.chooseFails === true) throw new ConnectError("down", Code.Internal);
        if (setup.nothing === true) return { choice: { kind: ChoiceKind.TASK, choiceId: "" } };
        return { choice: { kind: ChoiceKind.TASK, choiceId: "c1" } };
      },
      beginAttempt: () => ({ attempt: { attemptId: "a9", packageDigest: D1 } }),
    });
    router.service(PackageService, {
      getManifest: (request) => ({ manifest: view(MANIFESTS[request.packageDigest]) }),
      getSkillGraph(request) {
        if (setup.graphFails?.includes(request.packageDigest)) {
          throw new ConnectError("no graph", Code.Internal);
        }
        return request.packageDigest === D1 || request.packageDigest === D2
          ? { skillGraph: view(setup.graph ?? GRAPH), skillTiers: TIERS, skillAreas: AREAS }
          : {};
      },
    });
  };
}

function apiOf(routes: (router: ConnectRouter) => void): Api {
  return createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) => createRouterTransport(routes, { transport: { interceptors } }),
  });
}

async function renderMap(
  setup: Setup = {},
  route: { screen: string; parts: readonly string[] } = COGNITIVE_MAP,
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
  const log = {
    maps: [] as GetCognitiveMapRequest[],
    chosen: [] as ChooseNextRequest[],
    asked: [] as string[],
  };
  const api = apiOf(routesOf(setup, log));
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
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
                <div className="nt-shell">
                  <CognitiveMapRoute route={route} learner={learner} device={device} />
                </div>
              </TaskOpeningProvider>
            </LessonProvider>
          </AttemptProvider>
        </PackagesProvider>
      </ApiProvider>,
    ),
  );
  return { ...log, api, views: packages.views };
}

/** The mosaic on the screen, once it has drawn its cells. */
async function drawn(): Promise<NovatrailSkillMosaic> {
  return vi.waitFor(() => {
    const element = document.querySelector("novatrail-skill-mosaic");
    if (element?.shadowRoot?.querySelector("button.tap") == null) throw new Error("no cells yet");
    return element;
  });
}

/** A cell of the mosaic by the start of its name. */
function cellOf(element: NovatrailSkillMosaic, name: string): HTMLButtonElement {
  const found = [
    ...(element.shadowRoot as ShadowRoot).querySelectorAll<HTMLButtonElement>("button.tap"),
  ].find((button) => (button.textContent ?? "").startsWith(name));
  if (found === undefined) throw new Error(`no cell «${name}»`);
  return found;
}

/** Opens a skill's window by its cell and presses its Practise. */
async function practise(element: NovatrailSkillMosaic, name: string) {
  cellOf(element, name).click();
  const go = await vi.waitFor(() => {
    const root = element.shadowRoot as ShadowRoot;
    if (root.querySelector("dialog.pop .pop-title")?.textContent !== name) {
      throw new Error(`no window of «${name}» yet`);
    }
    const found = root.querySelector<HTMLButtonElement>('dialog.pop button[data-act="choose"]');
    if (found === null) throw new Error("no Practise yet");
    return found;
  });
  go.click();
}

afterEach(() => {
  cleanup();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("<novatrail-skill-mosaic> in JSX", () => {
  it("is the registered element, with its data as properties and its language as an attribute", () => {
    const ref = createRef<NovatrailSkillMosaic>();
    const goal: never[] = [];
    render(<novatrail-skill-mosaic ref={ref} lang="ru" heading-level="2" goal={goal} />);
    const element = ref.current;
    expect(element).toBeInstanceOf(
      customElements.get("novatrail-skill-mosaic") as CustomElementConstructor,
    );
    expect(element?.goal).toBe(goal);
    expect(element?.hasAttribute("goal")).toBe(false);
    expect(element?.getAttribute("lang")).toBe("ru");
    expect(element?.getAttribute("heading-level")).toBe("2");
    expect(element?.hasAttribute("goal-edit")).toBe(false);
  });

  it("hands the selection of a skill to the listener named in lower case", () => {
    const selected = vi.fn<(event: SkillSelectEvent) => void>();
    const ref = createRef<NovatrailSkillMosaic>();
    render(<novatrail-skill-mosaic ref={ref} lang="en" onskillselect={selected} />);
    const detail = { skill: full("counting") };
    ref.current?.dispatchEvent(new CustomEvent("skillselect", { detail }));
    expect(selected.mock.calls[0]?.[0].detail).toEqual(detail);
  });
});

describe("the device's time zone", () => {
  it("is the browser's, else UTC", () => {
    expect(deviceZone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
    const real = Intl.DateTimeFormat;
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(
      () =>
        ({
          resolvedOptions: () => ({ ...new real().resolvedOptions(), timeZone: "" }),
        }) as unknown as Intl.DateTimeFormat,
    );
    expect(deviceZone()).toBe(FALLBACK_ZONE);
  });

  it("is asked again as UTC once, when api does not know it", async () => {
    const maps: GetCognitiveMapRequest[] = [];
    const log = { maps, chosen: [], asked: [] };
    const known = (request: GetCognitiveMapRequest) => {
      if (request.timeZone !== FALLBACK_ZONE) {
        throw new ConnectError("unknown zone", Code.InvalidArgument);
      }
      return MAP;
    };
    const api = apiOf(routesOf({ maps: [known] }, log));
    const { device } = memoryDevice();
    await setAccount(device, "account-1");
    const views = new OpenViews({ api, device, stale: () => {} });
    const read = await readCognitiveMap(api, views, "p1", "Mars/Olympus");
    expect(maps.map((request) => request.timeZone)).toEqual(["Mars/Olympus", FALLBACK_ZONE]);
    expect(read.modules.map((module) => module.manifest.id)).toEqual([SHARES]);
    expect(read.modules[0]?.areas).toEqual(AREAS);
    // UTC itself refused fails the read: there is nothing else to ask.
    const never = apiOf(
      routesOf(
        {
          maps: [
            () => {
              throw new ConnectError("unknown zone", Code.InvalidArgument);
            },
          ],
        },
        { maps: [], chosen: [], asked: [] },
      ),
    );
    await expect(readCognitiveMap(never, views, "p1", FALLBACK_ZONE)).rejects.toThrow();
  });
});

describe("the cognitive map", () => {
  it("shows the areas' shapes while it is read, then the mosaic and its counts", async () => {
    const wait = held();
    const { maps } = await renderMap({ hold: wait.given });
    expect(screen.getByRole("heading", { level: 1, name: "Cognitive map" })).toBeVisible();
    await waitFor(() => expect(maps).toHaveLength(1));
    expectLoading(document.body, 6);
    // The tabs, "?" and the key stand while it is read.
    expect(screen.getByRole("tab", { name: "Skills" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    ).toBeVisible();
    expect(screen.getByRole("list", { name: "Key" })).toBeVisible();
    wait.give();
    await drawn();
    expect(
      await screen.findByText("2 of 3 mastered · +1 this month · 1 due for review"),
    ).toBeVisible();
    expectLoaded(document.body);
    const element = document.querySelector("novatrail-skill-mosaic") as NovatrailSkillMosaic;
    expect(element.modules.map((module) => module.areas)).toEqual([AREAS]);
    expect(element.cognitiveMap?.modules.map((module) => module.moduleId)).toEqual([SHARES]);
    expect(element.getAttribute("heading-level")).toBe("2");
    expect(element.hasAttribute("goal-edit")).toBe(false);
  });

  it("asks by the learner's action, naming the device's time zone", async () => {
    const { maps } = await renderMap();
    await drawn();
    expect(maps.map((request) => [request.profileId, request.action, request.timeZone])).toEqual([
      ["p1", Action.LEARNING, deviceZone()],
    ]);
  });

  it("shows no month's gain where the answer gives no start of the month, nor what none is due for", async () => {
    await renderMap({
      maps: [
        () => ({
          modules: [
            {
              moduleId: SHARES,
              packageDigest: D1,
              skills: [{ skill: "counting", evidenceCount: 6, masteryBand: "b1" }],
            },
          ],
        }),
      ],
    });
    await drawn();
    expect(await screen.findByText("1 of 3 mastered")).toBeVisible();
    expect(screen.queryByText(/this month/)).toBeNull();
  });

  it("shows Skills, Progress and Portrait open, the arrows moving among the tabs", async () => {
    await renderMap();
    await drawn();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Skills", "Progress", "Portrait"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    expect(tabs.map((tab) => tab.getAttribute("aria-disabled"))).toEqual([null, null, null]);
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toContainElement(
      document.querySelector("novatrail-skill-mosaic"),
    );
    tabs[0]?.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tabs[1]);
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(tabs[2]);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tabs[0]);
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(tabs[2]);
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(tabs[0]);
    await userEvent.keyboard("{End}{Enter}");
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Portrait" })).toBeVisible();
    expect(document.querySelector("novatrail-skill-mosaic")).not.toBeVisible();
  });

  it("opens the legend from ?: the states, then the marks of the goal, the anchor and the gap", async () => {
    await renderMap();
    await drawn();
    await userEvent.click(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    );
    const legend = within(screen.getByRole("dialog", { name: "What the colours and marks mean" }));
    const rows = legend.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toEqual([
      "Mastered",
      "Time to review",
      "In progress",
      "Ready to start",
      "Locked",
      "Feedback by criteria",
      "An area in the goal, and its place",
      "A skill in the goal",
      "To master on the way to the goal",
      "An anchor skill, shared by subjects",
      "A gap — the next tier: the skills after it build on those before",
    ]);
  });

  it("names a skill that needs the tutor in the legend and the key only where the map has one", async () => {
    await renderMap({
      maps: [
        () => ({
          modules: [
            {
              moduleId: SHARES,
              packageDigest: D1,
              skills: [{ skill: "halves", noTasks: true }],
            },
          ],
        }),
      ],
    });
    await drawn();
    const key = within(screen.getByRole("list", { name: "Key" }));
    expect(key.getByText("Its tasks need the tutor, not open for this profile yet")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    );
    const legend = within(screen.getByRole("dialog", { name: "What the colours and marks mean" }));
    expect(legend.getByText("Needs the tutor")).toBeVisible();
  });

  it("names a skill not assessed in the legend by a white cell framed #8e8e93", async () => {
    await renderMap({
      graph: {
        skills: { ...GRAPH.skills, thirds: { title: "Thirds", assessability: "none" } },
      },
    });
    await drawn();
    await userEvent.click(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    );
    const legend = within(screen.getByRole("dialog", { name: "What the colours and marks mean" }));
    const row = legend.getByText("Not assessed").closest("li") as HTMLElement;
    const cell = getComputedStyle(row.querySelector(".nt-cell") as Element);
    // 3.26:1 on white, the 3:1 a mark needs.
    expect(cell.borderTopColor).toBe("rgb(142, 142, 147)");
    expect(cell.backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("selects a skill by its cell, its window open, and practises it in its module", async () => {
    const { asked, chosen } = await renderMap();
    const element = await drawn();
    cellOf(element, "Thirds").click();
    await waitFor(() => expect(element.selected).toBe(full("thirds")));
    await practise(element, "Counting");
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(asked).toEqual([`skill ${SHARES} ${full("counting")}`]);
    expect(chosen.map((request) => request.moduleId)).toEqual([SHARES]);
  });

  it("warns before Practise closes the attempt open, and does nothing on Cancel", async () => {
    const { asked, chosen } = await renderMap({ attempt: "a1" });
    const element = await drawn();
    await practise(element, "Counting");
    const warning = within(await screen.findByRole("alertdialog", { name: "Start a new task?" }));
    expect(
      warning.getByText("The task you began closes, and you can't go back to it"),
    ).toBeVisible();
    await userEvent.click(warning.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(asked).toEqual([]);
    // The skill's window stays open, the focus back in it.
    expect(document.activeElement).toBe(element);
    expect(element.shadowRoot?.activeElement?.closest("dialog.pop[open]")).not.toBeNull();
    element.shadowRoot
      ?.querySelector<HTMLButtonElement>('dialog.pop button[data-act="choose"]')
      ?.click();
    await userEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Start" }),
    );
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(asked).toEqual([`skill ${SHARES} ${full("counting")}`]);
    expect(chosen).toHaveLength(1);
  });

  it("takes Practise at once: the cover, the wait for the task after 0.3 s, held on to the task's screen", async () => {
    let answer = () => {};
    const { chosen } = await renderMap({ chooseHold: new Promise((done) => (answer = done)) });
    await practise(await drawn(), "Counting");
    await waitFor(() => expect(document.querySelector(".nt-opening")).not.toBeNull());
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    expect(
      screen.getByText("Getting the task ready…", { selector: '[role="status"]' }),
    ).toBeInTheDocument();
    expect(document.querySelector(".nt-opening-words")).toHaveTextContent(
      "Getting the task ready…",
    );
    await waitFor(() => expect(chosen).toHaveLength(1));
    answer();
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    // No sheet here to end it: the wait stays on the task's screen until its sheet is drawn.
    expect(document.querySelector(".nt-opening-card")).toBeVisible();
  });

  it("lets the wait go where the engine has nothing to open, and says so", async () => {
    await renderMap({ nothing: true });
    await practise(await drawn(), "Counting");
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "There is nothing more to offer for now",
      ),
    );
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(window.location.hash).not.toBe(formatHash(TASK));
  });

  it("covers the screen from Start of the warning, the dialog gone", async () => {
    let answer = () => {};
    await renderMap({ attempt: "a1", chooseHold: new Promise((done) => (answer = done)) });
    await practise(await drawn(), "Counting");
    await userEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Start" }),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => expect(document.querySelector(".nt-opening")).not.toBeNull());
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    answer();
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
  });

  it("lets the wait go where the choice fails, and says so", async () => {
    let answer = () => {};
    await renderMap({ chooseFails: true, chooseHold: new Promise((done) => (answer = done)) });
    await practise(await drawn(), "Counting");
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    answer();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(window.location.hash).not.toBe(formatHash(TASK));
  });

  it("closes the warning on Escape, the attempt left open", async () => {
    const { asked } = await renderMap({ attempt: "a1" });
    await practise(await drawn(), "Counting");
    await screen.findByRole("alertdialog", { name: "Start a new task?" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(asked).toEqual([]);
  });

  it("says what failed where Practise could not set the skill, the map staying", async () => {
    const { chosen } = await renderMap({ skillFails: true });
    await practise(await drawn(), "Counting");
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(chosen).toEqual([]);
    expect(window.location.hash).not.toBe(formatHash(TASK));
    expect(document.querySelector("novatrail-skill-mosaic")).not.toBeNull();
  });

  it("shows a profile with no module the card that leads to Subjects, with no tabs nor counts", async () => {
    await renderMap({ maps: [() => ({ modules: [] })], connected: [] });
    expect(await screen.findByRole("heading", { name: "No subjects yet" })).toBeVisible();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "What do the colours and marks mean?" }),
    ).toBeNull();
    expect(screen.queryByRole("list", { name: "Key" })).toBeNull();
    expect(document.querySelector("novatrail-skill-mosaic")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open Subjects" }));
    expect(window.location.hash).toBe(formatHash(SUBJECTS));
  });

  it("says no skill is on the map yet where every module connected fell out, naming none", async () => {
    // No current version, solved on the sheet, and a package with no skill graph to draw.
    await renderMap({
      maps: [() => ({ modules: [{ moduleId: PAPER, packageDigest: D4, skills: [] }] })],
      connected: [
        { moduleId: GONE, packageDigest: "" },
        { moduleId: WORDS, packageDigest: D2, onSheet: true },
        { moduleId: PAPER, packageDigest: D4 },
      ],
    });
    const card = await screen.findByRole("region", { name: "No skills on the map yet" });
    expect(card.querySelector(".nt-cog-empty-text")?.textContent).toBe(
      "The subjects connected have no skills the map can show now. Connect a subject with skills in Subjects, and its skills come here",
    );
    expect(document.querySelector("novatrail-skill-mosaic")).toBeNull();
    const shown = document.body.textContent ?? "";
    for (const name of [GONE, "Слова", "Paper set", "Not on the map"]) {
      expect(shown).not.toContain(name);
    }
  });

  it("tells an empty answer with subjects connected from one with none, by the list of them", async () => {
    // Neither is on the map: one with no current version, one solved on the sheet.
    await renderMap({
      maps: [() => ({ modules: [] })],
      connected: [
        { moduleId: GONE, packageDigest: "" },
        { moduleId: WORDS, packageDigest: D2, onSheet: true },
      ],
    });
    expect(await screen.findByRole("heading", { name: "No skills on the map yet" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "No subjects yet" })).toBeNull();
    const shown = document.body.textContent ?? "";
    for (const name of [GONE, "Слова"]) expect(shown).not.toContain(name);
  });

  it("asks for the modules connected only where no module is drawn", async () => {
    const listed = vi.fn();
    await renderMap({ onList: listed });
    await drawn();
    expect(listed).not.toHaveBeenCalled();
  });

  it("shows a failure in the map's place, no tabs beside it, and the map once Try again is read", async () => {
    const { maps } = await renderMap({
      maps: [
        () => {
          throw new ConnectError("down", Code.Internal);
        },
        () => MAP,
      ],
    });
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("alert")).toBeVisible();
    expect(document.querySelector("novatrail-skill-mosaic")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    await userEvent.click(retry);
    await drawn();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(maps).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("fails as a whole when the graph of one module does not come", async () => {
    await renderMap({
      maps: [
        () => ({
          modules: [...(MAP.modules ?? []), { moduleId: WORDS, packageDigest: D2, skills: [] }],
        }),
      ],
      connected: [
        { moduleId: SHARES, packageDigest: D1 },
        { moduleId: WORDS, packageDigest: D2 },
      ],
      graphFails: [D2],
    });
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    expect(document.querySelector("novatrail-skill-mosaic")).toBeNull();
  });

  it("goes to its own route in place of one with more parts", async () => {
    window.location.hash = "#/cognitive-map/x";
    await renderMap({}, { screen: COGNITIVE_MAP.screen, parts: ["x"] });
    await waitFor(() => expect(window.location.hash).toBe(formatHash(COGNITIVE_MAP)));
  });
});
