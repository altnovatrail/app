// The tutor's letter on Portrait in the browser, for its adult reader: read with the indicators the
// first time the tab opens, by the learner's action in the device's zone; the month's letter, due,
// written once by that opening, its shapes meanwhile and its line at the card's bottom; the letter
// with its chips, books and the line of who wrote it; Refresh, shut at once while it writes and by
// every cause, with why; no letter yet — too few tasks, AI closed —; a failed writing with Try
// again, by the same key where api may have had it and a new one where it answered; another
// profile read anew; nothing for a profile whose learner is not the reader; its actions — the
// hardest skill into the goal and out, the sheet where the goal is full, a goal not saved with Try
// again —, its chips opening the window of their ability; and the report of its words — with api
// on connect-es's router. Review's task is the screen's own test.
import {
  AccountService,
  type SetGoalRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Action,
  AttemptService,
  ProblemKind,
  type ReportProblemRequest,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause, type GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  type GetCognitiveMapResponseSchema,
  type GetPortraitLetterRequest,
  type GetPortraitLetterResponseSchema,
  LetterOccasion,
  type PortraitLetterSchema,
  ProgressService,
  type WritePortraitLetterRequest,
  type WritePortraitLetterResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { type Api, createApi } from "../api/client.ts";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import { PackageChecks } from "../packages/checks.ts";
import { DeviceFiles } from "../packages/files.ts";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { ability } from "../test/abilities.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { CognitiveMapScreen } from "./CognitiveMapScreen.tsx";
import { areaItem, skillItem } from "./goal.ts";
import { deviceZone } from "./read.ts";

const SHARES = "example/fair-shares";
const D1 = `sha256:${"1".repeat(64)}`;
const COUNTING = `${SHARES}/skill/counting`;
const THIRDS = `${SHARES}/skill/thirds`;
const HALVES = `${SHARES}/skill/halves`;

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

/** The map: Counting mastered, of three that can be. */
const MAP = {
  modules: [
    {
      moduleId: SHARES,
      packageDigest: D1,
      skills: [{ skill: "counting", evidenceCount: 6, masteryBand: "b1" }],
    },
  ],
};

type Letter = MessageInitShape<typeof PortraitLetterSchema>;
type Read = MessageInitShape<typeof GetPortraitLetterResponseSchema>;
type Written = MessageInitShape<typeof WritePortraitLetterResponseSchema>;

/** A letter in the middle of a month, so that its month is the same in every zone. */
function letterOf(at: string, words = "Counting"): Letter {
  return {
    paragraphs: [
      {
        pieces: [
          { text: "Logic", name: { case: "area", value: "logic" } },
          { text: " is going best: " },
          { text: words, name: { case: "skill", value: COUNTING } },
          { text: " holds." },
        ],
      },
      {
        pieces: [
          { text: "The hardest place is " },
          { text: "Thirds", name: { case: "skill", value: THIRDS } },
          { text: ", before " },
          { text: "Halves", name: { case: "skill", value: HALVES } },
          { text: "." },
        ],
      },
      { pieces: [{ text: "A piece of advice: one task a day." }] },
    ],
    books: [
      { moduleId: SHARES, title: "Figures for Fun", author: "A. Writer", why: "Puzzles." },
      { moduleId: SHARES, title: "Shapes", author: "B. Writer", why: "Symmetry." },
    ],
    hardSkill: THIRDS,
    writtenAt: timestampFromDate(new Date(at)),
    taskCount: 46,
    essayCount: 3,
    language: "en",
  };
}

const NOVEMBER = letterOf("2026-11-14T12:00:00Z");
const DECEMBER = letterOf("2026-12-15T12:00:00Z");

interface Setup {
  /** Each answer of GetPortraitLetter in turn, the last for the rest; throwing makes it fail. */
  readonly reads?: (() => Read)[];
  /** Each answer of WritePortraitLetter in turn, the last for the rest; throwing makes it fail. */
  readonly writes?: (() => Written)[];
  /** WritePortraitLetter answers only once this is given. */
  readonly hold?: Promise<void>;
  /** The screen's learner reads the letter. */
  readonly reader?: boolean;
  /** The profile is the owner's, whose learner sets the goal: so unless false. */
  readonly owner?: boolean;
  /** The goal the profile holds. */
  readonly goal?: readonly GoalItem[];
  /** SetGoal answers only once this is given. */
  readonly setHold?: Promise<void>;
  /** Each answer of SetGoal: true fails. The last stands for the rest; none, each succeeds. */
  readonly setFails?: readonly boolean[];
  /** ReportProblem answers only once this is given. */
  readonly reportHold?: Promise<void>;
  /** The map, in place of MAP. */
  readonly map?: MessageInitShape<typeof GetCognitiveMapResponseSchema>;
  /** The profile shown first. */
  readonly profileId?: string;
}

interface Asked {
  readonly reads: GetPortraitLetterRequest[];
  readonly writes: WritePortraitLetterRequest[];
  readonly sets: SetGoalRequest[];
  readonly reports: ReportProblemRequest[];
}

function apiOf(setup: Setup, asked: Asked): Api {
  const reads = setup.reads ?? [() => ({ letter: DECEMBER })];
  const writes = setup.writes ?? [() => ({ letter: DECEMBER })];
  const routes = (router: ConnectRouter) => {
    router.service(ProgressService, {
      getAbilityProfile: () => ({ abilities: [ability("logic", SHARES, 70, 30)] }),
      getCognitiveMap: () => setup.map ?? MAP,
      getIndicators: () => ({ windowDays: 28, current: { mastered: 1, answeredAttempts: 12 } }),
      getPortraitLetter(request) {
        asked.reads.push(request);
        return reads[Math.min(asked.reads.length, reads.length) - 1]?.() ?? {};
      },
      async writePortraitLetter(request) {
        asked.writes.push(request);
        await setup.hold;
        return writes[Math.min(asked.writes.length, writes.length) - 1]?.() ?? {};
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => ({ modules: [{ moduleId: SHARES, packageDigest: D1 }] }),
    });
    router.service(AccountService, {
      async setGoal(request) {
        asked.sets.push(request);
        await setup.setHold;
        const fails = setup.setFails;
        if (fails?.[Math.min(asked.sets.length, fails.length) - 1] === true) {
          throw new ConnectError("down", Code.Internal);
        }
        return { profile: { profileId: request.profileId, owner: true, goal: request.goal } };
      },
    });
    router.service(AttemptService, {
      async reportProblem(request) {
        asked.reports.push(request);
        await setup.reportHold;
        return { reportId: "r1" };
      },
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
  const asked: Asked = { reads: [], writes: [], sets: [], reports: [] };
  const api = apiOf(setup, asked);
  const { device } = memoryDevice();
  const packages = {
    views: new OpenViews({ api, device, stale: () => {} }),
    checks: new PackageChecks(api, device),
    files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
  };
  const screenOf = (profileId = setup.profileId ?? "p1"): ReactNode =>
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <TaskOpeningProvider>
            <div className="nt-shell">
              <CognitiveMapScreen
                profileId={profileId}
                goal={setup.goal ?? []}
                owner={setup.owner ?? true}
                letter={setup.reader ?? true}
              />
            </div>
          </TaskOpeningProvider>
        </PackagesProvider>
      </ApiProvider>,
    );
  const { rerender, unmount } = render(screenOf());
  return {
    asked,
    setProfile: (profileId: string) => rerender(screenOf(profileId)),
    // The map drawn anew, as a screen left and come back to.
    again: () => {
      unmount();
      render(screenOf());
    },
  };
}

/** Portrait opened, once the map is drawn and the tab takes a press. */
async function openPortrait() {
  const found = await screen.findByRole("tab", { name: "Portrait" });
  await waitFor(() => expect(found).not.toHaveAttribute("aria-disabled"), { timeout: 5000 });
  await userEvent.click(found);
}

/** The letter's card, once its title names a month. */
async function letterCard(): Promise<HTMLElement> {
  return await screen.findByRole("region", { name: /^The tutor's letter · / }, { timeout: 5000 });
}

/** The letter's card, once its words stand. */
async function letterDrawn(): Promise<HTMLElement> {
  const card = await letterCard();
  await waitFor(() => expect(card.querySelector(".nt-letter-p:not([aria-hidden])")).toBeTruthy());
  return card;
}

function refresh(card: HTMLElement): HTMLElement {
  return within(card).getByRole("button", { name: "Refresh" });
}

afterEach(() => {
  cleanup();
});

describe("the tutor's letter", () => {
  it("is read with the indicators, by the learner's action in the device's zone, and drawn", async () => {
    const { asked } = renderMap({ reads: [() => ({ letter: DECEMBER })] });
    await openPortrait();
    const card = await letterDrawn();
    expect(asked.reads).toHaveLength(1);
    expect(asked.reads[0]?.action).toBe(Action.LEARNING);
    expect(asked.reads[0]?.timeZone).toBe(deviceZone());
    expect(asked.writes).toHaveLength(0);
    expect(within(card).getByRole("heading", { level: 2 })).toHaveTextContent(
      "The tutor's letter · December",
    );
    // The chips: an area, a skill mastered, the hardest place, any other.
    const chips = [...card.querySelectorAll<HTMLElement>(".nt-letter-chip")];
    expect(chips.map((chip) => [chip.textContent, chip.dataset.tone])).toEqual([
      ["Logic", "area"],
      ["Counting", "ok"],
      ["Thirds", "hard"],
      ["Halves", "plain"],
    ]);
    expect(card.querySelectorAll(".nt-letter-p")[0]).toHaveTextContent(
      "Logic is going best: Counting holds.",
    );
    expect(within(card).getByRole("heading", { name: "Read together" })).toBeVisible();
    expect(card.querySelectorAll(".nt-letter-book")).toHaveLength(2);
    expect(card.querySelector(".nt-letter-foot")?.textContent).toMatch(
      /^Written by AI on (December 15|15 December), from 46 tasks and 3 essays · may be wrong — something is wrong here$/,
    );
    expect(within(card).getByRole("button", { name: "★ Add to goal: Thirds" })).toBeVisible();
    // Refresh open: nothing shuts it, and no line under the letter.
    expect(refresh(card)).not.toHaveAttribute("aria-disabled");
    expect(card.querySelector(".nt-letter-why, .nt-letter-fail")).toBeNull();
  });

  it("stands its shapes while it is read, the title with no month and Refresh shut", async () => {
    renderMap({ reads: [() => new Promise<never>(() => {}) as never] });
    await openPortrait();
    const card = await screen.findByRole("region", { name: "The tutor's letter" });
    // The letter busy, not the card, whose status a reader would hold back.
    expect(card.querySelector(".nt-letter-clip")).toHaveAttribute("aria-busy", "true");
    expect(card).not.toHaveAttribute("aria-busy");
    expect(refresh(card)).toHaveAttribute("aria-disabled", "true");
    // Three books, each its cover and two lines.
    expect(card.querySelectorAll(".nt-letter-book .nt-sk")).toHaveLength(9);
    expect(within(card).getByRole("heading", { name: "Read together" })).toBeVisible();
  });

  it("writes the month's letter once, when it is due, its shapes standing while the tutor writes", async () => {
    let answer = () => {};
    const { asked } = renderMap({
      reads: [() => ({ letter: NOVEMBER, due: true })],
      writes: [() => ({ letter: DECEMBER })],
      hold: new Promise<void>((given) => (answer = given)),
    });
    await openPortrait();
    const card = await letterCard();
    await waitFor(() => expect(asked.writes).toHaveLength(1));
    const [sent] = asked.writes;
    expect(sent?.occasion).toBe(LetterOccasion.MONTH);
    expect(sent?.action).toBe(Action.LEARNING);
    expect(sent?.language).toBe("en");
    expect(sent?.idempotencyKey).not.toBe("");
    expect(sent?.timeZone).toBe(deviceZone());
    expect(sent?.clockOffsetMinutes).toBe(-new Date().getTimezoneOffset() || 0);
    // Written: November's letter does not stand, its shapes do, and the line says what is on its way.
    // The letter busy, not the card, whose status a reader would hold back.
    expect(card.querySelector(".nt-letter-clip")).toHaveAttribute("aria-busy", "true");
    expect(card).not.toHaveAttribute("aria-busy");
    expect(card.querySelector(".nt-letter-chip")).toBeNull();
    const month = new Intl.DateTimeFormat("en", { month: "long" }).format(new Date());
    expect(card.querySelector(".nt-letter-why")).toHaveTextContent(
      `The tutor is writing ${month}'s letter…`,
    );
    expect(within(card).getByRole("status")).toHaveTextContent(
      `The tutor is writing ${month}'s letter…`,
    );
    expect(refresh(card)).toHaveAttribute("aria-disabled", "true");
    // Another tab and back writes nothing more.
    await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
    await userEvent.click(screen.getByRole("tab", { name: "Portrait" }));
    answer();
    await letterDrawn();
    expect(within(card).getByRole("heading", { level: 2 })).toHaveTextContent(
      "The tutor's letter · December",
    );
    // Written, it is the profile's last letter, with no task after it.
    expect(refresh(card)).toHaveAttribute("aria-disabled", "true");
    expect(card.querySelector(".nt-letter-why")).toHaveTextContent(
      "No new tasks since this letter: Refresh opens once a new task is done",
    );
    expect(asked.writes).toHaveLength(1);
    expect(asked.reads).toHaveLength(1);
  });

  it("writes the month's letter of one profile in one tab at a time, the other after it", async () => {
    let answer = () => {};
    const asked: Asked = { reads: [], writes: [], sets: [], reports: [] };
    const api = apiOf(
      {
        reads: [() => ({ letter: NOVEMBER, due: true })],
        writes: [() => ({ letter: DECEMBER })],
        hold: new Promise<void>((given) => (answer = given)),
      },
      asked,
    );
    const { device } = memoryDevice();
    const packages = {
      views: new OpenViews({ api, device, stale: () => {} }),
      checks: new PackageChecks(api, device),
      files: new DeviceFiles({ api: "https://api.example.org", withdrawn: () => {} }),
    };
    // Two tabs of the device, each its own screen, on the same profile.
    const tab = () => (
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <TaskOpeningProvider>
            <CognitiveMapScreen profileId="p1" goal={[]} letter />
          </TaskOpeningProvider>
        </PackagesProvider>
      </ApiProvider>
    );
    render(
      inLanguage(
        <div className="nt-shell">
          {tab()}
          {tab()}
        </div>,
      ),
    );
    await waitFor(
      () =>
        expect(screen.getAllByRole("tab", { name: "Portrait" })[1]).not.toHaveAttribute(
          "aria-disabled",
        ),
      { timeout: 5000 },
    );
    for (const each of screen.getAllByRole("tab", { name: "Portrait" })) fireEvent.click(each);
    await waitFor(() => expect(asked.reads).toHaveLength(2));
    await waitFor(() => expect(asked.writes).toHaveLength(1));
    await new Promise((later) => setTimeout(later, 100));
    expect(asked.writes).toHaveLength(1);
    answer();
    await waitFor(() => expect(asked.writes).toHaveLength(2));
    expect(asked.writes.map((each) => each.occasion)).toEqual([
      LetterOccasion.MONTH,
      LetterOccasion.MONTH,
    ]);
  });

  it("writes on Refresh, shut at once, a second tap sending nothing, with no cover over the screen", async () => {
    let answer = () => {};
    const { asked } = renderMap({
      writes: [() => ({ letter: DECEMBER })],
      hold: new Promise<void>((given) => (answer = given)),
    });
    await openPortrait();
    const card = await letterDrawn();
    const top = card.querySelector(".nt-letter-p")?.getBoundingClientRect().top;
    fireEvent.click(refresh(card));
    fireEvent.click(refresh(card));
    await waitFor(() => expect(asked.writes).toHaveLength(1));
    expect(asked.writes[0]?.occasion).toBe(LetterOccasion.REFRESH);
    expect(refresh(card)).toHaveAttribute("aria-disabled", "true");
    expect(card.querySelector(".nt-letter-why")).toHaveTextContent(
      "The tutor is writing the letter anew…",
    );
    expect(refresh(card)).toHaveAttribute(
      "aria-describedby",
      card.querySelector(".nt-letter-why")?.id,
    );
    // The shapes stand where the letter stood: nothing over it moves.
    expect(card.querySelector(".nt-letter-p")?.getBoundingClientRect().top).toBe(top);
    expect(document.querySelector(".nt-opening")).toBeNull();
    answer();
    await letterDrawn();
    expect(asked.writes).toHaveLength(1);
  });

  it.each([
    [Cause.NO_NEW_TASKS, "No new tasks since this letter: Refresh opens once a new task is done"],
    [Cause.LETTER_TODAY, "The letter was written today: Refresh opens again tomorrow"],
    [Cause.NO_PORTRAIT, "Refresh needs 10 tasks in the last 4 weeks"],
    [
      Cause.PLATFORM_LIMIT,
      "The tutor's AI is closed on the platform for now: Refresh opens once it is back",
    ],
    [Cause.NOT_ADMITTED, "The tutor's AI is not open for this profile: the letter stays as it is"],
  ])("shuts Refresh by %s, why at the card's bottom", async (closed, why) => {
    const { asked } = renderMap({ reads: [() => ({ letter: NOVEMBER, closed })] });
    await openPortrait();
    const card = await letterDrawn();
    expect(within(card).getByRole("heading", { level: 2 })).toHaveTextContent(
      "The tutor's letter · November",
    );
    const line = card.querySelector(".nt-letter-why");
    expect(line).toHaveTextContent(why);
    expect(card.lastElementChild).toBe(line);
    expect(refresh(card)).toHaveAttribute("aria-disabled", "true");
    expect(refresh(card)).toHaveAttribute("aria-describedby", line?.id);
    // A tap on it, shut, sends nothing.
    fireEvent.click(refresh(card));
    expect(asked.writes).toHaveLength(0);
  });

  it("says when the tutor's time comes back, by the next family day", async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(8, 0, 0, 0);
    renderMap({
      reads: [
        () => ({
          letter: DECEMBER,
          closed: Cause.QUOTA,
          nextFamilyDay: timestampFromDate(tomorrow),
        }),
      ],
    });
    await openPortrait();
    const card = await letterDrawn();
    expect(card.querySelector(".nt-letter-why")?.textContent).toMatch(
      /^Today's tutor time is used up: Refresh opens tomorrow at 8:00\sAM$/,
    );
  });

  it("stands No portrait yet in the letter's place while none was written and the tasks are too few", async () => {
    const { asked } = renderMap({ reads: [() => ({ closed: Cause.NO_PORTRAIT })] });
    await openPortrait();
    const card = await screen.findByRole("region", { name: "No portrait yet" });
    expect(card.textContent).toContain("10 tasks with a verdict");
    await userEvent.click(within(card).getByRole("button", { name: "Open Skills" }));
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(asked.writes).toHaveLength(0);
  });

  it("says the letter needs the tutor's AI where none was written and AI is closed", async () => {
    renderMap({ reads: [() => ({ closed: Cause.NOT_ADMITTED })] });
    await openPortrait();
    const card = await screen.findByRole("region", { name: "The letter needs the tutor's AI" });
    expect(card.textContent).toContain(
      "The tutor writes this letter with AI once a month, from the tasks of the last 28 days. The tutor's AI is not open for this profile, so no letter is written.",
    );
    expect(within(card).queryByRole("button", { name: "Refresh" })).toBeNull();
  });

  it("keeps the letter when the tutor cannot write, and Try again writes anew with a new key", async () => {
    const { asked } = renderMap({
      writes: [
        () => ({ letter: DECEMBER, outcome: { cause: Cause.AI_FAILURE } }),
        () => ({ letter: DECEMBER }),
      ],
    });
    await openPortrait();
    const card = await letterDrawn();
    const top = card.querySelector(".nt-letter-p")?.getBoundingClientRect().top;
    await userEvent.click(refresh(card));
    const fail = await waitFor(() => {
      const found = card.querySelector(".nt-letter-fail");
      expect(found).toBeTruthy();
      return found as HTMLElement;
    });
    expect(fail.querySelector(".nt-error")).toHaveTextContent("The tutor can't answer right now");
    expect(card.lastElementChild).toBe(fail);
    expect(card.querySelector(".nt-letter-chip")).toBeTruthy();
    expect(card.querySelector(".nt-letter-p")?.getBoundingClientRect().top).toBe(top);
    // The card's own status, not the report's beside the line of who wrote it.
    expect(card.querySelector(":scope > [role='status']")).toHaveTextContent(
      "The tutor can't answer right now",
    );
    await userEvent.click(within(fail).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(asked.writes).toHaveLength(2));
    expect(asked.writes[1]?.occasion).toBe(LetterOccasion.REFRESH);
    expect(asked.writes[1]?.idempotencyKey).not.toBe(asked.writes[0]?.idempotencyKey);
    await waitFor(() => expect(card.querySelector(".nt-letter-fail")).toBeNull());
  });

  it("shuts Refresh where the writing's outcome closes AI, with no Try again", async () => {
    renderMap({ writes: [() => ({ letter: DECEMBER, outcome: { cause: Cause.NOT_ADMITTED } })] });
    await openPortrait();
    const card = await letterDrawn();
    await userEvent.click(refresh(card));
    await waitFor(() =>
      expect(card.querySelector(".nt-letter-why")).toHaveTextContent(
        "The tutor's AI is not open for this profile: the letter stays as it is",
      ),
    );
    expect(within(card).queryByRole("button", { name: "Try again" })).toBeNull();
    expect(refresh(card)).toHaveAttribute("aria-disabled", "true");
  });

  it("says a first letter not written in its place, and Try again repeats it by the same key", async () => {
    let down = true;
    const { asked } = renderMap({
      reads: [() => ({ due: true })],
      writes: [
        () => {
          if (down) throw new ConnectError("down", Code.Unavailable);
          return { letter: DECEMBER };
        },
      ],
    });
    await openPortrait();
    const card = await screen.findByRole("region", { name: "The tutor's letter" });
    await waitFor(() => expect(card.querySelector(".nt-error")).toHaveTextContent("No connection"));
    expect(card).toHaveClass("nt-letter-empty");
    const tries = asked.writes.length;
    down = false;
    await userEvent.click(within(card).getByRole("button", { name: "Try again" }));
    await letterDrawn();
    expect(asked.writes.length).toBe(tries + 1);
    expect(new Set(asked.writes.map((each) => each.idempotencyKey)).size).toBe(1);
    expect(asked.writes.every((each) => each.occasion === LetterOccasion.MONTH)).toBe(true);
  });

  it("says a reading that failed in the letter's place, and Try again reads it again", async () => {
    let down = true;
    const { asked } = renderMap({
      reads: [
        () => {
          if (down) throw new ConnectError("down", Code.Unavailable);
          return { letter: DECEMBER };
        },
      ],
    });
    await openPortrait();
    const card = await screen.findByRole("region", { name: "The tutor's letter" });
    await waitFor(() => expect(card.querySelector(".nt-error")).toHaveTextContent("No connection"));
    down = false;
    await userEvent.click(within(card).getByRole("button", { name: "Try again" }));
    await letterDrawn();
    expect(asked.reads.length).toBeGreaterThan(1);
  });

  it("opens Skills from a chip on the window of its ability where the profile shows it, else the tab", async () => {
    renderMap();
    await openPortrait();
    const card = await letterDrawn();
    const thirds = within(card).getByRole("button", { name: "Thirds" });
    expect(thirds).toHaveAttribute("aria-haspopup", "dialog");
    await userEvent.click(thirds);
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("dialog", { name: "Logic and reasoning" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // An area's chip, the same window.
    fireEvent.click(screen.getByRole("tab", { name: "Portrait" }));
    fireEvent.click(within(card).getByRole("button", { name: "Logic" }));
    expect(await screen.findByRole("dialog", { name: "Logic and reasoning" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Numbers is no row of the profile: Skills, the tab focused.
    fireEvent.click(screen.getByRole("tab", { name: "Portrait" }));
    const halves = within(card).getByRole("button", { name: "Halves" });
    expect(halves).not.toHaveAttribute("aria-haspopup");
    fireEvent.click(halves);
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is read anew for another profile", async () => {
    const { asked, setProfile } = renderMap();
    await openPortrait();
    await letterDrawn();
    setProfile("p2");
    await openPortrait();
    await letterDrawn();
    expect(asked.reads.map((each) => each.profileId)).toEqual(["p1", "p2"]);
  });

  it("stands with no books across the card, and no Read together", async () => {
    renderMap({ reads: [() => ({ letter: { ...DECEMBER, books: [] } })] });
    await openPortrait();
    const card = await letterDrawn();
    expect(within(card).queryByRole("heading", { name: "Read together" })).toBeNull();
  });

  it("is neither read nor drawn where the learner is not its reader", async () => {
    const { asked } = renderMap({ reader: false });
    await openPortrait();
    await screen.findByRole("list", { name: "Indicators" });
    await waitFor(() =>
      expect(document.querySelector(".nt-port-tile .nt-hidden-label")).toBeTruthy(),
    );
    expect(document.querySelector(".nt-letter, .nt-letter-empty")).toBeNull();
    expect(asked.reads).toHaveLength(0);
  });
});

describe("the letter's actions", () => {
  it("puts the hardest skill into the goal at once, as a skill's star: the cover, its words after 0.3 s, then its number, and takes it out", async () => {
    let answer = () => {};
    const { asked } = renderMap({
      setHold: new Promise<void>((given) => {
        answer = given;
      }),
    });
    await openPortrait();
    const card = await letterDrawn();
    const pressed = performance.now();
    fireEvent.click(within(card).getByRole("button", { name: "★ Add to goal: Thirds" }));
    // Taken at once: the clear cover, then the window with its words.
    expect(document.querySelector(".nt-opening")).not.toBeNull();
    expect(document.querySelector(".nt-opening-card")).toBeNull();
    await waitFor(() =>
      expect(document.querySelector(".nt-opening-words")).toHaveTextContent("Saving the goal…"),
    );
    expect(performance.now() - pressed).toBeGreaterThanOrEqual(250);
    expect(asked.sets).toHaveLength(1);
    expect(asked.sets[0]?.goal?.items.map((item) => item.item.value)).toEqual([THIRDS]);
    answer();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
    const now = within(card).getByRole("button", { name: "★ Thirds — goal 1" });
    expect(now).toHaveAttribute("data-on");
    // The tab stays: no window opens on the map.
    expect(screen.getByRole("tab", { name: "Portrait" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(now);
    await waitFor(() => expect(asked.sets).toHaveLength(2));
    expect(asked.sets[1]?.goal?.items).toEqual([]);
    expect(
      await within(card).findByRole("button", { name: "★ Add to goal: Thirds" }),
    ).not.toHaveAttribute("data-on");
  });

  it("names the skill's number where the goal holds it already", async () => {
    renderMap({ goal: [areaItem("numbers"), skillItem(THIRDS)] });
    await openPortrait();
    const card = await letterDrawn();
    expect(within(card).getByRole("button", { name: "★ Thirds — goal 2" })).toBeVisible();
  });

  it("opens the goal's sheet on the skill where the goal is full, and sets nothing", async () => {
    const { asked } = renderMap({
      goal: [areaItem("logic"), areaItem("numbers"), areaItem("space")],
    });
    await openPortrait();
    const card = await letterDrawn();
    const full = within(card).getByRole("button", { name: "The goal is full — change" });
    expect(full).toHaveAttribute("aria-haspopup", "dialog");
    await userEvent.click(full);
    const sheet = await screen.findByRole("dialog", { name: "Goal for the tutor" });
    expect(within(sheet).getByRole("searchbox")).toHaveValue("Thirds");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The button that opened it stands: the focus comes back to it.
    expect(full).toHaveFocus();
    expect(asked.sets).toEqual([]);
  });

  it("offers no goal where the learner sets none", async () => {
    renderMap({ owner: false });
    await openPortrait();
    const card = await letterDrawn();
    expect(within(card).queryByRole("button", { name: /goal/ })).toBeNull();
  });

  it("says over the map that the goal was not saved, and tries again", async () => {
    const { asked } = renderMap({ setFails: [true, false] });
    await openPortrait();
    const card = await letterDrawn();
    fireEvent.click(within(card).getByRole("button", { name: "★ Add to goal: Thirds" }));
    const alert = await screen.findByText(/^The goal was not saved\./);
    const retry = within(alert.parentElement as HTMLElement).getByRole("button", {
      name: "Try again",
    });
    await waitFor(() => expect(retry).toHaveFocus());
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByText(/^The goal was not saved\./)).toBeNull());
    expect(asked.sets).toHaveLength(2);
    expect(await within(card).findByRole("button", { name: "★ Thirds — goal 1" })).toHaveAttribute(
      "data-on",
    );
  });
});

describe("the report of the letter", () => {
  // A letter of its own, so that no other test finds it reported.
  const REPORTED = letterOf("2026-12-16T12:00:00Z");
  const WORDS_SHOWN = [
    "Logic is going best: Counting holds.",
    "The hardest place is Thirds, before Halves.",
    "A piece of advice: one task a day.",
    "Figures for Fun — A. Writer\nPuzzles.",
    "Shapes — B. Writer\nSymmetry.",
  ].join("\n\n");

  it("sends the letter's words with no attempt, by the learner's action, under the cover, and says it is sent in the link's place", async () => {
    let answer = () => {};
    const { asked, again } = renderMap({
      profileId: "p9",
      reads: [() => ({ letter: REPORTED })],
      reportHold: new Promise<void>((given) => {
        answer = given;
      }),
    });
    await openPortrait();
    const card = await letterDrawn();
    fireEvent.click(within(card).getByRole("button", { name: "something is wrong here" }));
    const form = await screen.findByRole("dialog", { name: "Report a problem" });
    expect(form.querySelector("blockquote")?.textContent).toBe(WORDS_SHOWN);
    expect(form.querySelector("blockquote")).toHaveAttribute("lang", "en");
    fireEvent.click(within(form).getByRole("radio", { name: "Wrong" }));
    fireEvent.change(within(form).getByRole("textbox"), { target: { value: " Not so. " } });
    const pressed = performance.now();
    fireEvent.click(within(form).getByRole("button", { name: "Send" }));
    // Taken at once, inside the form's dialog.
    expect(form.querySelector(".nt-opening")).not.toBeNull();
    await waitFor(() =>
      expect(form.querySelector(".nt-opening-words")).toHaveTextContent("Sending the report…"),
    );
    expect(performance.now() - pressed).toBeGreaterThanOrEqual(250);
    expect(asked.reports).toHaveLength(1);
    const [sent] = asked.reports;
    expect(sent?.profileId).toBe("p9");
    expect(sent?.attemptId).toBe("");
    expect(sent?.reply).toBe(TutorReply.PORTRAIT_LETTER);
    expect(sent?.rung).toBe(0);
    expect(sent?.action).toBe(Action.LEARNING);
    expect(sent?.words).toBe(WORDS_SHOWN);
    expect(sent?.kind).toBe(ProblemKind.WRONG);
    expect(sent?.text).toBe("Not so.");
    expect(sent?.idempotencyKey).not.toBe("");
    answer();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(card.querySelector(".nt-letter-sent")).toHaveTextContent(
        "thank you: the report is sent",
      ),
    );
    expect(card.querySelector(".nt-letter-sent")).toHaveFocus();
    expect(within(card).queryByRole("button", { name: "something is wrong here" })).toBeNull();
    expect(card.querySelector(".nt-letter-foot")?.textContent).toMatch(
      /may be wrong — thank you: the report is sent$/,
    );

    // The map drawn again says so still.
    again();
    await openPortrait();
    const back = await letterDrawn();
    expect(back.querySelector(".nt-letter-sent")).toHaveTextContent(
      "thank you: the report is sent",
    );
    expect(within(back).queryByRole("button", { name: "something is wrong here" })).toBeNull();
    expect(asked.reports).toHaveLength(1);
  });

  it("offers the report again for a new letter", async () => {
    const FIRST = letterOf("2026-12-17T12:00:00Z");
    const { asked } = renderMap({
      profileId: "p8",
      reads: [() => ({ letter: FIRST })],
      writes: [() => ({ letter: letterOf("2026-12-18T12:00:00Z") })],
    });
    await openPortrait();
    const card = await letterDrawn();
    fireEvent.click(within(card).getByRole("button", { name: "something is wrong here" }));
    const form = await screen.findByRole("dialog", { name: "Report a problem" });
    fireEvent.click(within(form).getByRole("radio", { name: "Unclear" }));
    fireEvent.click(within(form).getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(card.querySelector(".nt-letter-sent")).toHaveTextContent(
        "thank you: the report is sent",
      ),
    );
    fireEvent.click(refresh(card));
    await waitFor(() => expect(asked.writes).toHaveLength(1));
    expect(
      await within(card).findByRole("button", { name: "something is wrong here" }),
    ).toBeVisible();
    expect(card.querySelector(".nt-letter-sent")).toHaveTextContent("");
  });
});

describe("the letter by the width", () => {
  /** The letter's text and books, drawn in a frame `width` wide. */
  async function boxesAt(width: number) {
    const frame = window.frameElement as HTMLElement | null;
    const was = frame?.style.width;
    if (frame !== null) frame.style.width = `${width}px`;
    try {
      renderMap();
      await openPortrait();
      const card = await letterDrawn();
      const text = card.querySelector(".nt-letter-text")?.getBoundingClientRect();
      const books = card.querySelector(".nt-letter-books")?.getBoundingClientRect();
      return { text, books };
    } finally {
      if (frame !== null) frame.style.width = was ?? "";
    }
  }

  it("stands the books beside the letter on the iPad", async () => {
    const { text, books } = await boxesAt(1194);
    expect(books?.top).toBe(text?.top);
    expect(books?.left).toBeGreaterThanOrEqual(text?.right ?? 0);
  });

  it("stands the books under the letter on the phone", async () => {
    const { text, books } = await boxesAt(390);
    expect(books?.top).toBeGreaterThan(text?.bottom ?? 0);
  });
});

describe("the letter across the widths", () => {
  it("never overflows its card, its books beside or under it, Refresh in the card's corner", async () => {
    const frame = window.frameElement as HTMLElement | null;
    const was = frame?.style.width;
    try {
      for (const width of [320, 390, 599, 600, 768, 900, 1024, 1194, 1440, 1920]) {
        if (frame !== null) frame.style.width = `${width}px`;
        renderMap({ reads: [() => ({ letter: NOVEMBER, closed: Cause.NO_NEW_TASKS })] });
        await openPortrait();
        const card = await letterDrawn();
        const box = card.getBoundingClientRect();
        expect(card.scrollWidth, `${width}`).toBeLessThanOrEqual(card.clientWidth);
        const text = card.querySelector(".nt-letter-text")?.getBoundingClientRect();
        const books = card.querySelector(".nt-letter-books")?.getBoundingClientRect();
        if (text === undefined || books === undefined) throw new Error(`${width}: no letter`);
        // A box by a fraction of a pixel, as engines round a flex line, is in its place.
        const beside = Math.abs(books.top - text.top) < 1 && books.left > text.right - 1;
        const under = books.top > text.bottom - 1;
        expect(
          beside || under,
          `${width}: books beside or under: ${JSON.stringify({ books, text })}`,
        ).toBe(true);
        expect(books.right, `${width}`).toBeLessThanOrEqual(box.right);
        const button = refresh(card).getBoundingClientRect();
        expect(button.right, `${width}`).toBeLessThanOrEqual(box.right);
        // The line of why is the card's last, under the line of who wrote it.
        const foot = card.querySelector(".nt-letter-foot")?.getBoundingClientRect();
        const why = card.querySelector(".nt-letter-why")?.getBoundingClientRect();
        expect(why?.top ?? 0, `${width}`).toBeGreaterThan(foot?.top ?? 0);
        cleanup();
      }
    } finally {
      if (frame !== null) frame.style.width = was ?? "";
    }
  });
});
