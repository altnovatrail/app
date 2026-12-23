// The account's deletion while Google is waited for, against api on connect-es's router: the screen
// may go from under it, as by the browser's back, and the session hears of the deletion all the same.
import { AccountService } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { ServiceImpl } from "@connectrpc/connect";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { SignInProvider } from "../signin/SignInContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSignIn } from "../test/signin.ts";
import { AccountAsk } from "./AccountAsk.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The deletion past its question, the button of its fresh sign-in pressed. */
async function deleting(routes: Partial<ServiceImpl<typeof AccountService>>) {
  const service = fakeSignIn("uid-1");
  service.again = { kind: "done", accessToken: "synthetic-access-token" };
  const onDeleted = vi.fn();
  render(
    inLanguage(
      <SignInProvider value={service}>
        <ApiProvider value={routedApi((router) => router.service(AccountService, routes))}>
          <AccountAsk
            asking={{ what: "delete", step: "sign-in" }}
            onAsking={() => {}}
            onChanged={() => {}}
            onDeleted={onDeleted}
            onFailed={() => {}}
          />
        </ApiProvider>
      </SignInProvider>,
    ),
  );
  await userEvent.click(await screen.findByRole("button", { name: "Sign in with Google" }));
  return onDeleted;
}

describe("AccountAsk", () => {
  it("tells of the deletion once when the screen goes while Google is waited for", async () => {
    let answer: (response: Response) => void = () => {};
    const google = vi.spyOn(window, "fetch").mockImplementation(
      () =>
        new Promise((done) => {
          answer = done;
        }),
    );
    const onDeleted = await deleting({ deleteAccount: () => ({}) });
    await vi.waitFor(() => expect(google).toHaveBeenCalledOnce());
    expect(onDeleted).not.toHaveBeenCalled();
    cleanup();
    expect(onDeleted.mock.calls).toEqual([[true]]);
    answer(new Response(null, { status: 200 }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onDeleted).toHaveBeenCalledOnce();
  });

  it("tells of the deletion that api answered after the screen had gone", async () => {
    const google = vi
      .spyOn(window, "fetch")
      .mockImplementation(async () => new Response(null, { status: 200 }));
    let answer: () => void = () => {};
    const asked = vi.fn();
    const onDeleted = await deleting({
      deleteAccount: () => {
        asked();
        return new Promise((done) => {
          answer = () => done({});
        });
      },
    });
    await vi.waitFor(() => expect(asked).toHaveBeenCalledOnce());
    cleanup();
    expect(onDeleted).not.toHaveBeenCalled();
    answer();
    await vi.waitFor(() => expect(onDeleted.mock.calls).toEqual([[true]]));
    expect(google).toHaveBeenCalledOnce();
  });
});
