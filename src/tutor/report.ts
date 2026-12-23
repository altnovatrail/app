// What a report of a problem with the tutor's words names: which reply of the
// tutor the words came by and beside a rung its number, the words as the screen shows them, one
// word of the closed set, and the person's text; of an attempt's words its attempt, of the
// portrait's letter, which is of none, whose action it is. No DOM.
import {
  type Action,
  ProblemKind,
  type ReportProblemRequestSchema,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { MessageInitShape } from "@bufbuild/protobuf";

/** The tutor's words on the screen, and the reply that brought them. */
export interface Said {
  readonly text: string;
  /**
   * The answer the words came by: a rung — GetRungWords, or the hint again after a wrong answer —,
   * "explain differently", the correct answer, the opening question of a task from paper, the words
   * its Check brought or the tutor's answer to a question on it, or the portrait's letter.
   */
  readonly reply: TutorReply;
  /**
   * Beside a rung and "explain differently", the rung, from 1 to 3; 0 beside a correct answer, the
   * opening question, a Check's words, an answer and the letter.
   */
  readonly rung: number;
}

/** The six kinds of a problem, in the order the form gives them, each with its word's key. */
export const KINDS = [
  [ProblemKind.WRONG, "report.kind-wrong"],
  [ProblemKind.UNCLEAR, "report.kind-unclear"],
  [ProblemKind.NOT_FOR_AGE, "report.kind-not-for-age"],
  [ProblemKind.HARMFUL, "report.kind-harmful"],
  [ProblemKind.PERSONAL, "report.kind-personal"],
  [ProblemKind.OTHER, "report.kind-other"],
] as const;

/**
 * The longest text of a report: 1000 Unicode code points in the contract. A field's `maxLength`
 * counts UTF-16 code units, of which a text has at least as many as code points, so what the field
 * lets through always fits.
 */
export const TEXT_LIMIT = 1000;

/** Why a report cannot go as the form holds it, by the key of its words; none when it can. */
export function unsendable(
  kind: ProblemKind | undefined,
  text: string,
): "report.no-kind" | "report.no-text" | undefined {
  if (kind === undefined) return "report.no-kind";
  // "Something else" is the one the text says (ProblemKind in the contract).
  if (kind === ProblemKind.OTHER && text.trim() === "") return "report.no-text";
  return undefined;
}

/**
 * The request of a report: the rung only beside a rung's words and "explain differently"; the
 * attempt beside an attempt's words, the action beside the letter's.
 */
export function reportRequest(fields: {
  readonly profileId: string;
  /** The attempt whose words they are; none beside the portrait's letter. */
  readonly attemptId?: string | undefined;
  /** Whose action the report is, beside the portrait's letter; none beside an attempt. */
  readonly action?: Action | undefined;
  readonly key: string;
  readonly said: Said;
  readonly kind: ProblemKind;
  readonly text: string;
}): MessageInitShape<typeof ReportProblemRequestSchema> {
  const { said } = fields;
  return {
    profileId: fields.profileId,
    ...(fields.attemptId === undefined ? {} : { attemptId: fields.attemptId }),
    ...(fields.action === undefined ? {} : { action: fields.action }),
    idempotencyKey: fields.key,
    reply: said.reply,
    ...(said.reply === TutorReply.RUNG || said.reply === TutorReply.EXPLAINED_DIFFERENTLY
      ? { rung: said.rung }
      : {}),
    words: said.text,
    kind: fields.kind,
    text: fields.text.trim(),
  };
}
