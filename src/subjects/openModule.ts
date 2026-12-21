// The module of the attempt open outside a lesson, by which Solve on its card on Home goes on with
// it: the module's ID from its package's manifest, by `GetOpenAttempt`, which only reads, with the
// local IDs of the task's primary skills, by which Solve goes on only with a task of the card's
// task skill. A task from paper, which that call refuses, since only the device that holds its
// page goes on with it, has none, nor has an attempt api says is closed or does not know, nor one
// whose package has no manifest this build can read; a call that did not answer is a failure, the
// module unknown. No DOM.
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { Code, ConnectError } from "@connectrpc/connect";
import type { Api } from "../api/client.ts";
import { parseFailure } from "../api/failure.ts";
import type { OpenViews } from "../packages/views.ts";

/** The module of an attempt open, and the local IDs of its task's primary skills. */
export interface OpenModule {
  readonly moduleId: string;
  readonly skillIds: readonly string[];
}

/**
 * The module of the attempt open; fails as `GetOpenAttempt` and the manifest's read do, but for
 * their answers that there is no module to go on with.
 */
export async function openModuleOf(
  api: Api,
  views: OpenViews,
  profileId: string,
  attemptId: string,
): Promise<OpenModule | undefined> {
  let attempt: Awaited<ReturnType<Api["learning"]["getOpenAttempt"]>>["attempt"];
  try {
    attempt = (
      await api.learning.getOpenAttempt({ profileId, attemptId, screenLanguage: views.language })
    ).attempt;
  } catch (reason) {
    if (reason instanceof ConnectError && reason.code === Code.InvalidArgument) return undefined;
    if (openNoMore(reason)) return undefined;
    throw reason;
  }
  const start = attempt?.start;
  if (start === undefined || start.task === undefined) {
    throw new Error("api: an open attempt without its start");
  }
  const manifest = await views.get(start.packageDigest, "manifest").catch((reason: unknown) => {
    // A manifest api refuses, or one this build cannot read, is no module the task screen opens
    // either: there is no work here to go on with.
    if (["refused", "stale", "invalid"].includes(parseFailure(reason).kind)) return undefined;
    throw reason;
  });
  const moduleId = manifest?.view.id;
  return moduleId === undefined ? undefined : { moduleId, skillIds: start.skillIds ?? [] };
}

/**
 * Whether a failure of `GetOpenAttempt` is api's word that the attempt is open no more — closed, or
 * not known —, so that no work of it is lost; any other failure leaves that unknown.
 */
export function openNoMore(reason: unknown): boolean {
  const failure = parseFailure(reason);
  return (
    failure.kind === "refused" &&
    (failure.cause === Cause.ATTEMPT_CLOSED || failure.cause === Cause.NOT_FOUND)
  );
}

/**
 * Whether Solve on a module goes on with the attempt open: one of that module, while the tutor
 * chooses its skill or the task trains the task skill, by the skill's full ID. An attempt whose
 * skills api did not name goes on, rather than lose its work to a guess.
 */
export function goesOn(
  open: OpenModule | undefined,
  moduleId: string,
  taskSkill?: string,
): boolean {
  if (open === undefined || open.moduleId !== moduleId) return false;
  if (taskSkill === undefined || open.skillIds.length === 0) return true;
  return open.skillIds.some((local) => taskSkill === `${moduleId}/skill/${local}`);
}
