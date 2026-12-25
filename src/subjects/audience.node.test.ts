import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import { audienceOf, gradesOf, subjectOf } from "./audience.ts";
import type { ModuleAbout } from "./modules.ts";

function about(more: Partial<ModuleAbout>): ModuleAbout {
  return {
    subject: "mathematics",
    ageCategories: ["under_13"],
    grades: [],
    version: "1.0.0",
    authors: ["The NovaTrail authors"],
    license: "Apache-2.0",
    ...more,
  };
}

describe("whom a module is for", () => {
  it("names one grade, a run of grades and grades apart, each once, from the lowest", () => {
    const en = (grades: number[]) => gradesOf(about({ grades }), WORDS.en);
    expect(en([])).toBeUndefined();
    expect(en([3, 3])).toBe("Grade 3");
    expect(en([3, 1, 2])).toBe("Grades 1–3");
    expect(en([5, 1, 3])).toBe("Grades 1, 3, 5");
  });

  it("falls back to its age groups without grades, every group as any age", () => {
    const of = (ageCategories: string[]) => audienceOf(about({ ageCategories }), WORDS.en, "en");
    expect(of(["under_13", "teen_13_15", "teen_16_17", "adult"])).toBe("Any age");
    expect(of(["adult", "teen_13_15"])).toBe("13–17, Grown-ups");
    expect(audienceOf(about({ grades: [2] }), WORDS.en, "en")).toBe("Grade 2");
  });

  it("parts its grades and age groups by commas in Russian too, a capital on the first alone", () => {
    const of = (more: Partial<ModuleAbout>) => audienceOf(about(more), WORDS.ru, "ru");
    expect(of({ grades: [5, 1, 3] })).toBe("Классы 1, 3, 5");
    expect(of({ ageCategories: ["adult", "teen_13_15"] })).toBe("13–17 лет, взрослые");
    expect(of({ ageCategories: ["adult"] })).toBe("Взрослые");
  });

  it("names the subjects it knows, and a code it does not by itself", () => {
    expect(subjectOf("physics", WORDS.en)).toBe("Physics");
    expect(subjectOf("writing", WORDS.en)).toBe("Writing");
    expect(subjectOf("astronomy", WORDS.en)).toBe("astronomy");
  });
});
