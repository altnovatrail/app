// A build older than the service, by each way it learns of it: on the site a reload is offered, in
// the native shell the app's update, in a window that closes nothing under it and can be put off.
import { act, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { useApi } from "../api/ApiContext.tsx";
import { parseFailure } from "../api/failure.ts";
import { sayingStale } from "../api/interceptors.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import { SHELL_ORIGIN } from "../shell/shell.ts";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { CACHE, CACHE_SCHEMA, PROFILE_SCHEMA, profileDatabase } from "../storage/schema.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSignIn } from "../test/signin.ts";
import { Boot } from "./Boot.tsx";
import { ReadFailed } from "./Screens.tsx";

const SITE = "https://app.example.org";
const FILE = {
  format: 2,
  api: "https://api.example.org",
  widgets: "https://widgets.example.net",
  signIn: {
    service: "firebase",
    apiKey: "synthetic-web-api-key",
    authDomain: "example-project.firebaseapp.com",
    projectId: "example-project",
    appId: "synthetic-web-app-id",
  },
};
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** A screen with work on it, whose buttons meet each refusal of an older build. */
function Work() {
  const api = useApi();
  const packages = usePackages();
  const [came, setCame] = useState("");
  const ask = (call: () => unknown) => () =>
    void (async () => call())().catch((reason) => setCame(parseFailure(reason).kind));
  return (
    <main>
      <h1>A task</h1>
      <input aria-label="answer" />
      <p>came: {came}</p>
      <button type="button" onClick={ask(() => api.account.getAccount({}))}>
        ask
      </button>
      <button type="button" onClick={ask(() => api.account.exportAccount({}, sayingStale()))}>
        export
      </button>
      <button
        type="button"
        onClick={ask(() => packages.views.parseView(new TextEncoder().encode("{}"), "99.0"))}
      >
        view
      </button>
    </main>
  );
}

function start(origin: string, { device } = memoryDevice()) {
  return render(
    <Boot
      signIn={() => fakeSignIn()}
      framed={false}
      origin={origin}
      languages={["en"]}
      device={device}
      fetcher={async () => json(FILE)}
      // A path the service does not know, which Connect reads as unimplemented.
      apiFetch={async () => new Response(null, { status: 404 })}
    >
      <Work />
    </Boot>,
  );
}

const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));
const update = () => screen.queryByRole("dialog", { name: "Update the app" });
/** The page out of sight and back, as the system tells it. */
function away() {
  const state = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  state.mockRestore();
  document.dispatchEvent(new Event("visibilitychange"));
}

const nativePromise = vi.fn<(...call: unknown[]) => Promise<unknown>>();
beforeEach(() => {
  nativePromise.mockReset().mockResolvedValue({ opened: true });
  vi.stubGlobal("Capacitor", { nativePromise });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a build older than the service", () => {
  it.each(["ask", "view"])("on the site offers a reload and no update: %s", async (way) => {
    start(SITE);
    await press(way);
    await screen.findByText("came: stale");
    expect(screen.getByRole("status").textContent).toContain("There is a new version of the app");
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    expect(update()).toBeNull();
  });

  it.each(["ask", "view"])("in the shell offers the update and no reload: %s", async (way) => {
    start(SHELL_ORIGIN);
    await userEvent.fill(await screen.findByRole("textbox", { name: "answer" }), "42");
    await press(way);
    await screen.findByRole("dialog", { name: "Update the app" });
    expect(screen.getByText(/If the update isn't there yet, look again later/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("Reload");
    // A key meant for the field the window came over presses nothing in it.
    await userEvent.keyboard(" {Enter}");
    expect(nativePromise).not.toHaveBeenCalled();
    expect(update()).not.toBeNull();
    // What is under the window stays as it was.
    await press("Not now");
    expect(update()).toBeNull();
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "answer" }).value).toBe("42");
  });

  it("in the shell cannot be put off where a newer build has opened the work: none would be kept", async () => {
    const memory = memoryDevice();
    await setAccount(memory.device, "account-1");
    await addProfile(memory.device, "p1");
    start(SHELL_ORIGIN, memory);
    await screen.findByRole("heading", { name: "A task" });
    await act(async () => {
      await memory.backend.open(
        profileDatabase("p1"),
        { version: PROFILE_SCHEMA.version + 1, stores: {} },
        { create: true, onLost: () => {} },
      );
    });
    await screen.findByRole("dialog", { name: "Update the app" });
    expect(screen.getByText(/this one can't open its work.* Nothing is erased/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("Everything done is saved");
    expect(screen.queryByRole("button", { name: "Not now" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(update()).not.toBeNull();
  });

  it("in the shell can be put off where a newer build has opened the cache alone", async () => {
    const memory = memoryDevice();
    await memory.device.connect(CACHE, CACHE_SCHEMA, true);
    start(SHELL_ORIGIN, memory);
    await screen.findByRole("heading", { name: "A task" });
    await act(async () => {
      await memory.backend.open(
        CACHE,
        { version: CACHE_SCHEMA.version + 1, stores: {} },
        { create: true, onLost: () => {} },
      );
    });
    await press("Not now");
    expect(update()).toBeNull();
  });

  it("put off, stays away until the app has been out of sight and is refused again", async () => {
    start(SHELL_ORIGIN);
    await press("ask");
    await screen.findByRole("dialog", { name: "Update the app" });
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(update()).toBeNull());
    await press("view");
    // That nothing comes is the check, so a pause, not a wait for a change.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(update()).toBeNull();
    act(away);
    expect(update()).toBeNull();
    await press("ask");
    expect(await screen.findByRole("dialog", { name: "Update the app" })).toBeTruthy();
  });

  it("opens TestFlight, stays till it is put off, and says when nothing opened", async () => {
    start(SHELL_ORIGIN);
    await press("ask");
    await press("Open TestFlight");
    expect(nativePromise).toHaveBeenCalledExactlyOnceWith("TestFlight", "open", {});
    expect(update()).not.toBeNull();
    const unopened = "TestFlight didn't open. Open it from the Home Screen";
    expect(screen.queryByText(unopened)).toBeNull();
    nativePromise.mockResolvedValueOnce({ opened: false });
    await press("Open TestFlight");
    expect((await screen.findByText(unopened)).getAttribute("role")).toBe("status");
    await press("Open TestFlight");
    await vi.waitFor(() => expect(screen.queryByText(unopened)).toBeNull());
  });

  it("leaves the export to its own window in the shell, and not on the site", async () => {
    const shell = start(SHELL_ORIGIN);
    await press("export");
    await screen.findByText("came: stale");
    expect(update()).toBeNull();
    shell.unmount();
    start(SITE);
    await press("export");
    expect(await screen.findByRole("button", { name: "Reload" })).toBeTruthy();
  });

  it("takes a file of the build that did not load for no newer build in the shell", async () => {
    start(SHELL_ORIGIN);
    await screen.findByRole("heading", { name: "A task" });
    const event = new Event("vite:preloadError", { cancelable: true });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
    expect(update()).toBeNull();
    expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
  });

  it("leaves the way to the update on a screen whose read failed so", async () => {
    const onRetry = vi.fn();
    render(inLanguage(<ReadFailed failure={{ kind: "stale" }} onRetry={onRetry} shell />));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Update the app");
    nativePromise.mockResolvedValueOnce({ opened: false });
    await press("Open TestFlight");
    expect(await screen.findByText(/^TestFlight didn't open/)).toBeTruthy();
    await press("Try again");
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
