// The window of the export against api on connect-es's router and a device in memory: the works
// counted, what stops it and the way on, the file handed to the downloads by a press, and the ways
// into it — a page's row, a question's "Export first", which names the copy on the way back, a
// deactivated account's screen and a teen's own profile.
import {
  AccountSchema,
  AccountService,
  ConsentGiver,
  ConsentNeed,
  DeactivationSchema,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { WorkKind, WorkService } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { AccountOff } from "../account/AccountOff.tsx";
import { OwnOff } from "../account/OffWindows.tsx";
import { WithdrawOwn } from "../account/WithdrawOwn.tsx";
import { DeleteProfile } from "../adults/DeleteProfile.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { StorageProvider } from "../boot/Boot.tsx";
import { overflows, settledViolations, smallTargets } from "../test/a11y.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { ExportRow } from "./ExportFirst.tsx";
import { type Exported, ExportWindow } from "./ExportWindow.tsx";
import vectors from "./vectors.json" with { type: "json" };
import { pack, readZip, writeZip } from "./zip.ts";

type Files = Readonly<Record<string, unknown>>;
const accepted = vectors.accepted as unknown as readonly { readonly files: Files }[];
const ACCOUNT = accepted[0]?.files as Files;
const STORED = accepted.find(({ files }) => "works/p-1/attempt-1.json" in files)?.files as Files;
const KEPT = STORED["works/p-1/attempt-1.json"] as { history: unknown; picture: string };

const COMET = create(ProfileSchema, { profileId: "p-1", pseudonym: "Comet", avatar: "rocket" });
const PEBBLE = create(ProfileSchema, {
  profileId: "p-1",
  pseudonym: "Pebble",
  avatar: "leaf",
  consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
});
const OFF = create(DeactivationSchema, {
  deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)),
  deletionDue: timestampFromDate(new Date(2027, 11, 17, 12)),
});

const DEACTIVATED = create(AccountSchema, { profiles: [COMET, PEBBLE], deactivation: OFF });

async function partOf(files: Files) {
  const packed = [];
  for (const [file, value] of Object.entries(files)) {
    if (!file.startsWith("api/")) continue;
    const text = typeof value === "string" ? value : JSON.stringify(value);
    packed.push(await pack({ name: file.slice(4), bytes: new TextEncoder().encode(text) }));
  }
  return new Uint8Array(await writeZip(packed, new Date()).arrayBuffer());
}

/** How api answers: what a test changes, and what it was asked. */
const at = {
  version: "14",
  /** Throws what the export fails by. */
  fails: undefined as (() => never) | undefined,
  /** Waited for before a work is given. */
  work: undefined as (() => Promise<unknown>) | undefined,
  storedAt: "2026-11-10T10:45:00Z",
  asked: [] as (Action | "account")[],
};
/** The files saved: each by its name, and its archive. */
const saved: { name: string; url: string }[] = [];

beforeEach(() => {
  at.version = "14";
  at.fails = undefined;
  at.work = undefined;
  at.storedAt = "2026-11-10T10:45:00Z";
  at.asked = [];
  saved.length = 0;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, url: this.href });
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const api = routedApi((router) => {
  router.service(AccountService, {
    exportProfile: async ({ action }) => {
      at.asked.push(action);
      at.fails?.();
      return { part: await partOf(STORED), exportFormatVersion: at.version };
    },
    exportAccount: async () => {
      at.asked.push("account");
      return { part: await partOf(ACCOUNT), exportFormatVersion: at.version };
    },
  });
  router.service(WorkService, {
    getWork: async ({ attemptId }) => {
      await at.work?.();
      return {
        work: {
          attemptId,
          kind: WorkKind.HANDWRITING,
          history: new TextEncoder().encode(JSON.stringify(KEPT.history)),
          picture: Uint8Array.from(atob(KEPT.picture), (each) => each.charCodeAt(0)),
          storedAt: timestampFromDate(new Date(at.storedAt)),
        },
      };
    },
  });
});

function shown(children: ReactNode) {
  const { device, state } = memoryDevice();
  state.time = new Date(2026, 11, 7, 12).getTime();
  return render(
    inLanguage(
      <StorageProvider value={{ device, signIn: "failed" }}>
        <ApiProvider value={api}>{children}</ApiProvider>
      </StorageProvider>,
    ),
  );
}

function open(of: Exported = { what: "profile", profile: COMET }) {
  const on = { onSaved: vi.fn(), onFailed: vi.fn(), onClose: vi.fn(), onReload: vi.fn() };
  shown(<ExportWindow of={of} {...on} />);
  return on;
}

const button = (name: string) => screen.findByRole("button", { name });
const press = async (name: string) => userEvent.click(await button(name));
const status = () => screen.getByRole("status").textContent ?? "";
async function accessible() {
  expect(await settledViolations()).toEqual([]);
  expect(smallTargets()).toEqual([]);
  expect(overflows()).toEqual([]);
}
const NAME = "novatrail-Comet-2026-12-07.zip";

describe("the window of an export", () => {
  it("counts the works copied, says what the file holds, and hands it to the downloads by a press", async () => {
    let give = () => {};
    at.work = () =>
      new Promise<void>((done) => {
        give = done;
      });
    const on = open();
    const window_ = await screen.findByRole("dialog", { name: "Exporting Comet’s profile…" });
    expect(await within(window_).findByText("Works copied: 0 of 1")).toBeTruthy();
    expect(window_).toHaveAccessibleDescription(
      "Keep this page open. The file is put together on this device and is sent nowhere.",
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    await accessible();
    give();
    await screen.findByRole("dialog", { name: "The file is ready" });
    expect(screen.getByText(NAME)).toBeTruthy();
    expect(screen.getByText(/^ZIP · [\d.]+ kB$/)).toBeTruthy();
    expect(status()).toMatch(/^It holds Comet’s work, handwriting and photos of pages/);
    expect(saved).toEqual([]);
    await accessible();
    await press("Save the file");
    await screen.findByRole("dialog", { name: "Check your downloads" });
    expect(await button("Done")).toHaveFocus();
    await press("Save again");
    expect(saved.map(({ name }) => name)).toEqual([NAME, NAME]);
    const file = await (await fetch(saved[0]?.url ?? "")).arrayBuffer();
    expect([...(await readZip(new Uint8Array(file))).keys()]).toEqual([
      "manifest.json",
      "api.zip",
      "works/p-1/attempt-1.json",
    ]);
    // Escape is Done here: the file was handed over.
    await userEvent.keyboard("{Escape}");
    expect(on.onSaved).toHaveBeenCalledExactlyOnceWith(NAME);
    expect(on.onClose).not.toHaveBeenCalled();
  });

  it("closes by Cancel with no file, and what api still gives moves nothing", async () => {
    let give = () => {};
    at.work = () =>
      new Promise<void>((done) => {
        give = done;
      });
    const on = open();
    await screen.findByText("Works copied: 0 of 1");
    await press("Cancel");
    expect(on.onClose).toHaveBeenCalledOnce();
    cleanup();
    give();
    expect(on.onSaved).not.toHaveBeenCalled();
    expect(on.onFailed).not.toHaveBeenCalled();
  });

  it("stops for want of a connection, and Continue goes on", async () => {
    at.work = async () => {
      throw new ConnectError("down", Code.Unavailable);
    };
    open();
    await screen.findByRole("dialog", { name: "The export has stopped" });
    at.work = undefined;
    await press("Continue");
    await screen.findByRole("dialog", { name: "The file is ready" });
  });

  it("begins again while the works change, then gives up, and Try again begins anew", async () => {
    at.storedAt = "2026-11-10T11:00:00Z";
    let calls = 0;
    let give = () => {};
    at.work = async () => {
      calls += 1;
      if (calls === 2)
        await new Promise<void>((done) => {
          give = done;
        });
    };
    open();
    await screen.findByText(/^A work changed on another device meanwhile/);
    await waitFor(() => expect(calls).toBe(2));
    give();
    await screen.findByRole("dialog", { name: "The works are still changing" });
    expect(calls).toBe(4);
    at.storedAt = "2026-11-10T10:45:00Z";
    await press("Try again");
    await screen.findByRole("dialog", { name: "The file is ready" });
  });

  it("offers a reload where api writes another version of the format", async () => {
    at.version = "15";
    const on = open();
    await screen.findByRole("dialog", { name: "NovaTrail has been updated" });
    await press("Reload");
    expect(on.onReload).toHaveBeenCalledOnce();
  });

  it("says that the file could not be made, for a part of it or by api's refusal, which the session hears", async () => {
    at.work = async () => {
      at.storedAt = "2026-11-10T10:45:00Z";
    };
    const picture = KEPT.picture;
    KEPT.picture = "";
    const on = open();
    await screen.findByRole("dialog", { name: "The file could not be made" });
    expect(status()).toMatch(/^Something kept on this device/);
    expect(on.onFailed).not.toHaveBeenCalled();
    KEPT.picture = picture;
    at.fails = () => {
      throw new ConnectError("no", Code.NotFound, undefined, [
        { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.NO_PROFILE }) },
      ]);
    };
    await press("Try again");
    await waitFor(() => expect(on.onFailed).toHaveBeenCalledOnce());
    await screen.findByRole("dialog", { name: "The file could not be made" });
    expect(status()).not.toMatch(/^Something kept on this device/);
  });
});

describe("the ways into it", () => {
  it.each([
    [
      { what: "account" },
      "Export the account",
      "Every profile’s data",
      /^It holds every profile’s/,
    ],
    [
      { what: "profile", profile: create(ProfileSchema, { ...COMET, owner: true }) },
      "Export the profile",
      "Your data and works",
      /^It holds your work/,
    ],
    [
      { what: "profile", profile: COMET },
      "Export the profile",
      "Its data and works",
      /^It holds Comet’s work/,
    ],
  ] as const)("a row of Settings: %#", async (of, label, note, holds) => {
    shown(<ExportRow of={of} onFailed={() => {}} />);
    expect(screen.getByText(new RegExp(`^${note}`))).toBeTruthy();
    await press(label);
    await screen.findByRole("dialog", { name: "The file is ready" });
    expect(status()).toMatch(holds);
    expect(at.asked).toEqual([of.what === "account" ? "account" : Action.ADULT]);
    await press("Cancel");
    expect(screen.queryByRole("dialog")).toBeNull();
    await press(label);
    await press("Save the file");
    await press("Done");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await button(label)).toHaveFocus();
  });

  it("a question's Export first, which comes back to it with the copy named, and is forgotten with it", async () => {
    shown(<DeleteProfile profile={COMET} onDeleted={() => {}} onFailed={() => {}} />);
    await press("Delete profile");
    await press("Export first");
    // Closed with no file, the question is as it was.
    await press("Cancel");
    const asked = await screen.findByRole("alertdialog", { name: "Delete Comet’s profile?" });
    expect(asked).toHaveAccessibleDescription(/Export it first to keep the work\.$/);
    await press("Export first");
    await press("Save the file");
    await press("Back to the question");
    expect(await screen.findByRole("alertdialog")).toHaveAccessibleDescription(
      `You saved a copy: ${NAME}. Check that it is there and opens. Everything of it is deleted on every device, and the consent given for it is withdrawn.`,
    );
    expect(await button("Export again")).toBeTruthy();
    await press("Cancel");
    await press("Delete profile");
    expect(await button("Export first")).toBeTruthy();
  });

  it("a teen's own, by their own request, before the withdrawal; none to one whose parent agreed", async () => {
    const withdrawing = { onWithdrawn: () => {}, onFailed: () => {}, onClose: () => {} };
    shown(
      <OwnOff
        profile={create(ProfileSchema, { ...PEBBLE, deactivation: OFF })}
        onGrownUp={() => {}}
        {...withdrawing}
      />,
    );
    await press("Export my profile");
    await screen.findByText(/^It holds your work/);
    expect(at.asked).toEqual([Action.LEARNING]);
    await press("Save the file");
    await press("Back to the question");
    await press("Withdraw my consent");
    const asked = await screen.findByRole("alertdialog", {
      name: "Withdraw your consent, Pebble?",
    });
    expect(asked).toHaveAccessibleDescription(
      /^You saved a copy: novatrail-Pebble-2026-12-07\.zip/,
    );
    cleanup();
    shown(<WithdrawOwn learner={COMET} {...withdrawing} />);
    await screen.findByRole("alertdialog", { name: "Withdraw your consent, Comet?" });
    expect(screen.queryByRole("button", { name: /Export/ })).toBeNull();
  });

  it("a deactivated account's screen: the account's, and each teen's own", async () => {
    shown(
      <AccountOff
        account={DEACTIVATED}
        onSignOut={() => {}}
        onReactivated={() => {}}
        onDeleted={() => {}}
        onWithdrawn={() => {}}
        onFailed={() => {}}
      />,
    );
    await press("Export the account");
    await screen.findByText(/^It holds every profile’s/);
    await press("Cancel");
    await press("Export Pebble’s profile");
    await press("Save the file");
    await press("Done");
    expect(saved.map(({ name }) => name)).toEqual(["novatrail-Pebble-2026-12-07.zip"]);
    expect(at.asked).toEqual(["account", Action.LEARNING]);
  });
});
