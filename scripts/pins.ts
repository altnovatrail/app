// The versions in package.json that another package or the spec submodule decides, held to it:
// - the set of icons is the version that the UI packages of @altnovatrail installed name in their
//   devDependencies, canvas and skill-map: one set of icons in every interface.
//   A package that names no set is passed over;
// - @bufbuild/protobuf is the version @altnovatrail/contracts names in its dependencies, so that the
//   contracts' code and the app's client share one runtime of protobuf;
// - @altnovatrail/contracts and @altnovatrail/spec are the version of spec_tag in the justfile, the
//   submodule's tag, so that a move to a tag cannot raise one and leave the other;
// - @capacitor/core is the version of @capacitor/ios, the shell of the app for iOS: the two are the
//   page's side and the system's of one bridge, and a release moves both;
// - each package of @firebase is in the lock file once: @firebase/auth registers itself with the
//   component container of @firebase/app, and a second copy of @firebase/component would hold a
//   container of its own;
// - no package is a link to a folder: a working copy of canvas reaches the development server by
//   `just dev-canvas`, never through package.json or the lock file, and release-verify-npm passes
//   a link over unverified.
// Run as `node scripts/pins.ts` it prints what is wrong; a test in ci-test runs it on this tree.
import { readFileSync } from "node:fs";
import { packageName } from "./notice.ts";

interface Manifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
}

interface LockPackage {
  readonly version?: string;
  readonly link?: boolean;
  readonly resolved?: string;
}

/** The packages of spec's release, at the version of the submodule's tag. */
export const TAGGED = ["@altnovatrail/contracts", "@altnovatrail/spec"] as const;

/** The version `spec_tag` of a justfile names, without its "v"; undefined when it names none. */
export function specTag(justfile: string): string | undefined {
  return /^spec_tag := "v([^"]+)"$/m.exec(justfile)?.[1];
}

/** What is wrong with the versions of spec's packages in a package.json, against the tag. */
export function tagProblems(app: Manifest, tag: string): string[] {
  const all = { ...app.dependencies, ...app.devDependencies };
  return TAGGED.filter((name) => all[name] !== tag).map(
    (name) => `${name} is ${all[name] ?? "missing"}, but spec_tag is v${tag}`,
  );
}

/** The lock file, as far as this check reads it. */
export interface Lock {
  readonly packages: Readonly<Record<string, LockPackage>>;
}

/** The npm package of the set of icons. */
export const SET = "@iconify-json/material-symbols";
/** The UI packages of @altnovatrail whose set of icons the app's has to be. */
export const UI_PACKAGES = ["@altnovatrail/canvas", "@altnovatrail/skill-map"] as const;
/** The package of the contracts, and the runtime of protobuf its code is generated for. */
export const CONTRACTS = "@altnovatrail/contracts";
export const PROTOBUF = "@bufbuild/protobuf";
/** The two sides of the native shell's bridge. */
export const SHELL = ["@capacitor/core", "@capacitor/ios"] as const;

/**
 * What is wrong with the versions of a package.json, against the manifests of the packages it
 * installed, read by name — undefined for a package that is not installed — and its lock file.
 */
export function pinProblems(
  app: Manifest,
  installed: (name: string) => Manifest | undefined,
  lock: Lock,
): string[] {
  const problems: string[] = [];
  const deps = app.dependencies ?? {};
  for (const ui of UI_PACKAGES) {
    const wanted = installed(ui)?.devDependencies?.[SET];
    if (wanted !== undefined && deps[SET] !== wanted) {
      problems.push(`${SET} is ${deps[SET] ?? "missing"}, but ${ui} takes ${wanted}`);
    }
  }
  const runtime = installed(CONTRACTS)?.dependencies?.[PROTOBUF];
  if (runtime !== undefined && deps[PROTOBUF] !== runtime) {
    problems.push(
      `${PROTOBUF} is ${deps[PROTOBUF] ?? "missing"}, but ${CONTRACTS} takes ${runtime}`,
    );
  }
  const [core, ios] = SHELL.map((name) => deps[name]);
  if (core !== ios) {
    problems.push(`${SHELL[0]} is ${core ?? "missing"}, but ${SHELL[1]} is ${ios ?? "missing"}`);
  }
  const copies = new Map<string, string[]>();
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === "") continue;
    if (entry.link === true) problems.push(`${path} is a link to ${entry.resolved ?? "a folder"}`);
    const name = packageName(path);
    if (name.startsWith("@firebase/")) copies.set(name, [...(copies.get(name) ?? []), path]);
  }
  for (const [name, paths] of copies) {
    if (paths.length > 1) problems.push(`${name} is in the lock file ${paths.length} times`);
  }
  return problems;
}

/** The check of this repository: 0 when every pin holds, else 1, with what is wrong. */
export function run(root = "."): number {
  const read = (path: string) => JSON.parse(readFileSync(`${root}/${path}`, "utf8"));
  const installed = (name: string): Manifest | undefined => {
    try {
      return read(`node_modules/${name}/package.json`);
    } catch {
      return undefined;
    }
  };
  let justfile = "";
  try {
    justfile = readFileSync(`${root}/justfile`, "utf8");
  } catch {
    // A tree without a justfile has no tag to hold the packages to.
  }
  const tag = specTag(justfile);
  const app: Manifest = read("package.json");
  const problems = [
    ...pinProblems(app, installed, read("package-lock.json")),
    ...(tag === undefined ? [] : tagProblems(app, tag)),
  ];
  if (problems.length > 0) {
    console.error(`pins: ${problems.join("; ")}`);
    return 1;
  }
  console.log("pins: ok");
  return 0;
}

if (import.meta.main) process.exit(run());
