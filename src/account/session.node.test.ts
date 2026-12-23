// The sign-in and the account on connect-es's router, with no network (the contract):
// every refusal and every erasure.
import {
  AccountSchema,
  AccountService,
  ConsentNeed,
  type CreateAccountRequest,
  type CreateOwnerProfileRequest,
  Mode,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { createApi } from "../api/client.ts";
import { parseFailure } from "../api/failure.ts";
import type { PackageChecks } from "../packages/checks.ts";
import type { Device } from "../storage/device.ts";
import { eraseAccount, noAccess } from "../storage/erase.ts";
import { MemoryBackend } from "../storage/memory.ts";
import { addProfile } from "../storage/profile.ts";
import { readRegistry, setAccount } from "../storage/registry.ts";
import { FIREBASE_HEARTBEAT, profileDatabase, SETTINGS } from "../storage/schema.ts";
import { readLanguage, writeLanguage } from "../storage/settings.ts";
import { memoryDevice } from "../test/device.ts";
import { fakeSignIn } from "../test/signin.ts";
import { marksFollow, pseudonymOf, READING_MS, Session, type SessionState } from "./session.ts";

const PROJECT = { projectId: "example-project", apiKey: "synthetic-web-api-key" };

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

function owner(profileId = "p1"): MessageInitShape<typeof ProfileSchema> {
  return { profileId, owner: true, pseudonym: "Ёжик", ageCategory: "adult", country: "US" };
}

function account(accountId = "account-1", profiles = [owner()]) {
  return { account: { accountId, profiles } };
}

interface Routes {
  getAccount?: () => unknown;
  createAccount?: (request: CreateAccountRequest) => unknown;
  createOwnerProfile?: (request: CreateOwnerProfileRequest) => unknown;
  updateProfile?: () => unknown;
}

/** A session on the router, its device's erasures wired as Boot wires them. */
function harness(routes: Routes, user: string | null = "uid-1", device?: Device) {
  const setup = device === undefined ? memoryDevice() : { device };
  const service = fakeSignIn(user);
  const checks = { start: vi.fn(), stop: vi.fn(), check: vi.fn(async () => {}) };
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: service,
    on: {
      stale: () => {},
      accountGone: async () => {
        await service.signOut();
        await eraseAccount(setup.device);
      },
      noAccess: async () => {
        await noAccess(setup.device);
      },
    },
    sleep: async () => {},
    transport: (interceptors) =>
      createRouterTransport(
        (router: ConnectRouter) =>
          router.service(AccountService, {
            getAccount: async () => (routes.getAccount ?? (() => account()))() as never,
            createAccount: async (request) => routes.createAccount?.(request) as never,
            createOwnerProfile: async (request) => routes.createOwnerProfile?.(request) as never,
            updateProfile: async () => routes.updateProfile?.() as never,
          }),
        { transport: { interceptors } },
      ),
  });
  const session = new Session({
    api,
    device: setup.device,
    service,
    project: PROJECT,
    checks: checks as unknown as PackageChecks,
  });
  const steps: SessionState["step"][] = [];
  session.subscribe(() => steps.push(session.snapshot().step));
  return { session, service, checks, device: setup.device, steps, api };
}

/** Waits for the session to come to a step. */
async function settled(session: Session, step: SessionState["step"]): Promise<SessionState> {
  await vi.waitFor(() => expect(session.snapshot().step).toBe(step));
  return session.snapshot();
}

/** A device whose registry names an account, with a profile database of it. */
async function deviceOf(accountId: string, ...profileIds: string[]): Promise<Device> {
  const { device } = memoryDevice();
  await setAccount(device, accountId);
  for (const profileId of profileIds) await addProfile(device, profileId);
  return device;
}

describe("the session", () => {
  it("waits for the sign-in service, then shows the sign-in when nobody is signed in", async () => {
    const { session, service } = harness({}, null);
    service.set(undefined);
    session.start();
    expect(session.snapshot().step).toBe("starting");
    service.set(null);
    expect(session.snapshot().step).toBe("signed-out");
  });

  it("keeps the project of the sign-in, names the account, and offers its owner's profile", async () => {
    const { session, device, checks } = harness({});
    session.start();
    session.start();
    const state = await settled(session, "choose");
    expect(state).toMatchObject({ first: true, owner: { profileId: "p1", pseudonym: "Ёжик" } });
    const registry = await readRegistry(device);
    expect(registry?.account).toBe("account-1");
    expect(registry?.signIn).toEqual(PROJECT);
    expect(checks.start).toHaveBeenCalledOnce();
    expect(checks.check).toHaveBeenCalledOnce();
  });

  it("erases what another account left before anything opens, and the profiles api no longer lists", async () => {
    const backend = new MemoryBackend();
    const { device } = memoryDevice(backend);
    await setAccount(device, "account-0");
    await addProfile(device, "old");
    const { session } = harness({}, "uid-1", device);
    // What the device holds at the moment the choice of the learner comes.
    let atChoice: string[] | undefined;
    session.subscribe(() => {
      if (session.snapshot().step === "choose") atChoice ??= [...backend.databases.keys()];
    });
    session.start();
    expect(await settled(session, "choose")).toMatchObject({ first: true });
    expect(atChoice).not.toContain(profileDatabase("old"));
    expect((await readRegistry(device))?.databases.has(profileDatabase("old"))).toBe(false);

    const same = await deviceOf("account-1", "p1", "gone");
    const again = harness({}, "uid-1", same);
    again.session.start();
    expect(await settled(again.session, "choose")).toMatchObject({ first: false });
    const databases = (await readRegistry(same))?.databases;
    expect(databases?.has(profileDatabase("p1"))).toBe(true);
    expect(databases?.has(profileDatabase("gone"))).toBe(false);
  });

  it("erases nothing when api does not answer, and asks again on a retry", async () => {
    const device = await deviceOf("account-0", "old");
    let answer: () => unknown = () => {
      throw new ConnectError("down", Code.Unavailable);
    };
    const { session } = harness({ getAccount: () => answer() }, "uid-1", device);
    session.start();
    await settled(session, "offline");
    expect((await readRegistry(device))?.account).toBe("account-0");
    expect((await readRegistry(device))?.databases.has(profileDatabase("old"))).toBe(true);
    answer = () => account();
    await session.load();
    await settled(session, "choose");
  });

  it("asks for the invite code of a user with no account, after erasing what the registry named", async () => {
    const device = await deviceOf("account-0", "old");
    const { session } = harness(
      {
        getAccount: () => {
          throw refused(Code.PermissionDenied, Cause.NO_ACCESS);
        },
      },
      "uid-1",
      device,
    );
    session.start();
    await settled(session, "invite");
    const registry = await readRegistry(device);
    expect(registry?.account).toBeUndefined();
    expect(registry?.databases.has(profileDatabase("old"))).toBe(false);
  });

  it("shows the sign-in when the sign-in cannot be renewed, and asks again once signed in", async () => {
    let refuse = true;
    const { session, service } = harness({
      getAccount: () => {
        if (refuse) throw new ConnectError("expired", Code.Unauthenticated);
        return account();
      },
    });
    service.token = async (refresh) => (refresh ? undefined : "t");
    session.start();
    await settled(session, "signed-out");
    refuse = false;
    service.signInAs = "uid-1";
    expect(await session.signIn()).toEqual({ kind: "done" });
    await settled(session, "choose");
  });

  it("signs out of an account that is gone, erasing it", async () => {
    const device = await deviceOf("account-1", "p1");
    const { session, service } = harness(
      {
        getAccount: () => {
          throw refused(Code.Unauthenticated, Cause.ACCOUNT_GONE);
        },
      },
      "uid-1",
      device,
    );
    session.start();
    await settled(session, "signed-out");
    expect(service.calls.signOut).toBe(1);
    expect(await readRegistry(device)).toBeUndefined();
  });

  it("says what came of a window that did not sign in, and nothing of one closed", async () => {
    const { session, service } = harness({}, null);
    session.start();
    service.answer = { kind: "blocked" };
    await session.signIn();
    expect(session.snapshot()).toEqual({ step: "signed-out", result: { kind: "blocked" } });
    service.answer = { kind: "closed" };
    await session.signIn();
    expect(session.snapshot()).toEqual({ step: "signed-out" });
  });

  it("shows a failure no step is for, such as a method api no longer has", async () => {
    const { session } = harness({
      getAccount: () => {
        throw new ConnectError("gone", Code.Unimplemented);
      },
    });
    session.start();
    expect(await settled(session, "failed")).toEqual({
      step: "failed",
      failure: { kind: "stale" },
    });
  });

  it("drops the answer for a user another has replaced", async () => {
    let release: () => void = () => {};
    const asked: string[] = [];
    const { session, service } = harness({
      getAccount: () => {
        asked.push(service.user() ?? "");
        if (asked.length === 1) {
          return new Promise((resolve) => (release = () => resolve(account("account-old"))));
        }
        return account("account-2");
      },
    });
    session.start();
    await vi.waitFor(() => expect(asked).toEqual(["uid-1"]));
    service.set("uid-2");
    await settled(session, "choose");
    release();
    // The stale answer changes nothing: a pause for it to land, not a wait for a change.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect((session.snapshot() as { account: { accountId: string } }).account.accountId).toBe(
      "account-2",
    );
  });

  it("chooses the owner's profile, and switches back to the choice", async () => {
    const { session } = harness({});
    session.start();
    await settled(session, "choose");
    session.switchLearner();
    expect(session.snapshot().step).toBe("choose");
    session.choose();
    expect(session.snapshot()).toMatchObject({ step: "learning", learner: { profileId: "p1" } });
    session.choose();
    expect(session.snapshot().step).toBe("learning");
    session.switchLearner();
    expect(session.snapshot()).toMatchObject({ step: "choose", first: false });
  });

  it("chooses a child's profile, and switches back to the choice with the owner's", async () => {
    const child = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    const { session } = harness({ getAccount: () => account("account-1", [owner(), child]) });
    session.start();
    await settled(session, "choose");
    session.choose("nobody");
    expect(session.snapshot().step).toBe("choose");
    session.choose("c1");
    expect(session.snapshot()).toMatchObject({ step: "learning", learner: { profileId: "c1" } });
    session.switchLearner();
    expect(session.snapshot()).toMatchObject({ step: "choose", owner: { profileId: "p1" } });
  });

  it("takes the PIN set, and reads the account again on the choice with no wait shown", async () => {
    let profiles = [owner()];
    const { session, steps } = harness({ getAccount: () => account("account-1", profiles) });
    session.start();
    await settled(session, "choose");
    session.pinWasSet();
    expect(session.snapshot()).toMatchObject({ step: "choose", account: { pinSet: true } });
    profiles = [owner(), { profileId: "c1", pseudonym: "Comet" }];
    steps.length = 0;
    await session.refresh();
    expect(steps).not.toContain("loading");
    const state = session.snapshot();
    expect(state.step === "choose" && state.account.profiles.map((each) => each.profileId)).toEqual(
      ["p1", "c1"],
    );
    // A learner chosen while the answer is on its way stays chosen; and none is read while one is.
    const asked = session.refresh();
    session.choose("c1");
    await asked;
    expect(session.snapshot()).toMatchObject({ step: "learning", learner: { profileId: "c1" } });
    await session.refresh();
    expect(session.snapshot().step).toBe("learning");
  });

  it("reads the account again in Settings too, the learner chosen kept while the account holds it", async () => {
    const comet = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    let profiles = [owner(), comet];
    let accountId = "account-1";
    const { session, steps } = harness({ getAccount: () => account(accountId, profiles) });
    session.start();
    await settled(session, "choose");
    session.choose("c1");
    session.pinWasSet();
    expect(session.snapshot()).toMatchObject({ step: "learning", account: { pinSet: true } });
    profiles = [
      owner(),
      { ...comet, pseudonym: "Comet B", openAttempt: { attemptId: "a9" } },
      { profileId: "c2", pseudonym: "Juniper" },
    ];
    steps.length = 0;
    await session.refresh();
    expect(steps).not.toContain("loading");
    const read = session.snapshot();
    expect(read).toMatchObject({
      step: "learning",
      learner: { profileId: "c1", pseudonym: "Comet B" },
    });
    if (read.step !== "learning") throw new Error(read.step);
    // The learner takes api's settings and keeps what the tab holds: the attempt is not api's.
    expect(read.learner.openAttempt).toBeUndefined();
    expect(read.account.profiles.find((each) => each.profileId === "c1")).toBe(read.learner);
    // The learner's profile gone, the choice comes.
    profiles = [owner()];
    await session.refresh();
    expect(session.snapshot()).toMatchObject({ step: "choose", first: false });
    // An answer of another account is not this one's.
    accountId = "account-2";
    const before = session.snapshot();
    await session.refresh();
    expect(session.snapshot()).toBe(before);
  });

  it("takes a child's profile deleted out of the account at once, and erases its database", async () => {
    const device = await deviceOf("account-1", "p1", "c1");
    const comet = { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13", country: "US" };
    let profiles = [owner(), comet];
    const { session } = harness(
      { getAccount: () => account("account-1", profiles) },
      "uid-1",
      device,
    );
    session.start();
    await settled(session, "choose");
    session.choose("c1");
    profiles = [owner()];
    const deleting = session.profileDeleted("c1");
    // The choice comes before api is asked again: the learner was the profile deleted.
    expect(session.snapshot()).toMatchObject({ step: "choose", owner: { profileId: "p1" } });
    const state = session.snapshot();
    expect(state.step === "choose" && state.account.profiles.map((each) => each.profileId)).toEqual(
      ["p1"],
    );
    await deleting;
    const databases = (await readRegistry(device))?.databases;
    expect(databases?.has(profileDatabase("c1"))).toBe(false);
    expect(databases?.has(profileDatabase("p1"))).toBe(true);
  });

  it("gives each answer of GetAccount away once, to the first screen that takes it", async () => {
    const { session } = harness({});
    expect(session.takeReading()).toBe(false);
    session.start();
    await settled(session, "choose");
    session.choose();
    expect(session.takeReading()).toBe(true);
    expect(session.takeReading()).toBe(false);
    // The choice again is no answer of api's; the account asked again is.
    session.switchLearner();
    session.choose();
    expect(session.takeReading()).toBe(false);
    await session.load();
    expect(session.takeReading()).toBe(true);
  });

  it("gives away no answer older than a minute: a goal may have ended since", async () => {
    const { session } = harness({});
    session.start();
    await settled(session, "choose");
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + READING_MS);
    onTestFinished(() => now.mockRestore());
    expect(session.takeReading()).toBe(false);
  });

  it("signs out of the sign-in service alone, and the account's data wait for its next sign-in", async () => {
    const device = await deviceOf("account-1", "p1");
    const { session, service, checks } = harness({}, "uid-1", device);
    session.start();
    await settled(session, "choose");
    expect(await session.signOut()).toBe(true);
    expect(service.calls.signOut).toBe(1);
    expect(session.snapshot()).toEqual({ step: "signed-out" });
    expect(checks.stop).toHaveBeenCalled();
    const registry = await readRegistry(device);
    expect(registry?.account).toBe("account-1");
    expect(registry?.databases.has(profileDatabase("p1"))).toBe(true);
    service.set("uid-1");
    await settled(session, "choose");
    expect((await readRegistry(device))?.databases.has(profileDatabase("p1"))).toBe(true);
  });

  it("stays where it was when the sign-in service could not sign out", async () => {
    const device = await deviceOf("account-1", "p1");
    const { session, service } = harness({}, "uid-1", device);
    service.signOut = async () => {
      throw new Error("no network");
    };
    session.start();
    await settled(session, "choose");
    expect(await session.signOut()).toBe(false);
    expect(session.snapshot().step).toBe("choose");
  });

  it("signs out of the sign-in service first on Erase everything, then erases the account", async () => {
    const device = await deviceOf("account-1", "p1");
    const { session, service, checks } = harness({}, "uid-1", device);
    const order: string[] = [];
    const signOut = service.signOut;
    service.signOut = async () => {
      order.push(`sign-out ${String(await readRegistry(device).then((r) => r?.account))}`);
      await signOut();
    };
    session.start();
    await settled(session, "choose");
    expect(await session.eraseEverything()).toBe("erased");
    expect(order).toEqual(["sign-out account-1"]);
    expect(await readRegistry(device)).toBeUndefined();
    expect(session.snapshot()).toEqual({ step: "signed-out" });
    expect(checks.stop).toHaveBeenCalled();
  });

  it("erases nothing on Erase everything when the sign-in service could not sign out", async () => {
    const device = await deviceOf("account-1", "p1");
    const { session, service } = harness({}, "uid-1", device);
    service.signOut = async () => {
      throw new Error("no network");
    };
    session.start();
    await settled(session, "choose");
    expect(await session.eraseEverything()).toBe("failed");
    expect(session.snapshot().step).toBe("choose");
    expect((await readRegistry(device))?.databases.has(profileDatabase("p1"))).toBe(true);
  });

  it("says when the browser did not erase all of Erase everything, which the next start erases", async () => {
    const backend = new MemoryBackend();
    const { device } = memoryDevice(backend);
    await setAccount(device, "account-1");
    await addProfile(device, "p1");
    const { session } = harness({}, "uid-1", device);
    session.start();
    await settled(session, "choose");
    backend.blocked.add(profileDatabase("p1"));
    expect(await session.eraseEverything()).toBe("left");
    expect(session.snapshot().step).toBe("signed-out");
  });

  it("erases the device's settings and the heartbeats too on Erase everything", async () => {
    const backend = new MemoryBackend();
    const { device } = memoryDevice(backend);
    await setAccount(device, "account-1");
    await writeLanguage(device, "ru");
    const heartbeats = { version: 1, stores: { "firebase-heartbeat-store": {} } };
    await backend.open(FIREBASE_HEARTBEAT, heartbeats, { create: true, onLost: () => {} });
    const { session } = harness({}, "uid-1", device);
    session.start();
    await settled(session, "choose");
    // The SDK's connection holds the heartbeats: their removal waits for it, and is no failure.
    backend.blocked.add(FIREBASE_HEARTBEAT);
    expect(await session.eraseEverything()).toBe("erased");
    expect(await readRegistry(device)).toBeUndefined();
    expect(await readLanguage(device)).toBeUndefined();
    expect(session.snapshot().step).toBe("signed-out");
  });

  it("says when Erase everything left the device's settings", async () => {
    const backend = new MemoryBackend();
    const { device } = memoryDevice(backend);
    await setAccount(device, "account-1");
    await writeLanguage(device, "ru");
    const { session } = harness({}, "uid-1", device);
    session.start();
    await settled(session, "choose");
    backend.failing.add(SETTINGS);
    expect(await session.eraseEverything()).toBe("left");
    expect(await readRegistry(device)).toBeUndefined();
  });

  it("asks for the account once when the window signs in a new user", async () => {
    let asked = 0;
    const { session, service } = harness(
      {
        getAccount: () => {
          asked += 1;
          return account();
        },
      },
      null,
    );
    session.start();
    // The service tells its listeners after the window answers, as Firebase may.
    const set = service.set;
    service.signIn = async () => {
      queueMicrotask(() => set("uid-1"));
      return { kind: "done" };
    };
    await session.signIn();
    await settled(session, "choose");
    expect(asked).toBe(1);
  });

  it("drops the answer of a load once stopped, and starts again by the user then", async () => {
    let release: () => void = () => {};
    let first = true;
    const { session, checks } = harness({
      getAccount: () => {
        if (!first) return account();
        first = false;
        return new Promise((resolve) => (release = () => resolve(account("account-old"))));
      },
    });
    session.start();
    await vi.waitFor(() => expect(first).toBe(false));
    session.stop();
    release();
    // Stopped, the session moves no further: a pause for the answer to land, not a wait.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(session.snapshot().step).toBe("loading");
    expect(checks.start).not.toHaveBeenCalled();
    session.start();
    expect(await settled(session, "choose")).toMatchObject({ account: { accountId: "account-1" } });
  });
});

describe("the session where it cannot go on", () => {
  it("opens nothing while another tab holds what another account left, and erases it on a retry", async () => {
    const backend = new MemoryBackend();
    const { device } = memoryDevice(backend);
    await setAccount(device, "account-0");
    await addProfile(device, "old");
    backend.blocked.add(profileDatabase("old"));
    const { session } = harness({}, "uid-1", device);
    session.start();
    await settled(session, "held");
    backend.blocked.clear();
    await session.load();
    await settled(session, "choose");
    expect((await readRegistry(device))?.databases.has(profileDatabase("old"))).toBe(false);
  });

  it("opens nothing of the account when the registry cannot be written", async () => {
    class Broken extends MemoryBackend {
      override async open(): Promise<never> {
        throw new Error("broken");
      }
    }
    const { session } = harness({}, "uid-1", memoryDevice(new Broken()).device);
    session.start();
    await settled(session, "unreadable");
  });

  it("shows a failure when api answers with no account, and waits when the service forgets its user", async () => {
    const { session, service } = harness({ getAccount: () => ({}) });
    session.start();
    expect(await settled(session, "failed")).toEqual({
      step: "failed",
      failure: { kind: "invalid" },
    });
    service.set(undefined);
    expect(session.snapshot().step).toBe("starting");
  });
});

describe("the forms of the account", () => {
  it("creates the account with the code as given and the statement of being 18", async () => {
    const created: CreateAccountRequest[] = [];
    let has = false;
    const { session } = harness({
      getAccount: () => {
        if (!has) throw refused(Code.PermissionDenied, Cause.NO_ACCESS);
        return account("account-1", []);
      },
      createAccount: (request) => {
        created.push(request);
        has = true;
        return { account: { accountId: "account-1", profiles: [] } };
      },
    });
    session.start();
    await settled(session, "invite");
    expect(await session.createAccount("0123-4567-89AB-CDEF")).toBe("done");
    expect(created[0]).toMatchObject({ inviteCode: "0123-4567-89AB-CDEF", adultStated: true });
    expect(created[0]?.acceptedTexts).toEqual([]);
    await settled(session, "owner-profile");
  });

  it("names the versions of the texts the owner accepted, and tells one no longer current", async () => {
    const created: CreateAccountRequest[] = [];
    let current = true;
    const { session } = harness({
      getAccount: () => {
        throw refused(Code.PermissionDenied, Cause.NO_ACCESS);
      },
      createAccount: (request) => {
        created.push(request);
        if (!current) throw refused(Code.FailedPrecondition, Cause.TEXT_NOT_CURRENT);
        return { account: { accountId: "account-1", profiles: [] } };
      },
    });
    session.start();
    await settled(session, "invite");
    const accepted = [
      { id: "privacy-policy", version: 2 },
      { id: "terms-of-use", version: 1 },
    ];
    current = false;
    expect(await session.createAccount("CODE", accepted)).toBe("text-not-current");
    expect(session.snapshot().step).toBe("invite");
    expect(created[0]?.acceptedTexts.map(({ id, version }) => ({ id, version }))).toEqual(accepted);
  });

  it("tells a code api did not take, and reads the account that is there already", async () => {
    let cause = Cause.CODE_NOT_ACCEPTED;
    let has = false;
    const { session } = harness({
      getAccount: () => {
        if (!has) throw refused(Code.PermissionDenied, Cause.NO_ACCESS);
        return account();
      },
      createAccount: () => {
        throw refused(
          cause === Cause.CODE_NOT_ACCEPTED ? Code.InvalidArgument : Code.AlreadyExists,
          cause,
        );
      },
    });
    session.start();
    await settled(session, "invite");
    expect(await session.createAccount("WRONG")).toBe("code-not-accepted");
    cause = Cause.ALREADY_EXISTS;
    has = true;
    expect(await session.createAccount("USED")).toBe("done");
    await settled(session, "choose");
  });

  it("gives the form a failure to show, and the sign-in when the sign-in is gone", async () => {
    let error = new ConnectError("down", Code.Unavailable);
    const { session } = harness({
      getAccount: () => {
        throw refused(Code.PermissionDenied, Cause.NO_ACCESS);
      },
      createAccount: () => {
        throw error;
      },
    });
    session.start();
    await settled(session, "invite");
    expect(await session.createAccount("CODE")).toEqual({ kind: "offline" });
    expect(session.snapshot().step).toBe("invite");
    error = new ConnectError("expired", Code.Unauthenticated);
    expect(await session.createAccount("CODE")).toEqual({ kind: "sign-in" });
    expect(session.snapshot().step).toBe("signed-out");
  });

  it("creates the owner's profile with its country, pseudonym and language, and tells a country not taken", async () => {
    const asked: CreateOwnerProfileRequest[] = [];
    let profiles: MessageInitShape<typeof ProfileSchema>[] = [];
    let cause: Cause | undefined = Cause.COUNTRY_NOT_ACCEPTED;
    const { session } = harness({
      getAccount: () => account("account-1", profiles),
      createOwnerProfile: (request) => {
        asked.push(request);
        if (cause === Cause.COUNTRY_NOT_ACCEPTED) throw refused(Code.FailedPrecondition, cause);
        if (cause === Cause.ALREADY_EXISTS) throw refused(Code.AlreadyExists, cause);
        if (cause !== undefined) throw refused(Code.FailedPrecondition, cause);
        profiles = [owner()];
        return { profile: owner() };
      },
    });
    session.start();
    await settled(session, "owner-profile");
    expect(await session.createOwnerProfile("Ёжик", "DE", "ru")).toBe("country-not-accepted");
    expect(asked[0]).toMatchObject({
      country: "DE",
      settings: { pseudonym: "Ёжик", interfaceLanguage: "ru" },
    });
    // No avatar chosen: none is sent, and the profile shows the set's own.
    expect(asked[0]?.settings?.avatar ?? "").toBe("");
    cause = undefined;
    expect(await session.createOwnerProfile("Ёжик", "US", "ru", "wave")).toBe("done");
    expect(asked[1]?.settings?.avatar).toBe("wave");
    await settled(session, "choose");

    cause = Cause.ALREADY_EXISTS;
    expect(await session.createOwnerProfile("Ёжик", "US", "ru")).toBe("done");
    cause = Cause.NO_CONSENT;
    expect(await session.createOwnerProfile("Ёжик", "US", "ru")).toMatchObject({
      kind: "refused",
    });
  });

  it("gives the profile api changed its settings, in the choice and the learner chosen, and no other", async () => {
    const { session } = harness({
      getAccount: () => account("account-1", [owner(), { ...owner("p2"), owner: false }]),
    });
    session.start();
    await settled(session, "choose");
    const changed = create(ProfileSchema, {
      ...owner(),
      pseudonym: "Ёж",
      defaultMode: Mode.SELF,
      interfaceLanguage: "ru",
      openAttempt: { attemptId: "a9" },
    } as MessageInitShape<typeof ProfileSchema>);
    session.profileChanged(changed);
    let state = session.snapshot();
    if (state.step !== "choose") throw new Error(state.step);
    expect(state.owner).toMatchObject({ pseudonym: "Ёж", defaultMode: Mode.SELF });
    // The rest stays as the tab has it: api's open attempt is GetAccount's to give.
    expect(state.owner.openAttempt).toBeUndefined();
    expect(state.account.profiles.map((profile) => profile.pseudonym)).toEqual(["Ёж", "Ёжик"]);

    session.choose();
    session.profileChanged(create(ProfileSchema, { ...owner(), pseudonym: "Ёжик" }));
    state = session.snapshot();
    if (state.step !== "learning") throw new Error(state.step);
    expect(state.learner.pseudonym).toBe("Ёжик");
    expect(state.learner.interfaceLanguage).toBeUndefined();

    // Another account's profile, from a tab of another sign-in, changes nothing.
    const before = session.snapshot();
    session.profileChanged(create(ProfileSchema, { ...owner("p9"), pseudonym: "Чужой" }));
    expect(session.snapshot()).toBe(before);
  });

  it("asks for the account again when a change finds the profile gone, and signs out on the sign-in's failure", async () => {
    let asked = 0;
    const { session } = harness({
      getAccount: () => {
        asked += 1;
        return account("account-1", [owner()]);
      },
    });
    session.start();
    await settled(session, "choose");
    // A failure the page says, alone, moves nothing.
    session.profileFailed({ kind: "offline" });
    expect(session.snapshot().step).toBe("choose");
    session.profileFailed(parseFailure(refused(Code.FailedPrecondition, Cause.NO_PROFILE)));
    await settled(session, "choose");
    expect(asked).toBe(2);
    session.profileFailed({ kind: "sign-in" });
    expect(session.snapshot().step).toBe("signed-out");
  });

  it("reads the account again on any call refused for the consent or the age, and leaves a profile shut till its age for the choice", async () => {
    let asked = 0;
    let need = ConsentNeed.NONE;
    let cause = Cause.AGE_NEEDED;
    const comet = () => ({ profileId: "c1", pseudonym: "Comet", country: "US", consent: { need } });
    const { session, api } = harness({
      getAccount: () => {
        asked += 1;
        return account("account-1", [owner(), comet()]);
      },
      updateProfile: () => {
        throw refused(Code.FailedPrecondition, cause);
      },
    });
    const refusedCall = () => api.account.updateProfile({}).catch(() => {});
    session.start();
    await settled(session, "choose");
    session.choose("c1");
    need = ConsentNeed.AGE;
    await refusedCall();
    await settled(session, "choose");
    expect(asked).toBe(2);
    // A parent's consent waited for shuts it the same way; a refusal for the consent reads again too.
    need = ConsentNeed.PARENT;
    session.choose("c1");
    cause = Cause.NO_CONSENT;
    await refusedCall();
    await settled(session, "choose");
    expect(asked).toBe(3);
    // Waiting for the learner's own consent keeps them on their own screen.
    need = ConsentNeed.OWN;
    session.choose("c1");
    await session.refresh();
    expect(session.snapshot()).toMatchObject({ step: "learning", learner: { profileId: "c1" } });
    // A profile changed — in Settings or another tab — that shuts the learner's sends them to the choice.
    session.profileChanged(
      create(ProfileSchema, { ...comet(), consent: { need: ConsentNeed.PARENT } }),
    );
    expect(session.snapshot()).toMatchObject({ step: "choose", first: false });
    // A stopped session listens no more.
    session.stop();
    await refusedCall();
    expect(asked).toBe(4);
  });

  it("opens a deactivated account on its own screen, erasing nothing, and the choice once returned", async () => {
    const off = { deactivatedAt: { seconds: 1n }, deletionDue: { seconds: 2n } };
    let deactivated = true;
    const { session, device } = harness(
      {
        getAccount: () => ({
          account: {
            accountId: "account-1",
            profiles: [owner(), { profileId: "c1", pseudonym: "Comet" }],
            ...(deactivated ? { deactivation: off } : {}),
          },
        }),
      },
      "uid-1",
      await deviceOf("account-1", "p1", "c1"),
    );
    session.start();
    const state = await settled(session, "off");
    expect(state).toMatchObject({ account: { accountId: "account-1" } });
    expect([...((await readRegistry(device))?.databases.keys() ?? [])].sort()).toEqual([
      profileDatabase("c1"),
      profileDatabase("p1"),
    ]);
    // Nothing of a learner opens on it.
    session.choose("c1");
    expect(session.snapshot().step).toBe("off");
    // Returned — by this tab's answer, or another's told —, the choice comes.
    deactivated = false;
    await session.reread();
    await settled(session, "choose");
    // Deactivated again by another tab's answer: its own screen.
    if (state.step !== "off") throw new Error("not off");
    await session.accountChanged({ ...state.account });
    await settled(session, "off");
    // An answer of another account changes nothing.
    await session.accountChanged({
      ...state.account,
      accountId: "account-2",
      deactivation: undefined,
    });
    expect(session.snapshot().step).toBe("off");
  });

  it("sends a learner whose profile is deactivated to the choice, by a refusal or a change, and erases nothing", async () => {
    let comet: MessageInitShape<typeof ProfileSchema> = { profileId: "c1", pseudonym: "Comet" };
    let asked = 0;
    const { session, api, device } = harness(
      {
        getAccount: () => {
          asked += 1;
          return account("account-1", [owner(), comet]);
        },
        updateProfile: () => {
          throw refused(Code.FailedPrecondition, Cause.DEACTIVATED);
        },
      },
      "uid-1",
      await deviceOf("account-1", "p1", "c1"),
    );
    session.start();
    await settled(session, "choose");
    session.choose("c1");
    comet = { ...comet, deactivation: { deactivatedAt: { seconds: 1n } } };
    await api.account.updateProfile({}).catch(() => {});
    await settled(session, "choose");
    expect(asked).toBe(2);
    expect((await readRegistry(device))?.databases.has(profileDatabase("c1"))).toBe(true);
    // Returned, it learns again; deactivated by another tab's change, the choice comes.
    session.profileChanged(create(ProfileSchema, { profileId: "c1", pseudonym: "Comet" }));
    session.choose("c1");
    expect(session.snapshot().step).toBe("learning");
    session.profileChanged(create(ProfileSchema, comet));
    expect(session.snapshot().step).toBe("choose");
  });

  it("signs out and erases everything of the account once api deleted it", async () => {
    const { session, service, device } = harness({}, "uid-1", await deviceOf("account-1", "p1"));
    session.start();
    await settled(session, "choose");
    await session.accountDeleted();
    expect(session.snapshot().step).toBe("signed-out");
    expect(service.calls.signOut).toBe(1);
    expect((await readRegistry(device))?.account).toBeUndefined();
  });

  it("takes a teen's withdrawal on a deactivated account's screen: the profile leaves it", async () => {
    let profiles = [owner(), { profileId: "c3", pseudonym: "Pebble" }];
    const { session } = harness({
      getAccount: () => ({
        account: { accountId: "account-1", profiles, deactivation: { deactivatedAt: {} } },
      }),
    });
    session.start();
    await settled(session, "off");
    profiles = [owner()];
    await session.profileDeleted("c3");
    expect(session.snapshot()).toMatchObject({
      step: "off",
      account: { profiles: [{ profileId: "p1" }] },
    });
  });

  it("keeps the account as it stands when a reading again fails or names none or another, and takes a deactivation it finds", async () => {
    let answer: "account" | "failed" | "none" | "other" | "off" = "account";
    const { session } = harness({
      getAccount: () => {
        if (answer === "failed") throw new ConnectError("down", Code.Internal);
        if (answer === "none") return {};
        if (answer === "other") return account("account-2");
        if (answer === "off") {
          return { account: { ...account().account, deactivation: { deactivatedAt: {} } } };
        }
        return account();
      },
    });
    session.start();
    const before = await settled(session, "choose");
    for (const next of ["failed", "none", "other"] as const) {
      answer = next;
      await session.refresh();
      await session.reread();
      expect(session.snapshot()).toBe(before);
    }
    answer = "off";
    await session.refresh();
    expect(session.snapshot()).toMatchObject({ step: "off", account: { accountId: "account-1" } });
  });

  it("takes no deletion, change of the account nor reading again while no account is open", async () => {
    let asked = 0;
    const { session } = harness(
      {
        getAccount: () => {
          asked += 1;
          return account();
        },
      },
      null,
    );
    session.start();
    const before = await settled(session, "signed-out");
    await session.profileDeleted("p1");
    await session.accountChanged(create(AccountSchema, account().account));
    await session.reread();
    await session.refresh();
    expect(session.snapshot()).toBe(before);
    expect(asked).toBe(0);
  });

  it("takes no profile changed while no account is open", async () => {
    const { session } = harness({}, null);
    session.start();
    await settled(session, "signed-out");
    const before = session.snapshot();
    session.profileChanged(create(ProfileSchema, owner()));
    expect(session.snapshot()).toBe(before);
  });
});

describe("pseudonymOf", () => {
  it("trims the ends and counts Unicode code points, from 1 to 30", () => {
    expect(pseudonymOf("  Ёжик  ")).toBe("Ёжик");
    expect(pseudonymOf("   ")).toBeUndefined();
    const thirty = "🦔".repeat(30);
    expect(thirty.length).toBe(60);
    expect(pseudonymOf(thirty)).toBe(thirty);
    expect(pseudonymOf("🦔".repeat(31))).toBeUndefined();
  });
});

describe("marksFollow", () => {
  it("takes the marks off a profile whose storage the account names off, and no other's", async () => {
    const device = await deviceOf("account-1", "p1", "p2");
    const digest = `sha256:${"1".repeat(64)}`;
    const points = [{ x: 1, y: 1, t: 0, p: 0.5 }];
    for (const profileId of ["p1", "p2"]) {
      const kept = await addProfile(device, profileId);
      await kept?.beginAttempt({ attemptId: "a1", digest });
      await kept?.replaceHistory("a1", [
        { kind: "write", t: 1, stroke: { id: 1, kind: "pen", points } },
      ]);
      await kept?.markStored("a1", { history: 1, submissions: 0 });
    }
    // Switched off on another device: p1's copies are gone; p2's storage is on.
    await marksFollow(device, [
      { ...owner("p1"), workStorage: false },
      { ...owner("p2"), workStorage: true },
      { ...owner("p3"), workStorage: false },
    ] as never);
    expect(
      (await (await addProfile(device, "p1"))?.readAttempt("a1"))?.attempt.stored,
    ).toBeUndefined();
    expect((await (await addProfile(device, "p2"))?.readAttempt("a1"))?.attempt.stored).toEqual({
      history: 1,
      submissions: 0,
    });
  });
});
