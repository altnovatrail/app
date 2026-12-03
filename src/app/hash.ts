// The screens of the app live in the hash of its address: /#/<screen>/<part>/…. Any hosting
// serves the one index.html at the root, with no rule of its own, and the browser sends no fragment
// to the server, so no hosting log learns which screen a learner is on. A route names a screen and
// the IDs of content it shows, never the ID of a profile, an account, an attempt or a lesson run.

/** A screen and its parts, as the hash names them. */
export interface Route {
  readonly screen: string;
  readonly parts: readonly string[];
}

/** The screen that an empty or unknown hash shows. */
export const HOME: Route = { screen: "home", parts: [] };

/** The task screen: the attempt open, which the hash never names. */
export const TASK: Route = { screen: "task", parts: [] };

/** The lesson player: the lesson run open, which the hash never names either. */
export const LESSON: Route = { screen: "lesson", parts: [] };

/**
 * The section for adults, its first page; `#/adults/<page>` is each of its other pages, a profile's
 * among them for the profile chosen in the section, which the hash never names either.
 */
export const ADULTS: Route = { screen: "adults", parts: [] };

/**
 * The legal pages, their list first; `#/legal/<page>` is each page — a legal text by its ID, the
 * page Accessibility and the notices of third-party code. They show before signing in too.
 */
export const LEGAL: Route = { screen: "legal", parts: [] };

/**
 * The license of a module: `#/license/<digest>`, LICENSE and NOTICE of a version by the digest of
 * its package, an ID of content, opened from a module's card on Home. It shows at any step,
 * as the legal pages do; the section for adults shows the same page as one of its own.
 */
export const MODULE_LICENSE: Route = { screen: "license", parts: [] };

/**
 * The page on the AI tutor and how to use it safely, the learning material spec requires:
 * `#/tutor`, opened from Home. It shows at any step, as the license of a module does,
 * in the language of the learner's screens while a learner is chosen.
 */
export const TUTOR: Route = { screen: "tutor", parts: [] };

/**
 * Subjects, a place of the row of places: the catalog of the server, the modules
 * connected with the way to each one's map and the others with Connect.
 */
export const SUBJECTS: Route = { screen: "subjects", parts: [] };

/**
 * The skill map, the learner's second way in beside Home: `#/skill-map/<module>` is a
 * module's map, by the module's ID — an ID of content, never the learner's —, opened from Subjects;
 * `#/skill-map` alone goes to Subjects in place of itself.
 */
export const SKILL_MAP: Route = { screen: "skill-map", parts: [] };

/**
 * The cognitive map, a place of the row of places: `#/cognitive-map`, every skill of the learner
 * across the modules connected, by areas. It names no part.
 */
export const COGNITIVE_MAP: Route = { screen: "cognitive-map", parts: [] };

/**
 * The lessons of a module, a place of Home: `#/lessons/<module>`, by the module's ID — an ID of
 * content —, opened from the row of its lesson on Home; `#/lessons` alone goes Home.
 */
export const LESSONS: Route = { screen: "lessons", parts: [] };

/**
 * A task from the learner's paper: `#/paper`, the camera, the tasks found on the page
 * photographed, and the tasks begun, from memory, as the hash names no page and no attempt.
 */
export const PAPER: Route = { screen: "paper", parts: [] };

/** The screens this build knows. A hash that names another one shows the home screen. */
export const SCREENS: ReadonlySet<string> = new Set([
  HOME.screen,
  TASK.screen,
  LESSON.screen,
  ADULTS.screen,
  LEGAL.screen,
  MODULE_LICENSE.screen,
  TUTOR.screen,
  SUBJECTS.screen,
  SKILL_MAP.screen,
  COGNITIVE_MAP.screen,
  LESSONS.screen,
  PAPER.screen,
]);

/** The route a hash names: `#/screen/part`, each segment percent-encoded. */
export function parseHash(hash: string): Route {
  if (!hash.startsWith("#/")) return HOME;
  const segments = hash.slice(2).split("/");
  let decoded: string[];
  try {
    decoded = segments.map((segment) => decodeURIComponent(segment));
  } catch {
    // A malformed escape, typed in by hand or cut short.
    return HOME;
  }
  const [screen, ...parts] = decoded;
  if (screen === undefined || !SCREENS.has(screen) || parts.some((part) => part === "")) {
    return HOME;
  }
  return { screen, parts };
}

/** The hash of a route, each segment percent-encoded. */
export function formatHash(route: Route): string {
  return `#/${[route.screen, ...route.parts].map((segment) => encodeURIComponent(segment)).join("/")}`;
}
