import {
  LessonState,
  ListLessonsResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { tileOf } from "./useLessonTiles.ts";

const A = "m/lesson/a";
const B = "m/lesson/b";

describe("the lesson of a module's tile", () => {
  it("counts a lesson repeated among those passed, and names its run a repeat", () => {
    const tile = tileOf(
      create(ListLessonsResponseSchema, {
        lessons: [
          { lesson: A, title: "Alpha", segments: 6, state: LessonState.OPEN, passed: true },
          { lesson: B, title: "Bravo", segments: 3, state: LessonState.NEW },
        ],
        tileLesson: A,
      }),
    );
    expect(tile).toMatchObject({ lesson: A, open: true, repeat: true, done: false, passed: 1 });
    expect(tile?.squares?.[0]).toMatchObject({ state: "passed", repeat: true, step: 1 });
    expect(tile?.squares?.[1]).not.toHaveProperty("repeat");
  });

  it("is done with every lesson passed and none open", () => {
    const tile = tileOf(
      create(ListLessonsResponseSchema, {
        lessons: [
          { lesson: A, title: "Alpha", segments: 6, state: LessonState.PASSED, passed: true },
          { lesson: B, title: "Bravo", segments: 3, state: LessonState.PASSED },
        ],
        tileLesson: A,
      }),
    );
    expect(tile).toMatchObject({ open: false, repeat: false, done: true, passed: 2, lessons: 2 });
  });

  it("is not done while a lesson is new", () => {
    const tile = tileOf(
      create(ListLessonsResponseSchema, {
        lessons: [
          { lesson: A, title: "Alpha", segments: 6, state: LessonState.PASSED, passed: true },
          { lesson: B, title: "Bravo", segments: 3, state: LessonState.NEW },
        ],
        tileLesson: B,
      }),
    );
    expect(tile).toMatchObject({ lesson: B, open: false, done: false, passed: 1 });
  });
});
