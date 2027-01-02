// The open views, the check of packages and the files of a device part, with no network: api is
// connect-es's router, and fetch the test's own.
import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  CheckPackagesResponseSchema,
  GetClassesResponseSchema,
  GetExamplesResponseSchema,
  GetManifestResponseSchema,
  GetMemoResponseSchema,
  GetSkillExamplesResponseSchema,
  GetSkillGraphResponseSchema,
  GetTechniquesResponseSchema,
  type OpenViewSchema,
  PackageService,
  PackageStatus,
} from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError, type ConnectRouter, createRouterTransport } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";
import { createApi } from "../api/client.ts";
import { ApiError } from "../api/failure.ts";
import { PAUSES } from "../api/interceptors.ts";
import { openCache } from "../storage/cache.ts";
import { addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { DAY, memoryDevice } from "../test/device.ts";
import { checkPackages, keptDigests, LATER_MS, PackageChecks, type Timer } from "./checks.ts";
import { DeviceFiles, FileError, fileUrl, isDigest } from "./files.ts";
import { readLicense } from "./license.ts";
import { canvasManifest, FORMATS, OpenViews } from "./views.ts";

const D1 = `sha256:${"1".repeat(64)}`;
const D2 = `sha256:${"2".repeat(64)}`;
const D3 = `sha256:${"3".repeat(64)}`;
const MANIFEST = { module_format_version: "0.6", id: "probe", version: "1.0.0" };
/** The manifest as a package with no tasks and no lessons gives it: its counts beside it. */
const READ = { view: MANIFEST, skillTiers: {}, counts: { tasks: 0, bySkill: {} }, lessons: 0 };
const TASK = {
  id: "probe",
  statement: [{ text: "Write the answer." }],
  canvas: { kind: "handwriting_sheet", grid: "squares" },
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
} as const;

function view(json: unknown, version = "0.6"): MessageInitShape<typeof OpenViewSchema> {
  return { json: new TextEncoder().encode(JSON.stringify(json)), moduleFormatVersion: version };
}

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

async function harness(routes: (router: ConnectRouter) => void) {
  const setup = memoryDevice();
  await setAccount(setup.device, "account-1");
  const sleeps: number[] = [];
  const on = {
    stale: vi.fn(),
    accountGone: async () => {},
    noAccess: async () => {},
    withdrawn: vi.fn(),
  };
  const api = createApi({
    baseUrl: "https://api.example.org",
    tokens: { token: async () => "t", signOut: async () => {} },
    on,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    transport: (interceptors) => createRouterTransport(routes, { transport: { interceptors } }),
  });
  const stale = vi.fn();
  const gone = new Set<string>();
  const stopped = new Map<string, ReadonlySet<string>>();
  const views = new OpenViews({
    api,
    device: setup.device,
    stale,
    withdrawn: (digest) => gone.has(digest),
    stopped: (digest) => stopped.get(digest),
  });
  return {
    ...setup,
    stopped,
    api,
    views,
    withdrawn: on.withdrawn,
    stale,
    apiStale: on.stale,
    sleeps,
    gone,
  };
}

describe("OpenViews", () => {
  it("takes a view from api once, reads it by the types of the format, and keeps it in the cache", async () => {
    let calls = 0;
    const { views } = await harness(({ service }) =>
      service(PackageService, {
        getManifest(request) {
          calls += 1;
          expect(request.packageDigest).toBe(D1);
          return create(GetManifestResponseSchema, { manifest: view(MANIFEST) });
        },
      }),
    );
    expect(await views.get(D1, "manifest")).toEqual(READ);
    expect(await views.get(D1, "manifest")).toEqual(READ);
    expect(calls).toBe(1);
    expect(FORMATS).toEqual(["0.6", "0.7", "0.8", "0.9", "0.10", "0.11", "0.12", "0.13"]);
  });

  it("gives each kind with what comes beside it, and keeps a part the module has not", async () => {
    const calls: string[] = [];
    const { views } = await harness(({ service }) =>
      service(PackageService, {
        getSkillGraph() {
          calls.push("graph");
          return create(GetSkillGraphResponseSchema, {
            skillGraph: view({ skills: [] }),
            skillTiers: { "counting-gaps": 0 },
          });
        },
        getTechniques() {
          calls.push("techniques");
          return create(GetTechniquesResponseSchema, {});
        },
        getClasses() {
          calls.push("classes");
          return create(GetClassesResponseSchema, { classes: view({ classes: {} }, "0.7") });
        },
        getMemo() {
          calls.push("memo");
          return create(GetMemoResponseSchema, {});
        },
      }),
    );
    expect(await views.get(D1, "skill-graph")).toEqual({
      view: { skills: [] },
      skillTiers: { "counting-gaps": 0 },
      skillAreas: {},
    });
    expect(await views.get(D1, "techniques")).toBeUndefined();
    expect(await views.get(D1, "techniques")).toBeUndefined();
    expect(await views.get(D1, "skill-graph")).toMatchObject({
      skillTiers: { "counting-gaps": 0 },
    });
    expect(await views.get(D1, "classes")).toEqual({ view: { classes: {} }, skillTiers: {} });
    expect(await views.get(D1, "memo")).toBeUndefined();
    expect(calls).toEqual(["graph", "techniques", "classes", "memo"]);
  });

  it("offers a reload for a version of the format the build does not read, and keeps nothing of it", async () => {
    let calls = 0;
    const { views, stale } = await harness(({ service }) =>
      service(PackageService, {
        getManifest() {
          calls += 1;
          return create(GetManifestResponseSchema, { manifest: view(MANIFEST, "0.4") });
        },
      }),
    );
    for (let i = 0; i < 2; i++) {
      const error = await views.get(D1, "manifest").catch((reason: unknown) => reason);
      expect((error as ApiError).failure).toEqual({ kind: "stale" });
    }
    expect(stale).toHaveBeenCalledTimes(2);
    expect(calls).toBe(2);
  });

  it("asks CheckPackages when api no longer gives the version, and repeats a digest not known yet", async () => {
    let calls = 0;
    const { views, withdrawn, sleeps } = await harness(({ service }) =>
      service(PackageService, {
        getManifest(request) {
          if (request.packageDigest === D1) {
            throw refused(Code.FailedPrecondition, Cause.VERSION_NOT_GIVEN);
          }
          calls += 1;
          if (calls < 3) throw refused(Code.Unavailable, Cause.PACKAGE_UNKNOWN);
          return create(GetManifestResponseSchema, { manifest: view(MANIFEST) });
        },
      }),
    );
    const error = await views.get(D1, "manifest").catch((reason: unknown) => reason);
    expect((error as ApiError).failure).toMatchObject({
      kind: "refused",
      cause: Cause.VERSION_NOT_GIVEN,
    });
    expect(withdrawn).toHaveBeenCalledOnce();
    expect(await views.get(D2, "manifest")).toEqual(READ);
    expect(sleeps).toEqual([500, 1000]);
  });

  it("refuses bytes that are no JSON and keeps none of them, and goes on without a cache before sign-in", async () => {
    let calls = 0;
    const { views } = await harness(({ service }) =>
      service(PackageService, {
        getManifest() {
          calls += 1;
          return create(GetManifestResponseSchema, {
            manifest: { json: new Uint8Array([0x7b]), moduleFormatVersion: "0.6" },
          });
        },
      }),
    );
    const error = await views.get(D1, "manifest").catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).failure).toEqual({ kind: "invalid" });
    await views.get(D1, "manifest").catch(() => {});
    expect(calls).toBe(2);

    const bare = memoryDevice();
    const { api } = await harness(({ service }) =>
      service(PackageService, {
        getManifest: () => create(GetManifestResponseSchema, { manifest: view(MANIFEST) }),
      }),
    );
    const signedOut = new OpenViews({ api, device: bare.device, stale: () => {} });
    expect(await signedOut.get(D1, "manifest")).toEqual(READ);
    expect(bare.backend.databases.size).toBe(0);
  });
});

describe("OpenViews in the language of a screen", () => {
  it("names the screen's language, keeps a view for each, and gives the language api named of its texts", async () => {
    const asked: string[] = [];
    const { views, device } = await harness(({ service }) =>
      service(PackageService, {
        getManifest(request) {
          asked.push(request.screenLanguage);
          return create(GetManifestResponseSchema, {
            manifest: {
              ...view(MANIFEST),
              textLanguage: request.screenLanguage === "ru" ? "ru" : "",
            },
          });
        },
        getTechniques(request) {
          asked.push(`techniques ${request.screenLanguage}`);
          return create(GetTechniquesResponseSchema, {});
        },
      }),
    );
    const ru = views.in("ru");
    expect(views.in("")).toBe(views);
    expect(ru.in("ru")).toBe(ru);
    // One views a language: a screen whose language stays keeps the same.
    expect(views.in("ru")).toBe(ru);
    expect(ru.in("")).toBe(views);
    expect(ru.language).toBe("ru");
    expect(await ru.get(D1, "manifest")).toEqual({ ...READ, textLanguage: "ru" });
    expect(await views.in("ru").get(D1, "manifest")).toEqual({ ...READ, textLanguage: "ru" });
    expect(await views.get(D1, "manifest")).toEqual(READ);
    await ru.get(D1, "techniques");
    expect(asked).toEqual(["ru", "", "techniques ru"]);
    const cache = await openCache(device);
    expect((await cache?.get(D1, "manifest", "ru"))?.textLanguage).toBe("ru");
    expect(await cache?.manifests()).toEqual(
      expect.arrayContaining([
        { digest: D1, language: "" },
        { digest: D1, language: "ru" },
      ]),
    );
    // The views of every language wait as long.
    ru.timeoutMs = 30;
    expect(views.timeoutMs).toBe(30);
  });

  it("asks the examples in the screen's language", async () => {
    const asked: string[] = [];
    const { views } = await harness(({ service }) =>
      service(PackageService, {
        getExamples(request) {
          asked.push(request.screenLanguage);
          return create(GetExamplesResponseSchema, {});
        },
        getSkillExamples(request) {
          asked.push(request.screenLanguage);
          return create(GetSkillExamplesResponseSchema, {});
        },
      }),
    );
    expect(await views.in("ru").examples(D1)).toEqual([]);
    expect(await views.in("en").skillExamples(D1)).toEqual({});
    expect(asked).toEqual(["ru", "en"]);
  });
});

describe("OpenViews of the module page", () => {
  it("gives the manifest with the counts of its tasks and lessons, and asks anew for one kept without them", async () => {
    let calls = 0;
    const { views, device } = await harness(({ service }) =>
      service(PackageService, {
        getManifest() {
          calls += 1;
          return create(GetManifestResponseSchema, {
            manifest: view(MANIFEST),
            taskCount: 7,
            skillTaskCounts: { adding: 4, zero: 3 },
            lessonCount: 2,
          });
        },
      }),
    );
    const cache = await openCache(device);
    const json = new TextEncoder().encode(JSON.stringify(MANIFEST));
    await cache?.put(D1, "manifest", { json, version: "0.6" });
    // A manifest kept without counts is read as it is, and the page asks for it again.
    expect(await views.get(D1, "manifest")).toEqual({ view: MANIFEST, skillTiers: {} });
    expect(calls).toBe(0);
    const counted = {
      view: MANIFEST,
      skillTiers: {},
      counts: { tasks: 7, bySkill: { adding: 4, zero: 3 } },
      lessons: 2,
    };
    expect(await views.countedManifest(D1)).toEqual(counted);
    expect(calls).toBe(1);
    expect(await cache?.get(D1, "manifest")).toMatchObject({ taskCount: 7, lessonCount: 2 });
    // Kept with them, it is not asked again.
    expect(await views.countedManifest(D1)).toEqual(counted);
    expect(calls).toBe(1);
    // Kept with the counts of its tasks alone, it is asked again for its lessons.
    await cache?.put(D1, "manifest", { json, version: "0.6", taskCount: 7, skillTaskCounts: {} });
    expect(await views.countedManifest(D1)).toEqual(counted);
    expect(calls).toBe(2);
  });

  it("gives the skill graph with the area of each skill, and asks anew for one kept without them", async () => {
    let calls = 0;
    const GRAPH = { skills: { "counting-gaps": { title: "Gaps", prerequisites: [] } } };
    const { views, device } = await harness(({ service }) =>
      service(PackageService, {
        getSkillGraph() {
          calls += 1;
          return create(GetSkillGraphResponseSchema, {
            skillGraph: view(GRAPH),
            skillTiers: { "counting-gaps": 1 },
            skillAreas: { "counting-gaps": "numbers" },
          });
        },
      }),
    );
    const cache = await openCache(device);
    const json = new TextEncoder().encode(JSON.stringify(GRAPH));
    await cache?.put(D1, "skill-graph", {
      json,
      version: "0.6",
      skillTiers: { "counting-gaps": 1 },
    });
    // A graph kept without the areas is read as it is, and the cognitive map asks for it again.
    expect(await views.get(D1, "skill-graph")).toEqual({
      view: GRAPH,
      skillTiers: { "counting-gaps": 1 },
    });
    expect(calls).toBe(0);
    const withAreas = {
      view: GRAPH,
      skillTiers: { "counting-gaps": 1 },
      skillAreas: { "counting-gaps": "numbers" },
    };
    expect(await views.areaGraph(D1)).toEqual(withAreas);
    expect(calls).toBe(1);
    expect(await cache?.get(D1, "skill-graph")).toMatchObject({
      skillAreas: { "counting-gaps": "numbers" },
    });
    // Kept with them, it is not asked again.
    expect(await views.areaGraph(D1)).toEqual(withAreas);
    expect(calls).toBe(1);
  });

  it("keeps a graph kept without the areas when asking for them anew fails", async () => {
    const GRAPH = { skills: {} };
    const { views, device } = await harness(({ service }) =>
      service(PackageService, {
        getSkillGraph() {
          throw new ConnectError("down", Code.Unavailable);
        },
      }),
    );
    const cache = await openCache(device);
    const json = new TextEncoder().encode(JSON.stringify(GRAPH));
    await cache?.put(D1, "skill-graph", { json, version: "0.6", skillTiers: {} });
    await expect(views.areaGraph(D1)).rejects.toThrow();
    expect(await views.get(D1, "skill-graph")).toEqual({ view: GRAPH, skillTiers: {} });
  });

  it("gives the example tasks in their order, each read by the window of versions", async () => {
    let version = "0.6";
    const { views, stale, stopped } = await harness(({ service }) =>
      service(PackageService, {
        getExamples(request) {
          expect(request.packageDigest).toBe(D1);
          return create(GetExamplesResponseSchema, {
            examples: [
              { task: view(TASK, version), bandId: "easy", difficulty: 2, skillIds: ["adding"] },
              { bandId: "easy", difficulty: 1, skillIds: [] },
            ],
          });
        },
      }),
    );
    expect(await views.examples(D1)).toEqual([
      { task: TASK, bandId: "easy", difficulty: 2, skillIds: ["adding"] },
    ]);
    // The HTTP cache may keep an answer of before a stop, of this package alone.
    stopped.set(D2, new Set([TASK.id]));
    expect(await views.in("ru").examples(D1)).toHaveLength(1);
    stopped.set(D1, new Set([TASK.id]));
    expect(await views.examples(D1)).toEqual([]);
    version = "0.14";
    const error = await views.examples(D1).catch((reason: unknown) => reason);
    expect((error as ApiError).failure).toEqual({ kind: "stale" });
    expect(stale).toHaveBeenCalledOnce();
  });

  it("gives no examples, and offers no reload, where api has not GetExamples yet", async () => {
    const { views, stale, apiStale } = await harness(({ service }) =>
      service(PackageService, {
        getExamples() {
          throw new ConnectError("unimplemented", Code.Unimplemented);
        },
      }),
    );
    await expect(views.examples(D1)).rejects.toBeInstanceOf(ApiError);
    expect(apiStale).not.toHaveBeenCalled();
    expect(stale).not.toHaveBeenCalled();
  });
});

describe("OpenViews.skillExamples", () => {
  it("gives each skill's examples by its local ID, in api's order, each read by the window of versions", async () => {
    let version = "0.6";
    let calls = 0;
    const OTHER = { ...TASK, id: "other" };
    const { views, stale } = await harness(({ service }) =>
      service(PackageService, {
        getSkillExamples(request) {
          calls += 1;
          expect(request.packageDigest).toBe(D1);
          return create(GetSkillExamplesResponseSchema, {
            skills: { adding: { tasks: [view(OTHER, version), view(TASK, version)] } },
          });
        },
      }),
    );
    expect(await views.skillExamples(D1)).toEqual({ adding: [OTHER, TASK] });
    // No view the cache keeps: asked anew.
    version = "0.14";
    const error = await views.skillExamples(D1).catch((reason: unknown) => reason);
    expect((error as ApiError).failure).toEqual({ kind: "stale" });
    expect(stale).toHaveBeenCalledOnce();
    expect(calls).toBe(2);
  });

  it("leaves out the tasks known to be stopped, and a skill left with none", async () => {
    const OTHER = { ...TASK, id: "other" };
    const { views, stopped } = await harness(({ service }) =>
      service(PackageService, {
        getSkillExamples: () =>
          create(GetSkillExamplesResponseSchema, {
            skills: {
              adding: { tasks: [view(OTHER, "0.6"), view(TASK, "0.6")] },
              counting: { tasks: [view(TASK, "0.6")] },
            },
          }),
      }),
    );
    stopped.set(D1, new Set([TASK.id]));
    expect(await views.in("ru").skillExamples(D1)).toEqual({ adding: [OTHER] });
  });

  it("goes with no token, and offers no reload where api has not GetSkillExamples yet", async () => {
    const tokens: (string | null)[] = [];
    const { views, stale, apiStale } = await harness(({ service }) =>
      service(PackageService, {
        getSkillExamples(_request, context) {
          tokens.push(context.requestHeader.get("authorization"));
          throw new ConnectError("unimplemented", Code.Unimplemented);
        },
      }),
    );
    await expect(views.skillExamples(D1)).rejects.toBeInstanceOf(ApiError);
    expect(tokens).toEqual([null]);
    expect(apiStale).not.toHaveBeenCalled();
    expect(stale).not.toHaveBeenCalled();
  });
});

describe("OpenViews.keptManifests", () => {
  it("finds the latest manifest the cache keeps of each module, with no request, in a version the build reads", async () => {
    const { views, device } = await harness(() => {});
    const cache = await openCache(device);
    const keep = (digest: string, json: unknown, version = "0.6") =>
      cache?.put(digest, "manifest", {
        json: new TextEncoder().encode(JSON.stringify(json)),
        version,
      });
    await keep(D1, { ...MANIFEST, version: "1.2.0", title: "Older" });
    await keep(D2, { ...MANIFEST, version: "1.10.0", title: "Newer" });
    await keep(D3, { ...MANIFEST, version: "9.0.0", title: "Unread" }, "0.4");
    await keep(`sha256:${"4".repeat(64)}`, { ...MANIFEST, id: "other", version: "9.0.0" });
    await cache?.put(`sha256:${"5".repeat(64)}`, "manifest", {});
    await keep(`sha256:${"6".repeat(64)}`, { id: "probe", title: "No version" });
    // The same version again, and a shorter one of the same numbers: neither is later.
    await keep(`sha256:${"8".repeat(64)}`, { ...MANIFEST, version: "1.10.0", title: "Same" });
    await keep(`sha256:${"a".repeat(64)}`, { ...MANIFEST, version: "1.10", title: "Short" });
    await cache?.put(`sha256:${"b".repeat(64)}`, "manifest", {
      json: new TextEncoder().encode(JSON.stringify({ ...MANIFEST, version: "99.0.0" })),
    });
    await cache?.put(`sha256:${"7".repeat(64)}`, "manifest", {
      json: new TextEncoder().encode("null"),
      version: "0.6",
    });
    const kept = await views.keptManifests();
    expect(kept.get("probe")?.view.title).toBe("Newer");
    expect(kept.get("other")?.view.version).toBe("9.0.0");
    expect(kept.has("absent")).toBe(false);
  });

  it("prefers the manifest kept for the screen's language, with the language of its texts", async () => {
    const { views, device } = await harness(() => {});
    const cache = await openCache(device);
    const json = (title: string) =>
      new TextEncoder().encode(JSON.stringify({ ...MANIFEST, title }));
    await cache?.put(D1, "manifest", { json: json("Probe"), version: "0.6" }, "en");
    await cache?.put(
      D1,
      "manifest",
      { json: json("Проба"), version: "0.6", textLanguage: "ru" },
      "ru",
    );
    expect((await views.in("ru").keptManifests()).get("probe")).toEqual({
      view: { ...MANIFEST, title: "Проба" },
      textLanguage: "ru",
    });
    expect((await views.in("en").keptManifests()).get("probe")).toEqual({
      view: { ...MANIFEST, title: "Probe" },
    });
    // A screen whose language the cache keeps none of takes another.
    expect((await views.in("de").keptManifests()).get("probe")?.view.id).toBe("probe");
  });

  it("finds none before sign-in, with no cache", async () => {
    const setup = memoryDevice();
    const { views } = await harness(() => {});
    const bare = new OpenViews({
      api: views["options"].api,
      device: setup.device,
      stale: () => {},
    });
    expect((await bare.keptManifests()).size).toBe(0);
  });
});

describe("OpenViews and what the cache keeps", () => {
  it("asks api anew for a view kept in a version the build no longer reads", async () => {
    const { views, device } = await harness(({ service }) =>
      service(PackageService, {
        getManifest: () => create(GetManifestResponseSchema, { manifest: view(MANIFEST) }),
      }),
    );
    const cache = await openCache(device);
    await cache?.put(D1, "manifest", { json: new Uint8Array([1]), version: "0.3" });
    expect(await views.get(D1, "manifest")).toEqual(READ);
    expect((await cache?.get(D1, "manifest"))?.version).toBe("0.6");
  });

  it("keeps no view of a package this tab has learnt is withdrawn", async () => {
    const { views, device, gone } = await harness(({ service }) =>
      service(PackageService, {
        getManifest: () => create(GetManifestResponseSchema, { manifest: view(MANIFEST) }),
        getTechniques: () => create(GetTechniquesResponseSchema, {}),
      }),
    );
    gone.add(D1);
    expect(await views.get(D1, "manifest")).toEqual(READ);
    expect(await views.get(D1, "techniques")).toBeUndefined();
    expect(await (await openCache(device))?.digests()).toEqual([]);
  });

  it("gives no connection once its own deadline is over, with no header for it", async () => {
    const { views } = await harness(({ service }) =>
      service(PackageService, {
        getManifest: (_, context) =>
          new Promise((_resolve, reject) =>
            context.signal.addEventListener("abort", () => reject(context.signal.reason)),
          ),
      }),
    );
    views.timeoutMs = 20;
    const error = await views.get(D2, "manifest").catch((reason: unknown) => reason);
    expect((error as ApiError).failure).toEqual({ kind: "offline" });
  });
});

describe("canvasManifest", () => {
  const view = (version: string) =>
    ({
      module_format_version: version,
      id: "probe",
      languages: { explanation: "en" },
    }) as unknown as open.Manifest;

  it("gives canvas a manifest of the newest format, in the text language, and none of an older one", () => {
    const newest = view(FORMATS.at(-1) ?? "");
    expect(canvasManifest(newest)).toBe(newest);
    expect(canvasManifest(newest, "en")).toBe(newest);
    expect(canvasManifest(newest, "ru")?.languages.explanation).toBe("ru");
    expect(newest.languages.explanation).toBe("en");
    expect(canvasManifest(view(FORMATS.at(-2) ?? ""), "ru")).toBeUndefined();
    expect(canvasManifest(undefined, "ru")).toBeUndefined();
  });
});

describe("CheckPackages", () => {
  async function kept() {
    let asked: string[] = [];
    let statuses: Record<string, PackageStatus> = {};
    let stoppedIds: Record<string, string[]> = {};
    const setup = await harness(({ service }) =>
      service(PackageService, {
        checkPackages(request) {
          asked = request.packageDigests;
          return create(CheckPackagesResponseSchema, {
            packages: request.packageDigests.map((packageDigest) => ({
              packageDigest,
              status: statuses[packageDigest] ?? PackageStatus.GIVEN,
              stoppedTaskIds: stoppedIds[packageDigest] ?? [],
            })),
          });
        },
      }),
    );
    const cache = await openCache(setup.device);
    await cache?.put(D1, "manifest", { json: new Uint8Array([1]), version: "0.6" });
    const profile = await addProfile(setup.device, "p1");
    await profile?.beginAttempt({ attemptId: "a1", digest: D2, task: TASK });
    await profile?.beginAttempt({ attemptId: "gone", digest: D3 });
    return {
      ...setup,
      cache,
      profile,
      asked: () => asked,
      answer: (given: Record<string, PackageStatus>, stopped: Record<string, string[]> = {}) => {
        statuses = given;
        stoppedIds = stopped;
      },
    };
  }

  it("names every digest whose open views the device keeps, in the cache and in the profiles", async () => {
    const { device } = await kept();
    expect(await keptDigests(device)).toEqual([D1, D2]);
    expect(await keptDigests(memoryDevice().device)).toEqual([]);
  });

  it("erases the views of a digest no longer given, and names the ones not known yet", async () => {
    const setup = await kept();
    setup.answer({ [D1]: PackageStatus.NOT_GIVEN, [D2]: PackageStatus.UNKNOWN });
    expect(await checkPackages(setup.api, setup.device)).toEqual({
      withdrawn: [D1],
      unknown: [D2],
      stopped: new Map(),
    });
    expect(setup.asked()).toEqual([D1, D2]);
    expect(await setup.cache?.get(D1, "manifest")).toBeUndefined();
    expect((await setup.profile?.readAttempt("a1"))?.attempt.digest).toBe(D2);
  });

  it("asks nothing with nothing kept", async () => {
    const { api } = await harness(() => {});
    expect(await checkPackages(api, memoryDevice().device)).toEqual({
      withdrawn: [],
      unknown: [],
      stopped: new Map(),
    });
  });

  it("checks one at a time, once more after one under way, and later while api knows a digest not", async () => {
    const setup = await kept();
    const timers: [() => void, number][] = [];
    const timer: Timer = {
      set: (run, ms) => timers.push([run, ms]),
      clear: vi.fn(),
    };
    const spy = vi.spyOn(setup.api.package, "checkPackages");
    const checks = new PackageChecks(setup.api, setup.device, timer);
    setup.answer({ [D2]: PackageStatus.UNKNOWN });
    const first = checks.check();
    const second = checks.check();
    expect(second).toBe(first);
    await first;
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(timers.length).toBeGreaterThan(0));
    expect(timers[0]?.[1]).toBe(LATER_MS);
    expect(checks.withdrawn.size).toBe(0);
    setup.answer({});
    timers[0]?.[0]();
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(3));
    checks.stop();
    expect(timer.clear).toHaveBeenCalled();
    checks.start();
    expect(DAY).toBeGreaterThan(LATER_MS);
  });

  it("learns the stopped tasks of the packages still given, and keeps what it knows of the others", async () => {
    const setup = await kept();
    const checks = new PackageChecks(setup.api, setup.device, { set: () => 0, clear: () => {} });
    setup.answer({}, { [D1]: ["sum-1"], [D2]: ["sum-2"] });
    await checks.check();
    expect([...checks.stoppedTasks]).toEqual([
      [D1, new Set(["sum-1"])],
      [D2, new Set(["sum-2"])],
    ]);
    setup.answer({ [D2]: PackageStatus.UNKNOWN }, { [D1]: ["sum-1", "sum-3"] });
    await checks.check();
    expect(checks.stoppedTasks.get(D1)).toEqual(new Set(["sum-1", "sum-3"]));
    expect(checks.stoppedTasks.get(D2)).toEqual(new Set(["sum-2"]));
  });

  it("asks nothing later when the check failed", async () => {
    const { api, device } = await harness(({ service }) =>
      service(PackageService, {
        checkPackages() {
          throw new ConnectError("no", Code.PermissionDenied);
        },
      }),
    );
    await (await openCache(device))?.put(D1, "manifest", {
      json: new Uint8Array([1]),
      version: "0.6",
    });
    const set = vi.fn();
    const checks = new PackageChecks(api, device, { set, clear: () => {} });
    await checks.check();
    expect(set).not.toHaveBeenCalled();
  });
});

describe("the files of a device part", () => {
  const API = "https://api.example.org";

  it("are at api's address by the digest and the path, each segment percent-encoded", () => {
    expect(fileUrl(`${API}/`, D1, "media/fence posts/№1.png")).toBe(
      `${API}/packages/sha256-${"1".repeat(64)}/device/media/fence%20posts/%E2%84%961.png`,
    );
    expect(() => fileUrl(API, "sha1:ab", "LICENSE")).toThrow(FileError);
    for (const path of ["media/../../x", "media/./x", "media//x", "/LICENSE"]) {
      expect(() => fileUrl(API, D1, path)).toThrow("not a path of the device part");
    }
  });

  function files(answers: (Response | Error)[]) {
    const fetcher = vi.fn<typeof fetch>(async () => {
      const next = answers.shift();
      if (next instanceof Error) throw next;
      return next ?? new Response(null, { status: 500 });
    });
    const sleeps: number[] = [];
    const withdrawn = vi.fn();
    const device = new DeviceFiles({
      api: API,
      withdrawn,
      fetch: fetcher,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    return { device, fetcher, sleeps, withdrawn };
  }

  const failureOf = (call: Promise<unknown>) =>
    call.then(
      () => undefined,
      (reason: unknown) => (reason as FileError).failure,
    );

  it("gives a file as a Blob, with no header of app's, and media by their path from media/", async () => {
    const { device, fetcher } = files([new Response("png"), new Response("pic")]);
    expect(await (await device.file(D1, "LICENSE")).text()).toBe("png");
    expect(fetcher.mock.calls[0]).toEqual([
      `${API}/packages/sha256-${"1".repeat(64)}/device/LICENSE`,
    ]);
    expect(await (await device.media(D1)("fence.png")).text()).toBe("pic");
    expect(String(fetcher.mock.calls[1]?.[0])).toMatch(/\/device\/media\/fence\.png$/);
  });

  it("tells a path the part has not, and a version api no longer gives, which asks CheckPackages", async () => {
    const missing = files([new Response(null, { status: 404 })]);
    expect(await failureOf(missing.device.file(D1, "media/x.png"))).toBe("missing");
    const gone = files([new Response(null, { status: 410 })]);
    expect(await failureOf(gone.device.file(D1, "media/x.png"))).toBe("withdrawn");
    expect(gone.withdrawn).toHaveBeenCalledOnce();
    expect(missing.withdrawn).not.toHaveBeenCalled();
  });

  it("repeats a 503 after the time Retry-After names, and gives up past api's limit or without it", async () => {
    const busy = () => new Response(null, { status: 503, headers: { "Retry-After": "2" } });
    const going = files([busy(), busy(), new Response("ok")]);
    expect(await (await going.device.file(D1, "NOTICE")).text()).toBe("ok");
    expect(going.sleeps).toEqual([2000, 2000]);
    const long = files(Array.from({ length: 20 }, busy));
    expect(await failureOf(long.device.file(D1, "NOTICE"))).toBe("offline");
    expect(long.sleeps.reduce((a, b) => a + b, 0)).toBe(30_000);
    const bare = files(Array.from({ length: 10 }, () => new Response(null, { status: 503 })));
    expect(await failureOf(bare.device.file(D1, "NOTICE"))).toBe("offline");
    expect(bare.sleeps).toEqual([...PAUSES]);
    const mixed = files([busy(), new TypeError("Failed to fetch"), new Response("ok")]);
    expect(await (await mixed.device.file(D1, "NOTICE")).text()).toBe("ok");
    expect(mixed.sleeps).toEqual([2000, 500]);
    const odd = files([new Response(null, { status: 500 })]);
    expect(await failureOf(odd.device.file(D1, "NOTICE"))).toBe("unknown");
  });

  it("repeats a network that fails after a growing pause, then gives no connection", async () => {
    const down = files(Array.from({ length: 10 }, () => new TypeError("Failed to fetch")));
    expect(await failureOf(down.device.file(D1, "NOTICE"))).toBe("offline");
    expect(down.sleeps).toEqual([...PAUSES]);
    const back = files([new TypeError("Failed to fetch"), new Response("ok")]);
    expect(await (await back.device.file(D1, "NOTICE")).text()).toBe("ok");
  });

  it("know a package digest, and nothing else", () => {
    expect(isDigest(D1)).toBe(true);
    for (const other of ["sha256:ab", `sha256:${"A".repeat(64)}`, `sha1:${"1".repeat(64)}`, ""]) {
      expect(isDigest(other)).toBe(false);
    }
  });

  it("give LICENSE and NOTICE as text, as they are, and none for a file the part has not", async () => {
    const text = "Apache License\nVersion 2.0, January 2004\n\n  TERMS — «as is»\n";
    const { device } = files([new Response(text), new Response(null, { status: 404 })]);
    expect(await device.text(D1, "LICENSE")).toBe(text);
    expect(await device.text(D1, "NOTICE")).toBeUndefined();
    const gone = files([new Response(null, { status: 410 })]);
    expect(await failureOf(gone.device.text(D1, "LICENSE"))).toBe("withdrawn");
    expect(gone.withdrawn).toHaveBeenCalledOnce();
  });
});

describe("the license of a module", () => {
  const API = "https://api.example.org";

  /** The files by path, each a list of answers in turn. */
  function reading(answers: Record<string, (Response | Error)[]>) {
    const sleeps: number[] = [];
    const withdrawn = vi.fn();
    const asked: string[] = [];
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const path = String(input).split("/device/")[1] ?? "";
      asked.push(path);
      const next = answers[path]?.shift();
      if (next instanceof Error) throw next;
      return next ?? new Response(null, { status: 500 });
    });
    const device = new DeviceFiles({
      api: API,
      withdrawn,
      fetch: fetcher,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    return { read: () => readLicense(device, D1), device, withdrawn, sleeps, asked };
  }

  it("gives both files as they are", async () => {
    const { read } = reading({
      LICENSE: [new Response("License text\n")],
      NOTICE: [new Response("Notice text\n")],
    });
    expect(await read()).toEqual({
      withdrawn: false,
      license: "License text\n",
      notice: "Notice text\n",
    });
  });

  it("gives none for a NOTICE or a LICENSE the part has not (404)", async () => {
    const { read } = reading({
      LICENSE: [new Response(null, { status: 404 })],
      NOTICE: [new Response(null, { status: 404 })],
    });
    expect(await read()).toEqual({ withdrawn: false });
  });

  it("says a version api no longer gives (410), asking CheckPackages once and NOTICE not at all", async () => {
    const { read, withdrawn, asked } = reading({ LICENSE: [new Response(null, { status: 410 })] });
    expect(await read()).toEqual({ withdrawn: true });
    expect(withdrawn).toHaveBeenCalledOnce();
    expect(asked).toEqual(["LICENSE"]);
  });

  it("waits out a deployment (503 with Retry-After), and gives no connection past api's limit", async () => {
    const busy = () => new Response(null, { status: 503, headers: { "Retry-After": "1" } });
    const going = reading({
      LICENSE: [busy(), new Response("License text\n")],
      NOTICE: [new Response(null, { status: 404 })],
    });
    expect(await going.read()).toMatchObject({ license: "License text\n" });
    expect(going.sleeps).toEqual([1000]);
    const long = reading({ LICENSE: Array.from({ length: 40 }, busy) });
    const failed = await long.read().catch((reason: unknown) => reason);
    expect(failed).toBeInstanceOf(ApiError);
    expect((failed as ApiError).failure).toEqual({ kind: "offline" });
  });

  it("repeats a body cut off on its way, as a network that failed", async () => {
    const cut = () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new TypeError("network error"));
          },
        }),
      );
    const { read, sleeps } = reading({
      LICENSE: [cut(), new Response("License text\n")],
      NOTICE: [new Response(null, { status: 404 })],
    });
    expect(await read()).toEqual({ withdrawn: false, license: "License text\n" });
    expect(sleeps).toEqual([PAUSES[0]]);
  });

  it("makes another answer a failure of the read, and leaves an error of its own be", async () => {
    const odd = reading({ LICENSE: [new Response(null, { status: 500 })] });
    const failed = await odd.read().catch((reason: unknown) => reason);
    expect((failed as ApiError).failure).toEqual({ kind: "unknown", code: Code.Unknown });
    const broken = reading({});
    vi.spyOn(broken.device, "text").mockRejectedValue(new RangeError("own"));
    await expect(broken.read()).rejects.toThrow(RangeError);
  });
});
