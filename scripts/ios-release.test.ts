// The archive of the app for iOS in a release, packed of this repository as it is: nothing the app
// is built from left behind and no test in it, the same bytes twice, and with the site's archive
// enough to write the web folder and start the build in a folder that holds nothing else. The build
// itself needs a Mac: the workflow iOS makes it, from the two archives alone.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { archived, packed } from "./archive.ts";
import { iosArchiveName, iosArchiveProblems, packIos, withImports } from "./ios-release.ts";
import { pack, repositoryNotices } from "./release.ts";

const VERSION = "v0.1.2";
const NOTICES = repositoryNotices();
const SITE = { name: `app_${VERSION}.tar.gz`, sha256: "0".repeat(64) };

/** What of ios/ is no part of the app: a new file beside these is the app's, or is named here. */
const NOT_THE_APP =
  /^ios\/(?:App\/AppUITests\/|test\/|walk\/|(?:build|test|changed)\.sh$|deployment\.test\.json$|scenes\.config\.ts$)/;

const folders: string[] = [];
const temporary = () => {
  const folder = mkdtempSync(join(tmpdir(), "ios-release-"));
  folders.push(folder);
  return folder;
};
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** The tree's files by these pathspecs, but those git ignores. */
const inTree = (...paths: string[]) =>
  execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...paths],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean)
    .sort();

const archive = packIos(".", VERSION, SITE, NOTICES);
const files = archived(archive).files as ReadonlyMap<string, Buffer>;
const paths = [...files.keys()].sort();

describe("the archive of the app for iOS", () => {
  it("is named by its version, holds its layout and is the same bytes twice", () => {
    expect(iosArchiveName(SITE.name)).toBe("app-ios_v0.1.2.tar.gz");
    expect(iosArchiveProblems(archive, NOTICES)).toEqual([]);
    expect(packIos(".", VERSION, SITE, NOTICES).equals(archive)).toBe(true);
    expect(JSON.parse(files.get("release.json")?.toString() ?? "")).toEqual({
      version: VERSION,
      site: SITE,
    });
  });

  it("holds every file of ios/ but the tests, and nothing git ignores", () => {
    const wanted = inTree("ios").filter((path) => !NOT_THE_APP.test(path));
    expect(paths.filter((path) => path.startsWith("ios/"))).toEqual(wanted);
    expect(
      paths.filter((path) => /test/i.test(path) && !path.endsWith("/TestFlight.swift")),
    ).toEqual([]);
  });

  it("holds Capacitor's package whole, with its licence", () => {
    const listed = execFileSync("find", ["node_modules/@capacitor/ios", "-type", "f"], {
      encoding: "utf8",
    });
    expect(paths.filter((path) => path.startsWith("node_modules/"))).toEqual(
      listed.trim().split("\n").sort(),
    );
    expect(paths).toContain("node_modules/@capacitor/ios/LICENSE");
  });

  it("is built from nothing the release does not look at for a change", () => {
    const workflow = readFileSync(".github/workflows/release.yml", "utf8");
    const block = /^( +)paths: \|\n((?:\1 {2}.+\n)+)/m.exec(workflow)?.[2] ?? "";
    const looked = inTree(...block.trim().split(/\n\s+/));
    const own = paths.filter((path) => !/^node_modules\/|^release\.json$/.test(path));
    expect(looked).toEqual(expect.arrayContaining(own));
    // And no release comes out for a change of a test alone.
    expect(looked.filter((path) => NOT_THE_APP.test(path))).toEqual([]);
  });

  it("leaves what a build and a person leave in the project", () => {
    const root = temporary();
    for (const path of paths.filter((path) => path !== "release.json")) {
      mkdirSync(join(root, path, ".."), { recursive: true });
      copyFileSync(path, join(root, path));
    }
    for (const path of [
      "ios/App/App/public/deployment.json",
      "ios/App/App.xcodeproj/xcuserdata/someone.xcuserdatad/state.plist",
      "ios/App/AppUITests/ShellTests.swift",
      "ios/DerivedData/a",
      "ios/out/build.log",
    ]) {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), "x");
    }
    expect(packIos(root, VERSION, SITE, NOTICES).equals(archive)).toBe(true);
    // A new file of the app goes in by itself.
    writeFileSync(join(root, "ios/App/App/New.swift"), "x");
    expect(
      archived(packIos(root, VERSION, SITE, NOTICES)).files?.has("ios/App/App/New.swift"),
    ).toBe(true);
  });

  it("follows a script's imports, those of types aside, and takes no package", () => {
    const root = temporary();
    mkdirSync(join(root, "b"));
    writeFileSync(
      join(root, "a.ts"),
      'import { x } from "node:fs";\nimport type { T } from "some-package";\nimport {\n  type U,\n  c,\n} from "./b/c.ts";\nexport { d } from "./b/d.ts";\n',
    );
    writeFileSync(join(root, "b/c.ts"), 'import "../a.ts";\n');
    writeFileSync(join(root, "b/d.ts"), "");
    expect(withImports("a.ts", root)).toEqual(["a.ts", "b/c.ts", "b/d.ts"]);
    writeFileSync(join(root, "b/d.ts"), 'import y from "some-package";\n');
    expect(() => withImports("a.ts", root)).toThrow("takes the package some-package");
    rmSync(join(root, "b/d.ts"));
    expect(() => withImports("a.ts", root)).toThrow("ENOENT");
  });

  it("is refused without a file it needs, with a site inside, and with other notices", () => {
    const changed = (change: (bodies: Map<string, Buffer>) => void) => {
      const bodies = new Map(files);
      change(bodies);
      return iosArchiveProblems(packed(bodies), NOTICES).join("; ");
    };
    expect(changed((bodies) => bodies.delete("scripts/shell.ts"))).toMatch(
      /holds no scripts\/shell\.ts$/,
    );
    for (const path of ["ios/App/App/public/index.html", "ios/deployment.test.json"]) {
      expect(changed((bodies) => bodies.set(path, Buffer.from("x")))).toContain(`holds ${path}`);
    }
    expect(changed((bodies) => bodies.set("NOTICE", Buffer.from("x")))).toMatch(
      /NOTICE of the archive .* is not the repository's/,
    );
    expect(iosArchiveProblems(Buffer.from("x"), NOTICES)).toHaveLength(1);
  });
});

describe("the two archives of a release, with nothing of this repository beside", () => {
  it("write the web folder with the notices of what the app is built from, and start the build", () => {
    const root = temporary();
    const site = pack("build", NOTICES);
    const sha256 = createHash("sha256").update(site).digest("hex");
    const ios = packIos(".", VERSION, { name: SITE.name, sha256 }, NOTICES);
    mkdirSync(join(root, "site"));
    execFileSync("tar", ["-xzf", "-", "-C", join(root, "site")], { input: site });
    execFileSync("tar", ["-xzf", "-", "-C", root], { input: ios });
    copyFileSync("ios/deployment.test.json", join(root, "deployment.json"));
    const bin = join(root, "bin");
    mkdirSync(bin);
    const env = { PATH: `${bin}:${process.env.PATH}`, CALLS: join(root, "calls") };
    const archiveSh = (...settings: string[]) =>
      spawnSync(join(root, "ios/archive.sh"), ["out/App.xcarchive", ...settings], {
        cwd: root,
        env,
        encoding: "utf8",
      });
    writeFileSync(join(bin, "xcodebuild"), '#!/bin/sh\nprintf "%s\\n" "$@" > "$CALLS"\n', {
      mode: 0o755,
    });

    const early = archiveSh();
    expect(early.status).toBe(1);
    expect(early.stderr).toContain("no web folder");

    const web = "ios/App/App/public";
    execFileSync(process.execPath, ["scripts/shell.ts", "site", "deployment.json", web], {
      cwd: root,
      env,
    });
    const notice = readFileSync(join(root, web, "NOTICE"), "utf8");
    expect(notice).toMatch(/^@capacitor\/ios \S+ — MIT — /m);
    expect(notice).toMatch(/AppAuth for iOS \d/);
    expect(existsSync(join(root, web, "deployment.json"))).toBe(true);

    const built = archiveSh("CURRENT_PROJECT_VERSION=7", "APP_NAME=My copy");
    expect(built.stderr).toBe("");
    expect(built.status).toBe(0);
    const asked = readFileSync(join(root, "calls"), "utf8").trim().split("\n");
    expect(asked[0]).toBe("archive");
    expect(asked[asked.indexOf("-archivePath") + 1]).toBe(join(root, "out/App.xcarchive"));
    expect(asked.slice(-4)).toEqual([
      "MARKETING_VERSION=0.1.2",
      "CODE_SIGNING_ALLOWED=NO",
      "CURRENT_PROJECT_VERSION=7",
      "APP_NAME=My copy",
    ]);

    // Xcode's own refusal is the script's, with its errors in sight.
    writeFileSync(join(bin, "xcodebuild"), '#!/bin/sh\necho "a.swift: error: no"\nexit 65\n');
    const failed = archiveSh();
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain("a.swift: error: no");

    // A tree of the repository has no release to be the version of.
    rmSync(join(root, "release.json"));
    expect(archiveSh().stderr).toContain("no version of a release");
  });
});
