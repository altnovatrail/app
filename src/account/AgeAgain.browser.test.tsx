// A child's age given again against api on connect-es's router, past what the gate's tests walk: a
// teen who now agrees themselves, a profile that waits on for a parent's consent taken at the
// close, a country api does not take, a text that changed, a failure, and a flow held by the gate.
import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  type Profile,
  ProfileConsentSchema,
  ProfileSchema,
  type RestateAgeRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { AgeAgain, type AgeFlow, ageFlow } from "./AgeAgain.tsx";

afterEach(cleanup);

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

/** Comet, shut till their age is given again. */
function comet(init: MessageInitShape<typeof ProfileSchema> = {}): Profile {
  return create(ProfileSchema, {
    profileId: "c1",
    pseudonym: "Comet",
    ageCategory: "under_13",
    country: "US",
    consent: create(ProfileConsentSchema, { giver: ConsentGiver.PARENT, need: ConsentNeed.AGE }),
    ...init,
  });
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
          summaryLanguage: "",
        },
      ],
    }),
  };
}

function again(
  restate: (request: RestateAgeRequest) => unknown,
  {
    profile = comet(),
    version = () => 2,
    held,
  }: { profile?: Profile; version?: () => number; held?: AgeFlow } = {},
) {
  const on = { onRestated: vi.fn(), onFailed: vi.fn(), onClose: vi.fn(), onWhole: vi.fn() };
  render(
    inLanguage(
      <ApiProvider
        value={routedApi((router) => {
          router.service(LegalService, texts(version));
          router.service(AccountService, { restateAge: restate as never });
        })}
      >
        <AgeAgain held={{ current: held }} profile={profile} {...on} />
      </ApiProvider>,
    ),
  );
  return on;
}

const MARK = "I am Comet’s parent or legal guardian and I agree";

/** The age chosen on the first step, then Continue. */
async function age(years: string) {
  await userEvent.click(await screen.findByRole("button", { name: /^Age / }));
  await userEvent.click(
    within(await screen.findByRole("dialog")).getByRole("button", { name: years }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("the age given again", () => {
  it("tells a teen they now agree themselves, past Back to the age, and closes on Done", async () => {
    const sent: number[] = [];
    const on = again(
      (request) => {
        sent.push(request.ageYears ?? 0);
        return {
          profile: comet({
            avatar: "star",
            ageCategory: "teen_13_15",
            consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.OWN },
          }),
        };
      },
      { profile: comet({ avatar: "star", interfaceLanguage: "en" }) },
    );
    expect(await screen.findByText("Comet’s age · 1 of 2")).toBeTruthy();
    await age("9");
    await screen.findByText("Comet’s age · 2 of 2");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await screen.findByText("Comet’s age · 1 of 2");
    await age("14");
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Comet agrees in their profile" }),
    ).toBeTruthy();
    expect(screen.getByText("Comet’s age")).toBeTruthy();
    expect(on.onRestated).toHaveBeenCalledOnce();
    expect(on.onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(on.onClose).toHaveBeenCalledOnce();
    expect(sent).toEqual([14]);
  });

  it("leaves a profile with no mark waiting for a parent's consent, and gives it to the session at the close", async () => {
    const pending = comet({ consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.PARENT } });
    const on = again(() => ({ profile: pending }), { version: () => 1 });
    await age("8");
    await userEvent.click(await screen.findByRole("button", { name: "Give the age" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(on.onRestated).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(on.onRestated).toHaveBeenCalledWith(pending);
    expect(on.onClose).toHaveBeenCalledOnce();
  });

  it("goes back to the age when api does not take the country, until another is chosen", async () => {
    const countries: string[] = [];
    const on = again((request) => {
      countries.push(request.country);
      if (request.country === "US")
        throw refused(Code.FailedPrecondition, Cause.COUNTRY_NOT_ACCEPTED);
      return { profile: comet({ country: request.country, consent: { need: ConsentNeed.NONE } }) };
    });
    await age("8");
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    expect(
      await screen.findByText("NovaTrail doesn't take learners from this country yet"),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Country United States" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Canada" }),
    );
    expect(screen.queryByText("NovaTrail doesn't take learners from this country yet")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    // The mark stays as it was given.
    expect(await screen.findByRole("checkbox", { name: MARK })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    await vi.waitFor(() => expect(on.onClose).toHaveBeenCalledOnce());
    expect(countries).toEqual(["US", "CA"]);
    expect(on.onRestated).toHaveBeenCalledWith(expect.objectContaining({ country: "CA" }));
  });

  it("reads a text changed under the mark again, and says a failure to the session", async () => {
    let version = 2;
    const keys: string[] = [];
    const on = again(
      (request) => {
        keys.push(request.idempotencyKey);
        if (keys.length === 1) {
          version = 3;
          throw refused(Code.FailedPrecondition, Cause.TEXT_NOT_CURRENT);
        }
        throw new ConnectError("down", Code.Internal);
      },
      { version: () => version },
    );
    await age("8");
    await userEvent.click(await screen.findByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    expect(await screen.findByText("The gist, version 3.")).toBeTruthy();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The text has changed. Read it again before you agree",
    );
    expect(screen.getByRole("checkbox", { name: MARK })).not.toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: MARK }));
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    await vi.waitFor(() => expect(on.onFailed).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert")).not.toHaveTextContent("The text has changed");
    // Another version is other data: another key.
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("goes on with the flow the gate held for the profile, and asks no age it does not have", async () => {
    const restate = vi.fn(() => ({ profile: comet() }));
    const held: AgeFlow = { ...ageFlow(comet()), step: "consent", mark: true };
    const on = again(restate, { held });
    expect(await screen.findByText("Comet’s age · 2 of 2")).toBeTruthy();
    expect(await screen.findByRole("checkbox", { name: MARK })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    expect(on.onWhole).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Give the age" }));
    await new Promise((later) => setTimeout(later, 50));
    expect(restate).not.toHaveBeenCalled();
    // A flow held for another profile is not this one's.
    cleanup();
    again(restate, { held: { ...held, profileId: "c2" } });
    expect(await screen.findByText("Comet’s age · 1 of 2")).toBeTruthy();
  });
});
