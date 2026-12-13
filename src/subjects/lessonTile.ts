// The lesson of a module's tile, of what `ListLessons` gave, apart from the hook that asks for it,
// so that a test in Node takes it without React, whose types would lay a bare `HTMLElement`
// over the DOM's in every test of that project.
import {
  LessonState,
  type ListLessonsResponse,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { passedOf } from "../lesson/passed.ts";
import type { LessonTile } from "./modules.ts";

/**
 * The lesson of a module's tile, of what `ListLessons` gave: none when it gave none. Of an open run,
 * the step after the last of its task segments that ended; else the first. Passed, the lessons of
 * the answer passed, a lesson repeated among them; done, every lesson passed and none open, when
 * the tile opens no lesson.
 */
export function tileOf(answer: ListLessonsResponse): LessonTile | null {
  const lesson = answer.lessons.find((each) => each.lesson === answer.tileLesson);
  if (lesson === undefined) return null;
  const open = lesson.state === LessonState.OPEN;
  const passed = answer.lessons.filter(passedOf).length;
  return {
    lesson: lesson.lesson,
    title: lesson.title,
    step: stepOf(lesson),
    segments: lesson.segments,
    open,
    repeat: open && passedOf(lesson),
    done:
      !answer.lessons.some((each) => each.state === LessonState.OPEN) &&
      passed === answer.lessons.length,
    passed,
    lessons: answer.lessons.length,
    squares: answer.lessons.map((each) => ({
      lesson: each.lesson,
      title: each.title,
      state: passedOf(each) ? "passed" : each.state === LessonState.OPEN ? "begun" : "new",
      ...(each.state === LessonState.OPEN && passedOf(each) ? { repeat: true as const } : {}),
      tier: each.tier,
      step: stepOf(each),
      segments: each.segments,
    })),
  };
}

/** The step a lesson goes on with: after the last task segment of its open run that ended. */
function stepOf(lesson: ListLessonsResponse["lessons"][number]): number {
  const last = lesson.state === LessonState.OPEN ? Math.max(0, ...lesson.endedSegments) : 0;
  return Math.max(1, Math.min(last + 1, lesson.segments));
}
