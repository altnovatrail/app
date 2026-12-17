// The wait between Solve, or Next task on a task solved, and the task on its sheet, or a module
// solved on the sheet on its page of tasks (the mockup's
// `task-opening`): the engine choosing the task, the attempt beginning and the task screen reading
// it may take seconds, and the button pressed must show at once that something is on its way. A
// window over the screen, dimmed under it, holds the spark of the name pulsing in its halo, three
// dots going round it, and "Getting the task ready…". It is the sign of an action under way, which
// says what is being done, not a load of a layout known: the task screen under it keeps its own
// skeleton. It comes once the wait passes 0.3 s, so that a quick opening shows no flicker, and goes
// as the task's sheet is drawn, as the route leaves for any screen but the task's, or as the press
// comes to nothing or fails. Under "Reduce motion" the spark and the dots stand still. A change a
// screen writes to api, as the goal for the tutor, waits the same way, in words of its own, and over
// a modal dialog it is pressed in, which holds the window then: the top layer would hide it.
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Key, PlacesOf } from "../i18n/words.ts";
import { Spark } from "./Brand.tsx";
import { TASK, useRoute } from "./router.ts";
import { WAIT_MS } from "./Waiting.tsx";

/** A key of the dictionaries whose string has no places: the words of a wait. */
export type WaitWords = { [K in Key]: [PlacesOf<K>] extends [never] ? K : never }[Key];

/** What a wait says, and what it covers. */
export interface OpeningOf {
  /** Its words: "Getting the task ready…" by default. */
  readonly words?: WaitWords;
  /** The modal dialog the press was in, which then holds the window; none for the page. */
  readonly within?: Element | null;
}

export interface TaskOpening {
  /**
   * Solve or Next task pressed, or a change sent to api, as a goal's Save: the window comes once
   * the wait passes 0.3 s, and stays while the route is on the screen pressed on or on the one the
   * press leads to, the task's by default. `of` gives a change its own words, and the modal
   * dialog it was pressed in. It gives back the wait, for `end`.
   */
  readonly begin: (to?: string, of?: OpeningOf) => number;
  /**
   * The task is drawn, the change answered, or nothing comes: the window goes — the one `begin`
   * gave, where one is given, so that a wait ended late takes no newer one with it.
   */
  readonly end: (wait?: number) => void;
}

const NONE: TaskOpening = { begin: () => 0, end: () => {} };
const TaskOpeningContext = createContext<TaskOpening>(NONE);

/**
 * The wait for a task, from Solve or Next task to its sheet, or for a change sent to api; nothing
 * outside a provider.
 */
export function useTaskOpening(): TaskOpening {
  return useContext(TaskOpeningContext);
}

export function TaskOpeningProvider({ children }: { readonly children: ReactNode }) {
  const { screen } = useRoute();
  // The screen pressed on and the one the press leads to, while the wait lasts; and whether the
  // route has left the first.
  const [wait, setWait] = useState<
    | { readonly id: number; readonly from: string; readonly to: string; readonly of: OpeningOf }
    | undefined
  >(undefined);
  const left = useRef(false);
  const last = useRef(0);
  const begin = useCallback(
    (to: string = TASK.screen, of: OpeningOf = {}) => {
      left.current = false;
      last.current += 1;
      const id = last.current;
      setWait({ id, from: screen, to, of });
      return id;
    },
    [screen],
  );
  const end = useCallback(
    (ended?: number) =>
      setWait((now) => (ended === undefined || now?.id === ended ? undefined : now)),
    [],
  );
  useEffect(() => {
    if (wait === undefined) return;
    if (screen !== wait.from) left.current = true;
    // Gone on to another screen than the one waited for, or sent back from it: nothing to wait for.
    if (left.current && screen !== wait.to) setWait(undefined);
  }, [wait, screen]);
  const value = useMemo(() => ({ begin, end }), [begin, end]);
  return (
    <TaskOpeningContext.Provider value={value}>
      {children}
      {wait === undefined ? null : wait.of.within != null ? (
        createPortal(<OpeningWindow words={wait.of.words} />, wait.of.within)
      ) : (
        <OpeningWindow words={wait.of.words} />
      )}
    </TaskOpeningContext.Provider>
  );
}

/**
 * The window itself, once the wait passes 0.3 s; till then a clear cover that takes no second press.
 * Its words go into a live region there from the cover's start, outside the busy cover: one that
 * comes with its words, or one inside a busy part, is not read by every screen reader.
 */
export function OpeningWindow({
  words: said = "task.opening",
}: {
  readonly words?: WaitWords | undefined;
}) {
  const { words } = useLanguage();
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <span className="nt-hidden-label" role="status">
        {long ? words.text(said) : null}
      </span>
      <div className={long ? "nt-opening nt-opening-shown" : "nt-opening"} aria-busy="true">
        {long ? (
          <div className="nt-opening-card" aria-hidden="true">
            <span className="nt-opening-mark" aria-hidden="true">
              <span className="nt-opening-orbit">
                <span className="nt-opening-dot" />
                <span className="nt-opening-dot" />
                <span className="nt-opening-dot" />
              </span>
              <span className="nt-opening-halo">
                <span className="nt-opening-spark">
                  <Spark />
                </span>
              </span>
            </span>
            <span className="nt-opening-words">{words.text(said)}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}
