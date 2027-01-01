// The cognitive map in the browser: the shapes while it is read, the profile of abilities on
// Skills — its line, a row per ability, the window of one, the sheet of its skills and the way to
// its module's skill map, one module without the filter —, the filter of modules, which asks api
// for nothing and is kept on the device for each profile, the line of counts of Progress with and
// without the start of the month, the learner's action and the device's time zone in each request
// and "UTC" in place of a zone api does not know, the tabs and the arrows among them, the legend of
// each tab, the letter's Review — the task skill of its module and the next task of that module,
// with a warning while an attempt is open —, the map of a profile with no module and of one with no
// task solved, the modules it leaves out, a failure with Try again, and the profile across the widths — with api on
// connect-es's router and the open views on the device's memory.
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
  type GetAbilityProfileRequest,
  type GetCognitiveMapRequest,
  type GetCognitiveMapResponseSchema,
  NoTasksReason,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { type Api, createApi } from "../api/client.ts";
import { formatHash } from "../app/hash.ts";
import { COGNITIVE_MAP, HOME, SUBJECTS, TASK } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { moduleMapRoute } from "../skills/SkillMapScreen.tsx";
import type { Device } from "../storage/device.ts";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { overflows } from "../test/a11y.ts";
import { type AbilityInit, ability, drawnProfile } from "../test/abilities.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { expectLoaded, expectLoading, held } from "../test/loading.ts";
import "../theme/theme.css";
import { CognitiveMapRoute } from "./CognitiveMapScreen.tsx";
import { areaTitle } from "./goal.ts";
import { deviceZone, FALLBACK_ZONE, readCognitiveMap } from "./read.ts";

const SHARES = "example/fair-shares";
const OTHER = "example/other-shares";
const MORE = "example/more-shares";
const WORDS = "example/words";
const GONE = "example/gone";
const PAPER = "example/paper";
const D1 = `sha256:${"1".repeat(64)}`;
const D2 = `sha256:${"2".repeat(64)}`;
const D3 = `sha256:${"3".repeat(64)}`;
const D4 = `sha256:${"4".repeat(64)}`;
const D5 = `sha256:${"5".repeat(64)}`;

const LOGIC = areaTitle("logic", "en");
const NUMBERS = areaTitle("numbers", "en");
const SPACE = areaTitle("space", "en");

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
  [D3]: manifest(OTHER, "Other shares"),
  [D4]: manifest(PAPER, "Paper set", "en", "fixed"),
  [D5]: manifest(MORE, "More shares"),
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

const full = (skill: string, moduleId = SHARES) => `${moduleId}/skill/${skill}`;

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

/**
 * Numbers confident, its 25 tasks; Logic good over 30, with its shares, its strongest skill and its
 * hardest with a trap.
 */
const ABILITIES: readonly AbilityInit[] = [
  ability("logic", SHARES, 70, 30, {
    firstTryTasks: 18,
    hintedTasks: 6,
    strongestSkill: full("counting"),
    strongestLevel: 90,
    hardestSkill: full("thirds"),
    hardestMissed: 3,
    hardestTrap: { trap: `${SHARES}/trap/one-more`, description: "counts one too many" },
  }),
  ability("numbers", SHARES, 85, 25, { masteredSkills: 1, skillCount: 1 }),
];

/** Three modules of the same graph, each its own skills mastered. */
const MAP_THREE: CognitiveAnswer = {
  modules: [
    { moduleId: SHARES, packageDigest: D1, skills: MAP.modules?.[0]?.skills ?? [] },
    {
      moduleId: OTHER,
      packageDigest: D3,
      skills: [{ skill: "halves", evidenceCount: 4, masteryBand: "b1" }],
    },
    { moduleId: MORE, packageDigest: D5, skills: [] },
  ],
};

/** Logic over Fair shares and More shares, Numbers and Space over Other shares too. */
const ABILITIES_THREE: readonly AbilityInit[] = [
  ability("logic", SHARES, 70, 30),
  ability("logic", MORE, 50, 10),
  ability("numbers", SHARES, 85, 25),
  ability("numbers", OTHER, 75, 25),
  ability("space", OTHER, 60, 20),
];

interface Setup {
  /** Each answer of GetCognitiveMap in turn, the last for the rest; throwing makes it fail. */
  readonly maps?: ((request: GetCognitiveMapRequest) => CognitiveAnswer)[];
  /** The pairs of GetAbilityProfile, ABILITIES where none are given. */
  readonly abilities?: readonly AbilityInit[];
  /** GetAbilityProfile fails the first time it is asked. */
  readonly profileFails?: boolean;
  /** GetAbilityProfile answers only once this is given. */
  readonly profileHold?: Promise<void>;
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
  /** The learner is an adult, the tutor's letter's reader. */
  readonly adult?: boolean;
  /** The area of the profile's goal. */
  readonly goal?: string;
  /** The device of a screen before, in place of a new one. */
  readonly device?: Device;
  /** A module's title by its digest, in place of its manifest's. */
  readonly titles?: Readonly<Record<string, string>>;
}

interface Log {
  readonly maps: GetCognitiveMapRequest[];
  readonly profiles: GetAbilityProfileRequest[];
  readonly chosen: ChooseNextRequest[];
  readonly asked: string[];
}

function newLog(): Log {
  return { maps: [], profiles: [], chosen: [], asked: [] };
}

/** A letter of the middle of a month, whose words name no skill. */
const LETTER = {
  paragraphs: [{ pieces: [{ text: "One task a day." }] }],
  writtenAt: timestampFromDate(new Date("2026-12-15T12:00:00Z")),
  taskCount: 46,
  language: "en",
};

function routesOf(setup: Setup, log: Log) {
  const answers = setup.maps ?? [() => MAP];
  return (router: ConnectRouter) => {
    router.service(ProgressService, {
      async getCognitiveMap(request) {
        log.maps.push(request);
        await setup.hold;
        const answer = answers[Math.min(log.maps.length, answers.length) - 1];
        return answer?.(request) ?? {};
      },
      async getAbilityProfile(request) {
        log.profiles.push(request);
        await setup.profileHold;
        if (setup.profileFails === true && log.profiles.length === 1) {
          throw new ConnectError("down", Code.Internal);
        }
        return { abilities: [...(setup.abilities ?? ABILITIES)] };
      },
      getIndicators: () => ({ windowDays: 28, current: { mastered: 1, answeredAttempts: 12 } }),
      getPortraitLetter: () => ({ letter: LETTER }),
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
      getManifest: (request) => {
        const own = MANIFESTS[request.packageDigest];
        const title = setup.titles?.[request.packageDigest];
        return {
          manifest: view(own === undefined || title === undefined ? own : { ...own, title }),
        };
      },
      getSkillGraph(request) {
        if (setup.graphFails?.includes(request.packageDigest)) {
          throw new ConnectError("no graph", Code.Internal);
        }
        return [D1, D2, D3, D5].includes(request.packageDigest)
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
  const device = setup.device ?? memoryDevice().device;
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
  const log = newLog();
  const api = apiOf(routesOf(setup, log));
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
  };
  const screenOf = (profileId: string): ReactNode => {
    const learner = create(ProfileSchema, {
      profileId,
      ...(setup.adult === true ? { ageCategory: "adult" } : {}),
      ...(setup.goal === undefined
        ? {}
        : { goal: { items: [{ item: { case: "area" as const, value: setup.goal } }] } }),
      ...(setup.attempt === undefined ? {} : { openAttempt: { attemptId: setup.attempt } }),
    });
    return inLanguage(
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
    );
  };
  const { rerender, unmount } = render(screenOf("p1"));
  return {
    ...log,
    api,
    device,
    views: packages.views,
    setProfile: (profileId: string) => rerender(screenOf(profileId)),
    // The screen left and come back to, on the same device.
    again: () => {
      unmount();
      render(screenOf("p1"));
    },
  };
}

/** The rows of the profile: each its name and tag, its step and the chip of its month. */
function rows(card: HTMLElement): string[] {
  return [...card.querySelectorAll<HTMLElement>("button.nt-cog-ab")].map((row) =>
    [".nt-cog-ab-n", ".nt-cog-ab-tag", ".nt-cog-step", ".nt-cog-trend"]
      .map((part) => row.querySelector(part)?.textContent ?? "")
      .filter((text) => text !== "")
      .join(" | "),
  );
}

/** An ability's row by its area's title. */
function rowOf(card: HTMLElement, title: string): HTMLButtonElement {
  const found = [...card.querySelectorAll<HTMLButtonElement>("button.nt-cog-ab")].find(
    (row) => row.querySelector(".nt-cog-ab-n")?.textContent === title,
  );
  if (found === undefined) throw new Error(`no row «${title}»`);
  return found;
}

/** The filter's button. */
function filterButton(): HTMLButtonElement {
  const found = document.querySelector<HTMLButtonElement>("button.nt-cog-filter");
  if (found === null) throw new Error("no filter");
  return found;
}

/** Portrait open, its letter drawn, and its Review pressed. */
async function review() {
  const tab = await screen.findByRole("tab", { name: "Portrait" });
  await waitFor(() => expect(tab).not.toHaveAttribute("aria-disabled"));
  fireEvent.click(tab);
  const button = await screen.findByRole("button", { name: "Review 1 skill" });
  fireEvent.click(button);
}

afterEach(async () => {
  cleanup();
  window.location.hash = "";
  vi.restoreAllMocks();
  await page.viewport(414, 896);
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

  it("is asked again as UTC once, when api does not know it, for the map and the profile alike", async () => {
    const log = newLog();
    const known = (request: GetCognitiveMapRequest) => {
      if (request.timeZone !== FALLBACK_ZONE) {
        throw new ConnectError("unknown zone", Code.InvalidArgument);
      }
      return MAP;
    };
    const routes = routesOf({ maps: [known] }, log);
    const api = apiOf((router) => {
      routes(router);
      router.service(ProgressService, {
        getCognitiveMap: (request) => {
          log.maps.push(request);
          return known(request);
        },
        getAbilityProfile: (request) => {
          log.profiles.push(request);
          if (request.timeZone !== FALLBACK_ZONE) {
            throw new ConnectError("unknown zone", Code.InvalidArgument);
          }
          return { abilities: [...ABILITIES] };
        },
      });
    });
    const { device } = memoryDevice();
    await setAccount(device, "account-1");
    const views = new OpenViews({ api, device, stale: () => {} });
    const read = await readCognitiveMap(api, views, "p1", "Mars/Olympus");
    expect(log.maps.map((request) => request.timeZone)).toEqual(["Mars/Olympus", FALLBACK_ZONE]);
    expect(log.profiles.map((request) => request.timeZone)).toEqual([
      "Mars/Olympus",
      FALLBACK_ZONE,
    ]);
    expect(read.modules.map((module) => module.manifest.id)).toEqual([SHARES]);
    expect(read.modules[0]?.areas).toEqual(AREAS);
    expect(read.abilities.map((pair) => pair.area)).toEqual(["logic", "numbers"]);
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
        newLog(),
      ),
    );
    await expect(readCognitiveMap(never, views, "p1", FALLBACK_ZONE)).rejects.toThrow();
  });
});

describe("the profile of abilities", () => {
  it("stands the shapes of its line, its filter and four rows while it is read, then a row per ability", async () => {
    const wait = held();
    const { maps, profiles } = await renderMap({ profileHold: wait.given });
    expect(screen.getByRole("heading", { level: 1, name: "Cognitive map" })).toBeVisible();
    await waitFor(() => expect(maps).toHaveLength(1));
    expect(profiles).toHaveLength(1);
    expectLoading(document.body, 10);
    const shapes = document.querySelector<HTMLElement>('.nt-cog-prof[aria-busy="true"]');
    expect(shapes?.querySelectorAll(".nt-cog-ab:not(.nt-cog-ab-head)")).toHaveLength(4);
    expect(shapes?.querySelector(".nt-cog-sk-filter")).not.toBeNull();
    // No shape takes a press: the rows are no buttons yet.
    expect(shapes?.querySelector("button")).toBeNull();
    expect(document.querySelector(".nt-cog-sum .nt-sk")).not.toBeNull();
    // The tabs and "?" stand while it is read.
    expect(screen.getByRole("tab", { name: "Skills" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    ).toBeVisible();
    wait.give();
    const card = await drawnProfile();
    expectLoaded(document.body);
    expect(document.querySelector(".nt-cog-sum")).toHaveTextContent(
      "2 abilities across 1 module · 55 tasks · 3 of 5 skills mastered",
    );
    expect(rows(card)).toEqual([
      `${NUMBERS} | strength | Mastery | ↑ new step`,
      `${LOGIC} | room to grow | Good | ↑ new step`,
    ]);
    expect(screen.getByRole("region", { name: "Abilities" })).toBe(card);
  });

  it("asks both by the learner's action, naming the device's time zone", async () => {
    const { maps, profiles } = await renderMap();
    await drawnProfile();
    for (const asked of [maps, profiles]) {
      expect(asked.map((request) => [request.profileId, request.action, request.timeZone])).toEqual(
        [["p1", Action.LEARNING, deviceZone()]],
      );
    }
  });

  it("draws a row's step, the chip of its month and the bar of four steps, its end green or red", async () => {
    const STRATEGY = areaTitle("strategy", "en");
    await renderMap({
      abilities: [
        ability("logic", SHARES, 70, 30, { windowStartLevel: 69 }),
        ability("strategy", SHARES, 75, 30, { windowStartLevel: 66 }),
        ability("numbers", SHARES, 40, 22, { windowStartLevel: undefined }),
        ability("space", SHARES, 55, 30, { windowStartLevel: 60 }),
      ],
    });
    const card = await drawnProfile();
    expect(rows(card)).toEqual([
      `${STRATEGY} | strength | Good | ↑ higher than a month ago`,
      `${LOGIC} | Good | no change`,
      `${SPACE} | room to grow | Foundation | ↓ lower than a month ago`,
      `${NUMBERS} | new ability | Beginning | first month`,
    ]);
    // Each segment its own share of its step, the month's end after the lower of the two levels, in
    // % to a tenth, as each engine writes its own digits.
    const pc = (value: string) => `${Math.round(Number.parseFloat(value || "0") * 10) / 10}`;
    const bar = (title: string) =>
      [...rowOf(card, title).querySelectorAll<HTMLElement>(".nt-cog-seg")].map((segment) =>
        [...segment.querySelectorAll<HTMLElement>("span")].map(
          (part) =>
            `${part.dataset.end ?? "b"} ${pc(part.style.insetInlineStart)} ${pc(part.style.inlineSize)}`,
        ),
      );
    expect(bar(LOGIC)).toEqual([["b 0 100"], ["b 0 100"], ["b 0 33.3"], ["b 0 0"]]);
    expect(bar(NUMBERS)).toEqual([["b 0 80"], ["b 0 0"], ["b 0 0"], ["b 0 0"]]);
    expect(bar(STRATEGY)).toEqual([["b 0 100"], ["b 0 100"], ["b 0 6.7", "up 6.7 60"], ["b 0 0"]]);
    expect(bar(SPACE)).toEqual([["b 0 100"], ["b 0 33.3", "down 33.3 33.3"], ["b 0 0"], ["b 0 0"]]);
    const end = (title: string, part: string) =>
      getComputedStyle(rowOf(card, title).querySelector(part) as HTMLElement).backgroundColor;
    expect(end(STRATEGY, ".nt-cog-seg-e")).toBe("rgb(36, 138, 61)");
    expect(end(SPACE, ".nt-cog-seg-e")).toBe("rgb(215, 0, 21)");
    expect(end(SPACE, ".nt-cog-trend")).toBe("rgb(253, 236, 236)");
    expect(end(STRATEGY, ".nt-cog-trend")).toBe("rgb(229, 246, 233)");
  });

  it("describes a row by its level's tooltip, shown with the keyboard's focus and under the pointer", async () => {
    await renderMap({
      abilities: [
        ability("logic", SHARES, 70, 30),
        ability("numbers", SHARES, 85, 25, { windowStartLevel: 84 }),
        ability("space", SHARES, 33, 30, { windowStartLevel: undefined }),
        ability("strategy", SHARES, 49, 30, { windowStartLevel: 52 }),
      ],
    });
    const card = await drawnProfile();
    const tip = (title: string) => {
      const row = rowOf(card, title);
      const id = row.getAttribute("aria-describedby") ?? "";
      const found = document.getElementById(id);
      expect(found).toHaveAttribute("role", "tooltip");
      expect(row.contains(found)).toBe(true);
      return found as HTMLElement;
    };
    expect(tip(LOGIC).textContent).toBe(
      "Step “Good”, 70 of 100 To “Mastery” — 10 points of 100. The level grows with each task solved. This month the level rose by 10",
    );
    expect(tip(NUMBERS).textContent).toBe(
      "Step “Mastery”, 85 of 100 The level grows with each task solved. The level is unchanged this month",
    );
    expect(tip(SPACE).textContent).toBe(
      "Step “Beginning”, 33 of 100 To “Foundation” — 17 points of 100. The level grows with each task solved. No level a month ago yet",
    );
    expect(tip(areaTitle("strategy", "en")).textContent).toBe(
      "Step “Beginning”, 49 of 100 To “Foundation” — 1 point of 100. The level grows with each task solved. This month the level fell by 3",
    );
    expect(tip(LOGIC).querySelector('i[data-end="up"]')).not.toBeNull();
    expect(tip(NUMBERS).querySelector("i")).toBeNull();
    // Hidden at rest, its words out of the row's name.
    expect(tip(LOGIC)).not.toBeVisible();
    expect(
      screen.getByRole("button", { name: /^Logic and reasoning/ }),
    ).toHaveAccessibleDescription(tip(LOGIC).textContent ?? "");
    // From the keyboard: Shift+Tab from Logic to Numbers, the row above it.
    rowOf(card, LOGIC).focus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(rowOf(card, NUMBERS)).toHaveFocus();
    await waitFor(() => expect(tip(NUMBERS)).toBeVisible());
    expect(tip(LOGIC)).not.toBeVisible();
    rowOf(card, NUMBERS).blur();
    await waitFor(() => expect(tip(NUMBERS)).not.toBeVisible());
    await userEvent.hover(rowOf(card, SPACE).querySelector(".nt-cog-steps") as HTMLElement);
    await waitFor(() => expect(tip(SPACE)).toBeVisible());
  });

  it("names the area of the goal by the tag before any other", async () => {
    await renderMap({ abilities: [ability("logic", SHARES, 70, 12)], goal: "logic" });
    const card = await drawnProfile();
    expect(rows(card)).toEqual([`${LOGIC} | ★ the tutor’s goal | Good | ↑ new step`]);
    expect(rowOf(card, LOGIC)).toHaveAttribute("data-goal");
  });

  it("stands with one module no filter, and its skills mastered in place of the modules", async () => {
    const card = await renderMap().then(drawnProfile);
    expect(document.querySelector("button.nt-cog-filter")).toBeNull();
    expect(card.querySelector(".nt-cog-ab-head .nt-cog-ab-src")).toHaveTextContent("Skills");
    expect(rowOf(card, LOGIC).querySelector(".nt-cog-src-l")).toHaveTextContent(
      "2 of 4 skills mastered",
    );
    expect(
      (rowOf(card, LOGIC).querySelector(".nt-cog-fill-known") as HTMLElement).style.inlineSize,
    ).toBe("50%");
  });

  it("opens an ability's window from its row: its line, its modules, its shares, its skills", async () => {
    await renderMap();
    const card = await drawnProfile();
    const row = rowOf(card, LOGIC);
    await userEvent.click(row);
    const pop = within(await screen.findByRole("dialog", { name: LOGIC }));
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(pop.getByText("Good · 70 of 100 · a month ago 60 · over 30 tasks")).toBeVisible();
    expect(pop.getByText("By module")).toBeVisible();
    expect(pop.getByText("Fair shares")).toBeVisible();
    expect(pop.getByText("Good · 30")).toBeVisible();
    expect(pop.getByText("60%")).toBeVisible();
    expect(pop.getByText("20%")).toBeVisible();
    expect((pop.getByText("Strongest:").parentElement as HTMLElement).textContent?.trim()).toBe(
      "Strongest: Counting",
    );
    expect((pop.getByText("Hardest:").parentElement as HTMLElement).textContent?.trim()).toBe(
      "Hardest: Thirds — counts one too many",
    );
    expect(pop.getByRole("button", { name: "Skills: 2 of 4" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(row).toHaveFocus();
  });

  it("says a module with few tasks so in the window, and names no skill where none qualifies", async () => {
    await renderMap({
      maps: [() => MAP_THREE],
      abilities: ABILITIES_THREE,
    });
    const card = await drawnProfile();
    await userEvent.click(rowOf(card, LOGIC));
    const pop = within(await screen.findByRole("dialog", { name: LOGIC }));
    expect(pop.getByText("few tasks · 10")).toBeVisible();
    expect(pop.getByText("Good · 30")).toBeVisible();
    expect(pop.queryByText("Strongest:")).toBeNull();
    expect(pop.queryByText("Hardest:")).toBeNull();
  });

  it("opens the sheet of an ability's skills by module, each a way to its module's skill map", async () => {
    await renderMap();
    const card = await drawnProfile();
    await userEvent.click(rowOf(card, LOGIC));
    const pop = within(await screen.findByRole("dialog", { name: LOGIC }));
    await userEvent.click(pop.getByRole("button", { name: "Skills: 2 of 4" }));
    const sheet = await screen.findByRole("dialog", { name: LOGIC });
    await waitFor(() => expect(sheet).toHaveAccessibleDescription("Skills: 2 of 4 mastered"));
    expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);
    const module = within(sheet).getByRole("region", { name: "Fair shares" });
    expect(module.querySelector(".nt-cog-skm-c")).toHaveTextContent("2 of 4");
    expect(
      [...module.querySelectorAll(".nt-cog-skr")].map((skill) => [
        skill.querySelector(".nt-cog-skr-n")?.textContent,
        skill.querySelector(".nt-cog-skr-st")?.textContent,
      ]),
    ).toEqual([
      ["Counting", "Mastered"],
      ["Thirds", "Ready to start"],
    ]);
    await userEvent.click(within(sheet).getByRole("button", { name: /^Thirds/ }));
    await waitFor(() => expect(window.location.hash).toBe(formatHash(moduleMapRoute(SHARES))));
  });

  it("closes the sheet by its ×, the focus back on the row", async () => {
    await renderMap();
    const card = await drawnProfile();
    const row = rowOf(card, NUMBERS);
    await userEvent.click(row);
    await userEvent.click(
      within(await screen.findByRole("dialog", { name: NUMBERS })).getByRole("button", {
        name: "Skills: 1 of 1",
      }),
    );
    const sheet = await screen.findByRole("dialog", { name: NUMBERS });
    await waitFor(() => expect(sheet).toHaveAccessibleDescription("Skills: 1 of 1 mastered"));
    await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(row).toHaveFocus();
  });
});

describe("the filter of modules", () => {
  const three: Setup = {
    maps: [() => MAP_THREE],
    abilities: ABILITIES_THREE,
    connected: [
      { moduleId: SHARES, packageDigest: D1 },
      { moduleId: OTHER, packageDigest: D3 },
      { moduleId: MORE, packageDigest: D5 },
    ],
  };

  /** The filter's list opened. */
  async function openFilter() {
    if (screen.queryByRole("dialog", { name: "Modules" }) === null) {
      await userEvent.click(filterButton());
    }
    return within(await screen.findByRole("dialog", { name: "Modules" }));
  }

  it("lists all the modules and each with its tasks, and adds or takes them, asking api nothing", async () => {
    const log = await renderMap(three);
    const card = await drawnProfile();
    expect(filterButton()).toHaveTextContent("All modules · 3");
    expect(filterButton()).not.toHaveAttribute("data-on");
    expect(document.querySelector(".nt-cog-sum")).toHaveTextContent(
      "3 abilities across 3 modules · 110 tasks · 10 of 20 skills mastered",
    );
    const list = await openFilter();
    expect(
      list.getAllByRole("button", { pressed: true }).map((option) => option.textContent),
    ).toEqual(["All modules110 tasks"]);
    expect(
      list.getAllByRole("button", { pressed: false }).map((option) => option.textContent),
    ).toEqual(["Fair shares55 tasks", "More shares10 tasks", "Other shares45 tasks"]);

    // From all of them, a module alone.
    await userEvent.click(list.getByRole("button", { name: /^Other shares/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("Other shares"));
    expect(filterButton()).toHaveAttribute("data-on");
    expect(rows(card).map((row) => row.split(" | ")[0])).toEqual([NUMBERS, SPACE]);
    // An area with no task in the modules chosen is not shown, nor named.
    expect(card).not.toHaveTextContent(LOGIC);
    expect(document.querySelector(".nt-cog-sum")).toHaveTextContent(
      "2 abilities across 1 module of 3 · 45 tasks · 4 of 8 skills mastered",
    );
    // Then each tap adds or takes one, the last one chosen staying.
    await userEvent.click(list.getByRole("button", { name: /^More shares/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("Modules: 2 of 3"));
    await userEvent.click(list.getByRole("button", { name: /^Other shares/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("More shares"));
    await userEvent.click(list.getByRole("button", { name: /^More shares/ }));
    expect(filterButton()).toHaveTextContent("More shares");
    await userEvent.click(list.getByRole("button", { name: /^All modules/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("All modules · 3"));
    // No request: what api gave once is added up anew.
    expect(log.maps).toHaveLength(1);
    expect(log.profiles).toHaveLength(1);
    expect(document.querySelector(".nt-opening")).toBeNull();
  });

  it("keeps the choice on the device for each profile, and drops a module gone", async () => {
    const shown = await renderMap(three);
    await drawnProfile();
    await userEvent.click((await openFilter()).getByRole("button", { name: /^Other shares/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("Other shares"));
    await userEvent.keyboard("{Escape}");
    // Another profile chose nothing: all of them.
    shown.setProfile("p2");
    await waitFor(() => expect(filterButton()).toHaveTextContent("All modules · 3"));
    await userEvent.click((await openFilter()).getByRole("button", { name: /^More shares/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("More shares"));
    await userEvent.keyboard("{Escape}");
    shown.setProfile("p1");
    await waitFor(() => expect(filterButton()).toHaveTextContent("Other shares"));
    // Drawn anew from the device.
    shown.again();
    await drawnProfile();
    await waitFor(() => expect(filterButton()).toHaveTextContent("Other shares"));
  });

  it("shows all the modules where none kept is left", async () => {
    const { device } = await renderMap(three);
    await drawnProfile();
    await userEvent.click((await openFilter()).getByRole("button", { name: /^More shares/ }));
    await waitFor(() => expect(filterButton()).toHaveTextContent("More shares"));
    cleanup();
    await renderMap({
      ...three,
      device,
      abilities: ABILITIES_THREE.filter((pair) => pair.moduleId !== MORE),
    });
    await drawnProfile();
    expect(filterButton()).toHaveTextContent("All modules · 2");
  });

  it("closes its list by a tap outside it, the focus back on its button", async () => {
    await renderMap(three);
    await drawnProfile();
    await openFilter();
    // Its backdrop, the dialog itself outside its box: at the top left, over the page.
    const list = screen.getByRole("dialog", { name: "Modules" });
    fireEvent.pointerDown(list, { clientX: 1, clientY: 1 });
    fireEvent.click(list, { clientX: 1, clientY: 1 });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(filterButton()).toHaveFocus();
  });
});

describe("the tabs and the legend", () => {
  it("counts the skills on Progress: mastered, the month's gain, those due", async () => {
    await renderMap();
    await drawnProfile();
    fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
    await waitFor(() =>
      expect(document.querySelector(".nt-cog-sum")).toHaveTextContent(
        "2 of 3 mastered · +1 this month · 1 due for review",
      ),
    );
  });

  it("counts no month's gain where the answer gives no start of the month, nor what none is due for", async () => {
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
    await drawnProfile();
    fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
    await waitFor(() =>
      expect(document.querySelector(".nt-cog-sum")?.textContent).toBe("1 of 3 mastered"),
    );
  });

  it("shows Skills, Progress and Portrait open, the arrows moving among the tabs", async () => {
    await renderMap();
    const card = await drawnProfile();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Skills", "Progress", "Portrait"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    expect(tabs.map((tab) => tab.getAttribute("aria-disabled"))).toEqual([null, null, null]);
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toContainElement(card);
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
    expect(card).not.toBeVisible();
  });

  it("opens the legend of the profile on Skills: the steps, the ends of the month, a pale part, the tags", async () => {
    await renderMap({ maps: [() => MAP_THREE], abilities: ABILITIES_THREE });
    await drawnProfile();
    await userEvent.click(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    );
    const legend = within(screen.getByRole("dialog", { name: "What the colours and marks mean" }));
    expect(legend.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "The level, one of four stepsBeginning below 50 · Foundation from 50 · Good from 65 · Mastery from 80",
      "The green end: higher than a month ago",
      "The red end: lower than a month ago",
      "A pale part: a module with fewer than 15 tasks yet",
      "★ the tutor’s goal — the area the tutor leads to for a month",
      "few data — fewer than 20 tasks: the level may still move",
      "new ability — no level a month ago yet",
      "strength — the highest of the abilities with enough tasks",
      "room to grow — the lowest of them",
    ]);
  });

  it("names no pale part in the legend with one module", async () => {
    await renderMap();
    await drawnProfile();
    await userEvent.click(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    );
    const legend = within(screen.getByRole("dialog", { name: "What the colours and marks mean" }));
    expect(legend.queryByText(/A pale part/)).toBeNull();
  });

  it("opens the legend of the skills' states off Skills, then the mark of the goal's area", async () => {
    await renderMap();
    await drawnProfile();
    fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
    await userEvent.click(
      screen.getByRole("button", { name: "What do the colours and marks mean?" }),
    );
    const legend = within(screen.getByRole("dialog", { name: "What the colours and marks mean" }));
    expect(legend.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Mastered",
      "Time to review",
      "In progress",
      "Ready to start",
      "Locked",
      "The area in the goal",
    ]);
  });

  it.each([
    [NoTasksReason.UNSPECIFIED, "Needs the tutor", "No tasks yet"],
    [NoTasksReason.NONE_FITS, "No tasks yet", "Needs the tutor"],
  ])(
    "names a skill with no tasks in the legend by its reason, only where the map has one: %s",
    async (noTasksReason, named, absent) => {
      await renderMap({
        maps: [
          () => ({
            modules: [
              {
                moduleId: SHARES,
                packageDigest: D1,
                skills: [{ skill: "halves", noTasks: true, noTasksReason }],
              },
            ],
          }),
        ],
      });
      await drawnProfile();
      fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
      await userEvent.click(
        screen.getByRole("button", { name: "What do the colours and marks mean?" }),
      );
      const legend = within(
        screen.getByRole("dialog", { name: "What the colours and marks mean" }),
      );
      expect(legend.getByText(named)).toBeVisible();
      expect(legend.queryByText(absent)).toBeNull();
    },
  );

  it("names a skill not assessed in the legend by a white cell framed #8e8e93", async () => {
    await renderMap({
      graph: {
        skills: { ...GRAPH.skills, thirds: { title: "Thirds", assessability: "none" } },
      },
    });
    await drawnProfile();
    fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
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
});

describe("Review of the letter", () => {
  it("asks a task of the skill due the longest in its module", async () => {
    const { asked, chosen } = await renderMap({ adult: true });
    await review();
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(asked).toEqual([`skill ${SHARES} ${full("halves")}`]);
    expect(chosen.map((request) => request.moduleId)).toEqual([SHARES]);
  });

  it("warns before it closes the attempt open, and does nothing on Cancel", async () => {
    const { asked, chosen } = await renderMap({ adult: true, attempt: "a1" });
    await review();
    const warning = within(await screen.findByRole("alertdialog", { name: "Start a new task?" }));
    expect(
      warning.getByText("The task you began closes, and you can't go back to it"),
    ).toBeVisible();
    await userEvent.click(warning.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(asked).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Review 1 skill" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Start" }),
    );
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(asked).toEqual([`skill ${SHARES} ${full("halves")}`]);
    expect(chosen).toHaveLength(1);
  });

  it("is taken at once: the cover, the wait for the task after 0.3 s, held on to the task's screen", async () => {
    let answer = () => {};
    const { chosen } = await renderMap({
      adult: true,
      chooseHold: new Promise((done) => (answer = done)),
    });
    await review();
    await waitFor(() => expect(document.querySelector(".nt-opening")).not.toBeNull());
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    expect(document.querySelector(".nt-opening-words")).toHaveTextContent(
      "Getting the task ready…",
    );
    await waitFor(() => expect(chosen).toHaveLength(1));
    answer();
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    // No sheet here to end it: the wait stays on the task's screen until its sheet is drawn.
    expect(document.querySelector(".nt-opening-card")).toBeVisible();
  });

  it("lets the wait go where the engine has nothing to open, and says so on Skills", async () => {
    await renderMap({ adult: true, nothing: true });
    await review();
    await waitFor(() =>
      expect(document.querySelector(".nt-cog-status")).toHaveTextContent(
        "There is nothing more to offer for now",
      ),
    );
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(window.location.hash).not.toBe(formatHash(TASK));
  });

  it("covers the screen from Start of the warning, the dialog gone", async () => {
    let answer = () => {};
    await renderMap({
      adult: true,
      attempt: "a1",
      chooseHold: new Promise((done) => (answer = done)),
    });
    await review();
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
    await renderMap({
      adult: true,
      chooseFails: true,
      chooseHold: new Promise((done) => (answer = done)),
    });
    await review();
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    answer();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    await waitFor(() => expect(document.querySelector(".nt-cog-panel .nt-error")).not.toBeNull());
    expect(window.location.hash).not.toBe(formatHash(TASK));
  });

  it("closes the warning on Escape, the attempt left open", async () => {
    const { asked } = await renderMap({ adult: true, attempt: "a1" });
    await review();
    await screen.findByRole("alertdialog", { name: "Start a new task?" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(asked).toEqual([]);
  });

  it("says what failed where it could not set the skill, the map staying", async () => {
    const { chosen } = await renderMap({ adult: true, skillFails: true });
    await review();
    await waitFor(() => expect(document.querySelector(".nt-cog-panel .nt-error")).not.toBeNull());
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(chosen).toEqual([]);
    expect(window.location.hash).not.toBe(formatHash(TASK));
  });
});

describe("the map with nothing to show, or not read", () => {
  it("shows a profile with no module the card that leads to Subjects, with no tabs nor counts", async () => {
    await renderMap({ maps: [() => ({ modules: [] })], connected: [], abilities: [] });
    expect(await screen.findByRole("heading", { name: "No subjects yet" })).toBeVisible();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "What do the colours and marks mean?" }),
    ).toBeNull();
    expect(document.querySelector(".nt-cog-prof")).toBeNull();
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
    expect(document.querySelector(".nt-cog-prof")).toBeNull();
    const shown = document.body.textContent ?? "";
    for (const name of [GONE, "Слова", "Paper set", "Not on the map"]) {
      expect(shown).not.toContain(name);
    }
  });

  /** A pair of an area no task was solved in, as api answers it. */
  const unsolved = (area: string, moduleId: string): AbilityInit => ({
    area,
    moduleId,
    skillCount: 4,
  });

  it("says no task is solved yet in place of a table with no row, and leads to Home", async () => {
    // An empty address is Home's already.
    window.location.hash = formatHash(COGNITIVE_MAP);
    await renderMap({
      maps: [() => MAP_THREE],
      abilities: [unsolved("logic", SHARES), unsolved("numbers", OTHER)],
    });
    const card = await screen.findByRole("region", {
      name: "No tasks solved in these subjects yet",
    });
    expect(card.querySelector(".nt-cog-empty-text")?.textContent).toBe(
      "Each skill's level appears here after its first tasks",
    );
    // Neither the heads of the table nor the filter, though there are modules to choose among.
    expect(document.querySelector(".nt-cog-prof")).toBeNull();
    expect(document.querySelector("button.nt-cog-filter")).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    await userEvent.click(within(card).getByRole("button", { name: "Go to tasks" }));
    expect(window.location.hash).toBe(formatHash(HOME));
  });

  it("keeps the table once one area has a task, the others not shown", async () => {
    await renderMap({ abilities: [ability("logic", SHARES, 70, 1), unsolved("numbers", SHARES)] });
    expect(rows(await drawnProfile())).toHaveLength(1);
    expect(
      screen.queryByRole("heading", { name: "No tasks solved in these subjects yet" }),
    ).toBeNull();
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
    await drawnProfile();
    expect(listed).not.toHaveBeenCalled();
  });

  it("shows a failure in the map's place, no tabs beside it, and the map once Try again is read", async () => {
    const { maps, profiles } = await renderMap({
      maps: [
        () => {
          throw new ConnectError("down", Code.Internal);
        },
        () => MAP,
      ],
    });
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("alert")).toBeVisible();
    expect(document.querySelector(".nt-cog-prof")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    await userEvent.click(retry);
    await drawnProfile();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(maps).toHaveLength(2);
    expect(profiles).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("fails as the map does where the profile is not read, and reads both again on Try again", async () => {
    const { maps, profiles } = await renderMap({ profileFails: true });
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(document.querySelector(".nt-cog-prof")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    await userEvent.click(retry);
    await drawnProfile();
    expect([maps.length, profiles.length]).toEqual([2, 2]);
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
    expect(document.querySelector(".nt-cog-prof")).toBeNull();
  });

  it("goes to its own route in place of one with more parts", async () => {
    window.location.hash = "#/cognitive-map/x";
    await renderMap({}, { screen: COGNITIVE_MAP.screen, parts: ["x"] });
    await waitFor(() => expect(window.location.hash).toBe(formatHash(COGNITIVE_MAP)));
  });
});

describe("the profile across the widths", () => {
  it("cuts nothing from 320 to 1280 CSS px, its sizes never jumping", async () => {
    await renderMap({ maps: [() => MAP_THREE], abilities: ABILITIES_THREE });
    const card = await drawnProfile();
    const name = card.querySelector(".nt-cog-ab-n") as HTMLElement;
    let size: number | undefined;
    for (let width = 320; width <= 1280; width += 40) {
      await page.viewport(width, 900);
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
      expect(overflows(), `at ${width} px`).toEqual([]);
      const now = Number.parseFloat(getComputedStyle(name).fontSize);
      if (size !== undefined) expect(Math.abs(now - size), `at ${width} px`).toBeLessThan(1);
      size = now;
    }
  });

  it("shows the tasks beside the level alone, with their head, and each step's name over its segment", async () => {
    await renderMap({ maps: [() => MAP_THREE], abilities: ABILITIES_THREE });
    const card = await drawnProfile();
    const head = card.querySelector(".nt-cog-ab-head") as HTMLElement;
    const row = card.querySelector("button.nt-cog-ab") as HTMLElement;
    const box = (element: Element) => element.getBoundingClientRect();
    const shown = (element: Element | null) => (element as HTMLElement).offsetParent !== null;
    const seen = new Set<boolean>();
    for (let width = 390; width <= 1400; width += 20) {
      await page.viewport(width, 900);
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
      const tasks = row.querySelector(".nt-cog-ab-src");
      seen.add(shown(tasks));
      if (width < 600) {
        expect(shown(tasks), `at ${width} px`).toBe(false);
        continue;
      }
      expect(shown(head.querySelector(".nt-cog-ab-src")), `at ${width} px`).toBe(shown(tasks));
      if (shown(tasks)) {
        const level = box(row.querySelector(".nt-cog-ab-lvl") as HTMLElement);
        const by = box(tasks as HTMLElement);
        expect(Math.abs(by.top + by.height / 2 - (level.top + level.height / 2))).toBeLessThan(2);
      }
      const names = [...head.querySelectorAll(".nt-cog-h-steps > span")].map(box);
      const segments = [...row.querySelectorAll(".nt-cog-seg")].map(box);
      for (const [at, segment] of segments.entries()) {
        expect(Math.abs((names[at]?.left ?? 0) - segment.left), `at ${width} px`).toBeLessThan(1);
        expect(Math.abs((names[at]?.width ?? 0) - segment.width), `at ${width} px`).toBeLessThan(1);
      }
    }
    // The sweep met both: the tasks beside the level, and none.
    expect([...seen].sort()).toEqual([false, true]);
  });

  it("stands a row's tooltip over the rows after it", async () => {
    await page.viewport(1194, 834);
    await renderMap({ maps: [() => MAP_THREE], abilities: ABILITIES_THREE });
    const card = await drawnProfile();
    const [first, second] = card.querySelectorAll<HTMLElement>("button.nt-cog-ab");
    (second as HTMLElement).focus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(first).toHaveFocus();
    const tip = (first as HTMLElement).querySelector(".nt-cog-lt") as HTMLElement;
    await waitFor(() => expect(getComputedStyle(tip).opacity).toBe("1"));
    const over = tip.getBoundingClientRect();
    const next = (second as HTMLElement).getBoundingClientRect();
    expect(over.bottom).toBeGreaterThan(next.top + 4);
    // A point of the tooltip over the next row: the tooltip's, taking no pointer only to be found.
    tip.style.pointerEvents = "auto";
    const found = document.elementFromPoint(over.left + 8, Math.max(over.top, next.top) + 2);
    tip.style.pointerEvents = "";
    expect(tip.contains(found)).toBe(true);
  });

  it("keeps a module's long title inside the card at 320 CSS px, in the rows and on the filter", async () => {
    const long = "Shares and fractions for the olympiads of grades five and six";
    await page.viewport(320, 800);
    await renderMap({
      maps: [() => MAP_THREE],
      abilities: ABILITIES_THREE,
      titles: { [D5]: long },
    });
    const card = await drawnProfile();
    // A title's words may be bound by no-break spaces.
    const text = (element: Element | null) => element?.textContent?.replace(/\s/g, " ") ?? "";
    await waitFor(() => expect(text(card)).toContain(long));
    expect(overflows()).toEqual([]);
    await userEvent.click(filterButton());
    const list = within(await screen.findByRole("dialog", { name: "Modules" }));
    await userEvent.click(
      list.getAllByRole("button").find((each) => text(each).startsWith(long)) as HTMLElement,
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(text(filterButton())).toContain(long));
    expect(overflows()).toEqual([]);
  });

  it("hangs an ability's window inside the card's top right from 600 CSS px, a sheet from the bottom below", async () => {
    await page.viewport(1194, 834);
    await renderMap({ maps: [() => MAP_THREE], abilities: ABILITIES_THREE });
    const card = await drawnProfile();
    await userEvent.click(rowOf(card, LOGIC));
    const pop = await screen.findByRole("dialog", { name: LOGIC });
    await waitFor(() => {
      const box = pop.getBoundingClientRect();
      const of = card.getBoundingClientRect();
      expect(box.width).toBeLessThanOrEqual(400);
      expect(Math.abs(of.right - 18 - box.right)).toBeLessThan(2);
      expect(Math.abs(of.top + 18 - box.top)).toBeLessThan(2);
    });
    await userEvent.keyboard("{Escape}");
    await page.viewport(390, 844);
    await userEvent.click(rowOf(card, LOGIC));
    const sheet = await screen.findByRole("dialog", { name: LOGIC });
    await waitFor(() => {
      const box = sheet.getBoundingClientRect();
      expect(Math.abs(box.bottom - document.documentElement.clientHeight)).toBeLessThan(2);
      expect(box.width).toBeGreaterThan(380);
    });
  });
});
