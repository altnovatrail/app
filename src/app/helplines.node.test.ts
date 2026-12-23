import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COUNTRIES } from "../account/countries.ts";
import { HELPLINES, helplinesOf } from "./helplines.ts";

describe("the helplines", () => {
  // A second writing of the numbers on purpose: a slip in the list alone fails here.
  it("of the United States are the ones their record holds", () => {
    const us = helplinesOf("US");
    expect(us?.lines.map(({ name, number }) => [name, number])).toEqual([
      ["988 Lifeline", "988"],
      ["Boys Town National Hotline", "1-800-448-3000"],
    ]);
    expect(us?.emergency).toBe("911");
    expect(us?.record).toBe("sources 13.1 spec");
  });

  it("each name a country, a number to dial, the day it was checked and its record", () => {
    for (const [country, { lines, emergency, checked, record }] of Object.entries(HELPLINES)) {
      expect(COUNTRIES, country).toContain(country);
      expect(lines.length, country).toBeGreaterThan(0);
      for (const { name, number } of lines) {
        expect(name.trim(), country).not.toBe("");
        expect(number, country).toMatch(/^\d+(-\d+)*$/);
      }
      if (lines.some(({ interpreter }) => interpreter))
        expect(new Set(lines.map(({ language }) => language)), country).toEqual(new Set(["en"]));
      expect(emergency, country).toMatch(/^\d{3}$/);
      expect(checked, country).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${checked}T00:00:00Z`).toISOString().slice(0, 10)).toBe(checked);
      expect(record, country).toMatch(/^sources 13\.\d+ spec$/);
    }
  });

  it("are no link that dials: Safari on an iPhone would make one of a number", () => {
    expect(readFileSync("index.html", "utf8")).toContain(
      '<meta name="format-detection" content="telephone=no" />',
    );
  });

  it("of a country with no record, or of none, are none: never another country's", () => {
    for (const country of COUNTRIES)
      if (!Object.hasOwn(HELPLINES, country)) expect(helplinesOf(country)).toBeUndefined();
    for (const country of ["", "us", "toString", "__proto__"])
      expect(helplinesOf(country), country).toBeUndefined();
  });
});
