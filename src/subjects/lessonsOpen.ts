// Whether the lessons are open on a module's card on Home. A lesson stands on a widget of a
// module, whose bundle only the widgets' domain serves, so a build opens them where it has one: the
// development server and the stand, which serve the bundles themselves. A release's build has no
// widgets' domain until infra serves one and the deployment names it, and shows the lesson's tile
// grey under "Soon".
import { widgetsOrigin } from "../lesson/interactive/widget.ts";

/** Whether the lessons are open in every build, the widgets' domain or not. */
export const LESSONS_OPEN = false;

/** Whether the lesson's tile is open: in every build once the lessons are, or where widgets are served. */
export function lessonsOpen(origin: string | undefined = widgetsOrigin()): boolean {
  return LESSONS_OPEN || origin !== undefined;
}
