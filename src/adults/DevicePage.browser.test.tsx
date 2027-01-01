// The page This device in the browser: what each profile keeps here and about how much, the
// profile with nothing here and the one that cannot be read, the warning of loss on every profile
// while api keeps no copy, with a consent that names the works kept too, the
// browser's estimate, persistent storage asked for and refused, Safari's seven days, and both
// erasures, each asked first, with the focus where it belongs.
import {
  ConsentNeed,
  type Profile,
  ProfileConsentSchema,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { SheetSubmission } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { KeyHolder } from "../ownkey/holder.ts";
import { KeyHolderProvider } from "../ownkey/OwnKeyContext.tsx";
import type { SiteStorage } from "../storage/browser.ts";
import { deviceKeyStore, keptKey } from "../storage/ownkey.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { readRegistry, setAccount } from "../storage/registry.ts";
import { profileDatabase } from "../storage/schema.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { WorksServer } from "../test/works.ts";
import { DevicePage } from "./DevicePage.tsx";

const OWNER = create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Ёжик" });
const OTHER = create(ProfileSchema, { profileId: "p2", owner: false, pseudonym: "Аня" });
/** A consent that names the works kept on the server. */
const consent = create(ProfileConsentSchema, { need: ConsentNeed.NONE });

function site(init: Partial<SiteStorage> = {}): SiteStorage {
  return {
    estimate: async () => ({ usage: 1_500_000, quota: 120_000_000_000 }),
    persisted: async () => false,
    persist: async () => false,
    ...init,
  };
}

/** A device where the owner has an unfinished attempt with a submission, and the other nothing. */
async function deviceWithWork() {
  const setup = memoryDevice();
  await setAccount(setup.device, "account-1");
  const profile = await addProfile(setup.device, "p1");
  await profile?.beginAttempt({ attemptId: "a1", digest: "d1" });
  // A context of about 20 kB, which the page counts.
  const context = { crop: { sheetBox: [1, 2, 3, 4] }, digest: "0".repeat(20_000) };
  await profile?.addSubmission("a1", context as unknown as SheetSubmission, 0);
  return setup;
}

function renderPage(
  device: ReturnType<typeof memoryDevice>["device"],
  {
    profiles = [OTHER, OWNER],
    storage = site(),
    onEraseAll = async () => "erased" as const,
    server = new WorksServer(),
    shell = false,
  }: {
    profiles?: readonly Profile[];
    storage?: SiteStorage;
    onEraseAll?: () => Promise<"erased" | "left" | "failed">;
    server?: WorksServer;
    shell?: boolean;
  } = {},
) {
  return render(
    inLanguage(
      <ApiProvider value={routedApi(server.routes)}>
        <DevicePage
          device={device}
          profiles={profiles}
          onEraseAll={onEraseAll}
          site={storage}
          shell={shell}
        />
      </ApiProvider>,
    ),
  );
}

const section = (name: string) => screen.getByRole("region", { name });

describe("the page This device", () => {
  it("names what each profile keeps here, the owner's first, and warns of its loss on each", async () => {
    const { device } = await deviceWithWork();
    // A consent that names the works kept is no copy there until the work's PutWork went.
    renderPage(device, { profiles: [OTHER, { ...OWNER, consent }] });
    expect(screen.getByRole("heading", { level: 1, name: "This device" })).toBeTruthy();
    expect(await screen.findByText("1 unfinished task")).toBeTruthy();
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Profile: Ёжик", "Profile: Аня"]);
    const owner = within(section("Profile: Ёжик"));
    expect(owner.getByText(/^Its data here takes about 2\d(\.\d)? kB$/)).toBeTruthy();
    const other = within(section("Profile: Аня"));
    expect(other.getByText("Nothing of this profile is kept on this device")).toBeTruthy();
    expect(other.queryByRole("button")).toBeNull();
    for (const name of ["Profile: Ёжик", "Profile: Аня"]) {
      expect(
        within(section(name)).getByText(
          "Works that have not reached the server yet are only on this device: if the site's data is erased, they are lost",
        ),
      ).toBeTruthy();
    }
    expect(
      screen.getByText(
        "The app takes about 1.5 MB here, of the 120 GB the browser gives it. This is the browser's estimate for the whole site",
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Safari erases it after seven days of use/)).toBeTruthy();
    expect(screen.getByText(/added to the Home Screen/)).toBeTruthy();
  });

  it("in the native shell speaks of the system and the second copy, not of a browser", async () => {
    const { device, backend } = await deviceWithWork();
    const settle = vi.fn(async () => true);
    Object.assign(backend, { settle });
    renderPage(device, { shell: true });
    expect(
      await screen.findByText(
        "The app takes about 1.5 MB here, of the 120 GB the system gives it. This is an estimate",
      ),
    ).toBeTruthy();
    expect(screen.getByText(/The system may erase the app's data by itself/)).toBeTruthy();
    expect(
      screen.getByText(/marks all of it to be left out of iCloud and other backups/),
    ).toBeTruthy();
    expect(
      within(section("Profile: Ёжик")).getByText(/if the app is deleted, they are lost$/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ask the browser to keep it" })).toBeNull();
    // The device's voices have words of their own, on Android and Linux alone.
    for (const name of ["Profile: Ёжик", "Profile: Аня", "Space", "Keeping the data"])
      expect(section(name).textContent).not.toMatch(/browser|Safari|Home Screen|site's/);
    await vi.waitFor(() => expect(settle).toHaveBeenCalled());
    const behind = "The second copy isn't complete yet. The device may be out of space";
    expect(screen.queryByText(behind)).toBeNull();
    cleanup();
    // A copy that could not be written whole is said.
    settle.mockResolvedValue(false);
    renderPage(device, { shell: true });
    expect(await screen.findByText(behind)).toBeTruthy();
  });

  it("warns of no loss once the server keeps each work as far as this device holds it", async () => {
    const { device } = await deviceWithWork();
    const profile = await openProfile(device, "p1");
    const server = new WorksServer();
    server.keep("a1");
    const at = server.at("a1") as string;
    await profile?.markStored("a1", { history: 0, submissions: 1, at });
    const warning =
      "Works that have not reached the server yet are only on this device: if the site's data is erased, they are lost";
    const shown = renderPage(device, {
      profiles: [
        { ...OTHER, consent },
        { ...OWNER, consent },
      ],
      server,
    });
    expect(await screen.findByText("1 unfinished task")).toBeTruthy();
    // The owner's one work is on the server; the other keeps nothing here to lose.
    for (const name of ["Profile: Ёжик", "Profile: Аня"]) {
      expect(within(section(name)).queryByText(warning)).toBeNull();
    }
    shown.unmount();
    // Put anew by another device, or erased: the mark is of a copy the server no longer keeps.
    server.keep("a1");
    const other = renderPage(device, { profiles: [{ ...OWNER, consent }], server });
    expect(await screen.findByText(warning)).toBeTruthy();
    other.unmount();
    // While api does not answer the device's own mark is all there is to say.
    server.failing = new ConnectError("the network failed", Code.Unavailable);
    const alone = renderPage(device, { profiles: [{ ...OWNER, consent }], server });
    expect(await screen.findByText("1 unfinished task")).toBeTruthy();
    expect(screen.queryByText(warning)).toBeNull();
    alone.unmount();
    // A stroke written since is on this device alone, and so is all of a profile whose consent names no works.
    const points = [{ x: 10, y: 10, t: 0, p: 0.5 }];
    await profile?.replaceHistory("a1", [
      { kind: "write", t: 1, stroke: { id: 1, kind: "pen", points } },
    ]);
    renderPage(device, { profiles: [OTHER, { ...OWNER, consent }] });
    expect(await screen.findByText("1 unfinished task")).toBeTruthy();
    for (const name of ["Profile: Ёжик", "Profile: Аня"]) {
      expect(within(section(name)).getByText(warning)).toBeTruthy();
    }
  });

  it("counts the work of a profile whose records cannot be read, and says the rest is unread", async () => {
    const { device, backend } = await deviceWithWork();
    backend.unreadable.add("submissions");
    renderPage(device, { profiles: [OWNER] });
    const owner = within(section("Profile: Ёжик"));
    expect(await owner.findByText("1 unfinished task")).toBeTruthy();
    expect(owner.getByText("The data of this profile on this device can't be read")).toBeTruthy();
    expect(owner.queryByText(/takes about/)).toBeNull();
  });

  it("says that a profile's data cannot be read, and still erases it", async () => {
    const { device, backend } = await deviceWithWork();
    backend.unreadable.add("attempts");
    renderPage(device, { profiles: [OWNER] });
    expect(
      await screen.findByText("The data of this profile on this device can't be read"),
    ).toBeTruthy();
    backend.unreadable.clear();
    await userEvent.click(
      screen.getByRole("button", { name: "Erase the profile's data on this device" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    expect(await screen.findByText("Nothing of this profile is kept on this device")).toBeTruthy();
  });

  it("says nothing of keeping the data when the browser has nothing to tell", async () => {
    const { device } = memoryDevice();
    renderPage(device, { profiles: [OWNER], storage: site({ persisted: async () => undefined }) });
    expect(await screen.findByRole("heading", { name: "Space" })).toBeTruthy();
    expect(screen.queryByText(/agreed to keep/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Ask the browser to keep it" })).toBeNull();
  });

  it("leaves out the estimate the browser does not give, and the button once it keeps the data", async () => {
    const { device } = memoryDevice();
    renderPage(device, {
      profiles: [OWNER],
      storage: site({ estimate: async () => undefined, persisted: async () => true }),
    });
    expect(await screen.findByText("The browser has agreed to keep the site's data")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Space" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ask the browser to keep it" })).toBeNull();
  });

  it.each([
    [true, "The browser has agreed to keep the site's data"],
    [false, "The browser didn't agree. The data is kept, but the browser may erase it"],
  ])(
    "asks the browser to keep the data on a press, and says what it said (%s)",
    async (yes, said) => {
      const { device } = memoryDevice();
      const persist = vi.fn(async () => yes);
      renderPage(device, { profiles: [OWNER], storage: site({ persist }) });
      expect(
        await screen.findByText("The browser hasn't agreed to keep the site's data"),
      ).toBeTruthy();
      expect(persist).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole("button", { name: "Ask the browser to keep it" }));
      await vi.waitFor(() =>
        expect(screen.getAllByRole("status").map((status) => status.textContent)).toContain(said),
      );
      expect(persist).toHaveBeenCalledOnce();
      // The line before the answer goes: it would contradict it.
      expect(screen.queryByText("The browser hasn't agreed to keep the site's data")).toBeNull();
      expect(screen.getAllByText(said)).toHaveLength(1);
    },
  );
});

describe("the erasures of the page", () => {
  it("asks before it erases a profile's data, gives the focus back on Cancel, and erases on Erase", async () => {
    const { device, backend } = await deviceWithWork();
    await addProfile(device, "p2");
    renderPage(device);
    await screen.findByText("1 unfinished task");
    const owner = within(section("Profile: Ёжик"));
    const button = owner.getByRole("button", { name: "Erase the profile's data on this device" });
    await userEvent.click(button);
    const question = owner.getByRole("group", {
      name: "Profile: Ёжик. Its unfinished work on this device is lost. So are its pages from paper, with their photos: they are kept only here and can’t be brought back. Nothing changes on the server",
    });
    expect(document.activeElement).toBe(within(question).getByRole("button", { name: "Erase" }));
    await userEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(document.activeElement).toBe(
      owner.getByRole("button", { name: "Erase the profile's data on this device" }),
    );
    expect(backend.databases.has(profileDatabase("p1"))).toBe(true);

    await userEvent.click(
      owner.getByRole("button", { name: "Erase the profile's data on this device" }),
    );
    await userEvent.click(owner.getByRole("button", { name: "Erase" }));
    expect(await owner.findByText("Nothing of this profile is kept on this device")).toBeTruthy();
    expect(owner.getByRole("status").textContent).toBe("Erased");
    expect(document.activeElement).toBe(owner.getByRole("heading", { level: 3 }));
    expect(backend.databases.has(profileDatabase("p1"))).toBe(false);
    expect(backend.databases.has(profileDatabase("p2"))).toBe(true);
  });

  it("says when not all of it was erased, and when nothing was", async () => {
    const { device, backend } = await deviceWithWork();
    backend.blocked.add(profileDatabase("p1"));
    renderPage(device, { profiles: [OWNER] });
    await screen.findByText("1 unfinished task");
    await userEvent.click(
      screen.getByRole("button", { name: "Erase the profile's data on this device" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    const owner = within(section("Profile: Ёжик"));
    await vi.waitFor(() =>
      expect(owner.getByRole("status").textContent).toBe(
        "Not all of it was erased. The app finishes at the next start",
      ),
    );
    expect((await readRegistry(device))?.databases.get(profileDatabase("p1"))?.erase).toBe(true);
    // The page says it of the profile too, and keeps the button to erase again.
    expect(
      await owner.findByText("Not all of it was erased. The app finishes at the next start", {
        selector: "p:not([role])",
      }),
    ).toBeTruthy();
    expect(owner.queryByText("Nothing of this profile is kept on this device")).toBeNull();
    backend.blocked.clear();
    await userEvent.click(
      owner.getByRole("button", { name: "Erase the profile's data on this device" }),
    );
    await userEvent.click(owner.getByRole("button", { name: "Erase" }));
    expect(await owner.findByText("Nothing of this profile is kept on this device")).toBeTruthy();
    expect(owner.getByRole("status").textContent).toBe("Erased");
    cleanup();

    const other = await deviceWithWork();
    other.backend.refuseWrites = true;
    renderPage(other.device, { profiles: [OWNER] });
    await userEvent.click(
      await screen.findByRole("button", { name: "Erase the profile's data on this device" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Nothing was erased. Try again");
    expect(other.backend.databases.has(profileDatabase("p1"))).toBe(true);
  });

  it("asks before it erases everything, and says when the sign-out did not go through", async () => {
    const { device } = memoryDevice();
    const onEraseAll = vi.fn(async () => "failed" as const);
    renderPage(device, { profiles: [OWNER], onEraseAll });
    await userEvent.click(screen.getByRole("button", { name: "Erase everything on this device" }));
    expect(
      screen.getByRole("group", {
        name: "Everything the app keeps on this device is lost: the work of every profile and the language of the device. Pages from paper, with their photos, are kept only here and can’t be brought back. The app signs out, and nothing changes on the server",
      }),
    ).toBeTruthy();
    expect(onEraseAll).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Erase" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "The sign-out didn't go through, so nothing was erased. Try again",
    );
    expect(onEraseAll).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Erase everything on this device" }),
    );
  });
});

describe("the own key on the page This device", () => {
  const ADULT = { ...OWNER, ageCategory: "adult" };
  // A synthetic key: no provider issued it.
  const KEY = { provider: "anthropic", name: "Anthropic", key: "sk-ant-synthetic-0000-a1b2" };

  async function keyed(keep: boolean) {
    const { device } = await deviceWithWork();
    const holder = new KeyHolder(deviceKeyStore(device));
    await holder.open("p1");
    await holder.connect("p1", KEY, keep);
    render(
      inLanguage(
        <ApiProvider value={routedApi(new WorksServer().routes)}>
          <KeyHolderProvider holder={holder}>
            <DevicePage
              device={device}
              profiles={[OTHER, ADULT]}
              onEraseAll={async () => "erased"}
              site={site()}
            />
          </KeyHolderProvider>
        </ApiProvider>,
      ),
    );
    return { device, holder };
  }

  it("names the key kept at the owner profile by its provider and last four, and removes it, asked first", async () => {
    const { device, holder } = await keyed(true);
    const owner = within(section("Profile: Ёжик"));
    expect(
      await owner.findByText(
        "Its own AI key is kept on this device: a key of Anthropic ending in a1b2",
      ),
    ).toBeTruthy();
    expect(document.body.textContent).not.toContain(KEY.key);
    expect(within(section("Profile: Аня")).queryByText(/own AI key/)).toBeNull();
    await userEvent.click(owner.getByRole("button", { name: "Remove key" }));
    await userEvent.click(owner.getByRole("button", { name: "Erase" }));
    expect(await owner.findByText("The key is removed")).toBeTruthy();
    expect(owner.queryByText(/own AI key is kept/)).toBeNull();
    expect(await keptKey(device, "p1")).toBeUndefined();
    expect(holder.routeFields("p1")).toEqual({});
    cleanup();
  });

  it("names no key that is in memory alone, and takes it from memory with the profile's data", async () => {
    const { holder } = await keyed(false);
    const owner = within(section("Profile: Ёжик"));
    expect(await owner.findByText("1 unfinished task")).toBeTruthy();
    expect(owner.queryByText(/own AI key is kept/)).toBeNull();
    expect(holder.routeFields("p1")).toEqual({ ownKeyProvider: "anthropic" });
    await userEvent.click(
      owner.getByRole("button", { name: "Erase the profile's data on this device" }),
    );
    await userEvent.click(owner.getByRole("button", { name: "Erase" }));
    expect(await owner.findByText("Erased")).toBeTruthy();
    expect(holder.routeFields("p1")).toEqual({});
    cleanup();
  });
});
