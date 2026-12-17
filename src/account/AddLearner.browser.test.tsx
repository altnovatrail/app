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
import { cleanup, render, screen } from "@testing-library/react";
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
});
