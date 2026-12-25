// What the screens of an attempt share: why an attempt is over, in words, by its close reason; the
// close reason a refusal `CAUSE_ATTEMPT_CLOSED` tells; the voicing of the screen; and a moment awaited.
import { Cause, CloseReason } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { useCallback, useEffect, useReducer, useRef } from "react";
import type { Failure } from "../api/failure.ts";
import type { Phrase } from "../voice/texts.ts";
import { useVoicing } from "../voice/VoicingContext.tsx";

/** Why an attempt is over, in words, by its close reason. */
export const CLOSED_KEYS = {
  [CloseReason.CORRECT]: "task.closed-correct",
  [CloseReason.SOLUTION_SHOWN]: "task.closed-solution-shown",
  [CloseReason.LEFT]: "task.closed-left",
  [CloseReason.ABANDONED]: "task.closed-abandoned",
  [CloseReason.UNCHECKED]: "task.unchecked",
  [CloseReason.NOT_SUITABLE]: "task.closed-not-suitable",
  [CloseReason.ANSWERS_USED_UP]: "task.closed-used-up",
  [CloseReason.TASK_STOPPED]: "task.stopped-line",
} as const;

/** The close reason a refusal `CAUSE_ATTEMPT_CLOSED` tells, if it is one. */
export function closedBy(failure: Failure): CloseReason | undefined {
  if (failure.kind !== "refused" || failure.cause !== Cause.ATTEMPT_CLOSED) return undefined;
  return failure.data.case === "closeReason" ? failure.data.value : CloseReason.UNSPECIFIED;
}

/**
 * Whether a failure says the task is given to nobody any more: its attempt closed as its task was
 * taken away, or no attempt of it to begin, by a choice made before or in place of one closed. The
 * learner goes on with another task: the engine is asked again, never the same task.
 */
export function takenAway(failure: Failure): boolean {
  return (
    closedBy(failure) === CloseReason.TASK_STOPPED ||
    (failure.kind === "refused" && failure.cause === Cause.NO_CURRENT_VERSION)
  );
}

/**
 * What a screen says by itself is its own: words that come once the learner has left are not said
 * over the next screen, and leaving the screen stops what it was saying — a segment of a lesson
 * goes with no change of the route. `hush` stops it while the screen stays: another task on it, or
 * the tutor's panel closed.
 */
export function useOwnVoicing() {
  const { auto: say, prime, speech } = useVoicing();
  const mounted = useRef(true);
  const spoken = useRef<object | undefined>(undefined);
  const auto = useCallback(
    (phrases: readonly Phrase[], after?: object) => {
      if (!mounted.current) return undefined;
      const token = say(phrases, after);
      if (token !== undefined) spoken.current = token;
      return token;
    },
    [say],
  );
  const hush = useCallback(() => {
    if (spoken.current !== undefined && speech.speaking() === spoken.current) speech.stop();
  }, [speech]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      hush();
    };
  }, [hush]);
  return { auto, prime, hush };
}

/**
 * Whether a moment is past, by the device's clock, true once it comes with nothing pressed; none is
 * past. A browser holds the timers of a page out of sight back, so its return looks again; and a timer
 * may fire a little before its time, so it is set a little after.
 */
export function usePast(moment: Date | undefined): boolean {
  const at = moment?.getTime();
  const [, look] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const left = at === undefined ? 0 : at - Date.now();
    if (left <= 0) return;
    const timer = setTimeout(look, left + 50);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [at]);
  return at === undefined || at <= Date.now();
}
