// The work of a task begun on another device, as the task's screen brings it: read once the sheet is
// drawn, which takes no writing meanwhile; brought, the sheet goes on from it; not read, the learner
// tries again or goes on without it.
import { useCallback, useEffect, useRef, useState } from "react";
import { type Failure, parseFailure } from "../api/failure.ts";
import type { Brought, Elsewhere } from "./bring.ts";

/** How the bringing stands, for the sheet and the note above its row. */
export type Carry =
  | { readonly status: "loading" }
  /** Brought: said until the learner goes on with it. */
  | { readonly status: "here"; readonly history: Brought["history"] }
  | {
      readonly status: "failed";
      readonly failure: Failure;
      /** This device holds an older part of the work, which the learner may go on with. */
      readonly held: boolean;
      readonly onRetry: () => void;
      readonly onWithout: () => void;
    };

export function useCarry({
  from,
  ready,
  read,
  onBrought,
  onWithout,
}: {
  /** The server's work this device lacks; none where there is nothing to bring. */
  readonly from: Elsewhere | undefined;
  /** The sheet is drawn, and can take it. */
  readonly ready: boolean;
  readonly read: () => Promise<Brought | undefined>;
  /** The work brought goes on the sheet; a failure is one of the bringing. */
  readonly onBrought: (work: Brought) => Promise<void>;
  /** The learner goes on without it. */
  readonly onWithout: (from: Elsewhere) => Promise<void>;
}): Carry | undefined {
  const [state, setState] = useState<
    | { readonly status: "loading" }
    | { readonly status: "here"; readonly history: Brought["history"] }
    | { readonly status: "failed"; readonly failure: Failure }
    | undefined
  >(from === undefined ? undefined : { status: "loading" });
  const [tries, setTries] = useState(0);
  const calls = useRef({ read, onBrought });
  calls.current = { read, onBrought };
  const wanted = from !== undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a try again reads it anew.
  useEffect(() => {
    if (!wanted || !ready) return;
    let live = true;
    setState({ status: "loading" });
    void (async () => {
      try {
        const work = await calls.current.read();
        if (!live) return;
        if (work !== undefined) await calls.current.onBrought(work);
        if (live) setState(work && { status: "here", history: work.history });
      } catch (reason) {
        if (live) setState({ status: "failed", failure: parseFailure(reason) });
      }
    })();
    return () => {
      live = false;
    };
  }, [wanted, ready, tries]);
  const onRetry = useCallback(() => setTries((n) => n + 1), []);
  if (state?.status !== "failed" || from === undefined) return state as Carry | undefined;
  return {
    ...state,
    held: from.held,
    onRetry,
    onWithout: () => void onWithout(from).then(() => setState(undefined)),
  };
}
