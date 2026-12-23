// The test of the site check (scripts/site.ts): each rule on answers made up here, and the
// whole check, with no network, against a server of the test's own that serves the archive of
// build/ — ci-test builds it first — with the headers infra's rollout sets, and Google's answers as
// stand-ins, as the built page test has them.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import type { Deployment } from "@altnovatrail/spec/deploymentv2";
import { type Browser, type BrowserContext, chromium, firefox, webkit } from "playwright";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { tar } from "./archive.ts";
import { header, type Template } from "./csp.ts";
import { standInForGoogle } from "./google-stub.ts";
import { pack, repositoryNotices } from "./release.ts";
import {
  type Answer,
  allowedHosts,
  answerProblems,
  askedBeyond,
  authorizes,
  check,
  expectedHeader,
  fetchAsk,
  hostsAtStart,
  newContext,
  originProblem,
  pingRefused,
  releaseFiles,
  run,
  siteProblems,
  windowAt,
} from "./site.ts";

const HOST = "127.0.0.1";
/** A port of its own, beside the 5173 of `just dev`, the 5181 and 5182 of the page test and the 5183
 * of the plugin test. */
const PORT = 5184;
const ORIGIN = `http://${HOST}:${PORT}`;
const AUTH_DOMAIN = "example-project.firebaseapp.com";
const WIDGETS = "https://widgets.example.net";

const deployment: Deployment = {
  format: 2,
  api: ORIGIN,
  widgets: WIDGETS,
  signIn: {
    service: "firebase",
    apiKey: "synthetic-web-api-key",
    authDomain: AUTH_DOMAIN,
    projectId: "example-project",
    appId: "synthetic-web-app-id",
  },
};

function answer(status: number, headers: Record<string, string> = {}, body = ""): Answer {
  return { status, headers: new Headers(headers), body: Buffer.from(body) };
}

const TEMPLATE: Template = { "default-src": "'none'", "connect-src": "'self' {api}" };
const CSP = header(TEMPLATE, { api: ORIGIN, authDomain: AUTH_DOMAIN, widgets: WIDGETS });

/** A small release: a page, one file of assets/, csp.json and the notices. */
function smallFiles(): Map<string, Buffer> {
  return new Map([
    ["index.html", Buffer.from("<!doctype html>")],
    ["assets/a.js", Buffer.from("export {}")],
    ["csp.json", Buffer.from(JSON.stringify(TEMPLATE))],
    ["NOTICE", Buffer.from("notice")],
    ["LICENSE", Buffer.from("license")],
  ]);
}

describe("the rules of the site check", () => {
  it("reads the files of an archive by their paths in the build", () => {
    const archive = gzipSync(
      tar([{ path: "./" }, { path: "./index.html", body: Buffer.from("page") }]),
    );
    expect([...releaseFiles(archive)]).toEqual([["index.html", Buffer.from("page")]]);
  });

  it("says what is wrong with an answer: its status, its bytes, its headers", () => {
    expect(answerProblems("/", answer(404), {})).toEqual(["/ answered 404, not 200"]);
    expect(answerProblems("/gone", answer(404), { status: 404 })).toEqual([]);
    expect(answerProblems("/", answer(200, {}, "other"), { body: Buffer.from("page") })).toEqual([
      "/ is not the bytes of the release",
    ]);
    const headers = { "content-security-policy": CSP, "cache-control": /no-cache/ };
    expect(
      answerProblems("/", answer(200, { "cache-control": "max-age=60" }), { headers }),
    ).toEqual([
      `/ sent content-security-policy: nothing, not ${CSP}`,
      "/ sent cache-control: max-age=60, not /no-cache/",
    ]);
    expect(
      answerProblems("/", answer(200, { "content-security-policy": CSP }), { headers }),
    ).toEqual(["/ sent cache-control: nothing, not /no-cache/"]);
  });

  it("refuses Cross-Origin-Opener-Policy: same-origin, and only it", () => {
    for (const value of ["same-origin", ' same-origin; report-to="a"']) {
      expect(
        answerProblems("/", answer(200, { "cross-origin-opener-policy": value }), {}),
      ).toHaveLength(1);
    }
    for (const value of ["same-origin-allow-popups", "unsafe-none"]) {
      expect(answerProblems("/", answer(200, { "cross-origin-opener-policy": value }), {})).toEqual(
        [],
      );
    }
  });

  it("builds the header the site has to send from csp.json of the archive", () => {
    expect(expectedHeader(smallFiles(), deployment)).toBe(
      `default-src 'none'; connect-src 'self' ${ORIGIN}; frame-ancestors 'none'`,
    );
    const none = smallFiles();
    none.delete("csp.json");
    expect(() => expectedHeader(none, deployment)).toThrow("the archive holds no csp.json");
    const wrong = smallFiles();
    wrong.set("csp.json", Buffer.from(JSON.stringify({ "default-src": "{nowhere}" })));
    expect(() => expectedHeader(wrong, deployment)).toThrow("csp.json of the archive");
  });

  it("asks for the page, every file of assets/ and the notices, and says each one wrong", async () => {
    const files = smallFiles();
    const asked: string[] = [];
    const page = { "content-security-policy": CSP, "cache-control": "no-cache" };
    const site: Record<string, Answer> = {
      "/": answer(200, page, "<!doctype html>"),
      "/index.html": answer(
        200,
        { ...page, "cache-control": "public, max-age=3600" },
        "<!doctype html>",
      ),
      "/assets/a.js": answer(200, {}, "export {}"),
      "/csp.json": answer(200, {}, JSON.stringify(TEMPLATE)),
      "/NOTICE": answer(200, {}, "notice"),
      "/LICENSE": answer(200, {}, "a licence of someone else"),
    };
    const problems = await siteProblems(files, deployment, async (path) => {
      asked.push(path);
      return site[path] ?? answer(404);
    });
    expect(asked).toEqual(["/", "/index.html", "/assets/a.js", "/csp.json", "/NOTICE", "/LICENSE"]);
    expect(problems).toEqual([
      "/index.html sent cache-control: public, max-age=3600, not /(^|,)\\s*no-cache\\s*(,|$)/",
      "/LICENSE is not the bytes of the release",
    ]);
  });

  it("asks the site by fetch from its root, from no cache, and follows no redirect", async () => {
    const fetcher = vi.fn(async () => new Response("body", { status: 200, headers: { a: "b" } }));
    const got = await fetchAsk("https://example.org", fetcher)("/NOTICE");
    expect(fetcher).toHaveBeenCalledWith(new URL("https://example.org/NOTICE"), {
      cache: "no-cache",
      redirect: "manual",
    });
    expect(got.status).toBe(200);
    expect(got.headers.get("a")).toBe("b");
    expect(got.body.toString()).toBe("body");
  });

  it("lets a host sign in as the SDK does: a name within an authorized domain, an IP exactly", () => {
    expect(authorizes(["example.org"], "example.org")).toBe(true);
    expect(authorizes(["Example.org"], "app.EXAMPLE.org")).toBe(true);
    expect(authorizes(["example.org"], "badexample.org")).toBe(false);
    expect(authorizes(["127.0.0.1"], "127.0.0.1")).toBe(true);
    expect(authorizes(["0.0.1"], "127.0.0.1")).toBe(false);
    expect(authorizes([7, "example.org"], "example.org")).toBe(true);
    expect(authorizes(undefined, "example.org")).toBe(false);
  });

  it("takes an origin alone: a scheme and a host, with no path", () => {
    expect(originProblem("https://example.org")).toBeUndefined();
    expect(originProblem("https://example.org/")).toBe(
      "https://example.org/ is no origin: a scheme and a host, with no path",
    );
    expect(originProblem("example.org")).toBeDefined();
  });

  it("lets the page in Chromium ask its own host, Google's script, authDomain and Firebase Auth", () => {
    const hosts = [
      "example.org",
      "apis.google.com",
      AUTH_DOMAIN,
      "identitytoolkit.googleapis.com",
      "securetoken.googleapis.com",
    ];
    expect([...allowedHosts("https://example.org", deployment)]).toEqual(hosts);
    expect([...allowedHosts("https://example.org", deployment, "chromium")]).toEqual(hosts);
  });

  it.each(["webkit", "firefox"])(
    "lets the page in %s ask the host Google's page in the hidden iframe asks there too",
    (engine) => {
      expect([...allowedHosts("https://example.org", deployment, engine)]).toEqual([
        "example.org",
        "apis.google.com",
        AUTH_DOMAIN,
        "identitytoolkit.googleapis.com",
        "securetoken.googleapis.com",
        "www.googleapis.com",
      ]);
    },
  );

  it("names www.googleapis.com, which Firefox asks, beyond the hosts of Chromium", () => {
    const asked = [
      new URL("https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig"),
    ];
    const firefox = allowedHosts("https://example.org", deployment, "firefox");
    expect(askedBeyond(asked, firefox)).toEqual([]);
    expect(askedBeyond(asked, allowedHosts("https://example.org", deployment, "chromium"))).toEqual(
      ["the page asked www.googleapis.com, which the sign-in does not need"],
    );
  });

  it("names each host the page asked beyond those allowed once, and none when it asked none", () => {
    const allowed = allowedHosts("https://example.org", deployment);
    const asked = ["https://example.org/", "https://apis.google.com/js/api.js"].map(
      (u) => new URL(u),
    );
    expect(askedBeyond(asked, allowed)).toEqual([]);
    const beyond = [
      "https://ads.example.net/a",
      "https://ads.example.net/b",
      "https://cdn.example.com/c",
    ];
    expect(askedBeyond([...asked, ...beyond.map((u) => new URL(u))], allowed)).toEqual([
      "the page asked ads.example.net, cdn.example.com, which the sign-in does not need",
    ]);
  });

  it("names where a window is, and whatever address that is no URL", () => {
    expect(windowAt("https://example.org/__/auth/handler?apiKey=k#x")).toBe(
      "https://example.org/__/auth/handler",
    );
    expect(windowAt("")).toBe('""');
  });

  it("lets the page ask Google before the tap only in WebKit, which the SDK takes for Safari", () => {
    expect([...hostsAtStart("chromium", deployment)]).toEqual([]);
    expect([...hostsAtStart("firefox", deployment)]).toEqual([]);
    expect([...hostsAtStart("webkit", deployment)]).toEqual([
      "apis.google.com",
      AUTH_DOMAIN,
      "www.googleapis.com",
    ]);
  });

  it("takes only connect-src refusing gapi's ping for no violation", () => {
    // The lines the engines gave for it: the event's, WebKit's console's and the two of Chromium's.
    const ping = "https://apis.google.com/js/gen_204?c=50%3A1";
    const event = `connect-src ${ping}`;
    const logged = `Refused to connect to ${ping} because it does not appear in the connect-src directive of the Content Security Policy.`;
    for (const line of [
      event,
      logged,
      `Connecting to '${ping}' violates the following Content Security Policy directive: "connect-src 'self' https://api.example.org". The action has been blocked.`,
      `Fetch API cannot load ${ping}. Refused to connect because it violates the document's Content Security Policy.`,
      "connect-src https://apis.google.com/js/gen_204",
    ]) {
      expect(pingRefused(line), line).toBe(true);
    }
    for (const line of [
      "connect-src https://apis.google.com/js/api.js",
      "connect-src https://apis.google.com/js/gen_2045",
      "connect-src https://apis.google.com.example.org/js/gen_204",
      "connect-src http://apis.google.com/js/gen_204",
      "connect-src https://example.org/js/gen_204",
      `img-src ${ping}`,
      `script-src ${ping}`,
      `connect-src ${ping} ${ping}`,
      `Refused to load ${ping} because it does not appear in the img-src directive of the Content Security Policy.`,
      `Refused to connect to '${ping}' because it violates the following Content Security Policy directive: "connect-src 'self'".`,
      "connect-src not a URL",
      "connect-src ",
    ]) {
      expect(pingRefused(line), line).toBe(false);
    }
  });
});

describe("the whole check", () => {
  const folder = mkdtempSync(join(tmpdir(), "site-"));
  const archivePath = join(folder, "app_v0.0.0.tar.gz");
  const archive = pack("build", repositoryNotices());
  const files = releaseFiles(archive);
  const csp = header(JSON.parse(files.get("csp.json")?.toString("utf8") ?? "{}"), {
    api: ORIGIN,
    authDomain: AUTH_DOMAIN,
    widgets: WIDGETS,
  });
  /** What the server adds to or puts in place of its headers, by the test. */
  let extra: Record<string, string> = {};
  /** The domains the project of the stand-in lets sign in. */
  let authorized = [HOST];
  let server: Server;
  /** The page's three engines, as the command launches them. */
  const browsers: Browser[] = [];

  beforeAll(async () => {
    writeFileSync(archivePath, archive);
    // As infra's rollout serves the build: outside /assets/ the CSP header and
    // no-cache, under it immutable; deployment.json the rollout's own; nosniff on all.
    server = createServer((request, response) => {
      const path = new URL(request.url ?? "/", ORIGIN).pathname;
      const name = path === "/" ? "index.html" : path.slice(1);
      const body =
        name === "deployment.json" ? Buffer.from(JSON.stringify(deployment)) : files.get(name);
      const assets = path.startsWith("/assets/");
      const type = name.endsWith(".js")
        ? "text/javascript"
        : name.endsWith(".css")
          ? "text/css"
          : name.endsWith(".json")
            ? "application/json"
            : name.endsWith(".html")
              ? "text/html; charset=utf-8"
              : "text/plain";
      response.writeHead(body === undefined ? 404 : 200, {
        "content-type": type,
        "x-content-type-options": "nosniff",
        ...(assets
          ? { "cache-control": "public, max-age=31536000, immutable" }
          : { "content-security-policy": csp, "cache-control": "no-cache" }),
        ...extra,
      });
      response.end(body);
    });
    await new Promise<void>((resolve) => server.listen(PORT, HOST, resolve));
    for (const type of [chromium, webkit, firefox])
      browsers.push(await type.launch({ headless: true }));
  }, 60_000);

  afterAll(async () => {
    for (const browser of browsers) await browser.close();
    await new Promise((resolve) => server?.close(resolve));
    rmSync(folder, { recursive: true, force: true });
  });

  /** A context whose every request off the site gets Google's answers as stand-ins. */
  async function open(given: Browser): Promise<BrowserContext> {
    const context = await newContext(given);
    await standInForGoogle(context, ORIGIN, () => authorized);
    return context;
  }

  it("passes a site that serves the release", async () => {
    extra = {};
    authorized = [HOST];
    const { lines, problems } = await check(ORIGIN, archive, browsers, { open });
    expect(problems).toEqual([]);
    expect(lines[0]).toBe(`/deployment.json: app reads it; api ${ORIGIN}, sign-in ${AUTH_DOMAIN}`);
    // The page line names what is let by: gapi's ping, and in WebKit what the SDK loads for Safari.
    expect(lines[3]).toContain(
      "no violation of the CSP — gapi's ping, if refused, is none —, only /deployment.json",
    );
    expect(lines[3]).toContain("— and in WebKit what the SDK loads for Safari —,");
  }, 120_000);

  it("prints what holds and ends with 0, by the command's own browser", async () => {
    extra = {};
    authorized = [HOST];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      expect(await run(ORIGIN, archivePath, { open })).toBe(0);
      expect(log).toHaveBeenLastCalledWith(`site-check: ${ORIGIN} serves the release`);
    } finally {
      log.mockRestore();
    }
  }, 120_000);

  it("fails a site that breaks the sign-in window, or whose project does not let it in", async () => {
    extra = { "cross-origin-opener-policy": "same-origin" };
    authorized = ["example.org"];
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await run(ORIGIN, archivePath, { open })).toBe(1);
      const said = error.mock.calls.map(([line]) => line);
      expect(said).toContain(
        "site-check: / sent Cross-Origin-Opener-Policy: same-origin, which breaks the sign-in window",
      );
      for (const engine of ["chromium", "webkit", "firefox"]) {
        expect(said).toContain(
          `site-check: ${engine}: the project's authorized domains do not hold ${HOST}`,
        );
      }
    } finally {
      error.mockRestore();
    }
  }, 120_000);

  it("fails a page whose header is not that of csp.json, and its violations", async () => {
    extra = { "content-security-policy": "default-src 'none'" };
    authorized = [HOST];
    // One engine: the header is the site's, and the page waits out a whole step for the button.
    const { problems } = await check(ORIGIN, archive, browsers.slice(0, 1), { open });
    expect(problems[0]).toBe(`/ sent content-security-policy: default-src 'none', not ${csp}`);
    // Under default-src 'none' the build's own script does not run: no button to tap.
    expect(
      problems.some(
        (line) =>
          line.startsWith("chromium: a violation of the CSP") ||
          line.startsWith("chromium: the page in the browser"),
      ),
    ).toBe(true);
  }, 90_000);

  it("stops at what is not an origin, or a deployment.json app does not read", async () => {
    expect((await check(`${ORIGIN}/path`, archive, browsers)).problems).toEqual([
      `${ORIGIN}/path is no origin: a scheme and a host, with no path`,
    ]);
    expect((await check("nothing", archive, browsers)).problems).toHaveLength(1);
    expect((await check(ORIGIN, archive, [])).problems).toContain("no browser to open the page in");
    const missing = async () => new Response("", { status: 404 });
    expect((await check(ORIGIN, archive, browsers, { fetcher: missing })).problems).toEqual([
      "/deployment.json: /deployment.json answered 404",
    ]);
    const down = async (): Promise<Response> => {
      throw new TypeError("fetch failed");
    };
    expect((await check(ORIGIN, archive, browsers, { fetcher: down })).problems).toEqual([
      "/deployment.json: cannot be read",
    ]);
  });

  it("says how it is run, and fails an archive it cannot read", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await run(undefined, undefined)).toBe(1);
      expect(await run(`${ORIGIN}/`, archivePath)).toBe(1);
      expect(await run(ORIGIN, join(folder, "none.tar.gz"))).toBe(1);
      expect(error.mock.calls.at(-1)?.[0]).toMatch(/^site-check: ENOENT/);
    } finally {
      error.mockRestore();
    }
  }, 60_000);
});
