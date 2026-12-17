// A learner's own consent against api on connect-es's router, past what the gate's tests walk: the
// texts that could not be read and their retry, a text changed, a consent that failed, and the
// question of a parent's consent withdrawn closed with nothing sent.
import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { OwnConsent } from "./OwnConsent.tsx";

afterEach(cleanup);

/** Pebble, 14, whose parent's consent stands and who is asked for their own. */
const PEBBLE = create(ProfileSchema, {
  profileId: "c3",
  pseudonym: "Pebble",
  ageCategory: "teen_13_15",
  country: "US",
  consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.OWN },
});

describe("a learner's own consent", () => {
  it("offers a retry of texts it could not read, reads a changed one again, and says a failure", async () => {
    let read = 0;
    let version = 1;
    const answers = [
      new ConnectError("refused", Code.FailedPrecondition, undefined, [
        {
          desc: RefusalSchema,
          value: create(RefusalSchema, { cause: Cause.TEXT_NOT_CURRENT }),
        },
      ]),
      new ConnectError("down", Code.Internal),
    ];
    const on = { onGiven: vi.fn(), onFailed: vi.fn(), onNotNow: vi.fn(), onWhole: vi.fn() };
    render(
      inLanguage(
        <ApiProvider
          value={routedApi((router) => {
            router.service(LegalService, {
              getLegalTexts: () => {
                read += 1;
                if (read === 1) throw new ConnectError("down", Code.Internal);
                return {
                  texts: [
                    {
                      id: "teen-consent",
                      version,
                      inForceSince: "2026-12-17",
                      body: "# A teen's consent\n",
                      summary: `The gist, version ${version}.`,
                      summaryLanguage: "",
                    },
                  ],
                };
              },
            });
            router.service(AccountService, {
              giveOwnConsent: () => {
                version = 2;
                throw answers.shift();
              },
            });
          })}
        >
          <OwnConsent learner={PEBBLE} {...on} />
        </ApiProvider>,
      ),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("The gist, version 1.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "I agree" }));
    expect(await screen.findByText("The gist, version 2.")).toBeTruthy();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The text has changed. Read it again before you agree",
    );
    await userEvent.click(screen.getByRole("button", { name: "I agree" }));
    await vi.waitFor(() => expect(on.onFailed).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert")).not.toHaveTextContent("The text has changed");
    expect(on.onGiven).not.toHaveBeenCalled();
  });

  it("closes the question of the withdrawal with nothing sent", async () => {
    const withdrawn = vi.fn(() => ({}));
    const onWithdrawn = vi.fn();
    render(
      inLanguage(
        <ApiProvider
          value={routedApi((router) => {
            router.service(LegalService, { getLegalTexts: () => ({ texts: [] }) });
            router.service(AccountService, { withdrawOwnConsent: withdrawn });
          })}
        >
          <OwnConsent
            learner={PEBBLE}
            onGiven={vi.fn()}
            onFailed={vi.fn()}
            onNotNow={vi.fn()}
            onWhole={vi.fn()}
            onWithdrawn={onWithdrawn}
          />
        </ApiProvider>,
      ),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Withdraw my consent" }));
    await userEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Withdraw your consent, Pebble?" }),
      ).getByRole("button", { name: "Cancel" }),
    );
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(withdrawn).not.toHaveBeenCalled();
    expect(onWithdrawn).not.toHaveBeenCalled();
  });
});
