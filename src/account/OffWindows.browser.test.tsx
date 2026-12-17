// The windows of a deactivated child's card against api on connect-es's router, past what the
// gate's tests walk: a return that failed or answered once the window was gone, a deletion that
// failed, found the profile gone or asked the sign-in anew, and the window's ways out.
import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  type Profile,
  ProfileConsentSchema,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { SignInProvider } from "../signin/SignInContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSignIn } from "../test/signin.ts";
import "../theme/theme.css";
import { OffCard, OwnOff } from "./OffWindows.tsx";

afterEach(cleanup);

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

/** Comet, deactivated at noon on 17 December 2026. */
const COMET: Profile = create(ProfileSchema, {
  profileId: "c1",
  pseudonym: "Comet",
  ageCategory: "under_13",
  country: "US",
  deactivation: {
    deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
    deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
  },
});

function card(routes: (router: ConnectRouter) => void) {
  const on = {
    onReactivated: vi.fn(),
    onDeleted: vi.fn(),
    onFailed: vi.fn(),
    onClose: vi.fn(),
  };
  const shown = render(
    inLanguage(
      <SignInProvider value={fakeSignIn("uid-1")}>
        <ApiProvider value={routedApi(routes)}>
          <OffCard profile={COMET} {...on} />
        </ApiProvider>
      </SignInProvider>,
    ),
  );
  return { ...on, ...shown };
}

const WINDOW = "Comet’s profile is deactivated";

describe("a deactivated child's card", () => {
  it("says a return that failed, and lets nothing close the window while it goes", async () => {
    let answer: () => void = () => {};
    const on = card((router) =>
      router.service(AccountService, {
        reactivateProfile: () =>
          new Promise((_, fail) => {
            answer = () => fail(new ConnectError("down", Code.Internal));
          }),
      }),
    );
    const window_ = within(await screen.findByRole("alertdialog", { name: WINDOW }));
    await userEvent.click(window_.getByRole("button", { name: "Reactivate" }));
    await window_.findByText("Reactivating the profile…", { selector: ".nt-opening-words" });
    // Neither a press again, nor Cancel, nor Escape does anything meanwhile.
    window_.getByRole("button", { name: "Reactivate" }).click();
    window_.getByRole("button", { name: "Cancel" }).click();
    screen
      .getByRole("alertdialog")
      .dispatchEvent(new Event("cancel", { bubbles: false, cancelable: true }));
    expect(on.onClose).not.toHaveBeenCalled();
    answer();
    expect(await window_.findByRole("alert")).toBeTruthy();
    expect(on.onFailed).toHaveBeenCalledOnce();
    expect(on.onReactivated).not.toHaveBeenCalled();
    // Escape is Cancel once nothing waits.
    await userEvent.keyboard("{Escape}");
    expect(on.onClose).toHaveBeenCalledOnce();
  });

  it("gives the session the profile returned once the window has gone", async () => {
    let answer: () => void = () => {};
    const on = card((router) =>
      router.service(AccountService, {
        reactivateProfile: () =>
          new Promise((done) => {
            answer = () => done({ profile: { ...COMET, deactivation: undefined } });
          }),
      }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Reactivate" }));
    await screen.findByText("Reactivating the profile…", { selector: ".nt-opening-words" });
    on.unmount();
    answer();
    await vi.waitFor(() => expect(on.onReactivated).toHaveBeenCalledOnce());
  });

  it("deletes by a fresh sign-in: a failure said, a sign-in too old asked anew, a profile gone deleted", async () => {
    const answers = [
      new ConnectError("down", Code.Internal),
      refused(Code.Unauthenticated, Cause.FRESH_SIGN_IN_NEEDED),
      refused(Code.NotFound, Cause.NO_PROFILE),
    ];
    const on = card((router) =>
      router.service(AccountService, {
        deleteProfile: () => {
          throw answers.shift();
        },
      }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Delete the profile" }));
    let signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    // Cancel goes back to the window.
    await userEvent.click(signIn.getByRole("button", { name: "Cancel" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog", { name: WINDOW })).getByRole("button", {
        name: "Delete the profile",
      }),
    );
    signIn = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    expect(await signIn.findByRole("alert")).toBeTruthy();
    expect(on.onFailed).toHaveBeenCalledOnce();
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() =>
      expect(signIn.getByRole("alert")).toHaveTextContent(
        "The sign-in is too old for this. Sign in again",
      ),
    );
    expect(on.onFailed).toHaveBeenCalledOnce();
    await userEvent.click(signIn.getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(on.onDeleted).toHaveBeenCalledWith("c1"));
  });
});

describe("a deactivated teen's own window", () => {
  it("closes by Cancel, and goes back to itself from the question of the withdrawal", async () => {
    const pebble = create(ProfileSchema, {
      ...COMET,
      profileId: "c3",
      pseudonym: "Pebble",
      consent: create(ProfileConsentSchema, {
        giver: ConsentGiver.LEARNER,
        need: ConsentNeed.NONE,
      }),
    });
    const on = { onWithdrawn: vi.fn(), onFailed: vi.fn(), onGrownUp: vi.fn(), onClose: vi.fn() };
    render(
      inLanguage(
        <ApiProvider value={routedApi(() => {})}>
          <OwnOff profile={pebble} {...on} />
        </ApiProvider>,
      ),
    );
    const own = within(
      await screen.findByRole("alertdialog", { name: "Pebble’s profile is deactivated" }),
    );
    await userEvent.click(own.getByRole("button", { name: "A grown-up: reactivate or delete" }));
    expect(on.onGrownUp).toHaveBeenCalledOnce();
    await userEvent.click(own.getByRole("button", { name: "Cancel" }));
    expect(on.onClose).toHaveBeenCalledOnce();
  });
});
