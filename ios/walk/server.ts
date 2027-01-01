// The servers beside the app on the walk, on this machine alone: api on 8443, with the walk's own
// two doors, /walk/eyes for the page and /walk/hand for the finger, and the widgets' domain on 8444.
// api's answers are recorded from a real api on the stub of tutor and given again: a request is
// matched by its method and its fields, IDs and pictures aside; an ID the app made up itself is put
// in place of the one it made up when the answers were recorded. So what is checked here is the
// app, not api: its CORS is repeated from api's own code, and a wrong request may get a right answer.
import { readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer, type Server } from "node:https";
import { gunzipSync, gzipSync } from "node:zlib";
import { AccountService } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { AttemptService } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { DebugService } from "@altnovatrail/contracts/novatrail/api/v1/debug_pb.js";
import { LearningService } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { LegalService } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import { PackageService } from "@altnovatrail/contracts/novatrail/api/v1/package_pb.js";
import { PaperService } from "@altnovatrail/contracts/novatrail/api/v1/paper_pb.js";
import { ProgressService } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { WorkService } from "@altnovatrail/contracts/novatrail/api/v1/work_pb.js";
import {
  type DescMethod,
  type DescService,
  fromBinary,
  fromJson,
  type JsonValue,
  toBinary,
  toJson,
} from "@bufbuild/protobuf";
import { handler } from "../../scripts/widgets-dev.ts";

export const API_PORT = 8443;
export const WIDGETS_PORT = 8444;

/** The methods of api by their paths. */
export const METHODS = new Map<string, DescMethod>();
for (const service of [
  AccountService,
  AttemptService,
  DebugService,
  LearningService,
  LegalService,
  ModuleService,
  PackageService,
  PaperService,
  ProgressService,
  WorkService,
] as DescService[]) {
  for (const method of service.methods) METHODS.set(`${service.typeName}/${method.name}`, method);
}

/** One answer of api: to which request, with its pictures and codes left out, and what it said. */
export interface Taken {
  readonly method: string;
  readonly ask: JsonValue;
  readonly status: number;
  readonly type: string;
  /** The message as JSON; of a refusal, Connect's own JSON. */
  readonly answer: JsonValue;
}

/** What was recorded: each leg's answers in their order, and the files of packages by their paths. */
export interface Recording {
  readonly legs: Record<string, Taken[]>;
  readonly files: Record<string, { readonly type: string; readonly body: string }>;
}

export const readRecording = (file: string): Recording =>
  JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"));

/** The same recording gives the same bytes. */
export function writeRecording(file: string, recording: Recording): void {
  const files = Object.fromEntries(
    Object.entries(recording.files).sort(([one], [other]) => (one < other ? -1 : 1)),
  );
  const text = JSON.stringify({ legs: recording.legs, files });
  writeFileSync(file, gzipSync(text, { level: 9 }));
}

const ID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g;
const TIME = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;

/** A request as it is kept: no bytes, and no code of an invitation, which opens an account. */
export function kept(value: JsonValue, method: DescMethod["input"]): JsonValue {
  const bytes = new Set<string>();
  const seen = new Set<unknown>();
  const gather = (type: DescMethod["input"]) => {
    if (seen.has(type)) return;
    seen.add(type);
    for (const field of type.fields) {
      if (field.message !== undefined) gather(field.message);
      // A scalar of the type `bytes`.
      if (field.scalar === 12) bytes.add(field.jsonName);
    }
  };
  gather(method);
  const clean = (one: JsonValue, name: string): JsonValue => {
    if (Array.isArray(one)) return one.map((each) => clean(each, name));
    if (typeof one === "object" && one !== null) {
      return Object.fromEntries(Object.entries(one).map(([key, each]) => [key, clean(each, key)]));
    }
    return bytes.has(name) || name === "inviteCode" ? "" : one;
  };
  return clean(value, "");
}

/** What of a request tells it from another of its method: not who asks, nor when, nor how long. */
const keyOf = (ask: JsonValue): string =>
  JSON.stringify(ask, (name, value) => {
    if (typeof value !== "string") return typeof value === "number" ? 0 : value;
    if (TIME.test(value) || /^[\d.]+s$/.test(value) || /(?:millis)|(?:ms$)/i.test(name)) return "";
    return value.replace(ID, "");
  });

/** Every string of a value, by its path. */
function strings(value: JsonValue, path = "", found = new Map<string, string>()) {
  if (typeof value === "string") found.set(path, value);
  else if (typeof value === "object" && value !== null) {
    for (const [key, each] of Object.entries(value)) strings(each, `${path}/${key}`, found);
  }
  return found;
}

/** Gives a leg's answers again, each once in its order, and the last of its kind after. */
export class Replay {
  private readonly used = new Set<Taken>();
  /** The IDs the app made up at the recording, each with the one it has made up now. */
  private readonly now = new Map<string, string>();
  private readonly recorded: Set<string>;
  private readonly taken: readonly Taken[];
  private readonly others: readonly Taken[];
  readonly misses: string[] = [];

  /** The answers of the leg, and those of the other legs for what this one asked only now. */
  constructor(taken: readonly Taken[], others: readonly Taken[] = []) {
    this.taken = taken;
    this.others = others;
    this.recorded = new Set(JSON.stringify([taken, others]).match(ID));
  }

  answer(method: string, ask: JsonValue): Taken | undefined {
    const of = (list: readonly Taken[]) => list.filter((one) => one.method === method);
    const [own, theirs] = [of(this.taken), of(this.others)];
    const key = keyOf(ask);
    const asked = (list: readonly Taken[]) => list.filter((one) => keyOf(one.ask) === key);
    const exact = asked(own).length > 0 ? asked(own) : asked(theirs);
    const same = own.length > 0 ? own : theirs;
    const fresh = (list: readonly Taken[]) => list.find((one) => !this.used.has(one));
    const found = fresh(exact) ?? exact.at(-1) ?? fresh(same) ?? same.at(-1);
    if (exact.length === 0)
      this.misses.push(`${method} ${found ? "near" : "none"} ${key.slice(0, 200)}`);
    if (found === undefined) return undefined;
    this.used.add(found);
    const live = strings(ask);
    for (const [path, before] of strings(found.ask)) {
      const after = live.get(path)?.match(ID) ?? [];
      (before.match(ID) ?? []).forEach((id, n) => {
        const made = after[n];
        if (made !== undefined && made !== id && !this.recorded.has(made)) this.now.set(id, made);
      });
    }
    const said = JSON.stringify(found.answer).replace(ID, (id) => this.now.get(id) ?? id);
    return { ...found, answer: JSON.parse(said) };
  }
}

/** The real api a recording is made from. */
export interface Upstream {
  readonly url: string;
  readonly token: () => Promise<string>;
  /** The lesson asked for in place of the one the page asks for, which may be shut yet. */
  lesson?: string | undefined;
}

export interface Doors {
  /** Answers a question of the page or of the hand: the next thing to do, or nothing yet. */
  readonly eyes: (said: Record<string, unknown>) => Promise<unknown>;
  readonly hand: (said: Record<string, unknown>) => Promise<unknown>;
}

export interface Served {
  /** The leg whose answers are given, or taken when there is an upstream. */
  begin(leg: string): void;
  /** What asked for more than was recorded, since the leg began. */
  misses(): readonly string[];
  /** What the page has asked since the leg began, each with how it was answered and how long it took. */
  asked(): readonly string[];
  /** While cut, no request is answered but the walk's own. */
  cut: boolean;
  close(): void;
}

async function bodyOf(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

/** api's own answers of CORS, as internal/server/cors.go of api gives them to an origin it knows. */
function cors(
  request: IncomingMessage,
  response: ServerResponse,
  origins: readonly string[],
): boolean {
  response.setHeader("Vary", "Origin");
  const origin = origins.find((one) => one === request.headers.origin);
  if (origin === undefined) return false;
  response.setHeader("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS" && request.headers["access-control-request-method"]) {
    response
      .writeHead(204, {
        "Access-Control-Allow-Methods": "GET, POST",
        "Access-Control-Allow-Headers":
          "Authorization, Content-Type, Connect-Protocol-Version, Connect-Timeout-Ms",
        "Access-Control-Max-Age": "7200",
      })
      .end();
    return true;
  }
  response.setHeader("Access-Control-Expose-Headers", "Retry-After");
  return false;
}

/** Starts the servers with the certificate of localhost; the recording is written to in place. */
export async function serve(options: {
  readonly tls: { readonly key: Buffer; readonly cert: Buffer };
  readonly origins: readonly string[];
  readonly recording: Recording;
  readonly doors: Doors;
  readonly upstream?: Upstream;
}): Promise<Served> {
  const { recording, doors, upstream } = options;
  let leg = "";
  let replay = new Replay([]);
  const served = { cut: false };
  let asked: string[] = [];
  const clock = () => new Date().toISOString().slice(14, 23);
  /** Notes a request as it comes, and again as it is over: one that hangs is seen by the first alone. */
  const noted = (request: IncomingMessage, response: ServerResponse, of = "") => {
    const { pathname } = new URL(request.url ?? "/", `https://localhost:${API_PORT}`);
    if (pathname.startsWith("/walk/")) return;
    const began = Date.now();
    const what = `${clock()} ${of}${request.method} ${pathname.split("/").slice(-2).join("/")}`;
    const mine = asked;
    const at = mine.push(`${what}: not answered`) - 1;
    response.once("close", () => {
      const how = response.writableFinished ? `${response.statusCode}` : "the connection was lost";
      mine[at] = `${what}: ${how}, ${Date.now() - began} ms`;
    });
  };

  const file = async (path: string): Promise<{ type: string; body: Buffer } | undefined> => {
    const had = recording.files[path];
    if (had !== undefined) return { type: had.type, body: Buffer.from(had.body, "base64") };
    if (upstream === undefined) return undefined;
    const safe = path.split("/").map(encodeURIComponent).join("/");
    const got = await fetch(new URL(safe, upstream.url));
    if (!got.ok) return undefined;
    const body = Buffer.from(await got.arrayBuffer());
    const type = got.headers.get("content-type") ?? "application/octet-stream";
    recording.files[path] = { type, body: body.toString("base64") };
    return { type, body };
  };

  async function take(method: string, desc: DescMethod, sent: Buffer): Promise<Taken> {
    const { url, token, lesson } = upstream as Upstream;
    let body = sent;
    const message = fromBinary(desc.input, sent) as unknown as Record<string, unknown>;
    if (method.endsWith("/OpenLesson") && lesson !== undefined) {
      Object.assign(message, { lesson, choiceId: "" });
      body = Buffer.from(toBinary(desc.input, message as never));
    }
    const got = await fetch(`${url}/${desc.parent.typeName}/${desc.name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/proto",
        "Connect-Protocol-Version": "1",
        Authorization: `Bearer ${await token()}`,
      },
      body: new Uint8Array(body),
    });
    const bytes = Buffer.from(await got.arrayBuffer());
    const type = got.headers.get("content-type") ?? "";
    const answer = got.ok
      ? toJson(desc.output, fromBinary(desc.output, bytes))
      : (JSON.parse(bytes.toString("utf8") || "{}") as JsonValue);
    const taken = {
      method,
      ask: kept(toJson(desc.input, fromBinary(desc.input, sent)), desc.input),
      status: got.status,
      type,
      answer,
    };
    recording.legs[leg]?.push(taken);
    return taken;
  }

  async function api(request: IncomingMessage, response: ServerResponse): Promise<void> {
    noted(request, response);
    if (cors(request, response, options.origins)) return;
    const url = new URL(request.url ?? "/", `https://localhost:${API_PORT}`);
    const sent = await bodyOf(request);
    if (url.pathname.startsWith("/walk/")) {
      const said = JSON.parse(sent.toString("utf8") || "{}") as Record<string, unknown>;
      const door = url.pathname === "/walk/eyes" ? doors.eyes : doors.hand;
      const next = await door(said);
      if (next === undefined) response.writeHead(204).end();
      else
        response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(next));
      return;
    }
    if (served.cut) {
      request.socket.destroy();
      return;
    }
    if (url.pathname.startsWith("/packages/")) {
      const found = await file(url.pathname);
      if (found === undefined) response.writeHead(404).end();
      else response.writeHead(200, { "Content-Type": found.type }).end(found.body);
      return;
    }
    const method = url.pathname.slice(1);
    const desc = METHODS.get(method);
    if (desc === undefined) {
      response.writeHead(404).end();
      return;
    }
    const message =
      request.method === "GET"
        ? Buffer.from(url.searchParams.get("message") ?? "", "base64url")
        : sent;
    const taken =
      upstream === undefined
        ? replay.answer(
            method,
            kept(toJson(desc.input, fromBinary(desc.input, message)), desc.input),
          )
        : await take(method, desc, message);
    if (taken === undefined) {
      const none = { code: "unavailable", message: "the recording has no such answer" };
      response.writeHead(503, { "Content-Type": "application/json" }).end(JSON.stringify(none));
      return;
    }
    const body =
      taken.status === 200
        ? toBinary(desc.output, fromJson(desc.output, taken.answer))
        : JSON.stringify(taken.answer);
    response.writeHead(taken.status, { "Content-Type": taken.type }).end(body);
  }

  const listening = (
    port: number,
    work: (request: IncomingMessage, response: ServerResponse) => unknown,
  ) =>
    new Promise<Server>((resolve, reject) => {
      const server = createServer(options.tls, (request, response) => {
        Promise.resolve(work(request, response)).catch((reason: unknown) => {
          const what = `${request.url?.slice(0, 120)}: ${String(reason)}`;
          console.log(`server: ${what.replace(/[\r\n]/g, " ")}`);
          response.destroy();
        });
      });
      server.once("error", reject);
      // The simulator is on the machine's own network.
      server.listen(port, "127.0.0.1", () => resolve(server));
    });
  const bundles = handler("https://parts.invalid", async (input) => {
    const found = await file(new URL(String(input)).pathname);
    return new Response(found && new Uint8Array(found.body), { status: found ? 200 : 404 });
  });
  const servers = [
    await listening(API_PORT, api),
    await listening(WIDGETS_PORT, (request, response) => {
      noted(request, response, "a widget, ");
      return bundles(request, response);
    }),
  ];
  // A widget that never comes: whether the system came for it at all, and whether it took the certificate.
  const widgets = servers[1] as Server;
  widgets.on("connection", () => asked.push(`${clock()} a widget, a connection`));
  widgets.on("secureConnection", () => asked.push(`${clock()} a widget, the certificate taken`));
  widgets.on("tlsClientError", (reason: Error) => {
    asked.push(`${clock()} a widget, no secure connection: ${reason.message}`);
  });
  return {
    begin(name) {
      leg = name;
      asked = [];
      if (upstream === undefined) {
        const language = name.slice(0, name.indexOf("/") + 1);
        const others = Object.entries(recording.legs).filter(
          ([leg]) => leg !== name && leg.startsWith(language),
        );
        replay = new Replay(
          recording.legs[name] ?? [],
          others.flatMap(([, taken]) => taken),
        );
      } else recording.legs[name] = [];
    },
    misses: () => replay.misses,
    asked: () => asked,
    get cut() {
      return served.cut;
    },
    set cut(value) {
      served.cut = value;
    },
    close() {
      for (const server of servers) {
        server.close();
        server.closeAllConnections();
      }
    },
  };
}
