// The tab Progress of the cognitive map in the browser: its history read the first time it opens,
// by the learner's action in the device's zone and once more in "UTC" where api does not know it,
// kept while another tab is shown and read again for a new goal, Skills shown for another profile
// and for one come back to; the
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
  GetMapHistoryResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MosaicModule } from "@altnovatrail/skill-map/mosaic-counts";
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
import type { MapHistory } from "./history.ts";
import { ProgressChart } from "./ProgressChart.tsx";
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
  it("is open beside Skills and Portrait, and takes no press while the map is read", async () => {
    renderMap();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((each) => each.textContent)).toEqual(["Skills", "Progress", "Portrait"]);
    expect(tabs[0]).not.toHaveAttribute("aria-disabled");
    expect(tabs[1]).toHaveAttribute("aria-disabled", "true");
    await tab("Progress");
    expect(tabs[2]).not.toHaveAttribute("aria-disabled");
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

  it("comes back to Skills on the profile it was opened on, after another, and reads anew", async () => {
    const { asked, setProfile } = renderMap();
    await progress();
    setProfile("p2");
    setProfile("p1");
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Skills" })).toBeVisible();
    expect(screen.queryByRole("tabpanel", { name: "Progress" })).toBeNull();
    // Once the map of the profile is drawn again, nothing of the tab held: Skills stays, Progress
    // opens only on its press, and reads anew.
    await tab("Progress");
    expect(screen.queryByRole("tabpanel", { name: "Progress", hidden: true })).toBeNull();
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(asked.map((each) => each.profileId)).toEqual(["p1"]);
    await progress();
    expect(asked.map((each) => each.profileId)).toEqual(["p1", "p1"]);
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
    expect(screen.queryByText(/^(\+\d+ this week|Nothing new this week)$/)).toBeNull();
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
    // A press of the page's own, not userEvent's: while one of its actions is under way with the
    // timers faked, Vitest advances them 50 ms every 50 ms, and WebKit's click often takes longer,
    // so that Play's step, set by the click, would be 50 ms along before the clock is read.
    fireEvent.click(play());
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
    // Presses of the page's own, as in the test above: under load a userEvent action outlasts
    // the 50 ms by which Vitest advances the faked timers, and the playing week moves on.
    const paused = (value: string) => {
      expect(slider()).toHaveValue(value);
      expect(play()).toBeVisible();
      act(() => vi.advanceTimersByTime(PLAY_STEP_MS * 2));
      expect(slider()).toHaveValue(value);
    };

    fireEvent.click(play());
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    paused("2");

    fireEvent.click(play());
    fireEvent.change(slider(), { target: { value: "1" } });
    paused("1");

    fireEvent.click(play());
    fireEvent.click(screen.getByRole("button", { name: "A week forward" }));
    paused("2");

    fireEvent.click(play());
    act(() => {
      element.dispatchEvent(new CustomEvent("areaselect", { detail: { area: "numbers" } }));
    });
    paused("2");

    fireEvent.click(play());
    fireEvent.click(screen.getByRole("tab", { name: "Skills" }));
    // Its drawing and effects done: waitFor would wait on the timers held.
    await act(async () => {});
    expect(screen.queryByRole("tabpanel", { name: "Progress" })).toBeNull();
    act(() => vi.advanceTimersByTime(PLAY_STEP_MS * 2));
    fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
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
    // The chart's key stands; its plot and the counts under it are shapes.
    expect(textsOf(".nt-prog-key-item")).toEqual(["All", "Logic and reasoning", "Other areas"]);
    expect(panel.querySelector(".nt-prog-sk-plot")).not.toBeNull();
    expect(panel.querySelector(".nt-prog-sk-effect")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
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

/** Noon on a day of 2026 in UTC, a moment an item of the goal was set at. */
const on = (month: number, day: number) =>
  timestampFromDate(new Date(Date.UTC(2026, month, day, 12)));

const areaItem = (value: string) => create(GoalItemSchema, { item: { case: "area", value } });

/** The history of HISTORY, with the items of its goal set at those moments. */
function withGoal(...items: [GoalItem, ReturnType<typeof on>][]): Setup {
  return {
    histories: [
      () => ({ weeks: HISTORY.weeks, goalItems: items.map(([item, setAt]) => ({ item, setAt })) }),
    ],
  };
}

const lineOf = (kind: string) => [
  ...document.querySelectorAll<SVGPathElement>(`.nt-prog-line[data-line="${kind}"]`),
];
const textsOf = (selector: string) =>
  [...document.querySelectorAll(selector)].map((each) => each.textContent);
const heightOf = (selector: string) =>
  document.querySelector(selector)?.getBoundingClientRect().height;
const share = (selector: string) =>
  (document.querySelector(selector) as HTMLElement | null)?.style.getPropertyValue("--nt-prog-v");

/** Through 0, 1, 1 and 3 of three by the weeks, of a top of 3: logic's 0, 1, 1, 2, numbers' 0, 0, 0, 1. */
const ALL = "M0.0 1000.0 L333.3 666.7 L666.7 666.7 L1000.0 0.0";
const LOGIC = "M0.0 1000.0 L333.3 666.7 L666.7 666.7 L1000.0 333.3";
const NUMBERS = "M0.0 1000.0 L333.3 1000.0 L666.7 1000.0 L1000.0 666.7";

describe("the chart Skills mastered", () => {
  it("draws the whole map in the ink, the area chosen in the accent and the other areas grey, by week", async () => {
    renderMap();
    await progress();
    expect(lineOf("all").map((line) => line.getAttribute("d"))).toEqual([ALL]);
    expect(lineOf("area").map((line) => line.getAttribute("d"))).toEqual([LOGIC]);
    expect(lineOf("other").map((line) => line.getAttribute("d"))).toEqual([NUMBERS]);
    expect(getComputedStyle(lineOf("all")[0] as Element).stroke).toBe("rgb(29, 29, 31)");
    expect(getComputedStyle(lineOf("area")[0] as Element).stroke).toBe("rgb(0, 113, 227)");
    expect(getComputedStyle(lineOf("other")[0] as Element).stroke).toBe("rgba(60, 60, 67, 0.3)");
    expect(textsOf(".nt-prog-yl")).toEqual(["0", "1", "2", "3"]);
    expect(textsOf(".nt-prog-xl")).toEqual(["Nov 9", "Nov 16", "Nov 30"]);
    expect(textsOf(".nt-prog-key-item")).toEqual(["All", "Logic and reasoning", "Other areas"]);
    expect(
      screen.getByRole("img", {
        name: "Skills mastered by week, from November 9 to November 30: the whole map from 0 to 3, “Logic and reasoning” from 0 to 2. The week from November 30 chosen.",
      }),
    ).toBeVisible();
    expect(
      screen.getByText("By this week, 3 of 3 skills mastered; in “Logic and reasoning”, 2."),
    ).toBeVisible();
    expect(document.querySelector(".nt-prog-effect")).toBeNull();
  });

  it("dashes the week chosen with a dot on each line, and draws again for the week and the area chosen", async () => {
    renderMap();
    const element = await progress();
    const height = heightOf(".nt-prog-chart");
    expect(document.querySelector<HTMLElement>(".nt-prog-cursor")?.style.left).toBe("100%");
    expect(share('.nt-prog-dot[data-line="all"]')).toBe("1.00000");
    expect(share('.nt-prog-dot[data-line="area"]')).toBe("0.66667");

    await userEvent.click(screen.getByRole("button", { name: "A week back" }));
    expect(document.querySelector<HTMLElement>(".nt-prog-cursor")?.style.left).toBe("66.667%");
    expect(share('.nt-prog-dot[data-line="all"]')).toBe("0.33333");
    expect(share('.nt-prog-dot[data-line="area"]')).toBe("0.33333");
    expect(
      screen.getByText("By this week, 1 of 3 skills mastered; in “Logic and reasoning”, 1."),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: /The week from November 23 chosen\.$/ })).toBeVisible();

    act(() => {
      element.dispatchEvent(
        new CustomEvent("areaselect", { detail: { area: "numbers" }, bubbles: true }),
      );
    });
    expect(lineOf("area").map((line) => line.getAttribute("d"))).toEqual([NUMBERS]);
    expect(lineOf("other").map((line) => line.getAttribute("d"))).toEqual([LOGIC]);
    expect(share('.nt-prog-dot[data-line="area"]')).toBe("0.00000");
    expect(textsOf(".nt-prog-key-item")).toEqual(["All", "Numbers and counting", "Other areas"]);
    expect(
      screen.getByText("By this week, 1 of 3 skills mastered; in “Numbers and counting”, 0."),
    ).toBeVisible();
    // Nothing under the chart moves for the week or the area.
    expect(heightOf(".nt-prog-chart")).toBe(height);
  });

  it("marks the week each item of the goal was set, items of one week on one mark", async () => {
    renderMap(
      withGoal(
        [areaItem("numbers"), on(10, 18)],
        [
          create(GoalItemSchema, { item: { case: "skill", value: `${SHARES}/skill/thirds` } }),
          on(10, 24),
        ],
        [areaItem("logic"), on(10, 26)],
        [areaItem("space"), on(9, 1)],
      ),
    );
    await progress();
    expect(textsOf(".nt-prog-mark")).toEqual(["1", "2 3"]);
    expect(
      [...document.querySelectorAll<HTMLElement>(".nt-prog-mark")].map((mark) => mark.style.left),
    ).toEqual(["33.333%", "66.667%"]);
    expect(document.querySelectorAll(".nt-prog-vline:not(.nt-prog-cursor)")).toHaveLength(2);
    expect(textsOf(".nt-prog-key-item")).toContain("A goal set");
    expect(
      screen.getByRole("img", {
        name: /“Logic and reasoning” from 0 to 2\. Goal 1 set in the week from November 16\. Goals 2 and 3 set in the week from November 23\. The week/,
      }),
    ).toBeVisible();
  });

  it.each([
    [
      "set in a week after the first, with weeks before it",
      on(10, 25),
      "“Logic and reasoning”, goal 1, in the goal since November 23: +1 skill in it. In the week before, +1.",
    ],
    [
      "set in the second week",
      on(10, 17),
      "“Logic and reasoning”, goal 1, in the goal since November 16: +2 skills in it.",
    ],
    [
      "set in the current week",
      on(11, 1),
      "“Logic and reasoning”, goal 1, in the goal from this week.",
    ],
    [
      "set before the history",
      on(8, 2),
      "“Logic and reasoning”, goal 1, in the goal since September 2: +2 skills in it in the last 3 weeks.",
    ],
  ])("says what goal 1, an area, did: %s", async (_, setAt, said) => {
    renderMap(withGoal([areaItem("logic"), setAt]));
    await progress();
    expect(document.querySelector(".nt-prog-effect")).toHaveTextContent(said);
  });

  it("has no mark, and no key of a goal set, for an item set before the history", async () => {
    renderMap(withGoal([areaItem("logic"), on(8, 2)]));
    await progress();
    expect(document.querySelector(".nt-prog-mark")).toBeNull();
    expect(textsOf(".nt-prog-key-item")).not.toContain("A goal set");
    expect(document.querySelector(".nt-prog-effect")).not.toBeNull();
  });

  it("says nothing of what the goal did when its first item is a skill", async () => {
    renderMap(
      withGoal(
        [
          create(GoalItemSchema, { item: { case: "skill", value: `${SHARES}/skill/thirds` } }),
          on(10, 17),
        ],
        [areaItem("logic"), on(10, 17)],
      ),
    );
    await progress();
    expect(textsOf(".nt-prog-mark")).toEqual(["1 2"]);
    expect(document.querySelector(".nt-prog-effect")).toBeNull();
  });
});

/** The module of GRAPH as the map of a week takes it. */
const MODULES = [
  {
    manifest: { id: SHARES, title: "Fair shares", subject: "maths" },
    graph: GRAPH,
    tiers: { counting: 1, halves: 1, thirds: 2 },
    areas: { counting: "logic", halves: "numbers", thirds: "logic" },
  },
] as unknown as MosaicModule[];

describe("the chart in Russian", () => {
  const chart = (history: MapHistory | undefined, goal: readonly GoalItem[] = []) =>
    render(
      inLanguage(
        <ProgressChart
          history={history}
          index={3}
          area="logic"
          areas={["logic", "numbers"]}
          modules={MODULES}
          goal={goal}
        />,
        "ru",
      ),
    );

  it("says its key, its counts and what the goal did, the forms of a number by Russian's rules", () => {
    chart({
      answer: create(GetMapHistoryResponseSchema, {
        weeks: HISTORY.weeks,
        goalItems: [{ item: areaItem("logic"), setAt: on(10, 25) }],
      }),
      zone: "UTC",
      at: new Date(Date.UTC(2026, 11, 3)),
    });
    expect(textsOf(".nt-prog-key-item")).toEqual([
      "Все",
      "Логика и рассуждение",
      "Другие области",
      "Цель поставлена",
    ]);
    expect(
      screen.getByRole("img", {
        name: "Освоено навыков по неделям, с 9 ноября по 30 ноября: на всей карте — от 0 до 3, в области «Логика и рассуждение» — от 0 до 2. Цель 1 поставлена в неделю с 23 ноября. Выбрана неделя с 30 ноября.",
      }),
    ).toBeVisible();
    expect(document.querySelector(".nt-prog-sum")).toHaveTextContent(
      "К этой неделе освоено 3 из 3; в области «Логика и рассуждение» — 2.",
    );
    expect(document.querySelector(".nt-prog-effect")).toHaveTextContent(
      "«Логика и рассуждение», цель 1, в цели с 23 ноября: +1 навык. За 1 неделю до того — +1.",
    );
  });

  it("holds a shape for what the goal did while the history is worked out, its first item an area", () => {
    chart(undefined, [areaItem("logic")]);
    expect(textsOf(".nt-prog-key-item")).toEqual([
      "Все",
      "Логика и рассуждение",
      "Другие области",
      "Цель поставлена",
    ]);
    expect(document.querySelector(".nt-prog-sk-effect")).not.toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    cleanup();
    // An area no module of the map has: the goal will say nothing of it.
    chart(undefined, [areaItem("space")]);
    expect(document.querySelector(".nt-prog-sk-plot")).not.toBeNull();
    expect(document.querySelector(".nt-prog-sk-effect")).toBeNull();
  });
});

describe("the chart of a map with no area", () => {
  it("draws and says the whole map's counts alone", () => {
    render(
      inLanguage(
        <ProgressChart
          history={{
            answer: create(GetMapHistoryResponseSchema, { weeks: HISTORY.weeks }),
            zone: "UTC",
            at: new Date(Date.UTC(2026, 11, 3)),
          }}
          index={1}
          area={null}
          areas={[]}
          modules={MODULES}
          goal={[]}
        />,
      ),
    );
    expect(lineOf("all")).toHaveLength(1);
    expect(lineOf("area")).toHaveLength(0);
    expect(document.querySelectorAll(".nt-prog-dot")).toHaveLength(1);
    expect(textsOf(".nt-prog-key-item")).toEqual(["All"]);
    expect(
      screen.getByRole("img", {
        name: "Skills mastered by week, from November 9 to November 30: the whole map from 0 to 3. The week from November 16 chosen.",
      }),
    ).toBeVisible();
    expect(document.querySelector(".nt-prog-sum")).toHaveTextContent(
      "By this week, 1 of 3 skills mastered.",
    );
  });
});
