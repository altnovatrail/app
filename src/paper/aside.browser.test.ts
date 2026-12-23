// Where the tutor's open window stands over a sheet of its own parts, by the room for the card, and
// how the sheet makes room for it: moved sideways, drawn back in scale, or scrolled up over a window
// from below; and the way back, but for what the learner has changed since.

import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";
import { type Aside, giveBack, makeRoom, placeOver, useTutorPlace } from "./aside.ts";
import { PAPER_LETTERS } from "./statement.ts";

interface Card {
  readonly left: number;
  readonly top?: number;
  readonly width: number;
  /** The height of its picture, and of the options under it. */
  readonly height?: number;
  readonly options?: number;
  /** A widget's panel under the picture, wider than the paper. */
  readonly widget?: { readonly left: number; readonly width: number };
}

type Host = HTMLElement & { zoom?: number; tracing?: { at: [number, number]; hidden: boolean } };

/** A sheet as the element lays it: the bar of tools to 68, the card, and a zoom that scales it all. */
function sheetWith(card: Card, zooms = true) {
  const main = document.createElement("main");
  main.innerHTML = `<div class="nt-top" style="position: fixed; top: 0; height: 60px"></div>`;
  const host = document.createElement("div") as Host;
  host.style.cssText = "position: fixed; inset: 0";
  main.append(host);
  document.body.append(main);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<div class="viewport" style="position: absolute; inset: 0; overflow: auto">
      <div class="column" style="position: relative">
        <div class="tracing-cover"></div><div class="widget-panel"></div>
        <div class="tracing-choices"><div class="options"></div></div>
      </div>
    </div>`;
  const { left, width, top = 100, height = 300, options = 0, widget } = card;
  let zoom = 1;
  const lay = () => {
    const box = (part: string, x: number, y: number, w: number, h: number) => {
      (root.querySelector(part) as HTMLElement).style.cssText =
        `position: absolute; left: ${x * zoom}px; top: ${y * zoom}px; width: ${w * zoom}px; height: ${h * zoom}px`;
    };
    box(".column", 0, 0, 3000, 4000);
    (root.querySelector(".column") as HTMLElement).style.position = "relative";
    box(".tracing-cover", left, top, width, height);
    box(".widget-panel", widget?.left ?? 0, top, widget?.width ?? 0, widget === undefined ? 0 : 50);
    box(".tracing-choices", left, top + height, width, options);
    box(".options", 0, 0, width, options);
  };
  lay();
  if (zooms) {
    Object.defineProperty(host, "zoom", {
      get: () => zoom,
      set: (to: number) => {
        zoom = to;
        lay();
      },
    });
  }
  const viewport = root.querySelector(".viewport") as HTMLElement;
  const at = (part = ".tracing-cover") => {
    const { left, right, top, bottom } = (
      root.querySelector(part) as HTMLElement
    ).getBoundingClientRect();
    return { left, right, top, bottom };
  };
  return { host, viewport, at };
}

const settled = (viewport: HTMLElement, left: number, top = 0) =>
  expect
    .poll(() => [Math.round(viewport.scrollLeft), Math.round(viewport.scrollTop)])
    .toEqual([left, top]);
const room = (host: Host, was?: Aside): Aside => {
  const place = placeOver(host);
  const aside = place === undefined ? undefined : makeRoom(host, place, was);
  if (aside === undefined) throw new Error("no room made");
  return aside;
};
const frames = () => new Promise((done) => setTimeout(done, 350));

/** The screen's hold of the sheet, its tutor's window `open` or not. */
const held = (host: Host, open = true) => {
  const element = { current: host as unknown as CanvasElement };
  return renderHook(({ shown }) => useTutorPlace(element, "t", shown), {
    initialProps: { shown: open },
  });
};
const pen = (type: string, to: EventTarget, pointerId = 1) =>
  to.dispatchEvent(
    new PointerEvent(type, { pointerId, pointerType: "pen", isPrimary: true, bubbles: true }),
  );
/** The size of a part of the sheet, as the element lays it: none hides it. */
const sized = (host: Host, part: string, width: number, height: number) => {
  const found = host.shadowRoot?.querySelector(part) as HTMLElement;
  found.style.width = `${width}px`;
  found.style.height = `${height}px`;
};

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("where the tutor's window goes", () => {
  it.each([
    // On an iPad held flat the room beside the window is 686 wide, and 1 / 0.85 of it drawn back.
    { size: [1194, 834], width: 686, place: "beside" },
    { size: [1194, 834], width: 806, place: "beside" },
    { size: [1194, 834], width: 809, place: "below" },
    { size: [1194, 834], width: 806, zooms: false, place: "below" },
    { size: [1024, 768], width: 800, place: "below" },
    { size: [834, 1194], width: 734, place: "below" },
    // No width of the window is a border: a small card has the window beside it.
    { size: [834, 1194], width: 300, place: "beside" },
    { size: [390, 664], width: 277, place: "below" },
    // A phone on its side has no height for a window from below.
    { size: [844, 390], width: 600, place: "beside" },
    // One as low and narrow too has no width for a window beside the card either.
    { size: [320, 256], width: 220, place: "below" },
  ] as const)(
    "is $place a card $width wide at $size",
    async ({ size: [w, h], width, place, ...rest }) => {
      await page.viewport(w, h);
      expect(placeOver(sheetWith({ left: 90, width }, !("zooms" in rest)).host)).toBe(place);
    },
  );

  it("waits for a card, and goes by the room alone over a hidden one", async () => {
    await page.viewport(1194, 834);
    expect(placeOver(document.createElement("div"))).toBeUndefined();
    const { host } = sheetWith({ left: 90, width: 0 });
    expect(placeOver(host)).toBeUndefined();
    expect(makeRoom(host, "beside")).toBeUndefined();
    host.tracing = { at: [0, 0], hidden: true };
    expect(placeOver(host)).toBe("beside");
    await page.viewport(834, 1194);
    expect(placeOver(host)).toBe("below");
  });

  it("draws no letters back under 12 px", async () => {
    await page.viewport(1194, 834);
    const { host } = sheetWith({ left: 90, width: 760 });
    host.style.setProperty(PAPER_LETTERS, "7");
    expect(placeOver(host)).toBe("beside");
    // At 760 wide they are 12.35 px, and 12 are 0.97 of it.
    host.style.setProperty(PAPER_LETTERS, "6.5");
    expect(placeOver(host)).toBe("below");
  });
});

describe("the sheet beside the tutor's window", () => {
  it("brings the card 12 clear of the window, and back", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith({ left: 554, width: 624 });
    const aside = room(host);
    await settled(viewport, 1178 + 12 - 778);
    expect(host.zoom).toBe(1);
    giveBack(host, aside);
    await settled(viewport, 0);
  });

  it("draws a card wider than the room back in scale, its top where it stood, and gives the scale back", async () => {
    await page.viewport(1194, 834);
    const { host, viewport, at } = sheetWith({ left: 378, top: 500, width: 800 });
    viewport.scrollTop = 200;
    const aside = room(host);
    await expect.poll(() => host.zoom).toBe(0.857);
    expect(at().left).toBeGreaterThanOrEqual(79);
    expect(at().right).toBeLessThanOrEqual(767);
    expect(Math.abs(at().top - 300)).toBeLessThanOrEqual(1);
    giveBack(host, aside);
    await settled(viewport, 0, 200);
    await expect.poll(() => host.zoom).toBe(1);
  });

  it("goes by the widget's panel too, where it is wider than the paper", async () => {
    await page.viewport(1194, 834);
    const { host, at } = sheetWith({ left: 554, width: 624, widget: { left: 420, width: 758 } });
    room(host);
    await expect.poll(() => Math.abs(at(".widget-panel").right - 766)).toBeLessThanOrEqual(1);
    expect(host.zoom).toBeLessThan(1);
  });

  it("moves nothing where the card is clear already", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith({ left: 90, width: 600 });
    room(host);
    await frames();
    expect([host.zoom, viewport.scrollLeft]).toEqual([1, 0]);
  });

  it("leaves the learner their own zoom, and their own scroll at the scale it was", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith({ left: 378, width: 800 });
    let aside = room(host);
    await expect.poll(() => host.zoom).toBe(0.857);
    await frames();
    host.zoom = 1.5;
    giveBack(host, aside);
    await frames();
    expect(host.zoom).toBe(1.5);
    host.zoom = 1;
    viewport.scrollTo({ left: 0, top: 0, behavior: "instant" });
    aside = room(host);
    await expect.poll(() => host.zoom).toBe(0.857);
    await frames();
    viewport.scrollTo({ left: aside.to.left, top: 857, behavior: "instant" });
    giveBack(host, aside);
    await settled(viewport, 0, 1000);
    await expect.poll(() => host.zoom).toBe(1);
  });

  it("goes back from where it is on its way, and stands at once as the learner touches it", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith({ left: 378, width: 800 });
    const aside = room(host);
    giveBack(host, aside);
    await frames();
    expect([host.zoom, viewport.scrollLeft]).toEqual([1, 0]);
    room(host);
    host.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(host.zoom).toBe(0.857);
  });

  it("goes back to the learner's zoom though they scrolled before the options opened", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith({ left: 378, width: 800 });
    const first = room(host);
    await expect.poll(() => host.zoom).toBe(0.857);
    await frames();
    viewport.scrollTo({ left: first.to.left, top: 60, behavior: "instant" });
    const then = makeRoom(host, "beside", first);
    expect(then?.from).toMatchObject({ zoom: 1, left: 0, top: 60 / 0.857 });
    if (then !== undefined) giveBack(host, then);
    await settled(viewport, 0, 70);
    await expect.poll(() => host.zoom).toBe(1);
  });

  it("draws a card still too wide back no further as its options open, and leaves a zoom of the learner's", async () => {
    await page.viewport(1024, 600);
    const { host } = sheetWith({ left: 90, width: 700 });
    const first = makeRoom(host, "beside");
    await expect.poll(() => host.zoom).toBe(0.85);
    const then = makeRoom(host, "beside", first);
    await frames();
    expect(host.zoom).toBe(0.85);
    host.zoom = 1.25;
    expect(makeRoom(host, "beside", then)).toBe(then);
    expect(host.zoom).toBe(1.25);
  });

  it("gives the zoom back though the paper was hidden under the window", async () => {
    await page.viewport(1194, 834);
    const { host } = sheetWith({ left: 378, width: 800, options: 80 });
    const { rerender } = held(host);
    await expect.poll(() => host.zoom).toBe(0.857);
    await frames();
    sized(host, ".tracing-cover", 0, 0);
    sized(host, ".tracing-choices", 0, 0);
    sized(host, ".options", 0, 0);
    await frames();
    rerender({ shown: false });
    await expect.poll(() => host.zoom).toBe(1);
  });

  it("chooses the place anew as a paper hidden is shown", async () => {
    await page.viewport(1024, 768);
    const { host } = sheetWith({ left: 90, width: 0, height: 0 });
    host.tracing = { at: [0, 0], hidden: true };
    const { result } = held(host);
    expect(result.current).toBe("beside");
    host.tracing = { at: [0, 0], hidden: false };
    sized(host, ".tracing-cover", 800, 300);
    await expect.poll(() => result.current).toBe("below");
  });

  it("moves nothing under a pen that writes, and moves once it is lifted", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith({ left: 378, width: 800 });
    const { rerender } = held(host, false);
    pen("pointerdown", host);
    rerender({ shown: true });
    await frames();
    expect([host.zoom, viewport.scrollLeft]).toEqual([1, 0]);
    // A palm beside it lifts, and the pen writes on.
    pen("pointerup", window, 2);
    await frames();
    expect(host.zoom).toBe(1);
    pen("pointerup", window);
    await expect.poll(() => host.zoom).toBe(0.857);
    await frames();
    // Closed under the pen, the task gone too: the zoom goes back as the pen is lifted.
    pen("pointerdown", host);
    cleanup();
    await frames();
    expect(host.zoom).toBe(0.857);
    pen("pointercancel", window);
    await expect.poll(() => host.zoom).toBe(1);
  });

  it("gives the page's zoom back though its sheet has gone", async () => {
    await page.viewport(1194, 834);
    const { host } = sheetWith({ left: 378, width: 800 });
    const aside = room(host);
    await frames();
    host.remove();
    giveBack(host, aside);
    expect(host.zoom).toBe(1);
  });

  it("stands at once with reduced motion", async () => {
    await page.viewport(1194, 834);
    const real = window.matchMedia;
    window.matchMedia = (query) => ({ ...real(query), matches: true }) as MediaQueryList;
    onTestFinished(() => {
      window.matchMedia = real;
    });
    const { host, viewport } = sheetWith({ left: 554, width: 624 });
    const aside = room(host);
    expect(Math.round(viewport.scrollLeft)).toBe(412);
    giveBack(host, aside);
    expect(viewport.scrollLeft).toBe(0);
  });
});

describe("the sheet over a window from below", () => {
  it("raises the options clear of the window, and gives the scroll back", async () => {
    await page.viewport(834, 1194);
    const { host, viewport, at } = sheetWith({ left: 84, width: 734, height: 570, options: 126 });
    const aside = room(host);
    // The window begins at 49 % of the height.
    await expect.poll(() => Math.abs(at(".options").bottom - (1194 * 0.49 - 12))).toBeLessThan(1);
    giveBack(host, aside);
    await settled(viewport, 0);
  });

  it("keeps the card's first words in sight where no options stand open, and raises them as they open", async () => {
    await page.viewport(390, 664);
    const card = { left: 97, width: 277, height: 400 };
    const { host, viewport, at } = sheetWith(card);
    const first = room(host);
    await expect.poll(() => Math.round(at().top)).toBe(72);
    const options = host.shadowRoot?.querySelector(".options") as HTMLElement;
    (options.parentElement as HTMLElement).style.height = "70px";
    options.style.height = "70px";
    options.style.width = "277px";
    const then = room(host, first);
    expect(then.from).toEqual(first.from);
    await expect.poll(() => Math.abs(at(".options").bottom - (664 * 0.49 - 12))).toBeLessThan(1);
    giveBack(host, then, true);
    expect(viewport.scrollTop).toBe(0);
  });
});
