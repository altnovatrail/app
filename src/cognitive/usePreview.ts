// "The tutor will start with": PreviewGoal of the profile's own goal, the learner's, read once
// what it is shown with is drawn and again each time the goal's area changes, the request before it
// called off and its answer, should it come, let go. No goal asks nothing: it leads to no skill.
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { GoalPreviewSkill } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { useCallback, useEffect, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";

/** The preview as its read stands. */
export type Preview =
  | { readonly status: "loading" }
  | { readonly status: "done"; readonly skills: readonly GoalPreviewSkill[] }
  | { readonly status: "failed"; readonly failure: Failure; readonly retry: () => void };

const NONE: Preview = { status: "done", skills: [] };

export interface PreviewOptions {
  readonly profileId: string;
  /** The goal's area, or none. */
  readonly area: string | null;
  /** Whether to ask at all: not while what it is shown with is read. */
  readonly enabled: boolean;
}

export function usePreview({ profileId, area, enabled }: PreviewOptions): Preview {
  const api = useApi();
  const [state, setState] = useState<Preview>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `area` is what the goal is, and `attempt` asks again.
  useEffect(() => {
    if (!enabled) return;
    if (area === null) {
      setState(NONE);
      return;
    }
    setState({ status: "loading" });
    const stop = new AbortController();
    api.learning.previewGoal({ profileId, action: Action.LEARNING }, { signal: stop.signal }).then(
      (answer) => {
        if (!stop.signal.aborted) setState({ status: "done", skills: answer.skills });
      },
      (reason: unknown) => {
        if (!stop.signal.aborted) {
          setState({ status: "failed", failure: parseFailure(reason), retry });
        }
      },
    );
    return () => stop.abort();
  }, [api, profileId, area, enabled, attempt, retry]);

  return state;
}
