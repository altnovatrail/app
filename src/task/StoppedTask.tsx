// A task taken away, opened again: a card in the page's middle in place of its sheet, with why and
// what to do — the next task or Home. It says no verdict and gives no "Try it again": nobody is given
// this task any more. Next task is the engine's, as after a task solved: in the module of this one,
// or across all the modules after a task chosen so; in a lesson it goes on along the lesson.
import { useCallback, useState } from "react";
import { parseFailure } from "../api/failure.ts";
import { outcomeOf } from "../api/outcome.ts";
import { failureText, outcomeText } from "../api/words.ts";
import { HomeButton } from "../app/HomeButton.tsx";
import { Icon } from "../app/Icon.tsx";
import { ProfilePill } from "../app/LearnerMenu.tsx";
import { Screen } from "../app/Screen.tsx";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { givenOf } from "../next/choice.ts";
import { type AttemptOrigin, onwardOf } from "../next/origin.ts";
import { useEngine } from "../next/useEngine.ts";
import type { LessonSide } from "../paper/ModuleSheet.tsx";
import { stoppedLine } from "../paper/solve.ts";
import type { Device } from "../storage/device.ts";

export interface StoppedTaskProps {
  readonly profileId: string;
  readonly device: Device;
  /** Reads the module of the task; none when the device kept nothing of the attempt. */
  readonly moduleOf?: () => Promise<string | undefined>;
  /** Where the attempt began. */
  readonly origin?: AttemptOrigin;
  /** The lesson whose task it is, which goes on past it. */
  readonly lesson?: LessonSide;
  /** Its attempt closed otherwise, and none begins anew: the line says nothing of what counts. */
  readonly anew: boolean;
}

export function StoppedTask({
  profileId,
  device,
  moduleOf,
  origin,
  lesson,
  anew,
}: StoppedTaskProps) {
  const { words } = useLanguage();
  const { choose, act } = useEngine(profileId, device);
  const { begin, end } = useTaskOpening();
  const [pending, setPending] = useState(false);
  const [nothing, setNothing] = useState("");
  const [failure, setFailure] = useState<string | undefined>(undefined);

  const next = useCallback(() => {
    setPending(true);
    setNothing("");
    setFailure(undefined);
    const wait = begin();
    void (async () => {
      try {
        const moduleId = origin?.across === true ? undefined : await moduleOf?.();
        const given = await choose(moduleId ?? "", undefined);
        if (given === undefined || givenOf(given) === "nothing") {
          end(wait);
          const outcome = given === undefined ? undefined : outcomeOf(given.outcome);
          setNothing(
            [words.text("next.nothing"), outcome === undefined ? "" : outcomeText(outcome, words)]
              .filter((part) => part !== "")
              .join(". "),
          );
          return;
        }
        await act(given, undefined, onwardOf(origin, given));
      } catch (reason) {
        end(wait);
        setFailure(failureText(parseFailure(reason), words));
      } finally {
        setPending(false);
      }
    })();
  }, [choose, act, begin, end, moduleOf, origin, words]);

  const onNext = lesson?.onNext ?? next;
  return (
    <>
      <ProfilePill className="nt-over-bar" />
      <Screen
        title={words.text("task.stopped")}
        layout="over"
        lead={
          <span className="nt-over-sign" aria-hidden="true">
            <Icon value="stopped" />
          </span>
        }
      >
        <p>{words.text(stoppedLine(anew, lesson !== undefined))}</p>
        <p role="status" className="nt-hint">
          {nothing}
        </p>
        {failure === undefined ? null : (
          <p role="alert" className="nt-error">
            {failure}
          </p>
        )}
        <div className="nt-buttons">
          <button
            type="button"
            className="nt-main"
            aria-disabled={pending}
            onClick={() => {
              if (!pending) onNext();
            }}
          >
            {words.text(lesson === undefined ? "next.task" : "lesson.next")}
          </button>
          <HomeButton />
        </div>
      </Screen>
    </>
  );
}
