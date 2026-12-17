// The grown-ups' PIN's sheet against api on connect-es's router: the cover while it checks, a
// pasted PIN taken as typed, the tries left and the time the input opens, and its ways out.
import {
  AccountService,
  type VerifyPinRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { en } from "../i18n/en.ts";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { PinSheet } from "./PinSheet.tsx";

afterEach(cleanup);

function sheet(api: Api, on: { onRight?: () => void; onClose?: () => void } = {}) {
  return render(
    inLanguage(
      <ApiProvider value={api}>
        <PinSheet
          why="To add a learner"
          onRight={on.onRight ?? (() => {})}
          onClose={on.onClose ?? (() => {})}
        />
      </ApiProvider>,
    ),
  );
}

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

/** A paste of this text on the sheet, as the browser's own of the clipboard. */
function paste(text: string) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
  screen.getByRole("dialog").dispatchEvent(event);
}

describe("the grown-ups' PIN", () => {
  it("checks a pasted PIN under the cover, and opens on the right one", async () => {
    const pins: string[] = [];
    let answer: (value: { check: { matches: boolean } }) => void = () => {};
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: (request: VerifyPinRequest) => {
          pins.push(request.pin);
          return new Promise((done) => {
            answer = done;
          });
        },
      }),
    );
    const onRight = vi.fn();
    sheet(api, { onRight });
    expect(screen.getByRole("heading", { name: "Enter your PIN" })).toBeTruthy();
    expect(screen.getByText("To add a learner")).toBeTruthy();
    paste("25 80");
    expect(
      await screen.findByText("Checking the PIN…", { selector: ".nt-opening-words" }),
    ).toBeTruthy();
    await vi.waitFor(() => expect(pins).toEqual(["2580"]));
    answer({ check: { matches: true } });
    await vi.waitFor(() => expect(onRight).toHaveBeenCalledOnce());
  });

  it("says the tries left in place of what it opens, then when a closed input opens", async () => {
    const until = new Date(2026, 11, 17, 10, 15);
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: (request: VerifyPinRequest) =>
          request.pin === "1111"
            ? { check: { matches: false, attemptsLeft: 1 } }
            : {
                check: { matches: false, attemptsLeft: 0, lockedUntil: timestampFromDate(until) },
              },
      }),
    );
    const onRight = vi.fn();
    sheet(api, { onRight });
    await userEvent.keyboard("111{Backspace}11");
    expect((await screen.findByRole("alert")).textContent).toBe("Wrong PIN. 1 more try");
    expect(screen.queryByText("To add a learner")).toBeNull();
    for (const digit of "0000") {
      await userEvent.click(screen.getByRole("button", { name: digit }));
    }
    await vi.waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        `Too many wrong PINs. Try again at ${new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(until)}`,
      ),
    );
    expect(onRight).not.toHaveBeenCalled();
  });

  it("opens nothing when the check answers once the sheet is closed", async () => {
    let answer: (value: { check: { matches: boolean } }) => void = () => {};
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: () =>
          new Promise((done) => {
            answer = done;
          }),
      }),
    );
    const onRight = vi.fn();
    const { unmount } = sheet(api, { onRight });
    await userEvent.keyboard("2580");
    await screen.findByText("Checking the PIN…", { selector: ".nt-opening-words" });
    // The gate closes the sheet by taking it away.
    unmount();
    answer({ check: { matches: true } });
    await new Promise((later) => setTimeout(later, 50));
    expect(onRight).not.toHaveBeenCalled();
  });

  it("closes on Escape and gives the focus back to what opened it", async () => {
    const onClose = vi.fn();
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = sheet(
      routedApi(() => {}),
      { onClose },
    );
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("says a failure of the check, and a closed input whose time api does not name", async () => {
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: (request: VerifyPinRequest) => {
          if (request.pin === "1111") throw refused(Code.ResourceExhausted, Cause.PIN_LOCKED);
          throw new ConnectError("down", Code.Internal);
        },
      }),
    );
    sheet(api);
    await userEvent.keyboard("1111");
    expect((await screen.findByRole("alert")).textContent).toBe(en["pin.locked-later"]);
    await userEvent.keyboard("2580");
    await vi.waitFor(() =>
      expect(screen.getByRole("alert").textContent).not.toBe(en["pin.locked-later"]),
    );
    expect(screen.getByRole("alert").textContent).not.toBe("");
  });

  it("takes no digit and no deletion while it checks, and nothing of a paste with no digits", async () => {
    const pins: string[] = [];
    let answer: (value: { check: { matches: boolean; attemptsLeft: number } }) => void = () => {};
    const api = routedApi((router) =>
      router.service(AccountService, {
        verifyPin: (request: VerifyPinRequest) => {
          pins.push(request.pin);
          return new Promise((done) => {
            answer = done;
          });
        },
      }),
    );
    sheet(api);
    paste("no digits");
    expect(document.querySelectorAll(".nt-pin-dots [data-on='true']").length).toBe(0);
    await userEvent.keyboard("2580");
    await screen.findByText("Checking the PIN…", { selector: ".nt-opening-words" });
    await userEvent.keyboard("1{Backspace}");
    answer({ check: { matches: false, attemptsLeft: 3 } });
    expect((await screen.findByRole("alert")).textContent).toBe("Wrong PIN. 3 more tries");
    expect(pins).toEqual(["2580"]);
  });

  it("closes by its × and by a tap outside it, not by one inside", async () => {
    const onClose = vi.fn();
    sheet(
      routedApi(() => {}),
      { onClose },
    );
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
    const dialog = screen.getByRole("dialog");
    const box = dialog.getBoundingClientRect();
    const tap = (x: number, y: number) => {
      dialog.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }),
      );
      dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y }));
    };
    // Inside its box, on the dialog itself: no close.
    tap(box.left + 1, box.top + 1);
    expect(onClose).toHaveBeenCalledOnce();
    // Pressed outside but released on a child: no close either.
    dialog.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, clientX: -1, clientY: -1 }),
    );
    screen.getByRole("heading").click();
    expect(onClose).toHaveBeenCalledOnce();
    for (const [x, y] of [
      [box.left - 1, box.top + 1],
      [box.right + 1, box.top + 1],
      [box.left + 1, box.top - 1],
      [box.left + 1, box.bottom + 1],
    ] as const) {
      tap(x, y);
    }
    expect(onClose).toHaveBeenCalledTimes(5);
  });
});
