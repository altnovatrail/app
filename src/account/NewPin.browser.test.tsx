// A new PIN past a forgotten one: the same four digits twice, then `ResetPin`; a screen closed while
// its answer is awaited hears nothing of it, so the answer leads nowhere the grown-up has left.

import { AccountService } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { NewPin } from "./NewPin.tsx";

afterEach(() => {
  cleanup();
});

async function digits(pin: string) {
  for (const digit of pin) await userEvent.click(screen.getByRole("button", { name: digit }));
}

it("sets the PIN typed twice, and leads nowhere once closed before api answers", async () => {
  let answer: (() => void) | undefined;
  const sent: string[] = [];
  const api = routedApi((router) =>
    router.service(AccountService, {
      resetPin: async (request) => {
        sent.push(request.newPin);
        await new Promise<void>((done) => {
          answer = done;
        });
        return {};
      },
    }),
  );
  const onSet = vi.fn();
  const onSignInAgain = vi.fn();
  const { unmount } = render(
    inLanguage(
      <ApiProvider value={api}>
        <NewPin onSet={onSet} onSignInAgain={onSignInAgain} onClose={() => {}} />
      </ApiProvider>,
    ),
  );
  expect(await screen.findByRole("heading", { level: 1, name: "Set a new PIN" })).toBeTruthy();
  await digits("1357");
  await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
  await digits("1357");
  await vi.waitFor(() => expect(answer).toBeDefined());
  expect(sent).toEqual(["1357"]);
  unmount();
  answer?.();
  // The answer has come and gone, with nothing to lead to.
  await new Promise((done) => setTimeout(done, 50));
  expect(onSet).not.toHaveBeenCalled();
  expect(onSignInAgain).not.toHaveBeenCalled();
});

it("goes back to the first PIN by Back and on two that differ, says a failure, and asks a sign-in too old anew", async () => {
  const answers = [
    new ConnectError("down", Code.Internal),
    new ConnectError("refused", Code.Unauthenticated, undefined, [
      {
        desc: RefusalSchema,
        value: create(RefusalSchema, { cause: Cause.FRESH_SIGN_IN_NEEDED }),
      },
    ]),
  ];
  const api = routedApi((router) =>
    router.service(AccountService, {
      resetPin: () => {
        throw answers.shift();
      },
    }),
  );
  const onSignInAgain = vi.fn();
  render(
    inLanguage(
      <ApiProvider value={api}>
        <NewPin onSet={() => {}} onSignInAgain={onSignInAgain} onClose={() => {}} />
      </ApiProvider>,
    ),
  );
  await digits("1357");
  await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  await screen.findByRole("heading", { level: 1, name: "Set a new PIN" });
  await digits("1357");
  await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
  await digits("2468");
  await screen.findByRole("heading", { level: 1, name: "Set a new PIN" });
  expect(screen.getByRole("status")).toHaveTextContent("The two PINs differ. Set it again");
  await digits("1357");
  await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
  await digits("1357");
  await screen.findByRole("heading", { level: 1, name: "Set a new PIN" });
  await vi.waitFor(() => expect(screen.getByRole("status").textContent).not.toMatch(/^$|differ/));
  await digits("1357");
  await screen.findByRole("heading", { level: 1, name: "Enter the PIN again" });
  await digits("1357");
  await vi.waitFor(() => expect(onSignInAgain).toHaveBeenCalledOnce());
});
