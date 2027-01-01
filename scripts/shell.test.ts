// The web folder of the app for iOS: what scripts/shell.ts writes and refuses, and its page as
// ci-test's build gives it, open in the three engines with no header, under the page's own policies
// alone. What only the shell does, its simulators show.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_BYTES } from "../src/config/load.ts";
import { run, shellDeployment, writeShell } from "./shell.ts";
import { hostsAtStart, recordViolations } from "./site.ts";

const TEST_FILE = "ios/deployment.test.json";
const FILE = JSON.parse(readFileSync(TEST_FILE, "utf8"));
const bytes = (value: unknown) => Buffer.from(JSON.stringify(value));

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>x</title>
  </head>
</html>`;

let folder: string;
let build: string;
let out: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "shell-"));
  build = join(folder, "build");
  out = join(folder, "public");
  mkdirSync(join(build, "assets"), { recursive: true });
  writeFileSync(join(build, "index.html"), PAGE);
  writeFileSync(join(build, "assets/a.js"), "1;");
  writeFileSync(
    join(build, "csp.json"),
    JSON.stringify({
      "connect-src": "'self' {api}",
      "frame-src": "https://{authDomain} {widgets}",
      "frame-ancestors": "'none'",
    }),
  );
  return () => {
    vi.restoreAllMocks();
    rmSync(folder, { recursive: true, force: true });
  };
});

describe("shellDeployment", () => {
  it("reads the file by app's own rules for the shell's address, and names what is wrong", () => {
    expect(shellDeployment(bytes(FILE))).toEqual(FILE);
    const cases: [Buffer, string][] = [
      [Buffer.from("{"), "deployment.json is not JSON"],
      [Buffer.from([0x22, 0xff, 0x22]), "deployment.json is not JSON"],
      [Buffer.alloc(MAX_BYTES + 1, " "), `deployment.json is larger than the ${MAX_BYTES} bytes`],
      [bytes([]), "deployment.json is refused by schema: the file itself"],
      [
        bytes({ ...FILE, api: "http://localhost:8080" }),
        "deployment.json is refused by deployment.loopback: api",
      ],
    ];
    for (const [file, reason] of cases) expect(() => shellDeployment(file)).toThrow(reason);
  });
});

describe("writeShell", () => {
  it("writes the build as it is, the file byte for byte and the whole policy after the lower layer, up to the window's edges", () => {
    writeShell(build, TEST_FILE, out);
    // Written anew over an earlier one, of which nothing stays.
    writeFileSync(join(out, "old.js"), "gone");
    writeShell(build, TEST_FILE, out);
    expect(readdirSync(out, { recursive: true }).sort()).toEqual(
      ["assets", "assets/a.js", "csp.json", "deployment.json", "index.html"].sort(),
    );
    expect(readFileSync(join(out, "deployment.json"))).toEqual(readFileSync(TEST_FILE));
    expect(readFileSync(join(out, "index.html"), "utf8")).toBe(
      PAGE.replace(
        `content="default-src 'none'" />`,
        `content="default-src 'none'" />
    <meta http-equiv="Content-Security-Policy" content="connect-src 'self' https://api.example.org; frame-src https://example-project.firebaseapp.com https://widgets.example.net" />`,
      ).replace("initial-scale=1", "initial-scale=1, viewport-fit=cover"),
    );
  });

  it("refuses, and leaves the folder as it was, when a part is not what it has to be", () => {
    writeShell(build, TEST_FILE, out);
    writeFileSync(join(out, "old.js"), "kept");
    const wrong = (name: string, text: string, reason: string) => {
      const before = readFileSync(join(build, name), "utf8");
      writeFileSync(join(build, name), text);
      expect(() => writeShell(build, TEST_FILE, out), reason).toThrow(reason);
      writeFileSync(join(build, name), before);
    };
    wrong("csp.json", `{"img-src": "a;b"}`, "csp.json: img-src is not one string of sources");
    wrong("index.html", "<!doctype html><html><head></head></html>", "is not first in <head>");
    wrong(
      "index.html",
      PAGE.replace("<title>", `<meta http-equiv="Content-Security-Policy" content="x" /><title>`),
      "has a second policy already",
    );
    wrong("index.html", PAGE.replace("initial-scale=1", "user-scalable=no"), "the page's viewport");
    writeFileSync(join(build, "deployment.json"), "{}");
    expect(() => writeShell(build, TEST_FILE, out)).toThrow("holds a deployment.json");
    expect(readFileSync(join(out, "old.js"), "utf8")).toBe("kept");
  });

  it("refuses a folder of anything but an earlier web folder, and takes an empty one", () => {
    mkdirSync(out);
    writeFileSync(join(out, "App.swift"), "kept");
    expect(() => writeShell(build, TEST_FILE, out)).toThrow("holds other files than a web folder");
    expect(readdirSync(out)).toEqual(["App.swift"]);
    rmSync(join(out, "App.swift"));
    writeShell(build, TEST_FILE, out);
    expect(readdirSync(out)).toContain("deployment.json");
  });

  it("refuses a folder that what it is made from lies in, or that lies in the build", () => {
    const own = join(out, "deployment.json");
    writeShell(build, TEST_FILE, out);
    const before = readFileSync(own);
    const link = join(folder, "link");
    symlinkSync(folder, link);
    for (const [from, file, to] of [
      [build, TEST_FILE, build],
      [build, TEST_FILE, folder],
      [build, TEST_FILE, join(build, "public")],
      [build, own, out],
      [build, join(link, "public/deployment.json"), out],
      [build, TEST_FILE, join(link, "build/public")],
    ] as const) {
      expect(() => writeShell(from, file, to)).toThrow("is not apart from what it is made from");
    }
    expect(readFileSync(own)).toEqual(before);
  });
});

describe("the command", () => {
  it("ends with 0 once written, 1 with the reason, and 2 for other words", () => {
    const said = vi.spyOn(console, "log").mockImplementation(() => {});
    const refused = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(run([build, TEST_FILE, out])).toBe(0);
    expect(said).toHaveBeenCalledWith(`shell: ${out} written`);
    expect(run([build, join(folder, "none.json"), out])).toBe(1);
    expect(refused.mock.lastCall?.[0]).toContain("ENOENT");
    expect(run([build, TEST_FILE])).toBe(2);
    expect(run([build, TEST_FILE, out, "more"])).toBe(2);
  });
});

describe("the page of the shell", () => {
  const TYPES: Readonly<Record<string, string>> = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".json": "application/json",
    ".svg": "image/svg+xml",
  };
  const web = mkdtempSync(join(tmpdir(), "shell-web-"));
  let server: Server;
  let origin: string;

  beforeAll(async () => {
    writeShell("build", TEST_FILE, web);
    const files = new Map(
      readdirSync(web, { recursive: true, withFileTypes: true })
        .filter((one) => one.isFile())
        .map((one) => join(one.parentPath, one.name))
        .map((file) => [file.slice(web.length), file]),
    );
    server = createServer((request, response) => {
      const file = files.get(request.url === "/" ? "/index.html" : (request.url ?? ""));
      if (file === undefined) {
        response.writeHead(404).end();
        return;
      }
      const type = TYPES[extname(file)] ?? "";
      response.writeHead(200, { "Content-Type": type }).end(readFileSync(file));
    });
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((closed) => server.close(closed));
    rmSync(web, { recursive: true, force: true });
  });

  it.each([chromium, webkit, firefox].map((type) => [type.name(), type] as const))(
    "opens up to the sign-in in %s, and asks no address but those of its file",
    async (engine, type) => {
      const browser = await type.launch({ headless: true });
      try {
        const page = await (await browser.newContext({ locale: "en-US" })).newPage();
        const violations = await recordViolations(page, engine === "webkit");
        const hosts = new Set<string>();
        page.on("request", (request) => {
          if (!request.url().startsWith(origin)) hosts.add(new URL(request.url()).host);
        });
        await page.goto(`${origin}/`);
        await page.getByRole("heading", { name: "Sign in" }).waitFor();
        expect(violations).toEqual([]);
        // On the site's kind of address Firebase starts as on the site, with Google's script.
        const early = hostsAtStart(engine, FILE);
        expect([...hosts].filter((host) => !early.has(host))).toEqual([]);
        // The lower layer lets any https through: it is the second policy that refuses.
        const away = "https://elsewhere.example.org/";
        await page.evaluate(`fetch("${away}").catch(() => {})`);
        await expect
          .poll(() => violations.some((line) => line.split(" ").some((word) => word === away)))
          .toBe(true);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );
});
