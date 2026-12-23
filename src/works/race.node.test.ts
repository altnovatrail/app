// Two devices with one attempt and one server, in Node: whatever order their writes, their checks,
// their openings of the task and its end come in, and wherever the connection fails between, no
// stroke a learner wrote is gone from both the server and the devices. Each device is a copy of the
// module of its own, as it is a tab of its own: their sends do not wait for one another.
import type { HistoryEvent, SheetSubmission } from "@altnovatrail/spec/canvas";
import { Code, ConnectError } from "@connectrpc/connect";
import { beforeAll, describe, expect, it } from "vitest";
import { addProfile, attemptOver, type Profile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { WorksServer } from "../test/works.ts";
import { bring, elsewhere } from "./bring.ts";
import type { Sender } from "./stored.ts";

type Stored = typeof import("./stored.ts");
const copies: Stored[] = [];
beforeAll(async () => {
  for (const copy of ["a", "b"]) {
    copies.push((await import(/* @vite-ignore */ `./stored.ts?device=${copy}`)) as Stored);
  }
  expect(copies[0]?.createSender).not.toBe(copies[1]?.createSender);
});

const draw = async () => new Blob([new Uint8Array([0x89, 0x50])], { type: "image/png" });
const context = (n: number) => ({ digest: String(n) }) as unknown as SheetSubmission;
const BEGUN = { attemptId: "a1", digest: "d1" };

function stroke(id: number): HistoryEvent {
  return {
    kind: "write",
    t: id,
    stroke: { id, kind: "pen", points: [{ x: id, y: 1, t: 0, p: 0.5 }] },
  };
}

const idsOf = (history: readonly unknown[]) =>
  history.map((event) => (event as { stroke: { id: number } }).stroke.id);

class Device {
  readonly written: number[] = [];
  readonly profile: Profile;
  readonly works: Sender;
  private readonly server: WorksServer;
  private readonly over: () => Promise<void>;
  private readonly ids: () => number;

  private constructor(
    profile: Profile,
    works: Sender,
    server: WorksServer,
    over: () => Promise<void>,
    ids: () => number,
  ) {
    this.profile = profile;
    this.works = works;
    this.server = server;
    this.over = over;
    this.ids = ids;
  }

  static async on(server: WorksServer, copy: number, ids: () => number): Promise<Device> {
    const { device } = memoryDevice();
    await setAccount(device, "account-1");
    const profile = await addProfile(device, "p1");
    if (profile === undefined) throw new Error("no profile database");
    const api = routedApi(server.routes);
    const works = (copies[copy] as Stored).createSender({
      api,
      profileId: "p1",
      draw,
      storageOn: () => true,
      onProfile: () => {},
    });
    const over = () => attemptOver(device, "p1", "a1", { held: profile, works });
    return new Device(profile, works, server, over, ids);
  }

  /** The task opens: the work from elsewhere comes, or fails and the learner takes what is here. */
  async open(clean = false): Promise<void> {
    const stored = await this.profile.readAttempt("a1");
    if (stored === undefined) {
      if ((await this.profile.mark("a1")) !== undefined) return;
      await this.profile.beginAttempt(BEGUN);
    }
    const storedAt = this.server.works.get("a1")?.storedAt;
    const from = elsewhere(storedAt, stored?.attempt, await this.profile.work("a1"));
    if (from === undefined) return;
    try {
      await bring(routedApi(this.server.routes), "p1", this.profile, BEGUN);
    } catch {
      if (clean && !from.held) await this.profile.cleanSheet("a1", from.at);
    }
  }

  async write(): Promise<void> {
    const from = (await this.profile.readAttempt("a1"))?.history.length;
    if (from === undefined) return;
    const id = this.ids();
    if ((await this.profile.appendHistory("a1", { from, events: [stroke(id)] })) === "saved") {
      this.written.push(id);
    }
  }

  async check(): Promise<void> {
    const length = (await this.profile.readAttempt("a1"))?.history.length ?? 0;
    if (length === 0) return;
    await this.profile.addSubmission("a1", context(length), length);
    await this.works.put(this.profile, "a1");
  }

  end(): Promise<void> {
    return this.over();
  }

  async holds(): Promise<number[]> {
    return idsOf((await this.profile.work("a1"))?.history ?? []);
  }
}

/** A generator of numbers from 0 to 1 by a seed, so that a failure comes again. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

async function pair() {
  const server = new WorksServer();
  let id = 0;
  const ids = () => ++id;
  const a = await Device.on(server, 0, ids);
  const b = await Device.on(server, 1, ids);
  return { server, a, b };
}

describe("one attempt on two devices", () => {
  it("goes on where the other left it, there and back", async () => {
    const { server, a, b } = await pair();
    await a.open();
    await a.write();
    await a.write();
    await a.check();
    await b.open();
    expect(await b.holds()).toEqual([1, 2]);
    await b.write();
    await b.check();
    expect(idsOf(server.history("a1"))).toEqual([1, 2, 3]);
    await a.open();
    expect(await a.holds()).toEqual([1, 2, 3]);
    // Both open, one writes: the other's Check of nothing new takes nothing away.
    await a.write();
    await a.check();
    await b.check();
    expect(idsOf(server.history("a1"))).toEqual([1, 2, 3, 4]);
    expect(await a.holds()).toEqual([1, 2, 3, 4]);
  });

  it("keeps the newer record here when the other's is older, and sends it over the older", async () => {
    const { server, a, b } = await pair();
    await a.open();
    await a.write();
    await a.check();
    await b.open();
    await b.write();
    // Not sent: B holds more than the server.
    await b.open();
    expect(await b.holds()).toEqual([1, 2]);
    await b.check();
    expect(idsOf(server.history("a1"))).toEqual([1, 2]);
  });

  it("where both wrote on, leaves the one there and the other here, each whole", async () => {
    const { server, a, b } = await pair();
    await a.open();
    await a.write();
    await a.check();
    await b.open();
    await a.write();
    await b.write();
    await b.check();
    await a.check();
    expect(idsOf(server.history("a1"))).toEqual([1, 3]);
    expect(await a.holds()).toEqual([1, 2]);
    expect((await a.profile.mark("a1"))?.unsent).toBe("other-work");
    // The attempt ends on A: its work has no other place, and stays.
    await a.end();
    expect(await a.holds()).toEqual([1, 2]);
    // The other's erased, A's goes.
    server.works.clear();
    await a.works.resume(a.profile);
    expect(idsOf(server.history("a1"))).toEqual([1, 2]);
    expect(await a.profile.heldWorks()).toEqual([]);
  });

  it("puts a clean sheet the learner chose over the very work that did not come, and over no later one", async () => {
    const { server, a, b } = await pair();
    await a.open();
    await a.write();
    await a.check();
    server.failing = new ConnectError("the network failed", Code.Unavailable);
    await b.open(true);
    server.failing = undefined;
    await a.write();
    await a.check();
    await b.write();
    await b.check();
    // A wrote on meanwhile: the sheet began anew does not take that one's place.
    expect(idsOf(server.history("a1"))).toEqual([1, 2]);
    expect(await b.holds()).toEqual([3]);
    const again = await pair();
    await again.a.open();
    await again.a.write();
    await again.a.check();
    again.server.failing = new ConnectError("the network failed", Code.Unavailable);
    await again.b.open(true);
    again.server.failing = undefined;
    // Opened again before a stroke, the work comes after all.
    await again.b.open();
    expect(await again.b.holds()).toEqual([1]);
  });

  it("loses no stroke in any order of the two devices' acts, the connection failing at times", async () => {
    let together = 0;
    for (let seed = 1; seed <= 250; seed++) {
      const { server, a, b } = await pair();
      const next = random(seed);
      server.before = async () => {
        // The answer takes its time: the other device acts between.
        for (let i = Math.floor(next() * 4); i > 0; i--) await new Promise((go) => setTimeout(go));
        server.failing =
          next() < 0.15 ? new ConnectError("the network failed", Code.Unavailable) : undefined;
      };
      const act = async (device: Device, last: boolean) => {
        for (let step = 0; step < 6; step++) {
          const one = next();
          if (one < 0.25) await device.open();
          else if (one < 0.65) await device.write();
          else if (one < 0.9) await device.check();
          else await device.works.resume(device.profile);
        }
        if (last) await device.end();
      };
      await Promise.all([
        a.open().then(() => act(a, next() < 0.5)),
        b.open().then(() => act(b, next() < 0.5)),
      ]);
      // What still goes in the background comes to its end.
      server.before = () => {
        server.failing = undefined;
      };
      await a.works.resume(a.profile);
      await b.works.resume(b.profile);
      const kept = new Set([
        ...idsOf(server.history("a1")),
        ...(await a.holds()),
        ...(await b.holds()),
      ]);
      const lost = [...a.written, ...b.written].filter((id) => !kept.has(id));
      expect(lost, `seed ${seed}`).toEqual([]);
      if (a.written.length > 0 && b.written.length > 0) together += 1;
    }
    expect(together).toBeGreaterThan(100);
  }, 60_000);
});
