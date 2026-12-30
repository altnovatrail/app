// The web folder of the app for iOS, which the native shell opens in place of a hosting: a build of
// app as it is — of `just build`, or a release's archive unpacked — with the two things a hosting
// gives it beside. /deployment.json, byte for byte, read by app's own rules for the shell's address
// first, so that a file app would refuse at its start stops here. And the whole policy of the
// build's csp.json: the shell sends no header, so the page carries it in a second <meta>. The page's
// viewport also reaches the window's edges, under the clock and the cutout, where the styles keep
// clear of them by themselves; a site's page keeps the browser's.
// `node scripts/shell.ts <build> <deployment.json> <folder>` writes the folder anew. Whoever builds
// the app runs this one script, app's own recipe and the rollout of a deployment alike: it imports
// nothing but this repository's own code, so Node alone runs it.
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { type Deployment, readDeployment } from "../src/config/deployment.ts";
import { MAX_BYTES } from "../src/config/load.ts";
import { SHELL_ORIGIN } from "../src/shell/shell.ts";
import { type Template, templateProblems, withWholePolicy } from "./csp.ts";

/** The deployment configuration as app reads it in the shell; refused with the reason. */
export function shellDeployment(bytes: Buffer): Deployment {
  if (bytes.byteLength > MAX_BYTES) {
    throw new Error(`deployment.json is larger than the ${MAX_BYTES} bytes app reads`);
  }
  let file: unknown;
  try {
    file = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error("deployment.json is not JSON");
  }
  const reading = readDeployment(file, SHELL_ORIGIN);
  if (reading.ok) return reading.deployment;
  const fields = reading.fields.map((field) => (field === "" ? "the file itself" : field));
  throw new Error(`deployment.json is refused by ${reading.refusedBy}: ${fields.join(", ")}`);
}

/** Where a path leads, past the links of its folders, whether or not it is there itself. */
function real(path: string): string {
  const full = resolve(path);
  if (existsSync(full)) return realpathSync(full);
  return join(real(dirname(full)), basename(full));
}

/** Whether a path is a folder or lies in it. */
function within(path: string, folder: string): boolean {
  return `${real(path)}${sep}`.startsWith(`${real(folder)}${sep}`);
}

const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1"';

/** The page with its viewport up to the window's edges; refused for a page of another viewport. */
function edgeToEdge(html: string): string {
  if (html.split(VIEWPORT).length !== 2) throw new Error("the page's viewport is not app's");
  return html.replace(VIEWPORT, `${VIEWPORT.slice(0, -1)}, viewport-fit=cover"`);
}

/** Whether nothing but an earlier web folder of the shell would go with the folder. */
function replaceable(folder: string): boolean {
  if (!existsSync(folder)) return true;
  const names = readdirSync(folder);
  const written = ["csp.json", "deployment.json", "index.html"];
  return names.length === 0 || written.every((name) => names.includes(name));
}

/** Writes the web folder of the shell from a build and a deployment configuration. */
export function writeShell(build: string, deployment: string, folder: string): void {
  // The folder is emptied first, and what it is made from must not go with it.
  if (within(build, folder) || within(folder, build) || within(deployment, folder)) {
    throw new Error(`${folder} is not apart from what it is made from`);
  }
  if (!replaceable(folder)) {
    throw new Error(`${folder} holds other files than a web folder of the shell: remove it first`);
  }
  if (existsSync(`${build}/deployment.json`)) {
    throw new Error(`${build} holds a deployment.json, and that file is the deployment's`);
  }
  const bytes = readFileSync(deployment);
  const { api, widgets, signIn } = shellDeployment(bytes);
  const template: unknown = JSON.parse(readFileSync(`${build}/csp.json`, "utf8"));
  const problems = templateProblems(template);
  if (problems.length > 0) throw new Error(`csp.json: ${problems.join("; ")}`);
  const page = edgeToEdge(
    withWholePolicy(readFileSync(`${build}/index.html`, "utf8"), template as Template, {
      api,
      widgets,
      authDomain: signIn.authDomain,
    }),
  );
  rmSync(folder, { recursive: true, force: true });
  cpSync(build, folder, { recursive: true });
  writeFileSync(`${folder}/index.html`, page);
  writeFileSync(`${folder}/deployment.json`, bytes);
}

/** The command: 0 once the folder is written, 1 with the reason when it is not, 2 for other words. */
export function run(args: readonly string[]): number {
  const [build, deployment, folder] = args;
  if (args.length !== 3 || !build || !deployment || !folder) {
    console.error("shell: the arguments are a build, its deployment.json and the folder to write");
    return 2;
  }
  try {
    writeShell(build, deployment, folder);
  } catch (error) {
    console.error(`shell: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  console.log(`shell: ${folder} written`);
  return 0;
}

if (import.meta.main) process.exit(run(process.argv.slice(2)));
