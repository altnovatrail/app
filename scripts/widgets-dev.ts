// The widgets' domain of a local run, as a plain static host serves one: a server of its own on
// 127.0.0.1, at another origin than the page's, that serves a kind's bundle at the path of the
// package's device part that pins it, `/packages/sha256-<hex>/device/widgets/<kind>.html`. It takes
// the bundle and its bundle's file from api, as app takes the device part's files; checks the
// bundle against the digest its file names; and sends it as a page under the policy the protocol
// gives a bundle, its one script's and its one look's hashes from that file, and nothing looser.
// Anything else is 404. api itself serves a bundle as bytes alone, its origin being no widgets'
// domain. The development server starts it and defines the origin as NOVATRAIL_WIDGETS for the
// page; neither the build nor `vite preview` does, so a release's build has none.
import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Plugin } from "vite";

/** The widgets' domain of a local run: its port on 127.0.0.1, beside the page's 5173. */
export const WIDGETS_PORT = 5174;

/** The path of a bundle, with its package's digest and its kind. */
const BUNDLE = /^\/packages\/(sha256-[0-9a-f]{64})\/device\/widgets\/([a-z][a-z0-9-]*)\.html$/;

/** The characters of a package's digest in hex, and of a kind's name. */
const HEX = "0123456789abcdef";
const KIND = "abcdefghijklmnopqrstuvwxyz0123456789-";

/**
 * A part of the path taken anew from the characters of `alphabet`: the request reaches api at a
 * URL built of the server's own characters, never of the page's, though BUNDLE has already held
 * the part to them.
 */
function ofAlphabet(text: string, alphabet: string): string {
  return Array.from(text, (c) => alphabet.charAt(alphabet.indexOf(c))).join("");
}

/** The members of a bundle's file the server reads. */
interface BundleFile {
  readonly digest: string;
  readonly script: string;
  readonly style: string;
}

/** The protocol's policy of a bundle, by the hashes of its one script and its one look. */
export function bundlePolicy(bundle: BundleFile): string {
  return [
    "default-src 'none'",
    `script-src '${bundle.script}'`,
    `style-src '${bundle.style}'`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

/** A bundle's file read, if its members are those the policy and the digest need. */
export function bundleFileOf(text: string): BundleFile | undefined {
  try {
    const file = JSON.parse(text) as Partial<Record<keyof BundleFile, unknown>> | null;
    const hash = /^sha256-[A-Za-z0-9+/]{43}=$/;
    if (
      typeof file?.digest === "string" &&
      /^sha256:[0-9a-f]{64}$/.test(file.digest) &&
      typeof file.script === "string" &&
      hash.test(file.script) &&
      typeof file.style === "string" &&
      hash.test(file.style)
    ) {
      return { digest: file.digest, script: file.script, style: file.style };
    }
  } catch {
    // No JSON: no bundle's file.
  }
  return undefined;
}

/** What the server answers for a path: the bundle as a page and its policy, or why not. */
export type Answer =
  | { readonly status: 200; readonly html: Uint8Array; readonly policy: string }
  | { readonly status: 404 | 502; readonly reason: string };

/** A bundle by its path, from api at `api`, checked against its file; `fetch` is the server's. */
export async function bundleAt(
  path: string,
  api: string,
  fetcher: typeof fetch = fetch,
): Promise<Answer> {
  const found = BUNDLE.exec(path);
  if (found === null) return { status: 404, reason: "not a bundle's path" };
  const [, named = "", asked = ""] = found;
  const digest = `sha256-${ofAlphabet(named.slice("sha256-".length), HEX)}`;
  const kind = ofAlphabet(asked, KIND);
  let root = api;
  while (root.endsWith("/")) root = root.slice(0, -1);
  const base = `${root}/packages/${digest}/device/widgets/${kind}`;
  const [html, file] = await Promise.all([fetcher(`${base}.html`), fetcher(`${base}.bundle.json`)]);
  if (html.status === 404 || file.status === 404) return { status: 404, reason: "no such bundle" };
  if (!html.ok || !file.ok)
    return { status: 502, reason: `api answered ${html.status}, ${file.status}` };
  const bundle = bundleFileOf(await file.text());
  if (bundle === undefined) return { status: 502, reason: "the bundle's file is none" };
  const bytes = new Uint8Array(await html.arrayBuffer());
  const sum = `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
  if (sum !== bundle.digest)
    return { status: 502, reason: "the bundle is not the one its file pins" };
  return { status: 200, html: bytes, policy: bundlePolicy(bundle) };
}

/** The server's handler: GET of a bundle's path alone. */
export function handler(api: string, fetcher: typeof fetch = fetch) {
  return (request: IncomingMessage, response: ServerResponse) => {
    const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
    const answer: Promise<Answer> =
      request.method === "GET"
        ? bundleAt(path, api, fetcher).catch((reason: unknown) => ({
            status: 502 as const,
            reason: String(reason),
          }))
        : Promise.resolve({ status: 404, reason: "GET alone" });
    void answer.then((sent) => {
      if (sent.status !== 200) {
        response
          .writeHead(sent.status, { "Content-Type": "text/plain", "Cache-Control": "no-store" })
          .end(sent.reason);
        return;
      }
      response
        .writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": sent.policy,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        })
        .end(sent.html);
    });
  };
}

/** Starts the widgets' domain on 127.0.0.1:`port`, taking the bundles from api at `api`. */
export function listen(api: string, port: number = WIDGETS_PORT): Promise<Server> {
  const server = createServer(handler(api));
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

/** The widgets' domain each port of this process runs. */
const running = new Map<number, Server>();

/** Ends the widgets' domain on `port`, its open connections too, so the port is free at once. */
export function stop(port: number): Promise<void> {
  const server = running.get(port);
  running.delete(port);
  if (server === undefined) return Promise.resolve();
  return new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
}

/**
 * The widgets' domain on `port` started anew. Vite restarting starts the new server's plugins
 * before it closes the old server, which still holds the port.
 */
export async function restarted(api: string, port: number = WIDGETS_PORT): Promise<Server> {
  await stop(port);
  const server = await listen(api, port);
  running.set(port, server);
  return server;
}

/**
 * The plugin: on the development server alone, the page learns the widgets' origin as
 * NOVATRAIL_WIDGETS, and the widgets' domain starts beside it and stops with it.
 */
export function widgets(api: string, port: number = WIDGETS_PORT): Plugin {
  const origin = `http://127.0.0.1:${port}`;
  return {
    name: "app:widgets",
    config(_, { command, isPreview }) {
      const serving = command === "serve" && isPreview !== true;
      return {
        define: { "import.meta.env.NOVATRAIL_WIDGETS": JSON.stringify(serving ? origin : "") },
      };
    },
    async configureServer(dev) {
      const server = await restarted(api, port);
      dev.httpServer?.once("close", () => {
        if (running.get(port) === server) void stop(port);
      });
    },
  };
}
