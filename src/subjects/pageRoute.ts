// The address of a page over Subjects, `#/subjects/<ID>`: a module's page by the module's ID, a
// course's by the course's, as no module has a course's ID; either is an ID of content, never the
// learner's. A page opened from Subjects, or from another page over it — a grade's from its course's
// —, goes back by the browser's history, so that "back" and the page's way back leave one entry; one
// opened by its address, as after a reload, takes Subjects' place instead.
import { formatHash, parseHash } from "../app/hash.ts";
import { navigate, type Route, redirect, SUBJECTS } from "../app/router.ts";

/** The route of a module's page, or a course's. */
export function modulePageRoute(moduleId: string): Route {
  return { screen: SUBJECTS.screen, parts: [moduleId] };
}

/** A page opened in this tab: the hash it was opened from, and its own. */
interface Opened {
  readonly from: string;
  readonly at: string;
}

/** The pages opened one from another, the one standing last, while they stand. */
let opened: Opened[] = [];

function here(): string {
  return formatHash(parseHash(window.location.hash));
}

/** Opens the page of a module or a course from the screen shown. */
export function openModulePage(moduleId: string): void {
  const route = modulePageRoute(moduleId);
  opened.push({ from: here(), at: formatHash(route) });
  navigate(route);
}

/** The ID of the page the one standing was opened from, as a grade's from its course's; none else. */
export function openedFromPage(): string | undefined {
  const last = opened.at(-1);
  if (last === undefined || last.at !== here()) return undefined;
  const from = parseHash(last.from);
  return from.screen === SUBJECTS.screen ? from.parts[0] : undefined;
}

/**
 * A page is gone, by whatever way: the pages kept are those up to the one now shown, none when
 * none is shown, so that a page opened later by its address goes back to no screen.
 */
export function forgetOpener(): void {
  const at = here();
  const last = opened.map((each) => each.at).lastIndexOf(at);
  opened = opened.slice(0, last + 1);
}

/** Goes back from a page: to the page or Subjects it was opened from, else to Subjects. */
export function closeModulePage(): void {
  const last = opened.pop();
  if (last !== undefined && last.at === here()) window.history.back();
  else {
    opened = [];
    redirect(SUBJECTS);
  }
}
