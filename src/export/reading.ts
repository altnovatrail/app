// The reading of an export before it is handed over, by the format's own steps: each file of JSON
// by its schema, then the rules of the whole in their order, the first one broken refusing it. An
// export is read unpacked — its files by their paths, those of api's part under api/ —, a file of
// JSON its value and a file of .proto its text. No DOM.
import { byCodeUnits, reader, type Schemas } from "./schema.ts";
import schemas from "./schemas.json" with { type: "json" };

/** The files of an export by their paths. */
export type Files = Readonly<Record<string, unknown>>;

/** What a reader makes of an export: accepted, or the step that refuses it and the places it names. */
export type Reading =
  | { readonly accepted: true }
  | { readonly refused_by: string; readonly names: readonly string[] };

export const MANIFEST = "manifest.json";
const ACCOUNT = "api/account.json";
const PROFILE = /^api\/profiles\/([^/]+)\.json$/;
const DEVICE = /^device\/([^/]+)\.json$/;
const WORK = /^works\/([^/]+)\/([^/]+)\.json$/;
const PAGE = /^paper\/([^/]+)\/([^/]+)\.json$/;
const PROTO = /^api\/proto\/(?:[a-z0-9_]+\/)+[a-z0-9_]+\.proto$/;
/** The schemas of protobuf a profile's records are written by, and those of a submission. */
const RECORDS = ["common", "evidence", "state"].map(
  (name) => `api/proto/novatrail/learnermodel/v1/${name}.proto`,
);
const OBSERVATION = "api/proto/novatrail/observation/v1/observation.proto";

const TERMS: readonly (readonly [RegExp, string])[] = [
  [/^manifest\.json$/, "manifest"],
  [/^api\/account\.json$/, "account"],
  [PROFILE, "profile"],
  [DEVICE, "device"],
  [WORK, "work"],
  [PAGE, "paper"],
];

/** The term of the schema a file is read by; none for one that is not JSON of the layout. */
function termOf(file: string): string | undefined {
  return TERMS.find(([path]) => path.test(file))?.[1];
}

/** Whether a file of the layout is JSON: any but the .proto files. */
export const isJson = (file: string): boolean => !PROTO.test(file);

const refuses = reader(schemas as Schemas);

/** The places of a file its schema refuses, each with the file's path; none when it accepts it. */
export function refusedPlaces(file: string, value: unknown): string[] {
  const term = termOf(file);
  if (term === undefined) return [];
  return refuses(`${term}.schema.json`, value).map((name) =>
    name === "" ? file : `${file}#${name}`,
  );
}

// The values the rules read, once the schemas have accepted them.
interface NamedWork {
  readonly attempt_id: string;
  readonly kind: string;
  readonly stored_at: string;
}
interface Submitted {
  readonly submissions: readonly unknown[];
}
export interface ProfileFile {
  readonly profile_id: string;
  readonly works: readonly NamedWork[];
  readonly attempts: readonly Submitted[];
  readonly paper_attempts: readonly Submitted[];
}
interface ImageFile {
  readonly data: string;
}
interface PageFile {
  readonly profile_id: string;
  readonly page_id: string;
  readonly photo?: ImageFile;
  readonly frames: readonly unknown[];
  readonly tasks: readonly {
    readonly frame: number;
    readonly attempt_id: string;
    readonly statement?: ImageFile;
    readonly instruction?: ImageFile;
  }[];
}

/** The files a path matches, each with its value and the parts the path names. */
function matching<T>(
  files: Files,
  path: RegExp,
): { file: string; value: T; one: string; two: string }[] {
  return Object.keys(files)
    .sort(byCodeUnits)
    .flatMap((file) => {
      const match = path.exec(file);
      if (match === null) return [];
      return [{ file, value: files[file] as T, one: match[1] ?? "", two: match[2] ?? "" }];
    });
}

/** The files of the profiles in api's part, by the profile's ID. */
export function profilesOf(files: Files): ReadonlyMap<string, ProfileFile> {
  return new Map(matching<ProfileFile>(files, PROFILE).map(({ one, value }) => [one, value]));
}

/**
 * A time of the export as one string for each instant, whatever digits of the fraction of a second
 * write it.
 */
export function instantOf(time: string): string {
  const [seconds, fraction = ""] = time.slice(0, -1).split(".");
  return `${seconds}.${fraction.padEnd(9, "0")}Z`;
}

function filesRule(files: Files): string[] {
  const names = Object.keys(files).filter(
    (file) => termOf(file) === undefined && !PROTO.test(file),
  );
  return Object.hasOwn(files, MANIFEST) ? names : [...names, MANIFEST];
}

function scopeRule(files: Files): string[] {
  const { scope } = files[MANIFEST] as { readonly scope: string };
  const account = Object.hasOwn(files, ACCOUNT);
  if (scope === "account") return account ? [] : [ACCOUNT];
  const names = account ? [ACCOUNT] : [];
  return profilesOf(files).size === 1 ? names : [...names, "api/profiles"];
}

function profilesRule(files: Files): string[] {
  const names: string[] = [];
  const held = matching<ProfileFile>(files, PROFILE);
  const ids = new Set(held.map(({ one }) => one));
  for (const { file, value, one } of held) {
    if (value.profile_id !== one) names.push(`${file}#profile_id`);
  }
  if (Object.hasOwn(files, ACCOUNT)) {
    const listed = new Set(
      (files[ACCOUNT] as { readonly profile_ids: readonly string[] }).profile_ids,
    );
    if (listed.size !== ids.size || [...ids].some((id) => !listed.has(id))) {
      names.push(`${ACCOUNT}#profile_ids`);
    }
  }
  for (const { file, value, one } of matching<{ readonly profile_id: string }>(files, DEVICE)) {
    if (!ids.has(one) || value.profile_id !== one) names.push(file);
  }
  return names;
}

function worksRule(files: Files): string[] {
  const names: string[] = [];
  const named = new Map<string, NamedWork>();
  for (const { file, value, one } of matching<ProfileFile>(files, PROFILE)) {
    value.works.forEach((work, index) => {
      const path = `works/${one}/${work.attempt_id}.json`;
      if (named.has(path)) names.push(`${file}#works.${index}`);
      else named.set(path, work);
    });
  }
  for (const file of named.keys()) if (!Object.hasOwn(files, file)) names.push(file);
  for (const each of matching<NamedWork & { readonly profile_id: string }>(files, WORK)) {
    const { file, value, one, two } = each;
    if (value.profile_id !== one) names.push(`${file}#profile_id`);
    if (value.attempt_id !== two) names.push(`${file}#attempt_id`);
    const work = named.get(file);
    if (work === undefined) {
      names.push(file);
      continue;
    }
    if (value.kind !== work.kind) names.push(`${file}#kind`);
    if (instantOf(value.stored_at) !== instantOf(work.stored_at)) names.push(`${file}#stored_at`);
  }
  return names;
}

function paperRule(files: Files): string[] {
  const names: string[] = [];
  const profiles = profilesOf(files);
  const attempts = new Set<string>();
  for (const { file, value, one, two } of matching<PageFile>(files, PAGE)) {
    if (!profiles.has(one)) names.push(file);
    if (value.profile_id !== one) names.push(`${file}#profile_id`);
    if (value.page_id !== two) names.push(`${file}#page_id`);
    value.tasks.forEach((task, index) => {
      if (task.frame > value.frames.length) names.push(`${file}#tasks.${index}.frame`);
      const key = `${one}/${task.attempt_id}`;
      if (attempts.has(key)) names.push(`${file}#tasks.${index}.attempt_id`);
      attempts.add(key);
    });
  }
  return names;
}

/** Two files whose IDs differ in the case of their letters alone would be one on some systems. */
function caseRule(files: Files): string[] {
  const folded = (id: string) => id.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  const byKey = new Map<string, string[]>();
  const add = (key: string, file: string) => byKey.set(key, [...(byKey.get(key) ?? []), file]);
  for (const { file, one } of matching(files, PROFILE)) add(`profile/${folded(one)}`, file);
  for (const { file, one, two } of matching(files, WORK)) add(`work/${one}/${folded(two)}`, file);
  for (const { file, one, two } of matching(files, PAGE)) add(`page/${one}/${folded(two)}`, file);
  return [...byKey.values()].filter((clash) => clash.length > 1).flat();
}

function protoRule(files: Files): string[] {
  const profiles = [...profilesOf(files).values()];
  const submitted = profiles.some((profile) =>
    [...profile.attempts, ...profile.paper_attempts].some((each) => each.submissions.length > 0),
  );
  const needed = [...(profiles.length > 0 ? RECORDS : []), ...(submitted ? [OBSERVATION] : [])];
  return needed.filter((file) => !Object.hasOwn(files, file));
}

/**
 * The pictures whose base64 is not whole: a length that is no multiple of 4, which the schema's
 * pattern does not hold. A picture that a file no longer has is not read.
 */
export function imagesRule(files: Files): string[] {
  const names: string[] = [];
  const read = (name: string, data: string | undefined) => {
    if (data !== undefined && data.length % 4 !== 0) names.push(name);
  };
  for (const { file, value } of matching<{ readonly picture?: string }>(files, WORK)) {
    read(`${file}#picture`, value.picture);
  }
  for (const { file, value } of matching<PageFile>(files, PAGE)) {
    read(`${file}#photo.data`, value.photo?.data);
    value.tasks.forEach((task, index) => {
      read(`${file}#tasks.${index}.statement.data`, task.statement?.data);
      read(`${file}#tasks.${index}.instruction.data`, task.instruction?.data);
    });
  }
  return names;
}

const RULES: readonly (readonly [string, (files: Files) => string[]])[] = [
  ["export.files", filesRule],
  ["export.scope", scopeRule],
  ["export.profiles", profilesRule],
  ["export.works", worksRule],
  ["export.paper", paperRule],
  ["export.case", caseRule],
  ["export.proto", protoRule],
  ["export.images", imagesRule],
];

const named = (step: string, names: readonly string[]): Reading => ({
  refused_by: step,
  names: [...new Set(names)].sort(byCodeUnits),
});

/** The rules of the whole, of files their schemas have accepted. */
export function ruling(files: Files): Reading {
  for (const [rule, breaches] of RULES) {
    const names = breaches(files);
    if (names.length > 0) return named(rule, names);
  }
  return { accepted: true };
}

/** What the format's reading gives an export unpacked. */
export function readingOf(files: Files): Reading {
  const refused = Object.entries(files).flatMap(([file, value]) => refusedPlaces(file, value));
  return refused.length > 0 ? named("schema", refused) : ruling(files);
}
