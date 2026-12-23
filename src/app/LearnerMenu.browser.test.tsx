// The profile's menu: the pill shows the avatar and the pseudonym and is named by what it
// opens; the menu names who is learning now, with no tick — there is nothing to choose there —, and
// holds the switch, Settings — the section for adults, on a child's profile behind the PIN asked in
// the menu's own place —, Help, a child's under 18, in the menu's place too, with a way back, and
// Sign out, each that leaves closing it first; none with no learner. And the bar that holds it on
// each learner's screen.

import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ProfileSchema,
  type SetWorkStorageRequest,
  type VerifyPinRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { LearnerBar } from "./App.tsx";
import { LearnerMenu } from "./LearnerMenu.tsx";

function chosen(ageCategory = "adult"): Learner {
  return {
    learner: create(ProfileSchema, {
      profileId: "p1",
      pseudonym: "Sam",
      avatar: "wave",
      ageCategory,
      owner: ageCategory === "adult",
    }),
    switchLearner: vi.fn(),
    signOut: vi.fn(),
    openLegal: vi.fn(),
    onSaved: vi.fn(),
    onFailed: vi.fn(),
  };
}

/** The menu of the learner given, under a client that is never called. */
function menuOf(learner: Learner, language?: "ru", api = {} as Api): ReactNode {
  return inLanguage(
    <ApiProvider value={api}>
      <LearnerProvider value={learner}>
        <LearnerMenu />
      </LearnerProvider>
    </ApiProvider>,
    language,
  );
}

afterEach(async () => {
  cleanup();
  if (window.location.hash !== "") {
    const changed = new Promise((done) =>
      window.addEventListener("hashchange", done, { once: true }),
    );
    window.location.hash = "";
    await act(() => changed);
  }
});

describe("the profile's menu", () => {
  it("names the learner chosen with no tick, and switches, opens Settings or signs out", async () => {
    const learner = chosen();
    render(menuOf(learner));
    const pill = screen.getByRole("button", { name: "Sam, profile menu" });
    expect(pill).toHaveTextContent("Sam");
    expect(pill.querySelector('[data-avatar="wave"]')).not.toBeNull();
    await userEvent.click(pill);
    const dialog = screen.getByRole("dialog", { name: "Profile menu" });
    const menu = within(dialog);
    expect(menu.getByText("Learning now")).toBeVisible();
    expect(menu.getByText("Sam")).toBeVisible();
    expect(menu.getByText("Your profile")).toBeVisible();
    expect(dialog.querySelector(".nt-menu-tick")).toBeNull();
    expect([...dialog.querySelectorAll(".nt-menu-row")].map((row) => row.textContent)).toEqual([
      "Switch learner",
      "Settings",
      "Help",
      "Sign out",
    ]);
    expect(menu.queryByRole("radio")).toBeNull();

    await userEvent.click(menu.getByRole("button", { name: "Switch learner" }));
    expect(learner.switchLearner).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();

    await userEvent.click(pill);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(learner.signOut).toHaveBeenCalledOnce();

    await userEvent.click(pill);
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(window.location.hash).toBe("#/adults");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens Help in its rows' place, the focus on its heading, and comes back to its row", async () => {
    render(menuOf(chosen()));
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    const menu = within(screen.getByRole("dialog", { name: "Profile menu" }));
    await userEvent.click(menu.getByRole("button", { name: "Help" }));
    expect(menu.getByRole("heading", { level: 2, name: "Help" })).toHaveFocus();
    expect(menu.queryByRole("button", { name: "Switch learner" })).toBeNull();
    await userEvent.click(menu.getByRole("button", { name: "Profile" }));
    expect(menu.getByRole("button", { name: "Help" })).toHaveFocus();
    expect(menu.getByRole("button", { name: "Switch learner" })).toBeVisible();
    // Closed and opened again, the menu shows its rows.
    await userEvent.click(menu.getByRole("button", { name: "Help" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    expect(screen.getByRole("button", { name: "Switch learner" })).toBeVisible();
  });

  it("asks the PIN in its place before a child's Settings, and gives a child a Help of their own", async () => {
    const pins: string[] = [];
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: (request: VerifyPinRequest) => {
          pins.push(request.pin);
          return {
            check: request.pin === "2580" ? { matches: true } : { matches: false, attemptsLeft: 2 },
          };
        },
      }),
    );
    const openSettings = vi.fn();
    render(menuOf({ ...chosen("under_13"), settingsLocked: true, openSettings }, undefined, api));
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    const menu = within(screen.getByRole("dialog", { name: "Profile menu" }));
    expect(menu.getByText("Learner")).toBeVisible();
    await userEvent.click(menu.getByRole("button", { name: "Help" }));
    expect(menu.getByRole("heading", { level: 2, name: "Help" })).toHaveFocus();
    expect(menu.getByText("Tell a grown-up you trust right away")).toBeVisible();
    expect(menu.queryByRole("button", { name: "Privacy Policy" })).toBeNull();
    await userEvent.click(menu.getByRole("button", { name: "Profile" }));
    const settings = menu.getByRole("button", { name: "Settings, behind the PIN" });
    await userEvent.click(settings);
    expect(menu.getByRole("heading", { level: 2, name: "For grown-ups" })).toHaveFocus();
    // Back to the rows, the focus on Settings, which led there.
    await userEvent.click(menu.getByRole("button", { name: "Profile" }));
    expect(menu.getByRole("button", { name: "Settings, behind the PIN" })).toHaveFocus();
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    // Typed or tapped: a wrong PIN says the tries left, the right one opens Settings.
    await userEvent.keyboard("1111");
    expect(await menu.findByRole("alert")).toHaveTextContent("Wrong PIN. 2 more tries");
    expect(openSettings).not.toHaveBeenCalled();
    for (const digit of "2580") await userEvent.click(menu.getByRole("button", { name: digit }));
    await vi.waitFor(() => expect(openSettings).toHaveBeenCalledOnce());
    expect(pins).toEqual(["1111", "2580"]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("opens a learner's own text in a sheet, a child's by their category, and none for an adult", async () => {
    const api = routedApi((router) =>
      router.service(LegalService, {
        getLegalTexts: () => ({
          texts: [
            {
              id: "child-notice",
              version: 1,
              inForceSince: "2026-12-17",
              body: "# For you\n",
              summary: "NovaTrail keeps your work.",
              summaryLanguage: "en",
            },
          ],
        }),
      }),
    );
    render(menuOf(chosen("under_13"), undefined, api));
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    const dialog = screen.getByRole("dialog", { name: "Profile menu" });
    expect([...dialog.querySelectorAll(".nt-menu-row")].map((row) => row.textContent)).toEqual([
      "Switch learner",
      "Settings",
      "Help",
      "What we keep about you",
      "Sign out",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "What we keep about you" }));
    expect(screen.queryByRole("dialog", { name: "Profile menu" })).toBeNull();
    await screen.findByRole("dialog", { name: "For you" });
    expect(await screen.findByText("NovaTrail keeps your work.")).toBeVisible();
  });

  it("holds the switch of a learner who decides on their works: on, it asks; off, it goes at once", async () => {
    const pebble = (over: object) =>
      create(ProfileSchema, {
        profileId: "p1",
        pseudonym: "Sam",
        ageCategory: "from_consent_to_18",
        consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
        ...over,
      });
    const sent: SetWorkStorageRequest[] = [];
    let fails = 1;
    const api = routedApi((router) =>
      router.service(AccountService, {
        setWorkStorage: (request) => {
          sent.push(request);
          if (fails-- > 0) throw new ConnectError("down", Code.Internal);
          return { profile: pebble({ workStorage: request.enabled }) };
        },
      }),
    );
    const askKeeping = vi.fn();
    const off = { ...chosen(), learner: pebble({}), askKeeping };
    render(menuOf(off, undefined, api));
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    const row = () => screen.getByRole("switch", { name: "Keep my works on the server" });
    expect(row()).not.toBeChecked();
    await userEvent.click(row());
    expect(askKeeping).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sent).toEqual([]);
    cleanup();
    const on = {
      ...chosen(),
      learner: pebble({ workStorage: true, workStorageGiver: ConsentGiver.LEARNER }),
      askKeeping,
      followStorage: vi.fn(),
    };
    render(menuOf(on, undefined, api));
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    expect(row()).toBeChecked();
    // What failed stands under the switch, and it is pressed again.
    await userEvent.click(row());
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(on.onFailed).toHaveBeenCalledOnce();
    await userEvent.click(row());
    await vi.waitFor(() => expect(on.onSaved).toHaveBeenCalledOnce());
    expect(on.followStorage).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(askKeeping).toHaveBeenCalledOnce();
    expect(sent.map((each) => [each.action, each.enabled])).toEqual([
      [Action.LEARNING, false],
      [Action.LEARNING, false],
    ]);
  });

  it("is in Russian on a Russian screen, and not there with no learner", async () => {
    render(menuOf(chosen(), "ru"));
    await userEvent.click(screen.getByRole("button", { name: "Sam, меню профиля" }));
    const menu = within(screen.getByRole("dialog", { name: "Меню профиля" }));
    expect(menu.getByText("Сейчас учится")).toBeVisible();
    expect(menu.getByRole("button", { name: "Сменить ученика" })).toBeVisible();
    expect(menu.getByRole("button", { name: "Настройки" })).toBeVisible();
    await userEvent.click(menu.getByRole("button", { name: "Помощь" }));
    expect(menu.getByRole("button", { name: "Профиль" })).toBeVisible();
    cleanup();
    render(inLanguage(<LearnerMenu />));
    expect(screen.queryByRole("button", { name: /profile menu/ })).toBeNull();
  });
});

describe("the learner's bar", () => {
  function renderBar(screenName: string) {
    window.location.hash = `#/${screenName}`;
    return render(
      inLanguage(
        <LearnerProvider value={chosen()}>
          <LearnerBar />
        </LearnerProvider>,
      ),
    );
  }

  it("is none on Home, Subjects, the skill map, the lesson, the task and a task from paper, the buttons on the others", () => {
    // Home, Subjects and the skill map have the profile's menu in the frame's top bar, the
    // lesson and the task the pill in their own top bar, and a task from paper a
    // top bar of its own.
    for (const own of ["home", "subjects", "skill-map", "lesson", "task", "paper"]) {
      renderBar(own);
      expect(screen.queryByRole("banner")).toBeNull();
      cleanup();
    }
    // Any other screen, as one yet to come, keeps a way to switch.
    renderBar("adults");
    expect(screen.getByRole("button", { name: "Switch learner" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Help" })).toBeNull();
    cleanup();
  });
});
