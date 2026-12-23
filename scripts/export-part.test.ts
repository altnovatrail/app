import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { bare, differing, partOf } from "./export-part.ts";

const folder = mkdtempSync(join(tmpdir(), "export-part-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("what the build takes of the part export/", () => {
  it("is a schema without its annotations, a field of such a name kept", () => {
    expect(
      bare({
        title: "A",
        properties: { title: { type: "string", description: "x" } },
        oneOf: [{ $comment: "y", required: ["title"] }],
      }),
    ).toEqual({
      properties: { title: { type: "string" } },
      oneOf: [{ required: ["title"] }],
    });
  });

  it("is the schemas of an export's files and the cases of its vectors", () => {
    mkdirSync(join(folder, "schemas"));
    mkdirSync(join(folder, "vectors", "reading"), { recursive: true });
    writeFileSync(join(folder, "schemas", "a.schema.json"), '{"title":"A","type":"object"}');
    writeFileSync(join(folder, "schemas", "reading-vector.schema.json"), "{}");
    writeFileSync(join(folder, "vectors", "reading", "b.yaml"), 'cases:\n  - files: {x: "1"}\n');
    expect(partOf(folder)).toEqual({
      schemas: { "a.schema.json": { type: "object" } },
      vectors: { b: [{ files: { x: "1" } }] },
    });
    expect(differing(folder)).toEqual(["src/export/schemas.json", "src/export/vectors.json"]);
  });
});
