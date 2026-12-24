// What a call of AI in an answer came to when it gave no reading or no words: the outcome's
// cause, and beside it when the next family day begins, which limit of the own key ran out or when
// the checks of own keys open again. An outcome the build does not know is a failure of AI. No DOM.
import {
  Cause,
  type Outcome,
  type OwnKeyLimit,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { aiFields } from "./keys.ts";

/** The causes an outcome may have (the comment of `Outcome`). */
const OUTCOMES: ReadonlySet<Cause> = new Set([
  Cause.AI_FAILURE,
  Cause.QUOTA,
  Cause.PLATFORM_LIMIT,
  Cause.NOT_ADMITTED,
  Cause.LIMIT_REACHED,
  Cause.KEY_REFUSED,
  Cause.KEY_CHECKS_EXHAUSTED,
  Cause.NO_OTHER_WORDS,
  Cause.NO_KEY,
]);

export interface ReadOutcome {
  readonly cause: Cause;
  /** Beside the quota: when the next family day begins. */
  readonly nextFamilyDay?: Date;
  /** Beside the limit of the own key: which limit ran out. */
  readonly ownKeyLimit?: OwnKeyLimit;
  /** Beside the checks of own keys exhausted: when the next call on one may go. */
  readonly nextKeyCheck?: Date;
  /** Beside a key refused: it was the platform's, as the call went with no own key. */
  readonly platform?: true;
}

/** The causes that close AI beyond the call: platform AI's quota and limit, the own key's. */
const CLOSING: ReadonlySet<Cause> = new Set([
  Cause.QUOTA,
  Cause.PLATFORM_LIMIT,
  Cause.LIMIT_REACHED,
  Cause.KEY_REFUSED,
  Cause.KEY_CHECKS_EXHAUSTED,
]);

/**
 * An own key gave no words, and spent nothing of the rung: the learner may ask again, as they may once
 * the platform's key was refused, for which api keeps the rung open alike.
 */
const OWN_KEY: ReadonlySet<Cause> = new Set([
  Cause.LIMIT_REACHED,
  Cause.KEY_REFUSED,
  Cause.KEY_CHECKS_EXHAUSTED,
]);

/** Whether the learner's own key gave no words: its limit, its refusal, or its checks exhausted. */
export function keyClosed(outcome: ReadOutcome | undefined): boolean {
  return outcome !== undefined && OWN_KEY.has(outcome.cause);
}

/**
 * Whether an outcome tells that the learner's AI is closed beyond this call — the quota of platform
 * AI for the family day is spent, or its provider's limit ran out; the own key's limit ran out, its
 * provider refused it, or it was refused and checked too many times —, which the screen says beside
 * words that came without AI, too: the fallback text of a rung, or no words after a correct answer.
 * A failure of AI is a moment's, and "not admitted" the standing state of a deployment that admits
 * no words yet: beside every fallback text and every correct answer, its line would say nothing new.
 */
export function closesAI(outcome: ReadOutcome | undefined): outcome is ReadOutcome {
  return outcome !== undefined && CLOSING.has(outcome.cause);
}

/**
 * The outcome of an answer, read; `undefined` when the call of AI gave what it was for. `sent`: the
 * fields the call was sent with, by which a key refused is the learner's own or the platform's — api
 * names one cause for both.
 */
export function outcomeOf(
  outcome: Outcome | undefined,
  sent?: ReturnType<typeof aiFields>,
): ReadOutcome | undefined {
  if (outcome === undefined) return undefined;
  const platform = outcome.cause === Cause.KEY_REFUSED && sent !== undefined && !("ownKey" in sent);
  return {
    cause: OUTCOMES.has(outcome.cause) ? outcome.cause : Cause.AI_FAILURE,
    ...(platform ? { platform } : {}),
    ...(outcome.nextFamilyDay === undefined
      ? {}
      : { nextFamilyDay: timestampDate(outcome.nextFamilyDay) }),
    ...(outcome.ownKeyLimit === undefined ? {} : { ownKeyLimit: outcome.ownKeyLimit }),
    ...(outcome.nextKeyCheck === undefined
      ? {}
      : { nextKeyCheck: timestampDate(outcome.nextKeyCheck) }),
  };
}
