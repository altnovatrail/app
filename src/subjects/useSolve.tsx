// Solve on a module's card on Home, and Continue on its module page: a module solved on the sheet
// opens its page of tasks; the module's attempt open goes on while the tutor chooses the skill or
// its task trains the task skill the learner chose; else the engine gives a task of the module
// alone, on that skill, closing the attempt open, of another module or of another skill, at once.
// Nothing to give and a failure are a note beside the button pressed.
import type { EngineChoice } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { outcomeOf } from "../api/outcome.ts";
import { failureText, outcomeText } from "../api/words.ts";
import { navigate, PAPER, TASK } from "../app/router.ts";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { givenOf } from "../next/choice.ts";
import { useEngine } from "../next/useEngine.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import { paperModuleRoute } from "../paper/module.ts";
import type { Device } from "../storage/device.ts";
import { useAttempt } from "../task/AttemptContext.tsx";
import type { ModuleCard } from "./modules.ts";
import { goesOn, type OpenModule, openModuleOf } from "./openModule.ts";

/** What a card's way in came to: nothing, or a failure. */
type Said =
  | { readonly moduleId: string; readonly kind: "nothing"; readonly choice: EngineChoice }
  | { readonly moduleId: string; readonly kind: "failure"; readonly failure: Failure };

export interface Solve {
  /** Solve, or Continue, on a module. */
  readonly onSolve: (card: ModuleCard) => void;
  /** The note beside a module's button: nothing to give, a failure; none else. */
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
  // The module of the attempt open and its task's skills, by which Solve on its card goes on with it.
  const [openModule, setOpenModule] = useState<OpenModule | undefined>(undefined);
  useEffect(() => {
    setOpenModule(undefined);
    if (open === undefined) return;
    let current = true;
    openModuleOf(api, views, profileId, open).then(
      (found) => {
        if (current) setOpenModule(found);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [api, views, profileId, open]);

  const { choose, act } = useEngine(profileId, device);
  const opening = useTaskOpening();
  const [said, setSaid] = useState<Said | undefined>(undefined);
  const solving = useRef(false);
  /** The engine's task among the module's alone, closing the attempt `leaving`. */
  const run = useCallback(
    (moduleId: string, leaving: string | undefined) => {
      if (solving.current) return;
      solving.current = true;
      setSaid(undefined);
      opening.begin();
      void (async () => {
        const given = await choose(moduleId, leaving);
        if (given === undefined) return opening.end();
        if (givenOf(given) === "nothing") {
          opening.end();
          setSaid({ moduleId, kind: "nothing", choice: given });
        } else await act(given, undefined);
      })()
        .catch((reason: unknown) => {
          opening.end();
          setSaid({ moduleId, kind: "failure", failure: parseFailure(reason) });
        })
        .finally(() => {
          solving.current = false;
        });
    },
    [choose, act, opening],
  );

  const onSolve = useCallback(
    (card: ModuleCard) => {
      if (card.sheet === true) {
        opening.begin(PAPER.screen);
        navigate(paperModuleRoute(card.moduleId));
      } else if (open !== undefined && goesOn(openModule, card.moduleId, card.taskSkill)) {
        opening.begin();
        navigate(TASK);
      } else run(card.moduleId, open);
    },
    [open, openModule, run, opening],
  );

  const fail = useCallback(
    (moduleId: string, failure: Failure) => setSaid({ moduleId, kind: "failure", failure }),
    [],
  );
  const clear = useCallback(() => setSaid(undefined), []);

  const noteOf = (card: ModuleCard): ReactNode => {
    if (said?.moduleId !== card.moduleId) return null;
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
