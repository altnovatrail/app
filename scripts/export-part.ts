// What the build and the tests take of spec's part export/, from the submodule spec/ or from the
// folder named: src/export/schemas.json, the schemas of an export's files without their
// annotations, by which an export is read before it is handed over, and src/export/vectors.json,
// the part's vectors of reading. `export-part.ts [folder]` writes both; `--check [folder]`, which
// ci-licenses runs, the one job that has the submodule, writes nothing and fails on a file that says
// something else. Compared by value: how the JSON is laid out is Biome's.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";

/** The annotations, which say nothing of what a schema accepts. */
const ANNOTATIONS = new Set(["title", "description", "$comment", "examples"]);
/** The keywords whose value is a map by names, which are no keywords. */
const MAPS = new Set(["properties", "$defs"]);

/** A schema without its annotations, at every level. */
export function bare(schema: unknown, names = false): unknown {
  if (Array.isArray(schema)) return schema.map((each) => bare(each));
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => names || !ANNOTATIONS.has(key))
      .map(([key, value]) => [key, bare(value, !names && MAPS.has(key))]),
  );
}

/** The two files as the part in the folder gives them. */
export function partOf(folder: string): { readonly schemas: unknown; readonly vectors: unknown } {
  const read = (...path: string[]) => readFileSync(join(folder, ...path), "utf8");
  const listed = (name: string, end: string) =>
    readdirSync(join(folder, name))
      .filter((file) => file.endsWith(end))
      .sort();
  const schemas = listed("schemas", ".schema.json")
    .filter((file) => file !== "reading-vector.schema.json")
    .map((file) => [file, bare(JSON.parse(read("schemas", file)))]);
  const vectors = listed(join("vectors", "reading"), ".yaml").map((file) => [
    file.replace(/\.yaml$/, ""),
    (parse(read("vectors", "reading", file)) as { readonly cases: unknown }).cases,
  ]);
  return { schemas: Object.fromEntries(schemas), vectors: Object.fromEntries(vectors) };
}

const root = fileURLToPath(new URL("..", import.meta.url));
const HOMES = {
  schemas: join(root, "src", "export", "schemas.json"),
  vectors: join(root, "src", "export", "vectors.json"),
} as const;

/** The files that say something else than the part in the folder. */
export function differing(folder: string): string[] {
  const part = partOf(folder);
  return (["schemas", "vectors"] as const)
    .filter((name) => {
      if (!existsSync(HOMES[name])) return true;
      return !isDeepStrictEqual(JSON.parse(readFileSync(HOMES[name], "utf8")), part[name]);
    })
    .map((name) => `src/export/${name}.json`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const check = args[0] === "--check";
  const folder = args[check ? 1 : 0] ?? join(root, "spec", "export");
  if (check) {
    const files = differing(folder);
    if (files.length > 0) {
      console.error(
        `export-part: ${files.join(", ")}: not what ${folder} gives; node scripts/export-part.ts writes it`,
      );
      process.exit(1);
    }
    console.log("export-part: ok");
  } else {
    const part = partOf(folder);
    for (const name of ["schemas", "vectors"] as const) {
      writeFileSync(HOMES[name], `${JSON.stringify(part[name])}\n`);
    }
    console.log("export-part: written; biome check --write lays it out");
  }
}
