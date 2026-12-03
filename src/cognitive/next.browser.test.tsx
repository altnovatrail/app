// Next on the cognitive map, in the browser: the head's button from 600 CSS px and the goal card's
// row below, each opening "Next from the tutor" — the learner's preview of the goal, asked once
// for the screen and again only when the goal changes, the items that lead to no skill now, the
// rule of two tasks of three, a skill pressed opening its window —; with no goal, why there is no
// list, Start and Set a goal; and Start, the engine's choice across all the modules with no module
// named, its press taken at once, after the warning where an attempt is open, the task it begins
// noted as begun from the map, across the modules, toward the item the choice names — with api on
// connect-es's router.
import "@altnovatrail/skill-map/mosaic";
import {
  AccountService,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { ChoiceKind, type GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type ChooseNextRequest,
  LearningService,
  type PreviewGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import { ProgressService } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { NovatrailSkillMosaic } from "@altnovatrail/skill-map/mosaic";
import { create } from "@bufbuild/protobuf";
import { type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { formatHash } from "../app/hash.ts";
import { COGNITIVE_MAP, TASK } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { originOf } from "../next/origin.ts";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { overflows } from "../test/a11y.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { CognitiveMapRoute } from "./CognitiveMapScreen.tsx";
import { areaItem, skillItem } from "./goal.ts";

const SHARES = "example/fair-shares";
const D1 = `sha256:${"1".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

/** Counting mastered; Thirds a step away in Logic; Halves and Quarters in Numbers. */
const GRAPH = {
  skills: {
    counting: { title: "Counting", assessability: "verdict" },
    halves: { title: "Halves", assessability: "verdict" },
    thirds: { title: "Thirds", assessability: "verdict", prerequisites: ["counting"] },
    quarters: { title: "Quarters", assessability: "verdict", prerequisites: ["thirds"] },
  },
};
const TIERS = { counting: 1, halves: 1, thirds: 2, quarters: 3 };
const AREAS = { counting: "logic", thirds: "logic", halves: "numbers", quarters: "numbers" };

const full = (skill: string) => `${SHARES}/skill/${skill}`;

interface Setup {
  readonly goal?: readonly GoalItem[];
  /** The skills of the preview, by the goal it is of; none, Thirds toward item 1 and Halves toward 2. */
  readonly preview?: (goal: readonly GoalItem[]) => { skill: string; goalItem: number }[];
  /** The attempt the learner has open outside a lesson. */
  readonly attempt?: string;
  /** ChooseNext answers only once this is given. */
  readonly chooseHold?: Promise<void>;
  /** The item of the goal the choice leads to. */
  readonly goalItem?: GoalItem;
}

interface Log {
  readonly previews: PreviewGoalRequest[];
  readonly chosen: ChooseNextRequest[];
}

const PREVIEW = (goal: readonly GoalItem[]) =>
  goal.length === 0
    ? []
    : [
        { skill: full("thirds"), goalItem: 1 },
        { skill: full("halves"), goalItem: goal.length > 1 ? 2 : 1 },
      ];

function routesOf(setup: Setup, log: Log) {
  return (router: ConnectRouter) => {
    router.service(ProgressService, {
      getCognitiveMap: () => ({
        modules: [
          {
            moduleId: SHARES,
            packageDigest: D1,
            skills: [{ skill: "counting", evidenceCount: 6, masteryBand: "b1" }],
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
        const goal = request.draft?.items ?? setup.goal ?? [];
        return {
          skills: (setup.preview ?? PREVIEW)(goal).map((each) => ({ ...each, moduleId: SHARES })),
        };
      },
      async chooseNext(request) {
        log.chosen.push(request);
        await setup.chooseHold;
        return {
          choice: {
            kind: ChoiceKind.TASK,
            choiceId: "c1",
            ...(setup.goalItem === undefined ? {} : { goalItem: setup.goalItem }),
          },
        };
      },
      beginAttempt: () => ({ attempt: { attemptId: "a9", packageDigest: D1 } }),
    });
    router.service(AccountService, {
      setGoal: (request) => ({
        profile: { profileId: "p1", owner: true, goal: { items: request.goal?.items ?? [] } },
      }),
    });
  };
}

async function renderNext(setup: Setup = {}) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  if (setup.attempt !== undefined) {
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: setup.attempt, digest: D1 });
  }
  const log: Log = { previews: [], chosen: [] };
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
    owner: true,
    goal: { items: [...(setup.goal ?? [])] },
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

/** The mosaic once it has drawn its cells. */
async function mosaic(): Promise<NovatrailSkillMosaic> {
  return vi.waitFor(() => {
    const element = document.querySelector("novatrail-skill-mosaic");
    if (element?.shadowRoot?.querySelector("button.tap") == null) throw new Error("no cells yet");
    return element;
  });
}

/** Next, once it takes a press: the goal card's row on the phone, the head's button from 600. */
async function next(): Promise<HTMLButtonElement> {
  await mosaic();
  return vi.waitFor(() => {
    const found = document.querySelector<HTMLButtonElement>(
      "button.nt-cog-next, button.nt-goal-next",
    );
    if (found === null || found.hasAttribute("aria-disabled")) throw new Error("no Next yet");
    return found;
  });
}

/** Opens Next's pop-over, once its preview is read. */
async function openNext(): Promise<HTMLElement> {
  await userEvent.click(await next());
  const pop = await screen.findByRole("dialog", { name: "Next from the tutor" });
  await waitFor(() => expect(pop.querySelector(".nt-sk")).toBeNull());
  return pop;
}

/** The words of each skill of the pop-over's list. */
function listed(pop: HTMLElement): string[] {
  return [...pop.querySelectorAll(".nt-goal-qi")].map((row) =>
    (row.textContent ?? "").replace(/\s+/g, " ").trim(),
  );
}

afterEach(async () => {
  cleanup();
  window.location.hash = "";
  vi.restoreAllMocks();
  await page.viewport(414, 896);
});

describe("Next on the cognitive map", () => {
  it("lists the first skills toward the goal, each its item, by one preview of the screen", async () => {
    const log = await renderNext({ goal: [areaItem("logic"), skillItem(full("quarters"))] });
    const row = await next();
    await waitFor(() =>
      expect(row.textContent?.replace(/\s+/g, " ")).toBe("Next: Thirds · Goal 1 · Fair shares"),
    );
    const pop = await openNext();
    expect(within(pop).getByRole("heading", { name: "Next from the tutor" })).toBeVisible();
    expect(within(pop).getByText("By the goal: Logic and reasoning, ★ Quarters")).toBeVisible();
    expect(listed(pop)).toEqual(["1 Thirds Goal 1 · Fair shares", "2 Halves Goal 2 · Fair shares"]);
    expect(within(pop).getByText(/^Two tasks of three lead to the goal/)).toBeVisible();
    expect(within(pop).getByRole("button", { name: "Start" })).toBeVisible();
    expect(within(pop).queryByRole("button", { name: "Set a goal" })).toBeNull();
    // The phone's row and the pop-over share the one preview, asked once for the screen.
    expect(log.previews).toHaveLength(1);
  });

  it("hangs from the head's button from 600 CSS px, the card having no row", async () => {
    await page.viewport(1024, 768);
    const log = await renderNext({ goal: [areaItem("logic")] });
    const button = await next();
    expect(button).toHaveClass("nt-cog-next");
    expect(button).toHaveAccessibleName("Next");
    expect(document.querySelector(".nt-goal-next")).toBeNull();
    const pop = await openNext();
    expect(listed(pop)[0]).toBe("1 Thirds Goal 1 · Fair shares");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await openNext();
    expect(log.previews).toHaveLength(1);
  });

  it("stands and takes no press while the map is read", async () => {
    await renderNext({ goal: [areaItem("logic")] });
    const row = document.querySelector<HTMLButtonElement>("button.nt-goal-next");
    expect(row).toHaveAttribute("aria-disabled", "true");
    row?.click();
    expect(screen.queryByRole("dialog")).toBeNull();
    await next();
  });

  it("asks the preview again only when the goal changes", async () => {
    const log = await renderNext({ goal: [areaItem("logic")] });
    await openNext();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    const sheet = await screen.findByRole("dialog", { name: "Goal for the tutor" });
    await userEvent.click(within(sheet).getByRole("button", { name: /^Numbers and counting/ }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const learners = () => log.previews.filter((each) => each.draft === undefined);
    await waitFor(() => expect(learners()).toHaveLength(2));
    expect(learners()[1]?.profileId).toBe("p1");
  });

  it("says which item leads to no skill now, and where none does, that every subject is led evenly", async () => {
    await renderNext({
      goal: [skillItem(full("counting")), areaItem("numbers")],
      preview: (goal) => (goal.length > 1 ? [{ skill: full("halves"), goalItem: 2 }] : []),
    });
    const pop = await openNext();
    expect(listed(pop)).toEqual(["1 Halves Goal 2 · Fair shares"]);
    expect(
      within(pop).getByText("Goal 1 leads to no skill now: its turn goes to the next item"),
    ).toBeVisible();
    cleanup();
    await renderNext({ goal: [skillItem(full("counting"))], preview: () => [] });
    const none = await openNext();
    expect(
      within(none).getByText(
        "No skill leads to the goal now: the tutor leads every subject evenly",
      ),
    ).toBeVisible();
    expect(none.querySelector(".nt-goal-qi")).toBeNull();
  });

  it("with no goal says the tutor leads every subject evenly, and Set a goal opens the sheet", async () => {
    const log = await renderNext();
    const pop = await openNext();
    expect(within(pop).getByText("No goal — the tutor leads every subject evenly")).toBeVisible();
    expect(
      within(pop).getByText(
        "Start chooses across all subjects. Reviews and probes come in their own time",
      ),
    ).toBeVisible();
    expect(log.previews).toEqual([]);
    await userEvent.click(within(pop).getByRole("button", { name: "Set a goal" }));
    const sheet = await screen.findByRole("dialog", { name: "Goal for the tutor" });
    expect(sheet).toBeVisible();
    await userEvent.click(within(sheet).getByRole("button", { name: "Cancel" }));
    const opener = await next();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("opens a skill's window from its row", async () => {
    await renderNext({ goal: [areaItem("logic")] });
    const pop = await openNext();
    await userEvent.click(within(pop).getByRole("button", { name: /Thirds/ }));
    const element = await mosaic();
    await waitFor(() => expect(element.selected).toBe(full("thirds")));
    expect(screen.queryByRole("dialog", { name: "Next from the tutor" })).toBeNull();
  });

  it("draws a skill the map does not as a row with no window to open", async () => {
    await renderNext({
      goal: [areaItem("logic")],
      preview: () => [
        { skill: full("elsewhere"), goalItem: 1 },
        { skill: full("thirds"), goalItem: 1 },
      ],
    });
    const pop = await openNext();
    expect(within(pop).getByText(full("elsewhere"))).toBeVisible();
    expect(within(pop).queryByRole("button", { name: /elsewhere/ })).toBeNull();
    expect(within(pop).getByRole("button", { name: /Thirds/ })).toBeVisible();
  });
});

describe("Start of Next", () => {
  it("asks the engine's choice across all the modules, and notes the task begun from the map toward its item", async () => {
    const log = await renderNext({ goal: [areaItem("logic")], goalItem: areaItem("logic") });
    const pop = await openNext();
    await userEvent.click(within(pop).getByRole("button", { name: "Start" }));
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(log.chosen).toHaveLength(1);
    expect(log.chosen[0]?.moduleId).toBe("");
    expect(log.chosen[0]?.skill).toBe("");
    expect(originOf("a9")).toEqual({
      map: true,
      across: true,
      goal: { kind: "area", value: "logic" },
    });
  });

  it("names a skill's item by its title on the map", async () => {
    await renderNext({
      goal: [skillItem(full("quarters"))],
      goalItem: skillItem(full("quarters")),
    });
    const pop = await openNext();
    await userEvent.click(within(pop).getByRole("button", { name: "Start" }));
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(originOf("a9")?.goal).toEqual({
      kind: "skill",
      value: full("quarters"),
      title: "Quarters",
    });
  });

  it("takes the press at once: the cover, the wait for the task after 0.3 s", async () => {
    let answer = () => {};
    const log = await renderNext({ chooseHold: new Promise((done) => (answer = done)) });
    const pop = await openNext();
    await userEvent.click(within(pop).getByRole("button", { name: "Start" }));
    await waitFor(() => expect(document.querySelector(".nt-opening")).not.toBeNull());
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    expect(document.querySelector(".nt-opening-words")).toHaveTextContent(
      "Getting the task ready…",
    );
    await waitFor(() => expect(log.chosen).toHaveLength(1));
    answer();
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
  });

  it("warns that the open attempt closes, asking nothing on Cancel, and Next has the focus back", async () => {
    const log = await renderNext({ attempt: "a1" });
    const pop = await openNext();
    await userEvent.click(within(pop).getByRole("button", { name: "Start" }));
    const warning = within(await screen.findByRole("alertdialog", { name: "Start a new task?" }));
    await userEvent.click(warning.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(log.chosen).toEqual([]);
    expect(document.activeElement).toBe(await next());
    await userEvent.click(within(await openNext()).getByRole("button", { name: "Start" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Start" }),
    );
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(log.chosen.map((request) => request.moduleId)).toEqual([""]);
  });
});

describe("Next's layout", () => {
  it("cuts nothing from 320 to 1280 CSS px, its sizes never jumping", async () => {
    await renderNext({ goal: [areaItem("logic"), skillItem(full("quarters"))] });
    await next();
    let size: number | undefined;
    for (let width = 320; width <= 1280; width += 40) {
      await page.viewport(width, 800);
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
      const button = await next();
      await userEvent.click(button);
      const pop = await screen.findByRole("dialog", { name: "Next from the tutor" });
      await waitFor(() => expect(pop.querySelector(".nt-sk")).toBeNull());
      expect(overflows(), `at ${width} px`).toEqual([]);
      const start = within(pop).getByRole("button", { name: "Start" });
      // Its own height, not its box while the pop-over grows in.
      const now = Number.parseFloat(getComputedStyle(start).height);
      if (size !== undefined)
        expect(Math.abs(now - size), `at ${width} px: ${size} to ${now}`).toBeLessThan(1);
      size = now;
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
  });
});
