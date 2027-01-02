// The sweep: every step of every lesson of the modules given played as a learner does, in two
// languages and three windows, in Chromium, on a page built from app's own player. It measures what the
// card hides at each moment of a step and how often it moves at Next, holds what it found to known.txt
// beside it, and fails on what is new. Not in CI: it needs the modules' lessons and widgets.
//
//   just sweep [--lesson <topic>]... <a module's folder, its package or a worktree of modules>...
//
// The status is 0 with nothing new, 1 with something new or a step that could not be played, and 2 where
// the run itself failed.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import react from "@vitejs/plugin-react";
import { type Browser, chromium, type Page } from "playwright";
import { build } from "vite";
import { canvasCopy } from "../../scripts/canvas-dev.ts";
import {
  actsOf,
  against,
  isWritten,
  kindsOf,
  knownOf,
  LANGUAGES,
  lineOf,
  type Module,
  modulesAt,
  outcomeOf,
  type Played,
  playOf,
  playsToRepeat,
  rewritten,
  SIZES,
  sizeOf,
  stopsOf,
  summaryOf,
} from "../../scripts/sweep.ts";
import { handler } from "../../scripts/widgets-dev.ts";
import type { Moment, Setup, Shown, Stand, Tagged } from "./stand.ts";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const KNOWN = join(HERE, "known.txt");
/** What a run keeps when asked, outside git: every measured step, and a picture of each moment. */
const OUT = join(HERE, "out");
const ROWS = join(OUT, "rows.json");
const SHOTS = join(OUT, "shots");

/** What the run was asked. */
interface Asked {
  readonly folders: readonly string[];
  readonly lessons: readonly string[] | undefined;
  readonly languages: readonly string[];
  readonly sizes: readonly string[];
  readonly browsers: number;
  readonly pages: number;
  readonly writeKnown: boolean;
  readonly rows: boolean;
  readonly shots: boolean;
}

function askedOf(args: readonly string[]): Asked {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      lesson: { type: "string", multiple: true },
      language: { type: "string", multiple: true, default: [...LANGUAGES] },
      size: { type: "string", multiple: true, default: [...SIZES] },
      browsers: { type: "string", default: "8" },
      pages: { type: "string", default: "4" },
      "write-known": { type: "boolean", default: false },
      rows: { type: "boolean", default: false },
      shots: { type: "boolean", default: false },
    },
  });
  const many = (name: "browsers" | "pages") => {
    if (!/^[1-9]\d?$/.test(values[name])) throw new Error(`--${name} is a number from 1 to 99`);
    return Number(values[name]);
  };
  for (const size of values.size) sizeOf(size);
  const strange = values.language.find((each) => !LANGUAGES.some((known) => known === each));
  if (strange !== undefined) throw new Error(`no language of the screens: ${strange}`);
  if (positionals.length === 0) throw new Error("no module given");
  return {
    folders: positionals,
    lessons: values.lesson,
    languages: values.language,
    sizes: values.size,
    browsers: many("browsers"),
    pages: many("pages"),
    writeKnown: values["write-known"],
    rows: values.rows,
    shots: values.shots,
  };
}

/** One lesson in one language and window. */
interface Job {
  readonly module: Module;
  readonly topic: string;
  /** The lesson as the list names it, by its module's name and its topic. */
  readonly lesson: string;
  readonly language: string;
  readonly size: string;
}

/** The page as a plain host serves it, and the widgets' domain of each module. */
interface Hosts {
  readonly page: string;
  readonly modules: readonly Module[];
  readonly widgets: readonly string[];
  readonly close: () => void;
}

/** Builds the page into a folder; NOVATRAIL_CANVAS names a working copy of canvas, built. */
async function built(outDir: string): Promise<void> {
  const copy = process.env.NOVATRAIL_CANVAS;
  await build({
    configFile: false,
    root: HERE,
    logLevel: "warn",
    plugins: [react()],
    resolve: {
      alias: copy ? canvasCopy(copy).aliases : [],
      dedupe: ["react", "react-dom"],
    },
    build: { outDir, emptyOutDir: true, target: "esnext", chunkSizeWarningLimit: 10_000 },
  });
}

const TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
};

/** The lesson in a language, as the page draws it. */
function setupOf(module: Module, topic: string, language: string): Setup {
  const lesson = module.lesson(topic, language);
  const files = kindsOf(lesson).flatMap((kind) =>
    ["bundle", "handles"].map((of) => {
      const name = `${kind}.${of}.json`;
      return [`widgets/${name}`, readFileSync(join(module.widgets, name), "utf8")] as const;
    }),
  );
  return {
    lesson,
    classes: module.classes(language),
    files: Object.fromEntries(files),
  };
}

async function listening(listener: RequestListener): Promise<{ server: Server; origin: string }> {
  const server = createServer(listener);
  await new Promise<void>((done, failed) => {
    server.once("error", failed);
    server.listen(0, "127.0.0.1", done);
  });
  return { server, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

/** Where the page opens on a lesson of the module at this place, its `setup.json` beside it. */
const lessonPath = (at: number, topic: string, language: string) =>
  `/lesson/${at}/${topic}/${language}/`;

async function hosted(
  folder: string,
  modules: readonly Module[],
  setups: ReadonlyMap<string, string>,
): Promise<Hosts> {
  const page = await listening((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://127.0.0.1");
    try {
      const setup = setups.get(pathname.replace(/setup\.json$/, ""));
      const opens = pathname === "/" || setups.has(pathname);
      if (setup !== undefined && !opens) {
        response.writeHead(200, { "Content-Type": "application/json" }).end(setup);
        return;
      }
      const file = resolve(folder, `.${opens ? "/index.html" : pathname}`);
      if (!file.startsWith(folder + sep)) throw new Error("not a file of the page");
      const type = TYPES[extname(file)] ?? "application/octet-stream";
      response.writeHead(200, { "Content-Type": type }).end(readFileSync(file));
    } catch (reason) {
      response.writeHead(404, { "Content-Type": "text/plain" }).end(String(reason));
    }
  });
  const servers = [page.server];
  const widgets: string[] = [];
  for (const module of modules) {
    const fromFolder = async (input: string | URL | Request) => {
      const name = String(input).split("/").pop() ?? "";
      if (!/^[a-z][a-z0-9_-]*\.(?:html|bundle\.json)$/.test(name)) {
        return new Response("", { status: 404 });
      }
      return new Response(new Uint8Array(readFileSync(join(module.widgets, name))));
    };
    const { server, origin } = await listening(handler("https://widgets.invalid", fromFolder));
    servers.push(server);
    widgets.push(origin);
  }
  return {
    page: page.origin,
    modules,
    widgets,
    close: () => {
      for (const server of servers) {
        server.close();
        server.closeAllConnections();
      }
    },
  };
}

/** What a hint's tag says, in both languages. */
const SAYS = ["Hint", "Подсказка"];

/**
 * Longer than the longest motion of a widget's parts, ms: a widget lays its tag once they stand, and
 * the last answer before a hint may have set them going.
 */
const TAG_WAITS = 5_000;

/** In the app's page, the labels of a hint the element has laid over its widget: a second tag each. */
const LABELLED = `[...(document.querySelector("novatrail-canvas")?.shadowRoot?.querySelectorAll(".overlay *") ?? [])]
  .filter((each) => each.childElementCount === 0 && ${JSON.stringify(SAYS)}.includes(each.textContent.trim()))
  .length`;

/**
 * In a widget's document, its tags by the parts a hint shows and the words under one: everything
 * written in sight, a text of an SVG by its letters alone, less its face's room for accents. The
 * words a canvas has painted are no text: a tag over them tells by `data-over` that it is.
 */
const TAGGED = `(() => {
  const laid = [...document.querySelectorAll(".hint-tag")];
  const tags = laid.map((tag) => tag.getBoundingClientRect());
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const words = [];
  while (texts.nextNode()) {
    const { parentElement: element, textContent } = texts.currentNode;
    const text = textContent.trim();
    if (text === "" || element.closest(".hint-tag, script, style")) continue;
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const { left, right, top, bottom, height } = element.getBoundingClientRect();
    const lead = element instanceof SVGElement ? height * 0.15 : 0;
    const under = (tag) =>
      Math.min(right, tag.right) - Math.max(left, tag.left) > 0.5 &&
      Math.min(bottom - lead, tag.bottom) - Math.max(top + lead, tag.top) > 0.5;
    if (height > 1 && tags.some(under)) words.push(text);
  }
  if (words.length === 0 && laid.some((tag) => tag.hasAttribute("data-over"))) words.push("…");
  return { tags: tags.length, words };
})()`;

/**
 * The tags of a hint by a part of the widget of the step on the page, once its parts stand: the
 * widget's own and the element's. None where neither lays one, as a bundle older than the tag.
 */
async function taggedOn(page: Page, widgets: string): Promise<Tagged | undefined> {
  const frame = page.frames().find((each) => each.url().startsWith(`${widgets}/`));
  if (frame === undefined) return undefined;
  await frame.waitForSelector(".hint-tag", { timeout: TAG_WAITS }).catch(() => undefined);
  const { tags, words } = (await frame.evaluate(TAGGED)) as Tagged;
  const all = tags + ((await page.evaluate(LABELLED)) as number);
  return all === 0 ? undefined : { tags: all, words };
}

/** A stroke of the learner's in the corner of the step's paper, beside its stage's name. */
async function written(page: Page, { paper, line }: Stand): Promise<void> {
  if (paper === null) throw new Error("no paper to write on");
  const [, top, right] = paper;
  const before = (await page.evaluate("sweep.strokes()")) as number;
  const y = (top + line[1]) / 2;
  await page.mouse.move(right - 40, y);
  await page.mouse.down();
  await page.mouse.move(right - 16, y + 4, { steps: 6 });
  await page.mouse.up();
  if ((await page.evaluate("sweep.strokes()")) === before) throw new Error("no stroke is written");
}

/** One lesson played from its first stop to its last on a page of its own. */
async function played(browser: Browser, job: Job, hosts: Hosts, shots: boolean): Promise<Played[]> {
  const { module, topic, lesson, language, size } = job;
  const stops = stopsOf(module.lesson(topic, language));
  const [width, height] = sizeOf(size);
  const context = await browser.newContext({
    viewport: { width, height },
    // The step's picture is drawn for the screen, not the window.
    screen: { width, height },
    hasTouch: true,
    isMobile: width < 700,
  });
  const rows: Played[] = [];
  try {
    const page = await context.newPage();
    // What the page threw first, for the word of a step that could not be played.
    let thrown = "";
    page.on("pageerror", (reason) => {
      thrown ||= `; the page threw ${reason}`;
    });
    const sweep = <T>(call: string) => page.evaluate(`sweep.${call}`) as Promise<T>;
    /** The lesson opened at a stop, the tasks before it ended. */
    const open = async (stop: number) => {
      const at = hosts.modules.indexOf(module);
      const asked = new URLSearchParams({
        widgets: hosts.widgets[at] ?? "",
        language,
        stop: String(stop),
        ended: stops
          .slice(0, stop)
          .flatMap(({ task }) => task ?? [])
          .join(),
      });
      await page.goto(`${hosts.page}${lessonPath(at, topic, language)}?${asked}`);
      await page.waitForFunction("globalThis.sweep !== undefined");
      return sweep<Stand>("still()");
    };
    // The card of the step to come, where Next has led to it: none past a task, which has a sheet of
    // its own, nor past a step that failed. The lesson is opened at such a step.
    let came: Stand | undefined;
    /** The stage whose sheet has been written on since the page was opened. */
    let inked: string | undefined;
    for (let i = 0; i < stops.length; i += 1) {
      const { name, step, place } = stops[i] ?? {};
      if (name === undefined || step === undefined) {
        came = undefined;
        continue;
      }
      const row: Played = {
        lesson,
        language,
        size,
        step: name,
        // A step with no statement of its own shows the last its stage had, as app draws it.
        worded: stops
          .slice(0, i + 1)
          .some(
            (each) => each.step?.stage === step.stage && (each.step.statement ?? []).length > 0,
          ),
        stands: [],
      };
      rows.push(row);
      const see = async (at: Moment, stand: Stand) => {
        if (stand.step !== place) throw new Error(`the page stands at step ${stand.step}`);
        const tagged =
          at === "hint" && step.hint?.handle === "highlight"
            ? await taggedOn(page, hosts.widgets[hosts.modules.indexOf(module)] ?? "")
            : undefined;
        row.stands.push({ at, stand, ...(tagged === undefined ? {} : { tagged }) });
        if (!shots) return;
        const window = size.replace("/", "-");
        const file = [module.name, topic, language, window, name, row.stands.length, at].join("-");
        await page.screenshot({ path: join(SHOTS, `${file}.png`) });
      };
      try {
        if (came === undefined) inked = undefined;
        let opening = came ?? (await open(i));
        if (isWritten(size) && inked !== step.stage) {
          await written(page, opening);
          inked = step.stage;
          opening = await sweep<Stand>("still()");
        }
        await see("opening", opening);
        for (const act of actsOf(step)) {
          const stand = await sweep<Stand | null>(`play(${JSON.stringify(act)})`);
          if (stand !== null) await see(act.to, stand);
        }
        came = undefined;
        if (stops[i + 1]?.step !== undefined) {
          const { stand, shown } = await sweep<{ stand: Stand; shown: readonly Shown[] }>("next()");
          row.next = shown;
          came = stand;
        }
      } catch (reason) {
        row.error = `${String(reason).split("\n")[0]}${thrown}`;
        came = undefined;
        // A stage opens at its first step: the rest of this one is out of reach.
        while (stops[i + 1]?.step?.stage === step.stage) {
          i += 1;
          rows.push({ ...row, step: stops[i]?.name ?? "", stands: [], error: "not reached" });
        }
      }
    }
  } finally {
    await context.close();
  }
  return rows;
}

/** The plays of the jobs, each on a page of its own, the pages of all browsers taking from one queue. */
async function playedAll(jobs: readonly Job[], hosts: Hosts, asked: Asked): Promise<Played[]> {
  const rows: Played[] = [];
  const queue = [...jobs];
  const pages = Math.min(asked.pages, jobs.length);
  const count = Math.min(asked.browsers, Math.ceil(jobs.length / pages));
  await Promise.all(
    Array.from({ length: count }, async () => {
      const browser = await chromium.launch();
      try {
        await Promise.all(
          Array.from({ length: pages }, async () => {
            for (let job = queue.shift(); job !== undefined; job = queue.shift()) {
              rows.push(...(await played(browser, job, hosts, asked.shots)));
            }
          }),
        );
      } finally {
        await browser.close();
      }
    }),
  );
  return rows;
}

async function run(args: readonly string[]): Promise<number> {
  const asked = askedOf(args);
  const { folders, lessons: wanted } = asked;
  const all = folders.flatMap((folder) => modulesAt(resolve(folder)));
  const jobs = all.flatMap((module) =>
    module.topics
      .filter((topic) => wanted === undefined || wanted.includes(topic))
      .flatMap((topic) =>
        asked.languages.flatMap((language) =>
          asked.sizes.map((size) => ({
            module,
            topic,
            lesson: `${module.name}/${topic}`,
            language,
            size,
          })),
        ),
      ),
  );
  const missing = (wanted ?? []).filter((topic) => !jobs.some((job) => job.topic === topic));
  if (jobs.length === 0 || missing.length > 0) {
    throw new Error(`no such lesson: ${missing.join(", ") || `none in ${folders.join(", ")}`}`);
  }
  const known = readFileSync(KNOWN, "utf8");
  const list = knownOf(known);
  // All of them before the first is played: a widget whose files are not laid is told at once.
  const setups = new Map(
    jobs.map(({ module, topic, language }) => [
      lessonPath(all.indexOf(module), topic, language),
      JSON.stringify(setupOf(module, topic, language)),
    ]),
  );
  if (asked.rows || asked.shots) mkdirSync(asked.shots ? SHOTS : OUT, { recursive: true });

  const from = performance.now();
  const seconds = () => Math.round((performance.now() - from) / 1000);
  const folder = mkdtempSync(join(tmpdir(), "novatrail-sweep-"));
  let rows: readonly Played[] = [];
  let again: readonly Played[] = [];
  let hosts: Hosts | undefined;
  try {
    await built(folder);
    hosts = await hosted(folder, all, setups);
    rows = await playedAll(jobs, hosts, asked);
    for (const line of summaryOf(rows)) console.log(line);
    const lessons = new Set(rows.map(({ lesson }) => lesson)).size;
    console.log(`${jobs.length} plays of ${lessons} lessons in ${seconds()} s`);
    // App lays a card by the order its parts tell their sizes in, which is the machine's: what is not
    // as the list has it is looked at twice.
    const doubted = playsToRepeat(list, rows);
    const second = jobs.filter((job) => doubted.has(playOf(job)));
    if (second.length > 0) {
      again = await playedAll(second, hosts, asked);
      console.log(
        `${second.length} of them not as known.txt has them, played again: ${seconds()} s`,
      );
    }
  } finally {
    hosts?.close();
    rmSync(folder, { recursive: true, force: true });
  }

  if (asked.rows) writeFileSync(ROWS, JSON.stringify([...rows, ...again]));
  const outcome = outcomeOf(rows, again);
  const { failed } = outcome;
  for (const row of failed) {
    console.log(`NOT PLAYED ${row.lesson} ${row.language} ${row.size} ${row.step}: ${row.error}`);
  }
  if (asked.writeKnown) {
    const text = rewritten(known, outcome);
    writeFileSync(KNOWN, text);
    console.log(`${KNOWN} is written: ${knownOf(text).size} lines`);
    return failed.length === 0 ? 0 : 1;
  }
  const { fresh, gone } = against(list, outcome);
  for (const each of fresh) console.log(`NEW ${lineOf(each)}`);
  for (const each of gone) console.log(`gone ${lineOf(each)}`);
  if (gone.length > 0) console.log("What is gone leaves the list by --write-known.");
  console.log(`${fresh.length} new or worse, ${gone.length} gone, ${failed.length} not played`);
  return fresh.length === 0 && failed.length === 0 ? 0 : 1;
}

process.exitCode = await run(process.argv.slice(2)).catch((reason: unknown) => {
  console.error(reason instanceof Error ? reason.message : reason);
  return 2;
});
