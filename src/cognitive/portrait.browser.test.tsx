// The tab Portrait of the cognitive map in the browser: its indicators read the first time it
// opens, by the learner's action in the device's zone and once more in "UTC" where api does not
// know it, kept while another tab is shown and read anew for another profile and for one come
// back to; the five indicators,
// each read out as one phrase, their sparklines pictures of no words, none for one week; the
// names and shapes while they are read; a failure in their place with Try again; and on the phone
// the first across — with api on connect-es's router.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  type GetIndicatorsRequest,
  type GetIndicatorsResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { type Api, createApi } from "../api/client.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { CognitiveMapScreen } from "./CognitiveMapScreen.tsx";
import { deviceZone, FALLBACK_ZONE } from "./read.ts";

const SHARES = "example/fair-shares";
const D1 = `sha256:${"1".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

const GRAPH = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    halves: { title: "Halves", assessability: "verdict" },
    thirds: { title: "Thirds", assessability: "verdict", prerequisites: ["counting"] },
  },
};

const MASTERED = { evidenceCount: 6, masteryBand: "b1" };

/** The map: Counting mastered, of three that can be. */
const MAP = {
  modules: [{ moduleId: SHARES, packageDigest: D1, skills: [{ skill: "counting", ...MASTERED }] }],
};

type Answer = MessageInitShape<typeof GetIndicatorsResponseSchema>;

const WEEK = {
  mastered: 1,
  answeredAttempts: 4,
  firstTryAttempts: 3,
  hintedAttempts: 1,
  practiceDays: 2,
};

/** The indicators of a profile of 17 days: no previous, three weeks of history. */
const YOUNG: Answer = {
  windowDays: 17,
  current: {
    mastered: 1,
    answeredAttempts: 12,
    firstTryAttempts: 9,
    hintedAttempts: 3,
    practiceDays: 8,
    practiceMinutes: 176,
  },
  weeks: [WEEK, WEEK, WEEK],
};

interface Setup {
  /** Each answer of GetIndicators in turn, the last for the rest; throwing makes it fail. */
  readonly answers?: ((request: GetIndicatorsRequest) => Answer)[];
  /** GetIndicators answers only once this is given. */
  readonly hold?: Promise<void>;
}

function apiOf(setup: Setup, asked: GetIndicatorsRequest[]): Api {
  const answers = setup.answers ?? [() => YOUNG];
  const routes = (router: ConnectRouter) => {
    router.service(ProgressService, {
      getAbilityProfile: () => ({}),
      getCognitiveMap: () => MAP,
      // The letter under them, its shapes: its own tests are letter.browser.test.tsx's.
      getPortraitLetter: () => new Promise<never>(() => {}),
      async getIndicators(request) {
        asked.push(request);
        await setup.hold;
        const answer = answers[Math.min(asked.length, answers.length) - 1];
        return answer?.(request) ?? {};
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => ({ modules: [{ moduleId: SHARES, packageDigest: D1 }] }),
    });
    router.service(PackageService, {
      getManifest: () => ({
        manifest: view({
          module_format_version: "0.6",
          id: SHARES,
          version: "1.0.0",
          title: "Fair shares",
          languages: { explanation: "en" },
        }),
      }),
      getSkillGraph: () => ({
        skillGraph: view(GRAPH),
        skillTiers: { counting: 1, halves: 1, thirds: 2 },
        skillAreas: { counting: "logic", halves: "numbers", thirds: "logic" },
      }),
    });
  };
  return createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) => createRouterTransport(routes, { transport: { interceptors } }),
  });
}

function renderMap(setup: Setup = {}) {
  const asked: GetIndicatorsRequest[] = [];
  const api = apiOf(setup, asked);
  const { device } = memoryDevice();
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
  };
  const screenOf = (profileId = "p1"): ReactNode =>
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <TaskOpeningProvider>
            <div className="nt-shell">
              <CognitiveMapScreen profileId={profileId} />
            </div>
          </TaskOpeningProvider>
        </PackagesProvider>
      </ApiProvider>,
    );
  const { rerender } = render(screenOf());
  return { asked, setProfile: (profileId: string) => rerender(screenOf(profileId)) };
}

/** The tab by its name, once the map is drawn and it takes a press. */
async function tab(name: string): Promise<HTMLElement> {
  const found = await screen.findByRole("tab", { name });
  await waitFor(() => expect(found).not.toHaveAttribute("aria-disabled"), { timeout: 5000 });
  return found;
}

/** Portrait opened, and its indicators read: the phrase of each. */
async function portrait(): Promise<string[]> {
  await userEvent.click(await tab("Portrait"));
  const list = await screen.findByRole("list", { name: "Indicators" });
  await waitFor(() => expect(list.querySelector(".nt-hidden-label")).toBeTruthy());
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.querySelector(".nt-hidden-label")?.textContent ?? "");
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the tab Portrait", () => {
  it("takes no press while the map is read, and reads the indicators when it first opens", async () => {
    const { asked } = renderMap();
    const shut = screen.getByRole("tab", { name: "Portrait" });
    expect(shut).toHaveAttribute("aria-disabled", "true");
    await tab("Portrait");
    expect(asked).toHaveLength(0);
    await portrait();
    expect(asked).toHaveLength(1);
    expect(asked[0]?.profileId).toBe("p1");
    expect(asked[0]?.action).toBe(Action.LEARNING);
    expect(asked[0]?.timeZone).toBe(deviceZone());
    expect(screen.getByRole("tab", { name: "Portrait" })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps them while another tab is shown, and reads anew for another profile", async () => {
    const { asked, setProfile } = renderMap();
    await portrait();
    await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
    expect(screen.queryByRole("tabpanel", { name: "Portrait" })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Portrait" }));
    expect(screen.getByRole("tabpanel", { name: "Portrait" })).toBeVisible();
    expect(asked).toHaveLength(1);
    setProfile("p2");
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("tabpanel", { name: "Portrait", hidden: true })).toBeNull();
    await portrait();
    expect(asked.map((each) => each.profileId)).toEqual(["p1", "p2"]);
  });

  it("comes back to Skills on the profile it was opened on, after another, and reads anew", async () => {
    const { asked, setProfile } = renderMap();
    await portrait();
    setProfile("p2");
    setProfile("p1");
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    // Once the map of the profile is drawn again, nothing of the tab held.
    await tab("Portrait");
    expect(screen.queryByRole("tabpanel", { name: "Portrait", hidden: true })).toBeNull();
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    await portrait();
    expect(asked.map((each) => each.profileId)).toEqual(["p1", "p1"]);
  });

  it("reads each indicator as one phrase, of the map's skills that can be mastered", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
    renderMap();
    try {
      expect(await portrait()).toEqual([
        // The map has three skills with a verdict.
        expect.stringMatching(/^Skills mastered: 1 of 3, since November 1[67]$/),
        expect.stringMatching(/^Right at the first try: 75%, since November 1[67]$/),
        expect.stringMatching(/^Needed a hint: 1 in 4 tasks, since November 1[67]$/),
        "Practice: 3 days a week, about 22 minutes a day",
        "Due for review: 0 skills, none due yet",
      ]);
    } finally {
      vi.useRealTimers();
    }
    for (const item of screen.getAllByRole("listitem")) {
      const spark = item.querySelector("svg.nt-port-spark");
      expect(spark).toHaveAttribute("aria-hidden", "true");
      expect(spark?.querySelector("path")?.getAttribute("d")).toMatch(/^M2\.0 /);
    }
    expect(document.querySelector(".nt-port")?.nextElementSibling).toBeNull();
  });

  it("asks again as UTC where api does not know the zone, and tells the days by it", async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      ...new Intl.DateTimeFormat("en", { timeZone: "UTC" }).resolvedOptions(),
      timeZone: "Pacific/Kiritimati",
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    // Late on 3 December in UTC, already 4 December in Kiritimati.
    vi.setSystemTime(new Date("2026-12-03T23:00:00Z"));
    const { asked } = renderMap({
      answers: [
        (request) => {
          if (request.timeZone !== FALLBACK_ZONE) {
            throw new ConnectError("unknown zone", Code.InvalidArgument);
          }
          return YOUNG;
        },
      ],
    });
    try {
      const said = await portrait();
      expect(asked.map((request) => request.timeZone)).toEqual(["Pacific/Kiritimati", "UTC"]);
      expect(said[0]).toBe("Skills mastered: 1 of 3, since November 17");
    } finally {
      vi.useRealTimers();
    }
  });

  it("draws no sparkline for a history of one week", async () => {
    renderMap({
      answers: [
        () => ({
          windowDays: 3,
          current: { ...YOUNG.current, practiceDays: 3, practiceMinutes: 60 },
          weeks: [WEEK],
        }),
      ],
    });
    const said = await portrait();
    expect(said[0]).toBe("Skills mastered: 1 of 3, in the first week");
    expect(said[3]).toBe("Practice: 3 days this week, about 20 minutes a day");
    expect(document.querySelectorAll("svg.nt-port-spark")).toHaveLength(5);
    expect(document.querySelectorAll("svg.nt-port-spark path")).toHaveLength(0);
  });

  it("stands the names while they are read, their values the shapes, and nothing else moves", async () => {
    let answer = () => {};
    renderMap({ hold: new Promise<void>((given) => (answer = given)) });
    await userEvent.click(await tab("Portrait"));
    const panel = screen.getByRole("tabpanel", { name: "Portrait" });
    expect(within(panel).getAllByRole("status")[0]).toHaveTextContent("Reading the portrait");
    expect(panel.querySelector(".nt-port")).toHaveAttribute("aria-busy", "true");
    expect(
      within(panel)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Skills mastered",
      "Right at the first try",
      "Needed a hint",
      "Practice",
      "Due for review",
    ]);
    expect(panel.querySelectorAll(".nt-port-tiles .nt-sk")).toHaveLength(15);
    expect(screen.getByRole("tab", { name: "Skills" })).toBeVisible();
    answer();
    await waitFor(() => expect(panel.querySelector(".nt-port-tiles .nt-sk")).toBeNull());
    expect(panel.querySelector(".nt-port")).not.toHaveAttribute("aria-busy");
  });

  it("says a failure in place of the indicators, as large as they, and Try again reads them again", async () => {
    let down = true;
    const { asked } = renderMap({
      answers: [
        () => {
          if (down) throw new ConnectError("down", Code.Unavailable);
          return YOUNG;
        },
      ],
    });
    await userEvent.click(await tab("Portrait"));
    expect(await screen.findByRole("alert")).toHaveTextContent("No connection");
    const card = screen.getByRole("region", { name: "Indicators" });
    const rows = document.querySelector(".nt-port-failed")?.getBoundingClientRect();
    expect(card.getBoundingClientRect().height).toBe(rows?.height);
    expect(screen.queryByRole("list")).toBeNull();
    const tries = asked.length;
    down = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Indicators" })).toBeVisible();
    expect(asked).toHaveLength(tries + 1);
  });
});

describe("the indicators by the width", () => {
  /** The tiles' boxes, once read, the frame `width` wide. */
  async function tilesAt(width: number) {
    const frame = window.frameElement as HTMLElement | null;
    const was = frame?.style.width;
    if (frame !== null) frame.style.width = `${width}px`;
    try {
      renderMap();
      await portrait();
      return [...document.querySelectorAll(".nt-port-tile")].map((tile) =>
        tile.getBoundingClientRect(),
      );
    } finally {
      if (frame !== null) frame.style.width = was ?? "";
    }
  }

  it("stand five in a row on the iPad", async () => {
    const tiles = await tilesAt(1194);
    expect(new Set(tiles.map((tile) => Math.round(tile.top))).size).toBe(1);
  });

  it("stand on the phone the first across, then two to a row", async () => {
    const [first, second, third, fourth, fifth] = await tilesAt(390);
    expect(first?.width).toBeGreaterThan((second?.width ?? 0) * 2);
    expect(second?.top).toBe(third?.top);
    expect(fourth?.top).toBe(fifth?.top);
    expect(fourth?.top).toBeGreaterThan(second?.top ?? 0);
  });
});
