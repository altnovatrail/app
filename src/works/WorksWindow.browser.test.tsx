// The window of the works on the server, with api in memory and a device in memory: where each work
// lies and why one was not sent, a work's picture, its erasure asked first and answered by the cover,
// the window as large while it loads, fails or is empty, and the ways into it — a row of the profile's
// page for the adult who decides, with how many there are, and of the menu of a teen who does.
import {
  ConsentGiver,
  ConsentNeed,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { HistoryEvent } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { type Learner, LearnerProvider } from "../account/AccountGate.tsx";
import { WorkStorage } from "../adults/WorkStorage.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import { LearnerMenu } from "../app/LearnerMenu.tsx";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { overflows, settledViolations, smallTargets } from "../test/a11y.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { stroke } from "../test/ink.ts";
import { inLanguage } from "../test/language.tsx";
import { WorksServer } from "../test/works.ts";
import { WorksWindow } from "./WorksWindow.tsx";

beforeEach(() => page.viewport(834, 1112));
afterEach(() => cleanup());

const ink = (n: number): HistoryEvent[] =>
  Array.from({ length: n }, (_, i) => stroke(i + 1, 100 * (i + 1), 1000 * i));

async function png(): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = new OffscreenCanvas(420, 150);
  canvas.getContext("2d")?.fillRect(40, 40, 200, 6);
  return new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
}

/** A device and a server with a work of each kind: where it lies, and why one is here alone. */
async function works() {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  const profile = await addProfile(device, "p1");
  if (profile === undefined) throw new Error("no profile database");
  const server = new WorksServer();
  const picture = await png();
  const hold = async (attemptId: string, n: number) => {
    await profile.beginAttempt({ attemptId, digest: "d1" });
    await profile.replaceHistory(attemptId, ink(n));
  };
  const put = async (attemptId: string, held: number | undefined, n = 2) => {
    server.keep(attemptId, { history: ink(n), picture });
    server.titles.set(attemptId, `Module of ${attemptId}`);
    if (held === undefined) return;
    await hold(attemptId, held);
    await profile.markStored(attemptId, {
      history: Math.min(held, n),
      submissions: 0,
      at: server.at(attemptId) as string,
    });
  };
  await put("both", 2);
  await put("far", undefined);
  await put("newer", 3);
  await put("older", 1, 1);
  server.keep("older", { history: ink(2), picture });
  await put("own", 2);
  await profile.markParted("own");
  await hold("offline", 1);
  await profile.markUnsent("offline", "offline");
  await hold("large", 1);
  await profile.markUnsent("large", "too-large");
  await hold("next", 1);
  await hold("ended", 1);
  await profile.endAttempt("ended");
  await put("gone", 2);
  server.works.delete("gone");
  return { device, profile, server };
}

function shown(
  { device, server }: Awaited<ReturnType<typeof works>>,
  { language = "en" as const, action = Action.ADULT as Action.ADULT | Action.LEARNING } = {},
) {
  const onClose = vi.fn();
  render(
    inLanguage(
      <ApiProvider value={routedApi(server.routes)}>
        <WorksWindow
          profileId="p1"
          name="Comet"
          action={action}
          device={device}
          onClose={onClose}
        />
      </ApiProvider>,
      language,
    ),
  );
  return { onClose, dialog: screen.getByRole("dialog", { name: "Works on the server" }) };
}

const texts = (group: string) =>
  [...within(screen.getByRole("region", { name: group })).getAllByRole("listitem")].map(
    (item) => item.querySelector(".nt-works-where")?.textContent,
  );

describe("the works on the server", () => {
  it("says honestly where each work lies, and why one is on this device alone", async () => {
    const setup = await works();
    const { dialog } = shown(setup);
    expect(await screen.findByText(/^Comet · 5 works, /)).toBeTruthy();
    // The newest first, as api gives them.
    expect(texts("On the server")).toEqual([
      "On the server from another device; this one keeps its own",
      "On the server; this device has an earlier one",
      "On the server; the latest writing is only on this device so far",
      "On the server, not on this device",
      "On the server and on this device",
    ]);
    expect(texts("Only on this device").sort()).toEqual([
      "Erased from the server",
      "Goes to the server with the next check",
      "Not sent yet",
      "Not sent yet: no connection",
      "Too large for the server",
    ]);
    expect(within(dialog).getByText("Module of both")).toBeTruthy();
    expect(await settledViolations()).toEqual([]);
    expect(smallTargets()).toEqual([]);
    expect(overflows()).toEqual([]);
  });

  it("opens a work's picture in a box that keeps its place, read again after a failure", async () => {
    const setup = await works();
    shown(setup);
    const row = await screen.findByRole("button", { name: /^Module of both/ });
    setup.server.failing = new ConnectError("the network failed", Code.Unavailable);
    await userEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    const box = document.querySelector(".nt-works-picture") as HTMLElement;
    const { height } = box.getBoundingClientRect();
    await userEvent.click(await within(box).findByRole("button", { name: "Try again" }));
    setup.server.failing = undefined;
    await userEvent.click(await within(box).findByRole("button", { name: "Try again" }));
    const picture = await screen.findByRole("img", { name: "The work as it was written" });
    await waitFor(() => expect((picture as HTMLImageElement).naturalWidth).toBe(248));
    expect(box.getBoundingClientRect().height).toBe(height);
    await userEvent.click(row);
    expect(document.querySelector(".nt-works-picture")).toBeNull();
  });

  it("erases one after the question, the cover standing meanwhile, and leaves the copy here", async () => {
    const setup = await works();
    shown(setup);
    await userEvent.click(await screen.findByRole("button", { name: /^Module of both/ }));
    await userEvent.click(screen.getByRole("button", { name: "Erase from the server" }));
    const ask = screen.getByRole("alertdialog", { name: "Erase this work from the server?" });
    expect(within(ask).getByText("The copy on this device stays.")).toBeTruthy();
    expect(await settledViolations()).toEqual([]);
    await userEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    expect(setup.server.works.has("both")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Erase from the server" }));
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    setup.server.before = () => held;
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    await waitFor(() => expect(screen.getAllByText("Erasing…")).toHaveLength(2));
    release();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(await screen.findByText(/^Comet · 4 works, /)).toBeTruthy();
    expect(setup.server.works.has("both")).toBe(false);
    // Here still, and not sent again by itself.
    expect((await setup.profile.work("both"))?.history).toHaveLength(2);
    expect((await setup.profile.mark("both"))?.unsent).toBe("erased");
    expect(texts("Only on this device")).toContain("Erased from the server");
  });

  it("says before one that is not here is erased that nobody may bring it back, and why it was not", async () => {
    const setup = await works();
    shown(setup);
    await userEvent.click(await screen.findByRole("button", { name: /^Module of far/ }));
    await userEvent.click(screen.getByRole("button", { name: "Erase from the server" }));
    expect(screen.getByText(/nobody can bring it back/)).toBeTruthy();
    setup.server.failing = new ConnectError("the network failed", Code.Unavailable);
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    setup.server.failing = undefined;
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(setup.server.works.has("far")).toBe(false);
  });

  it("is as large while it loads, fails or is empty", async () => {
    const setup = await works();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    setup.server.before = () => held;
    setup.server.failing = new ConnectError("the network failed", Code.Unavailable);
    const { dialog, onClose } = shown(setup);
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    const size = () => {
      const { width, height } = dialog.getBoundingClientRect();
      return [width, height];
    };
    expect(size()).toEqual([480, 640]);
    expect(within(dialog).getByText("Loading")).toBeTruthy();
    release();
    expect((await within(dialog).findByRole("alert")).textContent).toBe("No connection.");
    expect(size()).toEqual([480, 640]);
    setup.server.failing = undefined;
    setup.server.works.clear();
    const { profile } = setup;
    for (const { attemptId } of await profile.heldWorks()) await profile.attemptEnded(attemptId);
    await userEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
    expect(await within(dialog).findByText("No works on the server yet")).toBeTruthy();
    expect(size()).toEqual([480, 640]);
    expect(await settledViolations()).toEqual([]);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("the ways to the list", () => {
  it("is a row of the page of a profile an adult decides about, with how many there are", async () => {
    const setup = await works();
    const profile = create(ProfileSchema, {
      profileId: "p1",
      pseudonym: "Comet",
      workStorage: true,
    });
    render(
      inLanguage(
        <ApiProvider value={routedApi(setup.server.routes)}>
          <WorkStorage
            profile={profile}
            device={setup.device}
            onSaved={() => {}}
            onFailed={() => {}}
          />
        </ApiProvider>,
      ),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Works on the server 5" }));
    await userEvent.click(await screen.findByRole("button", { name: /^Module of far/ }));
    await userEvent.click(screen.getByRole("button", { name: "Erase from the server" }));
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    const row = screen.getByRole("button", { name: "Works on the server 4" });
    expect(document.activeElement).toBe(row);
  });

  it("is a row of the menu of a learner who decides, while the storage is on", async () => {
    const setup = await works();
    const learner = (workStorage: boolean) =>
      ({
        learner: create(ProfileSchema, {
          profileId: "p1",
          pseudonym: "Sam",
          ageCategory: "from_consent_to_18",
          consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
          workStorage,
          workStorageGiver: ConsentGiver.LEARNER,
        }),
        device: setup.device,
        askKeeping: () => {},
      }) as unknown as Learner;
    const menu = (on: boolean) =>
      render(
        inLanguage(
          <ApiProvider value={routedApi(setup.server.routes)}>
            <LearnerProvider value={learner(on)}>
              <LearnerMenu />
            </LearnerProvider>
          </ApiProvider>,
        ),
      );
    const off = menu(false);
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    expect(screen.queryByRole("button", { name: "My works on the server" })).toBeNull();
    off.unmount();
    menu(true);
    await userEvent.click(screen.getByRole("button", { name: "Sam, profile menu" }));
    await userEvent.click(screen.getByRole("button", { name: "My works on the server" }));
    expect(await screen.findByText(/^Sam · 5 works, /)).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Profile menu" })).toBeNull();
  });
});
