// A module's widget as app hosts it: the widgets' domain a build has, the address of a bundle there,
// and a kind's two files read from the package's device part — the bundle's file whole or refused,
// the handles of the class `show` alone; and the lessons open only where a widgets' domain is.
import { describe, expect, it } from "vitest";
import { DeviceFiles } from "../../packages/files.ts";
import { lessonsOpen } from "../../subjects/lessonsOpen.ts";
import { bundleOf, bundleSrc, readKind, showHandlesOf, widgetsOrigin } from "./widget.ts";

const DIGEST = `sha256:${"3".repeat(64)}`;
const BUNDLE = {
  kind: "cards",
  kind_version: "1.2",
  protocol: "1.2",
  digest: `sha256:${"4".repeat(64)}`,
  script: `sha256-${"A".repeat(43)}=`,
  style: `sha256-${"B".repeat(43)}=`,
};
const HANDLES = {
  handles: [
    { name: "highlight", class: "show" },
    { name: "undo", class: "move" },
    { name: 3, class: "show" },
    null,
  ],
};

/** The device part as api serves it: the files given, 404 for any other. */
function files(given: Record<string, string>) {
  return new DeviceFiles({
    api: "https://api.example.org",
    withdrawn: () => {},
    fetch: async (input) => {
      const url = String(input);
      const found = Object.entries(given).find(([end]) => url.endsWith(end));
      return found === undefined ? new Response("", { status: 404 }) : new Response(found[1]);
    },
  });
}

describe("a module's widget", () => {
  it("takes the widgets' domain the build names, an origin alone", () => {
    expect(widgetsOrigin({ NOVATRAIL_WIDGETS: "http://127.0.0.1:5174" })).toBe(
      "http://127.0.0.1:5174",
    );
    expect(widgetsOrigin({ NOVATRAIL_WIDGETS: "https://widgets.example.org/x" })).toBeUndefined();
    expect(widgetsOrigin({ NOVATRAIL_WIDGETS: "" })).toBeUndefined();
    expect(widgetsOrigin({})).toBeUndefined();
    expect(bundleSrc("http://127.0.0.1:5174", DIGEST, "cards")).toBe(
      `http://127.0.0.1:5174/packages/sha256-${"3".repeat(64)}/device/widgets/cards.html`,
    );
  });

  it("opens the lessons only where a widgets' domain is", () => {
    expect(lessonsOpen("http://127.0.0.1:5174")).toBe(true);
    expect(lessonsOpen(undefined)).toBe(false);
  });

  it("reads a bundle's file whole, and the handles of the class show alone", () => {
    expect(bundleOf(BUNDLE)).toEqual(BUNDLE);
    expect(Object.isFrozen(bundleOf(BUNDLE))).toBe(true);
    expect(bundleOf({ ...BUNDLE, script: 1 })).toBeUndefined();
    expect(bundleOf(null)).toBeUndefined();
    expect(bundleOf("x")).toBeUndefined();
    expect([...showHandlesOf(HANDLES)]).toEqual(["highlight"]);
    expect(showHandlesOf({ handles: "x" }).size).toBe(0);
    expect(showHandlesOf(undefined).size).toBe(0);
  });

  it("reads a kind's files from the device part, and refuses a kind whose bundle's file is none", async () => {
    const kind = await readKind(
      files({
        "widgets/cards.bundle.json": JSON.stringify(BUNDLE),
        "widgets/cards.handles.json": JSON.stringify(HANDLES),
      }),
      DIGEST,
      "cards",
    );
    expect(kind.bundle.kind).toBe("cards");
    expect([...kind.show]).toEqual(["highlight"]);
    // A handles file not there, or not JSON: no handle to show.
    const bare = await readKind(
      files({
        "widgets/cards.bundle.json": JSON.stringify(BUNDLE),
        "widgets/cards.handles.json": "{",
      }),
      DIGEST,
      "cards",
    );
    expect(bare.show.size).toBe(0);
    await expect(readKind(files({}), DIGEST, "cards")).rejects.toThrow(
      /no bundle of the kind cards/,
    );
    await expect(
      readKind(files({ "widgets/dots.bundle.json": JSON.stringify(BUNDLE) }), DIGEST, "dots"),
    ).rejects.toThrow(/no bundle of the kind dots/);
  });
});
