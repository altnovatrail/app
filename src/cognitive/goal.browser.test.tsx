// The goal for the tutor on the cognitive map, in the browser: its bar — the items with how far
// each is or why it leads to no skill now, "No goal", the first skill toward the goal by the
// learner's preview, Change or Set a goal for the owner's profile alone —; its sheet — areas and
// skills added, moved and taken out, the search and its examples, a full goal, the draft's preview
// with the adult's action, asked once after a run of changes and never for an empty draft, Save by
// one SetGoal under the wait of a task's opening, Cancel and Escape sending nothing, a failed
// preview and a failed save —; the star of a skill's window, which sets the goal at once under the
// same wait, opens the sheet on a full goal and says so over the map where it failed; and nothing
// of it cut from 320 to 1280 CSS px — with api on connect-es's router.
import "@altnovatrail/skill-map/mosaic";
import {
  AccountService,
  ProfileSchema,
  type SetGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  LearningService,
  type PreviewGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import { ProgressService } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { NovatrailSkillMosaic } from "@altnovatrail/skill-map/mosaic";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import { COGNITIVE_MAP } from "../app/router.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { LessonProvider } from "../lesson/LessonContext.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { setAccount } from "../storage/registry.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { overflows } from "../test/a11y.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { CognitiveMapRoute } from "./CognitiveMapScreen.tsx";
import { areaItem, itemKey, skillItem } from "./goal.ts";

const SHARES = "example/fair-shares";
const D1 = `sha256:${"1".repeat(64)}`;

function view(json: unknown) {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: "0.6" };
}

/**
 * Counting and Halves mastered; Thirds and Shapes a step away; Quarters and Mirrors two steps,
 * Eighths three; Weighing a skill with no task for the learner.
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
const keys = (items: readonly GoalItem[]) => items.map(itemKey);

interface Setup {
  readonly goal?: readonly GoalItem[];
  /** The profile is a child's, not the owner's. */
  readonly child?: boolean;
  /** Each answer of SetGoal: true fails. The last stands for the rest; none, each succeeds. */
  readonly setFails?: readonly boolean[];
  /** Each answer of the adult's PreviewGoal: true fails. The last stands for the rest. */
  readonly previewFails?: readonly boolean[];
  /** SetGoal answers only once this is given. */
  readonly setHold?: Promise<void>;
}

interface Log {
  readonly set: SetGoalRequest[];
  readonly previews: PreviewGoalRequest[];
}

function routesOf(setup: Setup, log: Log) {
  const nth = (answers: readonly boolean[] | undefined, n: number) =>
    answers?.[Math.min(n, answers.length) - 1] === true;
  return (router: ConnectRouter) => {
    router.service(ProgressService, {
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
        const adult = log.previews.filter((each) => each.action === Action.ADULT).length;
        if (request.action === Action.ADULT && nth(setup.previewFails, adult)) {
          throw new ConnectError("down", Code.Internal);
        }
        const first = request.draft?.items[0] ?? setup.goal?.[0];
        return first === undefined
          ? { skills: [] }
          : { skills: [{ skill: full("thirds"), moduleId: SHARES, goalItem: 1 }] };
      },
    });
    router.service(AccountService, {
      async setGoal(request) {
        log.set.push(request);
        await setup.setHold;
        if (nth(setup.setFails, log.set.length)) throw new ConnectError("down", Code.Internal);
        return {
          profile: { profileId: "p1", owner: true, goal: { items: request.goal?.items ?? [] } },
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
    goal: { items: [...(setup.goal ?? [])] },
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

/** The bar of the goal, once its items are drawn. */
async function bar(): Promise<HTMLElement> {
  const found = await screen.findByRole("region", { name: "Goal for the tutor" });
  await waitFor(() => expect(found.querySelector(".nt-goal-sk")).toBeNull());
  return found;
}

/** The text of each chip of the bar. */
function chips(region: HTMLElement): string[] {
  return [...region.querySelectorAll(".nt-goal-chip")].map((chip) =>
    (chip.textContent ?? "").replace(/\s+/g, " ").trim(),
  );
}

/** Opens the goal's sheet by its button. */
async function openSheet(name = "Change"): Promise<HTMLElement> {
  const region = await bar();
  await userEvent.click(within(region).getByRole("button", { name }));
  return screen.findByRole("dialog", { name: "Goal for the tutor" });
}

/** The names of the draft's items, in order. */
function drafted(sheet: HTMLElement): string[] {
  return [...sheet.querySelectorAll(".nt-goal-item-n")].map((name) => name.textContent ?? "");
}

const adultPreviews = (log: Log) => log.previews.filter((each) => each.action === Action.ADULT);

/** The mosaic once it has drawn its cells. */
async function mosaic(): Promise<NovatrailSkillMosaic> {
  return vi.waitFor(() => {
    const element = document.querySelector("novatrail-skill-mosaic");
    if (element?.shadowRoot?.querySelector("button.tap") == null) throw new Error("no cells yet");
    return element;
  });
}

/** Opens a skill's window by its cell, unless it is open, and gives its star's button with its words. */
async function star(name: string, label: string): Promise<HTMLButtonElement> {
  const element = await mosaic();
  const root = element.shadowRoot as ShadowRoot;
  const cell = [...root.querySelectorAll<HTMLButtonElement>("button.tap")].find((button) =>
    (button.textContent ?? "").startsWith(name),
  );
  if (cell === undefined) throw new Error(`no cell «${name}»`);
  if (root.querySelector("dialog.pop[open] .pop-title")?.textContent !== name) cell.click();
  return vi.waitFor(() => {
    if (root.querySelector("dialog.pop .pop-title")?.textContent !== name) {
      throw new Error(`no window of «${name}» yet`);
    }
    const found = root.querySelector<HTMLButtonElement>('dialog.pop button[data-act="goal"]');
    if (!(found?.textContent ?? "").includes(label)) throw new Error(`no star «${label}» yet`);
    return found as HTMLButtonElement;
  });
}

afterEach(() => {
  cleanup();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("the goal's bar", () => {
  it("shows each item with how far it is, and the first skill toward the goal by the learner's preview", async () => {
    const log = await renderGoal({ goal: [areaItem("logic"), skillItem(full("quarters"))] });
    const region = await bar();
    expect(chips(region)).toEqual([
      "1Goal 1: Logic and reasoning 1 of 2",
      "2Goal 2: Quarters 2 steps",
    ]);
    await waitFor(() =>
      expect(region.querySelector(".nt-goal-next")?.textContent).toBe(
        "Next: Thirds · Goal 1 · Fair shares",
      ),
    );
    expect(log.previews).toHaveLength(1);
    expect(log.previews[0]?.action).toBe(Action.LEARNING);
    expect(log.previews[0]?.draft).toBeUndefined();
    expect(within(region).getByRole("button", { name: "Change" })).toBeVisible();
  });

  it("says why an item leads to no skill now, a mastered skill's dashed", async () => {
    await renderGoal({ goal: [skillItem(full("counting"))] });
    const region = await bar();
    expect(chips(region)).toEqual(["1Goal 1: Counting mastered · no skill now"]);
    expect(region.querySelector(".nt-goal-chip")?.hasAttribute("data-none")).toBe(true);
  });

  it("says there is no goal, offers Set a goal and asks no preview", async () => {
    const log = await renderGoal();
    const region = await bar();
    expect(within(region).getByText(/^No goal — /)).toBeVisible();
    expect(within(region).getByRole("button", { name: "Set a goal" })).toBeVisible();
    expect(region.querySelector(".nt-goal-next")?.textContent).toBe("Next: Every subject evenly");
    await mosaic();
    expect(log.previews).toEqual([]);
  });

  it("offers no change of the goal in a profile not the owner's: no button, no star", async () => {
    await renderGoal({ child: true, goal: [areaItem("logic")] });
    const region = await bar();
    expect(chips(region)).toHaveLength(1);
    expect(within(region).queryByRole("button", { name: /^(Change|Set a goal)$/ })).toBeNull();
    const element = await mosaic();
    expect(element.hasAttribute("goal-edit")).toBe(false);
  });
});

describe("the goal's sheet", () => {
  it("adds, moves and takes out items, and saves the draft by one SetGoal", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")] });
    const sheet = await openSheet();
    expect(drafted(sheet)).toEqual(["Logic and reasoning"]);
    expect(within(sheet).getByRole("heading", { name: "In the goal · 1 of 3" })).toBeVisible();

    await userEvent.click(
      within(sheet).getByRole("button", { name: /^Space and shapes ?, 0 of 2 mastered$/ }),
    );
    expect(
      within(sheet).getByRole("button", { name: /^Space and shapes ?, Goal 2, 0 of 2 mastered$/ }),
    ).toHaveAttribute("aria-pressed", "true");
    // The examples: two steps away or more, an area of the draft left out.
    const offered = [...sheet.querySelectorAll(".nt-goal-offer-n")].map((n) => n.textContent);
    expect(offered).toEqual(["Quarters", "Eighths"]);
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Add the skill “Quarters” to the goal" }),
    );
    expect(drafted(sheet)).toEqual(["Logic and reasoning", "Space and shapes", "Quarters"]);

    const moves = within(sheet).getAllByRole("button", { name: "Move up" });
    expect(moves[0]).toBeDisabled();
    await userEvent.click(moves[2] as HTMLElement);
    expect(drafted(sheet)).toEqual(["Logic and reasoning", "Quarters", "Space and shapes"]);
    await userEvent.click(
      within(sheet).getAllByRole("button", { name: "Remove from the goal" })[0] as HTMLElement,
    );
    expect(drafted(sheet)).toEqual(["Quarters", "Space and shapes"]);

    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(log.set).toHaveLength(1);
    expect(log.set[0]?.profileId).toBe("p1");
    expect(keys(log.set[0]?.goal?.items ?? [])).toEqual(
      keys([skillItem(full("quarters")), areaItem("space")]),
    );
    expect(chips(await bar())).toEqual([
      "1Goal 1: Quarters 2 steps",
      "2Goal 2: Space and shapes 0 of 2",
    ]);
    expect(screen.getByRole("button", { name: "Change" })).toHaveFocus();
  });

  it("lets the draft go on Cancel and Escape, and sends nothing for a draft the goal already is", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")] });
    let sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole("button", { name: /^Numbers and counting ?,/ }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    sheet = await openSheet();
    expect(drafted(sheet)).toEqual(["Logic and reasoning"]);
    await userEvent.click(within(sheet).getByRole("button", { name: /^Numbers and counting ?,/ }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(log.set).toEqual([]);
  });

  it("finds a skill by its title, or says why it is not offered", async () => {
    await renderGoal();
    const sheet = await openSheet("Set a goal");
    const box = within(sheet).getByRole("searchbox", { name: "A skill ★" });
    await userEvent.type(box, "EIGH");
    expect(within(sheet).getByRole("status")).toHaveTextContent("Found");
    expect([...sheet.querySelectorAll(".nt-goal-offer-n")].map((n) => n.textContent)).toEqual([
      "Eighths",
    ]);
    await userEvent.clear(box);
    await userEvent.type(box, "count");
    expect(within(sheet).getByRole("status")).toHaveTextContent("Mastered already");
    expect(sheet.querySelectorAll(".nt-goal-offer")).toHaveLength(0);
    await userEvent.clear(box);
    await userEvent.type(box, "zebra");
    expect(within(sheet).getByRole("status")).toHaveTextContent("Nothing found");
  });

  it("takes no fourth item: the areas not in it and Add are shut", async () => {
    await renderGoal({
      goal: [areaItem("logic"), areaItem("numbers"), skillItem(full("mirrors"))],
    });
    const sheet = await openSheet();
    expect(within(sheet).getByRole("button", { name: /^Space and shapes ?,/ })).toBeDisabled();
    expect(
      within(sheet).getByRole("button", { name: /^Logic and reasoning ?, Goal 1,/ }),
    ).toBeEnabled();
    await userEvent.type(within(sheet).getByRole("searchbox"), "quar");
    expect(
      within(sheet).getByRole("button", { name: "Add the skill “Quarters” to the goal" }),
    ).toBeDisabled();
  });

  it("previews the draft with the adult's action, once after a run of changes, and never an empty draft", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")] });
    const sheet = await openSheet();
    await waitFor(() => expect(adultPreviews(log)).toHaveLength(1));
    expect(keys(adultPreviews(log)[0]?.draft?.items ?? [])).toEqual(keys([areaItem("logic")]));
    await within(sheet).findByText("Thirds");

    // Three changes well within the delay, each drawn before the next: one preview, of the last.
    for (const name of [
      /^Numbers and counting ?,/,
      /^Space and shapes ?,/,
      /^Numbers and counting ?,/,
    ]) {
      within(sheet).getByRole<HTMLButtonElement>("button", { name }).click();
      await new Promise((done) => setTimeout(done, 0));
    }
    await waitFor(() => expect(adultPreviews(log)).toHaveLength(2));
    expect(keys(adultPreviews(log)[1]?.draft?.items ?? [])).toEqual(
      keys([areaItem("logic"), areaItem("space")]),
    );
    expect(adultPreviews(log)[1]?.profileId).toBe("p1");
    const preview = within(sheet).getByRole("region", { name: "The tutor will start with" });
    expect(await within(preview).findByText("Goal 1 · Fair shares")).toBeVisible();

    await userEvent.click(within(sheet).getByRole("button", { name: "Remove goal" }));
    expect(within(preview).getByText(/^With no goal the tutor leads/)).toBeVisible();
    await new Promise((done) => setTimeout(done, 400));
    expect(adultPreviews(log)).toHaveLength(2);
  });

  it("says a preview failed, with Try again, and saves all the same", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")], previewFails: [true, false] });
    const sheet = await openSheet();
    const preview = within(sheet).getByRole("region", { name: "The tutor will start with" });
    const retry = await within(preview).findByRole("button", { name: "Try again" });
    expect(within(preview).getByRole("alert")).toBeVisible();
    await userEvent.click(retry);
    expect(await within(preview).findByText("Thirds")).toBeVisible();
    expect(adultPreviews(log)).toHaveLength(2);

    await userEvent.click(within(sheet).getByRole("button", { name: /^Numbers and counting ?,/ }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(log.set).toHaveLength(1));
  });

  it("covers itself with the wait while its save is on its way: Cancel and Escape wait for it", async () => {
    let answer = () => {};
    const log = await renderGoal({
      goal: [areaItem("logic")],
      setHold: new Promise<void>((done) => {
        answer = done;
      }),
    });
    const sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole("button", { name: /^Numbers and counting ?,/ }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    // Taken at once: the wait's clear cover over the sheet, its words once it passes 0.3 s.
    const cover = sheet.querySelector(".nt-opening");
    expect(cover).not.toBeNull();
    expect(sheet.querySelector(".nt-opening-card")).toBeNull();
    expect(
      await within(sheet).findByText("Saving the goal…", { selector: ".nt-opening-words" }),
    ).toBeVisible();
    // The keyboard reaches what the cover hides from a tap: the draft stays the one sent.
    within(sheet).getByRole<HTMLButtonElement>("button", { name: "Cancel" }).click();
    within(sheet)
      .getAllByRole<HTMLButtonElement>("button", { name: "Remove from the goal" })[1]
      ?.click();
    expect(drafted(sheet)).toEqual(["Logic and reasoning", "Numbers and counting"]);
    // A second Escape the browser may close the dialog on, whatever its cancel says.
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(sheet.querySelector(".nt-opening")).not.toBeNull();
    answer();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(log.set).toHaveLength(1);
    expect(chips(await bar())).toHaveLength(2);
  });

  it("keeps the sheet and its draft where the save failed, and saves again", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")], setFails: [true, false] });
    const sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole("button", { name: /^Numbers and counting ?,/ }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    expect(await within(sheet).findByText(/^The goal was not saved\./)).toBeVisible();
    expect(drafted(sheet)).toEqual(["Logic and reasoning", "Numbers and counting"]);
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(log.set).toHaveLength(2);
    expect(chips(await bar())).toHaveLength(2);
  });
});

describe("the goal's layout", () => {
  it("cuts nothing from 320 to 1280 CSS px, its sizes never jumping", async () => {
    await renderGoal({
      goal: [areaItem("numbers"), skillItem(full("eighths")), skillItem(full("counting"))],
    });
    const sheet = await openSheet();
    const title = within(sheet).getByRole("heading", { level: 2 });
    let size: number | undefined;
    try {
      for (let width = 320; width <= 1280; width += 40) {
        await page.viewport(width, 800);
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
        expect(overflows(), `at ${width} px`).toEqual([]);
        const now = Number.parseFloat(getComputedStyle(title).fontSize);
        if (size !== undefined) expect(Math.abs(now - size), `at ${width} px`).toBeLessThan(1);
        size = now;
      }
    } finally {
      await page.viewport(414, 896);
    }
  });
});

describe("the star of a skill's window", () => {
  it("makes the skill the goal's last item at once, and takes it out", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")] });
    await bar();
    (await star("Mirrors", "Make it the goal")).click();
    await waitFor(() => expect(log.set).toHaveLength(1));
    expect(keys(log.set[0]?.goal?.items ?? [])).toEqual(
      keys([areaItem("logic"), skillItem(full("mirrors"))]),
    );
    await waitFor(async () => expect(chips(await bar())).toHaveLength(2));

    (await star("Mirrors", "Remove from the goal")).click();
    await waitFor(() => expect(log.set).toHaveLength(2));
    expect(keys(log.set[1]?.goal?.items ?? [])).toEqual(keys([areaItem("logic")]));
  });

  it("takes the press at once: the wait's cover, its words after 0.3 s, the window back once it is set", async () => {
    let answer = () => {};
    const log = await renderGoal({
      goal: [areaItem("logic")],
      setHold: new Promise<void>((done) => {
        answer = done;
      }),
    });
    await bar();
    const element = await mosaic();
    const add = await star("Mirrors", "Make it the goal");
    const pressed = performance.now();
    add.click();
    await waitFor(() => expect(document.querySelector(".nt-opening")).not.toBeNull());
    // The window gives way to the wait, as Practise's does, at the mosaic's next drawing.
    await vi.waitFor(() =>
      expect(element.shadowRoot?.querySelector("dialog.pop[open]")).toBeNull(),
    );
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    await waitFor(() =>
      expect(document.querySelector(".nt-opening-words")).toHaveTextContent("Saving the goal…"),
    );
    expect(performance.now() - pressed).toBeGreaterThanOrEqual(250);
    expect(log.set).toHaveLength(1);
    answer();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    // Back by itself, not by a tap: with its star's new words.
    await vi.waitFor(() => {
      const shown = element.shadowRoot?.querySelector("dialog.pop[open]");
      expect(shown?.querySelector(".pop-title")).toHaveTextContent("Mirrors");
      expect(shown?.querySelector('button[data-act="goal"]')).toHaveTextContent(
        "Remove from the goal",
      );
    });
    expect(chips(await bar())).toHaveLength(2);
  });

  it("opens the sheet on the skill where the goal is full", async () => {
    const log = await renderGoal({
      goal: [areaItem("logic"), areaItem("numbers"), areaItem("space")],
    });
    await bar();
    (await star("Mirrors", "The goal is full — change")).click();
    const sheet = await screen.findByRole("dialog", { name: "Goal for the tutor" });
    expect(within(sheet).getByRole("searchbox")).toHaveValue("Mirrors");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The window that opened the sheet is gone: the focus goes to Change.
    expect(screen.getByRole("button", { name: "Change" })).toHaveFocus();
    expect(log.set).toEqual([]);
  });

  it("says over the map that the goal was not saved, and tries again", async () => {
    const log = await renderGoal({ goal: [areaItem("logic")], setFails: [true, false] });
    await bar();
    (await star("Mirrors", "Make it the goal")).click();
    const alert = await screen.findByText(/^The goal was not saved\./);
    const element = await mosaic();
    await vi.waitFor(() =>
      expect(element.shadowRoot?.querySelector("dialog.pop[open]")).toBeNull(),
    );
    const retry = within(alert.parentElement as HTMLElement).getByRole("button", {
      name: "Try again",
    });
    await waitFor(() => expect(retry).toHaveFocus());
    await userEvent.click(retry);
    await waitFor(() => expect(screen.queryByText(/^The goal was not saved\./)).toBeNull());
    // The window comes back on its skill, as after a star that went through at once.
    await vi.waitFor(() =>
      expect(element.shadowRoot?.querySelector("dialog.pop[open] .pop-title")).toHaveTextContent(
        "Mirrors",
      ),
    );
    expect(log.set).toHaveLength(2);
    expect(chips(await bar())).toHaveLength(2);
  });
});
