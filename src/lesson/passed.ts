import {
  LessonState,
  type ListLessonsResponse,
  type ModuleLesson,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";

/**
 * Whether a lesson is passed: a run of it ended passed, though a run that repeats it may be open.
 * An answer of a build of `api` that names no `passed` has it by the state alone.
 */
export function passedOf(lesson: ModuleLesson): boolean {
  return lesson.passed || lesson.state === LessonState.PASSED;
}

/**
 * The lesson after `ended`, of what `ListLessons` gave, the tile's first: none when every other one
 * is passed, a repeat open too.
 */
export function nextLessonOf(answer: ListLessonsResponse, ended: string): string | undefined {
  const tile = answer.lessons.filter((each) => each.lesson === answer.tileLesson);
  return [...tile, ...answer.lessons].find((each) => each.lesson !== ended && !passedOf(each))
    ?.lesson;
}
