// The check of a deployed site against the release of app it serves. `just site-check
// <origin> <version>` downloads the release's archive, has spec's release-verify accept it, and
// runs this on it. infra's rollout checks its own release of the site; this is app's
// own look, the same for the platform and for a self-hosted copy, and it reads only what the site
// serves to anyone:
// - every file of the archive at its path, byte for byte: the build, its csp.json and schema, and
//   NOTICE and LICENSE;
// - /deployment.json, as app's own code reads it at the start;
// - the headers app asks of the hosting: at the page, the CSP header that csp.json of the build
//   gives with the file's values, frame-ancestors 'none' with it, and no-cache; nowhere
//   Cross-Origin-Opener-Policy: same-origin, which breaks the sign-in window;
// - the page in Chromium, WebKit and Firefox, under the site's own header and with Google's own
//   script: no violation of the CSP — gapi's ping refused is none —, nothing but app's origin asked
//   before the tap of "Sign in with Google" — but in WebKit, which the SDK takes for Safari, what it
//   loads at every start —, after it no host but those of the sign-in, and the window opened on
//   the sign-in pages of authDomain, whose project lets the site's host sign in. The window is then
//   closed: nobody signs in.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Deployment } from "@altnovatrail/spec/deploymentv2";
import {
  type Browser,
  type BrowserContext,
  chromium,
  firefox,
  type Page,
  webkit,
} from "playwright";
import { loadDeployment } from "../src/config/load.ts";
import { tarFiles } from "./archive.ts";
import { header, type Template, templateProblems } from "./csp.ts";

/** An answer of the site, read whole. */
export interface Answer {
  readonly status: number;
  readonly headers: Headers;
  readonly body: Buffer;
}

/** Asks the site for a path from its root. */
export type Ask = (path: string) => Promise<Answer>;

/** What a header has to be: exactly this string, or matching this pattern. */
type Want = string | RegExp;

/** How long the page has for each step in the browser. */
const STEP_MS = 30_000;

/** The files of a release's archive, by their paths in the build: `index.html`, `assets/…`. */
export function releaseFiles(archive: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  for (const [path, body] of tarFiles(gunzipSync(archive))) {
    files.set(path.replace(/^\.\//, ""), body);
  }
  return files;
}

/** What is wrong with one answer: its status, its bytes, its headers; empty when nothing is. */
export function answerProblems(
  path: string,
  answer: Answer,
  want: {
    readonly status?: number;
    readonly body?: Buffer;
    readonly headers?: Record<string, Want>;
  },
): string[] {
  const status = want.status ?? 200;
  if (answer.status !== status) return [`${path} answered ${answer.status}, not ${status}`];
  const problems: string[] = [];
  if (want.body !== undefined && !answer.body.equals(want.body)) {
    problems.push(`${path} is not the bytes of the release`);
  }
  for (const [name, value] of Object.entries(want.headers ?? {})) {
    const got = answer.headers.get(name);
    if (typeof value === "string" ? got !== value : got === null || !value.test(got)) {
      problems.push(`${path} sent ${name}: ${got ?? "nothing"}, not ${value}`);
    }
  }
  // same-origin-allow-popups keeps the window's reference; same-origin alone breaks it.
  const opener = answer.headers.get("cross-origin-opener-policy");
  if (opener !== null && /^\s*same-origin\s*(;|$)/.test(opener)) {
    problems.push(
      `${path} sent Cross-Origin-Opener-Policy: ${opener}, which breaks the sign-in window`,
    );
  }
  return problems;
}

/** The CSP header the site has to send: csp.json of the build, with the file's values. */
export function expectedHeader(files: ReadonlyMap<string, Buffer>, deployment: Deployment): string {
  const body = files.get("csp.json");
  if (body === undefined) throw new Error("the archive holds no csp.json");
  const template: unknown = JSON.parse(body.toString("utf8"));
  const problems = templateProblems(template);
  if (problems.length > 0) throw new Error(`csp.json of the archive: ${problems.join("; ")}`);
  return header(template as Template, {
    api: deployment.api,
    authDomain: deployment.signIn.authDomain,
    widgets: deployment.widgets,
  });
}

/**
 * What the site serves against the release: each file of the archive at its path, byte for byte,
 * and at / and /index.html the headers app asks of the hosting.
 */
export async function siteProblems(
  files: ReadonlyMap<string, Buffer>,
  deployment: Deployment,
  ask: Ask,
): Promise<string[]> {
  const csp = expectedHeader(files, deployment);
  const problems: string[] = [];
  const index = files.get("index.html");
  const page = { "content-security-policy": csp, "cache-control": /(^|,)\s*no-cache\s*(,|$)/ };
  for (const path of ["/", "/index.html"]) {
    problems.push(...answerProblems(path, await ask(path), { body: index, headers: page }));
  }
  for (const [path, body] of files) {
    if (path === "index.html") continue;
    problems.push(...answerProblems(`/${path}`, await ask(`/${path}`), { body }));
  }
  return problems;
}

/** Asks a site by fetch, as a new opening would: not from a cache, and no redirect followed. */
export function fetchAsk(origin: string, fetcher: typeof fetch = fetch): Ask {
  return async (path) => {
    const response = await fetcher(new URL(path, origin), {
      cache: "no-cache",
      redirect: "manual",
    });
    return {
      status: response.status,
      headers: response.headers,
      body: Buffer.from(await response.arrayBuffer()),
    };
  };
}

/** gapi's ping, which the header's connect-src refuses. */
const GAPI_PING = new URL("https://apis.google.com/js/gen_204");

/**
 * A refusal of connect-src as the event gives it, and as Chromium, in two lines, and WebKit write it
 * in the console. Firefox's line writes the policy's name with hyphens, which no record takes.
 */
const REFUSALS = [
  /^connect-src (\S+)$/,
  /^Connecting to '(\S+)' violates the following Content Security Policy directive: "connect-src [^"]*"\. The action has been blocked\.$/,
  /^Fetch API cannot load (\S+)\. Refused to connect because it violates the document's Content Security Policy\.$/,
  /^Refused to connect to (\S+) because it does not appear in the connect-src directive of the Content Security Policy\.$/,
];

/**
 * Whether a line of a violation is the one refusal of the CSP that a page with Google's own gapi
 * may make: connect-src refusing gapi's ping, whatever its query, which gapi sends now and then
 * wherever it runs. Any other refusal is a violation.
 */
export function pingRefused(line: string): boolean {
  const address = REFUSALS.map((form) => form.exec(line)?.[1]).find((found) => found !== undefined);
  const url = address === undefined ? null : URL.parse(address);
  return url?.origin === GAPI_PING.origin && url.pathname === GAPI_PING.pathname;
}

/**
 * The violations of the CSP a page records from now on, by the event and by the console, in their
 * order: every one but gapi's ping refused, where `gapi` says that Google's own script runs there.
 */
export async function recordViolations(page: Page, gapi: boolean): Promise<string[]> {
  const violations: string[] = [];
  const record = (line: string) => {
    if (!gapi || !pingRefused(line)) violations.push(line);
  };
  await page.exposeFunction("reportViolation", record);
  // The page's own script, as text: this program of tsc sees Node, not the DOM.
  await page.addInitScript(`document.addEventListener("securitypolicyviolation", (event) => {
    window.reportViolation(event.effectiveDirective + " " + event.blockedURI);
  });`);
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) record(message.text());
  });
  return violations;
}

/**
 * The hosts the page may ask in an engine, beside the site's own: Google's script, authDomain and
 * Firebase Auth, and in WebKit and Firefox `www.googleapis.com`: Google's page in the hidden iframe
 * checks the page's origin against the project's authorized domains there before it answers the
 * SDK. Chromium has not been seen asking it.
 */
export function allowedHosts(
  origin: string,
  deployment: Deployment,
  engine?: string,
): ReadonlySet<string> {
  return new Set([
    new URL(origin).host,
    "apis.google.com",
    deployment.signIn.authDomain,
    "identitytoolkit.googleapis.com",
    "securetoken.googleapis.com",
    ...(engine === "webkit" || engine === "firefox" ? ["www.googleapis.com"] : []),
  ]);
}

/**
 * The hosts the page may ask before the tap, in an engine: none on a computer; where the SDK takes
 * the browser for Safari, as in WebKit, gapi and the hidden iframe it loads at every start, and the
 * host Google's page in it asks.
 */
export function hostsAtStart(
  engine: string | undefined,
  deployment: Deployment,
): ReadonlySet<string> {
  if (engine !== "webkit") return new Set();
  return new Set(["apis.google.com", deployment.signIn.authDomain, "www.googleapis.com"]);
}

/**
 * Whether the project's authorized domains let a host sign in, as the SDK decides it: an IP address
 * only by an exact match, a name also by a domain it lies within, in any case.
 */
export function authorizes(domains: unknown, hostname: string): boolean {
  if (!Array.isArray(domains)) return false;
  const host = hostname.toLowerCase();
  const ip = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  return domains.some((domain) => {
    if (typeof domain !== "string") return false;
    const name = domain.toLowerCase();
    return ip ? host === name : host === name || host.endsWith(`.${name}`);
  });
}

/**
 * Where a window is, by its origin and path; whatever else its address is, in quotes: once in
 * WebKit, under Cross-Origin-Opener-Policy: same-origin, it was no URL at all.
 */
export function windowAt(address: string): string {
  const where = URL.parse(address);
  return where === null ? `"${address}"` : where.origin + where.pathname;
}

/** The problems of the hosts a page asked beyond those allowed: one naming each once, or none. */
export function askedBeyond(requests: readonly URL[], allowed: ReadonlySet<string>): string[] {
  const other = [...new Set(requests.map((url) => url.host))].filter((h) => !allowed.has(h));
  return other.length > 0
    ? [`the page asked ${other.join(", ")}, which the sign-in does not need`]
    : [];
}

/** A context of the browser in English, where nothing stands in for Google. */
export function newContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({ locale: "en-US" });
}

/**
 * The page in the browser, under the site's header: the start, then the tap of "Sign in with
 * Google", the window and the hidden iframe of the sign-in pages; then the window is closed before
 * anyone signs in. What the window itself asks is Google's sign-in pages, under their own policy,
 * not app's. `open` makes the context the page opens in; the test's own gives it Google's answers
 * as stand-ins. The label of the button is the tree's, not the release's: a release whose label
 * changed is checked by the tree of that change.
 */
export async function browserProblems(
  origin: string,
  deployment: Deployment,
  open: () => Promise<BrowserContext>,
): Promise<string[]> {
  const context = await open();
  // The engine of the context's own browser, whose rules of the start and of the hosts apply.
  const engine = context.browser()?.browserType().name();
  try {
    const page = await context.newPage();
    // Google's own script runs in every engine, from the tap at the latest.
    const violations = await recordViolations(page, true);
    const requests: URL[] = [];
    // Every request of the page and of its frames; the window is a page of its own.
    page.on("request", (request) => requests.push(new URL(request.url())));
    const problems: string[] = [];

    await page.goto(`${origin}/`);
    const button = page.getByRole("button", { name: "Sign in with Google" });
    await button.waitFor({ timeout: STEP_MS });
    const early = hostsAtStart(engine, deployment);
    const before = requests.filter((url) => url.origin !== origin && !early.has(url.host));
    if (before.length > 0) {
      problems.push(`before the tap the page asked ${before.map((url) => url.host).join(", ")}`);
    }
    const own = requests
      .filter((url) => url.origin === origin)
      .map((url) => url.pathname)
      .filter((path) => path !== "/" && !path.startsWith("/assets/"));
    if (own[0] !== "/deployment.json") {
      problems.push(`the page asked ${own[0] ?? "nothing"} first, not /deployment.json`);
    }

    // The SDK asks the project which domains may sign in, and only then opens the window.
    const config = page.waitForResponse(
      (response) => response.url().startsWith("https://identitytoolkit.googleapis.com/v1/projects"),
      { timeout: STEP_MS },
    );
    // Handled here too: when the window fails to open, nobody awaits it before the context closes.
    config.catch(() => undefined);
    const opened = page.waitForEvent("popup", { timeout: STEP_MS });
    await button.click();
    const window = await opened;
    const at = windowAt(window.url());
    const handler = `https://${deployment.signIn.authDomain}/__/auth/handler`;
    if (at !== handler) problems.push(`the window opened on ${at}, not ${handler}`);
    const domains: unknown = ((await (await config).json()) as { authorizedDomains?: unknown })
      .authorizedDomains;
    const host = new URL(origin).hostname;
    if (!authorizes(domains, host)) {
      problems.push(`the project's authorized domains do not hold ${host}`);
    }
    // The hidden iframe goes under frame-src: the window is closed only once it is in the page.
    await page
      .locator(`iframe[src^="https://${deployment.signIn.authDomain}/__/auth/iframe"]`)
      .waitFor({ state: "attached", timeout: STEP_MS });
    await window.close();

    problems.push(...askedBeyond(requests, allowedHosts(origin, deployment, engine)));
    problems.push(...violations.map((line) => `a violation of the CSP: ${line}`));
    return problems;
  } catch (error) {
    return [`the page in the browser: ${error instanceof Error ? error.message : String(error)}`];
  } finally {
    await context.close();
  }
}

/** What a test gives the check in place of the network: its fetch, and the context of the page. */
export interface Options {
  readonly fetcher?: typeof fetch;
  readonly open?: (browser: Browser) => Promise<BrowserContext>;
}

/** What is wrong with an origin as the command takes it; undefined when nothing is. */
export function originProblem(origin: string): string | undefined {
  if (URL.canParse(origin) && new URL(origin).origin === origin) return undefined;
  return `${origin} is no origin: a scheme and a host, with no path`;
}

/**
 * The whole check of a site against an archive, the page in each of the browsers: the lines of
 * what holds, and the problems, those of the page by its engine.
 */
export async function check(
  origin: string,
  archive: Buffer,
  browsers: readonly Browser[],
  options: Options = {},
): Promise<{ lines: string[]; problems: string[] }> {
  const wrong = originProblem(origin);
  if (wrong !== undefined) return { lines: [], problems: [wrong] };
  const fetcher = options.fetcher ?? fetch;
  const files = releaseFiles(archive);
  const loaded = await loadDeployment(origin, (input, init) =>
    fetcher(new URL(String(input), origin), init),
  );
  if (loaded.kind !== "ready") {
    const why = loaded.kind === "offline" ? "cannot be read" : loaded.detail;
    return { lines: [], problems: [`/deployment.json: ${why}`] };
  }
  const { deployment } = loaded;
  const problems = await siteProblems(files, deployment, fetchAsk(origin, fetcher));
  if (browsers.length === 0) problems.push("no browser to open the page in");
  const open = options.open ?? newContext;
  // The engines at once, each in its own context; the problems in the order of the engines.
  const pages = await Promise.all(
    browsers.map(async (browser) => ({
      engine: browser.browserType().name(),
      found: await browserProblems(origin, deployment, () => open(browser)),
    })),
  );
  for (const { engine, found } of pages) {
    problems.push(...found.map((problem) => `${engine}: ${problem}`));
  }
  const engines = pages.map((page) => page.engine);
  const inWebkit = engines.includes("webkit");
  const assets = [...files.keys()].filter((path) => path.startsWith("assets/")).length;
  const lines = [
    `/deployment.json: app reads it; api ${deployment.api}, sign-in ${deployment.signIn.authDomain}`,
    `/ and /index.html: index.html of the release, with no-cache and the CSP header of csp.json`,
    `${files.size - 1} more files of the archive at their paths, ${assets} of them in assets/: the bytes of the release`,
    `the page in ${engines.join(", ")}: no violation of the CSP — gapi's ping, if refused, is none —, only /deployment.json and the build before the tap${inWebkit ? " — and in WebKit what the SDK loads for Safari —," : ","} the window on https://${deployment.signIn.authDomain}/__/auth/handler, and no host but those of the sign-in`,
  ];
  return { lines, problems };
}

/**
 * `site.ts <origin> <archive>`: the check, a line for each thing that holds and the code 0, or a
 * line for each problem and the code 1.
 */
export async function run(
  origin: string | undefined,
  archivePath: string | undefined,
  options: Options = {},
): Promise<number> {
  if (origin === undefined || archivePath === undefined) {
    console.error("site-check: site.ts <origin> <the release's archive>");
    return 1;
  }
  const wrong = originProblem(origin);
  if (wrong !== undefined) {
    console.error(`site-check: ${wrong}`);
    return 1;
  }
  const launched: Promise<Browser>[] = [];
  try {
    const archive = readFileSync(archivePath);
    for (const type of [chromium, webkit, firefox]) launched.push(type.launch({ headless: true }));
    const { lines, problems } = await check(origin, archive, await Promise.all(launched), options);
    if (problems.length > 0) {
      for (const problem of problems) console.error(`site-check: ${problem}`);
      return 1;
    }
    for (const line of lines) console.log(`site-check: ${line}`);
    console.log(`site-check: ${origin} serves the release`);
    return 0;
  } catch (error) {
    console.error(`site-check: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    // Each browser closed whatever another's launch or close does.
    await Promise.allSettled(launched.map(async (browser) => (await browser).close()));
  }
}

if (import.meta.main) process.exit(await run(process.argv[2], process.argv[3]));
