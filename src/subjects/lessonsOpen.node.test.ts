// The lessons shut in every build while they are remade, and open on the local build by the
// address alone.
import { describe, expect, it } from "vitest";
import { LESSONS_OPEN, lessonsOpen } from "./lessonsOpen.ts";

describe("lessonsOpen", () => {
  it("is shut while the lessons are remade", () => {
    expect(LESSONS_OPEN).toBe(false);
    expect(lessonsOpen("")).toBe(false);
    expect(lessonsOpen("?lessons=shut")).toBe(false);
  });

  it("opens on the local build where the address asks", () => {
    expect(import.meta.env.DEV).toBe(true);
    expect(lessonsOpen("?lessons=open")).toBe(true);
    expect(lessonsOpen("?a=1&lessons=open")).toBe(true);
  });
});
