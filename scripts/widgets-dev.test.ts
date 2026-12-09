// The widgets' domain of a local run: a bundle served as a page under its policy, only when it is
// the one its file pins; anything else 404 or 502; and the origin the page learns, on the
// development server alone.
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import {
  bundleAt,
  bundleFileOf,
  bundlePolicy,
  handler,
  listen,
  restarted,
  stop,
  widgets,
} from "./widgets-dev.ts";

const HTML = new TextEncoder().encode("<!doctype html><style>p{}</style><script>1</script>");
const DIGEST = `sha256:${createHash("sha256").update(HTML).digest("hex")}`;
const FILE = {
  kind: "cards",
  kind_version: "1.2",
  protocol: "1.2",
  digest: DIGEST,
  script: `sha256-${"A".repeat(43)}=`,
  style: `sha256-${"B".repeat(43)}=`,
};
const PACKAGE = `sha256-${"a".repeat(64)}`;
const PATH = `/packages/${PACKAGE}/device/widgets/cards.html`;

/** api's device part as a fetch: the bundle and its file, or what a test puts in their place. */
function api(files: Record<string, Response | (() => Response)>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const found = Object.entries(files).find(([end]) => url.endsWith(end));
    if (found === undefined) return new Response("", { status: 404 });
    const [, answer] = found;
    return typeof answer === "function" ? answer() : answer.clone();
  }) as typeof fetch;
}

const both = () =>
  api({
    "cards.html": () => new Response(HTML),
    "cards.bundle.json": () => new Response(JSON.stringify(FILE)),
  });

describe("the widgets' domain of a local run", () => {
  it("gives a bundle the protocol's policy by its file's hashes", () => {
    expect(bundlePolicy(FILE)).toBe(
      `default-src 'none'; script-src '${FILE.script}'; style-src '${FILE.style}'; base-uri 'none'; form-action 'none'`,
    );
  });

  it("reads a bundle's file only with a digest and two hashes of their form", () => {
    expect(bundleFileOf(JSON.stringify(FILE))).toEqual({
      digest: DIGEST,
      script: FILE.script,
      style: FILE.style,
    });
    expect(bundleFileOf(JSON.stringify({ ...FILE, digest: "sha256:x" }))).toBeUndefined();
    expect(bundleFileOf(JSON.stringify({ ...FILE, script: "'unsafe-inline'" }))).toBeUndefined();
    expect(bundleFileOf(JSON.stringify({ ...FILE, style: 1 }))).toBeUndefined();
    expect(bundleFileOf("not json")).toBeUndefined();
    expect(bundleFileOf("null")).toBeUndefined();
  });

  it("serves the bundle its file pins, from api, by the device part's path", async () => {
    const answer = await bundleAt(PATH, "http://api:8080/", both());
    expect(answer.status).toBe(200);
    if (answer.status !== 200) return;
    expect(answer.html).toEqual(HTML);
    expect(answer.policy).toBe(bundlePolicy(FILE));
  });

  it("refuses another path, a bundle api has not, and one its file does not pin", async () => {
    expect(
      (await bundleAt("/packages/x/device/widgets/cards.html", "http://api", both())).status,
    ).toBe(404);
    expect(
      (await bundleAt(`/packages/${PACKAGE}/device/media/a.png`, "http://api", both())).status,
    ).toBe(404);
    expect((await bundleAt(PATH, "http://api", api({}))).status).toBe(404);
    const other = api({
      "cards.html": () => new Response(new TextEncoder().encode("<!doctype html>other")),
      "cards.bundle.json": () => new Response(JSON.stringify(FILE)),
    });
    expect(await bundleAt(PATH, "http://api", other)).toEqual({
      status: 502,
      reason: "the bundle is not the one its file pins",
    });
    const broken = api({
      "cards.html": () => new Response(HTML),
      "cards.bundle.json": () => new Response("{}"),
    });
    expect((await bundleAt(PATH, "http://api", broken)).status).toBe(502);
    const failing = api({
      "cards.html": () => new Response("", { status: 503 }),
      "cards.bundle.json": () => new Response(JSON.stringify(FILE)),
    });
    expect((await bundleAt(PATH, "http://api", failing)).status).toBe(502);
  });

  it("answers over HTTP with the page's headers, and 404 to anything but GET of a bundle", async () => {
    const server = await listen("http://127.0.0.1:1", 0);
    try {
      const { port } = server.address() as AddressInfo;
      const origin = `http://127.0.0.1:${port}`;
      expect((await fetch(`${origin}/`)).status).toBe(404);
      expect((await fetch(`${origin}${PATH}`, { method: "POST" })).status).toBe(404);
      // api is not there: the bundle cannot be taken.
      const gone = await fetch(`${origin}${PATH}`);
      expect(gone.status).toBe(502);
      expect(gone.headers.get("cache-control")).toBe("no-store");
    } finally {
      server.close();
    }
  });

  it("sends a bundle as a page under its policy, never cached or sniffed", async () => {
    const server = createServer(handler("http://api", both()));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const answer = await fetch(`http://127.0.0.1:${port}${PATH}`);
      expect(answer.status).toBe(200);
      expect(answer.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(answer.headers.get("content-security-policy")).toBe(bundlePolicy(FILE));
      expect(answer.headers.get("cache-control")).toBe("no-store");
      expect(answer.headers.get("x-content-type-options")).toBe("nosniff");
      expect(new Uint8Array(await answer.arrayBuffer())).toEqual(HTML);
    } finally {
      server.close();
    }
  });

  it("starts anew on the same port, as a restart of Vite asks before the old server closes", async () => {
    // A port free a moment ago.
    const probe = await listen("http://127.0.0.1:1", 0);
    const { port } = probe.address() as AddressInfo;
    await new Promise((closed) => probe.close(closed));
    const again = await restarted("http://127.0.0.1:1", port);
    const twice = await restarted("http://127.0.0.1:1", port);
    try {
      expect(again.listening).toBe(false);
      expect(twice.listening).toBe(true);
      expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(404);
    } finally {
      await stop(port);
    }
  });

  it("runs beside the development server and stops as its server closes", async () => {
    const probe = await listen("http://127.0.0.1:1", 0);
    const { port } = probe.address() as AddressInfo;
    await new Promise((closed) => probe.close(closed));
    const plugin = widgets("http://127.0.0.1:1", port);
    const httpServer = new EventEmitter();
    const configure = plugin.configureServer as (dev: {
      httpServer: EventEmitter;
    }) => Promise<void>;
    await configure({ httpServer });
    try {
      expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(404);
      httpServer.emit("close");
      await vi.waitFor(() => expect(fetch(`http://127.0.0.1:${port}/`)).rejects.toThrow());
    } finally {
      await stop(port);
    }
  });

  it("defines the origin for the development server alone", () => {
    const plugin = widgets("http://api:8080", 5199);
    const config = plugin.config as (
      c: unknown,
      e: { command: string; isPreview?: boolean },
    ) => { define: Record<string, string> };
    const key = "import.meta.env.NOVATRAIL_WIDGETS";
    expect(config({}, { command: "serve" }).define[key]).toBe('"http://127.0.0.1:5199"');
    expect(config({}, { command: "serve", isPreview: true }).define[key]).toBe('""');
    expect(config({}, { command: "build" }).define[key]).toBe('""');
  });
});
