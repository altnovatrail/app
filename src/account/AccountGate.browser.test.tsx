// The way in, through Boot, in the browser: the sign-in, the invite code, the
// owner's profile, the choice of the learner, which asks the browser to keep the site's data on the
// first sign-in, the top bar of the learner's screens and the sign-out, a deactivated account's screen
// and a deactivated child's card, each screen by its role and name, with api
// answering by the test's fetch and the sign-in service the test's own.
import {
  AcceptTextsRequestSchema,
  AcceptTextsResponseSchema,
  CancelChildConsentRequestSchema,
  CancelChildConsentResponseSchema,
  CheckOwnKeyRequestSchema,
  CheckOwnKeyResponseSchema,
  ConsentGiver,
  ConsentNeed,
  ConsentScope,
  CreateAccountRequestSchema,
  CreateAccountResponseSchema,
  CreateChildProfileRequestSchema,
  CreateChildProfileResponseSchema,
  CreateOwnerProfileRequestSchema,
  CreateOwnerProfileResponseSchema,
  DeactivateProfileResponseSchema,
  DeleteAccountResponseSchema,
  DeleteProfileRequestSchema,
  DeleteProfileResponseSchema,
  GetAccountResponseSchema,
  GiveOwnConsentRequestSchema,
  GiveOwnConsentResponseSchema,
  HintMode,
  ListOwnKeyProvidersResponseSchema,
  OwnKeyCheck,
  type Profile,
  ProfileSchema,
  ReactivateAccountResponseSchema,
  ReactivateProfileRequestSchema,
  ReactivateProfileResponseSchema,
  RenewalAnswer,
  RenewChildConsentRequestSchema,
  RenewChildConsentResponseSchema,
  RequestChildConsentRequestSchema,
  RequestChildConsentResponseSchema,
  ResetPinRequestSchema,
  ResetPinResponseSchema,
  RestateAgeRequestSchema,
  RestateAgeResponseSchema,
  SetPinRequestSchema,
  SetPinResponseSchema,
  SetWorkStorageRequestSchema,
  SetWorkStorageResponseSchema,
  UpdateProfileRequestSchema,
  UpdateProfileResponseSchema,
  VerifyPinRequestSchema,
  VerifyPinResponseSchema,
  WithdrawOwnConsentRequestSchema,
  WithdrawOwnConsentResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Cause,
  ChoiceKind,
  RefusalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  BeginAttemptResponseSchema,
  ChooseNextRequestSchema,
  ChooseNextResponseSchema,
  GetOpenAttemptResponseSchema,
  LessonState,
  ListLessonsResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import {
  GetLegalTextsRequestSchema,
  GetLegalTextsResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { ListConnectedModulesResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import {
  CheckPackagesResponseSchema,
  GetManifestResponseSchema,
  GetTechniquesResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import {
  create,
  type DescMessage,
  fromBinary,
  type MessageInitShape,
  toBinary,
} from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { App } from "../app/App.tsx";
import { Boot } from "../boot/Boot.tsx";
import { en } from "../i18n/en.ts";
import { ru } from "../i18n/ru.ts";
import { OWN_KEY_CHANNEL } from "../ownkey/OwnKeyContext.tsx";
import { addProfile, openProfile } from "../storage/profile.ts";
import { readRegistry, setAccount } from "../storage/registry.ts";
import { profileDatabase, SETTINGS } from "../storage/schema.ts";
import { writeLanguage } from "../storage/settings.ts";
import { memoryDevice } from "../test/device.ts";
import { type FakeSignIn, fakeSignIn } from "../test/signin.ts";
import { AccountGate } from "./AccountGate.tsx";
import {
  accountMessage,
  deletedMessage,
  PROFILES_CHANNEL,
  profileMessage,
  profileOf,
} from "./settings.ts";

const FILE = {
  format: 2,
  api: "https://api.example.org",
  widgets: "https://widgets.example.net",
  signIn: {
    service: "firebase",
    apiKey: "synthetic-web-api-key",
    authDomain: "example-project.firebaseapp.com",
    projectId: "example-project",
    appId: "synthetic-web-app-id",
  },
};

const OWNER = { profileId: "p1", owner: true, pseudonym: "Ёжик", ageCategory: "adult" };

/** The words of the fresh sign-in where a child is there and no PIN. */
const NO_PIN = en["pin.none"];
/** The sign-in screen's line past a deletion that could not end the link with Google. */
const LINK_LEFT = en["account.link-left"];

/**
 * A button of the profile's header, in the menu of the learner's pill: the pill is pressed,
 * and the button found in the menu it opens.
 */
async function inMenu(name: string): Promise<HTMLElement> {
  await userEvent.click(
    await screen.findByRole("button", { name: /, (profile menu|меню профиля)$/ }),
  );
  return within(await screen.findByRole("dialog")).findByRole("button", { name });
}

/** The section's list, beside its page from 600 CSS px. */
const settingsList = () => screen.findByRole("navigation", { name: "Settings" });

/** The words of the way to the section: the profile's pill, and Settings in its menu. */
const GROWN_UPS = {
  en: { pill: /, profile menu$/, section: "Settings" },
  ru: { pill: /, меню профиля$/, section: "Настройки" },
} as const;

/**
 * The section for adults from the top bar of Home, Subjects and the skill map: the profile's pill
 * is pressed, and Settings in the menu it opens, in the profile's language.
 */
async function grownUps(language: keyof typeof GROWN_UPS = "en"): Promise<void> {
  // At the tablet's width, where the section's list stands beside its page.
  await page.viewport(1194, 834);
  const { pill, section } = GROWN_UPS[language];
  await userEvent.click(await screen.findByRole("button", { name: pill }));
  const pop = within(await screen.findByRole("dialog"));
  await userEvent.click(await pop.findByRole("button", { name: section }));
}

/**
 * Opens the section for adults as the adult does since the choice of the learner has no way to it:
 * the first profile chosen, then the section from Settings in the profile's menu, in the profile's language.
 */
async function toAdults(language: keyof typeof GROWN_UPS = "en"): Promise<void> {
  await vi.waitFor(() => expect(document.querySelector(".nt-learners button")).not.toBeNull());
  await userEvent.click(document.querySelector(".nt-learners button") as HTMLElement);
  await grownUps(language);
}

/** The texts of the account, synthetic: the policy with a translation into Russian. */
function texts(language: string, policy = 2) {
  const ru = language === "ru";
  return message(GetLegalTextsResponseSchema, {
    texts: [
      {
        id: "privacy-policy",
        version: policy,
        body: "# Privacy Policy\n\nWe keep **little**. See <b>this</b> and [a link](https://example.org).\n",
        summary: ru ? "Мы храним мало." : "We keep little.",
        summaryLanguage: ru ? "ru" : "en",
        ...(ru
          ? { translation: "# Политика\n\nМы храним мало данных.\n", translationLanguage: "ru" }
          : {}),
      },
      {
        id: "terms-of-use",
        version: 1,
        body: "# Terms of Use\n\n| Who | What |\n|---|---|\n| You | Learn |\n",
        summary: ru ? "Условия." : "The terms.",
        summaryLanguage: ru ? "ru" : "en",
      },
    ],
  });
}

/** The policy in force with its section Who we are, and its next version, synthetic. */
function withNext() {
  const policy = (version: number, inForceSince: string) => ({
    id: "privacy-policy",
    version,
    inForceSince,
    body: `# Privacy Policy\n\n## Who we are\n\nThe operator of version ${version}.\n`,
    summary: `Version ${version} in short.`,
    summaryLanguage: "en",
  });
  return message(GetLegalTextsResponseSchema, {
    texts: [policy(2, "2026-11-11")],
    nextTexts: [policy(3, "2026-11-27")],
  });
}

function message<S extends DescMessage>(schema: S, init: MessageInitShape<S>): Response {
  return new Response(toBinary(schema, create(schema, init)), {
    headers: { "content-type": "application/proto" },
  });
}

const STATUS: Readonly<Record<string, number>> = {
  permission_denied: 403,
  resource_exhausted: 429,
  invalid_argument: 400,
  failed_precondition: 400,
  already_exists: 409,
  unauthenticated: 401,
  unavailable: 503,
};

/** A refusal of api over Connect: its code, and a cause with no data. */
function refusal(code: string, cause: Cause): Response {
  const detail = toBinary(RefusalSchema, create(RefusalSchema, { cause }));
  return new Response(
    JSON.stringify({
      code,
      message: "refused",
      details: [
        {
          type: "novatrail.api.v1.Refusal",
          value: btoa(String.fromCharCode(...detail)).replace(/=+$/, ""),
        },
      ],
    }),
    { status: STATUS[code] ?? 500, headers: { "content-type": "application/json" } },
  );
}

type Route = (body: Uint8Array) => Response | Promise<Response>;

/** Boot with the gate and the app below it, api answering by method: `getAccount` and the others. */
function renderApp(
  routes: Record<string, Route>,
  service: FakeSignIn,
  device = memoryDevice().device,
  languages: readonly string[] = ["en"],
) {
  const asked: string[] = [];
  const apiFetch = vi.fn<typeof fetch>(async (input, init) => {
    // A request by Connect GET holds its message in the address, after the method.
    const [path = "", query = ""] = String(input).split("?");
    // A file of a device part goes by GET at its path, `device <path>` among the routes, else 404.
    const [, file] = path.split("/device/");
    if (file !== undefined) {
      asked.push(`device ${file}`);
      return routes[`device ${file}`]?.(new Uint8Array()) ?? new Response(null, { status: 404 });
    }
    const method = path.split("/").at(-1) ?? "";
    if (query !== "") {
      const message = new URLSearchParams(query).get("message") ?? "";
      const binary = atob(message.replaceAll("-", "+").replaceAll("_", "/"));
      init = { ...init, body: Uint8Array.from(binary, (c) => c.charCodeAt(0)) };
    }
    asked.push(method);
    // The routes go by the method's name as the client of connect-es calls it.
    const route = routes[method.charAt(0).toLowerCase() + method.slice(1)];
    const body = new Uint8Array(await new Response(init?.body).arrayBuffer());
    if (route === undefined) return message(CheckPackagesResponseSchema, {});
    return route(body);
  });
  render(
    <Boot
      framed={false}
      origin="https://app.example.org"
      languages={languages}
      device={device}
      fetcher={async () =>
        new Response(JSON.stringify(FILE), { headers: { "content-type": "application/json" } })
      }
      apiFetch={apiFetch}
      signIn={() => service}
    >
      <AccountGate>
        <App />
      </AccountGate>
    </Boot>,
  );
  return { asked, device };
}

/** How many times the app asked `GetAccount`. */
function accountsAsked(asked: readonly string[]): number {
  return asked.filter((method) => method === "GetAccount").length;
}

afterEach(async () => {
  vi.restoreAllMocks();
  await page.viewport(414, 896);
});

/** Invite codes of api's form, synthetic: one api takes, and one it refuses. */
const CODE = "N7VA-K2QM-9XB4-ZD3H";
const WRONG = "W0RN-G7CD-5EFX-Q2TT";

describe("the way in", () => {
  it("goes from the sign-in by the invite code and the owner's profile to the learner's screens", async () => {
    const persist = vi.fn(async () => true);
    vi.spyOn(navigator.storage, "persist").mockImplementation(persist);
    const service = fakeSignIn(null);
    let profiles: MessageInitShape<typeof GetAccountResponseSchema>["account"] | undefined;
    const codes: string[] = [];
    const accepted: string[][] = [];
    const created: {
      country: string;
      pseudonym: string | undefined;
      avatar: string | undefined;
    }[] = [];
    const { asked } = renderApp(
      {
        getLegalTexts: (body) =>
          texts(fromBinary(GetLegalTextsRequestSchema, body).interfaceLanguage),
        getAccount: () =>
          profiles === undefined
            ? refusal("permission_denied", Cause.NO_ACCESS)
            : message(GetAccountResponseSchema, { account: profiles }),
        createAccount: (body) => {
          const request = fromBinary(CreateAccountRequestSchema, body);
          codes.push(request.inviteCode);
          accepted.push(request.acceptedTexts.map(({ id, version }) => `${id} ${version}`));
          expect(request.adultStated).toBe(true);
          if (request.inviteCode !== CODE) {
            return refusal("invalid_argument", Cause.CODE_NOT_ACCEPTED);
          }
          profiles = { accountId: "account-1", profiles: [] };
          return message(CreateAccountResponseSchema, { account: profiles });
        },
        createOwnerProfile: (body) => {
          const request = fromBinary(CreateOwnerProfileRequestSchema, body);
          created.push({
            country: request.country,
            pseudonym: request.settings?.pseudonym,
            avatar: request.settings?.avatar,
          });
          if (request.country === "DE") {
            return refusal("failed_precondition", Cause.COUNTRY_NOT_ACCEPTED);
          }
          profiles = { accountId: "account-1", profiles: [OWNER] };
          return message(CreateOwnerProfileResponseSchema, { profile: OWNER });
        },
      },
      service,
    );

    // The sign-in, with the pill of the device's language.
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Language: English" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));

    // The invite code, then the statement and the texts: nothing goes before each is given.
    expect(await screen.findByRole("heading", { level: 1, name: "You're invited" })).toBeTruthy();
    await userEvent.type(screen.getByRole("textbox", { name: "Invite code" }), WRONG);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Create your account" }),
    ).toBeTruthy();
    const create = screen.getByRole("button", { name: "Create account" });
    await userEvent.click(screen.getByRole("checkbox", { name: "I am 18 or older" }));
    expect(create).toHaveAttribute("aria-disabled", "true");
    // The owner's acceptance of both texts in force, each name a link to its legal page, and no
    // text shown in place.
    const accept = screen.getByRole("checkbox", {
      name: "I agree to the Terms of Use and the Privacy Policy",
    });
    expect(screen.getByRole("link", { name: "Terms of Use" })).toHaveAttribute(
      "href",
      "#/legal/terms-of-use",
    );
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "#/legal/privacy-policy",
    );
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.queryByText("We keep little.")).toBeNull();
    expect(codes).toEqual([]);
    await userEvent.click(accept);
    await userEvent.click(create);
    // A code api does not take: back to its step, with the line why.
    const code = await screen.findByRole("textbox", { name: "Invite code" });
    await vi.waitFor(() =>
      expect(code).toHaveAccessibleDescription(
        "Tap the boxes to paste the code from your invitation This code isn't valid or has been used",
      ),
    );
    // The right code pasted over the one refused, and sent trimmed.
    await userEvent.fill(code, ` ${CODE} `);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    // The statement and the acceptance stay given for the versions shown.
    expect(screen.getByRole("checkbox", { name: "I am 18 or older" })).toBeChecked();
    await userEvent.click(await screen.findByRole("button", { name: "Create account" }));
    expect(codes).toEqual([WRONG, CODE]);
    expect(accepted[1]).toEqual(["privacy-policy 2", "terms-of-use 1"]);

    // The owner's profile: a pseudonym of 1 to 30 characters, an avatar of the set, and a country
    // api takes.
    expect(
      await screen.findByRole("heading", { level: 1, name: "Your learner profile" }),
    ).toBeTruthy();
    const pseudonym = screen.getByRole("textbox", { name: "Pseudonym" });
    const next = screen.getByRole("button", { name: "Continue" });
    expect(pseudonym).toHaveAccessibleDescription(
      "A made-up name, up to 30 characters. A grown-up's profile needs no age: you stated that you are 18 or older",
    );
    await userEvent.type(pseudonym, "   ");
    expect(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(pseudonym, "x".repeat(31));
    await userEvent.click(screen.getByRole("button", { name: "Country Choose a country" }));
    await userEvent.click(screen.getByRole("button", { name: "Germany" }));
    await userEvent.click(next);
    expect(pseudonym).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(pseudonym);
    await userEvent.clear(pseudonym);
    await userEvent.type(pseudonym, " Ёжик ");
    await userEvent.click(screen.getByRole("button", { name: "Choose an avatar" }));
    await userEvent.click(screen.getByRole("button", { name: "Moon" }));
    expect(screen.getByRole("button", { name: "Change the avatar" })).toBeTruthy();
    await userEvent.click(next);
    const country = screen.getByRole("button", { name: "Country Germany" });
    await vi.waitFor(() =>
      expect(country).toHaveAccessibleDescription(
        "NovaTrail doesn't take learners from this country yet",
      ),
    );
    expect(document.activeElement).toBe(country);
    await userEvent.click(country);
    await userEvent.click(screen.getByRole("button", { name: "United States" }));
    await userEvent.click(next);
    expect(created).toEqual([
      { country: "DE", pseudonym: "Ёжик", avatar: "moon" },
      { country: "US", pseudonym: "Ёжик", avatar: "moon" },
    ]);

    // The choice of the learner: the first sign-in asks the browser to keep the site's data, with
    // no line or button of its own.
    expect(await screen.findByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
    expect(persist).toHaveBeenCalledOnce();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Ёжик" }));

    // The learner's screens, below the bar.
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    expect(screen.getByRole("banner").textContent).toContain("Ёжик");
    await userEvent.click(await inMenu("Switch learner"));
    expect(await screen.findByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
    // Shown again, it asks the browser no more.
    expect(persist).toHaveBeenCalledOnce();
    // Each request of the way in, then the learner's home, in no order of their own — the bell's
    // texts, the share of the quota for the ring of the frame's bar, the modules connected, the
    // courses and the catalog, for the icons of a course's grades not connected —, and no other: the
    // account the bell tells the goal's ends of is the one the way in read last, the choice of the
    // learner reads no text, and CheckPackages has no package to ask about.
    expect(asked.slice(0, 7)).toEqual([
      "GetAccount",
      "GetLegalTexts",
      "CreateAccount",
      "CreateAccount",
      "CreateOwnerProfile",
      "CreateOwnerProfile",
      "GetAccount",
    ]);
    expect(asked.slice(7).sort()).toEqual([
      "GetLegalTexts",
      "GetQuota",
      "ListCatalog",
      "ListConnectedModules",
      "ListCourses",
    ]);
    // Some twenty steps of the way in: under the load of the whole suite they outlast 15 s.
  }, 30_000);

  it("leads from a Russian screen through the texts' sheets to their pages with their translation, and reads them anew when api has newer ones", async () => {
    const service = fakeSignIn("uid-1");
    let policy = 2;
    let down = true;
    const accepted: string[][] = [];
    renderApp(
      {
        getLegalTexts: (body) => {
          if (down) {
            return new Response(JSON.stringify({ code: "internal", message: "down" }), {
              status: 500,
              headers: { "content-type": "application/json" },
            });
          }
          return texts(fromBinary(GetLegalTextsRequestSchema, body).interfaceLanguage, policy);
        },
        getAccount: () => refusal("permission_denied", Cause.NO_ACCESS),
        createAccount: (body) => {
          const request = fromBinary(CreateAccountRequestSchema, body);
          accepted.push(request.acceptedTexts.map(({ id, version }) => `${id} ${version}`));
          if (request.acceptedTexts[0]?.version !== policy) {
            return refusal("failed_precondition", Cause.TEXT_NOT_CURRENT);
          }
          return refusal("invalid_argument", Cause.CODE_NOT_ACCEPTED);
        },
      },
      service,
      memoryDevice().device,
      ["ru"],
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Вас пригласили" })).toBeTruthy();
    await userEvent.type(screen.getByRole("textbox", { name: "Инвайт-код" }), CODE);
    await userEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    // Texts that could not be read: nothing is sent, and a retry asks again.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Эта версия приложения этого ещё не знает",
    );
    expect(screen.getByRole("button", { name: "Завести аккаунт" })).toBeDisabled();
    down = false;
    await userEvent.click(screen.getByRole("button", { name: "Повторить" }));
    // The texts read, their checkbox comes, and the note on their language below it.
    await screen.findByRole("checkbox", {
      name: "Принимаю условия использования и политику конфиденциальности",
    });
    expect(
      screen.getByText("Каждый текст — на английском, в силе именно он, а суть — на вашем языке"),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("checkbox", { name: "Мне 18 лет или больше" }));
    // A text's name opens its sheet over the step: the gist in Russian and the line that the English
    // text is in force; its foot, the text's page: the translation and the text.
    await userEvent.click(screen.getByRole("link", { name: "политику конфиденциальности" }));
    const sheet = within(
      await screen.findByRole("dialog", { name: "Политика конфиденциальности" }),
    );
    expect(sheet.getByText("Мы храним мало.")).toHaveAttribute("lang", "ru");
    expect(sheet.getByText("Текст — на английском, и в силе английский текст")).toBeVisible();
    expect(window.location.hash).not.toBe("#/legal/privacy-policy");
    await userEvent.click(sheet.getByRole("button", { name: "Читать полностью" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Политика конфиденциальности" }),
    ).toBeTruthy();
    expect(window.location.hash).toBe("#/legal/privacy-policy");
    expect(await screen.findByText("Мы храним мало.")).toHaveAttribute("lang", "ru");
    expect(screen.getByText("Текст — на английском, и в силе английский текст")).toBeVisible();
    expect(screen.getByRole("region", { name: "Перевод, только для чтения" })).toHaveAttribute(
      "lang",
      "ru",
    );
    expect(screen.getByRole("heading", { name: "Политика" })).toBeTruthy();
    const original = screen.getByRole("region", { name: "Текст в силе, на английском" });
    expect(original).toHaveAttribute("lang", "en");
    // What the part refuses is text: no link, and no HTML of the body.
    expect(original.textContent).toContain("We keep little. See <b>this</b> and a link.");
    expect(original.querySelector("a, b")).toBeNull();
    // Closed, the step comes back as it was left.
    await userEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Создайте аккаунт" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Мне 18 лет или больше" })).toBeChecked();
    // The terms' page, with its table and its header, once the step has read the texts again.
    await userEvent.click(await screen.findByRole("link", { name: "условия использования" }));
    await userEvent.click(
      within(await screen.findByRole("dialog", { name: "Условия использования" })).getByRole(
        "button",
        { name: "Читать полностью" },
      ),
    );
    expect(window.location.hash).toBe("#/legal/terms-of-use");
    expect(await screen.findByRole("columnheader", { name: "Who" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Learn" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    const accept = await screen.findByRole("checkbox", {
      name: "Принимаю условия использования и политику конфиденциальности",
    });

    // api has a newer policy: the screen reads it, unticks, and says so.
    await userEvent.click(accept);
    policy = 3;
    await userEvent.click(screen.getByRole("button", { name: "Завести аккаунт" }));
    // The texts are read anew: their checkbox stays, unticked, with focus and the reason.
    await vi.waitFor(() =>
      expect(accept).toHaveAccessibleDescription(
        "Тексты обновились. Нужно прочитать их снова и принять",
      ),
    );
    expect(accept).not.toBeChecked();
    expect(document.activeElement).toBe(accept);
    // Ticked again once the new versions are shown, it holds for them.
    await vi.waitFor(async () => {
      if (!(accept as HTMLInputElement).checked) await userEvent.click(accept);
      expect(screen.getByRole("button", { name: "Завести аккаунт" })).toBeEnabled();
    });
    await userEvent.click(screen.getByRole("button", { name: "Завести аккаунт" }));
    await vi.waitFor(() => expect(accepted).toHaveLength(2));
    expect(accepted).toEqual([
      ["privacy-policy 2", "terms-of-use 1"],
      ["privacy-policy 3", "terms-of-use 1"],
    ]);
  });

  it("says what came of a window that did not open, and for whoever deployed the copy", async () => {
    const service = fakeSignIn(null);
    renderApp({}, service);
    const button = await screen.findByRole("button", { name: "Sign in with Google" });
    service.answer = { kind: "blocked" };
    await userEvent.click(button);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "The browser didn't open the sign-in window. Allow pop-ups for this site and try again",
    );
    service.answer = { kind: "unconfigured", code: "unauthorized-domain" };
    await userEvent.click(button);
    await vi.waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "the sign-in service refused this copy: auth/unauthorized-domain",
      ),
    );
    expect(screen.getByRole("alert").querySelector("[lang=en]")).not.toBeNull();
    for (const [kind, line] of [
      ["offline", "No connection"],
      ["unknown", "The sign-in didn't go through. Try again"],
    ] as const) {
      service.answer = { kind, code: "x" } as never;
      await userEvent.click(button);
      await vi.waitFor(() => expect(screen.getByRole("alert").textContent).toBe(line));
    }
  });

  it("goes on with the open attempt GetAccount names, and home once it is over", async () => {
    window.location.hash = "#/task";
    const service = fakeSignIn("uid-1");
    const owner = { ...OWNER, openAttempt: { attemptId: "a1" } };
    const account = { accountId: "account-1", profiles: [owner] };
    const { asked } = renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        getOpenAttempt: () => refusal("failed_precondition", Cause.ATTEMPT_CLOSED),
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "This task is already over" }),
    ).toBeTruthy();
    expect(window.location.hash).toBe("#/task");
    expect(asked).toContain("GetOpenAttempt");
    await userEvent.click(screen.getByRole("button", { name: "Back to Home" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    // The frame opens after a task, where api may have ended a goal: its bell reads the account.
    await vi.waitFor(() => expect(accountsAsked(asked)).toBe(2));
    // The attempt is over: the task screen has nothing to go on with, after switching the learner
    // and back too, and goes home in place of itself.
    await userEvent.click(await inMenu("Switch learner"));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    window.location.hash = "#/task";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    window.location.hash = "";
  });

  it("asks for the account once at the start, for the session and the frame's bell alike, and again as the frame opens anew", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    const { asked } = renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }) },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    // The bell's texts are asked as the frame opens, when its account would be.
    await vi.waitFor(() => expect(asked).toContain("GetLegalTexts"));
    await userEvent.click(await inMenu("Switch learner"));
    expect(accountsAsked(asked)).toBe(1);
    // The frame opened again on no new answer of the session's: the bell reads the account.
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await vi.waitFor(() => expect(accountsAsked(asked)).toBe(2));
  });

  it("goes home from the task screen when the learner has no attempt open, the account read once", async () => {
    window.location.hash = "#/task";
    const entries = window.history.length;
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    const { asked } = renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }) },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    expect(window.location.hash).toBe("#/home");
    expect(window.history.length).toBe(entries);
    // No task was shown, so the bell takes the account the session read.
    await vi.waitFor(() => expect(asked).toContain("GetLegalTexts"));
    expect(accountsAsked(asked)).toBe(1);
    window.location.hash = "";
  });

  it("opens the run GetAccount names by Continue on the tile of its module's lesson", async () => {
    const service = fakeSignIn("uid-1");
    const run = { lessonRunId: "r1", lesson: GAPS_ID, packageDigest: D1 };
    const owner = { ...OWNER, openLessonRuns: [run] };
    const account = { accountId: "account-1", profiles: [owner] };
    const { asked } = renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        ...moduleRoutes(LessonState.OPEN),
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    // The player's address with no run chosen goes home.
    expect(await screen.findByRole("button", CONTINUE_GAPS)).toBeEnabled();
    window.location.hash = "#/lesson";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    expect(asked).not.toContain("GetLessonRun");
    // Continue takes up the run begun, not a new one.
    await userEvent.click(await screen.findByRole("button", CONTINUE_GAPS));
    await vi.waitFor(() => expect(asked).toContain("GetLessonRun"));
    expect(window.location.hash).toBe("#/lesson");
    expect(asked).not.toContain("OpenLesson");
    window.location.hash = "";
  });

  it("begins a task of a module by Solve on its tile, beside its lesson's", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    const chosen: ReturnType<typeof fromBinary<typeof ChooseNextRequestSchema>>[] = [];
    const { asked } = renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        ...moduleRoutes(LessonState.NEW),
        chooseNext: (body) => {
          chosen.push(fromBinary(ChooseNextRequestSchema, body));
          return message(ChooseNextResponseSchema, {
            choice: { choiceId: "c2", kind: ChoiceKind.TASK },
          });
        },
        beginAttempt: () =>
          message(BeginAttemptResponseSchema, { attempt: { attemptId: "a5", packageDigest: "d" } }),
        getOpenAttempt: () => refusal("failed_precondition", Cause.ATTEMPT_CLOSED),
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(await screen.findByRole("button", CONTINUE_GAPS)).toBeEnabled();
    // Solve asks for a task of the module, which begins on the sheet.
    await userEvent.click(await screen.findByRole("button", { name: "Solve" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "This task is already over" }),
    ).toBeTruthy();
    expect(window.location.hash).toBe("#/task");
    expect(chosen[0]?.moduleId).toBe(LESSONS_MODULE);
    expect(asked).toContain("BeginAttempt");
    expect(asked).not.toContain("OpenLesson");
    window.location.hash = "";
  });

  it("goes home from the lesson player when the learner chose no lesson", async () => {
    window.location.hash = "#/lesson";
    const entries = window.history.length;
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp({ getAccount: () => message(GetAccountResponseSchema, { account }) }, service);
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    expect(window.location.hash).toBe("#/home");
    expect(window.history.length).toBe(entries);
    window.location.hash = "";
  });

  it("signs out at once from the menu, and keeps the account's work on the device", async () => {
    const { device } = memoryDevice();
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }) },
      service,
      device,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: `sha256:${"1".repeat(64)}` });

    await userEvent.click(await inMenu("Sign out"));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(service.calls.signOut).toBe(1);
    const registry = await readRegistry(device);
    expect(registry?.account).toBe("account-1");
    expect(registry?.databases.has(profileDatabase("p1"))).toBe(true);
    expect(await (await openProfile(device, "p1"))?.unfinished()).toBe(1);
  });

  it("stays where it was when the sign-out did not go through", async () => {
    const service = fakeSignIn("uid-1");
    service.signOut = async () => {
      throw new Error("no network");
    };
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp({ getAccount: () => message(GetAccountResponseSchema, { account }) }, service);
    await screen.findByRole("heading", { level: 1, name: "Who is learning?" });
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
  });

  it("signs out from the choice too", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp({ getAccount: () => message(GetAccountResponseSchema, { account }) }, service);
    await screen.findByRole("heading", { level: 1, name: "Who is learning?" });
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
  });

  it("offers to try again when api does not answer, and shows a failure no screen is for", async () => {
    const service = fakeSignIn("uid-1");
    let answer = () =>
      new Response(JSON.stringify({ code: "unavailable", message: "down" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      });
    renderApp({ getAccount: () => answer() }, service);
    // The repeats of the client take their pauses, 7.5 s: the offline screen comes after them.
    expect(
      await screen.findByRole("heading", { level: 1, name: "No connection" }, { timeout: 15_000 }),
    ).toBeTruthy();
    answer = () => refusal("failed_precondition", Cause.NO_CONSENT);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "A grown-up's consent is needed first",
      }),
    ).toBeTruthy();
    answer = () =>
      message(GetAccountResponseSchema, { account: { accountId: "account-1", profiles: [OWNER] } });
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
  }, 30_000);
});

const D1 = `sha256:${"1".repeat(64)}`;
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

const LESSONS_MODULE = "example/with-lessons";
const GAPS_ID = `${LESSONS_MODULE}/lesson/gaps-and-posts`;
/** Continue on the tile of the lesson, and Solve on the module's card, as their roles find them. */
const CONTINUE_GAPS = { name: "Continue", description: "Gaps and posts" };
const SOLVE_LESSONS = { name: "Solve", description: "With lessons" };

/**
 * A module connected, its manifest, and its lessons: the one lesson in the state given, which its
 * tile on Home names; none when no state is given.
 */
function moduleRoutes(state?: LessonState): Record<string, Route> {
  return {
    listConnectedModules: () =>
      message(ListConnectedModulesResponseSchema, {
        modules: [{ moduleId: LESSONS_MODULE, packageDigest: D1 }],
      }),
    getManifest: () =>
      message(GetManifestResponseSchema, {
        manifest: {
          json: encode({
            module_format_version: "0.6",
            id: LESSONS_MODULE,
            version: "1.0.0",
            title: "With lessons",
            languages: { explanation: "en" },
          }),
          moduleFormatVersion: "0.6",
        },
      }),
    listLessons: () =>
      message(
        ListLessonsResponseSchema,
        state === undefined
          ? {}
          : {
              lessons: [{ lesson: GAPS_ID, title: "Gaps and posts", segments: 3, state }],
              tileLesson: GAPS_ID,
            },
      ),
  };
}

/** An open attempt of a task of a module, and its views: `#/task` opens it on the sheet. */
const ATTEMPT_ROUTES: Record<string, Route> = {
  getOpenAttempt: () =>
    message(GetOpenAttemptResponseSchema, {
      attempt: {
        start: {
          attemptId: "a1",
          task: {
            json: encode({
              id: "hours",
              statement: [{ text: "How many hours are in a day?" }],
              canvas: { kind: "handwriting_sheet" },
              items: [{ answer_slots: [{ binding: "anywhere" }] }],
            }),
            moduleFormatVersion: "0.6",
          },
          packageDigest: D1,
        },
      },
    }),
  getManifest: () =>
    message(GetManifestResponseSchema, {
      manifest: {
        json: encode({
          module_format_version: "0.6",
          id: "example/choices",
          version: "1.0.0",
          title: "Choices",
          languages: { explanation: "en" },
          license: "Apache-2.0",
        }),
        moduleFormatVersion: "0.6",
      },
    }),
  getTechniques: () =>
    message(GetTechniquesResponseSchema, {
      techniques: { json: encode({ techniques: {} }), moduleFormatVersion: "0.6" },
    }),
};

describe("the children's profiles", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  /** A version of parent-consent, synthetic, beside the account's texts. */
  function parentTexts(version: number) {
    return message(GetLegalTextsResponseSchema, {
      texts: [
        {
          id: "parent-consent",
          version,
          inForceSince: "2026-12-01",
          body: "# A parent's consent\n\nThe whole text.\n",
          summary: "You ask NovaTrail to let your child learn.",
          summaryLanguage: "en",
        },
      ],
    });
  }

  /** Four digits pressed on the keypad of the screen, or of the PIN's dialog. */
  async function digits(pin: string, within_ = screen as Pick<typeof screen, "getByRole">) {
    for (const digit of pin) await userEvent.click(within_.getByRole("button", { name: digit }));
  }

  function plain(code: string, status: number): Response {
    return new Response(JSON.stringify({ code, message: "refused" }), {
      status,
      headers: { "content-type": "application/json" },
    });
  }

  it("adds the first child: the PIN twice, the name, the age, the mark; the owner's profile then opens with the PIN", async () => {
    const service = fakeSignIn("uid-1");
    const comet = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    let account = {
      accountId: "account-1",
      pinSet: false,
      profiles: [{ ...OWNER, country: "US" }] as Profiles,
    };
    const sent: Record<string, unknown> = {};
    const { asked } = renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        getLegalTexts: () => parentTexts(2),
        setPin: (body) => {
          sent.pin = fromBinary(SetPinRequestSchema, body);
          return message(SetPinResponseSchema, {});
        },
        requestChildConsent: (body) => {
          sent.consent = fromBinary(RequestChildConsentRequestSchema, body);
          return message(RequestChildConsentResponseSchema, { consent: { consentId: "k1" } });
        },
        createChildProfile: (body) => {
          sent.profile = fromBinary(CreateChildProfileRequestSchema, body);
          account = { ...account, pinSet: true, profiles: [{ ...OWNER, country: "US" }, comet] };
          return message(CreateChildProfileResponseSchema, { profile: comet });
        },
        verifyPin: (body) => {
          const { pin } = fromBinary(VerifyPinRequestSchema, body);
          return message(VerifyPinResponseSchema, {
            check: pin === "2580" ? { matches: true } : { matches: false, attemptsLeft: 4 },
          });
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Add a learner" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" }),
    ).toBeTruthy();
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    // Two PINs that differ go back to the first, with why.
    await digits("2581");
    await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" });
    expect(screen.getByRole("status")).toHaveTextContent("The two PINs differ. Set it again");
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "A new learner" });
    expect(sent.pin).toMatchObject({ pin: "2580" });
    expect(screen.getByText("Add a learner · 1 of 3")).toBeTruthy();
    // Continue, which looks off, says what is missing, and goes on once a name is written.
    screen.getByRole("button", { name: "Continue" }).click();
    await vi.waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Pseudonym" })).toHaveFocus(),
    );
    await userEvent.type(screen.getByRole("textbox", { name: "Pseudonym" }), "Comet");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { level: 1, name: "Age and country" });
    expect(screen.getByText("Comet · how old, and where they live")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "8" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { level: 1, name: "A parent’s consent" });
    expect(await screen.findByText("You ask NovaTrail to let your child learn.")).toBeTruthy();
    // The whole text stands in the steps' place, and its close comes back to them as they were.
    const mark = screen.getByRole("checkbox", {
      name: "I am Comet’s parent or legal guardian and I agree",
    });
    await userEvent.click(mark);
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    await screen.findByRole("heading", { level: 1, name: "A parent’s consent" });
    expect(await screen.findByText("The whole text.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(
      await screen.findByRole("checkbox", {
        name: "I am Comet’s parent or legal guardian and I agree",
      }),
    ).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    await screen.findByRole("button", { name: "Comet" });
    expect(sent.consent).toMatchObject({
      ageYears: 8,
      country: "US",
      parentConsentText: { id: "parent-consent", version: 2 },
      parentStated: true,
    });
    expect(sent.profile).toMatchObject({
      consentId: "k1",
      settings: { pseudonym: "Comet", interfaceLanguage: "en" },
    });
    expect(asked.filter((method) => method === "CancelChildConsent")).toEqual([]);
    expect(
      screen.getByText(
        "Choose a profile. Yours opens with the PIN while children learn on this device",
      ),
    ).toBeTruthy();
    // The owner's profile now opens with the PIN, which api checks.
    const owner = screen.getByRole("button", { name: "Ёжик" });
    expect(owner).toHaveAccessibleDescription("You · grown-up · Opens with the PIN");
    await userEvent.click(owner);
    const pin = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    await digits("1111", pin);
    expect(await pin.findByRole("alert")).toHaveTextContent("Wrong PIN. 4 more tries");
    await digits("2580", pin);
    expect(await screen.findByRole("button", { name: /, profile menu$/ })).toBeTruthy();
  }, 30_000);

  it("makes a teen's profile while no version takes the mark, and shows the count at three children", async () => {
    const service = fakeSignIn("uid-1");
    const kids = [
      { profileId: "c1", pseudonym: "Comet" },
      { profileId: "c2", pseudonym: "Juniper" },
    ];
    const pebble = {
      profileId: "c3",
      pseudonym: "Pebble",
      country: "US",
      consent: { need: ConsentNeed.OWN },
    };
    let account = {
      accountId: "account-1",
      pinSet: true,
      profiles: [{ ...OWNER, country: "US" }, ...kids] as MessageInitShape<typeof ProfileSchema>[],
    };
    let consent: unknown;
    renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        getLegalTexts: () => parentTexts(1),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
        requestChildConsent: (body) => {
          consent = fromBinary(RequestChildConsentRequestSchema, body);
          return message(RequestChildConsentResponseSchema, { consent: { consentId: "k3" } });
        },
        createChildProfile: () => {
          account = { ...account, profiles: [...account.profiles, pebble] };
          return message(CreateChildProfileResponseSchema, { profile: pebble });
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Add a learner" }));
    const pin = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    expect(pin.getByText("To add a learner")).toBeTruthy();
    await digits("2580", pin);
    await screen.findByRole("heading", { level: 1, name: "A new learner" });
    await userEvent.type(screen.getByRole("textbox", { name: "Pseudonym" }), "Pebble");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "14" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByText(
        "A parent’s consent by your mark is not in force yet. A teen’s profile can be made now, a younger child’s once it is",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    await screen.findByRole("heading", { level: 1, name: "Pebble agrees in their profile" });
    expect(
      screen.getByText(/^At Pebble’s age in the United States, a learner decides/),
    ).toBeTruthy();
    expect(consent).toMatchObject({
      ageYears: 14,
      parentConsentText: { id: "parent-consent", version: 1 },
      parentStated: false,
    });
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await screen.findByText("3 of 3 children. To add another, delete a profile in Settings");
    expect(screen.queryByRole("button", { name: "Add a learner" })).toBeNull();
    expect(screen.getByRole("button", { name: "Pebble" })).toHaveAccessibleDescription(
      "Waits for their own consent",
    );
    // A child's card opens the child's profile, with no PIN.
    await userEvent.click(screen.getByRole("button", { name: "Comet" }));
    expect(await screen.findByRole("button", { name: /^Comet, profile menu$/ })).toBeTruthy();
  });

  it("refuses a younger child with no mark in force, and at the limit goes back to the count", async () => {
    const service = fakeSignIn("uid-1");
    let full = false;
    let left = ["left"];
    const account = () => ({
      accountId: "account-1",
      pinSet: true,
      profiles: [
        { ...OWNER, country: "US" },
        { profileId: "c1", pseudonym: "Comet" },
        ...(full ? [{ profileId: "c2" }, { profileId: "c3" }] : []),
      ],
      childConsents: left.map((consentId) => ({ consentId })),
    });
    const keys: string[] = [];
    const cancelled: string[] = [];
    renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account: account() }),
        getLegalTexts: () => parentTexts(1),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
        cancelChildConsent: (body) => {
          cancelled.push(fromBinary(CancelChildConsentRequestSchema, body).consentId);
          left = [];
          return message(CancelChildConsentResponseSchema, {});
        },
        requestChildConsent: (body) => {
          const request = fromBinary(RequestChildConsentRequestSchema, body);
          keys.push(request.idempotencyKey);
          if (request.ageYears === 6) return plain("invalid_argument", 400);
          full = true;
          return refusal("resource_exhausted", Cause.TOO_MANY_CONSENTS);
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Add a learner" }));
    await digits("2580", within(await screen.findByRole("dialog", { name: "Enter your PIN" })));
    // The consent another tab left with no profile is taken back past the PIN.
    await vi.waitFor(() => expect(cancelled).toEqual(["left"]));
    await userEvent.type(await screen.findByRole("textbox", { name: "Pseudonym" }), "Ash");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "6" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText(/^A parent’s consent by your mark is not in force yet/);
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /^Ash is below the age of digital consent in their country/,
    );
    // A press again with the same data repeats it under the same key; other data take another.
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    await vi.waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).toBe(keys[0]);
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age 6 years" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "15" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Create the profile" }));
    await screen.findByText("3 of 3 children. To add another, delete a profile in Settings");
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("adds a child from Settings onto their page, and deletes a profile there by a fresh sign-in", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    const nova = { profileId: "c3", pseudonym: "Nova", ageCategory: "under_13", country: "US" };
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
      { profileId: "c2", pseudonym: "Juniper", ageCategory: "under_13", country: "US" },
    ];
    const deleted: string[] = [];
    let fresh = false;
    const device = memoryDevice().device;
    const heard: unknown[] = [];
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    other.onmessage = (event) => heard.push(event.data);
    onTestFinished(() => other.close());
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        getLegalTexts: () => parentTexts(2),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
        requestChildConsent: () =>
          message(RequestChildConsentResponseSchema, { consent: { consentId: "k3" } }),
        createChildProfile: () => {
          profiles = [...profiles, nova];
          return message(CreateChildProfileResponseSchema, { profile: nova });
        },
        deleteProfile: (body) => {
          if (!fresh) return refusal("unauthenticated", Cause.FRESH_SIGN_IN_NEEDED);
          const { profileId } = fromBinary(DeleteProfileRequestSchema, body);
          deleted.push(profileId);
          profiles = profiles.filter((each) => each.profileId !== profileId);
          return message(DeleteProfileResponseSchema, {});
        },
      },
      service,
      device,
    );
    // A child's card opens at once; Settings from the menu of their profile, past the PIN there.
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Comet, profile menu" }));
    const menu = within(await screen.findByRole("dialog"));
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    await digits("2580", menu);
    const list = within(await settingsList());
    await userEvent.click(list.getByRole("button", { name: /^Add a learner/ }));
    // The PIN asked at this opening is not asked again: the steps begin at the name and end on the
    // new child's page.
    // The steps stand in the section's place: Comet's page has a Pseudonym of its own.
    await screen.findByRole("heading", { name: "A new learner" });
    await userEvent.type(screen.getByRole("textbox", { name: "Pseudonym" }), "Nova");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "8" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(
      await screen.findByRole("checkbox", {
        name: "I am Nova’s parent or legal guardian and I agree",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Profile: Nova" })).toBeTruthy();
    expect(window.location.hash).toBe("#/adults/profile");
    // Nova learned on this device meanwhile: their database is here.
    await addProfile(device, "c3");
    // Three children: the row is shut, the count saying why.
    const shut = within(await settingsList()).getByRole("button", { name: /^Add a learner/ });
    expect(shut).toHaveAttribute("aria-disabled", "true");
    expect(shut).toHaveAccessibleDescription(
      "3 of 3 children. To add another, delete a profile in Settings",
    );
    // The deletion: the question, then the fresh sign-in, which api asks again while it is not.
    await userEvent.click(screen.getByRole("button", { name: "Delete profile" }));
    const question = within(
      await screen.findByRole("alertdialog", { name: "Delete Nova’s profile?" }),
    );
    await userEvent.click(question.getByRole("button", { name: "Delete" }));
    const signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await signIn.findByRole("alert")).toHaveTextContent(
      "The sign-in is too old for this. Sign in again",
    );
    fresh = true;
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(deleted).toEqual(["c3"]));
    expect(service.calls.reauthenticate).toBe(2);
    await vi.waitFor(() => expect(window.location.hash).toBe("#/adults"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    const after = within(await settingsList());
    await vi.waitFor(() => expect(after.queryByRole("button", { name: /^Nova / })).toBeNull());
    expect(after.getByRole("button", { name: /^Add a learner/ })).not.toHaveAttribute(
      "aria-disabled",
    );
    // The profile's database went from the device.
    await vi.waitFor(async () =>
      expect((await readRegistry(device))?.databases.has(profileDatabase("c3"))).toBe(false),
    );
    // The other tabs are told, and a deletion of another tab's is this one's too.
    await vi.waitFor(() => expect(heard).toContainEqual(deletedMessage("c3")));
    profiles = profiles.filter((each) => each.profileId !== "c2");
    other.postMessage(deletedMessage("c2"));
    await vi.waitFor(() => expect(after.queryByRole("button", { name: /^Juniper / })).toBeNull());
  });
  it("keeps Settings behind the PIN on a child's profile, at each opening and by its address, and gives the child a Help of their own", async () => {
    const service = fakeSignIn("uid-1");
    const checked: string[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
              ],
            },
          }),
        verifyPin: (body) => {
          const { pin } = fromBinary(VerifyPinRequestSchema, body);
          checked.push(pin);
          return message(VerifyPinResponseSchema, {
            check: pin === "2580" ? { matches: true } : { matches: false, attemptsLeft: 4 },
          });
        },
      },
      service,
    );
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    // The menu says whose profile it is, and Settings is behind the PIN, asked in the menu's place.
    await userEvent.click(await screen.findByRole("button", { name: "Comet, profile menu" }));
    const menu = within(await screen.findByRole("dialog"));
    expect(menu.getByText("Learner")).toBeTruthy();
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    await vi.waitFor(() =>
      expect(menu.getByRole("heading", { name: "For grown-ups" })).toHaveFocus(),
    );
    expect(menu.getByText("Enter the PIN")).toBeTruthy();
    // A key of no pad is nobody's; Backspace takes back a digit.
    await userEvent.keyboard("a1{Backspace}1111");
    expect(await menu.findByRole("alert")).toHaveTextContent("Wrong PIN. 4 more tries");
    expect(window.location.hash).not.toBe("#/adults");
    await digits("2580", menu);
    await settingsList();
    expect(checked).toEqual(["1111", "2580"]);
    // Left, the section asks the PIN again; reached by its address, it asks it over the page.
    window.location.hash = "#/home";
    await screen.findByRole("button", { name: "Comet, profile menu" });
    window.location.hash = "#/adults";
    const sheet = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    expect(sheet.getByText("To open Settings")).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Settings" })).toBeNull();
    // Only where the PIN may be forgotten on the choice is the way to a new one.
    expect(sheet.queryByRole("button", { name: "Forgot the PIN? Sign in again" })).toBeNull();
    // Its × stands on a phone alone; Escape closes it at any width.
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    window.location.hash = "#/adults";
    await digits("2580", within(await screen.findByRole("dialog", { name: "Enter your PIN" })));
    await settingsList();
    expect(checked).toEqual(["1111", "2580", "2580"]);
    // A child's Help, outside the PIN: where to turn, in words for a child, and no page.
    window.location.hash = "#/home";
    await userEvent.click(await screen.findByRole("button", { name: "Comet, profile menu" }));
    const help = within(await screen.findByRole("dialog"));
    await userEvent.click(help.getByRole("button", { name: "Help" }));
    expect(await help.findByRole("heading", { name: "Help" })).toHaveFocus();
    expect(help.getByText("If something makes you sad or scared")).toBeTruthy();
    expect(help.getByText("Tell a grown-up you trust right away")).toBeTruthy();
    expect(help.getByText("Who is the tutor?")).toBeTruthy();
    expect(help.queryByRole("button", { name: "Privacy Policy" })).toBeNull();
    await userEvent.click(help.getByRole("button", { name: "Profile" }));
    expect(await help.findByRole("button", { name: "Help" })).toHaveFocus();
  });

  it("adds the first child from Settings on the choice, onto their page, with no PIN asked mid-way", async () => {
    const comet = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    let account = {
      accountId: "account-1",
      pinSet: false,
      profiles: [{ ...OWNER, country: "US" }] as Profiles,
    };
    const checked: string[] = [];
    window.location.hash = "#/adults";
    renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        getLegalTexts: () => parentTexts(2),
        setPin: () => {
          account = { ...account, pinSet: true };
          return message(SetPinResponseSchema, {});
        },
        requestChildConsent: () =>
          message(RequestChildConsentResponseSchema, { consent: { consentId: "k1" } }),
        createChildProfile: () => {
          account = { ...account, profiles: [...account.profiles, comet] };
          return message(CreateChildProfileResponseSchema, { profile: comet });
        },
        verifyPin: (body) => {
          checked.push(fromBinary(VerifyPinRequestSchema, body).pin);
          return message(VerifyPinResponseSchema, { check: { matches: true } });
        },
      },
      fakeSignIn("uid-1"),
    );
    await page.viewport(1194, 834);
    const list = within(await settingsList());
    await userEvent.click(list.getByRole("button", { name: /^Add a learner/ }));
    await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" });
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("2580");
    await userEvent.type(await screen.findByRole("textbox", { name: "Pseudonym" }), "Comet");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "8" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(
      await screen.findByRole("checkbox", {
        name: "I am Comet’s parent or legal guardian and I agree",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    // The section opened with no PIN to ask: the child it now holds asks none until it is left.
    expect(await screen.findByRole("heading", { level: 1, name: "Profile: Comet" })).toBeTruthy();
    expect(window.location.hash).toBe("#/adults/profile");
    expect(screen.queryByRole("dialog", { name: "Enter your PIN" })).toBeNull();
    expect(checked).toEqual([]);
    // Left and opened again, it asks the PIN.
    window.location.hash = "#/home";
    await screen.findByRole("button", { name: "Ёжик" });
    window.location.hash = "#/adults";
    expect(await screen.findByRole("dialog", { name: "Enter your PIN" })).toBeTruthy();
  });

  it("sets a forgotten PIN anew from the choice: a fresh sign-in, the new PIN twice, then the owner's profile", async () => {
    const service = fakeSignIn("uid-1");
    let fresh = false;
    const reset: string[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
              ],
            },
          }),
        verifyPin: () =>
          message(VerifyPinResponseSchema, { check: { matches: false, attemptsLeft: 4 } }),
        resetPin: (body) => {
          if (!fresh) return refusal("unauthenticated", Cause.FRESH_SIGN_IN_NEEDED);
          reset.push(fromBinary(ResetPinRequestSchema, body).newPin);
          return message(ResetPinResponseSchema, {});
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    let pin = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    await userEvent.click(pin.getByRole("button", { name: "Forgot the PIN? Sign in again" }));
    let signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    expect(
      signIn.getByText(
        "To set a new PIN, sign in with Google once more: it shows that the account’s grown-up is here",
      ),
    ).toBeTruthy();
    // Cancel goes back to the choice, the PIN as it was.
    await userEvent.click(signIn.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Ёжик" }));
    pin = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    await userEvent.click(pin.getByRole("button", { name: "Forgot the PIN? Sign in again" }));
    signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Set a new PIN" })).toBeTruthy();
    expect(screen.getByText("A new PIN")).toBeTruthy();
    await digits("1357");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("1357");
    // api found the sign-in too old by then: it is asked again, and the new PIN after it.
    signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    fresh = true;
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await screen.findByRole("heading", { level: 1, name: "Set a new PIN" });
    await digits("1357");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("1357");
    expect(await screen.findByRole("button", { name: "Ёжик, profile menu" })).toBeTruthy();
    expect(reset).toEqual(["1357"]);
    expect(service.calls.reauthenticate).toBe(2);
  });

  /** A version of teen-consent, synthetic: what a learner reads before agreeing. */
  function teenTexts(version: number) {
    return message(GetLegalTextsResponseSchema, {
      texts: [
        {
          id: "teen-consent",
          version,
          inForceSince: "2026-12-01",
          body: "# A teen's consent\n\nThe whole text.\n",
          summary: `You decide about your data, version ${version}.`,
          summaryLanguage: "en",
        },
      ],
    });
  }

  it("opens a teen's waiting profile on their own consent: Not now, a text changed, I agree, then Withdraw from the menu", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    const waiting = {
      profileId: "c3",
      pseudonym: "Pebble",
      avatar: "star",
      ageCategory: "teen_13_15",
      country: "US",
      consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.OWN },
    };
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
      waiting,
    ];
    let version = 1;
    let reads = 0;
    const given: unknown[] = [];
    const withdrawn: string[] = [];
    let release: () => void = () => {};
    const heard: unknown[] = [];
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    other.onmessage = (event) => heard.push(event.data);
    onTestFinished(() => other.close());
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        getLegalTexts: async () => {
          reads += 1;
          // The first read waits: its shapes stand meanwhile.
          if (reads === 1) await new Promise<void>((done) => (release = done));
          return teenTexts(version);
        },
        giveOwnConsent: (body) => {
          const request = fromBinary(GiveOwnConsentRequestSchema, body);
          given.push({ profileId: request.profileId, version: request.text?.version });
          // The version shown has just been replaced: api asks for the new one.
          if (request.text?.version !== version) {
            return refusal("failed_precondition", Cause.TEXT_NOT_CURRENT);
          }
          const agreed = {
            ...waiting,
            consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
          };
          profiles = profiles.map((each) => (each.profileId === "c3" ? agreed : each));
          return message(GiveOwnConsentResponseSchema, { profile: agreed });
        },
        withdrawOwnConsent: (body) => {
          const { profileId } = fromBinary(WithdrawOwnConsentRequestSchema, body);
          withdrawn.push(profileId);
          profiles = profiles.filter((each) => each.profileId !== profileId);
          return message(WithdrawOwnConsentResponseSchema, {});
        },
      },
      service,
    );
    // The card says the profile waits, and opens the step where Pebble agrees, not their home.
    const card = await screen.findByRole("button", { name: "Pebble" });
    expect(card).toHaveAccessibleDescription("Waits for their own consent");
    await userEvent.click(card);
    await screen.findByRole("heading", { level: 1, name: "Your consent" });
    expect(
      screen.getByText("Pebble, read what NovaTrail keeps, and why, before you agree"),
    ).toBeTruthy();
    // While the text is read: its shapes, busy, and I agree shut.
    expect(document.querySelector(".nt-gist[aria-busy='true']")).not.toBeNull();
    const agree = screen.getByRole("button", { name: "I agree" });
    expect(agree).toHaveAttribute("aria-disabled", "true");
    release();
    const gist = await screen.findByRole("region", { name: "The gist of your consent" });
    expect(within(gist).getByText("You decide about your data, version 1.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /profile menu$/ })).toBeNull();
    // The whole text, a legal page, closes back onto the step.
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    await screen.findByRole("heading", { level: 1, name: "A teen’s consent" });
    expect(await screen.findByText("The whole text.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByRole("heading", { level: 1, name: "Your consent" });
    // Not now: back to the choice, the profile still waiting; chosen again, the step again.
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
    await screen.findByRole("region", { name: "The gist of your consent" });
    // A version replaced meanwhile: the step says so and shows the new one.
    version = 2;
    await userEvent.click(screen.getByRole("button", { name: "I agree" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The text has changed. Read it again before you agree",
    );
    await screen.findByText("You decide about your data, version 2.");
    await userEvent.click(screen.getByRole("button", { name: "I agree" }));
    // Given: Pebble's screens open, and the other tabs hear of the profile.
    await inMenu("Withdraw my consent");
    expect(given).toEqual([
      { profileId: "c3", version: 1 },
      { profileId: "c3", version: 2 },
    ]);
    await vi.waitFor(() => expect(heard.map((each) => profileOf(each)?.profileId)).toContain("c3"));
    // Their own export stands above it, with no PIN: this api makes none, which its window says.
    await userEvent.click(screen.getByRole("button", { name: "Export my profile" }));
    await screen.findByRole("dialog", { name: "NovaTrail has been updated" });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "NovaTrail has been updated" })).toBeNull();
    // The withdrawal: its question, Cancel keeps everything, Withdraw deletes the profile.
    await userEvent.click(await inMenu("Withdraw my consent"));
    let question = within(
      await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
    );
    expect(
      question.getByText(
        "Your profile and everything of it are deleted on every device. Export it first to keep your work.",
      ),
    ).toBeTruthy();
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await userEvent.click(await inMenu("Withdraw my consent"));
    question = within(
      await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
    );
    await userEvent.click(question.getByRole("button", { name: "Withdraw" }));
    await vi.waitFor(() => expect(withdrawn).toEqual(["c3"]));
    // Back on the choice, without Pebble, and a place free again; the other tabs are told.
    await screen.findByRole("button", { name: "Add a learner" });
    expect(screen.queryByRole("button", { name: "Pebble" })).toBeNull();
    await vi.waitFor(() => expect(heard).toContainEqual(deletedMessage("c3")));
  });

  it("asks a teen who has just agreed whether to keep what a parent had switched on, then opens the home, and asks again from the menu", async () => {
    const service = fakeSignIn("uid-1");
    type Teen = Exclude<MessageInitShape<typeof ProfileSchema>, Profile>;
    let pebble: Teen = {
      profileId: "c3",
      pseudonym: "Pebble",
      avatar: "star",
      ageCategory: "from_consent_to_18",
      country: "US",
      consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.OWN },
      workStorage: true,
      workStorageGiver: ConsentGiver.PARENT,
    };
    const sent: { enabled: boolean; version: number | undefined }[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [{ ...OWNER, country: "US" }, pebble],
            },
          }),
        getLegalTexts: () =>
          message(GetLegalTextsResponseSchema, {
            texts: ["teen-consent", "storage-consent", "teen-notice"].map((id) => ({
              id,
              version: 1,
              inForceSince: "2026-12-01",
              body: `# ${id}\n\nThe whole of ${id}.\n`,
              summary: `The gist of ${id}.`,
              summaryLanguage: "en",
            })),
          }),
        giveOwnConsent: () => {
          pebble = { ...pebble, consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE } };
          return message(GiveOwnConsentResponseSchema, { profile: pebble });
        },
        setWorkStorage: (body) => {
          const request = fromBinary(SetWorkStorageRequestSchema, body);
          sent.push({ enabled: request.enabled, version: request.text?.version });
          pebble = {
            ...pebble,
            workStorage: request.enabled,
            workStorageGiver: request.enabled ? ConsentGiver.LEARNER : ConsentGiver.UNSPECIFIED,
          };
          return message(SetWorkStorageResponseSchema, { profile: pebble });
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
    await screen.findByText("The gist of teen-consent.");
    await userEvent.click(screen.getByRole("button", { name: "I agree" }));
    // In place of the home: the storage, which now waits for Pebble's own word.
    await screen.findByRole("heading", { level: 1, name: "Keep your works on our server?" });
    await screen.findByText("The gist of storage-consent.");
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    expect(await screen.findByText("The whole of storage-consent.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByText("The gist of storage-consent.");
    await userEvent.click(screen.getByRole("button", { name: "Yes, keep them" }));
    // The home, with no text of theirs before it: the consent they have just read says the same.
    const keep = "Keep my works on the server";
    await screen.findByRole("button", { name: "Pebble, profile menu" });
    expect(screen.queryByRole("heading", { name: "For you" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Pebble, profile menu" }));
    expect(screen.getByRole("switch", { name: keep })).toBeChecked();
    await userEvent.click(screen.getByRole("switch", { name: keep }));
    await vi.waitFor(() => expect(screen.getByRole("switch", { name: keep })).not.toBeChecked());
    await userEvent.click(screen.getByRole("switch", { name: keep }));
    // A no from the menu leaves it off, a yes switches it on.
    await userEvent.click(await screen.findByRole("button", { name: "No, don’t keep them" }));
    await userEvent.click(await screen.findByRole("button", { name: "Pebble, profile menu" }));
    await userEvent.click(screen.getByRole("switch", { name: keep }));
    await screen.findByText("The gist of storage-consent.");
    await userEvent.click(screen.getByRole("button", { name: "Yes, keep them" }));
    await userEvent.click(await screen.findByRole("button", { name: "Pebble, profile menu" }));
    expect(screen.getByRole("switch", { name: keep })).toBeChecked();
    expect(sent).toEqual([
      { enabled: true, version: 1 },
      { enabled: false, version: undefined },
      { enabled: true, version: 1 },
    ]);
  });

  it("opens a child's profile on their own text, whose whole page closes back onto it", async () => {
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
              ],
            },
          }),
        getLegalTexts: () =>
          message(GetLegalTextsResponseSchema, {
            texts: [
              {
                id: "child-notice",
                version: 1,
                inForceSince: "2026-12-01",
                body: "# For you\n\nThe whole of it.\n",
                summary: "NovaTrail keeps your work.",
                summaryLanguage: "en",
              },
            ],
          }),
      },
      fakeSignIn("uid-1"),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await screen.findByText("NovaTrail keeps your work.");
    expect(screen.queryByRole("button", { name: "Comet, profile menu" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    expect(await screen.findByText("The whole of it.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.click(await screen.findByRole("button", { name: "Got it" }));
    expect(await screen.findByRole("button", { name: "Comet, profile menu" })).toBeVisible();
  });

  it("lets no teen agree while no version of teen-consent is in force", async () => {
    const service = fakeSignIn("uid-1");
    const given: unknown[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                {
                  profileId: "c3",
                  pseudonym: "Pebble",
                  ageCategory: "teen_13_15",
                  country: "US",
                  consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.OWN },
                },
              ],
            },
          }),
        getLegalTexts: () => message(GetLegalTextsResponseSchema, { texts: [] }),
        giveOwnConsent: (body) => {
          given.push(body);
          return message(GiveOwnConsentResponseSchema, {});
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
    expect(
      await screen.findByText("This copy of the app has no version of this text in force"),
    ).toBeVisible();
    const agree = screen.getByRole("button", { name: "I agree" });
    expect(agree).toHaveAttribute("aria-disabled", "true");
    agree.focus();
    await userEvent.keyboard("{Enter}");
    expect(given).toEqual([]);
    expect(screen.queryByRole("button", { name: "Read the whole text" })).toBeNull();
  });

  it("gives a shut profile's age again past the PIN, with the mark and the press's key, and a due one's from its page in Settings", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    const parent = { giver: ConsentGiver.PARENT, need: ConsentNeed.NONE };
    const comet = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      { ...comet, consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.AGE } },
      {
        profileId: "c2",
        pseudonym: "Juniper",
        ageCategory: "under_13",
        country: "US",
        consent: parent,
        ageCheckDue: true,
      },
    ];
    const sent: {
      profileId: string;
      key: string;
      age?: number;
      version?: number;
      stated: boolean;
    }[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        getLegalTexts: () => parentTexts(2),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
        restateAge: (body) => {
          const request = fromBinary(RestateAgeRequestSchema, body);
          sent.push({
            profileId: request.profileId,
            key: request.idempotencyKey,
            ...(request.ageYears === undefined ? {} : { age: request.ageYears }),
            ...(request.parentConsentText === undefined
              ? {}
              : { version: request.parentConsentText.version }),
            stated: request.parentStated,
          });
          // The first press meets a failure: the second repeats it with the same key.
          if (sent.length === 1) return refusal("failed_precondition", Cause.KEY_ALREADY_USED);
          const given = { ...comet, consent: parent };
          profiles = profiles.map((each) => (each.profileId === "c1" ? given : each));
          return message(RestateAgeResponseSchema, { profile: given });
        },
      },
      service,
    );
    const shut = await screen.findByRole("button", { name: "Comet" });
    expect(shut).toHaveAccessibleDescription("Age to give again · Opens with the PIN");
    expect(screen.getByRole("button", { name: "Juniper" })).toHaveAccessibleDescription(
      "Learner · age to give again",
    );
    await userEvent.click(shut);
    const pin = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    expect(pin.getByText("To give Comet’s age again")).toBeTruthy();
    await digits("2580", pin);
    await screen.findByRole("heading", { level: 1, name: "Age and country" });
    expect(screen.getByText("Comet’s age · 1 of 2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    // No age is kept, so none is chosen; the country is the profile's.
    await userEvent.click(screen.getByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "9" }),
    );
    expect(screen.getByRole("button", { name: "Country United States" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { level: 1, name: "A parent’s consent" });
    expect(screen.getByText("Comet’s age · 2 of 2")).toBeTruthy();
    await userEvent.click(
      await screen.findByRole("checkbox", {
        name: "I am Comet’s parent or legal guardian and I agree",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Comet" })).toHaveAccessibleDescription("Learner"),
    );
    expect(sent).toEqual([
      { profileId: "c1", key: sent[0]?.key, age: 9, version: 2, stated: true },
      { profileId: "c1", key: sent[0]?.key, age: 9, version: 2, stated: true },
    ]);
    // A profile only due opens; the adult gives its age from its page in Settings.
    await userEvent.click(screen.getByRole("button", { name: "Juniper" }));
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Juniper, profile menu" }));
    const menu = within(await screen.findByRole("dialog"));
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    await digits("2580", menu);
    await screen.findByRole("heading", { level: 1, name: "Profile: Juniper" });
    expect(
      screen.getByText(
        "A year has passed since the age was given: give it again. Only the age category is kept, never the age",
      ),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Age and country United States" }));
    await screen.findByRole("heading", { level: 1, name: "Age and country" });
    expect(screen.getByText("Juniper’s age · 1 of 2")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Profile: Juniper" })).toBeTruthy();
    expect(window.location.hash).toBe("#/adults/profile");
  });

  it("says why a child's age given with no mark leaves the profile closed, while no text in force takes one", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    const comet = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      { ...comet, consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.AGE } },
    ];
    const stated: boolean[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        getLegalTexts: () => parentTexts(1),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
        restateAge: (body) => {
          stated.push(fromBinary(RestateAgeRequestSchema, body).parentStated);
          const given = { ...comet, consent: { need: ConsentNeed.PARENT } };
          profiles = profiles.map((each) => (each.profileId === "c1" ? given : each));
          return message(RestateAgeResponseSchema, { profile: given });
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await digits("2580", within(await screen.findByRole("dialog", { name: "Enter your PIN" })));
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "9" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { level: 1, name: "A parent’s consent" });
    await userEvent.click(await screen.findByRole("button", { name: "Give the age" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Comet is below the age of digital consent in their country: their profile opens once a parent’s consent by your mark is in force",
    );
    expect(stated).toEqual([false]);
    // The steps stay till closed; the choice then shows the profile as api left it.
    expect(screen.getByText("Comet’s age · 2 of 2")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Comet" })).toHaveAccessibleDescription(
        "Waits for a grown-up’s consent · Opens with the PIN",
      ),
    );
  });

  it("lets a teen whose parent's consent stands withdraw it in place of their own, which deletes the profile", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      {
        profileId: "c3",
        pseudonym: "Pebble",
        ageCategory: "from_consent_to_18",
        country: "US",
        consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.OWN },
      },
    ];
    const withdrawn: string[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        getLegalTexts: () => teenTexts(2),
        withdrawOwnConsent: (body) => {
          const { profileId } = fromBinary(WithdrawOwnConsentRequestSchema, body);
          withdrawn.push(profileId);
          profiles = profiles.filter((each) => each.profileId !== profileId);
          return message(WithdrawOwnConsentResponseSchema, {});
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
    expect(
      await screen.findByText(
        "Pebble, until now a parent’s consent stood for you. At your age in the United States, you decide: read what NovaTrail keeps, and why, then agree or withdraw it",
      ),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Withdraw my consent" }));
    const question = within(
      await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
    );
    await userEvent.click(question.getByRole("button", { name: "Withdraw" }));
    await vi.waitFor(() => expect(withdrawn).toEqual(["c3"]));
    await screen.findByRole("heading", { name: "Who is learning?" });
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Pebble" })).toBeNull());
  });

  it("offers no withdrawal to a profile whose consent a parent gave", async () => {
    const service = fakeSignIn("uid-1");
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                {
                  profileId: "c1",
                  pseudonym: "Comet",
                  ageCategory: "under_13",
                  country: "US",
                  consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.NONE },
                },
              ],
            },
          }),
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await inMenu("Switch learner");
    expect(
      within(screen.getByRole("dialog")).queryByRole("button", { name: "Withdraw my consent" }),
    ).toBeNull();
  });

  /** A deactivation of noon on 17 December 2026, deleted a year after. */
  const OFF = {
    deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
    deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
  };
  const COMET = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
  /** Pebble, who agreed in their own profile. */
  const PEBBLE = {
    profileId: "c3",
    pseudonym: "Pebble",
    avatar: "star",
    ageCategory: "teen_13_15",
    country: "US",
    consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
  };

  it("opens a deactivated child's card past the PIN, a teen's of their own with none, and returns or deletes it", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      { ...COMET, deactivation: OFF },
      { ...PEBBLE, deactivation: OFF },
    ];
    const asked: string[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
        reactivateProfile: (body) => {
          const { profileId } = fromBinary(ReactivateProfileRequestSchema, body);
          asked.push(`on ${profileId}`);
          profiles = profiles.map((each) => (each.profileId === profileId ? COMET : each));
          return message(ReactivateProfileResponseSchema, { profile: COMET });
        },
        deleteProfile: (body) => {
          const { profileId } = fromBinary(DeleteProfileRequestSchema, body);
          asked.push(`delete ${profileId}`);
          profiles = profiles.filter((each) => each.profileId !== profileId);
          return message(DeleteProfileResponseSchema, {});
        },
      },
      service,
    );
    // Comet's card is muted and opens past the PIN: their window, its days, Reactivate.
    const comet = await screen.findByRole("button", { name: "Comet" });
    expect(comet).toHaveAccessibleDescription("Deactivated · Opens with the PIN");
    await userEvent.click(comet);
    const pin = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    expect(pin.getByText("To open Comet’s deactivated profile")).toBeTruthy();
    await digits("2580", pin);
    const card = within(
      await screen.findByRole("alertdialog", { name: "Comet’s profile is deactivated" }),
    );
    expect(
      card.getByText(
        "Since December 17, 2026, Comet doesn’t learn and the tutor is off. Nothing is lost. Unless you reactivate it, it is deleted on December 17, 2027",
      ),
    ).toBeTruthy();
    expect(card.getByRole("button", { name: "Export the profile" })).toBeTruthy();
    await userEvent.click(card.getByRole("button", { name: "Reactivate" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Comet" })).toHaveAccessibleDescription("Learner"),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    // Pebble agreed themselves: their window opens with no PIN, and a grown-up's way past it.
    const pebble = screen.getByRole("button", { name: "Pebble" });
    expect(pebble).toHaveAccessibleDescription("Deactivated");
    await userEvent.click(pebble);
    const own = within(
      await screen.findByRole("alertdialog", { name: "Pebble’s profile is deactivated" }),
    );
    // Its withdrawal asks first; Cancel goes back to the window.
    await userEvent.click(own.getByRole("button", { name: "Withdraw my consent" }));
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
      ).getByRole("button", { name: "Cancel" }),
    );
    const back = within(
      await screen.findByRole("alertdialog", { name: "Pebble’s profile is deactivated" }),
    );
    await userEvent.click(back.getByRole("button", { name: "A grown-up: reactivate or delete" }));
    await digits("2580", within(await screen.findByRole("dialog", { name: "Enter your PIN" })));
    const grown = within(
      await screen.findByRole("alertdialog", { name: "Pebble’s profile is deactivated" }),
    );
    await userEvent.click(grown.getByRole("button", { name: "Delete the profile" }));
    const signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Pebble" })).toBeNull());
    expect(asked).toEqual(["on c1", "delete c3"]);
    expect(service.calls.reauthenticate).toBe(1);
  });

  it("returns a learner to the choice when api finds their profile deactivated from another device, and erases nothing", async () => {
    const service = fakeSignIn("uid-1");
    const device = memoryDevice().device;
    let off = false;
    const account = () =>
      message(GetAccountResponseSchema, {
        account: {
          accountId: "account-1",
          pinSet: true,
          profiles: [{ ...OWNER, country: "US" }, off ? { ...COMET, deactivation: OFF } : COMET],
        },
      });
    // Once Comet is deactivated elsewhere, every request of their screens is refused.
    const refused = new Proxy<Record<string, Route>>(
      { getAccount: account },
      {
        get: (routes, method: string) =>
          routes[method] ??
          (off && !method.startsWith("device ")
            ? () => refusal("failed_precondition", Cause.DEACTIVATED)
            : undefined),
      },
    );
    renderApp(refused, service, device);
    await screen.findByRole("button", { name: "Comet" });
    await addProfile(device, "c1");
    off = true;
    await userEvent.click(screen.getByRole("button", { name: "Comet" }));
    // Back on the choice, Comet's card muted; their database still here.
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Comet" })).toHaveAccessibleDescription(
        "Deactivated · Opens with the PIN",
      ),
    );
    expect(screen.getByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
    const registry = await readRegistry(device);
    expect(registry?.databases.get(profileDatabase("c1"))?.erase).toBeFalsy();
    expect(registry?.databases.has(profileDatabase("c1"))).toBe(true);
  });

  it("leaves an account another tab deleted: signed out, and everything of it erased here", async () => {
    const service = fakeSignIn("uid-1");
    const device = memoryDevice().device;
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    onTestFinished(() => other.close());
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", profiles: [{ ...OWNER, country: "US" }, COMET] },
          }),
      },
      service,
      device,
    );
    await screen.findByRole("button", { name: "Comet" });
    await addProfile(device, "c1");
    other.postMessage(accountMessage("deleted"));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(service.calls.signOut).toBe(1);
    await vi.waitFor(async () =>
      expect((await readRegistry(device))?.databases.has(profileDatabase("c1"))).toBeFalsy(),
    );
  });

  it("keeps Settings open past the PIN when a child deactivates their own profile from it", async () => {
    const service = fakeSignIn("uid-1");
    let comet: MessageInitShape<typeof ProfileSchema> = COMET;
    let pins = 0;
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [{ ...OWNER, country: "US" }, comet],
            },
          }),
        verifyPin: () => {
          pins += 1;
          return message(VerifyPinResponseSchema, { check: { matches: true } });
        },
        deactivateProfile: () => {
          comet = { ...COMET, deactivation: OFF };
          return message(DeactivateProfileResponseSchema, { profile: comet });
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Comet, profile menu" }));
    const menu = within(await screen.findByRole("dialog"));
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    await digits("2580", menu);
    await userEvent.click(await screen.findByRole("button", { name: "Deactivate profile" }));
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Deactivate Comet’s profile?" }),
      ).getByRole("button", { name: "Deactivate" }),
    );
    await digits("2580", within(await screen.findByRole("dialog", { name: "Enter your PIN" })));
    // The session went to the choice; the section stays, on Comet's page of a deactivated profile.
    expect(await screen.findByText("Deactivated on December 17, 2026")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Enter your PIN" })).toBeNull();
    expect(pins).toBe(2);
    await userEvent.click(screen.getByRole("button", { name: "Close the settings" }));
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Comet" })).toHaveAccessibleDescription(
        "Deactivated · Opens with the PIN",
      ),
    );
  });

  it("opens a deactivated account on its own screen: a teen withdraws, a grown-up reactivates, and deletes it", async () => {
    const service = fakeSignIn("uid-1");
    const device = memoryDevice().device;
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    let profiles: Profiles = [{ ...OWNER, country: "US" }, COMET, PEBBLE];
    let deactivated = true;
    const asked: string[] = [];
    const heard: unknown[] = [];
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    other.onmessage = (event) => heard.push(event.data);
    onTestFinished(() => other.close());
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles,
              ...(deactivated ? { deactivation: OFF } : {}),
            },
          }),
        withdrawOwnConsent: (body) => {
          const { profileId } = fromBinary(WithdrawOwnConsentRequestSchema, body);
          asked.push(`withdraw ${profileId}`);
          profiles = profiles.filter((each) => each.profileId !== profileId);
          return message(WithdrawOwnConsentResponseSchema, {});
        },
        reactivateAccount: () => {
          asked.push("on");
          deactivated = false;
          return message(ReactivateAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          });
        },
        deleteAccount: () => {
          asked.push("delete");
          return message(DeleteAccountResponseSchema, {});
        },
      },
      service,
      device,
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "The account is deactivated" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Since December 17, 2026, no one learns in it and the tutor is off, on every device. Every profile and its data are kept. Unless you reactivate it, it is deleted on December 17, 2027",
      ),
    ).toBeTruthy();
    await addProfile(device, "c1");
    // No choice of the learner, and no way into Settings.
    expect(screen.queryByRole("button", { name: "Comet" })).toBeNull();
    window.location.hash = "#/adults";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    expect(
      screen.getByRole("heading", { level: 1, name: "The account is deactivated" }),
    ).toBeTruthy();
    // Pebble agreed themselves: they withdraw here, with no PIN.
    await userEvent.click(screen.getByRole("button", { name: "Withdraw Pebble’s consent" }));
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
      ).getByRole("button", { name: "Withdraw" }),
    );
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: "Withdraw Pebble’s consent" })).toBeNull(),
    );
    // Reactivate: a fresh sign-in, then the choice; the other tabs are told.
    await userEvent.click(screen.getByRole("button", { name: "Reactivate" }));
    const signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
    await vi.waitFor(() => expect(heard).toContainEqual(accountMessage()));
    expect((await readRegistry(device))?.databases.has(profileDatabase("c1"))).toBe(true);
    // Another tab deactivated it again: this one reads the account and shows its screen.
    deactivated = true;
    other.postMessage(accountMessage());
    expect(
      await screen.findByRole("heading", { level: 1, name: "The account is deactivated" }),
    ).toBeTruthy();
    // Its deletion: the question, a fresh sign-in, then signed out with the account erased here.
    await userEvent.click(screen.getByRole("button", { name: "Delete the account" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Delete the account?" })).getByRole(
        "button",
        { name: "Delete" },
      ),
    );
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Sign in again" })).getByRole(
        "button",
        { name: "Sign in with Google" },
      ),
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(asked).toEqual(["withdraw c3", "on", "delete"]);
    expect(service.calls.signOut).toBe(1);
    expect(heard).toContainEqual(accountMessage("deleted"));
    // The sign-in gave no token to end the link with Google by: the screen says that it may remain.
    expect(screen.getByRole("status")).toHaveTextContent(LINK_LEFT);
    await vi.waitFor(async () =>
      expect((await readRegistry(device))?.databases.has(profileDatabase("c1"))).toBeFalsy(),
    );
  });

  it("ends the link with Google past the account's deletion by the token of the fresh sign-in", async () => {
    const service = fakeSignIn("uid-1");
    service.again = { kind: "done", accessToken: "synthetic-access-token" };
    const google = vi
      .spyOn(window, "fetch")
      .mockImplementation(async () => new Response(null, { status: 200 }));
    const { asked } = renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              deactivation: OFF,
              profiles: [OWNER],
            },
          }),
        deleteAccount: () => {
          // Google is asked once api has deleted the account, never before.
          expect(google).not.toHaveBeenCalled();
          return message(DeleteAccountResponseSchema, {});
        },
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Delete the account" }));
    const question = within(await screen.findByRole("alertdialog"));
    await userEvent.click(question.getByRole("button", { name: /^Delete/ }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Sign in again" })).getByRole(
        "button",
        { name: "Sign in with Google" },
      ),
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(asked).toContain("DeleteAccount");
    expect(google).toHaveBeenCalledOnce();
    expect(screen.queryByText(LINK_LEFT)).toBeNull();
  });

  it("begins with a fresh sign-in whatever asks the PIN of an account that has a child and none", async () => {
    const service = fakeSignIn("uid-1");
    const reset: string[] = [];
    let pinSet = false;
    const { asked } = renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet,
              profiles: [
                { ...OWNER, country: "US" },
                { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
              ],
            },
          }),
        resetPin: (body) => {
          pinSet = true;
          reset.push(fromBinary(ResetPinRequestSchema, body).newPin);
          return message(ResetPinResponseSchema, {});
        },
      },
      service,
    );
    // The grown-up's own card: the words of the fresh sign-in, no pad of a PIN that is not there.
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    const signIn = await noPin();
    expect(screen.queryByRole("dialog", { name: "Enter your PIN" })).toBeNull();
    await userEvent.click(signIn.getByRole("button", { name: "Cancel" }));
    // A new learner too: were it to set the PIN, a child would.
    await userEvent.click(screen.getByRole("button", { name: /^Add a learner/ }));
    await userEvent.click((await noPin()).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Ёжик" }));
    await userEvent.click((await noPin()).getByRole("button", { name: "Sign in with Google" }));
    await firstPin();
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    expect(screen.getByRole("banner").textContent).toContain("Ёжик");
    expect(reset).toEqual(["2580"]);
    // The PIN was never set by the call that asks no fresh sign-in.
    expect(asked).not.toContain("SetPin");
    expect(asked).not.toContain("VerifyPin");
  });

  it("sets the PIN past a fresh sign-in before Settings from a child's profile and by its address", async () => {
    const service = fakeSignIn("uid-1");
    let fresh = false;
    const { asked } = renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              profiles: [
                { ...OWNER, country: "US" },
                { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
              ],
            },
          }),
        resetPin: () =>
          fresh
            ? message(ResetPinResponseSchema, {})
            : refusal("unauthenticated", Cause.FRESH_SIGN_IN_NEEDED),
      },
      service,
    );
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await userEvent.click(await screen.findByRole("button", { name: "Comet, profile menu" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Settings, behind the PIN",
      }),
    );
    // No Settings before it, and the way out leads home.
    let signIn = await noPin();
    expect(screen.queryByRole("navigation", { name: "Settings" })).toBeNull();
    await userEvent.click(signIn.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    window.location.hash = "#/adults";
    signIn = await noPin();
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await firstPin();
    // api found the sign-in too old: it is asked again, and Settings is still shut.
    signIn = await noPin();
    expect(screen.queryByRole("navigation", { name: "Settings" })).toBeNull();
    fresh = true;
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await firstPin();
    await settingsList();
    expect(asked).not.toContain("SetPin");
    window.location.hash = "#/home";
    await screen.findByRole("button", { name: "Comet, profile menu" });
  });

  it("closes the first PIN of Settings with nothing opened, and asks the sign-in again", async () => {
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              profiles: [
                { ...OWNER, country: "US" },
                { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" },
              ],
            },
          }),
      },
      fakeSignIn("uid-1"),
    );
    window.location.hash = "#/adults";
    const signIn = await noPin();
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" });
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    window.location.hash = "#/adults";
    await noPin();
    window.location.hash = "";
  });

  /** The fresh sign-in in the PIN's place, on an account with a child and no PIN. */
  async function noPin() {
    const window = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    expect(window.getByText(NO_PIN)).toBeTruthy();
    return window;
  }

  /** The first PIN of the account, twice. */
  async function firstPin() {
    await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" });
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("2580");
  }

  /** The fresh sign-in of a forgotten PIN, then the new PIN twice. */
  async function newPin() {
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Sign in again" })).getByRole(
        "button",
        { name: "Sign in with Google" },
      ),
    );
    await screen.findByRole("heading", { level: 1, name: "Set a new PIN" });
    await digits("1357");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("1357");
  }

  /** The PIN's sheet the choice asks, with the line of what it opens. */
  async function pinSheet(why: string) {
    const sheet = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
    expect(sheet.getByText(why)).toBeTruthy();
    return sheet;
  }

  it("closes each PIN of the choice with nothing opened, and gives a shut profile's age past a PIN forgotten", async () => {
    const service = fakeSignIn("uid-1");
    let fresh = false;
    const reset: string[] = [];
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                { ...COMET, consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.AGE } },
              ],
            },
          }),
        getLegalTexts: () => parentTexts(2),
        resetPin: (body) => {
          if (!fresh) {
            fresh = true;
            return refusal("unauthenticated", Cause.FRESH_SIGN_IN_NEEDED);
          }
          reset.push(fromBinary(ResetPinRequestSchema, body).newPin);
          return message(ResetPinResponseSchema, {});
        },
      },
      service,
    );
    // The owner's PIN and the age's, closed: the choice as it was.
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await pinSheet(
      "Your profile opens with the grown-ups’ PIN while children learn on this device",
    );
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Comet" }));
    await pinSheet("To give Comet’s age again");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Forgotten: the new PIN's screen closes back to the choice.
    await userEvent.click(screen.getByRole("button", { name: "Comet" }));
    await userEvent.click(
      (await pinSheet("To give Comet’s age again")).getByRole("button", {
        name: "Forgot the PIN? Sign in again",
      }),
    );
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Sign in again" })).getByRole(
        "button",
        { name: "Sign in with Google" },
      ),
    );
    await screen.findByRole("heading", { level: 1, name: "Set a new PIN" });
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByRole("heading", { level: 1, name: "Who is learning?" });
    // Again: api finds the sign-in too old, and asks it anew; then the age's steps open.
    await userEvent.click(screen.getByRole("button", { name: "Comet" }));
    await userEvent.click(
      (await pinSheet("To give Comet’s age again")).getByRole("button", {
        name: "Forgot the PIN? Sign in again",
      }),
    );
    await newPin();
    await newPin();
    await screen.findByRole("heading", { level: 1, name: "Age and country" });
    expect(reset).toEqual(["1357"]);
    expect(service.calls.reauthenticate).toBe(3);
    await userEvent.click(screen.getByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "9" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    // The whole text stands in the steps' place, and its close comes back to them.
    await userEvent.click(await screen.findByRole("button", { name: "Read the whole text" }));
    expect(await screen.findByText("The whole text.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByText("Comet’s age · 2 of 2")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByRole("heading", { level: 1, name: "Who is learning?" });
  }, 30_000);

  it("closes a deactivated teen's windows, opens their card past a PIN forgotten, and takes their withdrawal", async () => {
    const service = fakeSignIn("uid-1");
    type Profiles = MessageInitShape<typeof ProfileSchema>[];
    let profiles: Profiles = [
      { ...OWNER, country: "US" },
      { ...PEBBLE, deactivation: OFF },
    ];
    let withdrawals = 0;
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          }),
        resetPin: () => message(ResetPinResponseSchema, {}),
        withdrawOwnConsent: () => {
          withdrawals += 1;
          if (withdrawals === 1) return plain("internal", 500);
          profiles = profiles.filter((each) => each.profileId !== "c3");
          return message(WithdrawOwnConsentResponseSchema, {});
        },
      },
      service,
    );
    const own = async () => {
      await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
      return within(
        await screen.findByRole("alertdialog", { name: "Pebble’s profile is deactivated" }),
      );
    };
    const grownUp = async () => {
      await userEvent.click(
        (await own()).getByRole("button", { name: "A grown-up: reactivate or delete" }),
      );
      return pinSheet("To open Pebble’s deactivated profile");
    };
    // Its own window and the grown-up's PIN, each closed.
    await userEvent.click((await own()).getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await grownUp();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The PIN forgotten: the new one opens the card, whose Cancel closes it.
    await userEvent.click(
      (await grownUp()).getByRole("button", { name: "Forgot the PIN? Sign in again" }),
    );
    await newPin();
    const card = within(
      await screen.findByRole("alertdialog", { name: "Pebble’s profile is deactivated" }),
    );
    expect(card.getByRole("button", { name: "Reactivate" })).toBeTruthy();
    await userEvent.click(card.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    // The withdrawal: a failure said in the question, then the profile gone.
    await userEvent.click((await own()).getByRole("button", { name: "Withdraw my consent" }));
    const question = within(
      await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
    );
    await userEvent.click(question.getByRole("button", { name: "Withdraw" }));
    expect(await question.findByRole("alert")).toBeTruthy();
    await userEvent.click(question.getByRole("button", { name: "Withdraw" }));
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Pebble" })).toBeNull());
    expect(withdrawals).toBe(2);
  }, 30_000);

  it("adds a learner past a PIN forgotten, and asks the PIN when one was set meanwhile elsewhere", async () => {
    const service = fakeSignIn("uid-1");
    let pinSet = false;
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet, profiles: [{ ...OWNER, country: "US" }] },
          }),
        setPin: () => {
          pinSet = true;
          return refusal("failed_precondition", Cause.PIN_ALREADY_SET);
        },
        resetPin: () => message(ResetPinResponseSchema, {}),
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Add a learner" }));
    await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" });
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("2580");
    // Set on another device meanwhile: the steps give way to the PIN's sheet.
    const sheet = await pinSheet("To add a learner");
    await userEvent.click(sheet.getByRole("button", { name: "Forgot the PIN? Sign in again" }));
    await newPin();
    expect(await screen.findByRole("heading", { level: 1, name: "A new learner" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByRole("heading", { level: 1, name: "Who is learning?" });
  }, 30_000);

  it("adds from Settings past the PIN set meanwhile elsewhere, and its steps end once Settings is left", async () => {
    const service = fakeSignIn("uid-1");
    let pinSet = false;
    const checked: string[] = [];
    window.location.hash = "#/adults";
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet, profiles: [{ ...OWNER, country: "US" }] },
          }),
        getLegalTexts: () => parentTexts(2),
        setPin: () => {
          pinSet = true;
          return refusal("failed_precondition", Cause.PIN_ALREADY_SET);
        },
        verifyPin: (body) => {
          checked.push(fromBinary(VerifyPinRequestSchema, body).pin);
          return message(VerifyPinResponseSchema, { check: { matches: true } });
        },
      },
      service,
    );
    await page.viewport(1194, 834);
    const add = async () =>
      userEvent.click(within(await settingsList()).getByRole("button", { name: /^Add a learner/ }));
    await add();
    await screen.findByRole("heading", { level: 1, name: "Set a PIN for grown-ups" });
    await digits("2580");
    await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
    await digits("2580");
    // The PIN set elsewhere is asked over the section; closed, nothing opens.
    await pinSheet("To add a learner");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Asked at each adding while the account holds no child: the steps, closed with none made.
    await add();
    await digits("2580", await pinSheet("To add a learner"));
    await screen.findByRole("heading", { level: 1, name: "A new learner" });
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await settingsList();
    expect(window.location.hash).toBe("#/adults");
    await add();
    await digits("2580", await pinSheet("To add a learner"));
    await screen.findByRole("heading", { level: 1, name: "A new learner" });
    await userEvent.type(screen.getByRole("textbox", { name: "Pseudonym" }), "Comet");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "8" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    // The whole text, from Settings, comes back to the steps.
    await userEvent.click(await screen.findByRole("button", { name: "Read the whole text" }));
    expect(await screen.findByText("The whole text.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByRole("checkbox", {
      name: "I am Comet’s parent or legal guardian and I agree",
    });
    expect(checked).toEqual(["2580", "2580"]);
    // Settings left, the steps are over: back in it, its page, not the steps.
    window.location.hash = "#/home";
    await screen.findByRole("heading", { level: 1, name: "Who is learning?" });
    window.location.hash = "#/adults";
    await settingsList();
    expect(screen.queryByRole("heading", { level: 1, name: "A parent’s consent" })).toBeNull();
  }, 30_000);

  it("opens the owner's profile from the own key's page in Settings while the account holds no child", async () => {
    window.location.hash = "#/adults";
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: { accountId: "account-1", profiles: [{ ...OWNER, country: "US" }] },
          }),
        listOwnKeyProviders: () =>
          message(ListOwnKeyProvidersResponseSchema, {
            providers: [{ provider: "anthropic", name: "Anthropic" }],
          }),
      },
      fakeSignIn("uid-1"),
    );
    await page.viewport(1194, 834);
    await userEvent.click(within(await settingsList()).getByRole("button", { name: "Own AI key" }));
    await userEvent.click(await screen.findByRole("button", { name: "Open my profile" }));
    expect(await screen.findByLabelText("Key")).toBeTruthy();
  });

  it("ends the age's steps from Settings once Settings is left, and their whole text comes back to them", async () => {
    const service = fakeSignIn("uid-1");
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [
                { ...OWNER, country: "US" },
                {
                  ...COMET,
                  consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.NONE },
                  ageCheckDue: true,
                },
              ],
            },
          }),
        getLegalTexts: () => parentTexts(2),
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
      },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Comet, profile menu" }));
    const menu = within(await screen.findByRole("dialog"));
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    await digits("2580", menu);
    await userEvent.click(
      await screen.findByRole("button", { name: "Age and country United States" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Age Choose" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "9" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Read the whole text" }));
    expect(await screen.findByText("The whole text.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByText("Comet’s age · 2 of 2")).toBeTruthy();
    // Left by its address, the steps are over: Settings opens again on its PIN, then its page.
    window.location.hash = "#/home";
    await screen.findByRole("button", { name: "Comet, profile menu" });
    window.location.hash = "#/adults";
    await digits("2580", await pinSheet("To open Settings"));
    await settingsList();
    expect(screen.queryByText("Comet’s age · 2 of 2")).toBeNull();
  }, 30_000);

  it("signs out of a deactivated account, past questions closed and a return that failed", async () => {
    const service = fakeSignIn("uid-1");
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              pinSet: true,
              profiles: [{ ...OWNER, country: "US" }, PEBBLE],
              deactivation: OFF,
            },
          }),
        reactivateAccount: () => plain("internal", 500),
      },
      service,
    );
    await screen.findByRole("heading", { level: 1, name: "The account is deactivated" });
    await userEvent.click(screen.getByRole("button", { name: "Withdraw Pebble’s consent" }));
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
      ).getByRole("button", { name: "Cancel" }),
    );
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Delete the account" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Delete the account?" })).getByRole(
        "button",
        { name: "Cancel" },
      ),
    );
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Reactivate" }));
    const signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await signIn.findByRole("alert")).toBeTruthy();
    await userEvent.click(signIn.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(service.calls.signOut).toBe(1);
  });
});

describe("the section for adults", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("opens from Settings in the profile's menu, saves what changed, and the learner's screens take it", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    const updates: ReturnType<typeof fromBinary<typeof UpdateProfileRequestSchema>>[] = [];
    const heard: unknown[] = [];
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    other.onmessage = (event) => heard.push(event.data);
    renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        updateProfile: (body) => {
          updates.push(fromBinary(UpdateProfileRequestSchema, body));
          return message(UpdateProfileResponseSchema, {
            profile: { ...OWNER, hintMode: HintMode.QUESTIONS_ONLY, interfaceLanguage: "ru" },
          });
        },
      },
      service,
    );

    // From Settings, the section in the device's language, the learner's page beside its list.
    await toAdults();
    expect(await settingsList()).toBeTruthy();
    expect(window.location.hash).toBe("#/adults");
    expect(screen.getByRole("button", { name: "Language English" })).toBeTruthy();
    expect(await screen.findByRole("heading", { level: 1, name: "Profile: Ёжик" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Show where" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Questions only" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Saved" })).toBeTruthy();
    // Only what changed goes.
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({
      profileId: "p1",
      settings: { hintMode: HintMode.QUESTIONS_ONLY },
    });
    expect(updates[0]?.settings?.pseudonym).toBeUndefined();
    expect(updates[0]?.settings?.voicing).toBeUndefined();
    // The other tabs hear of it.
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    expect(profileOf(heard[0])).toMatchObject({
      profileId: "p1",
      hintMode: HintMode.QUESTIONS_ONLY,
    });
    expect(screen.getByRole("heading", { level: 1, name: "Profile: Ёжик" })).toBeTruthy();

    // The learner's screens take the language the profile came back with; the section stays.
    await userEvent.click(screen.getByRole("button", { name: "Close the settings" }));
    expect(await screen.findByRole("heading", { level: 1, name: ru["home.screen"] })).toBeTruthy();
    expect(document.documentElement.lang).toBe("ru");
    other.close();
  });

  it("takes what another tab saved, and keeps the attempt the sheet opens", async () => {
    const service = fakeSignIn("uid-1");
    const owner = { ...OWNER, openAttempt: { attemptId: "a1" } };
    const account = { accountId: "account-1", profiles: [owner] };
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }), ...ATTEMPT_ROUTES },
      service,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    // A third tab hears both messages when the app does: the task opens only after they came.
    const probe = new BroadcastChannel(PROFILES_CHANNEL);
    const came = new Promise<void>((resolve) => {
      let count = 0;
      probe.onmessage = () => {
        count += 1;
        if (count === 2) resolve();
      };
    });
    // Something that is no profile changes nothing.
    other.postMessage("ru");
    other.postMessage(
      profileMessage(
        create(ProfileSchema, {
          ...OWNER,
          hintMode: HintMode.QUESTIONS_ONLY,
          interfaceLanguage: "ru",
        }),
      ),
    );
    // Its language is the learner's screens' at once, off a screen of solving.
    expect(await screen.findByRole("heading", { level: 1, name: ru["home.screen"] })).toBeTruthy();
    await came;
    probe.close();
    // The open attempt GetAccount named stays: other settings make no other profile of it.
    window.location.hash = "#/task";
    expect(
      await screen.findByRole("heading", { level: 1, name: ru["paper.module-task"] }),
    ).toBeTruthy();
    other.close();
  });

  it("asks for the account again when api has the profile no longer, and the page goes with it", async () => {
    const service = fakeSignIn("uid-1");
    // The reads of the account after the refusal; the bell's of the frame give both profiles.
    let asked = 0;
    let refused = false;
    const owner = { ...OWNER, profileId: "p0", pseudonym: "Белка" };
    renderApp(
      {
        getAccount: () => {
          if (refused) asked += 1;
          const profiles = refused ? [OWNER] : [OWNER, { ...owner, owner: false }];
          return message(GetAccountResponseSchema, {
            account: { accountId: "account-1", pinSet: true, profiles },
          });
        },
        updateProfile: () => {
          refused = true;
          return refusal("failed_precondition", Cause.NO_PROFILE);
        },
        verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
      },
      service,
    );
    // The owner's card asks the PIN while the account holds a child: the child's opens at once, and
    // Settings from it asks the PIN.
    await page.viewport(1194, 834);
    await userEvent.click(await screen.findByRole("button", { name: "Белка" }));
    await userEvent.click(await screen.findByRole("button", { name: "Белка, profile menu" }));
    const menu = within(await screen.findByRole("dialog"));
    await userEvent.click(menu.getByRole("button", { name: "Settings, behind the PIN" }));
    await userEvent.keyboard("2580");
    await userEvent.click(await screen.findByRole("button", { name: /^Белка / }));
    expect(await screen.findByRole("heading", { level: 1, name: "Profile: Белка" })).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "Questions only" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(window.location.hash).toBe("#/adults"));
    expect(await screen.findByRole("button", { name: /^Ёжик / })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Белка / })).toBeNull();
    expect(asked).toBe(1);
  });

  it("goes to its first page from a profile's page with none chosen, and from a page it does not know", async () => {
    await page.viewport(1194, 834);
    window.location.hash = "#/adults/profile";
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp({ getAccount: () => message(GetAccountResponseSchema, { account }) }, service);
    expect(await settingsList()).toBeTruthy();
    expect(window.location.hash).toBe("#/adults");
    window.location.hash = "#/adults/nowhere";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/adults"));
    expect(await settingsList()).toBeTruthy();
  });
});

describe("the legal pages", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("open from the policy's sheet on the sign-in screen before signing in, read the policy with no token, and close home", async () => {
    const service = fakeSignIn(null);
    const read: string[] = [];
    const { asked } = renderApp(
      {
        getLegalTexts: (body) => {
          read.push(fromBinary(GetLegalTextsRequestSchema, body).interfaceLanguage);
          return texts("en");
        },
      },
      service,
    );
    // The card's foot opens the policy's sheet over the screen, as the mockup's.
    await userEvent.click(
      await screen.findByRole("button", { name: "Privacy and legal information" }),
    );
    const sheet = within(await screen.findByRole("dialog", { name: "Privacy Policy" }));
    expect(await sheet.findByText("We keep little.")).toBeVisible();
    expect(window.location.hash).not.toBe("#/legal");
    await userEvent.click(sheet.getByRole("button", { name: "Read the full text" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Privacy Policy" })).toBeTruthy();
    expect(await screen.findByText("We keep little.")).toBeTruthy();
    expect(window.location.hash).toBe("#/legal/privacy-policy");
    expect(read).toEqual(["en", "en"]);
    expect(asked).toEqual(["GetLegalTexts", "GetLegalTexts"]);
    await userEvent.click(screen.getByRole("button", { name: "Back to the list" }));
    expect(window.location.hash).toBe("#/legal");
    await userEvent.click(await screen.findByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(window.location.hash).toBe("#/home");
  });

  it("are no rows of Settings, but its quiet link Privacy leads to them and back", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp({ getAccount: () => message(GetAccountResponseSchema, { account }) }, service);
    await toAdults();
    expect(await settingsList()).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Privacy and legal information" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Accessibility" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Privacy" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Privacy and legal information" }),
    ).toBeTruthy();
    expect(window.location.hash).toBe("#/legal");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await settingsList()).toBeTruthy();
    expect(window.location.hash).toBe("#/adults");
  });

  it("open from the adult's Help on Home, and close back home", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp({ getAccount: () => message(GetAccountResponseSchema, { account }) }, service);
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await userEvent.click(await screen.findByRole("button", { name: /, profile menu$/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Help" }));
    await userEvent.click(await screen.findByRole("button", { name: "Accessibility" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Accessibility" })).toBeTruthy();
    expect(window.location.hash).toBe("#/legal/accessibility");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
  });

  it("tell of a next version neither on the choice of the learner nor in the section", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [{ ...OWNER, workStorage: true }] };
    renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }), getLegalTexts: withNext },
      service,
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    await toAdults();
    expect(await settingsList()).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "New versions of the texts" })).toBeNull();
    window.location.hash = "#/legal/privacy-policy/next";
    expect(
      await screen.findByRole("heading", { level: 1, name: "Privacy Policy: the next version" }),
    ).toBeTruthy();
    expect(await screen.findByText("Version 3 in short.")).toBeTruthy();
  });
});

describe("the own key", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("goes with the owner profile's requests once connected, and leaves memory on Switch learner", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    const checked: ReturnType<typeof fromBinary<typeof CheckOwnKeyRequestSchema>>[] = [];
    const chosen: ReturnType<typeof fromBinary<typeof ChooseNextRequestSchema>>[] = [];
    const heard: unknown[] = [];
    const other = new BroadcastChannel(OWN_KEY_CHANNEL);
    other.onmessage = (event) => heard.push(event.data);
    renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        listOwnKeyProviders: () =>
          message(ListOwnKeyProvidersResponseSchema, {
            providers: [{ provider: "anthropic", name: "Anthropic" }],
          }),
        checkOwnKey: (body) => {
          checked.push(fromBinary(CheckOwnKeyRequestSchema, body));
          return message(CheckOwnKeyResponseSchema, { check: OwnKeyCheck.ACCEPTED });
        },
        chooseNext: (body) => {
          chosen.push(fromBinary(ChooseNextRequestSchema, body));
          return message(ChooseNextResponseSchema, { choice: { kind: ChoiceKind.NOTHING } });
        },
        ...moduleRoutes(),
      },
      service,
    );
    // From Settings, the owner profile chosen, which holds the key.
    await toAdults();
    await userEvent.click(await screen.findByRole("button", { name: "Own AI key" }));
    // A synthetic key: no provider issued it.
    await userEvent.fill(await screen.findByLabelText("Key"), "sk-ant-synthetic-0000-a1b2");
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(await screen.findByText("Key ending in a1b2")).toBeTruthy();
    expect(checked[0]).toMatchObject({ profileId: "p1", ownKey: { provider: "anthropic" } });
    await vi.waitFor(() => expect(heard).toEqual([{ profileId: "p1" }]));
    await userEvent.click(screen.getByRole("button", { name: "Close the settings" }));
    await userEvent.click(await screen.findByRole("button", SOLVE_LESSONS));
    await vi.waitFor(() => expect(chosen).toHaveLength(1));
    expect(chosen[0]?.ownKeyProvider).toBe("anthropic");
    // Switch learner closes the owner profile: the key, not kept here, is gone.
    await userEvent.click(await inMenu("Switch learner"));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await userEvent.click(await screen.findByRole("button", SOLVE_LESSONS));
    await vi.waitFor(() => expect(chosen).toHaveLength(2));
    expect(chosen[1]?.ownKeyProvider).toBe("");
    other.close();
  });
});

describe("the page This device in the section", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("lifts its warning of loss once the storage on the server is on and nothing here is unsent", async () => {
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    const switched: ReturnType<typeof fromBinary<typeof SetWorkStorageRequestSchema>>[] = [];
    const heard: unknown[] = [];
    const other = new BroadcastChannel(PROFILES_CHANNEL);
    other.onmessage = (event) => heard.push(event.data);
    renderApp(
      {
        getAccount: () => message(GetAccountResponseSchema, { account }),
        getLegalTexts: () =>
          message(GetLegalTextsResponseSchema, {
            texts: [
              {
                id: "storage-consent",
                version: 1,
                body: "# Keeping works on our server\n\nText.\n",
                summary: "Works kept.",
                summaryLanguage: "en",
              },
            ],
          }),
        setWorkStorage: (body) => {
          switched.push(fromBinary(SetWorkStorageRequestSchema, body));
          return message(SetWorkStorageResponseSchema, {
            profile: { ...OWNER, workStorage: true },
          });
        },
      },
      service,
    );
    await toAdults();
    await userEvent.click(await screen.findByRole("button", { name: /^Ёжик / }));
    await userEvent.click(await screen.findByRole("switch", { name: "Keep works on the server" }));
    await userEvent.click(
      await screen.findByRole("checkbox", { name: /^I give my explicit consent/ }),
    );
    const on = screen.getByRole("button", { name: "Switch it on" });
    await vi.waitFor(() => expect(on).toBeEnabled());
    await userEvent.click(on);
    expect(
      await screen.findByRole("switch", { name: "Keep works on the server", checked: true }),
    ).toBeTruthy();
    expect(switched).toHaveLength(1);
    expect(switched[0]).toMatchObject({
      profileId: "p1",
      enabled: true,
      text: { id: "storage-consent", version: 1 },
    });
    // The other tabs hear of it, as of any profile api changed.
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    expect(profileOf(heard[0])).toMatchObject({ profileId: "p1", workStorage: true });
    await userEvent.click(await screen.findByRole("button", { name: "This device" }));
    expect(await screen.findByRole("heading", { level: 1, name: "This device" })).toBeTruthy();
    // The device keeps no work of the profile that the server lacks: once read, no warning.
    expect(await screen.findByText("Nothing of this profile is kept on this device")).toBeTruthy();
    expect(
      screen.queryByText(
        "Its work is on this device alone: if the site's data is erased, the work is lost",
      ),
    ).toBeNull();
    other.close();
  });

  it("erases everything on this device: the account's data, the device's language, the session", async () => {
    const { device, backend } = memoryDevice();
    await writeLanguage(device, "en");
    const service = fakeSignIn("uid-1");
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }) },
      service,
      device,
    );
    await toAdults();
    await userEvent.click(await screen.findByRole("button", { name: "This device" }));
    expect(await screen.findByRole("heading", { level: 1, name: "This device" })).toBeTruthy();
    expect(window.location.hash).toBe("#/adults/device");
    await userEvent.click(screen.getByRole("button", { name: "Erase everything on this device" }));
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(service.calls.signOut).toBe(1);
    expect(await readRegistry(device)).toBeUndefined();
    expect(backend.databases.has(SETTINGS)).toBe(false);
    expect(window.location.hash).toBe("#/home");
  });

  it("holds the account on a failure screen while another tab holds what another account left", async () => {
    const { device, backend } = memoryDevice();
    await setAccount(device, "account-0");
    await addProfile(device, "old");
    backend.blocked.add(profileDatabase("old"));
    const account = { accountId: "account-1", profiles: [OWNER] };
    renderApp(
      { getAccount: () => message(GetAccountResponseSchema, { account }) },
      fakeSignIn("uid-1"),
      device,
    );
    const held = await screen.findByRole("heading", {
      level: 1,
      name: "Another account's data on this device can't be erased yet. Close the app's other tabs and try again",
    });
    // A failure screen's card, its Try again the primary button.
    expect(held.closest("main")).toHaveClass("nt-failure");
    const retry = screen.getByRole("button", { name: "Try again" });
    expect(retry).toHaveClass("nt-main");
    backend.blocked.clear();
    await userEvent.click(retry);
    expect(await screen.findByRole("heading", { level: 1, name: "Who is learning?" })).toBeTruthy();
  });
});

describe("the license of a module", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  const LICENSE = "Apache License\nVersion 2.0, January 2004\n";
  const routes = (profile: object) => ({
    getAccount: () =>
      message(GetAccountResponseSchema, {
        account: { accountId: "account-1", profiles: [profile] },
      }),
    listConnectedModules: () =>
      message(ListConnectedModulesResponseSchema, {
        modules: [{ moduleId: "example/choices", packageDigest: D1 }],
      }),
    getManifest: ATTEMPT_ROUTES.getManifest as Route,
    "device LICENSE": () => new Response(LICENSE),
  });

  it("opens by its address in the device's language while a learner is chosen, and closes home", async () => {
    const service = fakeSignIn("uid-1");
    const { asked } = renderApp(routes(OWNER), service, memoryDevice().device, ["ru"]);
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    // A card of Subjects names the license among its facts, with no button of the page.
    await userEvent.click(await screen.findByRole("link", { name: "Предметы" }));
    const card = within(await screen.findByRole("article", { name: "Choices" }));
    expect(card.queryByRole("button", { name: "Лицензия" })).toBeNull();
    window.location.hash = `#/license/${encodeURIComponent(D1)}`;
    expect(
      await screen.findByRole("heading", { level: 1, name: "Лицензия и уведомления модуля" }),
    ).toBeTruthy();
    expect(document.documentElement.lang).toBe("ru");
    await vi.waitFor(() => expect(document.querySelector("pre")?.textContent).toBe(LICENSE));
    expect(await screen.findByText("Файла NOTICE у модуля нет")).toBeTruthy();
    expect(asked).toContain("device LICENSE");
    expect(asked).toContain("device NOTICE");
    await userEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Главная" })).toBeTruthy();
  });

  it("opens from the module's page by its name in Information, and closes back to that page", async () => {
    renderApp(routes(OWNER), fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await screen.findByRole("heading", { level: 1, name: "Home" });
    window.location.hash = `#/subjects/${encodeURIComponent("example/choices")}`;
    const info = within(await screen.findByRole("region", { name: "Information" }));
    await userEvent.click(info.getByRole("button", { name: "Apache-2.0" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: en["license.title"] }),
    ).toBeTruthy();
    expect(window.location.hash).toBe(`#/license/${encodeURIComponent(D1)}`);
    await vi.waitFor(() => expect(document.querySelector("pre")?.textContent).toBe(LICENSE));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("region", { name: "Information" })).toBeTruthy();
    expect(window.location.hash).toBe(`#/subjects/${encodeURIComponent("example/choices")}`);
  });
});

describe("the page on the AI tutor", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  const routes = (profile: object) => ({
    getAccount: () =>
      message(GetAccountResponseSchema, {
        account: { accountId: "account-1", profiles: [profile] },
      }),
    listConnectedModules: () => message(ListConnectedModulesResponseSchema, { modules: [] }),
  });

  it("opens by its address in the device's language, closes home, and shows before signing in", async () => {
    const service = fakeSignIn("uid-1");
    renderApp(routes(OWNER), service);
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await screen.findByRole("heading", { level: 1, name: "Home" });
    window.location.hash = "#/tutor";
    expect(
      await screen.findByRole("heading", { level: 1, name: "How to use the AI tutor safely" }),
    ).toBeTruthy();
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
    expect(document.querySelector("a")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    // Signed out, the page shows by its address in the device's language; a part it does not know
    // goes to the page itself.
    service.set(null);
    window.location.hash = "#/home";
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    window.location.hash = "#/tutor/more";
    expect(
      await screen.findByRole("heading", { level: 1, name: "How to use the AI tutor safely" }),
    ).toBeTruthy();
    expect(window.location.hash).toBe("#/tutor");
    expect(screen.getByText(/in a child's profile behind the PIN/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/emergency/);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
  });
});

describe("the page on the AI tutor and who runs this copy", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("leads to who runs this copy where it names the operator, and back to itself", async () => {
    const service = fakeSignIn("uid-1");
    renderApp(
      {
        getAccount: () =>
          message(GetAccountResponseSchema, {
            account: {
              accountId: "account-1",
              profiles: [OWNER],
            },
          }),
        listConnectedModules: () => message(ListConnectedModulesResponseSchema, { modules: [] }),
        getLegalTexts: withNext,
      },
      service,
      memoryDevice().device,
      ["ru"],
    );
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await screen.findByRole("heading", { level: 1, name: "Главная" });
    window.location.hash = "#/tutor";
    await userEvent.click(await screen.findByRole("button", { name: "Кто ведёт приложение" }));
    expect(window.location.hash).toBe("#/legal/operator");
    expect(
      await screen.findByRole("heading", { level: 1, name: ru["legal.operator"] }),
    ).toBeTruthy();
    expect(await screen.findByText("The operator of version 2.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: ru["common.close"] }));
    expect(window.location.hash).toBe("#/tutor");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Как безопасно пользоваться ИИ-наставником",
      }),
    ).toBeTruthy();
  });

  it("closes who runs this copy back to the page on the AI tutor before signing in too", async () => {
    renderApp({ getLegalTexts: withNext }, fakeSignIn());
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    window.location.hash = "#/tutor";
    await userEvent.click(await screen.findByRole("button", { name: "Who runs the app" }));
    expect(await screen.findByText("The operator of version 2.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(window.location.hash).toBe("#/tutor");
    expect(
      await screen.findByRole("heading", { level: 1, name: "How to use the AI tutor safely" }),
    ).toBeTruthy();
  });
});

describe("the legal texts asked anew", () => {
  beforeEach(() => {
    window.location.hash = "";
  });
  type Shape = Exclude<MessageInitShape<typeof ProfileSchema>, Profile>;
  const BOTH = [ConsentScope.PAGE_PHOTOS, ConsentScope.OWN_QUESTIONS];
  const asked = (giver: ConsentGiver, id: string) => ({
    giver,
    need: ConsentNeed.NONE,
    text: { id, version: 2 },
    renewalDue: true,
    closed: BOTH,
  });
  const given = (giver: ConsentGiver, id: string) => ({
    giver,
    need: ConsentNeed.NONE,
    text: { id, version: 3 },
  });

  /** An account as api keeps it, with the texts asked anew, and what was sent to it. */
  function world({ terms = true, teen = true } = {}) {
    const sent: unknown[] = [];
    const state = {
      textsToAccept: terms
        ? [
            { id: "privacy-policy", version: 7 },
            { id: "terms-of-use", version: 3 },
          ]
        : [],
      profiles: [
        { ...OWNER, country: "US" },
        {
          profileId: "c1",
          pseudonym: "Comet",
          ageCategory: "under_13",
          country: "US",
          consent: asked(ConsentGiver.PARENT, "parent-consent"),
        },
        ...(teen
          ? [
              {
                profileId: "c3",
                pseudonym: "Pebble",
                ageCategory: "from_consent_to_18",
                country: "US",
                consent: asked(ConsentGiver.LEARNER, "teen-consent"),
              },
            ]
          : []),
      ] as Shape[],
    };
    const account = () => ({
      accountId: "account-1",
      pinSet: true,
      profiles: state.profiles,
      textsToAccept: state.textsToAccept,
      acceptedTexts: [
        { id: "privacy-policy", version: 6 },
        { id: "terms-of-use", version: 2 },
      ],
    });
    const change = (profileId: string, more: Shape): Shape => {
      state.profiles = state.profiles.map((each) =>
        each.profileId === profileId ? { ...each, ...more } : each,
      );
      return state.profiles.find((each) => each.profileId === profileId) ?? {};
    };
    const routes: Record<string, Route> = {
      getAccount: () => message(GetAccountResponseSchema, { account: account() }),
      verifyPin: () => message(VerifyPinResponseSchema, { check: { matches: true } }),
      getLegalTexts: () =>
        message(GetLegalTextsResponseSchema, {
          texts: ["privacy-policy", "terms-of-use", "parent-consent", "teen-consent"].map((id) => ({
            id,
            version: id === "privacy-policy" ? 7 : 3,
            inForceSince: "2026-12-24",
            body: `# ${id}\n\nThe whole of ${id}.\n`,
            summary: `The gist of ${id}.`,
            summaryLanguage: "en",
            news: [
              {
                version: id === "privacy-policy" ? 7 : 3,
                title: `Photos of pages (${id})`,
                text: "A photo goes to an AI.",
              },
            ],
          })),
        }),
      acceptTexts: (body) => {
        const { acceptedTexts } = fromBinary(AcceptTextsRequestSchema, body);
        sent.push(acceptedTexts.map(({ id, version }) => `${id} ${version}`));
        state.textsToAccept = [];
        return message(AcceptTextsResponseSchema, { account: account() });
      },
      renewChildConsent: (body) => {
        const { profileId, answer, text } = fromBinary(RenewChildConsentRequestSchema, body);
        sent.push([profileId, answer, text?.version]);
        const yes = answer === RenewalAnswer.CONSENTED;
        const before = asked(ConsentGiver.PARENT, "parent-consent");
        const profile = change(profileId, {
          consent: yes
            ? given(ConsentGiver.PARENT, "parent-consent")
            : { ...before, renewalRefused: true },
          ...(yes
            ? { deactivation: undefined }
            : {
                deactivation: {
                  deactivatedAt: timestampFromDate(new Date("2026-12-24T10:00:00Z")),
                  deletionDue: timestampFromDate(new Date("2027-12-24T10:00:00Z")),
                },
              }),
        } as Shape);
        return message(RenewChildConsentResponseSchema, { profile });
      },
      giveOwnConsent: (body) => {
        const { profileId, text } = fromBinary(GiveOwnConsentRequestSchema, body);
        sent.push([profileId, "own", text?.version]);
        return message(GiveOwnConsentResponseSchema, {
          profile: change(profileId, { consent: given(ConsentGiver.LEARNER, "teen-consent") }),
        });
      },
      withdrawOwnConsent: (body) => {
        const { profileId } = fromBinary(WithdrawOwnConsentRequestSchema, body);
        sent.push([profileId, "withdrawn"]);
        state.profiles = state.profiles.filter((each) => each.profileId !== profileId);
        return message(WithdrawOwnConsentResponseSchema, {});
      },
    };
    return { routes, sent, state };
  }
  async function pin() {
    const dialog = await screen.findByRole("dialog", { name: "Enter your PIN" });
    for (const digit of "2580") {
      await userEvent.click(within(dialog).getByRole("button", { name: digit }));
    }
  }
  const answer = async (name: string) => {
    await userEvent.click(await screen.findByRole("radio", { name }));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  };

  it("opens the owner's profile on the terms, then on each child's consent, and says so on the card", async () => {
    const { routes, sent } = world();
    renderApp(routes, fakeSignIn("uid-1"));
    const card = await screen.findByRole("button", { name: "Ёжик" });
    expect(card).toHaveAccessibleDescription(/^New terms to read/);
    await userEvent.click(card);
    await pin();
    await screen.findByRole("heading", { level: 1, name: "New terms and privacy policy" });
    expect(screen.getByText("1 of 2")).toBeTruthy();
    expect(await screen.findByText("Photos of pages (terms-of-use).")).toBeTruthy();
    // No answer is chosen, and Continue is shut.
    expect(screen.getByRole("button", { name: "Continue" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    // The whole of a text, and back.
    await userEvent.click(screen.getByRole("button", { name: "Terms of Use" }));
    expect(await screen.findByText("The whole of terms-of-use.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    // Not now: the owner's profile stays shut, back to the choice.
    await userEvent.click(await screen.findByRole("button", { name: "Not now" }));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await pin();
    await answer("I accept the terms of use and the privacy policy");
    // The child next: what a no does is said before the answer.
    await screen.findByRole("heading", { level: 1, name: "Comet: your consent again" });
    expect(screen.getByText("2 of 2")).toBeTruthy();
    expect(
      screen.getByText(
        "After a no Comet can’t learn. We keep everything for 12 months, then delete it. A yes within that time brings the profile back",
      ),
    ).toBeTruthy();
    await answer("I am Comet’s parent or legal guardian and I agree");
    // Every question answered: the owner's own screens.
    await screen.findByRole("button", { name: /, profile menu$/ });
    expect(sent).toEqual([
      ["privacy-policy 7", "terms-of-use 3"],
      ["c1", RenewalAnswer.CONSENTED, 3],
    ]);
  });

  it("offers the ways out of the account to an owner who does not accept", async () => {
    const { routes, sent } = world();
    renderApp(routes, fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await pin();
    await answer("I don’t accept");
    const out = within(
      await screen.findByRole("alertdialog", { name: "You don’t accept the new terms" }),
    );
    for (const name of ["Export the account", "Deactivate account", "Delete account"]) {
      expect(out.getByRole("button", { name })).toBeTruthy();
    }
    await userEvent.click(out.getByRole("button", { name: "Deactivate account" }));
    const question = within(await screen.findByRole("alertdialog"));
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "You don’t accept the new terms" }),
      ).getByRole("button", { name: "Cancel" }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "New terms and privacy policy" }),
    ).toBeTruthy();
    expect(sent).toEqual([]);
  });

  it("lets a child learn on without photos, and leads a grown-up from there to the answer and back", async () => {
    const { routes, sent } = world({ terms: false });
    renderApp({ ...moduleRoutes(), ...routes }, fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Comet" }));
    expect(await screen.findByText("Photos open when your grown-up says yes")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open camera" })).toBeNull();
    // The camera's address leads home too.
    window.location.hash = "#/paper";
    await vi.waitFor(() => expect(window.location.hash).toBe("#/home"));
    await userEvent.click(await screen.findByRole("button", { name: "Ask a grown-up" }));
    const ask = within(
      await screen.findByRole("alertdialog", { name: "Your grown-up says yes first" }),
    );
    await userEvent.click(ask.getByRole("button", { name: "I’m the grown-up: answer" }));
    await pin();
    await screen.findByRole("heading", { level: 1, name: "Comet: your consent again" });
    await answer("I am Comet’s parent or legal guardian and I agree");
    // Back on the child's Home, the camera open.
    expect(await screen.findByRole("button", { name: "Open camera" })).toBeTruthy();
    expect(sent).toEqual([["c1", RenewalAnswer.CONSENTED, 3]]);
  });

  it("pauses the profile on a parent's no, and returns it by a yes alone", async () => {
    const { routes, sent } = world({ terms: false });
    renderApp({ ...moduleRoutes(), ...routes }, fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await pin();
    await answer("No: pause Comet’s profile");
    await inMenu("Switch learner").then((button) => userEvent.click(button));
    const paused = await screen.findByRole("button", { name: "Comet" });
    expect(paused).toHaveAccessibleDescription(/^Deactivated/);
    // Nothing is left to ask: the card of the owner says so no more.
    expect(screen.getByRole("button", { name: "Ёжик" })).toHaveAccessibleDescription(
      /^You · grown-up/,
    );
    await userEvent.click(paused);
    await pin();
    const off = within(await screen.findByRole("alertdialog"));
    expect(off.getByText(/you did not agree to the new consent/)).toBeTruthy();
    expect(off.queryByRole("button", { name: "Reactivate" })).toBeNull();
    await userEvent.click(off.getByRole("button", { name: "Read and answer" }));
    await answer("I am Comet’s parent or legal guardian and I agree");
    expect(await screen.findByRole("button", { name: "Comet" })).toHaveAccessibleDescription(
      "Learner",
    );
    expect(sent).toEqual([
      ["c1", RenewalAnswer.REFUSED, 3],
      ["c1", RenewalAnswer.CONSENTED, 3],
    ]);
  });

  it("puts a child's question off for one opening, and shows it on the child's page in Settings", async () => {
    const { routes } = world({ terms: false, teen: false });
    renderApp({ ...moduleRoutes(), ...routes }, fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Ёжик" }));
    await pin();
    await userEvent.click(await screen.findByRole("button", { name: "Not now" }));
    await grownUps();
    // The section opened asks again: it is another opening of the owner's screens.
    if (screen.queryByRole("button", { name: "Not now" }) !== null) {
      await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    }
    await userEvent.click(within(await settingsList()).getByRole("button", { name: /^Comet/ }));
    await userEvent.click(
      await screen.findByRole("button", { name: /^Photos of pages and own questions/ }),
    );
    await screen.findByRole("heading", { level: 1, name: "Comet: your consent again" });
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(
      await screen.findByRole("button", { name: /^Photos of pages and own questions/ }),
    ).toBeTruthy();
  });

  it("asks a teen in their own profile: Not now learns on without, a yes opens it, a no is the withdrawal", async () => {
    const { routes, sent } = world({ terms: false });
    renderApp({ ...moduleRoutes(), ...routes }, fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
    await screen.findByRole("heading", { level: 1, name: "Your consent again" });
    expect(await screen.findByText("Photos of pages (teen-consent).")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(await screen.findByText("Photos open when you say yes")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Read and answer" }));
    // A no asks once more, and Cancel keeps everything.
    await answer("No: delete my profile");
    const question = within(
      await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
    );
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    expect(sent).toEqual([]);
    await answer("I agree");
    expect(await screen.findByRole("button", { name: "Open camera" })).toBeTruthy();
    expect(sent).toEqual([["c3", "own", 3]]);
  });

  it("deletes a teen's profile when their no is confirmed", async () => {
    const { routes, sent } = world({ terms: false });
    renderApp({ ...moduleRoutes(), ...routes }, fakeSignIn("uid-1"));
    await userEvent.click(await screen.findByRole("button", { name: "Pebble" }));
    await answer("No: delete my profile");
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
      ).getByRole("button", { name: "Withdraw" }),
    );
    await screen.findByRole("button", { name: "Comet" });
    expect(screen.queryByRole("button", { name: "Pebble" })).toBeNull();
    expect(sent).toEqual([["c3", "withdrawn"]]);
  });
});
