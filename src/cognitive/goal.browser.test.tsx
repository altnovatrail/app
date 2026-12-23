// The goal for the tutor on the cognitive map, in the browser: one ability for a month. Its bar —
// the area with its level over every module and the day its month ends, Remove the goal for the
// owner's profile alone, "No goal" with no button, the first skill toward the goal by the learner's
// preview —; an ability's window — "★ Make it the goal", in place of another, Remove the goal on the
// goal's own, and no star where the goal would end at once —; each change by one SetGoal of one
// area or none, the window closed and the press taken at once under the wait of a task's opening,
// its words after 0.3 s, and the bar's Remove leaving the focus on the line in its place; a failure
// said over the map with Try again; an older goal of a skill, and one past its month, read as none;
// and nothing of the bar cut from 320 to 1280 CSS px — with api on connect-es's router.
import {
  AccountService,
  ProfileSchema,
  type SetGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { GoalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  LearningService,
  type PreviewGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import { ProgressService } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { COGNITIVE_MAP } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { WAIT_MS } from "../app/Waiting.tsx";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { overflows } from "../test/a11y.ts";
import { ability, drawnProfile } from "../test/abilities.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { CognitiveMapRoute } from "./CognitiveMapScreen.tsx";
import { areaItem, goalDay } from "./goal.ts";

const SHARES = "example/fair-shares";
const D1 = `sha256:${"1".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

/**
 * Counting and Halves mastered; Thirds and Shapes a step away; Quarters and Mirrors two steps,
 * Eighths three.
 */
const GRAPH = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    halves: { title: "Halves", assessability: "verdict" },
    shapes: { title: "Shapes", assessability: "verdict" },
    thirds: { title: "Thirds", assessability: "verdict", prerequisites: ["counting"] },
    mirrors: { title: "Mirrors", assessability: "verdict", prerequisites: ["shapes"] },
    quarters: { title: "Quarters", assessability: "verdict", prerequisites: ["thirds"] },
    eighths: { title: "Eighths", assessability: "verdict", prerequisites: ["quarters"] },
  },
};
const TIERS = { counting: 1, halves: 1, shapes: 1, thirds: 2, mirrors: 2, quarters: 3, eighths: 4 };
const AREAS = {
  counting: "logic",
  thirds: "logic",
  halves: "numbers",
  quarters: "numbers",
  eighths: "numbers",
  shapes: "space",
  mirrors: "space",
};

const full = (skill: string) => `${SHARES}/skill/${skill}`;

/** The moment the goal's month ends: far ahead, so that the goal stands whenever the test runs. */
const UNTIL = new Date("2099-01-03T12:00:00Z");

/** A goal of an area for a month, as api gives it. */
const goalOn = (area: string): MessageInitShape<typeof GoalSchema> => ({
  items: [areaItem(area)],
  until: timestampFromDate(UNTIL),
});

interface Setup {
  readonly goal?: MessageInitShape<typeof GoalSchema>;
  /** The profile is a child's, not the owner's. */
  readonly child?: boolean;
  /** Each answer of SetGoal: true fails. The last stands for the rest; none, each succeeds. */
  readonly setFails?: readonly boolean[];
  /** SetGoal answers only once this is given. */
  readonly setHold?: Promise<void>;
  /** PreviewGoal gives no skill: nothing toward the goal now. */
  readonly previewEmpty?: boolean;
}

interface Log {
  readonly set: SetGoalRequest[];
  readonly previews: PreviewGoalRequest[];
}

/**
 * Logic developing on 25 tasks, Thirds left to learn in it; Numbers confident on 30; Space good on
 * 30, Shapes and Mirrors left; Language and speech on 25 tasks with no skill of it on the map.
 */
const ABILITIES = [
  ability("logic", SHARES, 60, 25),
  ability("numbers", SHARES, 85, 30),
  ability("space", SHARES, 70, 30),
  ability("language", SHARES, 40, 25),
];

function routesOf(setup: Setup, log: Log) {
  const nth = (answers: readonly boolean[] | undefined, n: number) =>
    answers?.[Math.min(n, answers.length) - 1] === true;
  return (router: ConnectRouter) => {
    router.service(ProgressService, {
      getAbilityProfile: () => ({ abilities: ABILITIES }),
      getCognitiveMap: () => ({
        modules: [
          {
            moduleId: SHARES,
            packageDigest: D1,
            skills: [
              { skill: "counting", evidenceCount: 6, masteryBand: "b1" },
              { skill: "halves", evidenceCount: 5, masteryBand: "b1" },
            ],
          },
        ],
      }),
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
          selection: "adaptive",
        }),
      }),
      getSkillGraph: () => ({ skillGraph: view(GRAPH), skillTiers: TIERS, skillAreas: AREAS }),
    });
    router.service(LearningService, {
      previewGoal(request) {
        log.previews.push(request);
        return { skills: setup.previewEmpty ? [] : [{ skill: full("thirds"), moduleId: SHARES }] };
      },
    });
    router.service(AccountService, {
      async setGoal(request) {
        log.set.push(request);
        await setup.setHold;
        if (nth(setup.setFails, log.set.length)) throw new ConnectError("down", Code.Internal);
        const items = request.goal?.items ?? [];
        return {
          profile: {
            profileId: "p1",
            owner: true,
            ...(items.length === 0 ? {} : { goal: { items, until: timestampFromDate(UNTIL) } }),
          },
        };
      },
    });
  };
}

async function renderGoal(setup: Setup = {}) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  const log: Log = { set: [], previews: [] };
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(routesOf(setup, log), { transport: { interceptors } }),
  });
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
  };
  const learner = create(ProfileSchema, {
    profileId: "p1",
    owner: setup.child !== true,
    ...(setup.goal === undefined ? {} : { goal: setup.goal }),
  });
  render(
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <AttemptProvider learner={learner}>
            <LessonProvider learner={learner}>
              <TaskOpeningProvider>
                <div className="nt-shell">
                  <CognitiveMapRoute route={COGNITIVE_MAP} learner={learner} device={device} />
                </div>
              </TaskOpeningProvider>
            </LessonProvider>
          </AttemptProvider>
        </PackagesProvider>
      </ApiProvider>,
    ),
  );
  return log;
}

/** The bar of the goal, once it is drawn. */
async function bar(): Promise<HTMLElement> {
  const found = await screen.findByRole("region", { name: "Goal for the tutor" });
  await waitFor(() => expect(found.querySelector(".nt-sk")).toBeNull());
  return found;
}

/** The bar's words: its chip and what stands beside it, or the line with no goal. */
function barText(region: HTMLElement): string {
  return [...region.querySelectorAll(".nt-goal-chip, .nt-goal-meta, .nt-goal-none")]
    .map((part) => (part.textContent ?? "").trim())
    .join(" | ");
}

/** An ability's window, opened by its row once the profile is drawn. */
async function windowOf(name: string): Promise<HTMLElement> {
  const card = await drawnProfile();
  const row = [...card.querySelectorAll<HTMLButtonElement>("button.nt-cog-ab")].find(
    (each) => each.querySelector(".nt-cog-ab-n")?.textContent === name,
  );
  if (row === undefined) throw new Error(`no row «${name}»`);
  await userEvent.click(row);
  return screen.findByRole("dialog", { name });
}

/** The areas each SetGoal sent, none for a goal removed. */
const sent = (log: Log) =>
  log.set.map((request) => (request.goal?.items ?? []).map((item) => item.item.value));

const DAY = goalDay(UNTIL, "en");

afterEach(() => {
  cleanup();
  window.location.hash = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the goal's bar", () => {
  it("shows the area, its level over every module and the day its month ends, and Remove the goal", async () => {
    const log = await renderGoal({ goal: goalOn("logic") });
    const region = await bar();
    expect(barText(region)).toBe(`Logic and reasoning | 60 of 100 · until ${DAY}`);
    expect(within(region).getByRole("button", { name: "Remove the goal" })).toBeVisible();
    await waitFor(() =>
      expect(region.querySelector(".nt-goal-next")?.textContent).toBe("Next: Thirds · Fair shares"),
    );
    expect(log.previews).toHaveLength(1);
    expect(log.previews[0]?.draft).toBeUndefined();
  });

  it("says there is no goal, with no button, and asks no preview", async () => {
    const log = await renderGoal();
    const region = await bar();
    expect(barText(region)).toBe("No goal — the tutor leads every subject evenly");
    expect(within(region).queryByRole("button", { name: /goal/i })).toBeNull();
    expect(region.querySelector(".nt-goal-next")?.textContent).toBe("Next: Every subject evenly");
    await drawnProfile();
    expect(log.previews).toEqual([]);
  });

  it("says on the phone's card that nothing leads toward the goal now, where its preview is empty", async () => {
    const log = await renderGoal({ goal: goalOn("logic"), previewEmpty: true });
    const region = await bar();
    await waitFor(() =>
      expect(region.querySelector(".nt-goal-next")?.textContent).toBe(
        "Next: nothing toward the goal now",
      ),
    );
    expect(log.previews).toHaveLength(1);
  });

  it("reads an older goal of a skill as none", async () => {
    await renderGoal({
      goal: { items: [{ item: { case: "skill", value: full("thirds") } }] },
    });
    expect(barText(await bar())).toBe("No goal — the tutor leads every subject evenly");
  });

  it("offers no change of the goal in a profile not the owner's", async () => {
    await renderGoal({ child: true, goal: goalOn("logic") });
    const region = await bar();
    expect(barText(region)).toBe(`Logic and reasoning | 60 of 100 · until ${DAY}`);
    expect(within(region).queryByRole("button", { name: "Remove the goal" })).toBeNull();
    const window = await windowOf("Space and shapes");
    expect(within(window).queryByRole("button", { name: /goal/ })).toBeNull();
    expect(window.querySelector(".nt-cog-ap-note")).toBeNull();
  });

  it("removes the goal by one SetGoal of none, the focus on the line in its place", async () => {
    const log = await renderGoal({ goal: goalOn("logic") });
    await userEvent.click(within(await bar()).getByRole("button", { name: "Remove the goal" }));
    await waitFor(() =>
      expect(barText(document.querySelector(".nt-goal") as HTMLElement)).toBe(
        "No goal — the tutor leads every subject evenly",
      ),
    );
    expect(sent(log)).toEqual([[]]);
    expect(document.querySelector(".nt-goal-none")).toHaveFocus();
  });

  it("shows a goal whose month is over as none", async () => {
    await renderGoal({
      goal: { items: [areaItem("logic")], until: timestampFromDate(new Date(Date.now() - 1000)) },
    });
    expect(barText(await bar())).toBe("No goal — the tutor leads every subject evenly");
  });
});

/** What to expect of a goal's month. */
const EXPECT = "Few master an area in a month. When the month ends, the goal can be set again";

describe("an ability's window", () => {
  it("makes its ability the goal with none, closing at the press", async () => {
    const log = await renderGoal();
    const window = await windowOf("Space and shapes");
    // What to expect of the month, before the choice.
    expect(window.querySelector(".nt-cog-ap-note")).toHaveTextContent(EXPECT);
    await userEvent.click(within(window).getByRole("button", { name: "★ Make it the goal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() =>
      expect(barText(document.querySelector(".nt-goal") as HTMLElement)).toBe(
        `Space and shapes | 70 of 100 · until ${DAY}`,
      ),
    );
    expect(sent(log)).toEqual([["space"]]);
    expect(log.set[0]?.goal?.items[0]?.item.case).toBe("area");
  });

  it("makes it the goal in place of another, and removes the goal on the goal's own", async () => {
    const log = await renderGoal({ goal: goalOn("logic") });
    let window = await windowOf("Space and shapes");
    expect(window.querySelector(".nt-cog-ap-note")).toHaveTextContent(EXPECT);
    await userEvent.click(
      within(window).getByRole("button", { name: "★ Make it the goal instead" }),
    );
    await waitFor(() => expect(sent(log)).toEqual([["space"]]));
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    window = await windowOf("Space and shapes");
    expect(window.querySelector(".nt-cog-ap-note")).toBeNull();
    expect(within(window).queryByRole("button", { name: /★/ })).toBeNull();
    await userEvent.click(within(window).getByRole("button", { name: "Remove the goal" }));
    await waitFor(() => expect(sent(log)).toEqual([["space"], []]));
  });

  it("has no star where the goal would end at once, and says why", async () => {
    await renderGoal({ goal: goalOn("logic") });
    let window = await windowOf("Numbers and counting");
    expect(within(window).queryByRole("button", { name: /goal/ })).toBeNull();
    expect(window.querySelector(".nt-cog-ap-note")).toHaveTextContent(
      "At “Mastery” already: a goal here would be reached at once",
    );
    await userEvent.keyboard("{Escape}");
    window = await windowOf("Language and speech");
    expect(within(window).queryByRole("button", { name: /goal/ })).toBeNull();
    expect(window.querySelector(".nt-cog-ap-note")).toHaveTextContent(
      "Nothing left to learn here: a goal here would be reached at once",
    );
  });

  it("takes the press at once, says Saving the goal… after 0.3 s, and sends no second change", async () => {
    let answer = () => {};
    const log = await renderGoal({
      goal: goalOn("logic"),
      setHold: new Promise<void>((done) => {
        answer = done;
      }),
    });
    const window = await windowOf("Space and shapes");
    const star = within(window).getByRole("button", { name: "★ Make it the goal instead" });
    const remove = within(await bar()).getByRole("button", { name: "Remove the goal" });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // Presses of the page's own: a userEvent action under faked timers moves them on.
    fireEvent.click(star);
    expect(document.querySelector(".nt-opening")).not.toBeNull();
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    act(() => vi.advanceTimersByTime(WAIT_MS - 1));
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(document.querySelector(".nt-opening-words")).toHaveTextContent("Saving the goal…");
    expect(screen.queryByRole("dialog", { name: "Space and shapes" })).toBeNull();
    fireEvent.click(star);
    fireEvent.click(remove);
    expect(remove).toHaveAttribute("aria-disabled", "true");
    vi.useRealTimers();
    answer();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    expect(sent(log)).toEqual([["space"]]);
  });

  it("says a change failed over the map, the goal standing, and Try again sends it again", async () => {
    const log = await renderGoal({ goal: goalOn("logic"), setFails: [true, false] });
    const window = await windowOf("Space and shapes");
    await userEvent.click(
      within(window).getByRole("button", { name: "★ Make it the goal instead" }),
    );
    expect(await screen.findByText(/^The goal was not saved\./)).toBeVisible();
    expect(barText(await bar())).toBe(`Logic and reasoning | 60 of 100 · until ${DAY}`);
    const again = screen.getByRole("button", { name: "Try again" });
    await waitFor(() => expect(again).toHaveFocus());
    await userEvent.click(again);
    await waitFor(() =>
      expect(barText(document.querySelector(".nt-goal") as HTMLElement)).toBe(
        `Space and shapes | 70 of 100 · until ${DAY}`,
      ),
    );
    expect(sent(log)).toEqual([["space"], ["space"]]);
    expect(screen.queryByText(/^The goal was not saved/)).toBeNull();
  });
});

describe("the goal's layout", () => {
  it("cuts nothing from 320 to 1280 CSS px, its sizes never jumping", async () => {
    await renderGoal({ goal: goalOn("language") });
    const region = await bar();
    const chip = region.querySelector(".nt-goal-chip") as HTMLElement;
    let size: number | undefined;
    try {
      for (let width = 320; width <= 1280; width += 40) {
        await page.viewport(width, 800);
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
        expect(overflows(), `at ${width} px`).toEqual([]);
        const now = Number.parseFloat(getComputedStyle(chip).fontSize);
        if (size !== undefined) expect(Math.abs(now - size), `at ${width} px`).toBeLessThan(1);
        size = now;
      }
    } finally {
      await page.viewport(414, 896);
    }
  });
});
