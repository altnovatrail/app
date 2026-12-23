import { describe, expect, it } from "vitest";
import { exportName } from "./name.ts";

const AT = new Date(2026, 11, 7, 23, 59);

describe("the name of an export's file", () => {
  it.each([
    [undefined, "account"],
    ["Comet", "Comet"],
    ["Комета 🦊", "Комета-🦊"],
    ['a/b\\c:d*e?f"g<h>i|j', "a-b-c-d-e-f-g-h-i-j"],
    ["  ..Comet.. ", "Comet"],
    ["\u202eteP\u200b", "teP"],
    ["../..", "profile"],
    ["   ", "profile"],
    ["e\u0301", "é"],
    ["я".repeat(100), "я".repeat(60)],
  ])("%j", (pseudonym, name) => {
    expect(exportName(pseudonym, AT)).toBe(`novatrail-${name}-2026-12-07.zip`);
  });
});
