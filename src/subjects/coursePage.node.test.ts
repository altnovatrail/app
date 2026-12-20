import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import { coursePageOf } from "./coursePage.ts";
import type { CourseCard, CourseInfo } from "./courses.ts";
import type { ModuleCard } from "./modules.ts";

const COURSE: CourseInfo = {
  courseId: "novatrail/olympiad-tasks",
  version: "1.0.0",
  title: "Olympiad Maths",
  description: "Tasks of olympiads, a module a grade.",
  subject: "mathematics",
  language: "en",
  languages: { explanation: "en", translations: [] },
  evolving: true,
  grades: [1, 2, 3].map((grade) => ({ grade, moduleId: `novatrail/olympiad-tasks-${grade}` })),
};

/** A grade's module card: its skills counted once its list has come. */
function grade(n: number, skills?: number): ModuleCard {
  return {
    moduleId: `novatrail/olympiad-tasks-${n}`,
    digest: `sha256:${String(n).repeat(64)}`,
    title: `Olympiad Maths, grade ${n}`,
    about: {
      subject: "mathematics",
      ageCategories: ["under_13"],
      grades: [n],
      version: "1.0.0",
      authors: ["The NovaTrail authors"],
      license: "Apache-2.0",
    },
    ...(skills === undefined ? {} : { skillList: { tiers: [], count: skills } }),
  };
}

function cardOf(skills: readonly (number | undefined)[], connected: readonly number[]): CourseCard {
  return {
    course: COURSE,
    grades: COURSE.grades.map(({ grade: n, moduleId }, i) => ({
      grade: n,
      moduleId,
      card: grade(n, skills[i]),
      connected: connected.includes(n),
    })),
  };
}

describe("the course's page", () => {
  it("says the course's subject, grades, kinds and language, and how many grades are connected", () => {
    const view = coursePageOf(cardOf([14, 16, 18], [1, 2]), WORDS.en, "en");
    expect(view.title).toBe("Olympiad Maths");
    expect(view.line).toBe("Mathematics · Grades 1–3 · Adaptive · Evolving · English");
    expect(view.progress).toBe("2 of 3 grades connected");
    expect(view.facts).toEqual([
      { name: "Grades", value: "3", sub: "a module each" },
      { name: "Skills", value: "48", sub: "in 3 grades" },
      { name: "For", value: "Grades 1–3" },
      { name: "Language", value: "EN", sub: "English" },
    ]);
    expect(view.info).toEqual([
      { name: "Course", value: "novatrail/olympiad-tasks", lang: "en" },
      { name: "Version", value: "1.0.0" },
      { name: "Grades", value: "Grades 1–3" },
      { name: "Explanation language", value: "English" },
    ]);
  });

  it("counts the skills only once every grade's list has come, and names no kind before one has", () => {
    const view = coursePageOf(cardOf([14, undefined, 18], []), WORDS.en, "en");
    expect(view.facts.map((fact) => fact.name)).toEqual(["Grades", "For", "Language"]);
    expect(view.progress).toBe("0 of 3 grades connected");
    const none = coursePageOf(
      { course: { ...COURSE, evolving: false }, grades: [] },
      WORDS.ru,
      "ru",
    );
    expect(none.line).not.toMatch(/Адаптивный|Эволюционирует/);
    // Whom it is for is its grades, before any grade's card has come.
    expect(none.facts.find((fact) => fact.name === "Для кого")).toEqual({
      name: "Для кого",
      value: "1–3 класс",
    });
  });

  it("says itself in the screen's words, the course's own texts as they are", () => {
    const view = coursePageOf(cardOf([14, 16, 18], [1]), WORDS.ru, "ru");
    expect(view.line).toBe("Математика · 1–3 класс · Адаптивный · Эволюционирует · английский");
    expect(view.progress).toBe("подключено 1 из 3");
    expect(view.description).toBe("Tasks of olympiads, a module a grade.");
  });
});

describe("the course's page of a course with translations", () => {
  const translated: CourseInfo = {
    ...COURSE,
    language: "ru",
    languages: { explanation: "en", translations: ["ru"] },
  };

  it("names its languages, its explanation language first, and its translations under Information", () => {
    const view = coursePageOf({ ...cardOf([14, 16, 18], []), course: translated }, WORDS.ru, "ru");
    expect(view.language).toBe("ru");
    expect(view.line).toMatch(/ · английский, русский$/);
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
});

describe("the course's page of a course of another kind", () => {
  const one: CourseInfo = {
    ...COURSE,
    grades: [{ grade: 4, moduleId: "novatrail/olympiad-tasks-4" }],
  };
  const of = (more: Partial<ModuleCard>, course: CourseInfo = one) =>
    coursePageOf(
      {
        course,
        grades: course.grades.map(({ grade: n, moduleId }) => ({
          grade: n,
          moduleId,
          card: { ...grade(n, 5), ...more },
          connected: false,
        })),
      },
      WORDS.en,
      "en",
    );

  it("says one grade as a grade, and the kind of its first grade's module", () => {
    expect(of({ sheet: true }).line).toBe("Mathematics · Grade 4 · Fixed set · Evolving · English");
    const list = { tiers: [], count: 5 };
    expect(of({ skillList: list }).line).toContain("Adaptive");
    expect(of({ sequential: true }).line).toContain("Sequential");
    // A course of grades of two kinds says its first grade's.
    const two: CourseInfo = {
      ...one,
      grades: [...one.grades, { grade: 5, moduleId: "novatrail/olympiad-tasks-5" }],
    };
    const mixed = coursePageOf(
      {
        course: two,
        grades: two.grades.map(({ grade: n, moduleId }, i) => ({
          grade: n,
          moduleId,
          card: { ...grade(n, 5), ...(i === 0 ? { sequential: true } : { sheet: true }) },
          connected: false,
        })),
      },
      WORDS.en,
      "en",
    );
    expect(mixed.line).toBe("Mathematics · Grades 4–5 · Sequential · Evolving · English");
  });

  it("says whom it is for by its grades, and under them the age groups beyond the youngest", () => {
    const about = (ageCategories: string[]) =>
      ({ ...grade(4).about, ageCategories }) as ModuleCard["about"];
    expect(of({ about: about(["under_13", "adult"]) }).facts.find((f) => f.name === "For")).toEqual(
      {
        name: "For",
        value: "Grade 4",
        sub: "and grown-ups",
      },
    );
    expect(of({ about: about(["under_13"]) }).facts.find((f) => f.name === "For")).toEqual({
      name: "For",
      value: "Grade 4",
    });
  });

  it("names a language tag Intl cannot read by itself", () => {
    const view = of({}, { ...one, languages: { explanation: "zz-not-a-tag-!", translations: [] } });
    expect(view.line).toMatch(/ · zz-not-a-tag-!$/);
    expect(view.facts.at(-1)).toEqual({ name: "Language", value: "ZZ", sub: "zz-not-a-tag-!" });
  });
});
