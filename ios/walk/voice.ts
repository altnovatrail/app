// The voice of a simulator, tried before the walk. The first word said on one just made may take the
// system minutes; whether it does, and for how long, is told, and the legs begin after it.
import type { Door } from "./walker.ts";

/** What the trial may take in all, ms. */
const LIMIT = 5 * 60_000;

/** What XCTest says of a word said by the system's synthesis, ms from its beginning. */
interface Said {
  /** How many voices the system has, and when it had listed them. */
  readonly voices: number;
  readonly listed: number;
  /** When the call to speak came back, the word was heard to begin and to end. */
  readonly returned: number;
  readonly began?: number;
  readonly ended?: number;
}

export async function warmUp(
  door: Door,
  languages: readonly string[],
  tell: (line: string) => void,
): Promise<void> {
  const end = Date.now() + LIMIT;
  const s = (ms: number | undefined) =>
    ms === undefined ? "never" : `${(ms / 1000).toFixed(1)} s`;
  for (const language of languages) {
    const seconds = Math.round((end - Date.now()) / 1000);
    let line = "no time was left to try it";
    let well = false;
    if (seconds > 0) {
      try {
        const said = await door.ask<Said>("speak", { language, seconds }, (seconds + 60) * 1000);
        well = said.ended !== undefined;
        line = `${said.voices} voices after ${s(said.listed)}, speak() back after ${s(said.returned)}, the word began after ${s(said.began)}, ended after ${s(said.ended)}`;
      } catch (reason) {
        line = String(reason);
      }
    }
    line = `${well ? "" : "  ? "}the voice before the walk, ${language}: ${line}`;
    console.log(`${new Date().toISOString().slice(11, 19)} ${line}`);
    tell(line);
  }
}
