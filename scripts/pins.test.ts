import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pinProblems, run, SET, specTag, TAGGED, tagProblems, UI_PACKAGES } from "./pins.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const app = {
  dependencies: { "@iconify-json/material-symbols": "1.2.97", "@bufbuild/protobuf": "2.16.0" },
};

/** Installed manifests by name, as run reads them from node_modules. */
function installed(manifests: Record<string, object>) {
  return (name: string) => manifests[name];
}

const canvas = { devDependencies: { "@iconify-json/material-symbols": "1.2.97" } };
const contracts = { dependencies: { "@bufbuild/protobuf": "2.16.0" } };
const lock = {
  packages: {
    "": {},
    "node_modules/@firebase/app": { version: "0.16.5" },
    "node_modules/@firebase/component": { version: "0.7.5" },
  },
};

describe("pinProblems", () => {
  it("passes a set and a runtime that are the packages' own, and one copy of each @firebase", () => {
    const all = installed({ "@altnovatrail/canvas": canvas, "@altnovatrail/contracts": contracts });
    expect(pinProblems(app, all, lock)).toEqual([]);
  });

  it("passes over a package that is not installed or names no set", () => {
    const some = installed({ "@altnovatrail/skill-map": {} });
    expect(pinProblems({}, some, { packages: {} })).toEqual([]);
  });

  it("names a set that is not canvas's or skill-map's, and one that is missing", () => {
    const skillMap = { devDependencies: { "@iconify-json/material-symbols": "1.2.98" } };
    const all = installed({ "@altnovatrail/canvas": canvas, "@altnovatrail/skill-map": skillMap });
    expect(pinProblems(app, all, lock)).toEqual([
      "@iconify-json/material-symbols is 1.2.97, but @altnovatrail/skill-map takes 1.2.98",
    ]);
    expect(pinProblems({}, all, lock)).toEqual([
      "@iconify-json/material-symbols is missing, but @altnovatrail/canvas takes 1.2.97",
      "@iconify-json/material-symbols is missing, but @altnovatrail/skill-map takes 1.2.98",
    ]);
  });

  it("names a runtime of protobuf that is not the contracts' own", () => {
    const newer = { dependencies: { "@bufbuild/protobuf": "2.17.0" } };
    expect(pinProblems(app, installed({ "@altnovatrail/contracts": newer }), lock)).toEqual([
      "@bufbuild/protobuf is 2.16.0, but @altnovatrail/contracts takes 2.17.0",
    ]);
    expect(pinProblems({}, installed({ "@altnovatrail/contracts": newer }), lock)).toEqual([
      "@bufbuild/protobuf is missing, but @altnovatrail/contracts takes 2.17.0",
    ]);
  });

  it("names the two sides of the native shell at different versions", () => {
    const shell = (core: string) => ({
      dependencies: { ...app.dependencies, "@capacitor/core": core, "@capacitor/ios": "9.2.1" },
    });
    expect(pinProblems(shell("9.2.1"), installed({}), lock)).toEqual([]);
    expect(pinProblems(shell("9.2.0"), installed({}), lock)).toEqual([
      "@capacitor/core is 9.2.0, but @capacitor/ios is 9.2.1",
    ]);
    const one = { dependencies: { "@capacitor/ios": "9.2.1" } };
    expect(pinProblems(one, installed({}), lock)).toEqual([
      "@capacitor/core is missing, but @capacitor/ios is 9.2.1",
    ]);
  });

  it("names a link to a folder and a second copy of a package of @firebase", () => {
    const linked = {
      packages: {
        ...lock.packages,
        "node_modules/@altnovatrail/canvas": { resolved: "../canvas", link: true },
        "node_modules/@firebase/auth/node_modules/@firebase/component": { version: "0.7.4" },
        "node_modules/other": { link: true },
        "packages/@firebase/app": { version: "0.0.0" },
      },
    };
    expect(pinProblems(app, installed({}), linked)).toEqual([
      "node_modules/@altnovatrail/canvas is a link to ../canvas",
      "node_modules/other is a link to a folder",
      "@firebase/component is in the lock file 2 times",
    ]);
  });
});

describe("tagProblems", () => {
  it("passes spec's packages at the tag, in dependencies or devDependencies", () => {
    const at = {
      dependencies: { "@altnovatrail/contracts": "0.18.34" },
      devDependencies: { "@altnovatrail/spec": "0.18.34" },
    };
    expect(tagProblems(at, "0.18.34")).toEqual([]);
  });

  it("names a package of spec at another version, or missing", () => {
    const off = { devDependencies: { "@altnovatrail/spec": "0.18.12" } };
    expect(tagProblems(off, "0.18.34")).toEqual([
      "@altnovatrail/contracts is missing, but spec_tag is v0.18.34",
      "@altnovatrail/spec is 0.18.12, but spec_tag is v0.18.34",
    ]);
  });

  it("reads the tag from a justfile's spec_tag, and none from one without it", () => {
    expect(specTag('bin := "x"\nspec_tag := "v0.18.34"\n')).toBe("0.18.34");
    expect(specTag("ci: ci-lint\n")).toBeUndefined();
  });
});

describe("run", () => {
  it("passes this repository, as npm ci installed it", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run()).toBe(0);
  });

  it("holds this repository's packages of spec to the spec_tag its justfile names", () => {
    const tag = specTag(readFileSync("justfile", "utf8"));
    expect(tag).toBeDefined();
    const app = JSON.parse(readFileSync("package.json", "utf8"));
    expect(TAGGED.map((name) => app.dependencies[name] ?? app.devDependencies[name])).toEqual([
      tag,
      tag,
    ]);
  });

  it.each(UI_PACKAGES)(
    "holds this repository's set to the one its %s names, not passing it over",
    (ui) => {
      const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
      const named = read(`node_modules/${ui}/package.json`).devDependencies?.[SET];
      expect(named).toBeDefined();
      expect(read("package.json").dependencies[SET]).toBe(named);
    },
  );

  it("fails a tree whose set is not canvas's, and names it", () => {
    const root = mkdtempSync(join(tmpdir(), "pins-"));
    const write = (path: string, value: object) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), JSON.stringify(value));
    };
    try {
      write("package.json", { dependencies: { "@iconify-json/material-symbols": "1.2.98" } });
      write("package-lock.json", { packages: {} });
      write("node_modules/@altnovatrail/canvas/package.json", canvas);
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(run(root)).toBe(1);
      expect(error.mock.calls[0]?.[0]).toContain("but @altnovatrail/canvas takes 1.2.97");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("fails a tree whose packages of spec are not at its spec_tag, and names them", () => {
    const root = mkdtempSync(join(tmpdir(), "pins-"));
    try {
      writeFileSync(join(root, "justfile"), 'spec_tag := "v0.18.34"\n');
      writeFileSync(
        join(root, "package.json"),
        JSON.stringify({
          dependencies: { "@altnovatrail/contracts": "0.18.34" },
          devDependencies: { "@altnovatrail/spec": "0.18.12" },
        }),
      );
      writeFileSync(join(root, "package-lock.json"), JSON.stringify({ packages: {} }));
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(run(root)).toBe(1);
      expect(error.mock.calls[0]?.[0]).toBe(
        "pins: @altnovatrail/spec is 0.18.12, but spec_tag is v0.18.34",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
