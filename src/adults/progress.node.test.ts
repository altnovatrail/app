// The page Tasks and mistakes without a DOM: how each attempt came out and why it was given in words,
// each code of the contract having its own, the days, and the modules by their names; and that no
// other file of the app reads or words the reason code of a choice, which the adult alone sees.

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { CloseReason, ReasonCode } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { AttemptRecordSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import { daysOf, dayTitle, howText, moduleOf, whyText } from "./progress.ts";

/** Every file of the app's code under src/, with its path from src/, tests and helpers aside. */
async function sources(): Promise<{ path: string; text: string }[]> {
  const root = join(import.meta.dirname, "..");
  const found: { path: string; text: string }[] = [];
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) {
      continue;
    }
    const path = join(entry.parentPath, entry.name).slice(root.length + 1);
    if (path.startsWith("test/")) continue;
    found.push({ path, text: await readFile(join(root, path), "utf8") });
  }
  return found;
}

const at = (iso: string) => timestampFromDate(new Date(iso));

/** An attempt chosen by the engine, with a reason. */
const chosen = (reasonCode: ReasonCode) =>
  create(AttemptRecordSchema, { chosenAt: at("2026-12-23T10:00:00Z"), reasonCode });

const codes = <T extends number>(of: Record<string, string | number>) =>
  Object.values(of).filter((code): code is T => typeof code === "number" && code !== 0);

describe("the reason code of a choice", () => {
  it("is read and worded by the page Tasks and mistakes alone", async () => {
    const files = await sources();
    expect(files.length).toBeGreaterThan(50);
    const reading = files
      .filter((file) =>
        /getProgress\b|\breasonCode\b|\bReasonCode\b|"progress\.why-/.test(file.text),
      )
      .map((file) => file.path)
      .filter((path) => !path.startsWith("i18n/"));
    expect(reading).toEqual(["adults/progress.ts"]);
  });

  it.each(["en", "ru"] as const)("has words of its own for each code in %s", (language) => {
    const words = WORDS[language];
    const said = codes<ReasonCode>(ReasonCode as never).map((code) => whyText(chosen(code), words));
    expect(new Set(said).size).toBe(11);
    expect(said.join()).not.toContain(words.text("common.unknown"));
    expect(whyText(chosen(99 as ReasonCode), words)).toContain(words.text("common.unknown"));
  });

  it("says that a task with no choice was begun again", () => {
    expect(whyText(create(AttemptRecordSchema, {}), WORDS.en)).toBe("Why: begun again");
    expect(whyText(chosen(ReasonCode.TO_GOAL), WORDS.ru)).toBe("Почему: к цели");
  });
});

describe("how an attempt came out", () => {
  const how = (closeReason: CloseReason, wrongAnswers = 0, language: "en" | "ru" = "en") =>
    howText(create(AttemptRecordSchema, { closeReason, wrongAnswers }), WORDS[language]);

  it("counts the mistakes, of one not solved too", () => {
    expect(how(CloseReason.CORRECT)).toBe("solved at once");
    expect(how(CloseReason.CORRECT, 1)).toBe("solved, 1 mistake");
    expect(how(CloseReason.CORRECT, 5, "ru")).toBe("решена, 5 ошибок");
    expect(how(CloseReason.UNSPECIFIED)).toBe("being solved now");
    expect(how(CloseReason.LEFT, 2)).toBe("left, 2 mistakes");
    expect(how(CloseReason.ANSWERS_USED_UP, 3)).toBe("the answers ran out, 3 mistakes");
  });

  it("says of a task stopped that it doesn't count, open then or solved before, with no mistakes", () => {
    const stopped = "the task was stopped: it doesn't count";
    expect(how(CloseReason.TASK_STOPPED, 2)).toBe(stopped);
    const solved = create(AttemptRecordSchema, {
      closeReason: CloseReason.CORRECT,
      wrongAnswers: 2,
      taskStopped: true,
    });
    expect(howText(solved, WORDS.en)).toBe(stopped);
    expect(howText(solved, WORDS.ru)).toBe("задачу убрали: она не считается");
  });

  it("calls an end it does not know over", () => {
    expect(how(99 as CloseReason)).toBe("over");
  });
});

describe("the days", () => {
  it("hold the attempts of a day in the order they came, each with its place among all", () => {
    const records = [
      new Date(2026, 11, 23, 16, 20),
      new Date(2026, 11, 23, 0, 5),
      new Date(2026, 11, 2, 17, 31),
      new Date(2025, 11, 2, 9, 0),
    ].map((begun) => create(AttemptRecordSchema, { begunAt: timestampFromDate(begun) }));
    const days = daysOf(records);
    expect(days.map((day) => day.attempts.map(({ index }) => index))).toEqual([[0, 1], [2], [3]]);
    const now = new Date(2026, 11, 23, 18, 0);
    expect(days.map((day) => dayTitle(day.at, WORDS.en, now))).toEqual([
      "Today",
      "December 2",
      "December 2, 2025",
    ]);
    expect(dayTitle(days[1]?.at ?? now, WORDS.ru, now)).toBe("2 декабря");
  });
});

it("reads the module of a full ID, and none of anything else", () => {
  expect(moduleOf("example/number-puzzles/task/gaps-3")).toBe("example/number-puzzles");
  expect(moduleOf("example/number-puzzles")).toBeUndefined();
  expect(moduleOf("example//task/gaps-3")).toBeUndefined();
});
