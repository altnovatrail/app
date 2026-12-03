// "The tutor will start with": PreviewGoal of a profile, by the action given — the learner's for
// the profile's own goal, the adult's for a draft of the goal's sheet —, read again each time what
// it is of changes, a while after the last change so that a run of taps asks once, the request
// before it called off and its answer, should it come, let go. A goal with no items asks nothing:
// it leads to no skill.
import type { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { GoalPreviewSkill } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { useCallback, useEffect, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { itemKey } from "./goal.ts";

/** The preview as its read stands. */
export type Preview =
  | { readonly status: "loading" }
  | { readonly status: "done"; readonly skills: readonly GoalPreviewSkill[] }
  | { readonly status: "failed"; readonly failure: Failure; readonly retry: () => void };

const NONE: Preview = { status: "done", skills: [] };

export interface PreviewOptions {
  readonly profileId: string;
  readonly action: Action;
  /** The goal it is of; with `draft`, sent as the draft, else the profile's own is read. */
  readonly goal: readonly GoalItem[];
  readonly draft: boolean;
  /** How long after the last change it asks, in ms. */
  readonly delay: number;
  /** Whether to ask at all: not while what it is shown with is read. */
  readonly enabled?: boolean;
}

export function usePreview({
  profileId,
  action,
  goal,
  draft,
  delay,
  enabled = true,
}: PreviewOptions): Preview {
  const api = useApi();
  const [state, setState] = useState<Preview>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // The goal by its items, so that a new array of the same items asks nothing again.
  const key = goal.map(itemKey).join("|");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `goal`, and `attempt` asks again.
  useEffect(() => {
    if (!enabled) return;
    if (goal.length === 0) {
      setState(NONE);
      return;
    }
    setState({ status: "loading" });
    const stop = new AbortController();
    const timer = setTimeout(() => {
      api.learning
        .previewGoal(
          { profileId, action, ...(draft ? { draft: { items: [...goal] } } : {}) },
          { signal: stop.signal },
        )
        .then(
          (answer) => {
            if (!stop.signal.aborted) setState({ status: "done", skills: answer.skills });
          },
          (reason: unknown) => {
            if (!stop.signal.aborted) {
              setState({ status: "failed", failure: parseFailure(reason), retry });
            }
          },
        );
    }, delay);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [api, profileId, action, key, draft, delay, enabled, attempt, retry]);

  return state;
}
