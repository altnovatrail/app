// Help in the profile's menu, in the rows' place. The adult's: the three things and the three texts of
// the app itself — no link out of it —: the policy and the terms each a sheet over the screen whose
// foot opens its page home's way back, and the page Accessibility. A child's: the grown-up they turn to,
// and as it is read aloud.

import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  LegalService,
  LegalTextSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import type { Language } from "../i18n/language.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSpeech, voice } from "../test/speech.ts";
import "../theme/theme.css";
import { SpeechProvider } from "../voice/VoicingContext.tsx";
import { LearnerMenu } from "./LearnerMenu.tsx";

function chosen(ageCategory: string, openLegal = vi.fn()): Learner {
  return {
    learner: create(ProfileSchema, {
      profileId: "p1",
      pseudonym: "Sam",
      ageCategory,
      country: "US",
    }),
    switchLearner: () => {},
    signOut: () => {},
    openLegal,
    onSaved: () => {},
    onFailed: () => {},
  };
}

/** api by connect-es's router: each text in force, version 1, its gist its name. */
const API = createApi({
  baseUrl: "https://api.example.org",
  tokens: { token: async () => "t", signOut: async () => {} },
  on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
  sleep: async () => {},
  transport: (interceptors) =>
    createRouterTransport(
      (router: ConnectRouter) => {
        router.service(LegalService, {
          getLegalTexts: () => ({
            texts: ["privacy-policy", "terms-of-use"].map((id) =>
              create(LegalTextSchema, {
                id,
                version: 1,
                inForceSince: "2026-11-11",
                body: "# A text\n",
                summary: `The gist of ${id}.`,
                summaryLanguage: "en",
              }),
            ),
          }),
        });
      },
      { transport: { interceptors } },
    ),
});

/** A device with a voice for each language of the screens. */
const VOICES = [voice("Samantha", "en-US"), voice("Milena", "ru-RU")];

/** The profile's menu of the learner given, opened on Help: the pill, and Help's dialog. */
async function openHelp(learner: Learner, language: Language = "en", speech = fakeSpeech(VOICES)) {
  render(
    inLanguage(
      <ApiProvider value={API}>
        <SpeechProvider value={speech.speech}>
          <LearnerProvider value={learner}>
            <LearnerMenu />
          </LearnerProvider>
        </SpeechProvider>
      </ApiProvider>,
      language,
    ),
  );
  const pill = screen.getByRole("button", { name: /profile menu|меню профиля/ });
  await userEvent.click(pill);
  await userEvent.click(
    screen.getByRole("button", { name: language === "ru" ? "Помощь" : "Help" }),
  );
  return { pill, dialog: screen.getByRole("dialog") };
}

afterEach(() => {
  cleanup();
});

describe("the adult's Help", () => {
  it("says the three things, and leads to the app's own texts alone", async () => {
    const openLegal = vi.fn();
    const { pill, dialog } = await openHelp(chosen("adult", openLegal));
    const help = within(dialog);
    expect(help.getByRole("heading", { level: 2, name: "Help" })).toBeVisible();
    expect(help.getByText("The tutor is an AI")).toBeVisible();
    expect(help.getByText(/The AI checks a task from paper, a program the rest/)).toBeVisible();
    expect(
      help.getByText(/Report a problem at the task\. .* its flag, Report this task$/),
    ).toBeVisible();
    expect(help.getByText("Your name is made up")).toBeVisible();
    // No link out of the app, and no helpline: buttons of the app's own pages alone, after the way
    // back to the menu.
    expect(dialog.querySelectorAll("a")).toHaveLength(0);
    expect(dialog.textContent).not.toMatch(/https?:|www\.|\+?\d[\d -]{6,}/);
    expect(
      help
        .getAllByRole("button")
        .map((page) => page.textContent)
        .filter((text) => text !== ""),
    ).toEqual([
      "Profile",
      "How to use the AI tutor safely",
      "Privacy Policy",
      "Terms of Use",
      "Accessibility",
    ]);

    // A text: its sheet over the screen, once read, the menu gone; its foot, the text's page.
    await userEvent.click(help.getByRole("button", { name: "Terms of Use" }));
    const terms = within(await screen.findByRole("dialog", { name: "Terms of Use" }));
    expect(terms.getByText("The gist of terms-of-use.")).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Profile menu" })).toBeNull();
    expect(openLegal).not.toHaveBeenCalled();
    await userEvent.click(terms.getByRole("button", { name: "Read the full text" }));
    expect(openLegal).toHaveBeenLastCalledWith({ screen: "legal", parts: ["terms-of-use"] });
    await userEvent.click(terms.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(pill).toHaveFocus();
    await userEvent.click(pill);
    await userEvent.click(screen.getByRole("button", { name: "Help" }));
    await userEvent.click(screen.getByRole("button", { name: "Privacy Policy" }));
    const policy = within(await screen.findByRole("dialog", { name: "Privacy Policy" }));
    await userEvent.click(policy.getByRole("button", { name: "Read the full text" }));
    expect(openLegal).toHaveBeenLastCalledWith({ screen: "legal", parts: ["privacy-policy"] });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(pill);
    await userEvent.click(screen.getByRole("button", { name: "Help" }));
    await userEvent.click(screen.getByRole("button", { name: "Accessibility" }));
    expect(openLegal).toHaveBeenLastCalledWith({ screen: "legal", parts: ["accessibility"] });
  });

  it.each(["adult", "under_13"])("leads a learner of %s to the page on the tutor", async (age) => {
    const { dialog } = await openHelp(chosen(age));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "How to use the AI tutor safely" }),
    );
    expect(window.location.hash).toBe("#/tutor");
    expect(screen.queryByRole("dialog")).toBeNull();
    window.location.hash = "";
  });

  it("closes by Escape, the focus back on the profile's pill", async () => {
    const { pill } = await openHelp(chosen("adult"));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(pill).toHaveFocus();
  });

  it("speaks Russian on a Russian screen", async () => {
    const { dialog } = await openHelp(chosen("adult"), "ru");
    const help = within(dialog);
    expect(help.getByText("Наставник — это ИИ")).toBeVisible();
    expect(help.getByRole("button", { name: "Политика конфиденциальности" })).toBeVisible();
  });
});

/** What stands in the block of where to turn, line by line. */
const turn = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll(".nt-help-turn b, .nt-help-turn > span")].map(
    (each) => each.textContent,
  );

describe("a child's Help", () => {
  it.each(["under_13", "from_13_to_consent", "from_consent_to_18"])(
    "names a grown-up to tell, and no number or link, to a learner of %s",
    async (age) => {
      const { dialog } = await openHelp(chosen(age));
      expect(turn(dialog)).toEqual([
        "If something makes you sad or scared",
        "Tell a grown-up you trust right away",
      ]);
      const help = within(dialog);
      expect(help.getByText("Who is the tutor?")).toBeVisible();
      expect(help.getByText("Your name stays yours")).toBeVisible();
      // A child writes to nobody: a task that seems wrong goes to the grown-up.
      expect(help.getByText("If a task seems wrong")).toBeVisible();
      expect(help.getByText("Show it to your grown-up: they can tell us")).toBeVisible();
      expect(help.queryByText(/Report/)).toBeNull();
      expect(dialog.textContent).not.toMatch(/\d/);
      expect(dialog.querySelectorAll("a")).toHaveLength(0);
      expect(help.queryByRole("button", { name: "Privacy Policy" })).toBeNull();
    },
  );

  it("speaks Russian on a Russian screen, by a Russian voice", async () => {
    const speech = fakeSpeech(VOICES);
    const { dialog } = await openHelp(chosen("under_13"), "ru", speech);
    expect(turn(dialog)).toEqual([
      "Если тебе грустно или страшно",
      "Сразу расскажи взрослому, которому доверяешь",
    ]);
    expect(dialog.textContent).not.toMatch(/\d/);
    await userEvent.click(within(dialog).getByRole("button", { name: "Озвучить" }));
    expect(speech.texts().join(" ")).toBe(
      "Если тебе грустно или страшно. Сразу расскажи взрослому, которому доверяешь.",
    );
    expect(new Set(speech.said().map(({ lang }) => lang))).toEqual(new Set(["ru"]));
  });

  it("reads where to turn aloud, and stops once Help is left", async () => {
    const speech = fakeSpeech(VOICES);
    const { dialog } = await openHelp(chosen("under_13"), "en", speech);
    await userEvent.click(within(dialog).getByRole("button", { name: "Read aloud" }));
    expect(speech.texts().join(" ")).toBe(
      "If something makes you sad or scared. Tell a grown-up you trust right away.",
    );
    expect(speech.speech.speaking()).toBeDefined();
    await userEvent.click(within(dialog).getByRole("button", { name: "Profile" }));
    expect(speech.speech.speaking()).toBeUndefined();
  });

  it("with no voice on the device keeps the lines, and says so in a row of its own", async () => {
    const { dialog } = await openHelp(chosen("under_13"), "en", fakeSpeech([]));
    const help = within(dialog);
    const button = help.getByRole("button", { name: "Read aloud" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    const line = help.getByText("This device has no voice for English");
    expect(line).toBeVisible();
    const title = help.getByText("If something makes you sad or scared").getBoundingClientRect();
    expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(title.bottom);
    expect(help.getByText("Tell a grown-up you trust right away")).toBeVisible();
  });
});
