// The second archive of a release: all that the app for iOS is built from but the site itself. Its
// folders are this repository's, so that every path between them holds as it lies unpacked: the
// project ios/App and ios/archive.sh, which builds it; Capacitor's code, node_modules/@capacitor/ios
// as the lock file's integrity gave it, where the project looks for it; scripts/shell.ts, which
// writes the web folder, with every file it imports; NOTICE and LICENSE. And release.json: the
// release's version and the sha256 of the site's archive of the same release, the build that goes
// into the app. The other Swift package comes by the revision of the project's Package.resolved.
//
// Whatever lies in the project goes in, so that a new file of the app cannot be left behind; the
// tests, their stand-ins and what a build leaves do not. It is packed as the site's archive is, to
// the same bytes from the same tree: `just release-files` writes the two side by side.
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import { archived, packed, walk } from "./archive.ts";

/** The site's archive of the same release, by its name and its sha256 in hex. */
export interface SiteArchive {
  readonly name: string;
  readonly sha256: string;
}

const PROJECT = "ios/App";
const BUILDER = "ios/archive.sh";
const CAPACITOR = "node_modules/@capacitor/ios";
const WEB_FOLDER_SCRIPT = "scripts/shell.ts";
const RELEASE = "release.json";

/** Of the project's folder: its tests, the web folder of a build here, and what Xcode keeps of a person. */
const LEFT_OUT = /^(?:AppUITests|App\/public|(?:.*\/)?xcuserdata)\//;

/** What the archive cannot be without, whatever else the project holds. */
const NEEDED = [
  "NOTICE",
  "LICENSE",
  RELEASE,
  BUILDER,
  `${PROJECT}/App.xcodeproj/project.pbxproj`,
  `${PROJECT}/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme`,
  `${PROJECT}/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved`,
  `${CAPACITOR}/Package.swift`,
  `${CAPACITOR}/LICENSE`,
  WEB_FOLDER_SCRIPT,
];

/** The archive's name beside the site's, `app-ios_v0.1.0.tar.gz` for `app_v0.1.0.tar.gz`. */
export function iosArchiveName(site: string): string {
  return site.replace(/^app_/, "app-ios_");
}

/** An import or an export with a string at its end, as Biome keeps each: what it names, and the string. */
const STATEMENT = /^(?:import|export)\b([^"';]*)"([^"]+)";$/gm;

/**
 * The modules a text takes values from: an import of types alone Node strips, and so nothing is
 * taken for it.
 */
function modulesOf(text: string): string[] {
  return [...text.matchAll(STATEMENT)]
    .map(([, names = "", module = ""]) => ({ names: names.trim(), module }))
    .filter(({ names }) => names === "" || (/\bfrom$/.test(names) && !/^type\b/.test(names)))
    .map(({ module }) => module);
}

/** A script and every file it imports, by their paths in the repository; a package is refused. */
export function withImports(script: string, root = "."): string[] {
  const found = new Set<string>();
  const take = (path: string) => {
    if (found.has(path)) return;
    found.add(path);
    for (const module of modulesOf(readFileSync(`${root}/${path}`, "utf8"))) {
      if (module.startsWith("node:")) continue;
      if (!module.startsWith(".")) {
        throw new Error(`${path} takes the package ${module}, which the archive does not hold`);
      }
      take(posix.join(posix.dirname(path), module));
    }
  };
  take(script);
  return [...found];
}

/** The archive of the app for iOS, from the repository's tree with its packages installed. */
export function packIos(
  root: string,
  version: string,
  site: SiteArchive,
  notices: Readonly<Record<string, Buffer>>,
): Buffer {
  const bodies = new Map<string, Buffer | undefined>();
  const add = (path: string, body: Buffer) => {
    for (let at = path.indexOf("/"); at !== -1; at = path.indexOf("/", at + 1)) {
      bodies.set(path.slice(0, at + 1), undefined);
    }
    bodies.set(path, body);
  };
  const files = (folder: string) =>
    walk(`${root}/${folder}`).filter((entry) => !entry.folder && !LEFT_OUT.test(entry.path));
  for (const folder of [PROJECT, CAPACITOR]) {
    for (const { path } of files(folder)) {
      add(`${folder}/${path}`, readFileSync(`${root}/${folder}/${path}`));
    }
  }
  for (const path of [BUILDER, ...withImports(WEB_FOLDER_SCRIPT, root)]) {
    add(path, readFileSync(`${root}/${path}`));
  }
  for (const [name, body] of Object.entries(notices)) add(name, body);
  add(RELEASE, Buffer.from(`${JSON.stringify({ version, site }, null, 2)}\n`));
  return packed(bodies);
}

/** What is wrong with an archive of the app for iOS; empty when nothing is. */
export function iosArchiveProblems(
  archive: Buffer,
  notices: Readonly<Record<string, Buffer>>,
): string[] {
  const { files, problems } = archived(archive);
  if (files === undefined) return problems;
  for (const name of NEEDED) {
    if (!files.has(name)) problems.push(`the archive of the app for iOS holds no ${name}`);
  }
  for (const path of files.keys()) {
    // A site or a deployment's file inside would be an app of nobody's list.
    if (/(?:^|\/)deployment(?:\.\w+)?\.json$|^ios\/App\/App\/public\//.test(path)) {
      problems.push(`the archive of the app for iOS holds ${path}, which whoever builds it writes`);
    }
  }
  for (const [name, body] of Object.entries(notices)) {
    if (files.get(name)?.equals(body) === false) {
      problems.push(`the ${name} of the archive of the app for iOS is not the repository's`);
    }
  }
  return problems;
}
