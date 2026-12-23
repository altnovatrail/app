// The widgets' domain of the comparison: a server of its own on 127.0.0.1, at another origin than
// the test's page, that serves the bundle of the kind the lesson by stages is over, `cards`, from
// the file of widgets' release in parts/widgets/, at the path of any package's device part and under
// the policy the protocol gives a bundle, as scripts/widgets-dev.ts serves a local run's from api.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import type { Locator } from "playwright";
import type { BrowserCommand } from "vitest/node";
import { handler } from "../scripts/widgets-dev.ts";

/** A file of a bundle, by the end of its address: from the release's files, 404 for any other. */
async function fromParts(input: string | URL | Request): Promise<Response> {
  const name = String(input).split("/").pop() ?? "";
  if (!/^cards\.(?:html|bundle\.json)$/.test(name)) return new Response("", { status: 404 });
  const file = fileURLToPath(new URL(`../parts/widgets/${name}`, import.meta.url));
  return new Response(new Uint8Array(await readFile(file)));
}

/** One domain for the whole run, on a port the system gives. */
let served: Promise<string> | undefined;

export const widgetsDomain: BrowserCommand<[]> = () => {
  served ??= new Promise((resolve, reject) => {
    const server = createServer(handler("https://parts.invalid", fromParts));
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      // The run ends without waiting for it.
      server.unref();
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
  return served;
};

/** The frame of the widget that stands on the page. */
async function widgetFrame(ctx: Parameters<BrowserCommand<[]>>[0]) {
  const origin = await served;
  const frame = ctx.page
    .frames()
    .find((each) => origin !== undefined && each.url().startsWith(origin));
  if (frame === undefined) throw new Error("no widget stands on the page");
  return frame;
}

/** Waits till the widget has drawn a card with these words: its letter, or its text. */
export const widgetShown: BrowserCommand<[card: string]> = async (ctx, card) => {
  const { origin } = new URL((await served) ?? "https://parts.invalid");
  const deadline = Date.now() + 20_000;
  while (!ctx.page.frames().some((each) => each.url().startsWith(origin))) {
    if (Date.now() > deadline) throw new Error("no widget came");
    await new Promise((later) => setTimeout(later, 50));
  }
  const frame = await widgetFrame(ctx);
  await frame.locator("g.card", { hasText: card }).first().waitFor();
};

/**
 * Taps the widget's part by the mouse: its card with these words, or a cell of its table by the
 * card's letter and its column's heading. Whether the lesson took it is the test's to see.
 */
export const widgetTap: BrowserCommand<[card: string, column?: string]> = async (
  ctx,
  card,
  column,
) => {
  const frame = await widgetFrame(ctx);
  const middle = async (place: Locator) => {
    await place.waitFor();
    const box = await place.boundingBox();
    if (box === null) throw new Error(`no part ${card} ${column ?? ""}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const text = (words: string) => frame.locator("g.table text", { hasText: words }).first();
  const at =
    column === undefined
      ? await middle(frame.locator("g.card", { hasText: card }).first().locator("rect.face"))
      : { x: (await middle(text(column))).x, y: (await middle(text(card))).y };
  await ctx.page.mouse.click(at.x, at.y);
};

/** Draws a stroke by the mouse through these points of the test's page. */
export const mouseStroke: BrowserCommand<
  [points: readonly (readonly [x: number, y: number])[]]
> = async (ctx, points) => {
  const page = await ctx.iframe.owner().boundingBox();
  if (page === null) throw new Error("the test's page is not drawn");
  const [first, ...rest] = points.map(([x, y]) => [page.x + x, page.y + y] as const);
  if (first === undefined) return;
  await ctx.page.mouse.move(...first);
  await ctx.page.mouse.down();
  for (const point of rest) await ctx.page.mouse.move(...point);
  await ctx.page.mouse.up();
};
