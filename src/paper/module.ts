// A module solved on the sheet: its route, `#/paper/module/<module>` by the module's ID, an ID of
// content, and after it the place of the task to open at, and the page `BeginPaperAttempts` begins of it — a task for each open view the answer
// gives, in its order, each a row of a page with no photo, its picture the statement's text drawn.
import type { BeginPaperAttemptsResponse } from "@altnovatrail/contracts/novatrail/api/v1/paper_pb.js";
import { PAPER, type Route } from "../app/hash.ts";
import type { Frame } from "./frame.ts";
import type { BegunTask, ModulePage } from "./PaperContext.tsx";
import type { PageTask } from "./page.ts";
import { statementPicture, statementText } from "./statement.ts";

/**
 * The route of a module solved on the sheet, which `PaperScreen` begins and shows, and the task it
 * opens at by its place on the page, from 1; the first without one.
 */
export function paperModuleRoute(moduleId: string, task?: number): Route {
  const at = task === undefined ? [] : [String(task)];
  return { screen: PAPER.screen, parts: ["module", moduleId, ...at] };
}

/** The place, from 1, of the task a module's route opens at; none where it names none. */
export function moduleTaskOfRoute(route: Route): number | undefined {
  const at = moduleOfRoute(route) === undefined ? Number.NaN : Number(route.parts[2]);
  return Number.isInteger(at) && at > 0 ? at : undefined;
}

/** The module a route of `#/paper` names, or none: the camera's and a page's route names none. */
export function moduleOfRoute(route: Route): string | undefined {
  return route.screen === PAPER.screen && route.parts[0] === "module" && route.parts[1] !== ""
    ? route.parts[1]
    : undefined;
}

/**
 * The frame of the n-th task, from 0: rows one under another, so that the tasks are named and
 * listed in the order the module gave them, as a page's are by their places on it.
 */
export function rowFrame(n: number): Frame {
  return { ymin: n * 50, xmin: 0, ymax: n * 50 + 40, xmax: 1000 };
}

/** The page of the module the answer began, its tasks with their pictures. */
export async function modulePageOf(
  answer: BeginPaperAttemptsResponse,
  pageId: string,
  moduleId: string,
): Promise<{ readonly page: ModulePage; readonly begun: readonly BegunTask[] }> {
  const { attemptIds, tasks: views } = answer;
  if (views.length === 0 || attemptIds.length !== views.length)
    throw new Error("api began another number of tasks than it gave");
  const pictures: Blob[] = [];
  for (const view of views) {
    pictures.push(await statementPicture(statementText(view.json)));
    // Each is encoded at once, so the page has a turn between two: its skeleton moves, and it hears
    // Close, however many the tasks.
    await new Promise((resolve) => setTimeout(resolve));
  }
  const tasks: PageTask[] = views.map((_, n) => ({
    id: `module-${n + 1}`,
    frame: rowFrame(n),
    drawn: false,
    picked: true,
  }));
  const begun = tasks.map(
    (task, n): BegunTask => ({
      attemptId: attemptIds[n] as string,
      taskId: task.id,
      frame: task.frame,
      drawn: false,
      crop: pictures[n] as Blob,
      history: [],
    }),
  );
  return { page: { pageId, moduleId, tasks }, begun };
}
