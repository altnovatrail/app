// The wait between Solve, or Next task on a task solved, and the task on its sheet (the mockup's
// `task-opening`): the engine choosing the task, the attempt beginning and the task screen reading
// it may take seconds, and the button pressed must show at once that something is on its way. A
// window over the screen, dimmed under it, holds the spark of the name pulsing in its halo, three
// dots going round it, and "Getting the task ready…". It is the sign of an action under way, which
// says what is being done, not a load of a layout known: the task screen under it keeps its own
// skeleton. It comes once the wait passes 0.3 s, so that a quick opening shows no flicker, and goes
// as the task's sheet is drawn, as the route leaves for any screen but the task's, or as the press
// comes to nothing or fails. Under "Reduce motion" the spark and the dots stand still.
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
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { Spark } from "./Brand.tsx";
import { TASK, useRoute } from "./router.ts";
import { WAIT_MS } from "./Waiting.tsx";

export interface TaskOpening {
  /** Solve pressed: the window comes once the wait passes 0.3 s. */
  readonly begin: () => void;
  /** The task is drawn, or nothing comes: the window goes. */
  readonly end: () => void;
}

const NONE: TaskOpening = { begin: () => {}, end: () => {} };
const TaskOpeningContext = createContext<TaskOpening>(NONE);

/** The wait for a task, from Solve to its sheet; nothing outside a provider. */
export function useTaskOpening(): TaskOpening {
  return useContext(TaskOpeningContext);
}

export function TaskOpeningProvider({ children }: { readonly children: ReactNode }) {
  const { screen } = useRoute();
  // The screen Solve was pressed on, while the wait lasts; and whether the route has left it.
  const [from, setFrom] = useState<string | undefined>(undefined);
  const left = useRef(false);
  const begin = useCallback(() => {
    left.current = false;
    setFrom(screen);
  }, [screen]);
  const end = useCallback(() => setFrom(undefined), []);
  useEffect(() => {
    if (from === undefined) return;
    if (screen !== from) left.current = true;
    // Gone on to a screen other than the task's, or sent back from it: nothing to wait for here.
    if (left.current && screen !== TASK.screen) setFrom(undefined);
  }, [from, screen]);
  const value = useMemo(() => ({ begin, end }), [begin, end]);
  return (
    <TaskOpeningContext.Provider value={value}>
      {children}
      {from === undefined ? null : <OpeningWindow />}
    </TaskOpeningContext.Provider>
  );
}

/** The window itself, once the wait passes 0.3 s; till then a clear cover that takes no second press. */
function OpeningWindow() {
  const { words } = useLanguage();
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={long ? "nt-opening nt-opening-shown" : "nt-opening"} aria-busy="true">
      {long ? (
        <div className="nt-opening-card" role="status">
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
          <span className="nt-opening-words">{words.text("task.opening")}</span>
        </div>
      ) : null}
    </div>
  );
}
