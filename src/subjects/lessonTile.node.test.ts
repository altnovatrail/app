import {
  LessonState,
  ListLessonsResponseSchema,
  ModuleLessonSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { stepsOf, tileOf } from "./lessonTile.ts";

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

describe("the steps of a lesson", () => {
  const steps = (lesson: MessageInitShape<typeof ModuleLessonSchema>) =>
    stepsOf(create(ModuleLessonSchema, lesson));

  it("are the stages of a lesson that goes by them, from the one its run goes on at", () => {
    const signs = { segments: 7, stages: 6 };
    expect(steps({ ...signs, state: LessonState.NEW })).toEqual({ step: 1, steps: 6 });
    expect(
      steps({ ...signs, state: LessonState.OPEN, stage: 5, endedSegments: [2, 3, 4, 5] }),
    ).toEqual({ step: 5, steps: 6 });
  });

  it("are the segments of a lesson that goes by them, and with a server that names no stages", () => {
    expect(steps({ segments: 7, state: LessonState.NEW })).toEqual({ step: 1, steps: 7 });
    expect(steps({ segments: 7, state: LessonState.OPEN, endedSegments: [2, 3] })).toEqual({
      step: 4,
      steps: 7,
    });
    expect(steps({ segments: 3, state: LessonState.OPEN, endedSegments: [3] }).step).toBe(3);
  });
});
