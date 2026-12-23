// Keeping a learner's works on the server, asked of the learner, against api on connect-es's router:
// from the menu, in place of the home where an adult had switched it on, and answered by the
// browser's signal; a yes under the version shown, a no with or without a request, a text changed, a
// failure, and the export offered first.
import {
  AccountService,
  ConsentGiver,
  ConsentNeed,
  ProfileSchema,
  type SetWorkStorageRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { StorageProvider } from "../boot/Boot.tsx";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { type KeepFrom, KeepWorks, optsOut } from "./KeepWorks.tsx";

afterEach(cleanup);

/** Pebble, 16, who gave their own consent; their works kept by a parent's word. */
const PEBBLE = create(ProfileSchema, {
  profileId: "c3",
  pseudonym: "Pebble",
  ageCategory: "from_consent_to_18",
  consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
  workStorage: true,
  workStorageGiver: ConsentGiver.PARENT,
});

function asked(
  from: KeepFrom,
  {
    version = () => 3 as number | undefined,
    fails = [] as ConnectError[],
    texts = true,
    kept = from !== "menu",
  }: {
    kept?: boolean;
    version?: () => number | undefined;
    fails?: ConnectError[];
    texts?: boolean;
  } = {},
) {
  const sent: SetWorkStorageRequest[] = [];
  const on = { onSwitched: vi.fn(), onFailed: vi.fn(), onLeave: vi.fn(), onWhole: vi.fn() };
  const api = routedApi((router) => {
    router.service(LegalService, {
      getLegalTexts: () => {
        const now = version();
        if (now === undefined) throw new ConnectError("down", Code.Internal);
        return {
          texts: texts
            ? [
                {
                  id: "storage-consent",
                  version: now,
                  inForceSince: "2026-12-17",
                  body: "# Keeping works\n",
                  summary: `Works kept, version ${now}.`,
                  summaryLanguage: "en",
                },
              ]
            : [],
        };
      },
    });
    router.service(AccountService, {
      setWorkStorage: (request) => {
        sent.push(request);
        const failure = fails.shift();
        if (failure !== undefined) throw failure;
        return {
          profile: {
            ...PEBBLE,
            workStorage: request.enabled,
            workStorageGiver: request.enabled ? ConsentGiver.LEARNER : ConsentGiver.UNSPECIFIED,
          },
        };
      },
    });
  });
  render(
    inLanguage(
      <StorageProvider value={{ device: memoryDevice().device, signIn: "failed" }}>
        <ApiProvider value={api}>
          <KeepWorks
            learner={create(ProfileSchema, { ...PEBBLE, workStorage: kept })}
            from={from}
            {...on}
          />
        </ApiProvider>
      </StorageProvider>,
    ),
  );
  return { sent, on };
}

const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

describe("keeping the works on the server, asked of the learner", () => {
  it("sends their yes under the version they read, by their own request", async () => {
    const { sent, on } = asked("menu");
    await screen.findByText("Works kept, version 3.");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Keep your works on our server?",
    );
    expect(screen.queryByRole("button", { name: "Export my profile first" })).toBeNull();
    await press("Read the whole text");
    expect(on.onWhole).toHaveBeenCalledOnce();
    await press("Yes, keep them");
    await vi.waitFor(() => expect(on.onSwitched).toHaveBeenCalledOnce());
    expect(sent).toMatchObject([
      {
        profileId: "c3",
        action: Action.LEARNING,
        enabled: true,
        text: { id: "storage-consent", version: 3 },
      },
    ]);
  });

  it("sends nothing for a no from the menu, where nothing is kept", async () => {
    const { sent, on } = asked("menu");
    await press("No, don’t keep them");
    expect(on.onLeave).toHaveBeenCalledOnce();
    expect(sent).toEqual([]);
    expect(screen.queryByRole("button", { name: "Not now" })).toBeNull();
    cleanup();
    // Switched on in another tab meanwhile: the no is sent.
    const other = asked("menu", { kept: true });
    await press("No, don’t keep them");
    await vi.waitFor(() => expect(other.sent).toMatchObject([{ enabled: false }]));
    expect(other.on.onLeave).not.toHaveBeenCalled();
  });

  it("switches off what an adult had switched on, with the export offered first and no wait for the text", async () => {
    const { sent, on } = asked("confirm", { version: () => undefined });
    expect(
      await screen.findByText(
        "No: the copies on our server are erased. Finished works are only there: if you want them, export your profile first.",
      ),
    ).toBeVisible();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Yes, keep them" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes, keep them" }), { force: true });
    expect(sent).toEqual([]);
    await press("Export my profile first");
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await press("No, don’t keep them");
    await vi.waitFor(() => expect(on.onSwitched).toHaveBeenCalledOnce());
    expect(sent).toMatchObject([{ action: Action.LEARNING, enabled: false }]);
    expect(sent[0]?.text).toBeUndefined();
    expect(on.onLeave).not.toHaveBeenCalled();
  });

  it("takes the browser's signal as the no: it says so and asks nothing", async () => {
    const { sent, on } = asked("signal");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "We stop keeping your works",
    );
    expect(screen.queryByRole("button", { name: "Yes, keep them" })).toBeNull();
    expect(screen.getByRole("button", { name: "Export my profile first" })).toBeVisible();
    await press("Not now");
    expect(on.onLeave).toHaveBeenCalledOnce();
    expect(sent).toEqual([]);
    await press("OK");
    await vi.waitFor(() => expect(on.onSwitched).toHaveBeenCalledOnce());
    expect(sent).toMatchObject([{ enabled: false }]);
  });

  it("shows a text changed again before a yes, and says a failure", async () => {
    let version = 3;
    const stale = new ConnectError("refused", Code.FailedPrecondition, undefined, [
      { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.TEXT_NOT_CURRENT }) },
    ]);
    const { sent, on } = asked("confirm", {
      version: () => version,
      fails: [stale, new ConnectError("down", Code.Internal)],
    });
    await screen.findByText("Works kept, version 3.");
    version = 4;
    await press("Yes, keep them");
    expect(await screen.findByText("Works kept, version 4.")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The text has changed. Read it again before you agree",
    );
    await press("Yes, keep them");
    await vi.waitFor(() => expect(on.onFailed).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert")).not.toHaveTextContent("The text has changed");
    expect(sent.map((each) => each.text?.version)).toEqual([3, 4]);
    expect(on.onSwitched).not.toHaveBeenCalled();
  });

  it("offers no yes while no text of the consent is in force", async () => {
    asked("menu", { texts: false });
    await vi.waitFor(() => expect(document.querySelector("[aria-busy='true']")).toBeNull());
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getByRole("button", { name: "Yes, keep them" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});

describe("the Global Privacy Control signal", () => {
  it("is the browser's word alone: true, and nothing else", () => {
    const say = (value: unknown) =>
      Object.defineProperty(navigator, "globalPrivacyControl", { value, configurable: true });
    try {
      say(true);
      expect(optsOut()).toBe(true);
      say(false);
      expect(optsOut()).toBe(false);
      say(undefined);
      expect(optsOut()).toBe(false);
    } finally {
      Reflect.deleteProperty(navigator, "globalPrivacyControl");
    }
  });
});
