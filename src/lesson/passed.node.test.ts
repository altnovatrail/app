import {
  LessonState,
  ListLessonsResponseSchema,
  ModuleLessonSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { nextLessonOf, passedOf } from "./passed.ts";

const lesson = (id: string, state: LessonState, passed = false) =>
  create(ModuleLessonSchema, { lesson: `m/lesson/${id}`, title: id, state, passed });

describe("a lesson passed", () => {
  it("is one a run of which ended passed, a repeat open too, or passed by its state alone", () => {
    expect(passedOf(lesson("a", LessonState.OPEN, true))).toBe(true);
    expect(passedOf(lesson("b", LessonState.PASSED))).toBe(true);
    expect(passedOf(lesson("c", LessonState.OPEN))).toBe(false);
    expect(passedOf(lesson("d", LessonState.NEW))).toBe(false);
  });

  it("is not offered as the next lesson, though its repeat is the tile's", () => {
    const answer = create(ListLessonsResponseSchema, {
      lessons: [
        lesson("a", LessonState.OPEN, true),
        lesson("b", LessonState.PASSED, true),
        lesson("c", LessonState.NEW),
      ],
      tileLesson: "m/lesson/a",
    });
    expect(nextLessonOf(answer, "m/lesson/b")).toBe("m/lesson/c");
    expect(nextLessonOf(answer, "m/lesson/c")).toBeUndefined();
  });
});
