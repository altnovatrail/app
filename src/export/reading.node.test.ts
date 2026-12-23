// The reading of an export against the vectors of spec's part export/: each case is an export
// unpacked and what the format's reading gives it.
import { describe, expect, it } from "vitest";
import { type Files, type Reading, readingOf } from "./reading.ts";
import { reader } from "./schema.ts";
import vectors from "./vectors.json" with { type: "json" };

const cases = Object.entries(
  vectors as unknown as Record<string, readonly { files: Files; expected?: Reading }[]>,
).flatMap(([name, list]) => list.map((each, index) => ({ name: `${name} ${index + 1}`, each })));

describe("the format's vectors of reading", () => {
  it.each(cases)("$name", ({ each }) => {
    const { files, ...rest } = each;
    const expected = "expected" in rest ? rest.expected : rest;
    expect(readingOf(files)).toEqual(expected);
  });
});

describe("the reader of schemas", () => {
  it("refuses a schema it would read by half", () => {
    const given = (schema: Record<string, unknown>) => () => reader({ "a.json": schema });
    expect(given({ dependentRequired: {} })).toThrow("dependentRequired");
    expect(given({ properties: { a: { type: ["string", "null"] } } })).toThrow("a type");
    expect(given({ $defs: { a: { unevaluatedProperties: {} } } })).toThrow("as false alone");
    expect(given({ oneOf: [{ $ref: "b.json#/$defs/c" }] })).toThrow("names no schema");
    expect(() => reader({})("a.json", 1)).toThrow("no schema a.json");
  });

  it("counts a string in code points, a number and a list by their bounds", () => {
    const read = reader({
      "a.json": {
        properties: {
          text: { type: "string", minLength: 2, maxLength: 3 },
          count: { type: "integer", minimum: 1, maximum: 2 },
          list: { type: "array", minItems: 1, maxItems: 1, items: { type: "null" } },
          either: { anyOf: [{ type: "number" }, { type: "boolean" }] },
        },
      },
    });
    expect(read("a.json", { text: "🦊🦊🦊", count: 2, list: [null], either: true })).toEqual([]);
    expect(read("a.json", { text: "🦊", count: 0, list: [], either: "x" })).toEqual([
      "count",
      "either",
      "list",
      "text",
    ]);
    expect(read("a.json", { text: "abcd", count: 2.5, list: [1, 2] })).toEqual([
      "count",
      "list",
      "list.0",
      "list.1",
      "text",
    ]);
  });
});
