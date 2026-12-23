// The works on the server, in Node: the form of `StoredWork`, the limit of 4 MiB, each answer
// of `PutWork` and what the device's marks say after it, the order of the sends, a work put once, the
// works that go once the consent names them, those an earlier build left with marks of its own, and an
// attempt that ends. The picture is a stand-in: the browser's test draws the canvas's own.
import {
  AccountService,
  ConsentScope,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type PutWorkRequest,
  WorkService,
} from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import type { HistoryEvent, SheetSubmission } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";
import { createApi } from "../api/client.ts";
import { addProfile, attemptOver, type DeviceWork, type Profile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { styledHistory } from "../test/ink.ts";
import { WorksServer } from "../test/works.ts";
import { createSender, type Draw, MAX_WORK, storedWork } from "./stored.ts";

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const draw = async () => new Blob([new Uint8Array(SIGNATURE)], { type: "image/png" });

function stroke(id: number): HistoryEvent {
  return {
    kind: "write",
    t: id * 100,
    stroke: { id, kind: "pen", points: [{ x: id, y: 1, t: 0, p: 0.5 }] },
  };
}

const CONTEXT = { crop: { sheetBox: [1, 2, 3, 4] }, digest: "abc" } as unknown as SheetSubmission;

function refused(cause: Cause, code = Code.FailedPrecondition): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

/** The profile p1's database, with the attempt a1: two strokes and one submission after the first. */
async function profileWithWork(): Promise<Profile> {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  const profile = await addProfile(device, "p1");
  if (profile === undefined) throw new Error("no profile database");
  await profile.beginAttempt({ attemptId: "a1", digest: "d1" });
  await profile.replaceHistory("a1", [stroke(1), stroke(2)]);
  await profile.addSubmission("a1", CONTEXT, 1);
  return profile;
}

/** A sender on api's routes, and what it asked and what it did. */
function sender(put: (request: PutWorkRequest) => void, on = true, drawn: Draw = draw) {
  const asked: PutWorkRequest[] = [];
  const stale = vi.fn();
  const withdrawn = vi.fn();
  const changed: string[] = [];
  const storage = { on };
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on: { stale, withdrawn, accountGone: async () => {}, noAccess: async () => {} },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(
        (router: ConnectRouter) => {
          router.service(WorkService, {
            putWork(request) {
              asked.push(request);
              put(request);
              return {
                work: {
                  attemptId: request.work?.attemptId ?? "",
                  storedAt: { seconds: BigInt(1_800_000_000 + asked.length), nanos: 0 },
                },
              };
            },
          });
          router.service(AccountService, {
            getAccount() {
              const profile = create(ProfileSchema, {
                profileId: "p1",
                consent: { closed: [ConsentScope.STORED_WORKS] },
              });
              return { account: { accountId: "account-1", profiles: [profile] } };
            },
          });
        },
        { transport: { interceptors } },
      ),
  });
  const works = createSender({
    api,
    profileId: "p1",
    draw: drawn,
    keeps: () => storage.on,
    onProfile: (profile) => changed.push(`${profile.profileId} ${profile.consent?.closed}`),
  });
  return { works, asked, stale, withdrawn, changed, storage };
}

const decoder = new TextDecoder();

describe("the stored work", () => {
  it("is the history, each stroke's style and a cut's pieces as kept, and each context as JSON in UTF-8, and the picture, with no kind or time", () => {
    const work: DeviceWork = {
      attemptId: "a1",
      history: styledHistory(),
      submissions: [{ context: CONTEXT, historyLength: 1 }],
    };
    const picture = new Uint8Array(SIGNATURE);
    const stored = storedWork(work, picture);
    expect(stored?.attemptId).toBe("a1");
    expect(JSON.parse(decoder.decode(stored?.history as Uint8Array))).toEqual(work.history);
    const [submission] = stored?.submissions ?? [];
    expect(JSON.parse(decoder.decode(submission?.context as Uint8Array))).toEqual(CONTEXT);
    expect(submission?.historyLength).toBe(1);
    expect(stored?.picture).toBe(picture);
    expect(stored).not.toHaveProperty("kind");
    expect(stored).not.toHaveProperty("storedAt");
  });

  it("goes up to 4 MiB of history, contexts and picture, and not a byte over", () => {
    const work: DeviceWork = { attemptId: "a1", history: [], submissions: [] };
    // "[]" is two bytes of history.
    expect(storedWork(work, new Uint8Array(MAX_WORK - 2))).toBeDefined();
    expect(storedWork(work, new Uint8Array(MAX_WORK - 1))).toBeUndefined();
    const context = { context: CONTEXT, historyLength: 0 };
    const size = new TextEncoder().encode(JSON.stringify(CONTEXT)).length;
    const one = { ...work, submissions: [context] };
    expect(storedWork(one, new Uint8Array(MAX_WORK - 2 - size))).toBeDefined();
    expect(storedWork(one, new Uint8Array(MAX_WORK - 1 - size))).toBeUndefined();
  });
});

describe("PutWork", () => {
  it("keeps the work as the device holds it, and marks it on the profile", async () => {
    const profile = await profileWithWork();
    expect((await profile.usage()).stored).toBe(false);
    const { works, asked } = sender(() => {});
    expect(await works.put(profile, "a1")).toBe("kept");
    expect(asked).toHaveLength(1);
    expect(asked[0]?.profileId).toBe("p1");
    const work = asked[0]?.work;
    expect(JSON.parse(decoder.decode(work?.history))).toEqual([stroke(1), stroke(2)]);
    expect(work?.submissions.map((one) => one.historyLength)).toEqual([1]);
    expect(JSON.parse(decoder.decode(work?.submissions[0]?.context))).toEqual(CONTEXT);
    expect([...(work?.picture ?? [])]).toEqual(SIGNATURE);
    expect((await profile.usage()).stored).toBe(true);
    // A stroke more is on this device alone, until the next PutWork.
    await profile.appendHistory("a1", { from: 2, events: [stroke(3)] });
    expect((await profile.usage()).stored).toBe(false);
  });

  it("sends nothing while the consent names no works kept, nor of an attempt the device keeps nothing of", async () => {
    const profile = await profileWithWork();
    const { works, asked, storage } = sender(() => {}, false);
    expect(await works.put(profile, "a1")).toBeUndefined();
    storage.on = true;
    expect(await works.put(profile, "a9")).toBeUndefined();
    expect(asked).toEqual([]);
  });

  it("leaves a work over 4 MiB on the device alone, unsent", async () => {
    const profile = await profileWithWork();
    const big = async () => new Blob([new Uint8Array(MAX_WORK)]);
    const { works, asked } = sender(() => {}, true, big);
    expect(await works.put(profile, "a1")).toBe("too-large");
    expect(asked).toEqual([]);
    expect((await profile.usage()).stored).toBe(false);
  });

  it("reads api's refusal of a work too large, and its code before the refusal, as too large", async () => {
    const profile = await profileWithWork();
    const refusal = sender(() => {
      throw refused(Cause.WORK_TOO_LARGE, Code.InvalidArgument);
    });
    expect(await refusal.works.put(profile, "a1")).toBe("too-large");
    const unread = sender(() => {
      throw new ConnectError("too large to read", Code.ResourceExhausted);
    });
    expect(await unread.works.put(profile, "a1")).toBe("too-large");
    expect((await profile.usage()).stored).toBe(false);
  });

  it("refused by a consent that names no works, stays here as it is, and the profile is read again", async () => {
    const profile = await profileWithWork();
    expect(await sender(() => {}).works.put(profile, "a1")).toBe("kept");
    const { works, changed } = sender(() => {
      throw refused(Cause.NOT_IN_CONSENT);
    });
    await profile.appendHistory("a1", { from: 2, events: [stroke(3)] });
    expect(await works.put(profile, "a1")).toBe("not-in-consent");
    expect(changed).toEqual([`p1 ${ConsentScope.STORED_WORKS}`]);
    expect((await profile.work("a1"))?.history).toHaveLength(3);
    expect((await profile.mark("a1"))?.unsent).toBe("refused");
    expect((await profile.usage()).stored).toBe(false);
    // Once the consent names them, it goes.
    expect(await sender(() => {}).works.put(profile, "a1")).toBe("kept");
  });

  it("goes on as before with an api that has no WorkService, offering no reload", async () => {
    const profile = await profileWithWork();
    const { works, stale } = sender(() => {
      throw new ConnectError("no such method", Code.Unimplemented);
    });
    expect(await works.put(profile, "a1")).toBe("absent");
    expect(stale).not.toHaveBeenCalled();
    expect((await profile.usage()).stored).toBe(false);
  });

  it("marks nothing when the network fails, and the next PutWork carries the work again", async () => {
    const profile = await profileWithWork();
    let down = true;
    const { works, asked } = sender(() => {
      if (down) throw new ConnectError("the network failed", Code.Unavailable);
    });
    expect(await works.put(profile, "a1")).toBe("offline");
    expect((await profile.usage()).stored).toBe(false);
    expect((await profile.mark("a1"))?.unsent).toBe("offline");
    down = false;
    expect(await works.put(profile, "a1")).toBe("kept");
    expect(asked.at(-1)?.work?.history).toEqual(asked[0]?.work?.history);
    expect((await profile.usage()).stored).toBe(true);
  });

  it("marks nothing for another refusal: a package api's index does not know, a version out of its window", async () => {
    const profile = await profileWithWork();
    for (const cause of [Cause.PACKAGE_UNKNOWN, Cause.VERSION_NOT_GIVEN, Cause.NOT_FOUND]) {
      const { works, withdrawn } = sender(() => {
        throw refused(cause);
      });
      expect(await works.put(profile, "a1")).toBe("refused");
      expect((await profile.usage()).stored).toBe(false);
      // No version was withdrawn: PackageService is not asked.
      expect(withdrawn).not.toHaveBeenCalled();
    }
  });

  it("puts a work once: the same history and contexts again do not go, a stroke more does", async () => {
    const profile = await profileWithWork();
    const { works, asked } = sender(() => {});
    expect(await works.put(profile, "a1")).toBe("kept");
    expect(await works.put(profile, "a1")).toBe("kept");
    expect(asked).toHaveLength(1);
    await profile.appendHistory("a1", { from: 2, events: [stroke(3)] });
    expect(await works.put(profile, "a1")).toBe("kept");
    expect(asked).toHaveLength(2);
    // A history replaced by one of the same length is another work: its mark goes, and it goes.
    await profile.replaceHistory("a1", [stroke(4), stroke(5), stroke(6)]);
    expect((await profile.usage()).stored).toBe(false);
    expect(await works.put(profile, "a1")).toBe("kept");
    expect(asked).toHaveLength(3);
    expect((await profile.usage()).stored).toBe(true);
  });

  it("sends each work as the device holds it once its turn comes", async () => {
    const profile = await profileWithWork();
    await profile.beginAttempt({ attemptId: "a2", digest: "d1" });
    await profile.replaceHistory("a2", [stroke(1)]);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow: Draw = async (history) => {
      if (history.length === 2) await held;
      return draw();
    };
    const { works, asked } = sender(() => {}, true, slow);
    const first = works.put(profile, "a1");
    const second = works.put(profile, "a2");
    await profile.appendHistory("a2", { from: 1, events: [stroke(2), stroke(3)] });
    release();
    expect(await first).toBe("kept");
    expect(await second).toBe("kept");
    expect(asked.map((one) => JSON.parse(decoder.decode(one.work?.history)).length)).toEqual([
      2, 3,
    ]);
    expect((await profile.usage()).stored).toBe(true);
  });
});

/** The profile p1 with a1 at three strokes, on api's works in memory. */
async function served(on = true) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  const profile = await addProfile(device, "p1");
  if (profile === undefined) throw new Error("no profile database");
  await profile.beginAttempt({ attemptId: "a1", digest: "d1" });
  await profile.replaceHistory("a1", [stroke(1), stroke(2), stroke(3)]);
  const server = new WorksServer();
  const state = { on };
  const works = createSender({
    api: routedApi(server.routes),
    profileId: "p1",
    draw,
    keeps: () => state.on,
    onProfile: () => {},
  });
  return { device, profile, server, works, state };
}

describe("the works the server lacks", () => {
  it("go once the consent names them, each with the contexts of its submissions, and none before", async () => {
    const { profile, server, works, state } = await served(false);
    await profile.beginAttempt({ attemptId: "e1", digest: "d1" });
    await profile.replaceHistory("e1", [stroke(1), stroke(2)]);
    await profile.addSubmission("e1", CONTEXT, 1);
    await profile.addSubmission("e1", CONTEXT, 2);
    // An attempt just opened, with neither strokes nor submissions, needs no copy.
    await profile.beginAttempt({ attemptId: "x1", digest: "d1" });
    // The storage was off, and the new text is not answered yet.
    await works.resume(profile);
    await works.put(profile, "e1");
    expect(server.asked).toEqual([]);
    expect(await profile.heldWorks()).toHaveLength(2);
    // The answer is yes.
    state.on = true;
    await works.resume(profile);
    expect([...server.works.keys()].sort()).toEqual(["a1", "e1"]);
    expect(server.history("a1")).toHaveLength(3);
    expect(server.works.get("e1")?.submissions.map((one) => one.historyLength)).toEqual([1, 2]);
    expect((await profile.usage()).stored).toBe(true);
    // All of it is there: nothing goes again.
    server.asked.length = 0;
    await works.resume(profile);
    expect(server.asked).toEqual(["list"]);
  });

  it("go though the marks an earlier build left say otherwise", async () => {
    const { profile, server, works } = await served();
    // Kept there, and marked by a build from before the time of a work: compared, and marked anew.
    expect(await works.put(profile, "a1")).toBe("kept");
    await profile.markStored("a1", { history: 3, submissions: 0 });
    // Marked as kept, though another device had switched the storage off since.
    await profile.beginAttempt({ attemptId: "g1", digest: "d1" });
    await profile.replaceHistory("g1", [stroke(1)]);
    await profile.markStored("g1", { history: 1, submissions: 0, at: "1700000000.000000000" });
    // Erased there by the learner's or the adult's word, as the build in production wrote it.
    await profile.beginAttempt({ attemptId: "r1", digest: "d1" });
    await profile.replaceHistory("r1", [stroke(1), stroke(2)]);
    await profile.markUnsent("r1", "erased" as never);
    expect((await profile.mark("r1"))?.unsent).toBeUndefined();
    await works.resume(profile);
    expect([...server.works.keys()].sort()).toEqual(["a1", "g1", "r1"]);
    expect(
      (
        await profile.usage(
          new Map([...server.works.keys()].map((id) => [id, server.at(id) ?? ""])),
        )
      ).stored,
    ).toBe(true);
  });

  it("of a work over 4 MiB, and of one another device's stands in place of, stay here", async () => {
    const { profile, server, works } = await served();
    await profile.markUnsent("a1", "too-large");
    await profile.beginAttempt({ attemptId: "o1", digest: "d1" });
    await profile.replaceHistory("o1", [stroke(1)]);
    server.keep("o1", { history: [stroke(9)] });
    await profile.markParted("o1");
    await works.resume(profile);
    expect(server.asked).toEqual(["list"]);
    expect(await profile.heldWorks()).toHaveLength(2);
    // No other's stands there now.
    server.works.clear();
    await works.resume(profile);
    expect([...server.works.keys()]).toEqual(["o1"]);
  });

  it("stop at the first a consent refuses, and all stay here", async () => {
    const { profile, server, works } = await served();
    await profile.beginAttempt({ attemptId: "b1", digest: "d1" });
    await profile.replaceHistory("b1", [stroke(1)]);
    server.before = (call) => {
      if (call === "put") throw refused(Cause.NOT_IN_CONSENT);
    };
    await works.resume(profile);
    expect(server.asked).toEqual(["list", "put"]);
    expect(await profile.heldWorks()).toHaveLength(2);
  });
});

describe("an attempt that closes", () => {
  async function closing() {
    const { device, profile, server, works, state } = await served();
    let closed: Promise<unknown> = Promise.resolve();
    const watched = {
      on: works.on,
      close: (...args: Parameters<typeof works.close>) => {
        closed = works.close(...args);
        return closed;
      },
    };
    const over = () => attemptOver(device, "p1", "a1", { held: profile, works: watched });
    return { profile, server, works, over, state, closed: () => closed };
  }

  it("goes to the server as it was at the end, no screen showing it, and then off the device", async () => {
    const { profile, server, over, closed } = await closing();
    await profile.addSubmission("a1", CONTEXT, 1);
    await over();
    expect(await profile.readAttempt("a1")).toBeUndefined();
    expect(await profile.unfinished()).toBe(0);
    expect(await profile.appendHistory("a1", { from: 3, events: [stroke(4)] })).toBe("unsaved");
    expect(await closed()).toBe("kept");
    expect(server.history("a1")).toHaveLength(3);
    expect(server.works.get("a1")?.submissions).toHaveLength(1);
    expect(await profile.heldWorks()).toEqual([]);
  });

  it("leaves the device at once with nothing written on it, or where the consent names no works kept", async () => {
    const { profile, server, over, state } = await closing();
    await profile.beginAttempt({ attemptId: "x1", digest: "d1" });
    expect(await profile.endAttempt("x1")).toBe(false);
    expect(await profile.mark("x1")).toBeUndefined();
    state.on = false;
    await over();
    expect(await profile.heldWorks()).toEqual([]);
    expect(server.asked).toEqual([]);
  });

  it("stays, with why, while the server is not reached, and goes once it is", async () => {
    const { profile, server, works, over, closed } = await closing();
    server.failing = new ConnectError("the network failed", Code.Unavailable);
    await over();
    expect(await closed()).toBe("offline");
    expect(await profile.heldWorks()).toMatchObject([
      { attemptId: "a1", ended: true, unsent: "offline", history: 3 },
    ]);
    await works.resume(profile);
    expect(await profile.heldWorks()).toHaveLength(1);
    server.failing = undefined;
    await works.resume(profile);
    expect(server.history("a1")).toHaveLength(3);
    expect(await profile.heldWorks()).toEqual([]);
  });

  it("stays here where the consent named the works no more by its turn, and goes once it does", async () => {
    const { profile, server, works, over, state, closed } = await closing();
    server.before = (call) => {
      if (call === "put") throw refused(Cause.NOT_IN_CONSENT);
    };
    await over();
    expect(await closed()).toBe("not-in-consent");
    state.on = false;
    expect(await works.close(profile, "a1")).toBe("not-in-consent");
    expect(await profile.heldWorks()).toMatchObject([{ attemptId: "a1", ended: true, history: 3 }]);
    state.on = true;
    server.before = () => {};
    await works.resume(profile);
    expect(server.history("a1")).toHaveLength(3);
    expect(await profile.heldWorks()).toEqual([]);
  });

  it("leaves the device with no second send where the server has it still, and goes again where it has none", async () => {
    const { profile, server, works, over, closed } = await closing();
    expect(await works.put(profile, "a1")).toBe("kept");
    server.asked.length = 0;
    await over();
    expect(await closed()).toBe("kept");
    expect(server.asked).toEqual(["list"]);
    expect(await profile.heldWorks()).toEqual([]);
    const other = await closing();
    expect(await other.works.put(other.profile, "a1")).toBe("kept");
    other.server.works.clear();
    await other.over();
    expect(await other.closed()).toBe("kept");
    expect(other.server.history("a1")).toHaveLength(3);
    expect(await other.profile.heldWorks()).toEqual([]);
  });
});
