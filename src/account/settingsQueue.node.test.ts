import {
  AccountService,
  HintMode,
  type Profile,
  ProfileSchema,
  type UpdateProfileRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { routedApi } from "../test/api.ts";
import { giveOwn } from "./children.ts";
import { deactivateProfile, reactivateProfile } from "./deactivation.ts";
import { settingsQueue, settingsSent } from "./settingsQueue.ts";

const profile = (init: MessageInitShape<typeof ProfileSchema> = {}) =>
  create(ProfileSchema, { profileId: "c1", pseudonym: "Comet", ...init });
const refused = () => new ConnectError("refused", Code.InvalidArgument);

/** An api whose changes of settings wait for `answers`, in the order they came. */
function world() {
  const calls: string[] = [];
  const asked: UpdateProfileRequest[] = [];
  const answers: ((answer: Profile | ConnectError) => void)[] = [];
  const api = routedApi((router) =>
    router.service(AccountService, {
      updateProfile: async (request) => {
        calls.push("update");
        asked.push(request);
        const answer = await new Promise<Profile | ConnectError>((resolve) =>
          answers.push(resolve),
        );
        if (answer instanceof ConnectError) throw answer;
        return { profile: answer };
      },
      deactivateProfile: () => {
        calls.push("deactivate");
        return { profile: profile() };
      },
      reactivateProfile: () => {
        calls.push("reactivate");
        return { profile: profile() };
      },
      giveOwnConsent: () => {
        calls.push("consent");
        return { profile: profile() };
      },
    }),
  );
  const saved: Profile[] = [];
  const failed: Failure[] = [];
  const queue = settingsQueue(api, "c1");
  const away: boolean[] = [];
  queue.hear({
    onSaved: (each) => saved.push(each),
    onFailed: (each) => failed.push(each),
    onAway: (each) => away.push(each),
  });
  /** Answers the request `index`, once it has come. */
  const answer = async (index: number, by: Profile | ConnectError) => {
    await vi.waitFor(() => expect(answers.length).toBeGreaterThan(index));
    answers[index]?.(by);
  };
  return { api, queue, calls, asked, answer, saved, failed, away };
}

describe("the queue of a profile's settings", () => {
  it("is one for a profile of an api, whoever asks for it", () => {
    const { api, queue } = world();
    expect(settingsQueue(api, "c1")).toBe(queue);
    expect(settingsQueue(api, "c2")).not.toBe(queue);
    expect(settingsQueue(world().api, "c1")).not.toBe(queue);
  });

  it("sends nothing for what the profile has already", async () => {
    const { api, queue, asked } = world();
    queue.edit(profile(), { pseudonym: "Comet", hintMode: HintMode.SHOW_WHERE });
    await settingsSent(api, "c1");
    expect(asked).toEqual([]);
    expect(queue.snapshot()).toEqual({ edits: {}, failures: {}, saved: false });
  });

  it("sends a choice taken back after a request whose answer was lost", async () => {
    const { api, queue, asked, answer } = world();
    queue.edit(profile(), { hintMode: HintMode.QUESTIONS_ONLY });
    queue.edit(profile(), { hintMode: HintMode.SHOW_WHERE });
    // api may have taken the first, whatever this device heard of it.
    await answer(0, refused());
    await answer(1, profile({ hintMode: HintMode.SHOW_WHERE }));
    await settingsSent(api, "c1");
    expect(asked.map((each) => each.settings?.hintMode)).toEqual([
      HintMode.QUESTIONS_ONLY,
      HintMode.SHOW_WHERE,
    ]);
    expect(queue.snapshot()).toEqual({ edits: {}, failures: {}, saved: true });
  });

  it("keeps why each change failed until its field changes again, and says saved of none", async () => {
    const { api, queue, answer, failed } = world();
    queue.edit(profile(), { hintMode: HintMode.QUESTIONS_ONLY });
    queue.edit(profile(), { answerByTap: true });
    await answer(0, refused());
    await answer(1, refused());
    await settingsSent(api, "c1");
    expect(Object.keys(queue.snapshot().failures)).toEqual(["hintMode", "answerByTap"]);
    expect(queue.snapshot()).toMatchObject({ edits: {}, saved: false });
    expect(failed).toHaveLength(2);
    queue.edit(profile(), { answerByTap: true });
    expect(Object.keys(queue.snapshot().failures)).toEqual(["hintMode"]);
    await answer(2, profile({ answerByTap: true }));
    await settingsSent(api, "c1");
    expect(queue.snapshot().saved).toBe(true);
    queue.seen();
    expect(queue.snapshot()).toEqual({ edits: {}, failures: {}, saved: false });
  });

  it("is not saved while a change waits, nor when the last one failed", async () => {
    const { api, queue, answer, away } = world();
    const said: boolean[] = [];
    queue.subscribe(() => said.push(queue.snapshot().saved));
    queue.edit(profile(), { answerByTap: true });
    queue.edit(profile(), { hintMode: HintMode.QUESTIONS_ONLY });
    await answer(0, profile({ answerByTap: true }));
    await answer(1, refused());
    await settingsSent(api, "c1");
    expect(said).not.toContain(true);
    // One hold of the tab for both requests, let go at the end.
    expect(away).toEqual([true, false]);
  });

  it.each([
    ["deactivate", "done", (api: Api) => deactivateProfile(api, "c1")],
    ["reactivate", "done", (api: Api) => reactivateProfile(api, "c1")],
    ["consent", "given", (api: Api) => giveOwn(api, "c1", undefined)],
  ] as const)("goes before the profile's %s, whose answer is the last", async (call, kind, ask) => {
    const { api, queue, answer, calls, saved } = world();
    queue.edit(profile(), { answerByTap: true });
    const asked = ask(api);
    await answer(0, profile({ answerByTap: true }));
    expect(await asked).toMatchObject({ kind });
    expect(calls).toEqual(["update", call]);
    expect(saved).toHaveLength(1);
  });
});
