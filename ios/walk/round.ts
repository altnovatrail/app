// The legs of a walk one after another, and what the walk came to by them. A leg that was not walked
// fails the walk as one that failed does: a list green but for what nobody looked at says nothing.
import type { Language } from "../../src/i18n/language.ts";
import type { Outcome } from "./walker.ts";

export interface Leg {
  readonly language: Language;
  readonly leg: string;
}

/** `stuck` is a hand that gave up, each press taking a minute: whose doing, the log of XCTest says. */
export type Came = "passed" | "failed" | "stuck";

export async function walkRound({
  legs,
  walk,
  stuck,
  out,
  tell,
}: {
  readonly legs: readonly Leg[];
  readonly walk: (leg: Leg) => Promise<Outcome>;
  /** Why no more presses are made, once the hand has given up. */
  readonly stuck: () => string | undefined;
  /** Whether the time is out. */
  readonly out: () => boolean;
  /** Takes the lines of the list as they come: the walk may be stopped from outside. */
  readonly tell: (...lines: string[]) => void;
}): Promise<Came> {
  let failed = false;
  for (const each of legs) {
    const name = `${each.language}/${each.leg}`;
    const why = stuck() ?? (out() ? "the time was out" : undefined);
    if (why !== undefined) {
      failed = true;
      tell(`NOT WALKED ${name}: ${why}`);
      continue;
    }
    const { steps, doubts, failed: reason } = await walk(each);
    failed ||= reason !== undefined;
    tell(
      `${reason ? "FAILED" : "passed"} ${name}, ${steps} steps${reason ? `: ${reason}` : ""}`,
      ...doubts.map((one) => `  ? ${one}`),
    );
  }
  if (stuck() !== undefined) return "stuck";
  return failed ? "failed" : "passed";
}
