// The Xcode project of the app for iOS, held in its text where no Xcode runs: what the app is
// promised to be, what it is built from, and when a machine with macOS is taken to check it.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { shippedPackages } from "./notice.ts";

const resolved = JSON.parse(
  readFileSync(
    "ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved",
    "utf8",
  ),
);
const project = readFileSync("ios/App/App.xcodeproj/project.pbxproj", "utf8");
const plist = readFileSync("ios/App/App/Info.plist", "utf8");
const config = JSON.parse(readFileSync("ios/App/App/capacitor.config.json", "utf8"));
/** Every value the project gives a setting, each once. */
const values = (setting: string) => [
  ...new Set([...project.matchAll(new RegExp(`\\b${setting} = (.+);`, "g"))].map((m) => m[1])),
];
/** The strings or the word a key of Info.plist holds. */
const held = (key: string): string[] => {
  const body = new RegExp(
    `<key>${key}</key>\\s*(<array>[^]*?</array>|<[^>]+/>|<string>.*?</string>)`,
  ).exec(plist)?.[1];
  if (body === undefined) throw new Error(`Info.plist has no ${key}`);
  const strings = [...body.matchAll(/<string>(.*?)<\/string>/g)].map((m) => m[1] as string);
  return strings.length > 0 ? strings : [body];
};

describe("the project of the app for iOS", () => {
  it("is for iPhone and iPad from iOS 26 on, in every orientation and in app's languages", () => {
    expect(values("IPHONEOS_DEPLOYMENT_TARGET")).toEqual(["26.0"]);
    expect(values("TARGETED_DEVICE_FAMILY")).toEqual(['"1,2"']);
    expect(held("UISupportedInterfaceOrientations").sort()).toEqual([
      "UIInterfaceOrientationLandscapeLeft",
      "UIInterfaceOrientationLandscapeRight",
      "UIInterfaceOrientationPortrait",
      "UIInterfaceOrientationPortraitUpsideDown",
    ]);
    expect(held("CFBundleLocalizations")).toEqual(["en", "ru"]);
  });

  it("compiles every file of the app's own Swift, and gives no two things one ID", () => {
    const files = readdirSync("ios/App/App").filter((name) => name.endsWith(".swift"));
    const compiled = [...project.matchAll(/^\t\t\t\t\w+ \/\* (.+\.swift) in Sources \*\/,$/gm)];
    expect(compiled.map((m) => m[1])).toEqual(expect.arrayContaining(files));
    const ids = [...project.matchAll(/^\t\t(\w{24}) .*= \{/gm)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("asks for the camera and the microphone alone, with the reason in each of its languages", () => {
    // The reasons stand in Info.plist too: WebKit gives no camera to an app without one there. For
    // the photos there is none: the system's own picker asks nothing, and a reason to add to them
    // would offer to save a child's work there. For the recognition of speech there is none either:
    // the one that runs on the device alone asks nothing, and without a reason the system closes to
    // the app the one that may send the sound to Apple, WebKit's own among it.
    const asked = [...plist.matchAll(/<key>(NS\w+UsageDescription)<\/key>/g)].map((m) => m[1]);
    expect(asked).toEqual(["NSCameraUsageDescription", "NSMicrophoneUsageDescription"]);
    const said = held("CFBundleLocalizations").map((language) => {
      const text = readFileSync(`ios/App/App/${language}.lproj/InfoPlist.strings`, "utf8");
      const strings = [...text.matchAll(/^"(\w+)" = "([^"]+)";$/gm)];
      expect(
        strings.map((m) => m[1]),
        language,
      ).toEqual(asked);
      expect(project).toContain(`path = ${language}.lproj/InfoPlist.strings;`);
      return strings.map((m) => m[2]);
    });
    expect(new Set(said.flat()).size).toBe(said.flat().length);
    expect(said[0]).toEqual(asked.map((key) => held(key as string)[0]));
  });

  it("says that it holds no encryption of its own", () => {
    expect(held("ITSAppUsesNonExemptEncryption")).toEqual(["<false/>"]);
  });

  it("takes its ID, name and versions from the build, and holds the ID of no real app", () => {
    expect(values("PRODUCT_BUNDLE_IDENTIFIER")).toEqual([
      '"$(APP_BUNDLE_ID)"',
      '"$(APP_BUNDLE_ID).uitests"',
    ]);
    expect(values("APP_BUNDLE_ID")).toEqual(["org.example.novatrail"]);
    expect(values("DEVELOPMENT_TEAM")).toEqual([]);
    expect(held("CFBundleIdentifier")).toEqual(["$(PRODUCT_BUNDLE_IDENTIFIER)"]);
    expect(held("CFBundleDisplayName")).toEqual(["$(APP_NAME)"]);
    // The system names the app by this one when it asks about the sign-in.
    expect(held("CFBundleName")).toEqual(["$(APP_NAME)"]);
    expect(held("CFBundleShortVersionString")).toEqual(["$(MARKETING_VERSION)"]);
    expect(held("CFBundleVersion")).toEqual(["$(CURRENT_PROJECT_VERSION)"]);
  });

  it("takes Google's client from the build, and holds none", () => {
    expect(values("APP_GOOGLE_CLIENT_ID")).toEqual(['""']);
    expect(held("GoogleClientID")).toEqual(["$(APP_GOOGLE_CLIENT_ID)"]);
  });

  it("builds in no Swift code but its own, packages the lock file ships and AppAuth", () => {
    // npm has no AppAuth: it comes by its address, at the revision Package.resolved holds, and the
    // licenses' check does not see it, so NOTICE is held to it here.
    expect(project.match(/isa = XCRemoteSwiftPackageReference;/g)).toHaveLength(1);
    expect(values("repositoryURL")).toEqual(['"https://github.com/openid/AppAuth-iOS.git"']);
    expect(values("kind")).toEqual(["exactVersion"]);
    const [version] = values("version");
    expect(resolved.pins).toEqual([
      {
        identity: "appauth-ios",
        kind: "remoteSourceControl",
        location: "https://github.com/openid/AppAuth-iOS.git",
        state: { revision: expect.stringMatching(/^[0-9a-f]{40}$/), version },
      },
    ]);
    expect(readFileSync("NOTICE", "utf8")).toContain(`AppAuth for iOS ${version}, `);
    // The builds take the revisions of the file, never a newer answer of the address.
    for (const script of ["ios/build.sh", "ios/test.sh"]) {
      const text = readFileSync(script, "utf8");
      expect(text.match(/-onlyUsePackageVersionsFromResolvedFile/g), script).toHaveLength(1);
      expect(text.match(/xcodebuild [bt]/g), script).toHaveLength(1);
    }
    const shipped = shippedPackages(JSON.parse(readFileSync("package-lock.json", "utf8")));
    const paths = [...project.matchAll(/relativePath = "(.+)";/g)].map((m) =>
      resolve("ios/App", m[1] as string),
    );
    expect(paths).toEqual([resolve("node_modules/@capacitor/ios")]);
    expect(shipped.map((pkg) => resolve(pkg.path))).toEqual(expect.arrayContaining(paths));
    // Of Capacitor's products the one without Cordova.
    expect(values("productName")).toEqual(["App", "AppUITests", "Capacitor", "AppAuth"]);
  });

  it("gives the page no way to the network past its policy", () => {
    // Capacitor holds these two whatever the list of plugins says, and its requests by
    // CapacitorHttp are the system's own: no policy of the page and no CORS stops them.
    expect(config.packageClassList).toEqual([]);
    expect(config.plugins).toEqual({
      CapacitorHttp: { disabled: true },
      CapacitorCookies: { disabled: true },
    });
  });

  it("writes no answer of the bridge to the log, Google's tokens among them", () => {
    expect(config.loggingBehavior).toBe("none");
  });

  it("puts no script of the shell into the frames of others", () => {
    // Capacitor's polyfill of the display's folds goes into every frame, a widget's too.
    expect(config.displayFeatures).toEqual({ polyfill: false });
    // The shell opens the build inside the app, never a site by its address.
    expect(config.server).toBeUndefined();
  });
});

describe("ios/changed.sh", () => {
  it("says true for a change of the shell or of Capacitor's version, and false for another", () => {
    const folder = mkdtempSync(join(tmpdir(), "ios-changed-"));
    const git = (...args: string[]) =>
      execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", ...args], {
        cwd: folder,
        encoding: "utf8",
      }).trim();
    const commit = (files: Record<string, string>) => {
      for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, path), text);
      }
      git("add", "--all");
      git("commit", "--quiet", "--message", "x");
      return git("rev-parse", "HEAD");
    };
    const manifest = (ios: string, react: string) =>
      `{\n  "dependencies": {\n    "@capacitor/ios": "${ios}",\n    "react": "${react}"\n  }\n}\n`;
    const changed = (base: string, head: string) =>
      execFileSync(resolve("ios/changed.sh"), [base, head], { cwd: folder, encoding: "utf8" });
    try {
      git("init", "--quiet", "--initial-branch", "main");
      const base = commit({ "package.json": manifest("9.2.1", "19.3.1"), "csp.json": "{}" });
      const other = commit({ "package.json": manifest("9.2.1", "19.3.2"), "src/main.tsx": "1" });
      expect(changed(base, other)).toBe("false\n");
      const version = commit({ "package.json": manifest("9.2.2", "19.3.2") });
      expect(changed(other, version)).toBe("true\n");
      const policy = commit({ "csp.json": `{"img-src":"'self'"}` });
      expect(changed(version, policy)).toBe("true\n");
      const place = commit({ "src/shell/shell.ts": "1" });
      expect(changed(policy, place)).toBe("true\n");
      const shell = commit({ "ios/App/App/App.swift": "1" });
      expect(changed(place, shell)).toBe("true\n");
      // Against what the branch began from: what main has got since is no change of the branch.
      git("checkout", "--quiet", "-b", "branch", other);
      const branch = commit({ "src/main.tsx": "2" });
      expect(changed(shell, branch)).toBe("false\n");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
