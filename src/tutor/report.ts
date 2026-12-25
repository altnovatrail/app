// What a report of a problem names: with the tutor's words, which reply of the
// tutor they came by and beside a rung its number, and the words as the screen shows them; with a
// task, no words at all; and one word of the closed set, each of the two its own kinds, and the
// person's text. Of an attempt it names the attempt, of the portrait's letter, which is of none,
// whose action it is, and of a task both. No DOM.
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

/** The six kinds of a problem with the tutor's words, in the form's order, each with its word's key. */
export const KINDS = [
  [ProblemKind.WRONG, "report.kind-wrong"],
  [ProblemKind.UNCLEAR, "report.kind-unclear"],
  [ProblemKind.NOT_FOR_AGE, "report.kind-not-for-age"],
  [ProblemKind.HARMFUL, "report.kind-harmful"],
  [ProblemKind.PERSONAL, "report.kind-personal"],
  [ProblemKind.OTHER, "report.kind-other"],
] as const;

/**
 * The five kinds of a problem with a task, in the form's order: its verdict first, which the tutor's
 * words have none of, and nothing harmful or personal, which only words a model gave may be.
 */
export const TASK_KINDS = [
  [ProblemKind.WRONG_VERDICT, "report.task-kind-verdict"],
  [ProblemKind.WRONG, "report.task-kind-wrong"],
  [ProblemKind.UNCLEAR, "report.task-kind-unclear"],
  [ProblemKind.NOT_FOR_AGE, "report.kind-not-for-age"],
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
 * attempt beside an attempt's words and its task, the action beside the letter's and a task.
 */
export function reportRequest(fields: {
  readonly profileId: string;
  /** The attempt whose words they are; none beside the portrait's letter. */
  readonly attemptId?: string | undefined;
  /** Whose action the report is, beside the letter and a task; none beside an attempt's words. */
  readonly action?: Action | undefined;
  readonly key: string;
  /** The words it is about; none, and it is about the task. */
  readonly said?: Said | undefined;
  readonly kind: ProblemKind;
  readonly text: string;
}): MessageInitShape<typeof ReportProblemRequestSchema> {
  const { said } = fields;
  return {
    profileId: fields.profileId,
    ...(fields.attemptId === undefined ? {} : { attemptId: fields.attemptId }),
    ...(fields.action === undefined ? {} : { action: fields.action }),
    idempotencyKey: fields.key,
    reply: said?.reply ?? TutorReply.TASK,
    ...(said?.reply === TutorReply.RUNG || said?.reply === TutorReply.EXPLAINED_DIFFERENTLY
      ? { rung: said.rung }
      : {}),
    ...(said === undefined ? {} : { words: said.text }),
    kind: fields.kind,
    text: fields.text.trim(),
  };
}
