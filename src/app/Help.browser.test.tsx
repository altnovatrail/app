// Help in the profile's menu, in the rows' place. The adult's: the three things and the three texts of
// the app itself — no link out of it —: the policy and the terms each a sheet over the screen whose
// foot opens its page home's way back, and the page Accessibility. A child's: where to turn, by the
// country of their profile, and as it is read aloud.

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

function chosen(ageCategory: string, openLegal = vi.fn(), country = "US"): Learner {
  return {
    learner: create(ProfileSchema, { profileId: "p1", pseudonym: "Sam", ageCategory, country }),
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
    expect(help.getByText(/Report a problem/)).toBeVisible();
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
const turn = (dialog: HTMLElement) => {
  const block = dialog.querySelector(".nt-help-turn");
  return [...(block?.querySelectorAll("b:not(b b), .nt-help-turn > span, li") ?? [])]
    .filter((each) => !each.matches("span b"))
    .map((each) => [...each.childNodes].map((node) => node.textContent).join(" "));
};

describe("a child's Help", () => {
  it.each(["under_13", "from_13_to_consent", "from_consent_to_18"])(
    "names a grown-up first, then the helplines of the country and the emergency number, to a learner of %s",
    async (age) => {
      const { dialog } = await openHelp(chosen(age));
      expect(turn(dialog)).toEqual([
        "If something makes you sad or scared",
        "Tell a grown-up you trust. You can also call. It’s free, day and night:",
        "988 988 Lifeline",
        "1-800-448-3000 Boys Town National Hotline",
        "In danger right now? Tell a grown-up near you, or call  911",
      ]);
      const help = within(dialog);
      expect(help.getByText("Who is the tutor?")).toBeVisible();
      expect(help.getByText("Your name stays yours")).toBeVisible();
      // Text, no link out of the app and none that dials.
      expect(dialog.querySelectorAll("a")).toHaveLength(0);
      expect(help.queryByRole("button", { name: "Privacy Policy" })).toBeNull();
    },
  );

  it("in Russian says how to ask for an interpreter, the names in their own language", async () => {
    const { dialog } = await openHelp(chosen("under_13"), "ru");
    expect(turn(dialog)).toEqual([
      "Если тебе грустно или страшно",
      "Расскажи взрослому, которому доверяешь. Ещё можно позвонить — бесплатно, днём и ночью:",
      "988 988 Lifeline",
      "1-800-448-3000 Boys Town National Hotline",
      "Отвечают по-английски. По номеру  988  можно попросить переводчика: скажи «Russian interpreter, please» — «рашен интерпретер, плиз»",
      "Опасность прямо сейчас? Скажи взрослому рядом или звони  911",
    ]);
    expect(within(dialog).getByText("988 Lifeline")).toHaveAttribute("lang", "en");
  });

  // api may take learners of a country whose helplines nobody recorded, as a copy of one's own may.
  it.each([
    [
      "en",
      "FR",
      [
        "If something makes you sad or scared",
        "Tell a grown-up you trust. They can help you find a helpline",
        "In danger right now? Tell a grown-up near you, or call the emergency number",
      ],
    ],
    [
      "ru",
      "",
      [
        "Если тебе грустно или страшно",
        "Расскажи взрослому, которому доверяешь. Он поможет найти телефон доверия",
        "Опасность прямо сейчас? Скажи взрослому рядом или позвони в экстренную службу",
      ],
    ],
  ] as const)(
    "in %s with no record of the country «%s» names the grown-up and no number",
    async (language, country, lines) => {
      const speech = fakeSpeech(VOICES);
      const { dialog } = await openHelp(chosen("under_13", vi.fn(), country), language, speech);
      expect(turn(dialog)).toEqual(lines);
      expect(dialog.textContent).not.toMatch(/\d/);
      await userEvent.click(
        within(dialog).getByRole("button", { name: language === "ru" ? "Озвучить" : "Read aloud" }),
      );
      expect(speech.texts().join(" ")).toContain(lines[1].split(". ")[1]);
    },
  );

  it("reads where to turn aloud, each number digit by digit, and stops once Help is left", async () => {
    const speech = fakeSpeech(VOICES);
    const { dialog } = await openHelp(chosen("under_13"), "en", speech);
    await userEvent.click(within(dialog).getByRole("button", { name: "Read aloud" }));
    const said = speech.texts().join(" ");
    expect(said).toBe(
      "If something makes you sad or scared. Tell a grown-up you trust. You can also call. It’s free, day and night: nine, eight, eight. one; eight, zero, zero; four, four, eight; three, zero, zero, zero. In danger right now? Tell a grown-up near you, or call nine, one, one.",
    );
    expect(new Set(speech.said().map(({ lang }) => lang))).toEqual(new Set(["en"]));
    expect(speech.speech.speaking()).toBeDefined();
    await userEvent.click(within(dialog).getByRole("button", { name: "Profile" }));
    expect(speech.speech.speaking()).toBeUndefined();
  });

  it("reads Russian by a Russian voice, with no word in Latin letters", async () => {
    const speech = fakeSpeech(VOICES);
    const { dialog } = await openHelp(chosen("under_13"), "ru", speech);
    await userEvent.click(within(dialog).getByRole("button", { name: "Озвучить" }));
    const said = speech.texts().join(" ");
    expect(said).toContain(
      "Отвечают по-английски. По номеру девять, восемь, восемь можно попросить переводчика",
    );
    expect(said).toContain("скажи «рашен интерпретер, плиз»");
    expect(said).toContain("звони девять, один, один.");
    expect(said).not.toMatch(/[A-Za-z\d]/);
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
    expect(help.getByText("1-800-448-3000")).toBeVisible();
  });
});
