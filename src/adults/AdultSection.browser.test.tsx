// Settings, the section for adults, in the browser: its list with the profiles, the owner's first,
// each by its avatar, and the rows of the device, the language and the legal pages, the list beside
// a page from 600 CSS px, as wide as its rows need to break no word, and a first page of its own
// below, the bar of each page, a profile's page and its form — the avatar changed by its pop-over,
// the language chosen in a pop-over, only what changed goes to UpdateProfile, nothing
// when nothing did, the pseudonym checked first, a failure said, the language the build does not
// have named —, what another tab saved meanwhile, and the question when a press would leave changes
// not saved; the children's rows, "Add a learner" shut at three, a child's deletion by a fresh
// sign-in, a child's deactivation and return behind the PIN, and the account's deactivation and
// deletion from its page, with api on connect-es's router.
import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  HintMode,
  type Profile,
  ProfileSchema,
  type UpdateProfileRequest,
  VoicingSpeed,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { createApi } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { parseHash, type Route } from "../app/hash.ts";
import { en } from "../i18n/en.ts";
import { WORDS, wordsOf } from "../i18n/words.ts";
import { SignInProvider } from "../signin/SignInContext.tsx";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { type FakeSignIn, fakeSignIn } from "../test/signin.ts";
import { AdultSection } from "./AdultSection.tsx";
import { ProfilePage } from "./ProfilePage.tsx";

type Init = MessageInitShape<typeof ProfileSchema>;

function profile(init: Init = {}): Profile {
  const defaults: Init = {
    profileId: "p1",
    owner: true,
    pseudonym: "Ёжик",
    ageCategory: "adult",
    presentationStyle: { voicing: { enabled: false, speed: VoicingSpeed.NORMAL } },
  };
  return create(ProfileSchema, { ...defaults, ...init } as Init);
}

/** api on the router: `UpdateProfile` answers by `answer`, the request recorded. */
function apiOf(answer: (request: UpdateProfileRequest) => Profile | Promise<Profile>) {
  const asked: UpdateProfileRequest[] = [];
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale: () => {}, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(
        (router: ConnectRouter) =>
          router.service(AccountService, {
            async updateProfile(request) {
              asked.push(request);
              return { profile: await answer(request) };
            },
          }),
        { transport: { interceptors } },
      ),
  });
  return { api, asked };
}

function renderPage(
  shown: Profile,
  answer: (request: UpdateProfileRequest) => Profile | Promise<Profile>,
) {
  const { api, asked } = apiOf(answer);
  const saved: Profile[] = [];
  const failed: Failure[] = [];
  const page = (of: Profile) =>
    inLanguage(
      <ApiProvider value={api}>
        <ProfilePage
          device={memoryDevice().device}
          profile={of}
          onSaved={(changed) => saved.push(changed)}
          onFailed={(failure) => failed.push(failure)}
        />
      </ApiProvider>,
    );
  const rendered = render(page(shown));
  return { asked, saved, failed, rerender: (of: Profile) => rendered.rerender(page(of)) };
}

/** Chooses one of a row's choices in its pop-over, which the choice closes. */

/** The status of the profile's form, not of the storage of works below it. */
const saving = () => within(document.querySelector("form") as HTMLElement).getByRole("status");

// The tablet's width, where the list stands beside the page; the runner's own after.
beforeEach(() => page.viewport(1194, 834));
afterEach(async () => {
  window.location.hash = "";
  await page.viewport(414, 896);
});

describe("the section's first page", () => {
  it("leads to the page Own AI key at an owner profile of an adult, and has none without one", async () => {
    const { api } = apiOf((request) => profile({ profileId: request.profileId }));
    const section = (shown: Route, profiles: readonly Profile[], onOpenOwner?: () => void) =>
      inLanguage(
        <ApiProvider value={api}>
          <AdultSection
            route={shown}
            device={memoryDevice().device}
            profiles={profiles}
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "erased"}
            onLegal={() => {}}
            {...(onOpenOwner === undefined ? {} : { onOpenOwner })}
          />
        </ApiProvider>,
      );
    const { rerender } = render(section({ screen: "adults", parts: [] }, [profile()]));
    await userEvent.click(screen.getByRole("button", { name: "Own AI key" }));
    expect(window.location.hash).toBe("#/adults/own-key");
    // No learner is chosen outside the gate: the page opens the owner profile.
    const onOpenOwner = vi.fn();
    rerender(section({ screen: "adults", parts: ["own-key"] }, [profile()], onOpenOwner));
    expect(screen.getByRole("heading", { level: 1, name: "Own AI key" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Open my profile" }));
    expect(onOpenOwner).toHaveBeenCalledOnce();
    rerender(section({ screen: "adults", parts: [] }, [profile({ ageCategory: "under_13" })]));
    expect(screen.queryByRole("button", { name: "Own AI key" })).toBeNull();
  });

  it("names each profile, the owner's first, and opens its page beside the list; the list closes", async () => {
    window.location.hash = "#/adults";
    const { api } = apiOf((request) => profile({ profileId: request.profileId }));
    const route: Route = { screen: "adults", parts: [] };
    const profiles = [
      profile({ profileId: "p2", owner: false, pseudonym: "Аня", avatar: "moon" }),
      profile(),
      profile({ profileId: "p3", owner: false, pseudonym: "Белка" }),
    ];
    const section = (shown: Route) =>
      inLanguage(
        <ApiProvider value={api}>
          <AdultSection
            route={shown}
            device={memoryDevice().device}
            profiles={profiles}
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "erased"}
            onLegal={() => {}}
          />
        </ApiProvider>,
      );
    const { rerender } = render(section(route));
    // From 600 CSS px the list stands beside the owner's page, and no bar leads back.
    const list = screen.getByRole("navigation", { name: "Settings" });
    expect(screen.getByRole("heading", { level: 1, name: "Profile: Ёжик" })).toBeTruthy();
    expect(document.querySelector(".nt-set-back")).toBeNull();
    // Each a row of its avatar, its pseudonym and whose it is, named by what it shows.
    const rows = within(list).getAllByRole("button", { name: / (Your profile|Learner)$/ });
    expect(rows.map((row) => row.textContent)).toEqual([
      "Ёжик Your profile",
      "Аня Learner",
      "Белка Learner",
    ]);
    expect(rows[0]).toHaveAttribute("aria-current", "page");
    expect(
      rows.map((row) => row.querySelector("[data-avatar]")?.getAttribute("data-avatar")),
    ).toEqual(["peak", "moon", "peak"]);
    expect(within(list).getByRole("button", { name: "Language English" })).toBeTruthy();
    await userEvent.click(rows[1] as HTMLElement);
    expect(window.location.hash).toBe("#/adults/profile");
    rerender(section({ screen: "adults", parts: ["profile"] }));
    expect(screen.getByRole("heading", { level: 1, name: "Profile: Аня" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Аня / })).toHaveAttribute("aria-current", "page");
    expect(document.querySelector(".nt-avatar-profile")?.getAttribute("data-avatar")).toBe("moon");
    await userEvent.click(screen.getByRole("button", { name: "Close the settings" }));
    expect(window.location.hash).toBe("#/home");
  });

  it.each([
    ["English", "en", WORDS.en],
    ["Russian", "ru", WORDS.ru],
    // A word as long as a compound of German, which the column at its narrowest does not hold.
    [
      "a word longer than the column",
      "en",
      wordsOf({ ...en, "language.title": "Spracheinstellungen" }, "en"),
    ],
  ] as const)(
    "on an iPad upright, in %s, breaks no word of the list's rows: the list widens to fit them",
    async (_, language, dictionary) => {
      await page.viewport(834, 1194);
      const { api } = apiOf((request) => profile({ profileId: request.profileId }));
      render(
        inLanguage(
          <ApiProvider value={api}>
            <AdultSection
              route={{ screen: "adults", parts: ["device"] }}
              device={memoryDevice().device}
              profiles={[profile()]}
              onSaved={() => {}}
              onFailed={() => {}}
              onEraseAll={async () => "erased"}
              onLegal={() => {}}
            />
          </ApiProvider>,
          language,
          dictionary,
        ),
      );
      const list = document.querySelector(".nt-set-side") as HTMLElement;
      const words = [
        ...list.querySelectorAll(
          ".nt-set-sec:not(.nt-set-profiles) :is(.nt-set-label, .nt-set-value)",
        ),
      ].flatMap((part) => {
        const text = part.firstChild as Text;
        return [...text.data.matchAll(/\S+/g)].map((word) => {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          return `${word[0]}: ${range.getClientRects().length}`;
        });
      });
      expect(words.length).toBeGreaterThan(3);
      expect(words.filter((word) => !word.endsWith(": 1"))).toEqual([]);
      // Never narrower than it was.
      expect(list.getBoundingClientRect().width).toBeGreaterThanOrEqual(280);
    },
  );

  it("below 600 CSS px is a first page of its own, and each other page leads back to it", async () => {
    await page.viewport(390, 844);
    window.location.hash = "#/adults";
    const { api } = apiOf((request) => profile({ profileId: request.profileId }));
    const section = (shown: Route) =>
      inLanguage(
        <ApiProvider value={api}>
          <AdultSection
            route={shown}
            device={memoryDevice().device}
            profiles={[profile()]}
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "erased"}
            onLegal={() => {}}
          />
        </ApiProvider>,
      );
    const { rerender } = render(section({ screen: "adults", parts: [] }));
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Settings" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Ёжик / }));
    rerender(section({ screen: "adults", parts: ["profile"] }));
    expect(screen.getByRole("heading", { level: 1, name: "Profile: Ёжик" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Language English" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Back to Settings" }));
    expect(window.location.hash).toBe("#/adults");
  });

  it("opens This device from the first page", async () => {
    window.location.hash = "#/adults";
    const { api } = apiOf((request) => profile({ profileId: request.profileId }));
    const section = (shown: Route) =>
      inLanguage(
        <ApiProvider value={api}>
          <AdultSection
            route={shown}
            device={memoryDevice().device}
            profiles={[profile()]}
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "erased"}
            onLegal={() => {}}
          />
        </ApiProvider>,
      );
    const { rerender } = render(section({ screen: "adults", parts: [] }));
    await userEvent.click(screen.getByRole("button", { name: "This device" }));
    expect(window.location.hash).toBe("#/adults/device");
    rerender(section({ screen: "adults", parts: ["device"] }));
    expect(screen.getByRole("heading", { level: 1, name: "This device" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "This device" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(await screen.findByText("Nothing of this profile is kept on this device")).toBeTruthy();
  });

  it("has no notice of the next versions of the texts in its list", async () => {
    const { api } = apiOf((request) => profile({ profileId: request.profileId }));
    render(
      inLanguage(
        <ApiProvider value={api}>
          <AdultSection
            route={{ screen: "adults", parts: [] }}
            device={memoryDevice().device}
            profiles={[profile()]}
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "erased"}
            onLegal={() => {}}
          />
        </ApiProvider>,
      ),
    );
    expect(await screen.findByRole("button", { name: "Privacy" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "New versions of the texts" })).toBeNull();
  });
});

describe("a profile's page", () => {
  it("says under a child's name whether they wait for their own consent", () => {
    const teen = profile({
      profileId: "c3",
      owner: false,
      pseudonym: "Pebble",
      ageCategory: "teen_13_15",
      consent: { need: ConsentNeed.OWN },
    });
    renderPage(teen, () => teen);
    expect(screen.getByText("Learner · waits for their own consent")).toBeTruthy();
  });

  it("leaves the storage of the works to a learner who decides themselves, and says how it stands", () => {
    const teen = (over: object) =>
      profile({
        profileId: "c3",
        owner: false,
        pseudonym: "Pebble",
        ageCategory: "from_consent_to_18",
        consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
        ...over,
      });
    const says = (over: object, sub: string) => {
      const shown = teen(over);
      renderPage(shown, () => shown);
      expect(screen.getByText("Pebble decides about keeping works")).toBeVisible();
      expect(screen.getByText(sub)).toBeVisible();
      expect(screen.queryByRole("switch", { name: /server/ })).toBeNull();
      cleanup();
    };
    says({}, "Off: Pebble’s works are only on the device.");
    says(
      { workStorage: true, workStorageGiver: ConsentGiver.PARENT },
      "On since a grown-up switched it on, until Pebble decides.",
    );
    says(
      { workStorage: true, workStorageGiver: ConsentGiver.LEARNER },
      "Kept on the server as well, by Pebble’s own consent.",
    );
  });

  it("asks nothing when nothing changed, and says so", async () => {
    const { asked } = renderPage(profile(), () => profile());
    // Save waits for a change, shown so, and pressed still it says why it sends nothing.
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(save, { force: true });
    expect(saving().textContent).toBe("Nothing has changed");
    expect(asked).toEqual([]);
  });

  it("sends the pseudonym trimmed and the voicing changed, alone, and takes api's profile", async () => {
    const { asked, saved } = renderPage(profile(), () =>
      profile({
        pseudonym: "Ёж",
        presentationStyle: { voicing: { enabled: true, speed: VoicingSpeed.SLOW } },
      }),
    );
    const pseudonym = screen.getByRole("textbox", { name: "Pseudonym" });
    expect(pseudonym).toHaveAccessibleDescription("Not a real name, up to 30 characters");
    await userEvent.clear(pseudonym);
    await userEvent.type(pseudonym, "  Ёж ");
    await userEvent.click(screen.getByRole("switch", { name: "Read the tutor's words aloud" }));
    await userEvent.click(screen.getByRole("radio", { name: "Slow" }));
    // A choice taken back is no change.
    await userEvent.click(screen.getByRole("radio", { name: "Questions only" }));
    await userEvent.click(screen.getByRole("radio", { name: "Show where" }));
    await userEvent.click(screen.getByRole("radio", { name: "Normal" }));
    await userEvent.click(screen.getByRole("radio", { name: "Slow" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(saving().textContent).toBe("Saved"));
    expect(asked).toHaveLength(1);
    expect(asked[0]?.settings).toMatchObject({
      pseudonym: "Ёж",
      voicing: { enabled: true, speed: VoicingSpeed.SLOW },
    });
    expect(asked[0]?.settings?.hintMode).toBe(HintMode.UNSPECIFIED);
    expect(asked[0]?.settings?.interfaceLanguage).toBeUndefined();
    expect(asked[0]?.settings?.avatar).toBeUndefined();
    expect(saved.map((each) => each.pseudonym)).toEqual(["Ёж"]);
  });

  it("sends the hint mode chosen, Show where at first, a choice taken back no change", async () => {
    const { asked } = renderPage(profile(), (request) =>
      profile({ hintMode: request.settings?.hintMode ?? HintMode.UNSPECIFIED }),
    );
    const hints = within(screen.getByRole("group", { name: "Hints" }));
    expect(hints.getByRole("radio", { name: "Show where" })).toBeChecked();
    await userEvent.click(hints.getByRole("radio", { name: "Questions only" }));
    await userEvent.click(hints.getByRole("radio", { name: "Show where" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }), { force: true });
    expect(saving().textContent).toBe("Nothing has changed");
    await userEvent.click(hints.getByRole("radio", { name: "Questions only" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(saving().textContent).toBe("Saved"));
    expect(asked.map((each) => each.settings?.hintMode)).toEqual([HintMode.QUESTIONS_ONLY]);
    expect(asked[0]?.settings?.pseudonym).toBeUndefined();
  });

  it("sends the answer by a tap turned on, alone", async () => {
    const { asked } = renderPage(profile(), (request) =>
      profile({ answerByTap: request.settings?.answerByTap ?? false }),
    );
    expect(screen.getByRole("heading", { name: "Answers" })).toBeVisible();
    const byTap = screen.getByRole("switch", { name: "Answer by a tap" });
    expect(byTap).toHaveAccessibleDescription(/^In tasks with answer options you tap an answer/);
    expect(byTap).not.toBeChecked();
    await userEvent.click(byTap);
    expect(byTap).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(saving().textContent).toBe("Saved"));
    expect(asked.map((each) => each.settings?.answerByTap)).toEqual([true]);
    expect(asked[0]?.settings?.pseudonym).toBeUndefined();
  });

  it("sends the language of the screens chosen, the device's at first for a profile with none", async () => {
    const { asked } = renderPage(profile(), (request) =>
      profile({ interfaceLanguage: request.settings?.interfaceLanguage ?? "" }),
    );
    const group = screen.getByRole("group", { name: "Language" });
    const languages = within(group);
    expect(languages.getByRole("radio", { name: "English" })).toBeChecked();
    expect(languages.getByRole("radio", { name: "Русский" }).closest("label")).toHaveAttribute(
      "lang",
      "ru",
    );
    expect(
      screen.getByText(
        "Your screens and a module’s texts are in it; a module without it is in its explanation language.",
      ),
    ).toBeTruthy();
    await userEvent.click(languages.getByRole("radio", { name: "Русский" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(saving().textContent).toBe("Saved"));
    expect(asked.map((each) => each.settings?.interfaceLanguage)).toEqual(["ru"]);
    expect(asked[0]?.settings?.pseudonym).toBeUndefined();
  });

  it("says that a child has no switch of their own, and shows the language their profile has", () => {
    const child = profile({
      profileId: "c1",
      owner: false,
      pseudonym: "Pebble",
      ageCategory: "under_13",
      interfaceLanguage: "ru-RU",
    });
    renderPage(child, () => child);
    expect(
      within(screen.getByRole("group", { name: "Language" })).getByRole("radio", {
        name: "Русский",
      }),
    ).toBeChecked();
    expect(screen.getByText(/Pebble has no switch of their own\.$/)).toBeTruthy();
  });

  it("changes the avatar by its pop-over, and sends it alone on Save", async () => {
    const { asked } = renderPage(profile(), (request) =>
      profile({ avatar: request.settings?.avatar ?? "" }),
    );
    const avatar = () => document.querySelector(".nt-avatar-profile")?.getAttribute("data-avatar");
    // None chosen: the set's own, and the button that chooses one.
    expect(avatar()).toBe("peak");
    await userEvent.click(screen.getByRole("button", { name: "Choose an avatar" }));
    await userEvent.click(screen.getByRole("button", { name: "Leaf" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(avatar()).toBe("leaf");
    expect(asked).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Change the avatar" }));
    expect(screen.getByRole("button", { name: "Leaf", pressed: true })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(saving().textContent).toBe("Saved"));
    expect(asked.map((request) => request.settings?.avatar)).toEqual(["leaf"]);
    expect(asked[0]?.settings?.pseudonym).toBeUndefined();
  });

  it("checks the pseudonym before it asks, and puts the focus on it", async () => {
    const { asked } = renderPage(profile(), () => profile());
    const pseudonym = screen.getByRole("textbox", { name: "Pseudonym" });
    await userEvent.clear(pseudonym);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(pseudonym).toHaveAttribute("aria-invalid", "true");
    expect(pseudonym).toHaveAccessibleDescription(
      "Not a real name, up to 30 characters From 1 to 30 characters",
    );
    expect(document.activeElement).toBe(pseudonym);
    expect(asked).toEqual([]);
  });

  it("says what came of a request that did not go through, and keeps what was chosen", async () => {
    const { failed } = renderPage(profile(), () => {
      throw new ConnectError("refused", Code.FailedPrecondition, undefined, [
        { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.NO_PROFILE }) },
      ]);
    });
    await userEvent.click(screen.getByRole("radio", { name: "Slow" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toBe("This isn't there any more");
    expect(screen.getByRole("radio", { name: "Slow" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    // The session hears of it too.
    expect(failed).toMatchObject([{ kind: "refused", cause: Cause.NO_PROFILE }]);
  });

  it("keeps an edit made while the request was away, and lets go of those sent", async () => {
    let answered: (() => void) | undefined;
    const { rerender } = renderPage(profile(), async () => {
      await new Promise<void>((resolve) => {
        answered = resolve;
      });
      return profile({ hintMode: HintMode.QUESTIONS_ONLY });
    });
    await userEvent.click(screen.getByRole("radio", { name: "Questions only" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(answered).toBeDefined());
    await userEvent.click(screen.getByRole("radio", { name: "Slow" }));
    answered?.();
    await vi.waitFor(() => expect(saving().textContent).toBe("Saved"));
    // The page shows the profile it is given: the hint mode sent is its own now, the speed still an edit.
    rerender(profile({ hintMode: HintMode.SHOW_WHERE }));
    expect(screen.getByRole("radio", { name: "Show where" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Slow" })).toBeChecked();
  });

  it("shows what another tab saved in the fields not edited here, and keeps those edited", async () => {
    const { rerender } = renderPage(profile(), () => profile());
    await userEvent.click(screen.getByRole("radio", { name: "Questions only" }));
    rerender(profile({ pseudonym: "Ёж", interfaceLanguage: "ru", hintMode: HintMode.SHOW_WHERE }));
    expect(screen.getByRole("heading", { level: 1, name: "Profile: Ёж" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Pseudonym" })).toHaveValue("Ёж");
    expect(screen.getByRole("radio", { name: "Questions only" })).toBeChecked();
  });

  it("says that the voice is the device's, and to turn the voicing off beside a screen reader", () => {
    renderPage(profile(), () => profile());
    expect(
      screen.getByRole("switch", { name: "Read the tutor's words aloud" }),
    ).toHaveAccessibleDescription(
      "The tutor's words are read by a voice of the device. Each device's voice is chosen on its page This device If you listen to a screen reader, turn voicing off: the two would speak at once",
    );
  });
});

describe("leaving a profile's page with changes not saved", () => {
  function section(answer: (request: UpdateProfileRequest) => Profile | Promise<Profile>) {
    window.location.hash = "#/adults";
    const { api, asked } = apiOf(answer);
    const profiles = [profile(), profile({ profileId: "p2", owner: false, pseudonym: "Аня" })];
    render(
      inLanguage(
        <ApiProvider value={api}>
          <AdultSection
            route={{ screen: "adults", parts: [] }}
            device={memoryDevice().device}
            profiles={profiles}
            onSaved={() => {}}
            onFailed={() => {}}
            onEraseAll={async () => "erased"}
            onLegal={() => {}}
          />
        </ApiProvider>,
      ),
    );
    return { asked };
  }
  const question = () => screen.queryByRole("alertdialog", { name: "Save changes?" });
  const voicing = () => screen.getByRole("switch", { name: "Read the tutor's words aloud" });

  it("goes with nothing asked when nothing changed", async () => {
    section(() => profile());
    await userEvent.click(screen.getByRole("button", { name: "Close the settings" }));
    expect(question()).toBeNull();
    expect(window.location.hash).toBe("#/home");
  });

  it("asks at the close; Cancel stays, the change kept and the focus back on the close", async () => {
    const { asked } = section(() => profile());
    await userEvent.click(voicing());
    const close = screen.getByRole("button", { name: "Close the settings" });
    await userEvent.click(close);
    const asking = question() as HTMLElement;
    expect(asking).toHaveAccessibleDescription("The changes to your profile are not saved yet.");
    expect(window.location.hash).toBe("#/adults");
    await userEvent.click(within(asking).getByRole("button", { name: "Cancel" }));
    expect(question()).toBeNull();
    expect(window.location.hash).toBe("#/adults");
    expect(voicing()).toBeChecked();
    expect(document.activeElement).toBe(close);
    expect(asked).toEqual([]);
  });

  it("Don't Save drops the change and goes on", async () => {
    const { asked } = section(() => profile());
    await userEvent.click(voicing());
    await userEvent.click(screen.getByRole("button", { name: "Language English" }));
    await userEvent.click(screen.getByRole("button", { name: "Don't Save" }));
    expect(window.location.hash).toBe("#/adults/language");
    expect(asked).toEqual([]);
  });

  it("Save from another profile's row sends the change, then goes there", async () => {
    const { asked } = section((request) =>
      profile({
        presentationStyle: { voicing: { enabled: true, speed: VoicingSpeed.NORMAL } },
        profileId: request.profileId,
      }),
    );
    await userEvent.click(voicing());
    await userEvent.click(screen.getByRole("button", { name: /^Аня / }));
    await userEvent.click(within(question() as HTMLElement).getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(window.location.hash).toBe("#/adults/profile"));
    expect(asked).toHaveLength(1);
    expect(asked[0]?.settings?.voicing).toMatchObject({ enabled: true });
  });

  it("Save that does not go through stays, and says why", async () => {
    const { asked } = section(() => {
      throw new ConnectError("refused", Code.InvalidArgument);
    });
    await userEvent.click(voicing());
    await userEvent.click(screen.getByRole("button", { name: "Close the settings" }));
    await userEvent.click(within(question() as HTMLElement).getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(window.location.hash).toBe("#/adults");
    expect(asked).toHaveLength(1);
    expect(question()).toBeNull();
  });
});

describe("the children in the section", () => {
  /** The section with the owner and the children given, deletions answered by `remove`. */
  function children(
    kids: readonly Profile[],
    remove: (profileId: string) => void = () => {},
    again: FakeSignIn["again"] = { kind: "done" },
  ) {
    window.location.hash = "#/adults";
    const service = fakeSignIn("uid-1");
    service.again = again;
    const on = { onAdd: vi.fn(), onDeleted: vi.fn(), onFailed: vi.fn() };
    const api = routedApi((router) =>
      router.service(AccountService, {
        deleteProfile: (request) => {
          remove(request.profileId);
          return {};
        },
      }),
    );
    const drawn = (shown: Route) =>
      inLanguage(
        <SignInProvider value={service}>
          <ApiProvider value={api}>
            <AdultSection
              route={shown}
              device={memoryDevice().device}
              profiles={[profile(), ...kids]}
              onSaved={() => {}}
              onFailed={on.onFailed}
              onEraseAll={async () => "erased"}
              onLegal={() => {}}
              onAdd={on.onAdd}
              onDeleted={on.onDeleted}
            />
          </ApiProvider>
        </SignInProvider>,
      );
    const rendered = render(drawn({ screen: "adults", parts: [] }));
    return { ...on, service, rerender: (shown: Route) => rendered.rerender(drawn(shown)) };
  }
  const kid = (profileId: string, pseudonym: string, init: Init = {}) =>
    profile({ profileId, owner: false, pseudonym, ageCategory: "under_13", ...init });
  const COMET = kid("c1", "Comet");
  const PEBBLE = kid("c3", "Pebble", {
    ageCategory: "teen",
    consent: { need: ConsentNeed.OWN },
  });

  it("adds a learner from under the profiles, shut at three children with the count", async () => {
    const on = children([COMET]);
    const add = screen.getByRole("button", { name: /^Add a learner/ });
    expect(add).toHaveAccessibleDescription("A child or a teen");
    await userEvent.click(add);
    expect(on.onAdd).toHaveBeenCalledOnce();
    cleanup();
    const full = children([COMET, kid("c2", "Juniper"), PEBBLE]);
    const shut = screen.getByRole("button", { name: /^Add a learner/ });
    expect(shut).toHaveAttribute("aria-disabled", "true");
    expect(shut).toHaveAccessibleDescription(
      "3 of 3 children. To add another, delete a profile in Settings",
    );
    // Shut, it takes the press and does nothing.
    shut.click();
    expect(full.onAdd).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Pebble Learner · waits for their own consent" }),
    ).toBeTruthy();
  });

  it("offers no deletion on the owner's page, and asks before a child's, Cancel deleting nothing", async () => {
    const removed: string[] = [];
    const on = children([COMET], (id) => removed.push(id));
    expect(screen.queryByRole("button", { name: "Delete profile" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Comet / }));
    const del = await screen.findByRole("button", { name: "Delete profile" });
    expect(
      screen.getByText(
        "Deletes Comet’s profile and its data on every device, and frees its place: an account has three children at most",
      ),
    ).toBeTruthy();
    await userEvent.click(del);
    const question = screen.getByRole("alertdialog", { name: "Delete Comet’s profile?" });
    // The focus opens on Cancel: a press again by habit deletes nothing.
    expect(within(question).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(question).toHaveAccessibleDescription(
      "Everything of it is deleted on every device, and the consent given for it is withdrawn. Export it first to keep the work.",
    );
    expect(within(question).getByRole("button", { name: "Export first" })).toBeTruthy();
    await userEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(del);
    await userEvent.click(del);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const signIn = screen.getByRole("alertdialog", { name: "Sign in again" });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(on.service.calls.reauthenticate).toBe(0);
    expect(signIn.isConnected).toBe(false);
    expect(removed).toEqual([]);
  });

  it("says when the window was another Google account's, and deletes nothing", async () => {
    const removed: string[] = [];
    const on = children([COMET], (id) => removed.push(id), { kind: "mismatch" });
    await userEvent.click(screen.getByRole("button", { name: /^Comet / }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete profile" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const signIn = within(screen.getByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await signIn.findByRole("alert")).toHaveTextContent(
      "That is another Google account. Sign in with the one of this account",
    );
    on.service.again = { kind: "closed" };
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(signIn.queryByRole("alert")).toBeNull());
    expect(removed).toEqual([]);
    expect(on.onDeleted).not.toHaveBeenCalled();
  });

  it("deletes once signed in again, a profile api had deleted already too, and goes to the first page", async () => {
    const on = children([COMET], () => {
      throw new ConnectError("refused", Code.FailedPrecondition, undefined, [
        { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.NO_PROFILE }) },
      ]);
    });
    await userEvent.click(screen.getByRole("button", { name: /^Comet / }));
    expect(window.location.hash).toBe("#/adults/profile");
    await userEvent.click(await screen.findByRole("button", { name: "Delete profile" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(on.onDeleted).toHaveBeenCalledWith("c1"));
    expect(window.location.hash).toBe("#/adults");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    // The focus is on the first of the profiles, not lost with the row pressed.
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(document.querySelector(".nt-set-profiles .nt-set-row")),
    );
    expect(on.onFailed).not.toHaveBeenCalled();
  });

  it("says a failure of the deletion in the window, and the session hears of it", async () => {
    const on = children([COMET], () => {
      throw new ConnectError("down", Code.Unavailable);
    });
    await userEvent.click(screen.getByRole("button", { name: /^Comet / }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete profile" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const signIn = within(screen.getByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await signIn.findByRole("alert")).toBeTruthy();
    expect(on.onFailed).toHaveBeenCalledOnce();
    expect(on.onDeleted).not.toHaveBeenCalled();
  });
});

describe("a child's row Age and country", () => {
  it("says whether the profile is closed till its age, or its age due, and leaves for the steps", async () => {
    const { api } = apiOf((request) => profile({ profileId: request.profileId }));
    const restated: string[] = [];
    const child = (init: Init) =>
      profile({ profileId: "c1", owner: false, pseudonym: "Comet", country: "US", ...init });
    const drawn = (of: Profile) =>
      inLanguage(
        <ApiProvider value={api}>
          <ProfilePage
            device={memoryDevice().device}
            profile={of}
            onSaved={() => {}}
            onFailed={() => {}}
            onRestate={(asked) => restated.push(asked.profileId)}
          />
        </ApiProvider>,
      );
    const rendered = render(drawn(child({ consent: { need: ConsentNeed.AGE } })));
    expect(
      await screen.findByText(
        "The profile is closed till its age is given again. Only the age category is kept, never the age",
      ),
    ).toBeTruthy();
    rendered.rerender(drawn(child({ consent: { need: ConsentNeed.PARENT }, ageCheckDue: true })));
    expect(screen.getByText(/^The profile is closed till its age/)).toBeTruthy();
    rendered.rerender(drawn(child({ ageCheckDue: true })));
    expect(screen.getByText(/^A year has passed since the age was given/)).toBeTruthy();
    rendered.rerender(drawn(child({})));
    expect(screen.getByText(/^Only the age category is kept/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Age and country United States" }));
    expect(restated).toEqual(["c1"]);
  });
});

/**
 * The section over the session's profiles, which take the profile api gave, its route following
 * the hash as the app's does.
 */
function Held({
  kids,
  on,
}: {
  readonly kids: readonly Profile[];
  readonly on: Pick<
    Parameters<typeof AdultSection>[0],
    "onFailed" | "onAccountChanged" | "onAccountDeleted"
  >;
}) {
  const [profiles, setProfiles] = useState<readonly Profile[]>(() => [profile(), ...kids]);
  const [device] = useState(() => memoryDevice().device);
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const follow = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  return (
    <AdultSection
      route={route}
      device={device}
      profiles={profiles}
      onSaved={(saved) =>
        setProfiles((now) => now.map((each) => (each.profileId === saved.profileId ? saved : each)))
      }
      onEraseAll={async () => "erased"}
      onLegal={() => {}}
      onDeleted={() => {}}
      {...on}
    />
  );
}

describe("the deactivation in the section", () => {
  /** A deactivation of noon on 17 December 2026, deleted a year after. */
  const OFF = {
    deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
    deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
  };
  const comet = (off: boolean) =>
    profile({
      profileId: "c1",
      owner: false,
      pseudonym: "Comet",
      ageCategory: "under_13",
      ...(off ? { deactivation: OFF } : {}),
    });

  /** The section over the session's profiles, which take what api gave, its requests recorded. */
  function section(kids: readonly Profile[], fresh: { now: boolean } = { now: true }) {
    window.location.hash = "#/adults";
    const service = fakeSignIn("uid-1");
    const asked: string[] = [];
    const on = { onFailed: vi.fn(), onAccountChanged: vi.fn(), onAccountDeleted: vi.fn() };
    const stale = () =>
      new ConnectError("old", Code.Unauthenticated, undefined, [
        {
          desc: RefusalSchema,
          value: create(RefusalSchema, { cause: Cause.FRESH_SIGN_IN_NEEDED }),
        },
      ]);
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: () => ({ check: { matches: true } }),
        deactivateProfile: ({ profileId }) => {
          asked.push(`off ${profileId}`);
          return { profile: { ...comet(true), profileId } };
        },
        reactivateProfile: ({ profileId }) => {
          asked.push(`on ${profileId}`);
          return { profile: { ...comet(false), profileId } };
        },
        deactivateAccount: () => {
          asked.push("off account");
          if (!fresh.now) throw stale();
          return { account: { accountId: "a1", deactivation: OFF } };
        },
        deleteAccount: () => {
          asked.push("delete account");
          if (!fresh.now) throw stale();
          return {};
        },
      }),
    );
    render(
      inLanguage(
        <SignInProvider value={service}>
          <ApiProvider value={api}>
            <Held kids={kids} on={on} />
          </ApiProvider>
        </SignInProvider>,
      ),
    );
    return { ...on, asked, service };
  }

  /** Four digits on the keypad of the PIN's sheet. */
  async function pin() {
    const sheet = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    for (const digit of "2580") await userEvent.click(sheet.getByRole("button", { name: digit }));
  }

  it("deactivates a child by its question and the PIN, then returns it from its own page", async () => {
    const on = section([comet(false)]);
    await userEvent.click(screen.getByRole("button", { name: /^Comet / }));
    // Above the deletion, with what it does; the question first, Cancel asking nothing.
    await userEvent.click(await screen.findByRole("button", { name: "Deactivate profile" }));
    let question = within(screen.getByRole("alertdialog", { name: "Deactivate Comet’s profile?" }));
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Deactivate profile" }));
    question = within(screen.getByRole("alertdialog", { name: "Deactivate Comet’s profile?" }));
    await userEvent.click(question.getByRole("button", { name: "Deactivate" }));
    expect(screen.getByText("To deactivate Comet’s profile")).toBeTruthy();
    await pin();
    await vi.waitFor(() => expect(on.asked).toEqual(["off c1"]));
    // The page of a deactivated profile: no form, its days, its return and its deletion.
    expect(await screen.findByText("Deactivated on December 17, 2026")).toBeTruthy();
    expect(
      screen.getByText(
        "Comet doesn’t learn and the tutor is off, on every device. Unless you reactivate it, it is deleted on December 17, 2027",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.getByRole("button", { name: "Delete profile" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Comet / })).toHaveAccessibleName(
      "Comet Learner · deactivated",
    );
    await userEvent.click(screen.getByRole("button", { name: "Reactivate profile" }));
    expect(screen.getByText("To reactivate Comet’s profile")).toBeTruthy();
    await pin();
    await vi.waitFor(() => expect(on.asked).toEqual(["off c1", "on c1"]));
    expect(await screen.findByRole("button", { name: "Deactivate profile" })).toBeTruthy();
    expect(on.onFailed).not.toHaveBeenCalled();
  });

  it("asks of changes not saved before a child's deactivation", async () => {
    const on = section([comet(false)]);
    await userEvent.click(screen.getByRole("button", { name: /^Comet / }));
    const name = await screen.findByRole("textbox", { name: "Pseudonym" });
    await userEvent.type(name, "s");
    await userEvent.click(screen.getByRole("button", { name: "Deactivate profile" }));
    const unsaved = within(await screen.findByRole("alertdialog", { name: "Save changes?" }));
    await userEvent.click(unsaved.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(name).toHaveValue("Comets");
    await userEvent.click(screen.getByRole("button", { name: "Deactivate profile" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Save changes?" })).getByRole(
        "button",
        { name: "Don't Save" },
      ),
    );
    expect(
      await screen.findByRole("alertdialog", { name: "Deactivate Comet’s profile?" }),
    ).toBeTruthy();
    expect(on.asked).toEqual([]);
  });

  it("deactivates the account from its page by the question and a fresh sign-in, and deletes it", async () => {
    const fresh = { now: false };
    const on = section([comet(false)], fresh);
    await userEvent.click(screen.getByRole("button", { name: "Account" }));
    expect(window.location.hash).toBe("#/adults/account");
    await userEvent.click(await screen.findByRole("button", { name: "Deactivate account" }));
    const question = within(screen.getByRole("alertdialog", { name: "Deactivate the account?" }));
    expect(question.getByRole("button", { name: "Export first" })).toBeTruthy();
    await userEvent.click(question.getByRole("button", { name: "Deactivate" }));
    let signIn = within(screen.getByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    // A sign-in api finds too old is asked again, and the session hears nothing of it.
    expect(await signIn.findByRole("alert")).toHaveTextContent(
      "The sign-in is too old for this. Sign in again",
    );
    expect(on.onFailed).not.toHaveBeenCalled();
    fresh.now = true;
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(on.onAccountChanged).toHaveBeenCalledOnce());
    expect(on.onAccountChanged.mock.calls[0]?.[0]).toMatchObject({ accountId: "a1" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await userEvent.click(
      within(screen.getByRole("alertdialog", { name: "Delete the account?" })).getByRole("button", {
        name: "Delete",
      }),
    );
    // Cancel in the sign-in closes it, the focus back on the row pressed.
    await userEvent.click(
      within(screen.getByRole("alertdialog", { name: "Sign in again" })).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete account" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await userEvent.click(
      within(screen.getByRole("alertdialog", { name: "Delete the account?" })).getByRole("button", {
        name: "Delete",
      }),
    );
    signIn = within(screen.getByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(on.onAccountDeleted).toHaveBeenCalledOnce());
    expect(on.asked).toEqual(["off account", "off account", "delete account"]);
  });
});
