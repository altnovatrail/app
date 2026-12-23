// A learner's own text as their profile opens, in the browser, against api on connect-es's router: the
// first opening, the voicing by itself and by its button, the whole text, a newer version over Home
// alone, a teen who agreed themselves, and a text that never came, which stops nobody.
import {
  ConsentGiver,
  ConsentNeed,
  type Profile,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { HOME, type Route } from "../app/router.ts";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSpeech, voice } from "../test/speech.ts";
import "../theme/theme.css";
import { SpeechProvider } from "../voice/VoicingContext.tsx";
import { LearnerTextFirst, TEXT_WAIT_MS } from "./LearnerText.tsx";

afterEach(cleanup);

const LESSON: Route = { ...HOME, screen: "lesson" };

function learner(over: Exclude<MessageInitShape<typeof ProfileSchema>, Profile> = {}): Profile {
  return create(ProfileSchema, {
    profileId: "c1",
    pseudonym: "Comet",
    ageCategory: "under_13",
    consent: { giver: ConsentGiver.PARENT, need: ConsentNeed.NONE },
    ...over,
  });
}

/** A device signed in; the profile's own record is there only once something of it was kept. */
async function deviceOf(id: string, added = false): Promise<Device> {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  if (added) await addProfile(device, id);
  return device;
}

const read = async (device: Device, id: string) =>
  (await openProfile(device, "c1"))?.noticeRead(id);

/** The profile's screens, a word in their place, behind the text of the version given. */
function opened(
  profile: Profile,
  device: Device,
  { route = HOME, agreed = false, version = (): number | undefined | Promise<undefined> => 1 } = {},
) {
  const speech = fakeSpeech([voice("Samantha", "en-US", { isDefault: true })]);
  const onWhole = vi.fn();
  const api = routedApi((router) =>
    router.service(LegalService, {
      getLegalTexts: async () => {
        const now = await version();
        if (now === undefined) throw new ConnectError("down", Code.Internal);
        return {
          texts: ["child-notice", "teen-notice"].map((id) => ({
            id,
            version: now,
            inForceSince: "2026-12-17",
            body: "# For you\n",
            summary: `NovaTrail keeps your work. Version ${now}.`,
            summaryLanguage: "en",
          })),
        };
      },
    }),
  );
  const tree = (at: Route, as = profile) =>
    inLanguage(
      <SpeechProvider value={speech.speech}>
        <ApiProvider value={api}>
          <LearnerTextFirst
            learner={as}
            agreed={agreed}
            device={device}
            route={at}
            onSaved={() => {}}
            onFailed={() => {}}
            onWhole={onWhole}
          >
            <p>The home</p>
          </LearnerTextFirst>
        </ApiProvider>
      </SpeechProvider>,
    );
  const { rerender } = render(tree(route));
  return { speech, onWhole, go: (at: Route, as?: Profile) => rerender(tree(at, as)) };
}

describe("a learner's own text at the opening of their profile", () => {
  it("stands before the home once, a sentence a line, is read by its button, and opens whole", async () => {
    const device = await deviceOf("c1");
    const { speech, onWhole } = opened(learner(), device);
    const frame = await screen.findByRole("region", { name: "For you" });
    expect(screen.getByRole("heading", { level: 1, name: "For you" })).toBeVisible();
    expect(screen.getByText("Comet, this is what NovaTrail does with your work.")).toBeVisible();
    expect([...frame.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      "NovaTrail keeps your work.",
      "Version 1.",
    ]);
    expect(screen.queryByText("The home")).toBeNull();
    // The profile's voicing is off: the text is said only on a press.
    expect(speech.texts()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Read aloud" }));
    expect(speech.texts()).toEqual(["NovaTrail keeps your work.", "Version 1."]);
    await userEvent.click(screen.getByRole("button", { name: "Read the whole text" }));
    expect(onWhole).toHaveBeenCalledExactlyOnceWith("child-notice");
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(await screen.findByText("The home")).toBeVisible();
    await vi.waitFor(async () => expect(await read(device, "child-notice")).toBe(1));
    cleanup();
    opened(learner(), device);
    expect(await screen.findByText("The home")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "For you" })).toBeNull();
  });

  it("is said by itself, once, where the profile's voicing is on", async () => {
    const profile = learner({ presentationStyle: { voicing: { enabled: true } } });
    const { speech } = opened(profile, await deviceOf("c1"));
    await screen.findByRole("region", { name: "For you" });
    await vi.waitFor(() =>
      expect(speech.texts()).toEqual(["NovaTrail keeps your work.", "Version 1."]),
    );
  });

  it("says why it cannot be read aloud", async () => {
    const { speech } = opened(learner(), await deviceOf("c1"));
    await screen.findByRole("region", { name: "For you" });
    speech.list([voice("Milena", "ru-RU")]);
    const button = screen.getByRole("button", { name: "Read aloud" });
    await vi.waitFor(() => expect(button).toHaveAccessibleDescription(/no voice/));
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  it("comes again at a newer version over Home alone, never over work", async () => {
    const device = await deviceOf("c1", true);
    await (await openProfile(device, "c1"))?.readNotice("child-notice", 1);
    const { go } = opened(learner(), device, { route: LESSON, version: () => 2 });
    expect(await screen.findByText("The home")).toBeVisible();
    await new Promise((done) => setTimeout(done, 100));
    expect(screen.queryByRole("heading", { name: "For you" })).toBeNull();
    go(HOME);
    await userEvent.click(await screen.findByRole("button", { name: "Got it" }));
    expect(await screen.findByText("The home")).toBeVisible();
    await vi.waitFor(async () => expect(await read(device, "child-notice")).toBe(2));
  });

  it("is kept as read for a teen who has just agreed themselves, shown to one who agreed before, and none for an adult", async () => {
    const device = await deviceOf("c1");
    const teen = learner({
      ageCategory: "from_consent_to_18",
      consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
    });
    opened(teen, await deviceOf("c1"));
    expect(await screen.findByRole("heading", { level: 1, name: "For you" })).toBeVisible();
    cleanup();
    opened(teen, device, { agreed: true });
    expect(await screen.findByText("The home")).toBeVisible();
    await vi.waitFor(async () => expect(await read(device, "teen-notice")).toBe(1));
    cleanup();
    opened(learner({ ageCategory: "adult", owner: true }), device);
    expect(screen.getByText("The home")).toBeVisible();
  });

  it("comes over no work when the learner's category changes, and at Home then", async () => {
    const device = await deviceOf("c1", true);
    await (await openProfile(device, "c1"))?.readNotice("child-notice", 1);
    const { go } = opened(learner(), device, { route: LESSON });
    const home = await screen.findByText("The home");
    const teen = learner({ ageCategory: "from_13_to_consent" });
    go(LESSON, teen);
    await new Promise((done) => setTimeout(done, 100));
    expect(screen.getByText("The home")).toBe(home);
    go(HOME, teen);
    expect(await screen.findByRole("heading", { level: 1, name: "For you" })).toBeVisible();
  });

  it("waits for a text that does not come no longer than its deadline", async () => {
    opened(learner(), await deviceOf("c1"), { version: () => new Promise(() => {}) });
    await screen.findByRole("button", { name: "Got it" });
    expect(
      await screen.findByText("The home", undefined, { timeout: TEXT_WAIT_MS + 3000 }),
    ).toBeVisible();
  });

  it("lets the profile open when the text did not come, on a device that keeps nothing too", async () => {
    const { device } = memoryDevice();
    let release: (none: undefined) => void = () => {};
    const held = new Promise<undefined>((done) => (release = done));
    opened(learner(), device, { version: () => held });
    expect(await screen.findByRole("button", { name: "Got it" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    release(undefined);
    expect(await screen.findByText("The home")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "For you" })).toBeNull();
  });
});
