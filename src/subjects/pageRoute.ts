// The address of a module page, `#/subjects/<module ID>`, over Subjects: the module's ID is an ID of
// content, never the learner's. The page opened from Subjects goes back by the browser's history,
// so that "back" and "‹ Subjects" leave one entry; one opened by its address, as after a reload,
// takes Subjects' place instead.
import { formatHash, parseHash } from "../app/hash.ts";
import { navigate, type Route, redirect, SUBJECTS } from "../app/router.ts";

/** The route of a module's page. */
export function modulePageRoute(moduleId: string): Route {
  return { screen: SUBJECTS.screen, parts: [moduleId] };
}

/** The hash a module page was opened from in this tab, while it stands. */
let openedFrom: string | undefined;

/** Opens a module's page from the screen shown. */
export function openModulePage(moduleId: string): void {
  openedFrom = formatHash(parseHash(window.location.hash));
  navigate(modulePageRoute(moduleId));
}

/** The page is gone, by whatever way: a page opened later by its address goes back to no screen. */
export function forgetOpener(): void {
  openedFrom = undefined;
}

/** Goes back from a module's page to Subjects. */
export function closeModulePage(): void {
  const from = openedFrom;
  openedFrom = undefined;
  if (from === formatHash(SUBJECTS)) window.history.back();
  else redirect(SUBJECTS);
}
