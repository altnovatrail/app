import type * as open from "@altnovatrail/spec/formatv0/open";
import { describe, expect, it } from "vitest";
import { WORDS, type Words } from "../i18n/words.ts";
import type { ExampleTask } from "../packages/views.ts";
import { type PageInput, pageOf } from "./modulePage.ts";
import type { ModuleCard } from "./modules.ts";
import type { SkillCounts } from "./states.ts";

const compare = (a: string, b: string) => a.localeCompare(b, "en");

function manifest(more: Partial<open.Manifest> = {}): open.Manifest {
  return {
    module_format_version: "1.0",
    id: "novatrail/test",
    title: "Number puzzles",
    subject: "mathematics",
    audience: { age_categories: ["under_13"], grades: [1, 2, 3] },
    version: "1.2.0",
    languages: { explanation: "en" },
    authors: [{ name: "Ann" }, { name: "Bob" }],
    license: "Apache-2.0",
    ...more,
  };
}

const CARD: ModuleCard = {
  moduleId: "novatrail/test",
  digest: `sha256:${"1".repeat(64)}`,
  title: "Number puzzles",
};

function counts(more: Partial<Record<keyof SkillCounts, number>>): SkillCounts {
  return {
    mastered: 0,
    "time-to-review": 0,
    "in-progress": 0,
    "ready-to-start": 0,
    locked: 0,
    "needs-tutor": 0,
    "no-tasks": 0,
    "not-assessed": 0,
    ...more,
  };
}

const GRAPH: PageInput["graph"] = {
  view: {
    tiers: ["Basics"],
    skills: { b: { title: "Borrowing" }, a: { title: "Adding" }, z: { title: "Zero" } },
  } as unknown as open.SkillGraph,
  skillTiers: { a: 1, b: 1, z: 2 },
};

function task(id: string): open.Task {
  return { id, statement: [], canvas: { kind: "handwriting" }, items: [] } as unknown as open.Task;
}

function page(input: Partial<PageInput>, words: Words = WORDS.en) {
  return pageOf(
    { card: CARD, own: false, manifest: manifest(), examples: [], ...input },
    words,
    "en",
    compare,
  );
}

describe("the module page", () => {
  it("leaves out what the module has no data for, but its header and Information", () => {
    const view = page({});
    expect(view.tagline).toBeUndefined();
    expect(view.icon).toBeUndefined();
    expect(view.description).toEqual([]);
    expect(view.line).toBe("Mathematics · Grades 1–3 · English");
    expect(view.progress).toBeUndefined();
    // No bands, no skills, no counts, no lessons: whom it is for and its language stand alone.
    expect(view.facts.map((fact) => fact.name)).toEqual(["For", "Language"]);
    expect(view.facts[0]).toEqual({ name: "For", value: "Grades 1–3" });
    expect(view.facts[1]).toEqual({ name: "Language", value: "EN", sub: "English" });
    expect(view.techniques).toEqual([]);
    expect(view.examples).toEqual([]);
    expect(view.tiers).toEqual([]);
    expect(view.legend).toEqual([]);
    expect(view.counted).toBe(false);
    expect(view.hasMap).toBe(false);
    expect(view.info).toEqual([
      { name: "Version", value: "1.2.0" },
      { name: "Authors", value: "Ann and Bob" },
      { name: "License", value: "Apache-2.0", lang: "en", license: true },
      { name: "For", value: "Under 13 · Grades 1–3" },
      { name: "Explanation language", value: "English" },
    ]);
  });

  it("shows the icon its manifest names, in its header", () => {
    const icon = { glyph: "checkerboard", colour: "purple" } as const;
    expect(page({ manifest: manifest({ icon }) }).icon).toEqual(icon);
  });

  it("names one band as no scale, and more as the module's", () => {
    const one = manifest({ bands: [{ id: "x", title: "Easy" }] as open.Manifest["bands"] });
    const examples: ExampleTask[] = [
      { task: task("t1"), bandId: "x", difficulty: 2, skillIds: ["a", "z"] },
    ];
    const single = page({ manifest: one, graph: GRAPH, examples });
    expect(single.facts.some((fact) => fact.name === "Bands")).toBe(false);
    expect(single.banded).toBe(false);
    expect(single.examples).toEqual([{ task: task("t1"), skill: "Adding, Zero", difficulty: 2 }]);

    const two = manifest({
      bands: [
        { id: "x", title: "Easy" },
        { id: "y", title: "Hard" },
      ] as open.Manifest["bands"],
    });
    const banded = page({ manifest: two, examples });
    expect(banded.facts[0]).toEqual({ name: "Bands", value: "2", sub: "Easy · Hard" });
    // Without the graph an example names no skill.
    expect(banded.examples).toEqual([{ task: task("t1"), band: "Easy", difficulty: 2 }]);
  });

  it("lists the skills by tier, named where the graph names them, with the counts of their tasks", () => {
    const view = page({
      graph: GRAPH,
      counts: { tasks: 7, bySkill: { a: 4, z: 3 } },
      techniques: {
        techniques: { q: { title: "Pairs" }, p: { title: "Draw it" } },
      } as unknown as open.Techniques,
    });
    expect(view.skillCount).toBe(3);
    expect(view.tiers).toEqual([
      {
        key: "1",
        name: "Basics",
        named: true,
        sub: "Tier 1",
        skills: [
          { id: "a", title: "Adding", tasks: 4 },
          { id: "b", title: "Borrowing", tasks: 0 },
        ],
      },
      { key: "2", name: "Tier 2", named: false, skills: [{ id: "z", title: "Zero", tasks: 3 }] },
    ]);
    expect(view.counted).toBe(true);
    expect(view.techniques).toEqual(["Draw it", "Pairs"]);
    expect(view.facts.slice(0, 2)).toEqual([
      { name: "Skills", value: "3", sub: "in 2 tiers" },
      { name: "Tasks", value: "7", sub: "difficulty 1–5" },
    ]);
  });

  it("counts no tasks where api counted none, as one that does not count them yet answers", () => {
    const view = page({ graph: GRAPH, counts: { tasks: 0, bySkill: {} } });
    expect(view.counted).toBe(false);
    expect(view.tiers.flatMap((tier) => tier.skills.map((skill) => skill.tasks))).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(view.facts.some((fact) => fact.name === "Tasks")).toBe(false);
  });

  it("puts a skill outside every tier in a tier of its own, last", () => {
    const graph = { ...GRAPH, skillTiers: { a: 1 } } as NonNullable<PageInput["graph"]>;
    const view = page({ graph });
    expect(view.tiers.map((tier) => [tier.key, tier.name])).toEqual([
      ["1", "Basics"],
      ["none", WORDS.en.text("module.tier-none")],
    ]);
  });

  it("gives a connected module the profile's states and progress, those to review mastered", () => {
    const card: ModuleCard = {
      ...CARD,
      skills: counts({ mastered: 1, "time-to-review": 1, "in-progress": 1 }),
      skillList: { tiers: [] } as unknown as NonNullable<ModuleCard["skillList"]>,
      picks: {
        suggested: [],
        tiers: [
          {
            skills: [
              { skill: "novatrail/test/skill/a", title: "Adding", status: "mastered" },
              { skill: "novatrail/test/skill/b", title: "Borrowing", status: "time-to-review" },
              { skill: "novatrail/test/skill/z", title: "Zero", status: "in-progress" },
            ],
          },
        ],
      },
    };
    const view = page({ card, own: true, graph: GRAPH, lessons: 2 });
    expect(view.progress).toBe(
      WORDS.en.text("module.progress-going", { mastered: 2, count: 3, going: 1 }),
    );
    expect(view.tiers[0]?.skills.map((skill) => skill.status)).toEqual([
      "mastered",
      "time-to-review",
    ]);
    expect(view.legend).toEqual(["mastered", "time-to-review", "in-progress"]);
    expect(view.line).toBe("Mathematics · Grades 1–3 · Adaptive · English");
    expect(view.facts.find((fact) => fact.name === "Lessons")?.value).toBe("2");
    expect(view.hasMap).toBe(true);

    // The same module not connected shows neither.
    const other = page({ card, own: false, graph: GRAPH });
    expect(other.progress).toBeUndefined();
    expect(other.legend).toEqual([]);
    expect(other.hasMap).toBe(false);

    const done = page({
      card: { ...card, skills: counts({ mastered: 2, "time-to-review": 1 }) },
      own: true,
    });
    expect(done.progress).toBe(WORDS.en.text("module.progress", { mastered: 3, count: 3 }));
    // A module with no skill of a verdict has no progress to say.
    const unjudged = page({
      card: { ...card, skills: counts({ "not-assessed": 4 }) },
      own: true,
    });
    expect(unjudged.progress).toBeUndefined();
  });

  it("gives a module on the sheet no states and no map, and its progress in tasks solved", () => {
    const card: ModuleCard = { ...CARD, sheet: true, sheetSolved: [true, false, true] };
    const view = page({ card, own: true, graph: GRAPH, counts: { tasks: 3, bySkill: {} } });
    expect(view.progress).toBe(WORDS.en.text("home.sheet-solved", { solved: 2, count: 3 }));
    expect(view.legend).toEqual([]);
    expect(view.hasMap).toBe(false);
    expect(view.line).toContain(WORDS.en.text("home.sheet"));
    expect(view.facts.find((fact) => fact.name === "Tasks")?.sub).toBe("in order");
    expect(page({ card: { ...card, sheetSolved: [] }, own: true }).progress).toBeUndefined();
  });

  it("says whom it is for by its grades, else by the youngest age group, and the rest under it", () => {
    const of = (age_categories: string[], grades?: number[], words: Words = WORDS.en) =>
      page(
        {
          manifest: manifest({
            audience: {
              age_categories,
              ...(grades ? { grades } : {}),
            } as open.Manifest["audience"],
          }),
        },
        words,
      ).facts.find((fact) => fact.name === words.text("module.fact-for"));
    // A module of grades says its grades, not the category of consent its learners fall in.
    expect(of(["under_13", "adult"], [1])).toEqual({
      name: "For",
      value: "Grade 1",
      sub: "and grown-ups",
    });
    expect(of(["under_13", "adult"], [1], WORDS.ru)).toEqual({
      name: "Для кого",
      value: "1 класс",
      sub: "и взрослые",
    });
    expect(of(["under_13"], [6, 1, 2, 3, 4, 5])).toEqual({ name: "For", value: "Grades 1–6" });
    expect(of(["under_13", "teen_13_15"], [5, 6])).toEqual({
      name: "For",
      value: "Grades 5–6",
      sub: "and 13–17",
    });
    expect(of(["adult"], [10])).toEqual({ name: "For", value: "Grade 10" });
    expect(of([], [2])).toEqual({ name: "For", value: "Grade 2" });
    expect(of([])).toBeUndefined();
    expect(of(["under_13", "teen_13_15", "adult"])).toEqual({
      name: "For",
      value: "Under 13",
      sub: WORDS.en.text("module.also-teen-adult"),
    });
    expect(of(["adult"])).toEqual({
      name: "For",
      value: "Grown-ups",
      sub: WORDS.en.text("module.for-adult"),
    });
    expect(of(["teen_16_17"])).toEqual({ name: "For", value: WORDS.en.text("subjects.age-teen") });
  });

  it("tells in Information whom it is for, its age groups parted by commas in both languages", () => {
    const of = (words: Words, language: "en" | "ru") =>
      pageOf(
        {
          card: CARD,
          own: false,
          manifest: manifest({
            audience: {
              age_categories: ["under_13", "teen_13_15", "teen_16_17", "adult"],
              grades: [4],
            } as open.Manifest["audience"],
          }),
          examples: [],
        },
        words,
        language,
        compare,
      ).info.find((each) => each.name === words.text("subjects.about-for"))?.value;
    expect(of(WORDS.en, "en")).toBe("Under 13, 13–17, Grown-ups · Grade 4");
    expect(of(WORDS.ru, "ru")).toBe("До 13 лет, 13–17 лет, взрослые · 4 класс");
  });

  it("names no anchor skill a module builds on, and a language tag Intl cannot read by itself", () => {
    const view = page({
      manifest: manifest({
        dependencies: ["core.multiplication-table", "core.linear-equations"],
        languages: { explanation: "zz-not-a-tag-!" } as open.Manifest["languages"],
      }),
    });
    expect(view.info.at(-1)).toEqual({ name: "Explanation language", value: "zz-not-a-tag-!" });
  });
});

describe("the module page of a module and its translations", () => {
  const translated = manifest({ languages: { explanation: "en", translations: ["ru"] } });

  it("names its languages, its explanation language first, and its texts in the language api named", () => {
    const view = pageOf(
      { card: CARD, own: false, manifest: translated, textLanguage: "ru", examples: [] },
      WORDS.ru,
      "ru",
      compare,
    );
    expect(view.language).toBe("ru");
    expect(view.line).toMatch(/ · английский, русский$/);
    expect(view.languageNote).toBeUndefined();
    expect(view.facts.at(-1)).toEqual({
      name: "Языки",
      value: "EN · RU",
      sub: "английский, русский",
    });
    expect(view.info.slice(-2)).toEqual([
      { name: "Язык объяснений", value: "английский" },
      { name: "Переводы", value: "русский" },
    ]);
  });

  it("says a module has no translation into the screen's language, its texts in its explanation language", () => {
    const view = pageOf(
      { card: CARD, own: false, manifest: manifest(), examples: [] },
      WORDS.ru,
      "ru",
      compare,
    );
    expect(view.language).toBe("en");
    expect(view.languageNote).toBe("Язык объяснений: английский · перевода на русский нет");
    expect(page({ manifest: translated }).languageNote).toBeUndefined();
  });
});

describe("the module page of a module that says less", () => {
  // The format requires an audience with an age category: these are manifests outside it.
  it("leaves whom it is for out of the header, the facts and Information where it has no audience", () => {
    const { audience: _none, ...bare } = manifest();
    const view = page({ manifest: bare as open.Manifest });
    expect(view.line).toBe("Mathematics · English");
    expect(view.facts.map((fact) => fact.name)).toEqual(["Language"]);
    expect(view.info.some((each) => each.name === "For")).toBe(false);
    const ageless = page({
      manifest: manifest({ audience: { age_categories: [] } as open.Manifest["audience"] }),
    });
    expect(ageless.facts.map((fact) => fact.name)).toEqual(["Language"]);
  });

  it("names its kind adaptive or in order, once its graph has come", () => {
    const list = { tiers: [], count: 0 } as NonNullable<ModuleCard["skillList"]>;
    expect(page({ card: { ...CARD, skillList: list } }).line).toContain("Adaptive");
    expect(page({ card: { ...CARD, skillList: list, sequential: true } }).line).toContain(
      "Sequential",
    );
  });
});
