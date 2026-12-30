// The walk on a simulator of a GitHub machine, beside `xcodebuild`, which runs the hand: testWalk of
// App/AppUITests/ShellTests.swift comes to /walk/hand for what to press. api's answers are the
// recorded ones. The app is the built one, with signin.js and page.js laid into its page, and trusts
// the certificate because its root is laid into the simulator:
//   node ios/walk/machine.ts <folder of the certificate> <folder of the pictures> <languages> <minutes>
// Once the minutes are out no leg begins, and the list at the end says which were not walked.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Language } from "../../src/i18n/language.ts";
import { machineHand } from "./hand.ts";
import { LEGS } from "./legs.ts";
import { readRecording, serve } from "./server.ts";
import { Door, Walker } from "./walker.ts";

const [certs, out, languages, minutes] = process.argv.slice(2);
if (certs === undefined || out === undefined || languages === undefined || minutes === undefined) {
  throw new Error("machine.ts <certificate> <pictures> <languages, by commas> <minutes>");
}
const until = Date.now() + Number(minutes) * 60_000;
/** On these machines what is instant elsewhere takes many times longer. */
const SLOW = 5;

const eyes = new Door("the page");
const finger = new Door("the hand");
const served = await serve({
  tls: {
    key: readFileSync(join(certs, "leaf.key")),
    cert: readFileSync(join(certs, "leaf.crt")),
  },
  origins: ["capacitor://localhost"],
  recording: readRecording(fileURLToPath(new URL("recorded.json.gz", import.meta.url))),
  doors: { eyes: eyes.come, hand: finger.come },
});
const hand = machineHand(finger);
const lines: string[] = [];
/** Written as it goes: the walk may be stopped from outside. */
const tell = (...more: readonly string[]) => {
  lines.push(...more);
  writeFileSync(join(out, "walk.txt"), `${lines.join("\n")}\n`);
};
let failed = false;

/** The legs in their order, half of the screen last of all: the app stays in it. */
const rounds = (languages.split(",") as Language[]).flatMap((language, n, all) =>
  Object.keys(LEGS)
    .filter((leg) => leg !== "half")
    .concat(n === all.length - 1 ? ["half"] : [])
    .map((leg) => ({ language, leg })),
);
const walkers = new Map<Language, Walker>();
try {
  const { phone } = await finger.ask<{ phone: boolean }>("ready", {}, 15 * 60_000);
  for (const { language, leg } of rounds) {
    if (leg === "half" && phone) continue;
    if (Date.now() > until) {
      tell(`NOT WALKED ${language}/${leg}: the time was out`);
      continue;
    }
    const walker =
      walkers.get(language) ?? new Walker({ hand, eyes, served, language, out, phone, slow: SLOW });
    walkers.set(language, walker);
    const {
      steps,
      doubts,
      failed: why,
    } = await walker.walk(leg, () => (LEGS[leg] as (typeof LEGS)[string])(walker, {}));
    failed ||= why !== undefined;
    tell(
      `${why ? "FAILED" : "passed"} ${language}/${leg}, ${steps} steps${why ? `: ${why}` : ""}`,
      ...doubts.map((one) => `  ? ${one}`),
    );
  }
  await finger.ask("end", {}, 60_000).catch(() => {});
} catch (reason) {
  failed = true;
  tell(`FAILED: ${reason instanceof Error ? reason.message : reason}`);
}
served.close();
console.log(`\n${lines.join("\n")}`);
process.exit(failed ? 1 : 0);
