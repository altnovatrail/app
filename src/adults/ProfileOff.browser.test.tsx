// A child's deactivation and return in Settings against api on connect-es's router, past what the
// gate's tests walk: the PIN closed with nothing sent, a request that failed said under its row,
// a return that answers once the page has gone, and a page that offers no deletion.
import {
  AccountService,
  DeactivationSchema,
  type Profile,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, type ConnectRouter } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { DeactivateProfile, ProfileOffPage } from "./ProfileOff.tsx";

afterEach(cleanup);

const COMET: Profile = create(ProfileSchema, {
  profileId: "c1",
  pseudonym: "Comet",
  ageCategory: "under_13",
  country: "US",
});

/** Comet, deactivated at noon on 17 December 2026. */
const OFF: Profile = create(ProfileSchema, {
  ...COMET,
  deactivation: create(DeactivationSchema, {
    deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
    deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
  }),
});

/** The PIN api takes, every time. */
const RIGHT = { verifyPin: () => ({ check: { matches: true } }) };

function apiOf(routes: Record<string, (...args: never[]) => unknown>) {
  return routedApi((router: ConnectRouter) =>
    router.service(AccountService, { ...RIGHT, ...routes } as never),
  );
}

async function digits(pin: string) {
  const sheet = within(await screen.findByRole("dialog", { name: "Enter your PIN" }));
  for (const digit of pin) await userEvent.click(sheet.getByRole("button", { name: digit }));
}

describe("Deactivate profile", () => {
  it("sends nothing when the PIN is closed, and says a deactivation that failed", async () => {
    const asked: string[] = [];
    const on = { onSaved: vi.fn(), onFailed: vi.fn() };
    render(
      inLanguage(
        <ApiProvider
          value={apiOf({
            deactivateProfile: () => {
              asked.push("deactivate");
              throw new ConnectError("down", Code.Internal);
            },
          })}
        >
          <DeactivateProfile profile={COMET} {...on} />
        </ApiProvider>,
      ),
    );
    const ask = async () => {
      await userEvent.click(screen.getByRole("button", { name: "Deactivate profile" }));
      await userEvent.click(
        within(
          await screen.findByRole("alertdialog", { name: "Deactivate Comet’s profile?" }),
        ).getByRole("button", { name: "Deactivate" }),
      );
    };
    await ask();
    await userEvent.click(
      within(await screen.findByRole("dialog", { name: "Enter your PIN" })).getByRole("button", {
        name: "Close",
      }),
    );
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(asked).toEqual([]);
    await ask();
    await digits("2580");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(asked).toEqual(["deactivate"]);
    expect(on.onFailed).toHaveBeenCalledOnce();
    expect(on.onSaved).not.toHaveBeenCalled();
  });
});

describe("a deactivated child's page", () => {
  it("offers no deletion with none to hear of it, and says a return that failed", async () => {
    const asked: string[] = [];
    const on = { onSaved: vi.fn(), onFailed: vi.fn() };
    render(
      inLanguage(
        <ApiProvider
          value={apiOf({
            reactivateProfile: () => {
              asked.push("reactivate");
              throw new ConnectError("down", Code.Internal);
            },
          })}
        >
          <ProfileOffPage profile={OFF} {...on} />
        </ApiProvider>,
      ),
    );
    expect(await screen.findByText("Learner · deactivated")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete profile" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Reactivate profile" }));
    await userEvent.click(
      within(await screen.findByRole("dialog", { name: "Enter your PIN" })).getByRole("button", {
        name: "Close",
      }),
    );
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(asked).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Reactivate profile" }));
    await digits("2580");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(on.onFailed).toHaveBeenCalledOnce();
    expect(on.onSaved).not.toHaveBeenCalled();
  });

  it("gives the session the profile returned once the page has gone", async () => {
    let answer: () => void = () => {};
    const on = { onSaved: vi.fn(), onFailed: vi.fn() };
    const { unmount } = render(
      inLanguage(
        <ApiProvider
          value={apiOf({
            reactivateProfile: () =>
              new Promise((done) => {
                answer = () => done({ profile: COMET });
              }),
          })}
        >
          <ProfileOffPage profile={OFF} {...on} onDeleted={vi.fn()} />
        </ApiProvider>,
      ),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Reactivate profile" }));
    await digits("2580");
    await screen.findByText("Reactivating the profile…", { selector: ".nt-opening-words" });
    unmount();
    answer();
    await vi.waitFor(() => expect(on.onSaved).toHaveBeenCalledOnce());
    expect(on.onFailed).not.toHaveBeenCalled();
  });
});
