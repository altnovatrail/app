// The PIN before grown-up mode, against api on connect-es's router: asked where the account has one,
// under the cover while api checks it; set in the same dialog, twice, where the account has none and
// no child; and past a fresh sign-in alone where a child is there.
import {
  AccountService,
  type ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create, type MessageShape } from "@bufbuild/protobuf";
import { Code, ConnectError, type ServiceImpl } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { type GrownUpsPin, type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { en } from "../i18n/en.ts";
import { SignInProvider } from "../signin/SignInContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSignIn } from "../test/signin.ts";
import "../theme/theme.css";
import { GrownPin } from "./GrownPin.tsx";

afterEach(cleanup);

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

function shown(state: GrownUpsPin["state"], routes: Partial<ServiceImpl<typeof AccountService>>) {
  const on = { onRight: vi.fn(), onCancel: vi.fn(), onSet: vi.fn() };
  const service = fakeSignIn("uid-1");
  const learner: Learner = {
    learner: {} as MessageShape<typeof ProfileSchema>,
    switchLearner: () => {},
    signOut: () => {},
    openLegal: () => {},
    onSaved: () => {},
    onFailed: () => {},
    grownUpsPin: { state, onSet: on.onSet },
  };
  render(
    inLanguage(
      <SignInProvider value={service}>
        <ApiProvider value={routedApi((router) => router.service(AccountService, routes))}>
          <LearnerProvider value={learner}>
            <GrownPin onRight={on.onRight} onCancel={on.onCancel} />
          </LearnerProvider>
        </ApiProvider>
      </SignInProvider>,
    ),
  );
  return { ...on, service };
}

/** The dialog of this name, once it stands. */
const dialog = async (name: string) => within(await screen.findByRole("dialog", { name }));

/** The cover's words, while it stands. */
const cover = (words: string) => screen.findByText(words, { selector: ".nt-opening-words" });

describe("the PIN before grown-up mode", () => {
  it("is asked where the account has one: the cover, the tries left, then the mode", async () => {
    let answer: () => void = () => {};
    const { onRight, onSet } = shown("set", {
      verifyPin: ({ pin }) =>
        pin === "2580"
          ? new Promise((done) => {
              answer = () => done({ check: { matches: true } });
            })
          : { check: { matches: false, attemptsLeft: 1 } },
    });
    const pad = await dialog("Grown-up mode");
    await userEvent.keyboard("1111");
    expect(await pad.findByRole("alert")).toHaveTextContent("Wrong PIN. 1 more try");
    await userEvent.keyboard("2580");
    expect(await cover("Checking the PIN…")).toBeTruthy();
    expect(onRight).not.toHaveBeenCalled();
    answer();
    await vi.waitFor(() => expect(onRight).toHaveBeenCalledOnce());
    expect(onSet).not.toHaveBeenCalled();
  });

  it("is set in the dialog where the account has none and no child: twice, two that differ again", async () => {
    const pins: string[] = [];
    let answer: () => void = () => {};
    const { onRight, onSet, onCancel, service } = shown("none", {
      setPin: ({ pin }) => {
        pins.push(pin);
        return new Promise((done) => {
          answer = () => done({});
        });
      },
    });
    let pad = await dialog("Set a PIN for grown-ups");
    expect(pad.getByText(en["grown.set-line"])).toBeVisible();
    await userEvent.keyboard("2580");
    pad = await dialog("Enter the PIN again");
    expect(pad.getByRole("img", { name: "0 of 4 digits" })).toBeVisible();
    await userEvent.keyboard("2581");
    pad = await dialog("Set a PIN for grown-ups");
    expect(pad.getByRole("alert")).toHaveTextContent(en["pin.differ"]);
    expect(pins).toEqual([]);
    await userEvent.keyboard("25{Backspace}580");
    await dialog("Enter the PIN again");
    await userEvent.keyboard("2580");
    expect(await cover(en["pin.setting"])).toBeTruthy();
    // A PIN on its way to api is not taken back.
    await userEvent.keyboard("{Escape}");
    expect(onCancel).not.toHaveBeenCalled();
    expect(onRight).not.toHaveBeenCalled();
    answer();
    await vi.waitFor(() => expect(onRight).toHaveBeenCalledOnce());
    expect(onSet).toHaveBeenCalledOnce();
    expect(pins).toEqual(["2580"]);
    expect(service.calls.reauthenticate).toBe(0);
  });

  it("says a PIN that was not set, and asks one that another device set meanwhile", async () => {
    let down = true;
    const { onRight, onSet, onCancel } = shown("none", {
      setPin: () => {
        if (down) throw new ConnectError("down", Code.Internal);
        throw refused(Code.AlreadyExists, Cause.PIN_ALREADY_SET);
      },
      verifyPin: () => ({ check: { matches: true } }),
    });
    await dialog("Set a PIN for grown-ups");
    await userEvent.keyboard("2580");
    await dialog("Enter the PIN again");
    await userEvent.keyboard("2580");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This version of the app doesn't know this yet",
    );
    down = false;
    await dialog("Set a PIN for grown-ups");
    await userEvent.keyboard("2580");
    await dialog("Enter the PIN again");
    await userEvent.keyboard("2580");
    await dialog("Grown-up mode");
    expect(onSet).toHaveBeenCalledOnce();
    expect(onRight).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("is never set where a child is there but past a fresh sign-in, asked again when too old", async () => {
    const reset: string[] = [];
    const setPin = vi.fn(() => ({}));
    let answer: "old" | "down" | "set" = "old";
    const { onRight, onSet, onCancel, service } = shown("sign-in", {
      setPin,
      resetPin: ({ newPin }) => {
        if (answer === "old") throw refused(Code.Unauthenticated, Cause.FRESH_SIGN_IN_NEEDED);
        if (answer === "down") throw new ConnectError("down", Code.Internal);
        reset.push(newPin);
        return {};
      },
    });
    const signIn = async () => {
      const window = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
      expect(window.getByText(en["pin.none"])).toBeVisible();
      expect(screen.queryByRole("dialog", { name: "Set a PIN for grown-ups" })).toBeNull();
      return window;
    };
    const twice = async () => {
      await dialog("Set a PIN for grown-ups");
      await userEvent.keyboard("2580");
      await dialog("Enter the PIN again");
      await userEvent.keyboard("2580");
    };
    // A window that signed nobody in opens no pad.
    service.again = { kind: "closed" };
    await userEvent.click((await signIn()).getByRole("button", { name: "Sign in with Google" }));
    await vi.waitFor(() => expect(service.calls.reauthenticate).toBe(1));
    await signIn();
    service.again = { kind: "done" };
    await userEvent.click((await signIn()).getByRole("button", { name: "Sign in with Google" }));
    await twice();
    answer = "down";
    await userEvent.click((await signIn()).getByRole("button", { name: "Sign in with Google" }));
    await twice();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This version of the app doesn't know this yet",
    );
    answer = "set";
    await twice();
    await vi.waitFor(() => expect(onRight).toHaveBeenCalledOnce());
    expect(onSet).toHaveBeenCalledOnce();
    expect(reset).toEqual(["2580"]);
    expect(setPin).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("gives the focus back to the key past every dialog, and tells of a PIN set after it closed", async () => {
    let answer: () => void = () => {};
    const key = document.createElement("button");
    document.body.append(key);
    key.focus();
    const { onSet, onRight } = shown("sign-in", {
      resetPin: () =>
        new Promise((done) => {
          answer = () => done({});
        }),
    });
    const window = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(window.getByRole("button", { name: "Sign in with Google" }));
    await dialog("Set a PIN for grown-ups");
    await userEvent.keyboard("2580");
    await dialog("Enter the PIN again");
    await userEvent.keyboard("2580");
    await cover(en["pin.setting"]);
    cleanup();
    await vi.waitFor(() => expect(key).toHaveFocus());
    answer();
    await vi.waitFor(() => expect(onSet).toHaveBeenCalledOnce());
    expect(onRight).not.toHaveBeenCalled();
    key.remove();
  });

  it("closes the fresh sign-in with the mode off", async () => {
    const { onCancel, onRight } = shown("sign-in", {});
    const window = within(await screen.findByRole("alertdialog", { name: "Sign in again" }));
    await userEvent.click(window.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onRight).not.toHaveBeenCalled();
  });
});
