// What stands before "Report a problem" beside the tutor's words in the profile of a learner under
// 18: the grown-ups' PIN, asked as grown-up mode's is and saying what it opens, since only an adult
// reports. An adult learner's own words need none.

import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { ReportProblemProps } from "../tutor/ReportProblem.tsx";
import { GrownPin } from "./GrownPin.tsx";

/** The `pin` of `ReportProblem` for a learner who is an adult or not. */
export function useReportPin(adult: boolean): ReportProblemProps["pin"] {
  const { words } = useLanguage();
  if (adult) return undefined;
  const of = { title: words.text("adults.title"), line: words.text("report.pin-line") };
  return (ask) => <GrownPin of={of} {...ask} />;
}
