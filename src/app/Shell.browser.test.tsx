// The frame of Home: the places alone in its row, Settings in the profile's menu leading to the
// section for adults, the tutor's panel to the attempt open and to a task from paper, the bell says that nothing is new, or tells of the next version of a legal text and the ends of the profile's goal, and a place that shows its icon
// alone, from 600 CSS px to 72em, is named by a tooltip of its words.

import {
  AccountService,
  type Profile,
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
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { type Api, createApi } from "../api/client.ts";
import { goalDay } from "../cognitive/goal.ts";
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
    window.localStorage.removeItem("novatrail.bell.seen");
  });

  it("tells in the bell of the goal's ends after the text's next version, each profile its own, kept on the device", async () => {
    window.localStorage.removeItem("novatrail.bell.seen");
    const end = (area: string, reason: GoalEndReason, at: string) =>
      create(GoalEndSchema, { area, reason, endedAt: timestampFromDate(new Date(at)) });
    const ends = [
      end("space", GoalEndReason.MONTH_OVER, "2026-11-24T09:00:00Z"),
      end("numbers", GoalEndReason.REACHED, "2026-11-30T09:00:00Z"),
      end("logic", GoalEndReason.REMOVED, "2026-11-27T09:00:00Z"),
      end("creativity", GoalEndReason.NOTHING_LEFT, "2026-11-29T09:00:00Z"),
      end("strategy", 9 as GoalEndReason, "2026-11-20T09:00:00Z"),
    ];
    const next = create(LegalTextSchema, {
      id: "privacy-policy",
      version: 3,
      inForceSince: "2026-11-27",
    });
    const { backend, device } = memoryDevice();
    const day = (at: string) => goalDay(new Date(at), "en");
    renderBar({ ...learnerWith(undefined, ends), device }, legalApi([next]));
    const button = screen.getByRole("button", { name: "Notifications" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription("6 new"));
    await userEvent.click(button);
    const bell = screen.getByRole("dialog", { name: "Notifications" });
    expect(
      [...bell.querySelectorAll(".nt-bell-text > b")].map((title) => title.textContent),
    ).toEqual([
      "Privacy Policy: version 3",
      "Goal “Numbers and counting” reached",
      "Goal “Creativity” removed: nothing is left to do in it",
      "Goal “Logic and reasoning” removed",
      "Goal “Space and shapes” removed: a month passed",
      "Goal “Strategy” removed",
    ]);
    expect(within(bell).getByText(day("2026-11-30T09:00:00Z"))).toBeVisible();
    await vi.waitFor(() => expect(button).not.toHaveClass("nt-bell-new"));
    expect(button).not.toHaveAccessibleDescription(/new/);
    await vi.waitFor(async () =>
      expect(await (await openProfile(device, "p1"))?.goalEndsSeen()).toHaveLength(5),
    );
    const asked = vi.fn();
    window.addEventListener(SKILLS_ASKED, asked);
    await userEvent.click(
      within(bell).getAllByRole("button", { name: "Open the cognitive map" })[0] as HTMLElement,
    );
    window.removeEventListener(SKILLS_ASKED, asked);
    expect(window.location.hash).toBe(formatHash(COGNITIVE_MAP));
    expect(asked).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();

    // The page loaded again, its database opened anew: the ends shown, and the text, have no dot.
    const again = memoryDevice(backend).device;
    renderBar({ ...learnerWith(undefined, ends), device: again }, legalApi([next]));
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Goal “Strategy” removed")).toBeVisible();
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
    expect(bell.getByText("Цель «Логика и рассуждение» достигнута")).toBeVisible();
    expect(bell.getByRole("button", { name: "Открыть когнитивную карту" })).toBeVisible();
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
    expect(bell.queryByRole("button", { name: "Open the cognitive map" })).toBeNull();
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
    expect(await screen.findByText("Goal “Numbers and counting” reached")).toBeVisible();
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
