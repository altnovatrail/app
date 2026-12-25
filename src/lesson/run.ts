// What app reads of a lesson run (LearningService in the contract): the lesson's full ID,
// which keys its state on the device; the kind of each segment; how a run ended, in words; and the
// places of the task segments that ended and of those whose task is stopped, from a run or from a
// refusal that carries them. None of it needs the DOM.
import {
  Cause,
  type EngineChoice,
  RunEndReason,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { LessonRun } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import type { DemoState } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { Failure } from "../api/failure.ts";

/** The kind of a segment: exactly one of the four the format knows. */
export type Kind = "explanation" | "example" | "task" | "interactive";

/** A segment's kind; a segment of a kind this build does not know reads as an explanation. */
export function kindOf(segment: open.Segment): Kind {
  if (segment.worked_example !== undefined) return "example";
  if (segment.task !== undefined) return "task";
  if (segment.interactive !== undefined) return "interactive";
  return "explanation";
}

/**
 * A lesson's full ID — its module's ID, `lesson` and its local ID, joined by `/` — as the contract
 * keys the state of a lesson by it and `LessonRunRef` names it.
 */
export function fullId(moduleId: string, lessonId: string): string {
  return `${moduleId}/lesson/${lessonId}`;
}

/** The module's ID of a lesson's full ID: what comes before `/lesson/`. */
export function moduleOf(lessonFullId: string): string {
  const at = lessonFullId.lastIndexOf("/lesson/");
  return at === -1 ? lessonFullId : lessonFullId.slice(0, at);
}

/** The words of a run's end, by its reason; a reason this build does not know is an end all the same. */
export function endKey(
  reason: RunEndReason,
):
  | "lesson.complete"
  | "api.version-gone"
  | "lesson.ended-not-suitable"
  | "lesson.ended-abandoned"
  | "lesson.ended" {
  switch (reason) {
    case RunEndReason.PASSED:
      return "lesson.complete";
    case RunEndReason.UNCHECKED:
      return "api.version-gone";
    case RunEndReason.NOT_SUITABLE:
      return "lesson.ended-not-suitable";
    case RunEndReason.ABANDONED:
      return "lesson.ended-abandoned";
    default:
      return "lesson.ended";
  }
}

/** How a run ended, if a failure is the refusal `CAUSE_RUN_ENDED`; a refusal with no end, unspecified. */
export function runEndOf(failure: Failure): RunEndReason | undefined {
  if (failure.kind !== "refused" || failure.cause !== Cause.RUN_ENDED) return undefined;
  return failure.data.case === "runEnd" ? failure.data.value.reason : RunEndReason.UNSPECIFIED;
}

/** The engine's choice a refusal `CAUSE_RUN_ENDED` carries: when the request that got it ended the run. */
export function endChoiceOf(failure: Failure): EngineChoice | undefined {
  if (failure.kind !== "refused" || failure.cause !== Cause.RUN_ENDED) return undefined;
  return failure.data.case === "runEnd" ? failure.data.value.choice : undefined;
}

/** The task segments the lesson waits for no more, by their places from 1. */
export interface Over {
  readonly ended: readonly number[];
  /**
   * Not ended, and the task given to nobody any more: the lesson goes past such a one when the
   * learner comes to it. Apart from those ended, after the last of which a lesson opens: what stands
   * before a stopped task the learner may not have seen.
   */
  readonly stopped: readonly number[];
}

/** The task segments a run waits for no more. */
export function overOf(run: Pick<LessonRun, "endedSegments" | "stoppedSegments">): Over {
  return { ended: run.endedSegments, stopped: run.stoppedSegments };
}

/**
 * The task segments the run waits for no more, if a failure is a refusal that carries them:
 * `CAUSE_SEGMENTS_NOT_ENDED` of "lesson done" and `CAUSE_SEGMENT_UNAVAILABLE` of a segment's attempt.
 * One of them without its places is "unsaid": what ended is to be asked, not taken as nothing.
 */
export function overSaid(failure: Failure): Over | "unsaid" | undefined {
  if (failure.kind !== "refused") return undefined;
  if (failure.cause !== Cause.SEGMENTS_NOT_ENDED && failure.cause !== Cause.SEGMENT_UNAVAILABLE) {
    return undefined;
  }
  if (failure.data.case !== "endedSegments") return "unsaid";
  return { ended: failure.data.value.places, stopped: failure.data.value.stoppedPlaces };
}

/**
 * The demo state kept of an example, if the element would take it: `opened` a whole number from 0
 * to the count of the demo's parts and `hidden` true or false. A record that fails it is a broken
 * database, and the demo starts from the beginning.
 */
export function demoOf(kept: unknown, parts: number): DemoState | undefined {
  if (typeof kept !== "object" || kept === null) return undefined;
  const { opened, hidden } = kept as { opened?: unknown; hidden?: unknown };
  if (typeof opened !== "number" || !Number.isInteger(opened)) return undefined;
  if (opened < 0 || opened > parts || typeof hidden !== "boolean") return undefined;
  return kept as DemoState;
}
