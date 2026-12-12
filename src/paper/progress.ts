// How far a Check of a task from paper still going has got: api's GetCheckProgress, asked a few
// seconds after the work is sent and every few seconds after, while SubmitWork goes. Once the
// Check has gone on to a later model the card says the work is being read more closely, with the
// track of its steps.
import type { GetCheckProgressResponse } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";

/** The first question of the progress after the work is sent, ms: a Check its first model does
 * answers before it. */
export const PROGRESS_FIRST_MS = 2000;
/** Each next question after the one before answered, ms. */
export const PROGRESS_EVERY_MS = 2000;

/** A Check gone on to a later model: the place of the model that now reads, from 0, of models. */
export interface Closer {
  readonly model: number;
  readonly models: number;
}

/** What asks api for the progress of the profile's attempt. */
export type AskProgress = (
  request: { readonly profileId: string; readonly attemptId: string },
  options: { readonly timeoutMs: number },
) => Promise<Pick<GetCheckProgressResponse, "going" | "model" | "models">>;

/** The timers it runs by: the window's, or a test's. */
export interface Timers {
  readonly set: (run: () => void, ms: number) => unknown;
  readonly clear: (timer: unknown) => void;
}

const windowTimers: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

/**
 * Asks the progress of the Check on `on()`'s attempt from PROGRESS_FIRST_MS after it is called,
 * and again PROGRESS_EVERY_MS after each answer, one question at a time, and tells `onCloser` each
 * answer of a later model. A failed question is no failure of the Check: the card stays as it was,
 * and the next question asks again. The function it gives stops it: a question under way is let
 * finish, its answer unheard, since one cut short is a cancelled request in api's log.
 */
export function watchProgress(
  ask: AskProgress,
  on: () => { readonly profileId: string; readonly attemptId: string } | undefined,
  onCloser: (closer: Closer) => void,
  timers: Timers = windowTimers,
): () => void {
  let stopped = false;
  let timer: unknown;
  const tick = async () => {
    const request = on();
    if (request !== undefined) {
      try {
        const p = await ask(request, { timeoutMs: PROGRESS_EVERY_MS * 2 });
        if (!stopped && p.going && p.model > 0 && p.model < p.models)
          onCloser({ model: p.model, models: p.models });
      } catch {
        // The next question asks again.
      }
    }
    if (!stopped) timer = timers.set(() => void tick(), PROGRESS_EVERY_MS);
  };
  timer = timers.set(() => void tick(), PROGRESS_FIRST_MS);
  return () => {
    stopped = true;
    timers.clear(timer);
  };
}
