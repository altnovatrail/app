// The path a learner walks in a browser, without the author: the development server of
// vite.config.ts on NOVATRAIL_PORT, 5173 unless given, with deployment.local.json, its proxy to the
// local api — `http://api:8080` unless NOVATRAIL_API names another —, and api's development token,
// which the local build's sign-in takes instead of Google's window. The path runs in each engine
// NOVATRAIL_WALK_ENGINES names, each in a new context, on the one account of dev-app: the sign-in
// and the grown-up's PIN, set by the first walk of a new account and asked by every other; the
// subjects; the lesson on signs by all its stages, with a step not yet right, a reload in it and
// its own tasks answered by a tap on the options; an own key api's stub checks by its ending,
// refused and then accepted and kept on this device; a task written by hand, which api's stub of
// tutor reads by the shape of the ink, a row right and a column wrong, with its hint said in other
// words; a task of the skill map with its strokes kept over a reload; Settings with the tutor's
// time and what this device keeps, the key removed there; a key the stub refuses at a call and one
// at the ceiling of its tier, each said at the task and beside the key; the storage of works on the
// server switched on, its PutWork kept and This device with no warning of loss, and off again; the
// sign-out that keeps the account's data; and the erasure of everything. The key goes with no
// request but those that call AI and its check, and the provider alone with those that may give a
// choice. It asks no host but the origin, the widgets' domain and those of the sign-in, and nothing
// on the way logs an error. A response of 4xx of the origin is an error in every engine unless it is
// api's refusal with its cause, which the app reads as the contract says; the line an engine logs
// for it is left to it. A lesson an earlier walk left open is walked on to its end, and then whole. Its AI
// calls are api's stub's alone.

import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type Account,
  GetAccountResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  BeginAttemptResponseSchema,
  GetOpenAttemptResponseSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { fromBinary } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { errorFromJsonBytes } from "@connectrpc/connect/protocol-connect";
import {
  type Browser,
  type BrowserContext,
  type BrowserType,
  chromium,
  firefox,
  type Locator,
  type Page,
  type Response,
  webkit,
} from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it, onTestFailed } from "vitest";
import { LOCAL_PORT, tokenFile } from "../scripts/local-token.ts";
import { refusalOf } from "../src/api/failure.ts";

const PORT = Number(process.env.NOVATRAIL_PORT || LOCAL_PORT);
const ORIGIN = `http://127.0.0.1:${PORT}`;
/** The widgets' domain of the development server, on the port after its own. */
const WIDGETS = `http://127.0.0.1:${PORT + 1}`;
/** The PIN the walk sets on the account of dev-app, and enters after. */
const PIN = "2580";
/** The module of the lesson and of the skill map's task, and the one whose tasks are written. */
const OLYMPIAD = "Olympiad Maths";
const LESSONS = "#/lessons/novatrail%2Folympiad-tasks-1";
const LESSON = "Find it by its signs";
const WRITTEN = "Introductory set";
/** The right options of the lesson's own tasks, in the order of its segments. */
const OWN_ANSWERS = ["B", "E", "D", "A"];
/** The segment of the lesson that holds the first of its own tasks. */
const OWN_FROM = 2;
const ENGINES: Readonly<Record<string, BrowserType>> = { chromium, webkit, firefox };
const NAMED = (process.env.NOVATRAIL_WALK_ENGINES ?? "chromium webkit firefox")
  .split(/\s+/)
  .filter((name) => name !== "");
/**
 * What the sign-in may ask besides the origin: Firebase Auth's two hosts, and in WebKit, whose user
 * agent the SDK takes for Safari's, gapi and the hidden iframe at every start — whose own code then
 * asks www.googleapis.com for the project's configuration.
 */
const SIGN_IN_HOSTS = new Set([
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "apis.google.com",
  "novatrail-api-dev.firebaseapp.com",
  "www.googleapis.com",
]);
/** The questions api's stub of tutor words a step with, in English. */
const STUB_WORDS =
  /Which step of your work would you check first\?|What does the task ask you to find\?|What is given in the task, in your own words\?/;
/** The databases of the account that Erase everything erases and the sign-out keeps. */
const ACCOUNT_DATABASES = /^novatrail-(profile-.+|registry|cache)$/;
/** The line Chromium and WebKit log for a failed response, at the resource's address; Firefox none. */
const FAILED_LOAD = /^Failed to load resource: the server responded with a status of (4\d\d|501)\b/;
/** What a browser says of a ResizeObserver whose notice it puts off to the next frame. */
const RESIZE_LATER = "ResizeObserver loop completed with undelivered notifications.";
/** Why the walk stops when the profile's quota of the day is spent. */
const QUOTA_SPENT =
  "walk: the profile of dev-app has spent its tutor time of today: wait for the next day, or run api's just dev-app with API_DEV_APP_UID set to an account of its own";
/** A synthetic own key, which api's stub accepts by its ending; with `-invalid`, refuses. */
const OWN_KEY = "sk-ant-walk-synthetic-wxyz";
/**
 * A synthetic own key on which api's stub reads nothing: the ceiling of its tier, with access back
 * at 00:00 UTC on the first day of the next month.
 */
const TIER_KEY = "sk-ant-walk-synthetic-limit-tier";
/** The line of the tier's ceiling and when access comes back, today, tomorrow or on its date. */
const TIER_LINE =
  /^Your AI key has reached the limit of its usage tier at the provider\. Access comes back (today|tomorrow|on .+) at /;
/** The requests that may carry the own key: those that call AI, and its check. */
const KEYED = new Set([
  "SubmitWork",
  "GetRungWords",
  "GetCorrectAnswerWords",
  "ExplainDifferently",
  "CheckOwnKey",
]);
/** A synthetic own key the stub's check accepts and its every call refuses. */
const REFUSED_KEY = "sk-ant-walk-synthetic-refused";
/** Why the walk stops when api's dev-app opens no provider to an own key. */
const NO_PROVIDER =
  "walk: api's dev-app lists no provider of an own key: run api v0.1.41 or newer, whose dev-app lists Anthropic";
/** The address of api's GetAccount, through the development server's proxy. */
const GET_ACCOUNT = `${ORIGIN}/novatrail.api.v1.AccountService/GetAccount`;
/** The address of api's GetDebug: 501 on a server with no debug mode, which the app expects. */
const GET_DEBUG = `${ORIGIN}/novatrail.api.v1.DebugService/GetDebug`;
/** The addresses of api's BeginAttempt and GetOpenAttempt, whose answers name a lesson's segment. */
const BEGIN_ATTEMPT = `${ORIGIN}/novatrail.api.v1.LearningService/BeginAttempt`;
const GET_OPEN_ATTEMPT = `${ORIGIN}/novatrail.api.v1.LearningService/GetOpenAttempt`;
/** The address of api's PutWork, the same way. */
const PUT_WORK = `${ORIGIN}/novatrail.api.v1.WorkService/PutWork`;

let server: ViteDevServer;

beforeAll(async () => {
  for (const name of NAMED) {
    if (!Object.hasOwn(ENGINES, name)) throw new Error(`walk: no engine ${name}`);
  }
  if (!existsSync("deployment.local.json")) {
    throw new Error("walk: no deployment.local.json: make it from deployment.example.json");
  }
  if (!existsSync(tokenFile())) {
    throw new Error(`walk: no ${tokenFile()}: run just dev-app in api's container`);
  }
  server = await createServer({ configFile: "vite.config.ts", logLevel: "warn" });
  await server.listen();
});

afterAll(async () => {
  await server?.close();
});

/**
 * What a response of 4xx of the origin was: api's refusal with a cause the build knows — `Refusal`
 * in the details of Connect's error, read by the app's own `refusalOf` —, by the cause's name; or
 * why it is none.
 */
async function failedResponse(
  response: Response,
): Promise<{ readonly refusal: string } | { readonly fault: string }> {
  let body: Buffer;
  try {
    body = await response.body();
  } catch {
    return { fault: "its body could not be read" };
  }
  let error: ConnectError;
  try {
    error = errorFromJsonBytes(body, undefined, new ConnectError("not an error of Connect"));
  } catch {
    return { fault: "not an error of Connect" };
  }
  const refusal = refusalOf(error);
  return refusal === undefined
    ? { fault: `${Code[error.code]} with no refusal of a cause the build knows` }
    : { refusal: `CAUSE_${Cause[refusal.cause]}` };
}

/** A new context of the engine: what its pages ask and log, and what api says of the account. */
async function open(browser: Browser) {
  const context: BrowserContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1280, height: 1200 },
  });
  const walk = {
    context,
    foreign: [] as string[],
    errors: [] as string[],
    /** api's refusals of the walk, each by its address and cause. */
    refusals: [] as string[],
    /** The reads of the responses' bodies, which the end of the walk waits for. */
    reads: [] as Promise<void>[],
    /** The account, as the last GetAccount gave it. */
    account: undefined as Account | undefined,
    /** The segment of the lesson whose task was begun or gone on with last. */
    segment: undefined as number | undefined,
    /** The methods of api whose requests carried the own key, and those that named its provider. */
    keyed: new Set<string>(),
    named: new Set<string>(),
  };
  const key = new TextEncoder().encode(OWN_KEY);
  const provider = new TextEncoder().encode("anthropic");
  const holds = (body: Buffer | null, part: Uint8Array) =>
    body !== null && Buffer.from(body).includes(Buffer.from(part));
  let answers = 0;
  let accountOrder = 0;
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (url.origin !== ORIGIN && url.origin !== WIDGETS && !SIGN_IN_HOSTS.has(url.host)) {
      walk.foreign.push(request.url());
    }
    if (url.origin === ORIGIN && url.pathname.startsWith("/novatrail.api.v1.")) {
      const method = url.pathname.split("/").at(-1) ?? "";
      const body = request.postDataBuffer();
      if (holds(body, key) || request.url().includes(OWN_KEY)) walk.keyed.add(method);
      else if (holds(body, provider)) walk.named.add(method);
    }
  });
  context.on("response", (response) => {
    const url = response.url();
    const status = response.status();
    if (status >= 400 && status < 500 && url.startsWith(`${ORIGIN}/`)) {
      // Every engine's, Firefox's too, which logs no line for it.
      const at = `${status} at ${new URL(url).pathname}`;
      const read = failedResponse(response).then((was) => {
        if ("refusal" in was) walk.refusals.push(`${at}: api's refusal ${was.refusal}`);
        else walk.errors.push(`${at}: ${was.fault}`);
      });
      walk.reads.push(read);
    } else if (status >= 500 && url.startsWith(`${ORIGIN}/`)) {
      if (status !== 501 || url !== GET_DEBUG) walk.errors.push(`${status} at ${url}`);
    } else if (response.ok() && (url === BEGIN_ATTEMPT || url === GET_OPEN_ATTEMPT)) {
      const read = response
        .body()
        .then((body) => {
          const start =
            url === BEGIN_ATTEMPT
              ? fromBinary(BeginAttemptResponseSchema, body).attempt
              : fromBinary(GetOpenAttemptResponseSchema, body).attempt?.start;
          if (start?.segment !== undefined) walk.segment = start.segment.segment;
        })
        .catch(() => undefined);
      walk.reads.push(read);
    } else if (response.ok() && url === GET_ACCOUNT) {
      // The bodies may come out of order: a later answer's account stays. A body gone with its
      // page, or one that does not read, leaves the account of the answer before.
      const order = ++answers;
      const read = response
        .body()
        .then((body) => {
          if (order < accountOrder) return;
          accountOrder = order;
          walk.account = fromBinary(GetAccountResponseSchema, body).account;
        })
        .catch(() => undefined);
      walk.reads.push(read);
    }
  });
  const watch = (page: Page) => {
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      // The line Chromium and WebKit log for a failed response of the origin: its response says what it was.
      if (FAILED_LOAD.test(message.text()) && message.location().url.startsWith(`${ORIGIN}/`)) {
        return;
      }
      // An observer's notice that waits for the next frame, which WebKit alone logs as an error.
      if (message.text() === RESIZE_LATER) return;
      walk.errors.push(`${page.url()}: ${message.text()}`);
    });
    page.on("pageerror", (error) => {
      if (error.message !== RESIZE_LATER) walk.errors.push(`${page.url()}: ${String(error)}`);
    });
  };
  context.on("page", watch);
  return Object.assign(walk, { page: await context.newPage() });
}

/**
 * The errors of the walk, once the responses' bodies are read: what the pages logged, and each
 * response of 4xx of the origin that is not api's refusal with its cause. Each refusal is noted.
 */
async function loggedErrors(
  walk: Awaited<ReturnType<typeof open>>,
  note: (text: string) => void,
): Promise<string[]> {
  await Promise.all(walk.reads);
  for (const refusal of walk.refusals) note(refusal);
  return walk.errors;
}

/** The databases of the origin, read where no script of the app runs. */
async function databases(context: BrowserContext): Promise<string[]> {
  const page = await context.newPage();
  try {
    await page.goto(`${ORIGIN}/deployment.json`);
    const names: string[] = await page.evaluate(
      "indexedDB.databases().then((all) => all.map((database) => database.name ?? ''))",
    );
    return names.sort();
  } finally {
    await page.close();
  }
}

/** The PIN's digits, pressed on its pad. */
async function enterPin(page: Page) {
  for (const digit of PIN) await page.getByRole("button", { name: digit, exact: true }).click();
}

/**
 * The learner Dev of "Who is learning?", after a sign-in or a reload, whose profile opens with the
 * PIN: a new account sets one after a second sign-in, twice, and every other walk enters it.
 */
async function chooseDev(page: Page) {
  await page.getByRole("heading", { name: "Who is learning?" }).waitFor();
  await page.getByRole("button", { name: "Dev", exact: true }).click();
  const again = page.getByRole("alertdialog", { name: "Sign in again" });
  const asked = page.getByRole("dialog", { name: "Enter your PIN" });
  await again.or(asked).waitFor();
  if (await again.isVisible()) {
    await again.getByRole("button", { name: "Sign in with Google" }).click();
    const digits = page.getByRole("img", { name: "0 of 4 digits" });
    await page.getByRole("heading", { name: "Set a PIN for grown-ups" }).waitFor();
    await enterPin(page);
    // The same screen, empty again, asks it a second time.
    await digits.waitFor();
    await enterPin(page);
  } else {
    await enterPin(page);
    await asked.waitFor({ state: "hidden" });
  }
}

/** Presses a button of the profile's menu. */
async function fromMenu(page: Page, name: string) {
  await page.getByRole("button", { name: /, profile menu$/ }).click();
  await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
}

async function home(page: Page) {
  await page.getByRole("heading", { name: "My subjects", exact: true }).waitFor();
}

/** Another screen by its address in the hash, as a link takes it, with no reload of the page. */
async function go(page: Page, hash: string) {
  await page.evaluate(`location.hash = ${JSON.stringify(hash)}`);
}

async function goHome(page: Page) {
  await go(page, "#/home");
  await home(page);
}

/**
 * Does an act again until what it brings is seen: a tap in the first moments of a screen may meet
 * nothing that takes it yet.
 */
async function until(act: () => Promise<void>, seen: Locator) {
  for (let n = 0; n < 8; n++) {
    if (await seen.isVisible()) return;
    await act();
    const came = seen.waitFor({ timeout: 4_000 });
    if (await came.then(() => true).catch(() => false)) return;
  }
  throw new Error(`never seen: ${seen}`);
}

/** A part of Settings, by its button in their list, opened from Home. */
async function settings(page: Page, part: string) {
  await goHome(page);
  await fromMenu(page, "Settings");
  await page
    .getByRole("navigation", { name: "Settings" })
    .getByRole("button", { name: part })
    .click();
}

/** An own key given on its page, in place of the one there. */
async function giveKey(page: Page, key: string) {
  const field = page.getByRole("textbox", { name: "Key", exact: true });
  const replace = page.getByRole("button", { name: "Replace the key" });
  await field.or(replace).first().waitFor();
  if (!(await field.isVisible())) await replace.click();
  await field.fill(key);
}

/** The canvas of the screen: the sheet, with the task's paper over it. */
function canvas(page: Page): Locator {
  return page.locator("novatrail-canvas").last();
}

/** The box of a part of the page once it is on the screen and lies still. */
async function boxOf(part: Locator) {
  await part.waitFor();
  let before = "";
  for (let n = 0; n < 100; n++) {
    const box = await part.boundingBox();
    const now = JSON.stringify(box);
    if (box !== null && now === before) return box;
    before = now;
    await part.page().waitForTimeout(100);
  }
  throw new Error(`no box of ${part}`);
}

/** A line of the pen, from one point of the page to another. */
async function draw(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) {
    const at = (n: 0 | 1) => from[n] + ((to[n] - from[n]) * i) / 6;
    await page.mouse.move(at(0), at(1));
    await page.waitForTimeout(10);
  }
  await page.mouse.up();
  await page.waitForTimeout(60);
}

/**
 * Eight short upright strokes under the task's paper, which the crop takes for writing, not lines:
 * under one another they are a crop taller than wide, side by side one wider than tall (the crop's
 * rule, @altnovatrail/canvas lib/core/crop.js).
 */
async function write(page: Page, shape: "column" | "row") {
  const paper = await boxOf(canvas(page).locator(".tracing-cover"));
  const left = paper.x + 60;
  const top = paper.y + paper.height + 120;
  for (let n = 0; n < 8; n++) {
    const x = left + (shape === "row" ? n * 40 : 0);
    const y = top + (shape === "column" ? n * 40 : 0);
    await draw(page, [x, y], [x + 2.4, y + 24]);
  }
}

/** The strokes written on the screen's sheet since it was last cleared. */
async function strokes(page: Page): Promise<number> {
  return page.evaluate(`(() => {
    const sheets = document.querySelectorAll("novatrail-canvas");
    let shown = 0;
    for (const event of sheets[sheets.length - 1]?.history ?? []) {
      if (event.kind === "write") shown += 1;
      if (event.kind === "clear") shown = 0;
    }
    return shown;
  })()`);
}

async function clear(page: Page) {
  await canvas(page).getByRole("button", { name: "Clear", exact: true }).click();
}

async function check(page: Page) {
  await page.getByRole("button", { name: "Check", exact: true }).click();
}

/** What a task or a step came to, by its line's first words, once api or the program judged it. */
async function told(page: Page, words: RegExp) {
  await page.getByText(words).first().waitFor({ timeout: 60_000 });
}

/**
 * Opens the module whose tasks are written by hand at its first task, on a page of its own. A
 * beginning refused for the quota of the day stops the walk, as its first step does.
 */
async function solveWritten(page: Page) {
  await goHome(page);
  await page
    .getByRole("article", { name: WRITTEN, exact: true })
    .getByRole("button", { name: "Solve", exact: true })
    .click();
  await page.getByRole("heading", { level: 1, name: /^Task \d+$/ }).waitFor();
  await taskShown(page);
}

/** Once a task's paper is on the screen. */
async function taskShown(page: Page) {
  const spent = page.getByText(/Today's tutor time is used up/);
  await canvas(page).locator(".tracing-cover").or(spent).first().waitFor();
  expect(await spent.count(), QUOTA_SPENT).toBe(0);
}

/** The options of the task on the screen, opened if they wait behind their button. */
async function options(page: Page): Promise<Locator> {
  const list = page.getByRole("radiogroup", { name: "Answers" });
  const opener = page.getByRole("button", { name: "Answer options" });
  await list.or(opener).first().waitFor();
  if (!(await list.isVisible())) await opener.click();
  await list.waitFor();
  return list;
}

/** Whether the task on the screen is answered by a tap on its options. */
async function byTap(page: Page): Promise<boolean> {
  const list = page.getByRole("radiogroup", { name: "Answers" });
  return (await list.or(page.getByRole("button", { name: "Answer options" })).count()) > 0;
}

/** The widget of the lesson's step, in its frame of the widgets' domain. */
function widget(page: Page) {
  return canvas(page).locator("iframe").contentFrame();
}

/** Taps the middle of a part of the widget. */
async function tap(page: Page, part: Locator, times = 1) {
  const box = await boxOf(part);
  for (let n = 0; n < times; n++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(250);
  }
}

/** Taps the widget's cards by their letters. */
async function tapCards(page: Page, letters: string) {
  const frame = widget(page);
  for (const letter of letters) {
    const name = frame.locator("text.id").getByText(letter, { exact: true });
    // By its face: Firefox counts into a group's box what its picture holds before it is scaled.
    await tap(page, frame.locator("g.card").filter({ has: name }).last().locator("rect.face"));
  }
}

/** Taps the cells of a row of the widget's table, each as many times as its mark needs. */
async function tapRow(page: Page, letter: string, cells: readonly [string, number][]) {
  const frame = widget(page);
  const row = await boxOf(frame.locator("text.row-id").getByText(letter, { exact: true }));
  for (const [head, times] of cells) {
    const column = await boxOf(frame.locator("text.column-head").getByText(head, { exact: true }));
    for (let n = 0; n < times; n++) {
      await page.mouse.click(column.x + column.width / 2, row.y + row.height / 2);
      await page.waitForTimeout(250);
    }
  }
}

/** Underlines a word of the step's statement, by its place's ID, with the pen. */
async function underline(page: Page, id: string) {
  // The step's statement comes on its paper once the app has drawn it.
  const boxed = `(document.querySelector("novatrail-canvas")?.paper?.words ?? [])
    .find((one) => one.id === ${JSON.stringify(id)})?.box`;
  await page.waitForFunction(boxed);
  const word: { x: number; y: number; width: number; height: number } = await page.evaluate(boxed);
  // A statement's picture is 1200 px wide, whatever the paper's width on the screen.
  const paper = await boxOf(canvas(page).locator(".tracing-cover"));
  const unit = paper.width / 1200;
  const y = paper.y + (word.y + word.height) * unit - 4;
  const left = paper.x + word.x * unit;
  await draw(page, [left + 3, y], [left + word.width * unit - 3, y]);
}

/** The tutor's panel of a step of the lesson: its words, its verdict and its buttons. */
function panel(page: Page): Locator {
  return page.getByRole("complementary", { name: "Tutor" });
}

async function press(page: Page, name: string) {
  await panel(page).getByRole("button", { name, exact: true }).click();
}

/** Checks the step, and waits for its verdict and the words that go with it. */
async function judged(page: Page, verdict: RegExp) {
  await press(page, "Check");
  await panel(page).getByRole("status").filter({ hasText: verdict }).waitFor();
}

/** The stage of the lesson the screen shows, or "end" on its last screen; none till either. */
async function stage(page: Page): Promise<string> {
  if (await page.getByRole("heading", { name: "Lesson complete" }).isVisible()) return "end";
  const bar = page.getByRole("button", { name: /^The stages of the lesson: now / });
  const name = (await bar.count()) > 0 ? await bar.getAttribute("aria-label") : null;
  return name?.replace("The stages of the lesson: now ", "") ?? "";
}

type Walk = Awaited<ReturnType<typeof open>>;

/** The stages of the lesson on signs, each walked from its first step to the button that leaves it. */
const STAGES: Readonly<
  Record<string, (walk: Walk, note: (text: string) => void) => Promise<void>>
> = {
  Riddle: async ({ page }) => {
    const kept = panel(page).getByRole("status").filter({ hasText: /^Kept/ });
    await until(() => tapCards(page, "C"), kept);
    await press(page, "Next");
  },
  Key: async ({ page }) => {
    await panel(page).getByText("Step 1 of 4").waitFor();
    await underline(page, "horns");
    await judged(page, /^Not yet/);
    await underline(page, "no-hat");
    await judged(page, /^Correct/);
    await press(page, "Next step");
    await panel(page).getByText("Step 2 of 4").waitFor();
    await tapCards(page, "CD");
    await judged(page, /^Correct/);
    await press(page, "Next step");
    await panel(page).getByText("Step 3 of 4").waitFor();
    await tapCards(page, "AE");
    await judged(page, /^Correct/);
    await press(page, "Next step");
    await panel(page).getByText("Step 4 of 4").waitFor();
    // A cell's first tap is a tick and its second a cross.
    const marks = { A: [1, 2], B: [1, 1], C: [2, 2], D: [2, 1], E: [1, 2] };
    for (const [letter, [horns = 0, hat = 0]] of Object.entries(marks)) {
      await tapRow(page, letter, [
        ["horns", horns],
        ["no hat", hat],
      ]);
    }
    await judged(page, /^Correct/);
    await press(page, "Next");
  },
  Fork: async ({ page }) => {
    await tapCards(page, "AC");
    await judged(page, /^Not yet/);
    await panel(page).getByText("Trap", { exact: true }).waitFor();
    await tapCards(page, "CB");
    await judged(page, /^Correct/);
    await press(page, "Next");
  },
  "On your own": async (walk, note) => {
    const { page } = walk;
    await taskShown(page);
    await Promise.all(walk.reads);
    const at = walk.segment ?? 0;
    const right = OWN_ANSWERS[at - OWN_FROM];
    if (right === undefined) throw new Error(`no answer known of the task of segment ${at}`);
    // The first of them is answered wrong before it is answered right.
    if (at === OWN_FROM) {
      const wrong = right === "C" ? "A" : "C";
      await (await options(page)).getByRole("radio", { name: wrong, exact: true }).click();
      await told(page, /^Not yet/);
      await told(page, STUB_WORDS);
    }
    await (await options(page)).getByRole("radio", { name: right, exact: true }).click();
    await told(page, new RegExp(`^Correct\\. You chose ${right}`));
    note(`the lesson's own task of segment ${at}: ${right}, correct`);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    // The next task's attempt, or the next stage.
    await expect
      .poll(async () => (await stage(page)) !== "On your own" || walk.segment !== at)
      .toBe(true);
  },
  Recognize: async ({ page }) => {
    const tasks = widget(page).locator("g.card.task rect.face");
    await tap(page, tasks.nth(0));
    await panel(page)
      .getByRole("status")
      .filter({ hasText: /^Not yet/ })
      .waitFor();
    await tap(page, tasks.nth(1));
    await panel(page)
      .getByRole("status")
      .filter({ hasText: /^Correct.*How to spot it/ })
      .waitFor();
    await press(page, "Next");
  },
  Box: async ({ page }) => {
    await tapCards(page, "ABDE");
    await judged(page, /^Correct/);
    await press(page, "Next");
    await panel(page)
      .getByRole("button", { name: /^It has stripes and two eyes/ })
      .click();
    await press(page, "Put it in the box");
  },
};
describe.each(NAMED)("the path in %s", (name) => {
  let browser: Browser;
  let walk: Walk;
  const note = (text: string) => console.log(`walk ${name}: ${text}`);

  beforeAll(async () => {
    browser = await (ENGINES[name] as BrowserType).launch();
    walk = await open(browser);
  });

  afterAll(async () => {
    await walk?.context.close();
    await browser?.close();
  });

  const shoot = () =>
    onTestFailed(async () => {
      const path = join(tmpdir(), `walk-${name}-${Date.now()}.png`);
      await walk.page.screenshot({ path, fullPage: true }).catch(() => undefined);
      console.error(`walk: the page at the failure is ${path}`);
      console.error(`walk: errors so far: ${JSON.stringify(walk.errors, null, 1)}`);
      console.error(`walk: refusals so far: ${JSON.stringify(walk.refusals, null, 1)}`);
      console.error(`walk: at ${walk.page.url()}`);
    });

  it("signs in by the development token, opens the profile by the PIN and connects the subjects", async () => {
    shoot();
    const { page } = walk;
    await page.goto(`${ORIGIN}/`);
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    await page.getByRole("button", { name: "Sign in with Google" }).click();
    await chooseDev(page);
    await home(page);
    // The platform AI quota share of the profile today, the name of the ring at the top right.
    const share = page.getByRole("button", { name: /^Tutor time: / });
    await share.waitFor({ timeout: 30_000 });
    const used = (await share.getAttribute("aria-label")) ?? "";
    note(used);
    // With the day's quota spent, api gives no lesson and begins no task in handwriting.
    expect(used, QUOTA_SPENT).not.toBe("Tutor time: used up today");
    await page.getByRole("link", { name: "Subjects" }).click();
    await page.getByRole("heading", { level: 1, name: "Subjects" }).waitFor();
    const connected = page.getByRole("region", { name: /^Connected · \d+$/ });
    const more = page.getByRole("region", { name: "More on this server" });
    await connected.waitFor();
    const course = page.getByRole("article", { name: OLYMPIAD, exact: true });
    const written = page.getByRole("article", { name: WRITTEN, exact: true });
    await course.first().waitFor();
    if ((await connected.getByRole("article", { name: OLYMPIAD, exact: true }).count()) === 0) {
      await more
        .getByRole("article", { name: OLYMPIAD, exact: true })
        .getByRole("listitem")
        .filter({ hasText: /^Grade 1/ })
        .getByRole("button", { name: "Connect" })
        .click();
      await connected.getByRole("article", { name: OLYMPIAD, exact: true }).waitFor();
    }
    await written.first().waitFor();
    if ((await connected.getByRole("article", { name: WRITTEN, exact: true }).count()) === 0) {
      await more
        .getByRole("article", { name: WRITTEN, exact: true })
        .getByRole("button", { name: "Connect" })
        .click();
      await connected.getByRole("article", { name: WRITTEN, exact: true }).waitFor();
    }
    await page.getByRole("link", { name: "Home" }).click();
    await home(page);
    await course.waitFor();
    await written.waitFor();
  });

  it("walks the lesson on signs by its stages to its end, its own tasks by a tap, with a reload in it", async () => {
    shoot();
    const { page } = walk;
    const enter = async () => {
      await go(page, LESSONS);
      await page.getByRole("button", { name: new RegExp(`^${LESSON}`) }).click();
      await page.waitForURL(/#\/lesson$/, { timeout: 30_000 });
      await page.getByRole("heading", { level: 1, name: LESSON }).waitFor();
    };
    await enter();
    let reloaded = false;
    const walked: string[] = [];
    // Six stages, one of them of four tasks, twice at most: more turns is a lesson that does not end.
    for (let turns = 0; ; turns++) {
      if (turns === 24) throw new Error(`the lesson did not end: ${walked.join(", ")}`);
      await expect.poll(() => stage(page)).not.toBe("");
      const now = await stage(page);
      if (now === "end") {
        if (walked[0] === "Riddle") break;
        // The lesson an earlier walk left has ended: once more, from its first stage.
        note(`a lesson left before, ended from "${walked[0] ?? "its end"}": again from the start`);
        walked.length = 0;
        await page.getByRole("button", { name: "Back to Home" }).click();
        await home(page);
        await enter();
        await expect.poll(() => stage(page)).toBe("Riddle");
        continue;
      }
      if (walked.at(-1) !== now) note(`the lesson's stage "${now}"`);
      const pass = STAGES[now];
      if (pass === undefined)
        throw new Error(`the lesson has a stage the walk does not know: ${now}`);
      await pass(walk, note);
      walked.push(now);
      if (now === "On your own") {
        // Its first task ended, a reload: the lesson opens again where it was left.
        if (!reloaded && (await stage(page)) === now) {
          reloaded = true;
          walk.segment = undefined;
          await page.reload();
          await chooseDev(page);
          await home(page);
          await enter();
          await expect.poll(() => stage(page)).toBe(now);
          await expect.poll(() => walk.segment).toBeGreaterThan(OWN_FROM);
        }
      } else {
        await expect.poll(() => stage(page)).not.toBe(now);
      }
    }
    expect(walked).toEqual([
      "Riddle",
      "Key",
      "Fork",
      ...OWN_ANSWERS.map(() => "On your own"),
      "Recognize",
      "Box",
    ]);
    await page.getByRole("button", { name: "Back to Home" }).click();
    await home(page);
    await page
      .getByRole("article", { name: OLYMPIAD, exact: true })
      .getByText(/^[1-9]\d* of \d+ lessons passed$/)
      .first()
      .waitFor();
  });

  it("connects an own key the stub checks, kept on this device, once a wrong one is refused", async () => {
    shoot();
    const { page } = walk;
    await settings(page, "Own AI key");
    await page.getByRole("heading", { name: "Own AI key" }).first().waitFor();
    const field = page.getByRole("textbox", { name: "Key", exact: true });
    const none = page.getByText(/No AI provider takes an own key on this server yet/);
    await field.or(none).first().waitFor();
    expect(await none.count(), NO_PROVIDER).toBe(0);
    await field.fill(`${OWN_KEY.slice(0, -4)}invalid`);
    await page.getByRole("button", { name: "Connect" }).click();
    await page.getByText(/it isn't valid, or it was revoked/).waitFor({ timeout: 30_000 });
    await field.fill(OWN_KEY);
    await page.getByRole("switch", { name: "Keep on this device" }).check();
    await page.getByRole("button", { name: "Connect" }).click();
    await page.getByText(`Key ending in ${OWN_KEY.slice(-4)}`).waitFor({ timeout: 30_000 });
    await page.getByText("The key is kept on this device").waitFor();
    await page.getByRole("button", { name: "Close the settings" }).click();
    await home(page);
  });

  it("answers a task by hand as the stub reads it, wrong with its hint and right", async () => {
    shoot();
    const { page } = walk;
    await solveWritten(page);
    await write(page, "column");
    expect(await strokes(page)).toBe(8);
    await check(page);
    await told(page, /^Not yet/);
    // The ladder's hint in a dialog of its own, then the same in other words, once.
    await page.getByRole("button", { name: "Hint", exact: true }).last().click();
    const hint = page.getByRole("dialog", { name: /^Tutor's hint/ });
    await hint.getByText(STUB_WORDS).first().waitFor({ timeout: 60_000 });
    const differently = hint.getByRole("button", { name: "Explain differently" });
    await differently.click();
    await hint.getByText(/^In other words/).waitFor({ timeout: 60_000 });
    expect(await differently.isDisabled()).toBe(true);
    await hint.getByRole("button", { name: "Close" }).click();
    await clear(page);
    await write(page, "row");
    await check(page);
    await told(page, /^Correct/);
    note("the task written by hand: not yet, then correct, on the own key");
  });

  it("answers a task of the skill map, and keeps the next one's strokes over a reload", async () => {
    shoot();
    const { page } = walk;
    await goHome(page);
    await page
      .getByRole("article", { name: OLYMPIAD, exact: true })
      .getByRole("button", { name: "Skill map", exact: true })
      .click();
    await page.getByRole("heading", { level: 1, name: /^Skill map/ }).waitFor();
    await page.getByRole("button", { name: /^Counting in a picture/ }).click();
    await page.getByRole("button", { name: "Practise" }).click();
    await page.waitForURL(/#\/task$/, { timeout: 30_000 });
    await taskShown(page);
    if ((await strokes(page)) > 0) await clear(page);
    // Which option is right the module keeps to itself: two tries, and either outcome ends it.
    if (await byTap(page)) {
      const next = page.getByRole("button", { name: "Next task", exact: true });
      const tried: string[] = [];
      while (tried.length < 2 && !(await next.isVisible())) {
        const list = await options(page);
        await list.getByRole("radio").and(page.locator(":enabled")).first().click();
        const outcome = page.getByText(/^(Correct|Not yet|Not this time)/).first();
        await outcome.waitFor({ timeout: 60_000 });
        tried.push(((await outcome.textContent()) ?? "").slice(0, 13));
        if (/^Not yet/.test(tried.at(-1) ?? "")) await told(page, STUB_WORDS);
      }
      note(`the skill map's task by a tap: ${tried.join(", ")}`);
      await next.first().click();
      await next.first().waitFor({ state: "hidden" });
      await taskShown(page);
    } else {
      note("the skill map's task is by hand: no tap on it");
    }
    await write(page, "row");
    await expect.poll(() => strokes(page)).toBe(8);
    // Its strokes are on the device: after a reload the task comes back with them.
    await page.reload();
    await chooseDev(page);
    await taskShown(page);
    await expect.poll(() => strokes(page)).toBe(8);
    // From Home, the same task by Solve on its module's card, which goes on with it.
    await goHome(page);
    await page
      .getByRole("article", { name: OLYMPIAD, exact: true })
      .getByRole("button", { name: "Solve", exact: true })
      .click();
    await taskShown(page);
    await expect.poll(() => strokes(page)).toBe(8);
    // Left unfinished, for This device's count and PutWork.
  });

  it("shows the tutor's time and what this device keeps, and removes the key there", async () => {
    shoot();
    const { page } = walk;
    await settings(page, "Dev Your profile");
    // The quota share of the profile and of the account.
    const time = page.getByRole("region", { name: "Tutor time" });
    await time.getByText(/^This profile/).waitFor({ timeout: 30_000 });
    await time
      .getByText(/\d+\s?% used|none used/)
      .first()
      .waitFor();
    await page.getByRole("button", { name: "This device", exact: true }).click();
    const dev = page.getByRole("region", { name: "Profile: Dev", exact: true });
    await dev.getByText(/^[1-9]\d* unfinished tasks?/).waitFor();
    await dev.getByText(/^Its work is on this device alone/).waitFor();
    // The own key kept here, by its last four alone, and its removal, asked first.
    await dev
      .getByText(
        `Its own AI key is kept on this device: a key of Anthropic ending in ${OWN_KEY.slice(-4)}`,
      )
      .waitFor();
    await dev.getByRole("button", { name: "Remove key" }).click();
    await dev.getByRole("button", { name: "Erase", exact: true }).click();
    await dev.getByText("The key is removed").waitFor();
    // The key went with the requests that call AI and its check alone, and the provider alone with
    // the choice and the beginning of a task.
    note(
      `the own key went with ${[...walk.keyed].join(", ")}; its provider with ${[...walk.named].join(", ")}`,
    );
    expect([...walk.keyed].filter((method) => !KEYED.has(method))).toEqual([]);
    expect(walk.keyed.has("CheckOwnKey")).toBe(true);
    expect(walk.keyed.has("SubmitWork")).toBe(true);
    expect(walk.named.has("ChooseNext")).toBe(true);
    expect(walk.named.has("BeginAttempt")).toBe(true);
    await page.getByRole("button", { name: "Close the settings" }).click();
    await home(page);
  });

  it("says that the provider refused the key at a check, on the task and beside the key", async () => {
    shoot();
    const { page } = walk;
    await settings(page, "Own AI key");
    await giveKey(page, REFUSED_KEY);
    await page.getByRole("button", { name: "Connect" }).click();
    await page.getByText(`Key ending in ${REFUSED_KEY.slice(-4)}`).waitFor({ timeout: 30_000 });
    await solveWritten(page);
    await write(page, "row");
    await check(page);
    await told(page, /The AI service didn't accept your key/);
    await settings(page, "Own AI key");
    await page.getByText(/^The provider refused the key at the last request\./).waitFor();
  });

  it("says when access comes back once the stub refuses a key at the ceiling of its tier", async () => {
    shoot();
    const { page } = walk;
    await settings(page, "Own AI key");
    await giveKey(page, TIER_KEY);
    await page
      .getByRole("button", { name: /^(Connect|Replace the key)$/ })
      .last()
      .click();
    await page.getByText(`Key ending in ${TIER_KEY.slice(-4)}`).waitFor({ timeout: 30_000 });
    await solveWritten(page);
    await write(page, "row");
    await check(page);
    const line = page.getByText(TIER_LINE).first();
    await line.waitFor({ timeout: 30_000 });
    note(`the tier's ceiling: ${(await line.textContent()) ?? ""}`);
    // Beside the key, the same line and what to do until then; Remove key goes to platform AI.
    await settings(page, "Own AI key");
    await line.waitFor();
    await page.getByText("Replace the key, or remove it to go to the platform's AI").waitFor();
    await page.getByRole("button", { name: "Remove key" }).click();
    await page.getByRole("button", { name: "Erase", exact: true }).click();
    await page.getByText("The key is removed").waitFor();
    await page.getByRole("button", { name: "Close the settings" }).click();
    await home(page);
  });

  it("keeps the works on the server once its storage is on, and This device warns of no loss", async () => {
    shoot();
    const { page } = walk;
    await settings(page, "Dev Your profile");
    const storage = page.getByRole("region", { name: "Keeping works on the server" });
    const keep = storage.getByRole("switch", { name: "Keep works on the server" });
    const says = (state: "on" | "off") =>
      storage
        .getByRole("status")
        .filter({ hasText: new RegExp(`is ${state}\\b`) })
        .waitFor();
    await keep.waitFor();
    // An earlier walk that stopped on the way may have left it on: off first, to send anew.
    if (await keep.isChecked()) {
      await keep.click();
      await says("off");
    }
    // Switched on, it sends the unfinished task's work, as every work this device keeps.
    const kept = page.waitForResponse((response) => response.url() === PUT_WORK, {
      timeout: 60_000,
    });
    await keep.click();
    await storage.getByRole("checkbox", { name: /^I give my explicit consent/ }).check();
    await storage.getByRole("button", { name: "Switch it on" }).click();
    await says("on");
    expect((await kept).status()).toBe(200);
    note("PutWork kept the unfinished task's work");
    await page.getByRole("button", { name: "This device", exact: true }).click();
    const dev = page.getByRole("region", { name: "Profile: Dev", exact: true });
    await dev.getByText(/^[1-9]\d* unfinished tasks?/).waitFor();
    const alone = dev.getByText(/^Its work is on this device alone/);
    await alone.waitFor({ state: "hidden" });
    // Off again, as the walk found it: the server erases its copies.
    await page.getByRole("button", { name: "Dev Your profile" }).click();
    await keep.click();
    await says("off");
    await page.getByRole("button", { name: "This device", exact: true }).click();
    await alone.waitFor();
    await page.getByRole("button", { name: "Close the settings" }).click();
    await home(page);
  });

  it("signs out at once, and keeps the account's data", async () => {
    shoot();
    const { page, context } = walk;
    const account = async () =>
      (await databases(context)).filter((db) => ACCOUNT_DATABASES.test(db)).sort();
    const kept = await account();
    expect(kept).not.toEqual([]);
    await goHome(page);
    await fromMenu(page, "Sign out");
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    expect(await account()).toEqual(kept);
  });

  it("erases everything on this device, and the heartbeats once the tab is closed", async () => {
    shoot();
    const { page, context } = walk;
    await page.getByRole("button", { name: "Sign in with Google" }).click();
    await chooseDev(page);
    await home(page);
    await settings(page, "This device");
    const erase = page
      .getByRole("group", { name: /^Everything the app keeps on this device is lost/ })
      .getByRole("button", { name: "Erase", exact: true });
    await until(
      () => page.getByRole("button", { name: "Erase everything on this device" }).click(),
      erase,
    );
    await erase.click();
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    // The SDK's connection holds the heartbeats' database until the tab goes.
    await page.close();
    const closed = Date.now();
    await expect
      .poll(() => databases(context), { timeout: 60_000 })
      .not.toContain("firebase-heartbeat-database");
    note(`the heartbeats were gone ${((Date.now() - closed) / 1000).toFixed(1)} s after the tab`);
    const left = await databases(context);
    expect(left.filter((db) => ACCOUNT_DATABASES.test(db) || db === "novatrail-settings")).toEqual(
      [],
    );
    walk.page = await context.newPage();
  });

  it("asked no host but its own and those of the sign-in, and logged no error on the way", async () => {
    expect(walk.foreign).toEqual([]);
    expect(await loggedErrors(walk, note)).toEqual([]);
  });
});
