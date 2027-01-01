// The walk on a simulator of a GitHub machine, beside `xcodebuild`, which runs the hand: testWalk of
// App/AppUITests/ShellTests.swift comes to /walk/hand for what to press. api's answers are the
// recorded ones. The app is the built one, with signin.js and page.js laid into its page, and trusts
// the certificate because its root is laid into the simulator:
//   node ios/walk/machine.ts <folder of the certificate> <folder of the pictures> <languages> <minutes>
// Once the minutes are out no leg begins, and the list at the end says which were not walked. It ends
// with 0 if every leg was walked and passed, with 3 if the hand gave up on a stuck screen, else with 1.
// SIGTERM tells it that the hand is gone: it says so in the list and ends.
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Language } from "../../src/i18n/language.ts";
import { machineHand } from "./hand.ts";
import { LEGS } from "./legs.ts";
import { type Came, walkRound } from "./round.ts";
import { readRecording, serve } from "./server.ts";
import { warmUp } from "./voice.ts";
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
/** What the app's threads do while a press waits for it, a few times a walk: a look costs the machine. */
const LOOKS = 4;
let looks = 0;
const hand = machineHand(finger, (what) => {
  looks += 1;
  console.log(`  held: the hand's "${what}" is not done after 20 s`);
  if (looks > LOOKS) return;
  const file = join(
    out,
    `sample-${new Date().toISOString().slice(11, 19).replaceAll(":", "")}.txt`,
  );
  const none = (reason: Error) => console.log(`  no look at the app's threads: ${reason.message}`);
  execFile("/usr/bin/pgrep", ["-nx", "App"], (gone, app) => {
    if (gone) return none(gone);
    execFile("/usr/bin/sample", [app.trim(), "3", "-file", file], (reason) => {
      if (reason) none(reason);
    });
  });
});
const lines: string[] = [];
/** Written as it goes: the walk may be stopped from outside. */
const tell = (...more: string[]) => {
  lines.push(...more);
  writeFileSync(join(out, "walk.txt"), `${lines.join("\n")}\n`);
};
let came: Came = "failed";
const end = (): never => {
  console.log(`\n${lines.join("\n")}`);
  process.exit({ passed: 0, failed: 1, stuck: 3 }[came]);
};
process.once("SIGTERM", () => {
  came = "failed";
  tell(
    "FAILED: the hand is gone, XCTest's test over before the walk: no leg after these was walked",
  );
  end();
});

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
  await warmUp(finger, languages.split(","), tell);
  came = await walkRound({
    legs: rounds.filter(({ leg }) => leg !== "half" || !phone),
    walk({ language, leg }) {
      const walker =
        walkers.get(language) ??
        new Walker({ hand, eyes, served, language, out, phone, slow: SLOW, until });
      walkers.set(language, walker);
      return walker.walk(leg, () => (LEGS[leg] as (typeof LEGS)[string])(walker, {}));
    },
    stuck: () => hand.stuck,
    out: () => Date.now() > until,
    tell,
  });
  // The hand takes it and answers no more.
  await finger.ask("end", {}, 10_000).catch(() => {});
} catch (reason) {
  tell(`FAILED: ${reason instanceof Error ? reason.message : reason}`);
}
served.close();
end();
