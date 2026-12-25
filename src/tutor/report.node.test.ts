import {
  Action,
  ProblemKind,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { describe, expect, it } from "vitest";
import { KINDS, reportRequest, type Said, TASK_KINDS, unsendable } from "./report.ts";

const RUNG: Said = { text: "Count the gaps.", reply: TutorReply.RUNG, rung: 2 };

describe("a report of a problem", () => {
  it("offers each kind of the contract, once a list: a wrong verdict of a task alone, the harmful and the personal of words alone", () => {
    const named = Object.values(ProblemKind).filter(
      (value): value is ProblemKind =>
        typeof value === "number" && value !== ProblemKind.UNSPECIFIED,
    );
    const words = KINDS.map(([kind]) => kind);
    const task = TASK_KINDS.map(([kind]) => kind);
    expect([...new Set([...words, ...task])].sort()).toEqual(named.sort());
    expect(new Set(KINDS.map(([, word]) => word)).size).toBe(6);
    expect(new Set(TASK_KINDS.map(([, word]) => word)).size).toBe(5);
    expect(words).not.toContain(ProblemKind.WRONG_VERDICT);
    expect(task[0]).toBe(ProblemKind.WRONG_VERDICT);
    expect(task).not.toContain(ProblemKind.HARMFUL);
    expect(task).not.toContain(ProblemKind.PERSONAL);
  });

  it("goes with a kind, and Something else with a text", () => {
    expect(unsendable(undefined, "text")).toBe("report.no-kind");
    expect(unsendable(ProblemKind.OTHER, "  ")).toBe("report.no-text");
    expect(unsendable(ProblemKind.OTHER, "In another language")).toBeUndefined();
    expect(unsendable(ProblemKind.WRONG, "")).toBeUndefined();
  });

  it("names the rung beside a rung's words and Explain differently, and none beside a correct answer", () => {
    const fields = { profileId: "p1", attemptId: "a1", key: "k1", kind: ProblemKind.WRONG };
    expect(reportRequest({ ...fields, said: RUNG, text: "  Not so.\n" })).toEqual({
      profileId: "p1",
      attemptId: "a1",
      idempotencyKey: "k1",
      reply: TutorReply.RUNG,
      rung: 2,
      words: "Count the gaps.",
      kind: ProblemKind.WRONG,
      text: "Not so.",
    });
    const explained = { ...RUNG, reply: TutorReply.EXPLAINED_DIFFERENTLY };
    expect(reportRequest({ ...fields, said: explained, text: "" }).rung).toBe(2);
    const correct = { text: "Well done.", reply: TutorReply.CORRECT_ANSWER, rung: 0 };
    expect(reportRequest({ ...fields, said: correct, text: "" })).not.toHaveProperty("rung");
    const opening = { text: "What is known here?", reply: TutorReply.OPENING, rung: 0 };
    expect(reportRequest({ ...fields, said: opening, text: "" })).not.toHaveProperty("rung");
  });

  it("names of a task its attempt and whose action it is, with no words and no rung", () => {
    expect(
      reportRequest({
        profileId: "p1",
        attemptId: "a1",
        action: Action.ADULT,
        key: "k1",
        kind: ProblemKind.WRONG_VERDICT,
        text: " 12 is right too. ",
      }),
    ).toEqual({
      profileId: "p1",
      attemptId: "a1",
      action: Action.ADULT,
      idempotencyKey: "k1",
      reply: TutorReply.TASK,
      kind: ProblemKind.WRONG_VERDICT,
      text: "12 is right too.",
    });
  });

  it("names no attempt and no rung beside the portrait's letter, and whose action it is", () => {
    const letter = { text: "Logic is going best.", reply: TutorReply.PORTRAIT_LETTER, rung: 0 };
    expect(
      reportRequest({
        profileId: "p1",
        action: Action.LEARNING,
        key: "k1",
        said: letter,
        kind: ProblemKind.WRONG,
        text: "",
      }),
    ).toEqual({
      profileId: "p1",
      action: Action.LEARNING,
      idempotencyKey: "k1",
      reply: TutorReply.PORTRAIT_LETTER,
      words: "Logic is going best.",
      kind: ProblemKind.WRONG,
      text: "",
    });
  });
});
