// The grown-ups' PIN's sheet against api on connect-es's router: the cover while it checks, a
// pasted PIN taken as typed, the tries left and the time the input opens, and its ways out.
import {
  AccountService,
  type VerifyPinRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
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
});
