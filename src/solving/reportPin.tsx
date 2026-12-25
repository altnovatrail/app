// What stands before a report in the profile of a learner under 18 — "Report a problem" beside the
// tutor's words, "Report this task" on a task: the grown-ups' PIN, asked as grown-up mode's is and
// saying what it opens, since only an adult reports. The flag of a task is in a child's sight all the
// while, so there it first tells the child to call a grown-up, and reads that aloud. An adult
// learner needs none.

import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { ReportProblemProps } from "../tutor/ReportProblem.tsx";
import { GrownPin } from "./GrownPin.tsx";

/** The `pin` of `ReportProblem` for a learner who is an adult or not, before a task's with `task`. */
export function useReportPin(adult: boolean, task = false): ReportProblemProps["pin"] {
  const { words } = useLanguage();
  if (adult) return undefined;
  const of = {
    title: words.text("adults.title"),
    ...(task
      ? { call: words.text("report.task-call"), line: words.text("learner.pin") }
      : { line: words.text("report.pin-line") }),
  };
  return (ask) => <GrownPin of={of} {...ask} />;
}
