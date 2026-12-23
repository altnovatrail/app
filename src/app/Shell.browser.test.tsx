// The frame of Home: the places alone in its row, Settings in the profile's menu leading to the
// section for adults, the tutor's panel to the attempt open and to a task from paper, the bell says
// that nothing is new, or tells of the next version of a legal text and the ends of the profile's
// goals, a line for each goal, any line of which the learner removes and gets back by Undo, and a
// place that shows its icon alone, from 600 CSS px to 72em, is named by a tooltip of its words.

import {
  AccountService,
  ConsentGiver,
  type Profile,
  ProfileConsentSchema,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type GoalEnd,
  GoalEndReason,
  GoalEndSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  LegalService,
  type LegalText,
  LegalTextSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { type Api, createApi } from "../api/client.ts";
import { areaItem, goalDay, goalMoment } from "../cognitive/goal.ts";
import { eraseProfile } from "../storage/erase.ts";
import { openProfile } from "../storage/profile.ts";
import { AttemptProvider } from "../task/AttemptContext.tsx";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { formatHash } from "./hash.ts";
import { captionHidden } from "./NavCaption.tsx";
import { ADULTS, COGNITIVE_MAP, SKILLS_ASKED, TASK } from "./router.ts";
import { Bell, type Place, ShellBar } from "./Shell.tsx";
import { TIP_DELAY_MS } from "./Tooltip.tsx";

function learnerWith(
  attemptId?: string,
  goalEnds: readonly GoalEnd[] = [],
  profileId = "p1",
): Learner {
  return {
    learner: create(ProfileSchema, {
      profileId,
      pseudonym: "Sam",
      ageCategory: "adult",
      openAttempt: attemptId === undefined ? undefined : { attemptId },
      goalEnds: [...goalEnds],
    }),
    switchLearner: () => {},
    signOut: () => {},
    openLegal: () => {},
    onSaved: () => {},
    onFailed: () => {},
  };
}

/** api whose account holds the profiles, `asked` called at each `GetAccount`. */
function accountApi(profiles: readonly Profile[], asked: () => void = () => {}): Api {
  return createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(
        (router: ConnectRouter) =>
          router.service(AccountService, {
            getAccount: () => {
              asked();
              return { account: { accountId: "a1", profiles: [...profiles] } };
            },
          }),
        { transport: { interceptors } },
      ),
  });
}

/** api whose legal texts are these, the current at version 2 of each, or none in force. */
function legalApi(next: readonly LegalText[], current = true): Api {
  return createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(
        (router: ConnectRouter) =>
          router.service(LegalService, {
            getLegalTexts: () => ({
              texts: current ? next.map((each) => ({ ...each, version: 2 })) : [],
              nextTexts: [...next],
            }),
          }),
        { transport: { interceptors } },
      ),
  });
}

/** An end of a goal: its area, why, and when. */
const end = (area: string, reason: GoalEndReason, at: string) =>
  create(GoalEndSchema, { area, reason, endedAt: timestampFromDate(new Date(at)) });

/** The next version of the privacy policy, from November 27. */
const NEXT = create(LegalTextSchema, {
  id: "privacy-policy",
  version: 3,
  inForceSince: "2026-11-27",
});

/** A day as the bell writes it in English, by the device's time zone. */
const day = (at: string) => goalDay(new Date(at), "en");

/** The captions of the bell's sections, in their order. */
const captions = (bell: HTMLElement) =>
  [...bell.querySelectorAll(".nt-bell-caption")].map((caption) => caption.textContent);

/** The titles of the bell's lines, in their order. */
const titles = (bell: HTMLElement) =>
  [...bell.querySelectorAll(".nt-bell-text > b")].map((title) => title.textContent);

/** The bell's line of a goal, by its area's title. */
function goalLine(bell: HTMLElement, title: string) {
  const line = [...bell.querySelectorAll<HTMLElement>(".nt-bell-goal")].find(
    (goal) => goal.querySelector(".nt-bell-text > b")?.textContent === title,
  );
  if (line === undefined) throw new Error(`no line of the goal "${title}"`);
  return within(line);
}

function renderBar(learner: Learner = learnerWith(), api: Api = {} as Api, place: Place = "home") {
  return render(
    inLanguage(
      <ApiProvider value={api}>
        <LearnerProvider value={learner}>
          <AttemptProvider learner={learner.learner}>
            <div className="nt-shell">
              <ShellBar place={place} />
            </div>
          </AttemptProvider>
        </LearnerProvider>
      </ApiProvider>,
    ),
  );
}

/**
 * Hovers the control `find` gives until its tooltip says `words`. A loaded Firefox may draw the
 * row again under a pointer that has not moved, and then tells no element the pointer came in;
 * each try finds the control afresh and moves the pointer to it again.
 */
async function hoverForTip(find: () => HTMLElement, words: string) {
  for (let tries = 3; ; tries -= 1) {
    await userEvent.hover(find());
    try {
      await expect
        .poll(() => document.querySelector(".nt-tooltip")?.textContent, {
          timeout: TIP_DELAY_MS * 5,
        })
        .toBe(words);
      return;
    } catch (failure) {
      if (tries === 1) throw failure;
      await userEvent.unhover(find());
    }
  }
}

afterEach(async () => {
  cleanup();
  window.location.hash = "";
  await page.viewport(1024, 768);
});

describe("the frame of Home", () => {
  it("holds the places alone, Settings in the profile's menu leading to the section, the menu closed", async () => {
    renderBar();
    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(
      [...nav.queryAllByRole("link"), ...nav.queryAllByRole("button")].map(
        (place) => place.getAttribute("aria-label") ?? place.textContent,
      ),
    ).toEqual(["Home", "Subjects", "Cognitive map"]);
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    const menu = within(screen.getByRole("dialog", { name: "Profile menu" }));
    await userEvent.click(menu.getByRole("button", { name: "Settings" }));
    expect(window.location.hash).toBe(formatHash(ADULTS));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the cognitive map, a place of its own, marked as the page while it is shown", async () => {
    renderBar();
    const map = screen.getByRole("link", { name: "Cognitive map" });
    expect(map).not.toHaveAttribute("aria-disabled");
    expect(map).not.toHaveAttribute("aria-current");
    expect(map).toHaveAttribute("href", formatHash(COGNITIVE_MAP));
    await userEvent.click(map);
    expect(window.location.hash).toBe(formatHash(COGNITIVE_MAP));
    cleanup();
    renderBar(learnerWith(), {} as Api, "cognitive");
    expect(screen.getByRole("link", { name: "Cognitive map" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("holds the tutor shut until it comes: named, its tooltip saying so, opening nothing", async () => {
    renderBar(learnerWith("a1"));
    const tutor = screen.getByRole("button", { name: "Tutor" });
    expect(tutor).toHaveAttribute("aria-disabled", "true");
    await userEvent.hover(tutor);
    await expect
      .poll(() => document.querySelector(".nt-tooltip")?.textContent)
      .toBe("Tutor — comes later");
    await userEvent.click(tutor, { force: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.hash).not.toBe(formatHash(TASK));
  });

  it("tells in the bell of a text's next version, its dot gone once shown, and leads to its page", async () => {
    window.localStorage.removeItem("novatrail.bell.seen");
    const opened: unknown[] = [];
    const next = create(LegalTextSchema, {
      id: "privacy-policy",
      version: 3,
      inForceSince: "2026-11-27",
      body: "# Privacy policy\n\nText.\n",
    });
    const learner = {
      ...learnerWith(),
      storing: true,
      openLegal: (page: unknown) => opened.push(page),
    };
    renderBar(learner, legalApi([next]));
    const button = screen.getByRole("button", { name: "Notifications" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("1 new"));
    expect(button).toHaveClass("nt-bell-new");
    await userEvent.click(button);
    const bell = within(screen.getByRole("dialog", { name: "Notifications" }));
    expect(bell.getByText("Privacy Policy: version 3")).toBeVisible();
    expect(
      bell.getByText("Applies from November 27, 2026. Until then, version 2 is in force."),
    ).toBeVisible();
    expect(bell.getByText(/turn that off in Settings before that day/)).toBeVisible();
    await vi.waitFor(() => expect(button).not.toHaveClass("nt-bell-new"));
    expect(button).not.toHaveAccessibleDescription("1 new");
    await userEvent.click(bell.getByRole("button", { name: "Read Privacy Policy, version 3" }));
    expect(opened).toEqual([{ screen: "legal", parts: ["privacy-policy", "next"] }]);
    cleanup();
    // Shown once on this device, it has no dot again; no profile keeping works, no line of it.
    renderBar({ ...learnerWith(), storing: false }, legalApi([next]));
    const again = screen.getByRole("button", { name: "Notifications" });
    await userEvent.click(again);
    expect(await screen.findByText("Privacy Policy: version 3")).toBeVisible();
    expect(again).not.toHaveClass("nt-bell-new");
    expect(screen.queryByText(/turn that off in Settings/)).toBeNull();
    cleanup();
    // A learner who decides themselves has the switch in their own menu.
    const plain = learnerWith();
    const own = create(ProfileSchema, {
      ...plain.learner,
      consent: create(ProfileConsentSchema, { giver: ConsentGiver.LEARNER }),
      workStorage: true,
    });
    renderBar({ ...plain, learner: own, storing: true }, legalApi([next]));
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText(/switch that off in your menu before that day/)).toBeVisible();
    expect(screen.queryByText(/turn that off in Settings/)).toBeNull();
    window.localStorage.removeItem("novatrail.bell.seen");
  });

  it("tells in the bell of the goal's ends after the text's next version, a line for each goal, each profile its own, kept on the device", async () => {
    window.localStorage.removeItem("novatrail.bell.seen");
    const ends = [
      end("space", GoalEndReason.MONTH_OVER, "2026-11-24T09:00:00Z"),
      end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z"),
      end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:40:00Z"),
      end("logic", GoalEndReason.REMOVED, "2026-11-27T09:00:00Z"),
      end("creativity", GoalEndReason.NOTHING_LEFT, "2026-11-29T09:00:00Z"),
      end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:42:00Z"),
      end("strategy", 9 as GoalEndReason, "2026-11-20T09:00:00Z"),
    ];
    const { backend, device } = memoryDevice();
    renderBar({ ...learnerWith(undefined, ends), device }, legalApi([NEXT]));
    const button = screen.getByRole("button", { name: "Notifications" });
    // The text's line and a line for each of five goals.
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("6 new"));
    await userEvent.click(button);
    const bell = screen.getByRole("dialog", { name: "Notifications" });
    expect(captions(bell)).toEqual(["Documents", "Goals"]);
    expect(titles(bell)).toEqual([
      "Privacy Policy: version 3",
      "Numbers and counting",
      "Creativity",
      "Logic and reasoning",
      "Space and shapes",
      "Strategy",
    ]);
    const numbers = goalLine(bell, "Numbers and counting");
    expect(numbers.getByText("Reached")).toBeVisible();
    expect(numbers.getByText(day("2026-11-30T09:00:00Z"))).toBeVisible();
    expect(goalLine(bell, "Space and shapes").getByText("Removed: a month passed")).toBeVisible();
    expect(goalLine(bell, "Creativity").getByText("Removed: nothing is left to do")).toBeVisible();
    expect(goalLine(bell, "Strategy").getByText("Removed")).toBeVisible();
    // The earlier ends of a goal folded behind "N more", each with its day and time.
    const more = numbers.getByRole("button", { name: "2 more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(bell.querySelector(".nt-bell-earlier")).toBeNull();
    await userEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(
      [...bell.querySelectorAll(".nt-bell-earlier > li")].map((line) => line.textContent),
    ).toEqual([
      `Removed${goalMoment(new Date("2026-11-27T18:42:00Z"), "en")}`,
      `Removed${goalMoment(new Date("2026-11-27T18:40:00Z"), "en")}`,
    ]);
    await userEvent.click(more);
    expect(bell.querySelector(".nt-bell-earlier")).toBeNull();
    await vi.waitFor(() => expect(button).not.toHaveClass("nt-bell-new"));
    expect(button).not.toHaveAccessibleDescription(/new/);
    // Every end shown is seen, the earlier ones too.
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.goalEndsSeen()).toHaveLength(7),
    );
    const asked = vi.fn();
    window.addEventListener(SKILLS_ASKED, asked);
    await userEvent.click(
      within(bell).getByRole("button", { name: /^Logic and reasoning\s*Removed/ }),
    );
    window.removeEventListener(SKILLS_ASKED, asked);
    expect(window.location.hash).toBe(formatHash(COGNITIVE_MAP));
    expect(asked).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();

    // The page loaded again, its database opened anew: the ends shown, and the text, have no dot.
    const again = memoryDevice(backend).device;
    renderBar({ ...learnerWith(undefined, ends), device: again }, legalApi([NEXT]));
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Strategy")).toBeVisible();
    expect(screen.getByRole("button", { name: "Notifications" })).not.toHaveClass("nt-bell-new");
    cleanup();

    // Another profile of the device has its own: the same ends are new to it.
    renderBar({ ...learnerWith(undefined, ends.slice(0, 1), "p2"), device: again });
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Notifications" })).toHaveAccessibleDescription(
        "1 new",
      ),
    );
    cleanup();

    // The profile erased on the device, what its bell showed goes with it.
    expect(await eraseProfile(again, "p1")).toBe(true);
    renderBar({ ...learnerWith(undefined, ends.slice(1, 2)), device: again });
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Notifications" })).toHaveAccessibleDescription(
        "1 new",
      ),
    );
    window.localStorage.removeItem("novatrail.bell.seen");
  });

  it("removes a line by its ×, a goal's with its earlier ends, and gives it back by Undo, kept removed in the profile alone", async () => {
    window.localStorage.removeItem("novatrail.bell.seen");
    const ends = [
      end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z"),
      end("creativity", GoalEndReason.NOTHING_LEFT, "2026-11-29T09:00:00Z"),
      end("numbers", GoalEndReason.REMOVED, "2026-11-27T18:42:00Z"),
    ];
    const { backend, device } = memoryDevice();
    renderBar({ ...learnerWith(undefined, ends), device }, legalApi([NEXT]));
    const button = screen.getByRole("button", { name: "Notifications" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("3 new"));
    await userEvent.click(button);
    const bell = screen.getByRole("dialog", { name: "Notifications" });
    const list = within(bell).getByRole("region", { name: "List of notifications" });

    // One end of a goal: "Notification removed", and Undo puts the line back in its place.
    await userEvent.click(
      within(bell).getByRole("button", {
        name: "Remove the notifications of the goal “Creativity”",
      }),
    );
    expect(titles(bell)).toEqual(["Privacy Policy: version 3", "Numbers and counting"]);
    expect(within(bell).getByRole("status")).toHaveTextContent("Notification removed");
    expect(document.activeElement).toBe(list);
    await userEvent.click(within(bell).getByRole("button", { name: "Undo" }));
    expect(within(bell).queryByRole("status")).toBeNull();
    expect(titles(bell)).toEqual([
      "Privacy Policy: version 3",
      "Numbers and counting",
      "Creativity",
    ]);

    // A goal with earlier ends goes with them; the text's line by its own ×.
    await userEvent.click(
      within(bell).getByRole("button", {
        name: "Remove the notifications of the goal “Numbers and counting”",
      }),
    );
    expect(within(bell).getByRole("status")).toHaveTextContent("Notifications removed");
    await userEvent.click(
      within(bell).getByRole("button", {
        name: "Remove the notification: Privacy Policy: version 3",
      }),
    );
    expect(within(bell).getByRole("status")).toHaveTextContent("Notification removed");
    expect(captions(bell)).toEqual(["Goals"]);
    expect(titles(bell)).toEqual(["Creativity"]);
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.bellGone()).toHaveLength(3),
    );
    // Closed, the bar goes.
    await userEvent.keyboard("{Escape}");
    await userEvent.click(button);
    expect(
      within(screen.getByRole("dialog", { name: "Notifications" })).queryByRole("status"),
    ).toBeNull();
    cleanup();

    // The frame opened again: what was removed stays removed, and counts for no dot.
    renderBar(
      { ...learnerWith(undefined, ends), device: memoryDevice(backend).device },
      legalApi([NEXT]),
    );
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    const reopened = screen.getByRole("dialog", { name: "Notifications" });
    await vi.waitFor(() => expect(titles(reopened)).toEqual(["Creativity"]));
    cleanup();

    // Another profile of the device still shows them, the text's line too.
    renderBar(
      { ...learnerWith(undefined, ends, "p2"), device: memoryDevice(backend).device },
      legalApi([NEXT]),
    );
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Notifications" })).toHaveAccessibleDescription(
        "2 new",
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(titles(screen.getByRole("dialog", { name: "Notifications" }))).toEqual([
      "Privacy Policy: version 3",
      "Numbers and counting",
      "Creativity",
    ]);
    cleanup();

    // A new end of a goal removed gives it a line again, new to the dot.
    const later = end("numbers", GoalEndReason.MONTH_OVER, "2026-12-01T09:00:00Z");
    renderBar(
      { ...learnerWith(undefined, [later, ...ends]), device: memoryDevice(backend).device },
      legalApi([NEXT]),
    );
    const bellAgain = screen.getByRole("button", { name: "Notifications" });
    await vi.waitFor(() => expect(bellAgain).toHaveAccessibleDescription("1 new"));
    await userEvent.click(bellAgain);
    const withLater = screen.getByRole("dialog", { name: "Notifications" });
    expect(titles(withLater)).toEqual(["Numbers and counting", "Creativity"]);
    expect(within(withLater).queryByRole("button", { name: /more$/ })).toBeNull();
    window.localStorage.removeItem("novatrail.bell.seen");
  });

  it("tells the owner how the children's goals ended, whose each was and where the next one is set", async () => {
    const child = (
      profileId: string,
      pseudonym: string,
      goalEnds: GoalEnd[],
      goal?: string,
    ): Profile =>
      create(ProfileSchema, {
        profileId,
        pseudonym,
        ageCategory: "under_13",
        goalEnds,
        ...(goal === undefined
          ? {}
          : {
              goal: {
                items: [areaItem(goal)],
                until: timestampFromDate(new Date("2099-01-01T00:00:00Z")),
              },
            }),
      });
    const comet = child("c1", "Comet", [
      end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z"),
      end("numbers", GoalEndReason.MONTH_OVER, "2026-10-20T09:00:00Z"),
    ]);
    const maple = child(
      "c2",
      "Maple",
      [end("space", GoalEndReason.MONTH_OVER, "2026-12-01T09:00:00Z")],
      "logic",
    );
    const { device } = memoryDevice();
    renderBar({ ...learnerWith(), device, children: [comet, maple] });
    const button = screen.getByRole("button", { name: "Notifications" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("2 new"));
    await userEvent.click(button);
    const bell = screen.getByRole("dialog", { name: "Notifications" });
    expect(captions(bell)).toEqual(["Children's goals"]);
    expect(titles(bell)).toEqual(["Maple · Space and shapes", "Comet · Numbers and counting"]);
    const [first, second] = [...bell.querySelectorAll(".nt-bell-item")].map(
      (line) => line.textContent,
    );
    // A goal in force already: nothing to set. And no way to the child's map from here.
    expect(first).toContain("Removed: a month passed");
    expect(first).not.toContain("The next one");
    expect(second).toContain(`Reached· ${day("2026-11-30T09:00:00Z")}`);
    expect(second).toContain("The next one is set in Comet's profile, on the cognitive map");
    expect(bell.querySelectorAll(".nt-bell-item button")).toHaveLength(2);
    // Its × takes the earlier ends too, in the owner's bell alone.
    await userEvent.click(
      within(bell).getByRole("button", {
        name: "Remove the notification of Comet's goal “Numbers and counting”",
      }),
    );
    expect(titles(bell)).toEqual(["Maple · Space and shapes"]);
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.bellGone()).toHaveLength(2),
    );
    await userEvent.click(within(bell).getByRole("button", { name: "Undo" }));
    expect(titles(bell)).toHaveLength(2);
  });

  it("gives the session a child's profile too, where its goal ended while the owner's frame opens", async () => {
    const was = create(ProfileSchema, { profileId: "c1", pseudonym: "Comet" });
    const now = create(ProfileSchema, {
      ...was,
      goalEnds: [end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z")],
    });
    const saved: Profile[] = [];
    const learner = learnerWith();
    renderBar(
      { ...learner, children: [was], onSaved: (profile) => saved.push(profile) },
      accountApi([learner.learner, now]),
    );
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]?.profileId).toBe("c1");
  });

  it("removes every line by the trash of the heading, and gives them all back by Undo", async () => {
    window.localStorage.removeItem("novatrail.bell.seen");
    const ends = [
      end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z"),
      end("logic", GoalEndReason.REMOVED, "2026-11-27T09:00:00Z"),
    ];
    const { device } = memoryDevice();
    renderBar({ ...learnerWith(undefined, ends), device }, legalApi([NEXT]));
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    const bell = screen.getByRole("dialog", { name: "Notifications" });
    await within(bell).findByText("Privacy Policy: version 3");
    await userEvent.click(within(bell).getByRole("button", { name: "Remove all notifications" }));
    expect(within(bell).getByText("Nothing new yet")).toBeVisible();
    expect(within(bell).getByRole("status")).toHaveTextContent("Notifications removed");
    expect(within(bell).queryByRole("button", { name: "Remove all notifications" })).toBeNull();
    expect(document.activeElement).toBe(bell.querySelector(".nt-pop-content"));
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.bellGone()).toHaveLength(3),
    );
    await userEvent.click(within(bell).getByRole("button", { name: "Undo" }));
    expect(titles(bell)).toEqual([
      "Privacy Policy: version 3",
      "Numbers and counting",
      "Logic and reasoning",
    ]);
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.bellGone()).toEqual([]),
    );
    window.localStorage.removeItem("novatrail.bell.seen");
  });

  it("keeps the bar of a removal with no timer, the next removal its own, till the window closes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      renderBar(
        learnerWith(undefined, [
          end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z"),
          end("creativity", GoalEndReason.NOTHING_LEFT, "2026-11-29T09:00:00Z"),
        ]),
      );
      fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
      const dialog = screen.getByRole("dialog", { name: "Notifications" });
      const bell = within(dialog);
      fireEvent.click(
        bell.getByRole("button", { name: "Remove the notifications of the goal “Creativity”" }),
      );
      expect(bell.getByRole("status")).toHaveTextContent("Notification removed");
      act(() => vi.advanceTimersByTime(10 * 60 * 1000));
      expect(bell.getByRole("status")).toBeVisible();

      // The next removal replaces the bar, and its Undo gives back that removal alone.
      fireEvent.click(
        bell.getByRole("button", {
          name: "Remove the notifications of the goal “Numbers and counting”",
        }),
      );
      expect(bell.getAllByRole("status")).toHaveLength(1);
      expect(bell.getByText("Nothing new yet")).toBeVisible();
      act(() => vi.advanceTimersByTime(10 * 60 * 1000));
      fireEvent.click(bell.getByRole("button", { name: "Undo" }));
      expect(bell.queryByRole("status")).toBeNull();
      await vi.waitFor(() => expect(titles(dialog)).toEqual(["Numbers and counting"]));
    } finally {
      vi.useRealTimers();
    }

    // Closed, the bar goes, and what it would have given back stays removed.
    const bell = within(screen.getByRole("dialog", { name: "Notifications" }));
    await userEvent.click(
      bell.getByRole("button", {
        name: "Remove the notifications of the goal “Numbers and counting”",
      }),
    );
    expect(bell.getByRole("status")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    const again = within(screen.getByRole("dialog", { name: "Notifications" }));
    expect(again.queryByRole("status")).toBeNull();
    expect(again.getByText("Nothing new yet")).toBeVisible();
  });

  it("tells of a goal's end with no legal text read, in the profile's language", async () => {
    const reached = create(GoalEndSchema, { area: "logic", reason: GoalEndReason.REACHED });
    render(
      inLanguage(
        <ApiProvider value={{} as Api}>
          <LearnerProvider value={learnerWith(undefined, [reached])}>
            <AttemptProvider learner={learnerWith().learner}>
              <div className="nt-shell">
                <ShellBar place="cognitive" />
              </div>
            </AttemptProvider>
          </LearnerProvider>
        </ApiProvider>,
        "ru",
      ),
    );
    const button = screen.getByRole("button", { name: "Уведомления" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("новых: 1"));
    await userEvent.click(button);
    const bell = within(screen.getByRole("dialog", { name: "Уведомления" }));
    expect(bell.getByText("Логика и рассуждение")).toBeVisible();
    expect(bell.getByText("Достигнута")).toBeVisible();
    expect(bell.getByRole("button", { name: /^Логика и рассуждение\s*Достигнута$/ })).toBeVisible();
    expect(
      bell.getByRole("button", { name: "Удалить уведомления о цели «Логика и рассуждение»" }),
    ).toBeVisible();
    expect(bell.getByRole("heading", { name: "Цели" })).toBeVisible();
    expect(bell.queryByText("Пока ничего нового")).toBeNull();
  });

  it("tells of a next version with none in force, outside a learner's screens with no end of a goal", async () => {
    window.localStorage.removeItem("novatrail.bell.seen");
    const next = create(LegalTextSchema, {
      id: "terms-of-use",
      version: 1,
      inForceSince: "2026-11-27",
    });
    render(
      inLanguage(
        <ApiProvider value={legalApi([next], false)}>
          <Bell />
        </ApiProvider>,
      ),
    );
    const button = screen.getByRole("button", { name: "Notifications" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("1 new"));
    await userEvent.click(button);
    const bell = within(screen.getByRole("dialog", { name: "Notifications" }));
    expect(bell.getByText("Applies from November 27, 2026.")).toBeVisible();
    expect(bell.queryByText(/Until then/)).toBeNull();
    expect(bell.queryByText("Goals")).toBeNull();
    expect(bell.getByRole("heading", { name: "Documents" })).toBeVisible();
    window.localStorage.removeItem("novatrail.bell.seen");
  });

  it("gives the session the profile api holds as the frame opens, where its goal's ends changed", async () => {
    const reached = create(GoalEndSchema, {
      area: "numbers",
      reason: GoalEndReason.REACHED,
      endedAt: timestampFromDate(new Date("2026-11-30T12:00:00Z")),
    });
    const saved: Profile[] = [];
    const now = learnerWith(undefined, [reached]).learner;
    const other = learnerWith(undefined, [], "p2").learner;
    renderBar(
      { ...learnerWith(), onSaved: (profile) => saved.push(profile) },
      accountApi([other, now]),
    );
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]?.goalEnds.map((end) => end.area)).toEqual(["numbers"]);
    cleanup();
    // The same goal and ends as the session's: nothing to give.
    renderBar(
      { ...learnerWith(undefined, [reached]), onSaved: (profile) => saved.push(profile) },
      accountApi([now]),
    );
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Numbers and counting")).toBeVisible();
    expect(saved).toHaveLength(1);
  });

  it("reads no account as the frame opens on the one the session has just read, and reads it as the frame opens next", async () => {
    const reached = create(GoalEndSchema, {
      area: "numbers",
      reason: GoalEndReason.REACHED,
      endedAt: timestampFromDate(new Date("2026-11-30T12:00:00Z")),
    });
    const asked = vi.fn();
    const api = accountApi([learnerWith(undefined, [reached]).learner], asked);
    // The session's one answer of GetAccount, the first that asks taking it.
    let named = true;
    const saved: Profile[] = [];
    const learner: Learner = {
      ...learnerWith(),
      onSaved: (profile) => saved.push(profile),
      takeAccount: () => {
        const was = named;
        named = false;
        return was;
      },
    };
    renderBar(learner, api);
    expect(named).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Nothing new yet")).toBeVisible();
    expect(asked).not.toHaveBeenCalled();
    cleanup();
    renderBar(learner, api);
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(asked).toHaveBeenCalledOnce();
  });

  it("says in the bell that nothing is new", async () => {
    renderBar();
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    const bell = within(screen.getByRole("dialog", { name: "Notifications" }));
    expect(bell.getByText("Nothing new yet")).toBeVisible();
  });

  it("names a place by a tooltip while it shows its icon alone, and not once its words show", async () => {
    await page.viewport(800, 640);
    renderBar();
    const subjects = screen.getByRole("link", { name: "Subjects" });
    await userEvent.hover(subjects);
    await expect.poll(() => document.querySelector(".nt-tooltip")?.textContent).toBe("Subjects");
    await userEvent.unhover(subjects);
    await expect.poll(() => document.querySelector(".nt-tooltip")).toBeNull();

    // The cognitive map as the other places; Escape dismisses its tooltip, the pointer on it.
    const map = () => screen.getByRole("link", { name: "Cognitive map" });
    await hoverForTip(map, "Cognitive map");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => document.querySelector(".nt-tooltip")).toBeNull();
    await userEvent.unhover(map());

    await page.viewport(1300, 768);
    // A loaded Firefox lays the page out at the new width a moment after the viewport changed: the
    // pointer goes to the map once the places show their words, or it lands where the map stood.
    await expect.poll(() => captionHidden(subjects)).toBe(false);
    await userEvent.hover(map());
    // No tooltip is the check, so nothing to wait for: the tooltip's own timer, set first and
    // shorter than this pause, has fired and its render has run by the end of the pause.
    await new Promise((done) => setTimeout(done, TIP_DELAY_MS + 100));
    expect(document.querySelector(".nt-tooltip")).toBeNull();
  });
});
