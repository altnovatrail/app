// What NOTICE has to say about the packages the build takes from npm — those package-lock.json
// does not mark `dev`, the transitive ones too:
// - a line `<name> <version> — <license> — <copyright>` for each, its license as the lock file
//   says it, an SPDX expression too, with a copyright that is not empty, and no such line for a
//   package or a version the lock file does not ship;
// - for each license among them, every identifier of an expression on its own, a line that begins
//   `Text of <license>`, with its text below;
// - for each of them that holds a NOTICE file of its own, a line `Notice of <name> <version>:`, a
//   blank line and that file's text as it is, as the Apache License 2.0 asks of a
//   work that redistributes it (sources 2.3); and no such section for a package that holds none.
// Run as `node scripts/notice.ts` it prints what is wrong, and ci-licenses fails on it. Run as
// `node scripts/notice.ts write`, by the recipe pin-notice, it writes anew every line and every
// notice of NovaTrail's own packages, @altnovatrail's, by the lock file — a version held nested
// under another package too, and none the lock file no longer holds — and keeps the rest as it is.
// It writes nothing while a line of theirs would still be wrong; what else is wrong, as a package
// of npm a new release of canvas brings, it writes past and names, left to the check of ci-licenses
// and a hand that knows the copyright.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

interface LockPackage {
  readonly version?: string;
  readonly license?: string;
  readonly dev?: boolean;
  readonly link?: boolean;
}

/** A package the build ships, by the lock file. */
export interface Shipped {
  /** Where the lock file has it, as `node_modules/<name>`, nested too. */
  readonly path: string;
  readonly name: string;
  readonly version: string;
  readonly license: string;
}

const MODULES = "node_modules/";

/** A package's name by its path in a lock file: the part after the last node_modules/, or the
 * whole path when there is none. */
export function packageName(path: string): string {
  const at = path.lastIndexOf(MODULES);
  return at === -1 ? path : path.slice(at + MODULES.length);
}

/** The packages of a lock file that are not `dev`, the root and links left out, sorted. */
export function shippedPackages(lock: { packages: Record<string, LockPackage> }): Shipped[] {
  const shipped: Shipped[] = [];
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === "" || entry.dev === true || entry.link === true) continue;
    const name = packageName(path);
    shipped.push({ path, name, version: entry.version ?? "", license: entry.license ?? "" });
  }
  const key = (s: Shipped) => `${s.name} ${s.version}`;
  return shipped.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/** The license identifiers of an SPDX expression: `(Apache-2.0 AND BSD-3-Clause)` holds two. */
export function licenseIds(expression: string): string[] {
  const ids = expression.match(/[A-Za-z0-9][A-Za-z0-9.+-]*/g) ?? [];
  return ids.filter((id) => id !== "AND" && id !== "OR" && id !== "WITH");
}

const SEPARATOR = " — ";
const NAME_VERSION = /^(\S+) (\S+)$/;
const NOTICE_OF = /^Notice of (\S+) (\S+):$/;
/** A package's own NOTICE file, as packages name it. */
const NOTICE_FILE = /^NOTICE(?:\.txt|\.md)?$/i;

/** A line of the list, as `<name> <version> — <license>` and its copyright; undefined if none. */
function entryOf(line: string): { key: string; copyright: string } | undefined {
  const first = line.indexOf(SEPARATOR);
  const second = line.indexOf(SEPARATOR, first + SEPARATOR.length);
  if (first === -1 || second === -1 || !NAME_VERSION.test(line.slice(0, first))) return undefined;
  return { key: line.slice(0, second), copyright: line.slice(second + SEPARATOR.length) };
}

/**
 * What is wrong with a NOTICE for the packages a lock file ships, given the text of each one's own
 * NOTICE file, undefined for one that holds none; empty when nothing is.
 */
export function noticeProblems(
  notice: string,
  shipped: readonly Shipped[],
  noticeOf: (pkg: Shipped) => string | undefined = () => undefined,
): string[] {
  const lines = notice.split("\n");
  const listed = new Map<string, string>();
  const sections = new Set<string>();
  for (const line of lines) {
    const entry = entryOf(line);
    if (entry !== undefined) listed.set(entry.key, entry.copyright);
    const section = NOTICE_OF.exec(line);
    if (section !== null) sections.add(`${section[1]} ${section[2]}`);
  }
  const problems: string[] = [];
  const wanted = new Set<string>();
  const withNotice = new Set<string>();
  const licenses = new Set<string>();
  for (const pkg of shipped) {
    const { name, version, license } = pkg;
    const own = noticeOf(pkg);
    if (own !== undefined) {
      withNotice.add(`${name} ${version}`);
      const text = own.replaceAll("\r\n", "\n").trim();
      if (!notice.includes(`Notice of ${name} ${version}:\n\n${text}\n`)) {
        problems.push(`no notice of ${name} ${version} as it is`);
      }
    }
    if (license === "") {
      problems.push(`${name} ${version}: the lock file names no license`);
      continue;
    }
    for (const id of licenseIds(license)) licenses.add(id);
    const key = `${name} ${version}${SEPARATOR}${license}`;
    wanted.add(key);
    const copyright = listed.get(key);
    if (copyright === undefined) problems.push(`no line for ${name} ${version} (${license})`);
    else if (copyright.trim() === "") problems.push(`no copyright for ${name} ${version}`);
  }
  for (const key of listed.keys()) {
    if (!wanted.has(key)) problems.push(`a line for what the build does not ship: ${key}`);
  }
  for (const section of sections) {
    if (!withNotice.has(section)) problems.push(`a notice of what holds none: ${section}`);
  }
  for (const license of licenses) {
    if (!lines.some((line) => line.startsWith(`Text of ${license}`))) {
      problems.push(`no text of ${license}`);
    }
  }
  return problems;
}

/** NovaTrail's own packages, whose lines and notices the writer takes from the lock file. */
const OURS = "@altnovatrail/";
/** The copyright of a line of NovaTrail's own that no line of the same package gives yet. */
const OUR_COPYRIGHT = "Copyright the NovaTrail authors.";
const TEXT_OF = "Text of ";

const keyOf = (name: string, version: string) => `${name} ${version}`;
const nameOf = (key: string) => key.slice(0, key.lastIndexOf(" "));

/** Rows in their order, each of ours put before the first of the rest whose key comes after its. */
function merged(
  rest: readonly { key: string; lines: string[] }[],
  ours: { key: string; lines: string[] }[],
): string[] {
  const sorted = [...ours].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const out: string[] = [];
  for (const row of rest) {
    while (sorted.length > 0 && (sorted[0] as { key: string }).key < row.key)
      out.push(...(sorted.shift() as { lines: string[] }).lines);
    out.push(...row.lines);
  }
  for (const row of sorted) out.push(...row.lines);
  return out;
}

/**
 * NOTICE with every line `<name> <version> — …` and every section `Notice of <name> <version>:`
 * of NovaTrail's own packages written anew for those the lock file ships, each once, in the order
 * of the rest: the list is one block of lines, and the sections lie together before the first
 * `Text of` line, each up to the next section or that line. A line keeps the copyright its package
 * had; one new takes NovaTrail's.
 */
export function noticeWith(
  notice: string,
  shipped: readonly Shipped[],
  noticeOf: (pkg: Shipped) => string | undefined = () => undefined,
): string {
  const lines = notice.split("\n");
  const listed = lines.flatMap((line, at) => {
    const entry = entryOf(line);
    return entry === undefined
      ? []
      : [{ at, line, key: line.slice(0, line.indexOf(SEPARATOR)), copyright: entry.copyright }];
  });
  const first = listed[0]?.at ?? -1;
  if (listed.length > 0 && listed.at(-1)?.at !== first + listed.length - 1)
    throw new Error("NOTICE: its list of packages is not one block of lines");
  const copyrightOf = new Map(
    listed.filter((l) => l.key.startsWith(OURS)).map((l) => [nameOf(l.key), l.copyright]),
  );
  const ours = shipped.filter(({ name }) => name.startsWith(OURS));
  const seen = new Set<string>();
  const once = ours.filter(
    ({ name, version }) => !seen.has(keyOf(name, version)) && seen.add(keyOf(name, version)),
  );
  if (listed.length === 0 && once.length > 0)
    throw new Error("NOTICE: it has no list of packages to write NovaTrail's lines into");
  const list = merged(
    listed.filter((l) => !l.key.startsWith(OURS)).map((l) => ({ key: l.key, lines: [l.line] })),
    once.map(({ name, version, license }) => ({
      key: keyOf(name, version),
      lines: [
        `${keyOf(name, version)}${SEPARATOR}${license}${SEPARATOR}${copyrightOf.get(name) ?? OUR_COPYRIGHT}`,
      ],
    })),
  );
  const texts = lines.findIndex((line) => line.startsWith(TEXT_OF));
  const end = texts === -1 ? lines.length : texts;
  const heads = lines.flatMap((line, at) => (at < end && NOTICE_OF.test(line) ? [at] : []));
  const start = heads[0] ?? end;
  if (listed.length > 0 && start <= first)
    throw new Error("NOTICE: a notice of a package comes before its list of packages");
  const sections = heads.map((at, i) => {
    const [, name, version] = NOTICE_OF.exec(lines[at] as string) as RegExpExecArray;
    return {
      key: keyOf(name as string, version as string),
      lines: lines.slice(at, heads[i + 1] ?? end),
    };
  });
  const own = once.flatMap((pkg) => {
    const text = noticeOf(pkg);
    return text === undefined
      ? []
      : [
          {
            key: keyOf(pkg.name, pkg.version),
            lines: [
              `Notice of ${keyOf(pkg.name, pkg.version)}:`,
              "",
              ...text.replaceAll("\r\n", "\n").trim().split("\n"),
              "",
            ],
          },
        ];
  });
  const notices = merged(
    sections.filter((s) => !s.key.startsWith(OURS)),
    own,
  );
  const before =
    listed.length > 0
      ? [...lines.slice(0, first), ...list, ...lines.slice(first + listed.length, start)]
      : lines.slice(0, start);
  return [...before, ...notices, ...lines.slice(end)].join("\n");
}

/** The packages a tree's lock file ships, with the reader of their own NOTICE files, or what is
 * not installed. */
function treeOf(
  root: string,
): { shipped: Shipped[]; noticeOf: (pkg: Shipped) => string | undefined } | string {
  const lock = JSON.parse(readFileSync(`${root}/package-lock.json`, "utf8"));
  const shipped = shippedPackages(lock);
  // Their own NOTICE files are read from node_modules, which npm ci fills.
  const missing = shipped.filter(({ path }) => !existsSync(`${root}/${path}`));
  if (missing.length > 0)
    return `NOTICE: not installed, run npm ci: ${missing.map((p) => p.path).join(", ")}`;
  const noticeOf = ({ path }: Shipped): string | undefined => {
    const file = readdirSync(`${root}/${path}`).find((name) => NOTICE_FILE.test(name));
    return file === undefined ? undefined : readFileSync(`${root}/${path}/${file}`, "utf8");
  };
  return { shipped, noticeOf };
}

/** The check of this repository's NOTICE, or with write its lines of NovaTrail's own packages
 * written anew first: 0 when it is right, else 1, with what is wrong, and nothing written. */
export function run(root = ".", write = false): number {
  const tree = treeOf(root);
  if (typeof tree === "string") {
    console.error(tree);
    return 1;
  }
  const { shipped, noticeOf } = tree;
  let notice = readFileSync(`${root}/NOTICE`, "utf8");
  if (write) {
    try {
      notice = noticeWith(notice, shipped, noticeOf);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }
  const problems = noticeProblems(notice, shipped, noticeOf);
  const left = write ? problems.filter((problem) => !problem.includes(OURS)) : problems;
  if (problems.length > left.length || (!write && problems.length > 0)) {
    console.error(`NOTICE: ${problems.join("; ")}`);
    return 1;
  }
  if (write) writeFileSync(`${root}/NOTICE`, notice);
  if (left.length > 0)
    console.error(`NOTICE: written, and still to mend by hand: ${left.join("; ")}`);
  console.log(write ? "notice: written" : "notice: ok");
  return 0;
}

/** The command: no argument checks this repository's NOTICE, `write` writes it; 2 for another. */
export function cli(args: readonly string[]): number {
  const mode = args[0];
  if (args.length > 1 || (mode !== undefined && mode !== "write")) {
    console.error(`notice: the one argument is write, not ${args.join(" ")}`);
    return 2;
  }
  return run(".", mode === "write");
}

if (import.meta.main) process.exit(cli(process.argv.slice(2)));
