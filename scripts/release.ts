// The archive of a release of app's build: build/ as it is, with NOTICE and LICENSE beside it
// at the root — the bundle keeps no licence comment of the packages it takes, so the notices travel
// with the code. The layout is the one infra's rollout reads: index.html,
// assets/, deployment.schema.json and csp.json at the root, no deployment.json of its own. The
// archive is packed here, not by a tar of the system: a ustar of the files sorted by name
// (./archive.ts), gzipped with no name, no time and an unknown system, so that the same build gives
// the same bytes on any machine. `just release-files` writes it into dist/ with the archive of the
// app for iOS (./ios-release.ts), which names its sum, and SHA256SUMS, the lines of their sums;
// .github's release.yml signs each of the three: a dependent takes the release's files by its signed
// sums, as of every release of NovaTrail but spec's — infra's list, by its pins. ci-test packs
// build/ and a second build of the same tree and checks that the two are the same bytes, and both
// archives by their layouts.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { archived, packed, walk } from "./archive.ts";
import { layerIsFirst } from "./csp.ts";
import { iosArchiveName, iosArchiveProblems, packIos } from "./ios-release.ts";

/** The files the repository gives the archive beside the build: the same bytes in both. */
export const NOTICES = ["NOTICE", "LICENSE"] as const;

/** The files at the root of the archive; assets/ is the one folder beside them. */
export const ROOT_FILES = ["index.html", "deployment.schema.json", "csp.json", ...NOTICES];

/** The version the check of a tree packs by, which no release has. */
const UNRELEASED = "v0.0.0";

const VERSION = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;

/** The archive's name for a version, `app_v0.1.0.tar.gz`; refused for a version not vX.Y.Z. */
export function archiveName(version: string): string {
  if (!VERSION.test(version)) {
    throw new Error(
      `release-files: the version is v<major>.<minor>.<patch>, as v0.1.0, not ${version}`,
    );
  }
  return `app_${version}.tar.gz`;
}

/**
 * The archive of a build: the folder's files under `./`, then the repository's NOTICE and LICENSE
 * at the root, all sorted by path.
 */
export function pack(build: string, notices: Readonly<Record<string, Buffer>>): Buffer {
  const bodies = new Map<string, Buffer | undefined>();
  for (const { path, folder } of walk(build)) {
    bodies.set(path, folder ? undefined : readFileSync(`${build}/${path}`));
  }
  for (const [name, body] of Object.entries(notices)) {
    if (bodies.has(name)) throw new Error(`the build holds a ${name} of its own`);
    bodies.set(name, body);
  }
  return packed(bodies);
}

/** What is wrong with an archive, against the layout infra reads and the notices it is to carry. */
export function archiveProblems(
  archive: Buffer,
  notices: Readonly<Record<string, Buffer>>,
): string[] {
  const { files, folders, problems } = archived(archive);
  if (files === undefined) return problems;
  for (const name of ROOT_FILES) {
    if (!files.has(name)) problems.push(`the archive holds no ${name} at its root`);
  }
  if (![...files.keys()].some((path) => path.startsWith("assets/"))) {
    problems.push("the archive holds no file under assets/");
  }
  for (const path of [...files.keys(), ...folders]) {
    const top = path.split("/")[0] as string;
    const allowed = top === "assets" || (path === top && ROOT_FILES.includes(top));
    if (path.split("/").at(-1) === "deployment.json") {
      problems.push(`the archive holds ${path}, and that file is the deployment's`);
    } else if (!allowed) {
      problems.push(`the archive holds ${path}, which its layout has not`);
    }
  }
  for (const [name, body] of Object.entries(notices)) {
    const held = files.get(name);
    if (held !== undefined && !held.equals(body)) {
      problems.push(`the archive's ${name} is not the repository's`);
    }
  }
  const page = files.get("index.html");
  if (page !== undefined && !layerIsFirst(page.toString("utf8"))) {
    problems.push("the lower layer of the CSP is not first in <head> after <meta charset>");
  }
  return problems;
}

/** The repository's NOTICE and LICENSE, read from its root. */
export function repositoryNotices(root = "."): Record<string, Buffer> {
  return Object.fromEntries(NOTICES.map((name) => [name, readFileSync(`${root}/${name}`)]));
}

/**
 * `release.ts <version>` writes the archive of build/, that of the app for iOS and SHA256SUMS into
 * dist/ and prints the sums; `--name <version>` prints the first one's name alone, refused for a
 * version not vX.Y.Z; `--check <build>` packs build/ and that second build of the same tree, and is
 * refused unless the two are the same bytes and the layouts of both archives hold. Every failure is
 * a line and the code 1.
 */
export function run(argument: string | undefined, other: string | undefined, root = "."): number {
  try {
    if (argument === "--name") {
      console.log(archiveName(other ?? ""));
      return 0;
    }
    const version = argument === "--check" ? UNRELEASED : (argument ?? "");
    const name = archiveName(version);
    const notices = repositoryNotices(root);
    const archive = pack(`${root}/build`, notices);
    const site = {
      name,
      sha256: createHash("sha256").update(archive).digest("hex"),
    };
    const ios = packIos(root, version, site, notices);
    const problems = [...archiveProblems(archive, notices), ...iosArchiveProblems(ios, notices)];
    if (argument === "--check") {
      if (other === undefined) throw new Error("--check takes the folder of a second build");
      if (!pack(other, notices).equals(archive)) {
        problems.push("two builds of the same tree are not the same bytes");
      }
    }
    if (problems.length > 0) {
      console.error(`release: ${problems.join("; ")}`);
      return 1;
    }
    if (argument === "--check") {
      console.log("release: ok");
      return 0;
    }
    const iosName = iosArchiveName(version);
    const sums = `${createHash("sha256").update(ios).digest("hex")}  ${iosName}\n${site.sha256}  ${name}\n`;
    mkdirSync(`${root}/dist`, { recursive: true });
    writeFileSync(`${root}/dist/${name}`, archive);
    writeFileSync(`${root}/dist/${iosName}`, ios);
    writeFileSync(`${root}/dist/SHA256SUMS`, sums);
    process.stdout.write(sums);
    return 0;
  } catch (error) {
    console.error(`release: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (import.meta.main) process.exit(run(process.argv[2], process.argv[3]));
