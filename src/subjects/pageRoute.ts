// The address of a page over Subjects, `#/subjects/<ID>`: a module's page by the module's ID, a
// course's by the course's, as no module has a course's ID; either is an ID of content, never the
// learner's. A page opened from Subjects, or from another page over it — a grade's from its course's
// —, goes back by the browser's history, so that "back" and the page's way back leave one entry; one
// opened by its address, as after a reload, takes Subjects' place instead.
// A module's license, opened from its page, goes back to it in the same way. Connect of a grade
// chosen on Home is kept here too, in memory: the address names no more than Subjects.
import { formatHash, parseHash } from "../app/hash.ts";
import { HOME, MODULE_LICENSE, navigate, type Route, redirect, SUBJECTS } from "../app/router.ts";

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

function open(route: Route): void {
  opened.push({ from: here(), at: formatHash(route) });
  navigate(route);
}

/** Opens the page of a module or a course from the screen shown. */
export function openModulePage(moduleId: string): void {
  open(modulePageRoute(moduleId));
}

/** Opens the license of a version from its module's page. */
export function openLicense(digest: string): void {
  open({ screen: MODULE_LICENSE.screen, parts: [digest] });
}

let asked: string | undefined;

/** Subjects left with its Connect not reached: the next opening of Subjects is not for it. */
function leftSubjects(): void {
  if (parseHash(window.location.hash).screen === SUBJECTS.screen) return;
  asked = undefined;
  window.removeEventListener("hashchange", leftSubjects);
}

/** Goes to Subjects, to Connect of this module: a grade not connected, from its row on Home. */
export function openConnect(moduleId: string): void {
  asked = moduleId;
  navigate(SUBJECTS);
  window.addEventListener("hashchange", leftSubjects);
}

/** The module whose Connect Subjects was opened for, once. */
export function connectAsked(): string | undefined {
  const moduleId = asked;
  asked = undefined;
  return moduleId;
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

/** Goes back to where what is shown was opened from; false when it was opened by its address. */
function back(): boolean {
  const last = opened.pop();
  if (last !== undefined && last.at === here()) {
    window.history.back();
    return true;
  }
  opened = [];
  return false;
}

/** Goes back from a page: to the page or Subjects it was opened from, else to Subjects. */
export function closeModulePage(): void {
  if (!back()) redirect(SUBJECTS);
}

/** Closes a license: to the module's page it was opened from, else Home. */
export function closeLicense(): void {
  if (!back()) navigate(HOME);
}
