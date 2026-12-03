// The tab Progress of the cognitive map in the browser: its history read the first time it opens,
// by the learner's action in the device's zone and once more in "UTC" where api does not know it,
// kept while Skills is shown and read again for a new goal, Skills shown for another profile; the
// week bar — the last week chosen, what a week gave or that it gave nothing, a week back and
// forward, the slider —; Play stepping a week every 0.8 s to the last and stopping there, paused by
// its button, the slider, a week's step, an area's row and leaving the tab; the map of the week
// given its weeks and its area; the shapes while the history is worked out; no history for a
// profile younger than a week, whose Open Skills shows Skills; and a failure with Try again — with
// api on connect-es's router.
import "@altnovatrail/skill-map/mosaic";
import "@altnovatrail/skill-map/week";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  type GoalItem,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  type GetMapHistoryRequest,
  type GetMapHistoryResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { NovatrailSkillWeek } from "@altnovatrail/skill-map/week";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
import { held } from "../test/loading.ts";
import "../theme/theme.css";
import { CognitiveMapScreen } from "./CognitiveMapScreen.tsx";
import { PLAY_STEP_MS } from "./ProgressTab.tsx";
import { deviceZone, FALLBACK_ZONE } from "./read.ts";

const SHARES = "example/fair-shares";
const D1 = `sha256:${"1".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

/** Two skills of tier 1 in two areas, and one of tier 2 built on the first. */
const GRAPH = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    halves: { title: "Halves", assessability: "verdict" },
    thirds: { title: "Thirds", assessability: "verdict", prerequisites: ["counting"] },
  },
};

const MASTERED = { evidenceCount: 6, masteryBand: "b1" };

/** A week from the Monday `day` of November 2026 at noon, so that it is Monday in every zone. */
function week(day: number, mastered: readonly string[]) {
  return {
    beginsAt: timestampFromDate(new Date(Date.UTC(2026, 10, day, 12))),
    modules: [
      {
        moduleId: SHARES,
        packageDigest: D1,
        skills: mastered.map((skill) => ({ skill, ...MASTERED })),
      },
    ],
  };
}

type History = MessageInitShape<typeof GetMapHistoryResponseSchema>;

/** Four weeks: nothing; Counting mastered; nothing new; Halves and Thirds mastered, now. */
const HISTORY: History = {
  weeks: [
    week(9, []),
    week(16, ["counting"]),
    week(23, ["counting"]),
    week(30, ["counting", "halves", "thirds"]),
  ],
};

const MAP = { modules: [{ moduleId: SHARES, packageDigest: D1, skills: [] }] };

interface Setup {
  /** Each answer of GetMapHistory in turn, the last for the rest; throwing makes it fail. */
  readonly histories?: ((request: GetMapHistoryRequest) => History)[];
  /** GetMapHistory answers only once this is given. */
  readonly hold?: Promise<void>;
}

function apiOf(setup: Setup, asked: GetMapHistoryRequest[]): Api {
  const answers = setup.histories ?? [() => HISTORY];
  const routes = (router: ConnectRouter) => {
    router.service(ProgressService, {
      getCognitiveMap: () => MAP,
      async getMapHistory(request) {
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

const NO_GOAL: readonly GoalItem[] = [];

function renderMap(setup: Setup = {}) {
  const asked: GetMapHistoryRequest[] = [];
  const api = apiOf(setup, asked);
  const { device } = memoryDevice();
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
  };
  const screenOf = (goal: readonly GoalItem[], profileId = "p1"): ReactNode =>
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <TaskOpeningProvider>
            <div className="nt-shell">
              <CognitiveMapScreen profileId={profileId} goal={goal} />
            </div>
          </TaskOpeningProvider>
        </PackagesProvider>
      </ApiProvider>,
    );
  const { rerender } = render(screenOf(NO_GOAL));
  return {
    asked,
    setGoal: (goal: readonly GoalItem[]) => rerender(screenOf(goal)),
    setProfile: (profileId: string) => rerender(screenOf(NO_GOAL, profileId)),
  };
}

/** The tab by its name, once the map is drawn and it takes a press. */
async function tab(name: string): Promise<HTMLElement> {
  const found = await screen.findByRole("tab", { name });
  await waitFor(() => expect(found).not.toHaveAttribute("aria-disabled"), { timeout: 5000 });
  return found;
}

/** Progress opened, and its week drawn. */
async function progress(): Promise<NovatrailSkillWeek> {
  await userEvent.click(await tab("Progress"));
  return vi.waitFor(() => {
    const element = document.querySelector("novatrail-skill-week");
    if (element === null) throw new Error("no week yet");
    return element;
  });
}

const play = () => screen.getByRole("button", { name: "Play by week" });
const slider = () => screen.getByRole("slider", { name: /^Week \d+ of \d+$/ });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the tab Progress", () => {
  it("is open beside Skills, Portrait shut with Soon, and takes no press while the map is read", async () => {
    renderMap();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((each) => each.textContent)).toEqual(["Skills", "Progress", "Portrait Soon"]);
    expect(tabs[0]).not.toHaveAttribute("aria-disabled");
    expect(tabs[1]).toHaveAttribute("aria-disabled", "true");
    await tab("Progress");
    expect(tabs[2]).toHaveAttribute("aria-disabled", "true");
  });

  it("reads the history when it first opens, by the learner's action in the device's zone, and keeps it", async () => {
    const { asked } = renderMap();
    await tab("Progress");
    expect(asked).toHaveLength(0);
    const element = await progress();
    expect(asked).toHaveLength(1);
    expect(asked[0]?.profileId).toBe("p1");
    expect(asked[0]?.action).toBe(Action.LEARNING);
    expect(asked[0]?.timeZone).toBe(deviceZone());
    expect(screen.getByRole("tab", { name: "Progress" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Progress" })).toContainElement(element);
    expect(element.modules).toHaveLength(1);
    expect(element.area).toBe("logic");

    await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toBeVisible();
    expect(screen.queryByRole("tabpanel", { name: "Progress" })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
    expect(screen.getByRole("tabpanel", { name: "Progress" })).toBeVisible();
    expect(asked).toHaveLength(1);
  });

  it("gives way to Skills for another profile, and opens anew for it", async () => {
    const { asked, setProfile } = renderMap();
    await progress();
    setProfile("p2");
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toBeVisible();
    expect(screen.queryByRole("tabpanel", { name: "Progress" })).toBeNull();
    await progress();
    expect(asked.map((each) => each.profileId)).toEqual(["p1", "p2"]);
  });

  it("reads it again for a new goal, since when its items have stood in it", async () => {
    const { asked, setGoal } = renderMap();
    await progress();
    setGoal([create(GoalItemSchema, { item: { case: "area", value: "numbers" } })]);
    await waitFor(() => expect(asked).toHaveLength(2));
    await screen.findByRole("heading", { name: "Week from November 30 — now" });
  });

  it("asks again as UTC where api does not know the zone, and tells the weeks by it", async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      ...new Intl.DateTimeFormat("en", { timeZone: "UTC" }).resolvedOptions(),
      timeZone: "Pacific/Kiritimati",
    });
    const { asked } = renderMap({
      histories: [
        (request) => {
          if (request.timeZone !== FALLBACK_ZONE) {
            throw new ConnectError("unknown zone", Code.InvalidArgument);
          }
          return {
            weeks: [
              { ...week(23, []), beginsAt: timestampFromDate(new Date(Date.UTC(2026, 10, 23))) },
              { ...week(30, []), beginsAt: timestampFromDate(new Date(Date.UTC(2026, 10, 30))) },
            ],
          };
        },
      ],
    });
    await progress();
    expect(asked.map((request) => request.timeZone)).toEqual(["Pacific/Kiritimati", "UTC"]);
    // Midnight on Monday in UTC, which is Monday's noon in Kiritimati's, is told as Monday.
    expect(await screen.findByText("Week from November 30 — now")).toBeVisible();
  });

  it("shows the last week, what it gave, and steps a week back and forward", async () => {
    renderMap();
    await progress();
    expect(slider()).toHaveValue("4");
    expect(slider()).toHaveAttribute("aria-valuetext", "Week 4 of 4, from November 30");
    expect(screen.getByText("Week 4 of 4")).toBeVisible();
    expect(screen.getByText("+2 this week")).toBeVisible();
    expect(screen.getByText("Thirds, Halves")).toBeVisible();
    const forward = screen.getByRole("button", { name: "A week forward" });
    expect(forward).toHaveAttribute("aria-disabled", "true");
    forward.click();
    expect(slider()).toHaveValue("4");

    await userEvent.click(screen.getByRole("button", { name: "A week back" }));
    expect(slider()).toHaveValue("3");
    expect(screen.getByRole("heading", { name: "Week from November 23" })).toBeVisible();
    expect(screen.getByText("Nothing new this week")).toBeVisible();
    expect(screen.queryByText("Counting")).toBeNull();
    const element = document.querySelector("novatrail-skill-week");

    fireEvent.change(slider(), { target: { value: "1" } });
    expect(slider()).toHaveValue("1");
    // The first week has no week before it in the history: nothing to say it gave.
    expect(screen.queryByText(/this week/)).toBeNull();
    expect(element?.previousWeek).toBeNull();
    expect(screen.getByRole("button", { name: "A week back" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("gives the map of the week the week, the one before it and the area of the row pressed", async () => {
    renderMap();
    const element = await progress();
    expect(element.week?.beginsAt).toEqual(timestampFromDate(new Date(Date.UTC(2026, 10, 30, 12))));
    expect(element.previousWeek?.beginsAt).toEqual(
      timestampFromDate(new Date(Date.UTC(2026, 10, 23, 12))),
    );
    act(() => {
      element.dispatchEvent(
        new CustomEvent("areaselect", { detail: { area: "numbers" }, bubbles: true }),
      );
    });
    expect(element.area).toBe("numbers");
  });

  it("plays a week every 0.8 s from the first where the last is chosen, and stops at the last", async () => {
    renderMap();
    await progress();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await userEvent.click(play());
    const pause = screen.getByRole("button", { name: "Pause" });
    expect(slider()).toHaveValue("1");
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS - 1));
    expect(slider()).toHaveValue("1");
    act(() => vi.advanceTimersByTime(1));
    expect(slider()).toHaveValue("2");
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS));
    expect(slider()).toHaveValue("3");
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS));
    expect(slider()).toHaveValue("4");
    expect(pause).toHaveTextContent("Play by week");
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS * 3));
    expect(slider()).toHaveValue("4");
  });

  it("pauses at the week it is at by Pause, the slider, a week's step, an area's row and leaving the tab", async () => {
    renderMap();
    const element = await progress();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const paused = (value: string) => {
      expect(slider()).toHaveValue(value);
      expect(play()).toBeVisible();
      act(() => vi.advanceTimersByTime(PLAY_STEP_MS * 2));
      expect(slider()).toHaveValue(value);
    };

    await userEvent.click(play());
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS));
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    paused("2");

    await userEvent.click(play());
    fireEvent.change(slider(), { target: { value: "1" } });
    paused("1");

    await userEvent.click(play());
    await userEvent.click(screen.getByRole("button", { name: "A week forward" }));
    paused("2");

    await userEvent.click(play());
    act(() => {
      element.dispatchEvent(new CustomEvent("areaselect", { detail: { area: "numbers" } }));
    });
    paused("2");

    await userEvent.click(play());
    await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
    // Its drawing and effects done: waitFor would wait on the timers held.
    await act(async () => {});
    expect(screen.queryByRole("tabpanel", { name: "Progress" })).toBeNull();
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS * 2));
    await userEvent.click(screen.getByRole("tab", { name: "Progress" }));
    paused("2");
  });

  it("stands its cards while the history is worked out, their buttons taking no press", async () => {
    const hold = held();
    renderMap({ hold: hold.given });
    await userEvent.click(await tab("Progress"));
    const panel = await screen.findByRole("tabpanel", { name: "Progress" });
    expect(panel.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Working out the history");
    expect(play()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "A week back" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("heading", { name: "Skills mastered" })).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Areas — tap one to show it on the chart" }),
    ).toBeVisible();
    // The rows' initials and titles stand, from the map; their counts and cells are shapes.
    expect(panel.querySelectorAll(".nt-prog-row")).toHaveLength(2);
    expect(panel.querySelectorAll(".nt-prog-cell")).toHaveLength(3);
    expect(document.querySelector("novatrail-skill-week")).toBeNull();
    hold.give();
    await waitFor(() => expect(panel.querySelector("[aria-busy], .nt-sk")).toBeNull());
    expect(document.querySelector("novatrail-skill-week")).not.toBeNull();
  });

  it("has no history yet for a profile in its first week, and Open Skills shows Skills", async () => {
    const { asked } = renderMap({ histories: [() => ({ weeks: [week(30, [])] })] });
    await userEvent.click(await tab("Progress"));
    expect(await screen.findByRole("heading", { name: "No history yet" })).toBeVisible();
    expect(screen.queryByRole("slider")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open Skills" }));
    const skills = screen.getByRole("tab", { name: "Skills" });
    expect(skills).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(skills);
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toBeVisible();
    expect(asked).toHaveLength(1);
  });

  it("says a failure in place of the cards, and Try again reads the history again", async () => {
    // api's client asks again by itself while the connection is down: down until Try again.
    let down = true;
    const { asked } = renderMap({
      histories: [
        () => {
          if (down) throw new ConnectError("down", Code.Unavailable);
          return HISTORY;
        },
      ],
    });
    await userEvent.click(await tab("Progress"));
    expect(await screen.findByRole("alert")).toHaveTextContent("No connection");
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.getByRole("tab", { name: "Progress" })).toHaveAttribute("aria-selected", "true");
    const tries = asked.length;
    down = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("slider")).toHaveValue("4");
    expect(asked).toHaveLength(tries + 1);
  });
});
