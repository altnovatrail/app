// The place in a lesson and the way along its bar. The place is the segment the learner
// has reached: "Continue" moves it, and so does api's word that the task on it ended. A lesson
// opens at the later of the place the device keeps and the one after the last task segment that
// ended, and never on a task that ended but the last. A task given to nobody any more is gone past
// as the learner comes to it, as one that ended. Back is a touch of the bar, to any
// explanation or example passed; a task that ended does not open again, for its attempt is closed.
// Segments are named by their places, from 1. No DOM.
import type { Kind } from "./run.ts";

/**
 * The lesson as the place needs it: the kind of each segment, the task segments that ended, and those
 * not ended whose task is stopped.
 */
export interface Course {
  readonly kinds: readonly Kind[];
  readonly ended: ReadonlySet<number>;
  readonly stopped: ReadonlySet<number>;
}

/** Whether a segment is a task the lesson waits for no more: it ended, or its task is stopped. */
export function taskOver(course: Course, segment: number): boolean {
  return (
    course.kinds[segment - 1] === "task" &&
    (course.ended.has(segment) || course.stopped.has(segment))
  );
}

/**
 * The place a lesson opens at: the later of the place kept on the device and the one after the last
 * task segment that ended; past the tasks that are over, but the last segment, which "lesson done"
 * follows.
 */
export function openingPlace(course: Course, kept: number | undefined): number {
  const last = course.kinds.length;
  const after = course.ended.size === 0 ? 1 : Math.max(...course.ended) + 1;
  let place = Math.min(Math.max(kept ?? 1, after, 1), last);
  while (place < last && taskOver(course, place)) place += 1;
  return place;
}

/** Why a segment of the bar does not open, if it does not: a task that is over, or one not reached. */
export function closedWhy(
  course: Course,
  place: number,
  segment: number,
): "lesson.task-over" | "lesson.not-open" | undefined {
  if (segment === place) return undefined;
  if (segment > place) return "lesson.not-open";
  return taskOver(course, segment) ? "lesson.task-over" : undefined;
}

/**
 * Where "Continue" leads from the segment shown: from a segment passed, to the next explanation or
 * example passed, past the tasks that are over, and after the last of them to the place; from the
 * place, to the next segment whose task is not stopped, or "lesson done" where none is left.
 */
export function continueFrom(course: Course, place: number, shown: number): number | "complete" {
  if (shown < place) {
    for (let segment = shown + 1; segment < place; segment += 1) {
      if (closedWhy(course, place, segment) === undefined) return segment;
    }
    return place;
  }
  let next = shown + 1;
  while (course.stopped.has(next)) next += 1;
  return next > course.kinds.length ? "complete" : next;
}

/** Whether "Continue" stands under a segment shown: on a task only once it is over. */
export function mayContinue(course: Course, place: number, shown: number): boolean {
  return course.kinds[shown - 1] !== "task" || shown < place || taskOver(course, shown);
}

/** The first task segment still to do, where "lesson done" refused sends the learner. */
export function firstOpenTask(course: Course): number | undefined {
  const at = course.kinds.findIndex((kind, i) => kind === "task" && !taskOver(course, i + 1));
  return at === -1 ? undefined : at + 1;
}
