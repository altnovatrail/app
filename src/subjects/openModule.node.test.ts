import { Cause, RefusalSchema } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it } from "vitest";
import type { Api } from "../api/client.ts";
import { ApiError } from "../api/failure.ts";
import type { OpenViews } from "../packages/views.ts";
import { goesOn, openModuleOf, openNoMore } from "./openModule.ts";

const START = {
  packageDigest: "sha256:1",
  task: { json: new Uint8Array(), moduleFormatVersion: "0.5" },
};

function apiGiving(getOpenAttempt: () => unknown): Api {
  return { learning: { getOpenAttempt: async () => getOpenAttempt() } } as unknown as Api;
}

/** Views whose manifest is `manifest`; none of a package without one, and with none it fails. */
function viewsOf(manifest?: unknown, none = false): OpenViews {
  return {
    get: async () => {
      if (none) return undefined;
      if (manifest === undefined) throw new Error("no manifest");
      return { view: manifest };
    },
  } as unknown as OpenViews;
}

function refused(code: Code, cause: Cause): ConnectError {
  return new ConnectError("refused", code, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause }) },
  ]);
}

describe("openModuleOf", () => {
  it("gives the module of the attempt's package and its task's skills", async () => {
    await expect(
      openModuleOf(
        apiGiving(() => ({ attempt: { start: { ...START, skillIds: ["counting"] } } })),
        viewsOf({ id: "novatrail/olympiad-math" }),
        "p1",
        "a1",
      ),
    ).resolves.toEqual({ moduleId: "novatrail/olympiad-math", skillIds: ["counting"] });
    await expect(
      openModuleOf(
        apiGiving(() => ({ attempt: { start: START } })),
        viewsOf({ id: "novatrail/olympiad-math" }),
        "p1",
        "a1",
      ),
    ).resolves.toEqual({ moduleId: "novatrail/olympiad-math", skillIds: [] });
  });

  it("gives none of a package without a manifest, nor of a task from paper", async () => {
    await expect(
      openModuleOf(
        apiGiving(() => ({ attempt: { start: START } })),
        viewsOf(undefined, true),
        "p1",
        "a1",
      ),
    ).resolves.toBeUndefined();
    const paper = apiGiving(() => {
      throw new ConnectError("paper", Code.InvalidArgument);
    });
    await expect(openModuleOf(paper, viewsOf(), "p1", "a1")).resolves.toBeUndefined();
  });

  it("gives none of an attempt api says is closed or does not know", async () => {
    for (const reason of [
      refused(Code.FailedPrecondition, Cause.ATTEMPT_CLOSED),
      refused(Code.NotFound, Cause.NOT_FOUND),
    ]) {
      const api = apiGiving(() => {
        throw reason;
      });
      await expect(openModuleOf(api, viewsOf(), "p1", "a1")).resolves.toBeUndefined();
    }
  });

  it("gives none of a manifest api refuses or the build cannot read", async () => {
    for (const reason of [
      refused(Code.NotFound, Cause.NOT_FOUND),
      new ApiError({ kind: "stale" }),
      new ApiError({ kind: "invalid" }),
    ]) {
      const views = {
        get: async () => {
          throw reason;
        },
      } as unknown as OpenViews;
      await expect(
        openModuleOf(
          apiGiving(() => ({ attempt: { start: START } })),
          views,
          "p1",
          "a1",
        ),
      ).resolves.toBeUndefined();
    }
  });

  it("fails as the manifest's read does when it did not answer: the module is not known", async () => {
    await expect(
      openModuleOf(
        apiGiving(() => ({ attempt: { start: START } })),
        viewsOf(),
        "p1",
        "a1",
      ),
    ).rejects.toThrow("no manifest");
  });

  it("refuses as GetOpenAttempt does, and an attempt without its start", async () => {
    const gone = new ConnectError("gone", Code.NotFound);
    const api = apiGiving(() => {
      throw gone;
    });
    await expect(openModuleOf(api, viewsOf(), "p1", "a1")).rejects.toBe(gone);
    await expect(
      openModuleOf(
        apiGiving(() => ({ attempt: {} })),
        viewsOf(),
        "p1",
        "a1",
      ),
    ).rejects.toThrow("an open attempt without its start");
    await expect(
      openModuleOf(
        apiGiving(() => ({ attempt: { start: { packageDigest: "d" } } })),
        viewsOf(),
        "p1",
        "a1",
      ),
    ).rejects.toThrow("an open attempt without its start");
  });
});

describe("openNoMore", () => {
  it("is api's word that the attempt is closed or not known, and no other failure", () => {
    expect(openNoMore(refused(Code.FailedPrecondition, Cause.ATTEMPT_CLOSED))).toBe(true);
    expect(openNoMore(refused(Code.NotFound, Cause.NOT_FOUND))).toBe(true);
    expect(openNoMore(new ConnectError("down", Code.Unavailable))).toBe(false);
    expect(openNoMore(refused(Code.PermissionDenied, Cause.NO_PROFILE))).toBe(false);
    expect(openNoMore(new Error("no manifest"))).toBe(false);
  });
});

describe("goesOn", () => {
  const MODULE = "novatrail/olympiad-math";
  const open = { moduleId: MODULE, skillIds: ["counting", "patterns"] };

  it("goes on with the module's attempt while the tutor chooses the skill", () => {
    expect(goesOn(open, MODULE)).toBe(true);
    expect(goesOn(open, "novatrail/physics")).toBe(false);
    expect(goesOn(undefined, MODULE)).toBe(false);
  });

  it("goes on with a task of the task skill alone", () => {
    expect(goesOn(open, MODULE, `${MODULE}/skill/patterns`)).toBe(true);
    expect(goesOn(open, MODULE, `${MODULE}/skill/halves`)).toBe(false);
    // Skills api did not name are no other skill.
    expect(goesOn({ moduleId: MODULE, skillIds: [] }, MODULE, `${MODULE}/skill/patterns`)).toBe(
      true,
    );
  });
});
