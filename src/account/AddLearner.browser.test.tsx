// The steps of adding a learner against api on connect-es's router, past what the gate's tests
// walk: a consent left with no profile taken back on Close, a PIN set meanwhile elsewhere, a
// country api does not take, and a text that changed under the mark.
import {
  type Account,
  AccountSchema,
  AccountService,
  type CancelChildConsentRequest,
  ConsentNeed,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { type AddFlow, AddLearner, newFlow } from "./AddLearner.tsx";

afterEach(cleanup);

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

/** The texts in force: parent-consent of this version, as the step reads it. */
function texts(version: () => number) {
  return {
    getLegalTexts: () => ({
      texts: [
        {
          id: "parent-consent",
          version: version(),
          inForceSince: "2026-12-17",
          body: "# A parent's consent\n",
          summary: `The gist, version ${version()}.`,
          summaryLanguage: "en",
        },
      ],
    }),
  };
}

/** Comet, 8, from the US, at the step of the mark. */
function atConsent(): AddFlow {
  const flow = newFlow(true, "US", "en");
  return {
    ...flow,
    step: "consent",
    swept: true,
    draft: { ...flow.draft, pseudonym: "Comet", avatar: "rocket", age: 8 },
  };
}

function steps(
  routes: (router: ConnectRouter) => void,
  flow: AddFlow | undefined,
  account: Account = create(AccountSchema, { pinSet: true }),
) {
  const on = {
    onPinSet: vi.fn(),
    onPinElsewhere: vi.fn(),
    onChanged: vi.fn(async () => {}),
    onClose: vi.fn(),
    onWhole: vi.fn(),
  };
  render(
    inLanguage(
      <ApiProvider value={routedApi(routes)}>
        <AddLearner held={{ current: flow }} account={account} country="US" {...on} />
      </ApiProvider>,
    ),
  );
  return on;
}

const MARK = "I am Comet’s parent or legal guardian and I agree";

describe("adding a learner", () => {
  it("ends with the profile it made: at once, or a teen's after Done", async () => {
    for (const teen of [false, true]) {
      const on = steps((router) => {
        router.service(
          LegalService,
          texts(() => 2),
        );
        router.service(AccountService, {
          requestChildConsent: () => ({ consent: { consentId: "k1" } }),
          createChildProfile: () => ({
            profile: {
              profileId: "c1",
              pseudonym: "Comet",
              country: "US",
              ...(teen ? { consent: { need: ConsentNeed.OWN } } : {}),
            },
          }),
        });
      }, atConsent());
      await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
      await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
      if (teen) {
        await userEvent.click(await screen.findByRole("button", { name: "Done" }));
      }
      await vi.waitFor(() => expect(on.onClose).toHaveBeenCalledWith("c1"));
      cleanup();
    }
  });

  it("takes back on Close the consent whose profile failed", async () => {
    const cancelled: string[] = [];
    const on = steps((router) => {
      router.service(
        LegalService,
        texts(() => 2),
      );
      router.service(AccountService, {
        requestChildConsent: () => ({ consent: { consentId: "k1" } }),
        createChildProfile: () => {
          throw new ConnectError("down", Code.Internal);
        },
        cancelChildConsent: (request: CancelChildConsentRequest) => {
          cancelled.push(request.consentId);
          return {};
        },
      });
    }, atConsent());
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(on.onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await vi.waitFor(() => expect(on.onClose).toHaveBeenCalledOnce());
    expect(cancelled).toEqual(["k1"]);
  });

  it("asks the PIN on the sheet when it was set meanwhile on another device", async () => {
    const on = steps(
      (router) =>
        router.service(AccountService, {
          setPin: () => {
            throw refused(Code.FailedPrecondition, Cause.PIN_ALREADY_SET);
          },
        }),
      undefined,
      create(AccountSchema, { pinSet: false }),
    );
    expect(await screen.findByRole("heading", { name: "Set a PIN for grown-ups" })).toBeTruthy();
    for (const pin of ["2580", "2580"]) {
      for (const digit of pin) await userEvent.click(screen.getByRole("button", { name: digit }));
    }
    await vi.waitFor(() => expect(on.onPinElsewhere).toHaveBeenCalledOnce());
    expect(on.onPinSet).not.toHaveBeenCalled();
  });

  it("goes back to the age and the country when api does not take the country", async () => {
    steps((router) => {
      router.service(
        LegalService,
        texts(() => 2),
      );
      router.service(AccountService, {
        requestChildConsent: () => {
          throw refused(Code.FailedPrecondition, Cause.COUNTRY_NOT_ACCEPTED);
        },
      });
    }, atConsent());
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    expect(await screen.findByRole("heading", { name: "Age and country" })).toBeTruthy();
    expect(screen.getByText("NovaTrail doesn't take learners from this country yet")).toBeTruthy();
  });

  it("reads a text changed under the mark again, and clears the mark", async () => {
    let version = 2;
    steps((router) => {
      router.service(
        LegalService,
        texts(() => version),
      );
      router.service(AccountService, {
        requestChildConsent: () => {
          version = 3;
          throw refused(Code.FailedPrecondition, Cause.TEXT_NOT_CURRENT);
        },
      });
    }, atConsent());
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    expect(await screen.findByText("The gist, version 3.")).toBeTruthy();
    expect(screen.getByText("The text has changed. Read it again before you agree")).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: MARK })).not.toBeChecked();
  });

  it("takes the PIN by the keyboard, no key while it is set, and says a PIN that was not set", async () => {
    const pins: string[] = [];
    let answer: () => void = () => {};
    const on = steps(
      (router) =>
        router.service(AccountService, {
          setPin: (request: { pin: string }) => {
            pins.push(request.pin);
            return new Promise((_, fail) => {
              answer = () => fail(new ConnectError("down", Code.Internal));
            });
          },
        }),
      undefined,
      create(AccountSchema, { pinSet: false }),
    );
    await screen.findByRole("heading", { name: "Set a PIN for grown-ups" });
    // A key typed into a field is the field's; a key of no pad is nobody's.
    const field = document.createElement("input");
    document.body.append(field);
    field.focus();
    await userEvent.keyboard("1");
    field.remove();
    await userEvent.keyboard("a25{Backspace}580");
    await screen.findByRole("heading", { name: "Enter the PIN again" });
    await userEvent.keyboard("2580");
    await screen.findByText("Setting the PIN…", { selector: ".nt-opening-words" });
    // Meanwhile neither a digit nor a deletion goes.
    await userEvent.keyboard("1{Backspace}");
    answer();
    expect(await screen.findByRole("heading", { name: "Set a PIN for grown-ups" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).not.toBe("");
    expect(pins).toEqual(["2580"]);
    expect(on.onPinSet).not.toHaveBeenCalled();
  });

  it("takes an avatar, the profile's language and a country, and says an age not chosen", async () => {
    const flow = newFlow(true, "", "en");
    const on = steps(() => {}, { ...flow, swept: true, draft: { ...flow.draft, language: "xx" } });
    // A language this build does not name shows as it is.
    expect(await screen.findByRole("button", { name: "Language xx" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Choose an avatar" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: /Star/ }),
    );
    expect(await screen.findByRole("button", { name: "Change the avatar" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Language xx" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Русский" }),
    );
    expect(await screen.findByRole("button", { name: "Language Русский" })).toBeTruthy();
    await userEvent.type(screen.getByRole("textbox", { name: "Pseudonym" }), "Comet");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Age and country" });
    // No country is the owner's: one is to be chosen.
    expect(screen.getByRole("button", { name: "Country Choose a country" })).toBeTruthy();
    screen.getByRole("button", { name: "Continue" }).click();
    expect(await screen.findByText("Choose an age")).toBeTruthy();
    await vi.waitFor(() => expect(screen.getByRole("button", { name: /^Age / })).toHaveFocus());
    await userEvent.click(screen.getByRole("button", { name: "Country Choose a country" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Canada" }),
    );
    expect(await screen.findByRole("button", { name: "Country Canada" })).toBeTruthy();
    // Close before any consent takes nothing back.
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(on.onClose).toHaveBeenCalledWith(undefined);
    expect(on.onChanged).not.toHaveBeenCalled();
  });

  it("asks the mark before Create, opens the whole text, and offers a retry of texts it could not read", async () => {
    let fail = true;
    let answer: () => void = () => {};
    const on = steps((router) => {
      router.service(LegalService, {
        getLegalTexts: () => {
          if (fail) throw new ConnectError("down", Code.Internal);
          return new Promise((done) => {
            answer = () => done(texts(() => 2).getLegalTexts());
          });
        },
      });
    }, atConsent());
    const retry = await screen.findByRole("button", { name: "Try again" });
    fail = false;
    await userEvent.click(retry);
    // Create waits while the text is read.
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Create the profile" })).toHaveAttribute(
        "aria-disabled",
        "true",
      ),
    );
    screen.getByRole("button", { name: "Create the profile" }).click();
    answer();
    await screen.findByRole("checkbox", { name: MARK });
    screen.getByRole("button", { name: "Create the profile" }).click();
    expect(await screen.findByRole("alert")).toHaveTextContent("Tick the box to give your consent");
    await vi.waitFor(() => expect(screen.getByRole("checkbox", { name: MARK })).toHaveFocus());
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    expect(on.onWhole).toHaveBeenCalledOnce();
  });

  it("takes back the consent of other data before asking anew, and asks no age it does not have", async () => {
    const cancelled: string[] = [];
    let consents = 0;
    const on = steps((router) => {
      router.service(
        LegalService,
        texts(() => 2),
      );
      router.service(AccountService, {
        requestChildConsent: () => {
          consents += 1;
          return { consent: { consentId: `k${consents}` } };
        },
        createChildProfile: () => {
          if (consents === 1) throw new ConnectError("down", Code.Internal);
          return { profile: { profileId: "c1", pseudonym: "Comet", country: "US" } };
        },
        cancelChildConsent: (request: CancelChildConsentRequest) => {
          cancelled.push(request.consentId);
          return {};
        },
      });
    }, atConsent());
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await userEvent.click(await screen.findByRole("button", { name: "Age 8 years" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "9" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("checkbox", { name: MARK });
    await userEvent.click(screen.getByRole("button", { name: "Create the profile" }));
    await vi.waitFor(() => expect(on.onClose).toHaveBeenCalledWith("c1"));
    expect(cancelled).toEqual(["k1"]);
    cleanup();
    // A flow held with no age asks nothing.
    const held = atConsent();
    const asked = vi.fn(() => ({ consent: { consentId: "k9" } }));
    steps(
      (router) => {
        router.service(
          LegalService,
          texts(() => 2),
        );
        router.service(AccountService, { requestChildConsent: asked });
      },
      { ...held, mark: true, draft: { ...held.draft, age: undefined } },
    );
    await userEvent.click(await screen.findByRole("button", { name: "Create the profile" }));
    await new Promise((later) => setTimeout(later, 50));
    expect(asked).not.toHaveBeenCalled();
  });

  it("shows a teen's answer the gate held, nameless, and ends on Done", async () => {
    const on = steps(() => {}, { ...atConsent(), step: "teen" });
    expect(await screen.findByRole("heading", { name: /agrees in their profile$/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(on.onClose).toHaveBeenCalledWith(undefined);
  });
});
