// Solve on a module's card on Home, and Continue on its module page: a module solved on the sheet
// opens its page of tasks; the module's attempt open goes on; with an attempt of another module
// open, which a choice closes, a question says so first; else the engine gives a task of the module
// alone. Nothing to give and a failure are a note beside the button pressed.
import type { EngineChoice } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { outcomeOf } from "../api/outcome.ts";
import { failureText, outcomeText } from "../api/words.ts";
import { navigate, TASK } from "../app/router.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { givenOf } from "../next/choice.ts";
import { useEngine } from "../next/useEngine.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import { paperModuleRoute } from "../paper/module.ts";
import type { Device } from "../storage/device.ts";
import { useAttempt } from "../task/AttemptContext.tsx";
import type { ModuleCard } from "./modules.ts";
import { openModuleOf } from "./openModule.ts";

/** What a card's way in came to: the question before Solve closes another task, nothing, a failure. */
type Said =
  | { readonly moduleId: string; readonly kind: "confirm" }
  | { readonly moduleId: string; readonly kind: "nothing"; readonly choice: EngineChoice }
  | { readonly moduleId: string; readonly kind: "failure"; readonly failure: Failure };

/** The question before Solve closes the task open: Go on, or Cancel, which gives the focus back. */
function Confirm({ onGo, onCancel }: { readonly onGo: () => void; readonly onCancel: () => void }) {
  const { words } = useLanguage();
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus(), []);
  return (
    <fieldset className="nt-buttons nt-card-note">
      <legend>{words.text("next.else-confirm")}</legend>
      <button ref={go} type="button" onClick={onGo}>
        {words.text("next.else-go")}
      </button>
      <button type="button" className="nt-secondary" onClick={onCancel}>
        {words.text("common.cancel")}
      </button>
    </fieldset>
  );
}

export interface Solve {
  /** Solve, or Continue, on a module. */
  readonly onSolve: (card: ModuleCard) => void;
  /** The note beside a module's button: the question, nothing to give, a failure; none else. */
  readonly noteOf: (card: ModuleCard) => ReactNode;
  /** A failure of another press on a module, said as Solve's. */
  readonly fail: (moduleId: string, failure: Failure) => void;
  /** No note any more. */
  readonly clear: () => void;
}

/** Solve on a module, for the learner chosen; the device, whose database the attempt closed goes from. */
export function useSolve(profileId: string, device: Device | undefined): Solve {
  const api = useApi();
  const { views } = usePackages();
  const { words } = useLanguage();
  const open = useAttempt()?.attemptId;
  // The module of the attempt open, by which Solve on its card goes on with it.
  const [openModule, setOpenModule] = useState<string | undefined>(undefined);
  useEffect(() => {
    setOpenModule(undefined);
    if (open === undefined) return;
    let current = true;
    openModuleOf(api, views, profileId, open).then(
      (moduleId) => {
        if (current) setOpenModule(moduleId);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [api, views, profileId, open]);

  const { choose, act } = useEngine(profileId, device);
  const [said, setSaid] = useState<Said | undefined>(undefined);
  const solving = useRef(false);
  /** The engine's task among the module's alone, closing the attempt `leaving`. */
  const run = useCallback(
    (moduleId: string, leaving: string | undefined) => {
      if (solving.current) return;
      solving.current = true;
      setSaid(undefined);
      void (async () => {
        const given = await choose(moduleId, leaving);
        if (given === undefined) return;
        if (givenOf(given) === "nothing") setSaid({ moduleId, kind: "nothing", choice: given });
        else await act(given, undefined);
      })()
        .catch((reason: unknown) =>
          setSaid({ moduleId, kind: "failure", failure: parseFailure(reason) }),
        )
        .finally(() => {
          solving.current = false;
        });
    },
    [choose, act],
  );

  const onSolve = useCallback(
    (card: ModuleCard) => {
      if (card.sheet === true) navigate(paperModuleRoute(card.moduleId));
      else if (open !== undefined && openModule === card.moduleId) navigate(TASK);
      else if (open !== undefined) setSaid({ moduleId: card.moduleId, kind: "confirm" });
      else run(card.moduleId, undefined);
    },
    [open, openModule, run],
  );

  const fail = useCallback(
    (moduleId: string, failure: Failure) => setSaid({ moduleId, kind: "failure", failure }),
    [],
  );
  const clear = useCallback(() => setSaid(undefined), []);

  const noteOf = (card: ModuleCard): ReactNode => {
    if (said?.moduleId !== card.moduleId) return null;
    if (said.kind === "confirm") {
      return <Confirm onGo={() => run(card.moduleId, open)} onCancel={() => setSaid(undefined)} />;
    }
    if (said.kind === "failure") {
      return (
        <p role="alert" className="nt-error nt-card-note">
          {failureText(said.failure, words)}
        </p>
      );
    }
    const outcome = outcomeOf(said.choice.outcome);
    // The strings have no full stop of their own: two in one line are two sentences.
    return (
      <p role="status" className="nt-hint nt-card-note">
        {[words.text("next.nothing"), outcome ? outcomeText(outcome, words) : ""]
          .filter((sentence) => sentence !== "")
          .join(". ")}
      </p>
    );
  };

  return { onSolve, noteOf, fail, clear };
}
