// The fresh sign-in an action of the account asks, with the test's own sign-in service: what each
// window that did not sign in says, a failure of the action, and the presses, Escape and Cancel
// that wait while it goes, past what the gate's tests walk.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { Failure } from "../api/failure.ts";
import { inLanguage } from "../test/language.tsx";
import { type FakeSignIn, fakeSignIn } from "../test/signin.ts";
import "../theme/theme.css";
import { FreshSignIn } from "./FreshSignIn.tsx";
import { SignInProvider } from "./SignInContext.tsx";

afterEach(cleanup);

function fresh(service: FakeSignIn, act: () => Promise<Failure | undefined>) {
  const on = { onDone: vi.fn(), onClose: vi.fn() };
  const shown = render(
    inLanguage(
      <SignInProvider value={service}>
        <FreshSignIn why="To delete it" waiting="adults.deleting" act={act} {...on} />
      </SignInProvider>,
    ),
  );
  return { ...on, ...shown };
}

const GOOGLE = "Sign in with Google";

describe("the fresh sign-in", () => {
  it("says what came of a window that did not sign in, and nothing of one closed", async () => {
    const service = fakeSignIn("uid-1");
    const act = vi.fn(async () => undefined);
    const { onDone } = fresh(service, act);
    const cases: [FakeSignIn["again"], string | undefined][] = [
      [{ kind: "mismatch" }, "mismatch"],
      [{ kind: "blocked" }, "blocked"],
      [{ kind: "offline" }, "offline"],
      [{ kind: "unknown", code: "auth/internal-error" }, "unknown"],
      [{ kind: "closed" }, undefined],
    ];
    const said: (string | undefined)[] = [];
    for (const [again] of cases) {
      service.again = again;
      const before = service.calls.reauthenticate;
      await userEvent.click(screen.getByRole("button", { name: GOOGLE }));
      await vi.waitFor(() => expect(service.calls.reauthenticate).toBe(before + 1));
      await vi.waitFor(() =>
        expect(
          screen.queryByText("Signing in with Google…", { selector: ".nt-opening-words" }),
        ).toBeNull(),
      );
      said.push(screen.queryByRole("alert")?.textContent ?? undefined);
    }
    // Each window that did not sign in says something of its own; a closed one says nothing.
    expect(said.slice(0, 4).every((text) => text !== undefined && text !== "")).toBe(true);
    expect(new Set(said.slice(0, 4)).size).toBe(4);
    expect(said[4]).toBeUndefined();
    expect(act).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("says a failure of the action, and waits on every press while it goes", async () => {
    const service = fakeSignIn("uid-1");
    let finish: (failure: Failure | undefined) => void = () => {};
    const act = vi.fn(
      () =>
        new Promise<Failure | undefined>((done) => {
          finish = done;
        }),
    );
    const { onDone, onClose } = fresh(service, act);
    await userEvent.click(screen.getByRole("button", { name: GOOGLE }));
    await vi.waitFor(() => expect(act).toHaveBeenCalledOnce());
    // Neither another press, nor Cancel, nor Escape does anything while the action goes.
    screen.getByRole("button", { name: GOOGLE }).click();
    screen.getByRole("button", { name: "Cancel" }).click();
    screen
      .getByRole("alertdialog")
      .dispatchEvent(new Event("cancel", { bubbles: false, cancelable: true }));
    expect(service.calls.reauthenticate).toBe(1);
    expect(onClose).not.toHaveBeenCalled();
    finish({ kind: "offline" });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    // Once over, Cancel closes it.
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("leads nowhere once closed before the window or the action answers", async () => {
    for (const at of ["window", "action"] as const) {
      const service = fakeSignIn("uid-1");
      let answer: () => void = () => {};
      if (at === "window") {
        service.reauthenticate = () =>
          new Promise((done) => {
            answer = () => done({ kind: "done" });
          });
      }
      const act = vi.fn(
        () =>
          new Promise<Failure | undefined>((done) => {
            answer = () => done(undefined);
          }),
      );
      const { onDone, unmount } = fresh(service, act);
      await userEvent.click(screen.getByRole("button", { name: GOOGLE }));
      if (at === "action") await vi.waitFor(() => expect(act).toHaveBeenCalledOnce());
      unmount();
      answer();
      await new Promise((later) => setTimeout(later, 50));
      expect(onDone).not.toHaveBeenCalled();
      if (at === "window") expect(act).not.toHaveBeenCalled();
      cleanup();
    }
  });
});
