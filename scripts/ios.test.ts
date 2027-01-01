// The Xcode project of the app for iOS, held in its text where no Xcode runs: what the app is
// promised to be, what it is built from, and when a machine with macOS is taken to check it.
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ICON, iconOf, run } from "./ios-icon.ts";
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

  it("tells the bridge of every part in Swift, and gives the window to the shell's own controller", () => {
    const own = readFileSync("ios/App/App/App.swift", "utf8");
    const parts = readdirSync("ios/App/App")
      .filter((name) => name.endsWith(".swift"))
      .flatMap((name) => [
        ...readFileSync(`ios/App/App/${name}`, "utf8").matchAll(/class (\w+): CAPPlugin,/g),
      ])
      .map((m) => m[1]);
    const told = [...own.matchAll(/registerPluginInstance\((\w+)\(\)\)/g)].map((m) => m[1]);
    expect(told).toEqual(parts.sort());
    const [scene] = held("UISceneDelegateClassName");
    expect(own).toContain(
      `final class ${scene?.split(".")[1]}: UIResponder, UIWindowSceneDelegate`,
    );
    expect(scene).toMatch(/^\$\(PRODUCT_MODULE_NAME\)\./);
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

  it("tells Apple what data leaves the device, in Apple's words alone, and that nothing tracks", () => {
    // App Store Connect refuses a manifest with a key or a value it does not know, and only there.
    const file = readFileSync("ios/App/App/PrivacyInfo.xcprivacy", "utf8");
    expect(project).toContain("/* PrivacyInfo.xcprivacy in Resources */,");
    expect(file).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(file).toMatch(/<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
    expect(file).toMatch(/<key>NSPrivacyAccessedAPITypes<\/key>\s*<array\/>/);
    // Each entry read as its words in order: the kind, tied to a person, not for tracking, its uses.
    const told = file
      .split("<dict>")
      .slice(2)
      .map((entry) => {
        const words = [...entry.matchAll(/>(\w+)<|<(true|false)\/>/g)].map((m) => m[1] ?? m[2]);
        const [key, kind, linked, isLinked, tracking, tracks, purposes, ...uses] = words;
        expect([key, linked, isLinked, tracking, tracks, purposes]).toEqual([
          "NSPrivacyCollectedDataType",
          "NSPrivacyCollectedDataTypeLinked",
          "true",
          "NSPrivacyCollectedDataTypeTracking",
          "false",
          "NSPrivacyCollectedDataTypePurposes",
        ]);
        expect(kind).toMatch(/^NSPrivacyCollectedDataType/);
        return [
          kind?.slice("NSPrivacyCollectedDataType".length),
          uses.map((use) => use?.replace("NSPrivacyCollectedDataTypePurpose", "")),
        ];
      });
    expect(Object.fromEntries(told)).toEqual({
      Name: ["AppFunctionality"],
      EmailAddress: ["AppFunctionality"],
      PhotosorVideos: ["AppFunctionality"],
      CustomerSupport: ["AppFunctionality"],
      OtherUserContent: ["AppFunctionality"],
      UserID: ["AppFunctionality"],
      ProductInteraction: ["AppFunctionality", "ProductPersonalization"],
      OtherDiagnosticData: ["AppFunctionality"],
      OtherDataTypes: ["AppFunctionality", "ProductPersonalization"],
    });
  });

  it("calls none of the system's parts that Apple wants a reason for, as its manifest says", () => {
    // Capacitor and AppAuth answer for theirs in manifests of their own.
    const asked =
      /UserDefaults|AppStorage|systemUptime|mach_absolute_time|activeInputModes|[cC]reationDate|[mM]odificationDate|getattrlist|\bf?l?stat(at|v?fs)?\(|[vV]olume\w*Capacity|systemFreeSize|systemSize/;
    for (const name of readdirSync("ios/App/App").filter((name) => name.endsWith(".swift"))) {
      expect(readFileSync(`ios/App/App/${name}`, "utf8"), name).not.toMatch(asked);
    }
    expect(existsSync("node_modules/@capacitor/ios/Sources/Capacitor/PrivacyInfo.xcprivacy")).toBe(
      true,
    );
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
    for (const script of ["ios/build.sh", "ios/test.sh", "ios/archive.sh"]) {
      const text = readFileSync(script, "utf8");
      expect(text.match(/-onlyUsePackageVersionsFromResolvedFile/g), script).toHaveLength(1);
      expect(text.match(/xcodebuild [abt]/g), script).toHaveLength(1);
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

  it("zooms the page by a pinch, as the browser does", () => {
    expect(config.ios).toEqual({ backgroundColor: "#F5F5F7", zoomEnabled: true });
  });

  it("puts no script of the shell into the frames of others", () => {
    // Capacitor's polyfill of the display's folds goes into every frame, a widget's too.
    expect(config.displayFeatures).toEqual({ polyfill: false });
    // The shell opens the build inside the app, never a site by its address.
    expect(config.server).toBeUndefined();
  });
});

describe("the icon and the launch screen", () => {
  const CATALOG = "ios/App/App/Assets.xcassets";
  const launch = readFileSync("ios/App/App/LaunchScreen.storyboard", "utf8");
  const all = (pattern: RegExp) => [...launch.matchAll(pattern)].map((m) => m[1] as string);

  /** The size of a PNG and whether it has a channel of transparency. */
  const png = (path: string) => {
    const bytes = readFileSync(path);
    expect(bytes.subarray(1, 4).toString("latin1"), path).toBe("PNG");
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), kind: bytes[25] };
  };

  it("has every picture its catalog names, and names every picture it has", () => {
    for (const set of readdirSync(CATALOG).filter((name) => name.endsWith("set"))) {
      const { images } = JSON.parse(readFileSync(`${CATALOG}/${set}/Contents.json`, "utf8"));
      if (images === undefined) continue;
      const named = (images as { filename?: string }[]).flatMap(({ filename }) => filename ?? []);
      const there = readdirSync(`${CATALOG}/${set}`).filter((name) => name !== "Contents.json");
      expect([...new Set(named)].sort(), set).toEqual(there.sort());
    }
    expect(values("ASSETCATALOG_COMPILER_APPICON_NAME")).toEqual(["AppIcon"]);
    for (const resource of ["Assets.xcassets", "LaunchScreen.storyboard"]) {
      expect(project).toContain(`/* ${resource} in Resources */,`);
    }
  });

  it("has one icon, light and dark, whole and opaque as the store takes it", () => {
    for (const name of ["light", "dark"]) {
      // Kind 2 is red, green and blue with nothing transparent.
      expect(png(`${ICON}/${name}.png`), name).toEqual({ width: 1024, height: 1024, kind: 2 });
    }
  });

  it("is the pair the mockup names, where the submodule has it", () => {
    const pair = iconOf("spec");
    if (pair === undefined) return;
    expect(readFileSync(`${ICON}/light.png`).equals(readFileSync(pair.light))).toBe(true);
    expect(readFileSync(`${ICON}/dark.png`).equals(readFileSync(pair.dark))).toBe(true);
  });

  it("is copied from the folder of spec named, by the name its icon.json gives", () => {
    const folder = mkdtempSync(join(tmpdir(), "ios-icon-"));
    const said = vi.spyOn(console, "log").mockImplementation(() => {});
    const refused = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(iconOf(folder)).toBeUndefined();
      expect(run(folder, folder)).toBe(1);
      expect(refused.mock.lastCall?.[0]).toContain("has no icon");
      const icon = join(folder, "draft/mockup/icon");
      mkdirSync(icon, { recursive: true });
      writeFileSync(join(icon, "icon.json"), `{"chosen":"../x"}`);
      expect(() => iconOf(folder)).toThrow("names no picture");
      writeFileSync(join(icon, "icon.json"), `{"chosen":"one"}`);
      writeFileSync(join(icon, "one.png"), "light");
      writeFileSync(join(icon, "one-dark.png"), "dark");
      expect(run(folder, folder)).toBe(0);
      expect(readFileSync(join(folder, "light.png"), "utf8")).toBe("light");
      expect(readFileSync(join(folder, "dark.png"), "utf8")).toBe("dark");
      expect(said).toHaveBeenCalledOnce();
    } finally {
      vi.restoreAllMocks();
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("opens on a launch screen whose every part, picture and colour is there", () => {
    expect(held("UILaunchStoryboardName")).toEqual(["LaunchScreen"]);
    const ids = all(/ id="([^"]+)"/g);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(all(/(?:firstItem|secondItem)="([^"]+)"/g)));
    expect(ids).toEqual(expect.arrayContaining(all(/initialViewController="([^"]+)"/g)));
    const pictures = all(/<imageView [^>]*\bimage="([^"]+)"/g);
    const colours = all(/<color key="\w+" name="([^"]+)"/g);
    expect(pictures.length).toBeGreaterThan(0);
    expect(new Set(all(/<image name="([^"]+)"/g))).toEqual(new Set(pictures));
    expect(new Set(all(/<namedColor name="([^"]+)"/g))).toEqual(new Set(colours));
    for (const name of pictures) {
      expect(existsSync(`${CATALOG}/${name}.imageset/Contents.json`), name).toBe(true);
    }
    for (const name of colours) {
      // Each in both looks of the system.
      const { colors } = JSON.parse(
        readFileSync(`${CATALOG}/${name}.colorset/Contents.json`, "utf8"),
      );
      expect(colors, name).toHaveLength(2);
    }
    // The system shows it before any code runs: no text to translate, no class of the app's.
    expect(launch).not.toMatch(/customClass|<label|<button|userDefinedRuntimeAttribute/);
  });
});

describe("the walk of ios/test.sh", () => {
  /** In place of a code: the walk waits for its hand till it is told to end. */
  const WAITS = 99;
  /** What stands for the tools of macOS and for the walk itself, whose codes are given one by one. */
  const TOOL = `#!/bin/bash
name="$(basename "$0")"
echo "$name $*" >> "$FAKES/calls"
case "$name" in
    jq) echo THE-ONE ;;
    plutil) echo said ;;
    sysctl)
        # The machine's load after each wait for its calm.
        line="$(sed -n "$(($(grep -c '^sleep 20$' "$FAKES/calls") + 1))p" "$FAKES/loads")"
        [[ -n "$line" ]] || line="$(tail -1 "$FAKES/loads")"
        echo "{ $line 300.00 200.00 }"
        ;;
    sleep)
        case "$1" in
            20) ;;
            1) exec /bin/sleep 0.1 ;;
            *) exec /bin/sleep "$@" ;;
        esac
        ;;
    ps) for n in 1 2 3 4 5 6; do echo "9.0 0:01.00 $n 1 busy$n"; done; echo "0.1 0:00.10 7 1 speechsynthesisd"; cat "$FAKES/studies" ;;
    xcodebuild)
        cat "$FAKES/log"
        code="$(head -1 "$FAKES/tests")"
        sed -i.kept 1d "$FAKES/tests"
        [[ -z "$code" ]] || exit "$code"
        ;;
    node)
        # The walk goes on for a moment after the test.
        sleep 0.3
        echo "the list" > "$3/walk.txt"
        code="$(head -1 "$FAKES/codes")"
        sed -i.kept 1d "$FAKES/codes"
        if [[ "$code" == ${WAITS} ]]; then
            trap 'echo told >> "$3/walk.txt"; exit 1' TERM
            while true; do /bin/sleep 0.1; done
        fi
        exit "$code"
        ;;
esac
`;
  const waits = (whose: string, line = "App animations complete notification") =>
    `t = 1s Wait for ${whose} to idle\nt = 61s ${line} not received, will attempt to continue.\n`;
  const SYSTEM = "com.apple.springboard";

  /** The script run where the walk ends with these codes, its log holding this, and its tests with those. */
  function walked(
    codes: number[],
    log: string,
    env: Record<string, string> = { CI: "true" },
    tests: number[] = [],
    loads: number[] = [40],
    studies = "0.0 0:02.60 8 1 mediaanalysisd\n",
  ) {
    const folder = mkdtempSync(join(tmpdir(), "ios-test-"));
    try {
      const at = (path: string) => join(folder, path);
      const app = "ios/DerivedData/Build/Products/Debug-iphonesimulator/App.app";
      for (const path of ["bin", "ios/walk", "ios/test", "ios/App/AppUITests", `${app}/public`]) {
        mkdirSync(at(path), { recursive: true });
      }
      copyFileSync("ios/test.sh", at("ios/test.sh"));
      copyFileSync(
        "ios/App/AppUITests/ShellTests.swift",
        at("ios/App/AppUITests/ShellTests.swift"),
      );
      for (const path of ["ios/test/signin.js", "ios/walk/page.js"]) writeFileSync(at(path), "");
      writeFileSync(at(`${app}/public/index.html`), "<head></head>");
      const tools = [
        "xcrun",
        "xcodebuild",
        "node",
        "plutil",
        "codesign",
        "sysctl",
        "sleep",
        "defaults",
        "ps",
      ];
      for (const path of [...tools, "jq"].map((name) => `bin/${name}`).concat("ios/walk/cert.sh")) {
        writeFileSync(at(path), TOOL);
        chmodSync(at(path), 0o755);
      }
      writeFileSync(at("studies"), studies);
      writeFileSync(at("log"), log);
      writeFileSync(at("loads"), `${loads.map((load) => load.toFixed(2)).join("\n")}\n`);
      writeFileSync(at("tests"), `${tests.join("\n")}\n`);
      writeFileSync(at("codes"), `${codes.join("\n")}\n`);
      const { status, stdout } = spawnSync("bash", [at("ios/test.sh"), "iPad", "27.2", "walk"], {
        encoding: "utf8",
        env: {
          PATH: `${at("bin")}:${process.env.PATH}`,
          FAKES: folder,
          WALK_MINUTES: "85",
          ...env,
        },
      });
      const calls = readFileSync(at("calls"), "utf8");
      return {
        status,
        said: stdout,
        walks: calls.match(/^node walk\/machine.ts .* en,ru 85$/gm)?.length,
        laid: calls.match(/^xcrun simctl keychain THE-ONE add-root-cert /gm)?.length,
        // How many times it waited for the machine's calm before each walk.
        waited: calls
          .split(/^node .*$/m)
          .slice(0, -1)
          .map((part) => part.match(/^sleep 20$/gm)?.length ?? 0),
        // Where the simulator's study of photos was put off before the walk.
        unstudied: calls
          .split(/^node .*$/m)[0]
          ?.match(
            /(?<=^xcrun simctl spawn THE-ONE launchctl bootout )[a-z]+(?=(\/\d+)?\/com\.apple\.mediaanalysisd$)/gm,
          ),
        erased: calls.includes("xcrun simctl erase THE-ONE"),
        files: readdirSync(at("ios/out/iPad-27.2")).sort(),
        busy: readFileSync(at("ios/out/iPad-27.2/ps.log"), "utf8"),
        list: readFileSync(at("ios/out/iPad-27.2/walk.txt"), "utf8"),
      };
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }
  const FILES = ["boot.log", "ps.log", "run.log", "testWalk.log", "walk.log", "walk.txt"];

  it("passes with a walk that passed, and fails with one that did not", () => {
    const passed = { status: 0, walks: 1, laid: 1, erased: false, files: FILES };
    expect(walked([0], "")).toMatchObject(passed);
    expect(walked([1], waits(SYSTEM).repeat(5))).toMatchObject({ ...passed, status: 1 });
  });

  it("keeps the load, the five busiest programs and those of speech beside its log", () => {
    const { busy } = walked([0], "");
    expect(busy).toMatch(/^\d\d:\d\d:\d\d load /);
    expect(busy.match(/busy\d/g)).toEqual(["busy1", "busy2", "busy3", "busy4", "busy5"]);
    expect(busy).toContain("speechsynthesisd");
    expect(busy).toContain("mediaanalysisd");
  });

  it("puts the simulator's study of photos off before the walk, and says what it took all the same", () => {
    const off = walked([0], "");
    expect(off).toMatchObject({ status: 0, unstudied: ["system", "user"] });
    expect(off.said).toContain("took 0 s of the processor in the simulator, 3 s on the machine");
    const studies = "205.0 1:11.26 9 4 mediaanalysisd\n0.0 0:02.60 8 1 mediaanalysisd\n";
    const all = walked([0], "", undefined, [], undefined, studies);
    expect(all).toMatchObject({ status: 0, walks: 1 });
    expect(all.said).toContain("took 71 s of the processor in the simulator, 3 s on the machine");
    // A person's own simulator is left as it is.
    expect(walked([0], "", {}).unstudied).toBeNull();
  });

  it("begins on a machine calm twice in a row, or after a quarter of an hour, and at once on a person's own", () => {
    const calm = walked([0], "", undefined, [], [60, 500, 119.9, 300, 90, 80]);
    expect(calm.waited).toEqual([5]);
    expect(calm.said).toContain("the machine is calm");
    const never = walked([0], "", undefined, [], [500]);
    expect(never).toMatchObject({ status: 0, walks: 1, waited: [45] });
    expect(never.said).toContain("THE MACHINE IS NOT CALM");
    expect(walked([0], "", {}, [], [500]).waited).toEqual([0]);
  });

  it("ends a walk whose hand is gone, though its test passed, and says so", () => {
    const { status, said, walks, list } = walked([WAITS], "");
    expect({ status, walks, list }).toEqual({ status: 1, walks: 1, list: "the list\ntold\n" });
    expect(said).toContain("testWalk passed");
    expect(said).toContain("THE HAND IS GONE");
    expect(walked([0], "").said).not.toContain("THE HAND IS GONE");
  });

  it("erases a simulator stuck by itself, and walks once more, once", { timeout: 60_000 }, () => {
    const again = {
      walks: 2,
      laid: 2,
      erased: true,
      files: [...FILES, "testWalk-stuck.log", "walk-stuck.log", "walk-stuck.txt"].sort(),
    };
    const log = `${waits("org.example.app", "App event loop idle notification")}${waits(SYSTEM).repeat(4)}`;
    const mended = walked([3, 0], log);
    expect(mended).toMatchObject({ ...again, status: 0 });
    expect(mended.said).toContain("THE SIMULATOR IS STUCK, not the app");
    expect(walked([3, 3], log)).toMatchObject({ ...again, status: 1 });
    // The test of the first walk ended badly too: the second alone counts.
    expect(walked([3, 0], log, { CI: "true" }, [65])).toMatchObject({ ...again, status: 0 });
    expect(walked([3, 0], log, { CI: "true" }, [65, 65])).toMatchObject({ ...again, status: 1 });
  });

  it("fails by a stuck app at once, and erases no simulator of a person's own", () => {
    const failed = { status: 1, walks: 1, erased: false, files: FILES };
    const app = walked([3], `${waits(SYSTEM).repeat(4)}${waits("org.example.app")}`);
    expect(app).toMatchObject(failed);
    expect(app.said).not.toContain("SIMULATOR IS STUCK");
    const own = walked([3], waits(SYSTEM).repeat(4), {});
    expect(own).toMatchObject(failed);
    expect(own.said).toContain("SIMULATOR IS STUCK");
  });
});

describe("ios/changed.sh", () => {
  it("says true for a change of the shell or of Capacitor's version, and false for another or the walk's", () => {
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
      const walk = commit({ "ios/walk/legs.ts": "1" });
      expect(changed(shell, walk)).toBe("false\n");
      // Against what the branch began from: what main has got since is no change of the branch.
      git("checkout", "--quiet", "-b", "branch", other);
      const branch = commit({ "src/main.tsx": "2" });
      expect(changed(shell, branch)).toBe("false\n");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
