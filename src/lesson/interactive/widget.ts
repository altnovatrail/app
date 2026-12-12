// A module's widget as app hosts it through canvas: the widgets' domain the bundle is served from,
// the address of a kind's bundle there by the package's digest, and the kind's two files of the
// package's device part — its bundle's file, which pins the bundle by its digest and the hashes of
// its policy, and its handles file, whose classes say which handle a lesson's hint may call. The
// widgets' domain is a registrable domain of its own, never api's, which serves a bundle as bytes
// alone; the deployment configuration names it. No DOM.
import type { WidgetBundle } from "@altnovatrail/spec/canvas";
import { type DeviceFiles, fileUrl } from "../../packages/files.ts";

/** The address of a kind's bundle on the widgets' domain, by the package that pins it. */
export function bundleSrc(origin: string, digest: string, kind: string): string {
  return fileUrl(origin, digest, `widgets/${kind}.html`);
}

/** A kind as the package pins it: its bundle's file, and the names of its handles of the class `show`. */
export interface Kind {
  readonly bundle: WidgetBundle;
  readonly show: ReadonlySet<string>;
}

/** The members of a bundle's file the element takes, each a string; anything else is no bundle. */
const BUNDLE_MEMBERS = ["kind", "kind_version", "protocol", "digest", "script", "style"] as const;

/** A bundle's file read, or undefined when it is not one. */
export function bundleOf(json: unknown): WidgetBundle | undefined {
  if (typeof json !== "object" || json === null) return undefined;
  const file = json as Record<string, unknown>;
  if (!BUNDLE_MEMBERS.every((member) => typeof file[member] === "string")) return undefined;
  return Object.freeze(
    Object.fromEntries(BUNDLE_MEMBERS.map((member) => [member, file[member]])),
  ) as unknown as WidgetBundle;
}

/** The names of the handles of the class `show` in a handles file; none in one that is not such. */
export function showHandlesOf(json: unknown): ReadonlySet<string> {
  const handles =
    typeof json === "object" && json !== null ? (json as { handles?: unknown }).handles : undefined;
  if (!Array.isArray(handles)) return new Set();
  return new Set(
    handles.flatMap((handle: unknown) => {
      if (typeof handle !== "object" || handle === null) return [];
      const { name, class: kind } = handle as { name?: unknown; class?: unknown };
      return typeof name === "string" && kind === "show" ? [name] : [];
    }),
  );
}

/** A kind's two files from the package's device part; refused when the bundle's file is none. */
export async function readKind(files: DeviceFiles, digest: string, kind: string): Promise<Kind> {
  const [bundleText, handlesText] = await Promise.all([
    files.text(digest, `widgets/${kind}.bundle.json`),
    files.text(digest, `widgets/${kind}.handles.json`),
  ]);
  const bundle = bundleOf(parsed(bundleText));
  if (bundle === undefined || bundle.kind !== kind) {
    throw new Error(`the package pins no bundle of the kind ${kind}`);
  }
  return { bundle, show: showHandlesOf(parsed(handlesText)) };
}

function parsed(text: string | undefined): unknown {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
