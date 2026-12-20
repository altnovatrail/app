import { CourseSchema } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { connectedGrades, courseOf, gradeShown, gradeSpan, grouped } from "./courses.ts";
import type { ModuleCard } from "./modules.ts";

const COURSE = courseOf(
  create(CourseSchema, {
    courseId: "novatrail/olympiad-tasks",
    version: "1.0.0",
    title: "Olympiad Maths",
    description: "Tasks of olympiads, a module a grade.",
    subject: "mathematics",
    language: "en",
    evolving: true,
    // Out of order, as no answer gives them: the course sorts them.
    grades: [
      { grade: 3, moduleId: "novatrail/olympiad-tasks-3" },
      { grade: 1, moduleId: "novatrail/olympiad-tasks-1" },
      { grade: 2, moduleId: "novatrail/olympiad-tasks-2" },
    ],
  }),
);

const card = (moduleId: string, title = moduleId): ModuleCard => ({
  moduleId,
  digest: `d-${moduleId}`,
  title,
});

describe("a course's card", () => {
  it("reads the course from the lowest grade", () => {
    expect(COURSE).toEqual({
      courseId: "novatrail/olympiad-tasks",
      version: "1.0.0",
      title: "Olympiad Maths",
      description: "Tasks of olympiads, a module a grade.",
      subject: "mathematics",
      language: "en",
      languages: { explanation: "en", translations: [] },
      evolving: true,
      grades: [
        { grade: 1, moduleId: "novatrail/olympiad-tasks-1" },
        { grade: 2, moduleId: "novatrail/olympiad-tasks-2" },
        { grade: 3, moduleId: "novatrail/olympiad-tasks-3" },
      ],
    });
    expect(gradeSpan(COURSE)).toEqual({ from: 1, to: 3 });
  });

  it("takes the language api named of its texts, and its translations", () => {
    const translated = courseOf(
      create(CourseSchema, {
        courseId: "c",
        language: "en",
        translations: ["ru"],
        textLanguage: "ru",
      }),
    );
    expect(translated.language).toBe("ru");
    expect(translated.languages).toEqual({ explanation: "en", translations: ["ru"] });
  });

  it("takes the course's icon where the answer gives one, and none where it gives none", () => {
    const starred = courseOf(
      create(CourseSchema, { courseId: "c", icon: { glyph: "star", colour: "blue" } }),
    );
    expect(starred.icon).toEqual({ glyph: "star", colour: "blue" });
    expect(COURSE).not.toHaveProperty("icon");
  });

  it("takes the modules of its grades out of both lists, each grade with its card", () => {
    const one = card("novatrail/olympiad-tasks-1");
    const three = card("novatrail/olympiad-tasks-3");
    const two = card("novatrail/olympiad-tasks-2");
    const other = card("example/number-puzzles");
    const board = card("novatrail/check-board");
    const found = grouped([COURSE], [three, other, one], [one, two, three, board]);
    expect(found.connected).toEqual([other]);
    expect(found.catalog).toEqual([board]);
    expect(found.courses).toEqual([
      {
        course: COURSE,
        grades: [
          { grade: 1, moduleId: one.moduleId, card: one, connected: true },
          { grade: 2, moduleId: two.moduleId, card: two, connected: false },
          { grade: 3, moduleId: three.moduleId, card: three, connected: true },
        ],
      },
    ]);
    expect(connectedGrades(found.courses[0] as never).map((grade) => grade.grade)).toEqual([1, 3]);
  });

  it("has a grade whose module neither list has yet with no card, and no course with no grade", () => {
    const found = grouped([COURSE, { ...COURSE, courseId: "example/none", grades: [] }], []);
    expect(found.courses).toEqual([
      {
        course: COURSE,
        grades: COURSE.grades.map((grade) => ({ ...grade, connected: false })),
      },
    ]);
  });

  it("shows the grade chosen last, else the profile's, else the lowest connected", () => {
    expect(gradeShown([1, 3, 5], 3, 5)).toBe(3);
    expect(gradeShown([1, 3, 5], 2, 5)).toBe(5);
    expect(gradeShown([1, 3, 5], undefined, 5)).toBe(5);
    expect(gradeShown([3, 1, 5], undefined, 4)).toBe(1);
    expect(gradeShown([3, 1, 5], 4, undefined)).toBe(1);
    expect(gradeShown([], 3, 3)).toBeUndefined();
  });
});
