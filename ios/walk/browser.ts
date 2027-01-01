// The walk in WebKit of app's container, with the shell played as far as a page can play it: the
// web folder as the app carries it, at an address of this machine taken for the shell's, the parts
// in Swift answered by a script, the insets of the edges given as numbers. No keyboard, no window
// of the system, no app left. `record` takes api's answers from a real api by the token its
// `just dev-app` lays, `replay` gives them again, as on a simulator:
//   node ios/walk/browser.ts record|replay [--device ipad|phone] [--language en|ru] [--leg <name>]…
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { type Browser, type Page, webkit } from "playwright";
import type { Language } from "../../src/i18n/language.ts";
import { LEGS } from "./legs.ts";
import { type Recording, readRecording, serve, type Upstream, writeRecording } from "./server.ts";
import { Door, type Hand, type Outcome, type Side, Walker } from "./walker.ts";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const RECORDING = here("recorded.json.gz");
const PAGE_PORT = 8445;
const ORIGIN = `https://localhost:${PAGE_PORT}`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    device: { type: "string", default: "ipad" },
    language: { type: "string", multiple: true, default: ["en", "ru"] },
    leg: { type: "string", multiple: true },
    api: { type: "string", default: "http://api:8080" },
    /** A file with the code of an invitation, for the first leg of a recording. */
    code: { type: "string" },
  },
});
const mode = positionals[0];
if (mode !== "record" && mode !== "replay") throw new Error("record or replay");
/** The windows, up, with what the system keeps at their edges: top, right, foot, left; up and on the side. */
const DEVICES = {
  ipad: { size: [820, 1180], up: [24, 0, 20, 0], side: [24, 0, 20, 0], half: [585, 820] },
  phone: { size: [402, 874], up: [62, 0, 34, 0], side: [20, 62, 21, 62], half: undefined },
} as const;
const kind = (["ipad", "phone"] as const).find((one) => one === values.device);
if (kind === undefined) throw new Error("--device ipad or phone");
const device = DEVICES[kind];

const certs = mkdtempSync(join(tmpdir(), "walk-"));
execFileSync("/bin/bash", [here("cert.sh"), certs]);
const tls = {
  key: readFileSync(join(certs, "leaf.key")),
  cert: readFileSync(join(certs, "leaf.crt")),
};

// The web folder with the walk's scripts, and the shell's address moved to this machine's.
const web = join(certs, "web");
cpSync(here("../App/App/public"), web, { recursive: true });
for (const name of readdirSync(join(web, "assets"))) {
  if (!name.endsWith(".js")) continue;
  const text = readFileSync(join(web, "assets", name), "utf8");
  if (text.includes("capacitor://localhost")) {
    writeFileSync(join(web, "assets", name), text.replaceAll("capacitor://localhost", ORIGIN));
  }
}
for (const [name, from] of [
  ["signin.js", "../test/signin.js"],
  ["page.js", "page.js"],
  ["photo.png", "photo.png"],
] as const) {
  if (existsSync(here(from))) cpSync(here(from), join(web, name));
}
/** The parts in Swift, as far as the page asks them. */
const PARTS = `{
  const files = new Map(JSON.parse(localStorage.getItem("walk-files") ?? "[]"));
  const kept = () => localStorage.setItem("walk-files", JSON.stringify([...files]));
  window.__shown = [];
  const parts = {
    WorkFiles: {
      list: () => ({ files: [...files.keys()].map((key) => { const [folder, name] = key.split("/"); return { folder, name }; }) }),
      read: ({ folder, name }) => ({ text: files.get(folder + "/" + name) }),
      write: ({ folder, name, text }) => { files.set(folder + "/" + name, text); kept(); },
      remove: ({ folder, name }) => { for (const key of [...files.keys()]) if (key === folder + "/" + name || (name === undefined && key.startsWith(folder + "/"))) files.delete(key); kept(); },
    },
    ShellScreen: { shown: (screen) => { window.__shown.push(screen); } },
    TemporaryFiles: { empty: () => {} },
    SystemSettings: { open: () => {} },
    TestFlight: { open: () => ({ opened: true }) },
  };
  window.Capacitor = {
    nativePromise: async (plugin, method, options) => {
      const part = parts[plugin]?.[method];
      if (part === undefined) throw Object.assign(new Error("no part " + plugin), { code: "UNIMPLEMENTED" });
      return part(options) ?? {};
    },
    nativeCallback: (plugin, method, options, told) => { told(null); },
  };
  navigator.share = async ({ files: shared }) => {
    window.__shared = shared.map((file) => file.name + " " + file.size);
    throw new DOMException("closed", "AbortError");
  };
}`;
writeFileSync(join(web, "parts.js"), PARTS);
const page = readFileSync(join(web, "index.html"), "utf8");
writeFileSync(
  join(web, "index.html"),
  page.replace(
    "</head>",
    `${["parts.js", "signin.js", "page.js"].map((one) => `<script src="${one}"></script>`).join("")}</head>`,
  ),
);
const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
/** The files of the folder by their paths on the site: nothing else is read for a request. */
const files = new Map(
  readdirSync(web, { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile())
    .map((one) => join(one.parentPath, one.name))
    .map((file) => [file.slice(web.length), file]),
);
const pages = createServer(tls, (request, response) => {
  const { pathname } = new URL(request.url ?? "/", ORIGIN);
  const file = files.get(pathname === "/" ? "/index.html" : pathname);
  if (file === undefined) {
    response.writeHead(404).end();
    return;
  }
  const type = TYPES[extname(file)] ?? "text/plain";
  response.writeHead(200, { "Content-Type": type }).end(readFileSync(file));
});
await new Promise<void>((ready) => pages.listen(PAGE_PORT, "127.0.0.1", ready));

/** The token of the test account, by the custom token `just dev-app` lays, for this process alone. */
function tokens(): () => Promise<string> {
  let token = "";
  let until = 0;
  return async () => {
    if (Date.now() < until) return token;
    const local = JSON.parse(readFileSync(here("../../deployment.local.json"), "utf8"));
    const custom = readFileSync("/home/vscode/.novatrail-token/custom-token", "utf8").trim();
    const answer = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${local.signIn.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: custom, returnSecureToken: true }),
      },
    );
    if (!answer.ok) throw new Error(`no token: ${answer.status}`);
    token = ((await answer.json()) as { idToken: string }).idToken;
    // A fresh sign-in is asked for by what erases: a token is never older than two minutes.
    until = Date.now() + 120_000;
    return token;
  };
}
const upstream: Upstream | undefined =
  mode === "record" ? { url: values.api as string, token: tokens() } : undefined;
const recording: Recording = existsSync(RECORDING)
  ? readRecording(RECORDING)
  : { legs: {}, files: {} };
const out = here(`../out/walk/${mode === "record" ? "record" : "replay"}-${kind}`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const browser: Browser = await webkit.launch();
const results: Outcome[] = [];
for (const language of values.language as Language[]) {
  const eyes = new Door("the page");
  const served = await serve({
    tls,
    origins: [ORIGIN],
    recording,
    doors: { eyes: eyes.come, hand: async () => undefined },
    ...(upstream ? { upstream } : {}),
  });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    locale: language === "ru" ? "ru-RU" : "en-US",
    viewport: { width: device.size[0], height: device.size[1] },
    deviceScaleFactor: 1,
    hasTouch: true,
  });
  let shown: Page | undefined;
  let chosen = false;
  const now = () => {
    if (shown === undefined) throw new Error("no page");
    return shown;
  };
  const edges = async (kept: readonly number[]) => {
    const style = `:root[data-shell]{--nt-in-top:${kept[0]}px;--nt-in-right:${kept[1]}px;--nt-in-foot:${kept[2]}px;--nt-in-left:${kept[3]}px}`;
    // Not by a <style>, which the page's policy refuses.
    await now().evaluate(
      `{ const sheet = new CSSStyleSheet(); sheet.replaceSync(${JSON.stringify(style)}); document.adoptedStyleSheets = [sheet]; }`,
    );
  };
  const turn = async (to: Side) => {
    const [short, long] = device.size;
    await now().setViewportSize(
      to === "up" ? { width: short, height: long } : { width: long, height: short },
    );
    await edges(device[to]);
  };
  const hand: Hand = {
    async launch() {
      await shown?.close();
      shown = await context.newPage();
      shown.on("filechooser", async (chooser) => {
        await chooser.setFiles(here("photo.png"));
        chosen = true;
      });
      await shown.goto(`${ORIGIN}/`);
      await turn("up");
    },
    tap: ([x, y]) => now().touchscreen.tap(x, y),
    async drag([first, ...rest]) {
      if (first === undefined) return;
      await now().mouse.move(...(first as [number, number]));
      await now().mouse.down();
      for (const point of rest)
        await now().mouse.move(...(point as [number, number]), { steps: 8 });
      await now().mouse.up();
    },
    type: (text) => now().keyboard.type(text),
    async shot(name) {
      const file = join(out, `${name}.png`);
      mkdirSync(join(file, ".."), { recursive: true });
      await now().screenshot({ path: file, caret: "initial" });
      return undefined;
    },
    turn,
    async away(seconds) {
      const show = (state: string) =>
        now().evaluate(`{
          Object.defineProperty(document, "visibilityState", { value: "${state}", configurable: true });
          Object.defineProperty(document, "hidden", { value: ${state === "hidden"}, configurable: true });
          document.dispatchEvent(new Event("visibilitychange"));
        }`);
      await show("hidden");
      await now().waitForTimeout(Math.min(seconds, 3) * 1000);
      await show("visible");
    },
    async photo() {
      const end = Date.now() + 20_000;
      while (!chosen && Date.now() < end) await now().waitForTimeout(100);
      if (!chosen) throw new Error("no window for a photo");
      chosen = false;
    },
    async share() {
      await now().waitForFunction("window.__shared !== undefined");
      console.log(`shared: ${await now().evaluate("window.__shared.join()")}`);
      await now().evaluate("delete window.__shared");
    },
    async half() {
      if (device.half === undefined) return false;
      await now().setViewportSize({ width: device.half[0], height: device.half[1] });
      return true;
    },
  };
  const walker = new Walker({
    hand,
    eyes,
    served,
    language,
    out,
    phone: kind === "phone",
    slow: 1,
    own: /style-src-elem inline/,
    ...(upstream ? { upstream } : {}),
  });
  for (const [name, leg] of Object.entries(LEGS)) {
    if (values.leg !== undefined && !values.leg.includes(name)) continue;
    if (name === "half" && device.half === undefined) continue;
    const code = values.code === undefined ? undefined : readFileSync(values.code, "utf8").trim();
    results.push(await walker.walk(name, () => leg(walker, { code })));
    if (mode === "record") writeRecording(RECORDING, recording);
  }
  await context.close();
  served.close();
}
await browser.close();
pages.close();
rmSync(certs, { recursive: true, force: true });
console.log("");
for (const { leg, steps, failed, doubts } of results) {
  console.log(
    `${failed ? "FAILED" : "passed"} ${leg}, ${steps} steps, ${doubts.length} doubts${failed ? `: ${failed}` : ""}`,
  );
}
process.exit(results.some((one) => one.failed) ? 1 : 0);
