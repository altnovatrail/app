// Next on the cognitive map, in the browser: the head's button from 600 CSS px and the goal card's
// row below, each opening "Next from the tutor" — the goal it is toward, the learner's preview of
// the goal, asked once for the screen and again only when the goal changes, its rows taking no
// press, and the rule of two tasks of three —; with no goal, why there is no list, and Start alone;
// and Start, the engine's choice across all the modules with no module named, its press taken at
// once, after the warning where an attempt is open, the task it begins noted as begun from the map,
// across the modules, toward the goal's area the choice names — with api on connect-es's router.
import {
  AccountService,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  ChoiceKind,
  type GoalItem,
  GoalItemSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type ChooseNextRequest,
  LearningService,
  type PreviewGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import { ProgressService } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { formatHash } from "../app/hash.ts";
import { COGNITIVE_MAP, TASK } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import type { Language } from "../i18n/language.ts";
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
import { ability, drawnProfile } from "../test/abilities.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { CognitiveMapRoute } from "./CognitiveMapScreen.tsx";
import { areaItem } from "./goal.ts";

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
  /** The goal's area. */
  readonly goal?: string;
  /** The skills of the preview, or its failure thrown; none, Thirds and Halves. */
  readonly preview?: () => { skill: string }[];
  /** What the preview waits for. */
  readonly previewHold?: Promise<void>;
  /** The language of the screen; none, English. */
  readonly language?: Language;
  /** The attempt the learner has open outside a lesson. */
  readonly attempt?: string;
  /** ChooseNext answers only once this is given. */
  readonly chooseHold?: Promise<void>;
  /** What the choice leads to of the goal. */
  readonly goalItem?: GoalItem;
}

interface Log {
  readonly previews: PreviewGoalRequest[];
  readonly chosen: ChooseNextRequest[];
}

const PREVIEW = () => [{ skill: full("thirds") }, { skill: full("halves") }];

function routesOf(setup: Setup, log: Log) {
  return (router: ConnectRouter) => {
    router.service(ProgressService, {
      getAbilityProfile: () => ({
        abilities: [ability("logic", SHARES, 70, 30), ability("numbers", SHARES, 50, 30)],
      }),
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
      async previewGoal(request) {
        log.previews.push(request);
        await setup.previewHold;
        return {
          skills: (setup.preview ?? PREVIEW)().map((each) => ({ ...each, moduleId: SHARES })),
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
    ...(setup.goal === undefined ? {} : { goal: { items: [areaItem(setup.goal)] } }),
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
      setup.language,
    ),
  );
  return log;
}

/** Next, once it takes a press: the goal card's row on the phone, the head's button from 600. */
async function next(): Promise<HTMLButtonElement> {
  await drawnProfile();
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
  it("lists the first skills toward the goal, each its place and module, by one preview of the screen", async () => {
    const log = await renderNext({ goal: "logic" });
    const row = await next();
    await waitFor(() =>
      expect(row.textContent?.replace(/\s+/g, " ")).toBe("Next: Thirds · Fair shares"),
    );
    const pop = await openNext();
    expect(within(pop).getByRole("heading", { name: "Next from the tutor" })).toBeVisible();
    expect(
      within(pop).getByText(
        "The tutor will start with these, toward the goal “Logic and reasoning”",
      ),
    ).toBeVisible();
    expect(listed(pop)).toEqual(["1 Thirds Fair shares", "2 Halves Fair shares"]);
    expect(within(pop).getByText(/^Two tasks of three lead to the goal/)).toBeVisible();
    expect(within(pop).getByRole("button", { name: "Start" })).toBeVisible();
    // The phone's row and the pop-over share the one preview, asked once for the screen.
    expect(log.previews).toHaveLength(1);
    expect(log.previews[0]?.draft).toBeUndefined();
  });

  it("draws its rows as no buttons: a skill of the preview takes no press", async () => {
    await renderNext({
      goal: "logic",
      preview: () => [{ skill: full("elsewhere") }, { skill: full("thirds") }],
    });
    const pop = await openNext();
    expect(listed(pop)).toEqual([`1 ${full("elsewhere")} Fair shares`, "2 Thirds Fair shares"]);
    expect(pop.querySelector(".nt-goal-qs button")).toBeNull();
    expect(within(pop).queryByRole("button", { name: /Thirds/ })).toBeNull();
    await userEvent.click(within(pop).getByText("Thirds"));
    expect(screen.queryByRole("dialog", { name: "Logic and reasoning" })).toBeNull();
  });

  it("hangs from the head's button from 600 CSS px, the card having no row", async () => {
    await page.viewport(1024, 768);
    const log = await renderNext({ goal: "logic" });
    const button = await next();
    expect(button).toHaveClass("nt-cog-next");
    expect(button).toHaveAccessibleName("Next");
    expect(document.querySelector(".nt-goal-next")).toBeNull();
    const pop = await openNext();
    expect(listed(pop)[0]).toBe("1 Thirds Fair shares");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await openNext();
    expect(log.previews).toHaveLength(1);
  });

  it("stands and takes no press while the map is read", async () => {
    await renderNext({ goal: "logic" });
    const row = document.querySelector<HTMLButtonElement>("button.nt-goal-next");
    expect(row).toHaveAttribute("aria-disabled", "true");
    row?.click();
    expect(screen.queryByRole("dialog")).toBeNull();
    await next();
  });

  it("asks the preview again only when the goal changes", async () => {
    const log = await renderNext({ goal: "logic" });
    await openNext();
    await userEvent.keyboard("{Escape}");
    const card = await drawnProfile();
    const row = [...card.querySelectorAll<HTMLButtonElement>("button.nt-cog-ab")].find(
      (each) => each.querySelector(".nt-cog-ab-n")?.textContent === "Numbers and counting",
    );
    await userEvent.click(row as HTMLButtonElement);
    const window = await screen.findByRole("dialog", { name: "Numbers and counting" });
    // A click of the DOM, not of the pointer at the button's place: the sheet slides in from the
    // bottom, and a pointer on a slow Firefox can land beside it, on the backdrop that closes it.
    within(window).getByRole("button", { name: "★ Make it the goal instead" }).click();
    await waitFor(() => expect(log.previews).toHaveLength(2), { timeout: 5000 });
    expect(log.previews[1]?.profileId).toBe("p1");
  });

  it("names the goal alone, promising no list, where no skill leads to it now", async () => {
    await renderNext({ goal: "logic", preview: () => [] });
    const none = await openNext();
    expect(none.querySelector(".nt-cog-queue-sub")?.textContent).toBe(
      "The goal “Logic and reasoning”",
    );
    expect(
      within(none).getByText(
        "No skill leads to the goal now: the tutor leads every subject evenly",
      ),
    ).toBeVisible();
    expect(none.querySelector(".nt-goal-qi")).toBeNull();
    expect(within(none).queryByText(/^Two tasks of three/)).toBeNull();
    expect(within(none).getByRole("button", { name: "Start" })).toBeVisible();
  });

  it.each([
    ["the iPad", 1194, 834],
    ["the iPad upright", 834, 1194],
    ["the phone", 390, 844],
    ["a narrow phone", 320, 568],
  ])(
    "keeps its height on %s as the list comes in the place of its shapes",
    async (_, width, height) => {
      await page.viewport(width, height);
      let come = () => {};
      await renderNext({
        goal: "logic",
        preview: () =>
          ["thirds", "halves", "counting", "quarters", "fifths"].map((id) => ({ skill: full(id) })),
        previewHold: new Promise((resolve) => {
          come = resolve;
        }),
      });
      await userEvent.click(await next());
      const pop = await screen.findByRole("dialog", { name: "Next from the tutor" });
      expect(pop.querySelectorAll(".nt-goal-qi .nt-goal-qi-sw.nt-sk")).toHaveLength(5);
      const heights = () =>
        [pop, pop.querySelector<HTMLElement>(".nt-goal-qs")].map((each) => each?.offsetHeight);
      const before = heights();
      come();
      await waitFor(() => expect(pop.querySelector(".nt-sk")).toBeNull());
      expect(heights()).toEqual(before);
    },
  );

  it("keeps the words of a list over a preview that failed, which Try again may still bring", async () => {
    let down = true;
    await renderNext({
      goal: "logic",
      preview: () => {
        if (down) throw new ConnectError("down", Code.Unavailable);
        return [];
      },
    });
    const pop = await openNext();
    const by = pop.querySelector(".nt-cog-queue-sub");
    expect(by?.textContent).toBe(
      "The tutor will start with these, toward the goal “Logic and reasoning”",
    );
    down = false;
    await userEvent.click(within(pop).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(by?.textContent).toBe("The goal “Logic and reasoning”"));
  });

  it("names the goal alone in Russian too", async () => {
    await renderNext({ goal: "logic", preview: () => [], language: "ru" });
    await userEvent.click(await next());
    const pop = await screen.findByRole("dialog", { name: "Дальше от наставника" });
    await waitFor(() =>
      expect(pop.querySelector(".nt-cog-queue-sub")?.textContent).toBe(
        "Цель «Логика и рассуждение»",
      ),
    );
  });

  it("with no goal says the tutor leads every subject evenly, Start alone", async () => {
    const log = await renderNext();
    const pop = await openNext();
    expect(within(pop).getByText("No goal — the tutor leads every subject evenly")).toBeVisible();
    expect(
      within(pop).getByText(
        "Start chooses across all subjects. Reviews and probes come in their own time",
      ),
    ).toBeVisible();
    expect(pop.querySelectorAll(".nt-cog-queue-acts button")).toHaveLength(1);
    expect(log.previews).toEqual([]);
  });
});

describe("Start of Next", () => {
  it("asks the engine's choice across all the modules, and notes the task begun from the map toward its item", async () => {
    const log = await renderNext({ goal: "logic", goalItem: areaItem("logic") });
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

  it("notes no goal for a choice that names a skill", async () => {
    await renderNext({
      goal: "logic",
      goalItem: create(GoalItemSchema, { item: { case: "skill", value: full("quarters") } }),
    });
    const pop = await openNext();
    await userEvent.click(within(pop).getByRole("button", { name: "Start" }));
    await waitFor(() => expect(window.location.hash).toBe(formatHash(TASK)));
    expect(originOf("a9")).toEqual({ map: true, across: true });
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
  // Twenty-five widths, each with the pop-over opened and closed over the profile: more than the
  // default time under the load of the whole suite.
  it("cuts nothing from 320 to 1280 CSS px, its sizes never jumping", async () => {
    await renderNext({ goal: "logic" });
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
  }, 30_000);
});
