// Where the tutor's open window stands over a sheet of its own parts, by the room for the card, and
// how the sheet makes room for it: moved sideways, drawn back in scale, or set whole over a window
// from below or a lesson's plaque, or by its beginning; and the way back, but for what the learner has changed since.

import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";
import {
  type Aside,
  giveBack,
  makeRoom,
  placeOver,
  standWhole,
  useAnswersInSight,
  useOptionsInSight,
  useTutorPlace,
} from "./aside.ts";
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

type Host = HTMLElement & {
  zoom?: number;
  tracing?: { at: [number, number]; hidden: boolean };
  optionTries?: CanvasElement["optionTries"];
};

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
        <div class="tracing-choices open"><div class="options"></div></div>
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
/** Till the sheet is at rest: it stands the same through a pause and a few frames after it. */
const frames = async () => {
  const stands = () =>
    [...document.querySelectorAll<Host>("main > div")]
      .map(({ zoom, shadowRoot }) => {
        const viewport = shadowRoot?.querySelector(".viewport");
        return [zoom, viewport?.scrollLeft, viewport?.scrollTop].join();
      })
      .join();
  for (let was: string | undefined; was !== stands(); ) {
    was = stands();
    await new Promise((done) => setTimeout(done, 120));
    for (let i = 0; i < 6; i += 1) await new Promise((done) => requestAnimationFrame(done));
  }
};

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
  it("raises the whole card clear of the window, and gives the scroll back", async () => {
    await page.viewport(834, 1194);
    const { host, viewport, at } = sheetWith({ left: 84, width: 734, height: 366, options: 126 });
    const aside = room(host);
    // The window begins at 49 % of the height.
    await expect.poll(() => Math.abs(at(".options").bottom - (1194 * 0.49 - 12))).toBeLessThan(1);
    expect(host.zoom).toBe(1);
    expect(at().top).toBeGreaterThanOrEqual(72);
    giveBack(host, aside);
    await settled(viewport, 0);
  });

  it("draws a wide card back as little as fits it whole between the bar and the window, and gives the scale back", async () => {
    await page.viewport(1180, 820);
    const { host, viewport, at } = sheetWith({ left: 364, width: 800, height: 230, options: 138 });
    host.style.setProperty(PAPER_LETTERS, "14.67");
    const aside = room(host);
    // 72 to 389.8, for 368 of the card.
    await expect.poll(() => host.zoom).toBe(0.863);
    await frames();
    expect(Math.abs(at().top - 72)).toBeLessThanOrEqual(1);
    expect(at(".options").bottom).toBeLessThanOrEqual(820 * 0.49 - 12);
    giveBack(host, aside);
    await settled(viewport, 0);
    await expect.poll(() => host.zoom).toBe(1);
  });

  it("draws large letters back to a phone's, and no further: a card too tall keeps its scale and its beginning", async () => {
    await page.viewport(1180, 820);
    // Letters of 29 px go back to 16, 0.545 of it: 317.8 of 583 fits, of 620 does not.
    for (const [height, zoom] of [
      [582, 0.546],
      [620, 1],
    ] as const) {
      const { host, at } = sheetWith({ left: 364, width: 800, height });
      host.style.setProperty(PAPER_LETTERS, "14.67");
      room(host);
      await expect.poll(() => host.zoom).toBe(zoom);
      await frames();
      // At 0.546 the whole of the sheet above the card is too little to stand it lower.
      expect(Math.round(at().top)).toBe(zoom === 1 ? 72 : 55);
      cleanup();
      document.body.replaceChildren();
    }
  });

  it("draws options back no smaller than a finger's target", async () => {
    await page.viewport(1180, 820);
    // Of 72 px they go back to 44, 0.611 of it: 317.8 of 515 fits, of 530 does not.
    for (const [height, zoom] of [
      [415, 0.617],
      [430, 1],
    ] as const) {
      const { host, at } = sheetWith({ left: 364, width: 800, height, options: 100 });
      host.style.setProperty(PAPER_LETTERS, "14.67");
      const option = document.createElement("button");
      option.style.cssText = "box-sizing: border-box; width: 9%; height: 72%";
      host.shadowRoot?.querySelector(".options")?.append(option);
      room(host);
      await expect.poll(() => host.zoom).toBe(zoom);
      await frames();
      expect(at(".options button").bottom - at(".options button").top).toBeGreaterThanOrEqual(44);
      cleanup();
      document.body.replaceChildren();
    }
  });

  it("asks the canvas for no zoom it does not take", async () => {
    await page.viewport(1180, 820);
    // A paper the learner made larger, its letters of 59 px: 317.8 of 640 is under a half.
    const { host, at } = sheetWith({ left: 364, width: 800, height: 640 });
    host.style.setProperty(PAPER_LETTERS, "29.34");
    room(host);
    await frames();
    expect(host.zoom).toBe(1);
    expect(Math.round(at().top)).toBe(72);
    cleanup();
    document.body.replaceChildren();
    // The learner's own zoom is the least: 317.8 of 350 stays as it is.
    const least = sheetWith({ left: 728, width: 1600, height: 700 });
    least.host.zoom = 0.5;
    room(least.host);
    await frames();
    expect(least.host.zoom).toBe(0.5);
  });

  it("gives the learner's scale back to a card its options make too tall", async () => {
    await page.viewport(1180, 820);
    const { host, viewport, at } = sheetWith({ left: 364, width: 800, height: 560 });
    host.style.setProperty(PAPER_LETTERS, "14.67");
    const first = room(host);
    await expect.poll(() => host.zoom).toBe(0.567);
    await frames();
    sized(host, ".tracing-choices", 800 * 0.567, 138 * 0.567);
    sized(host, ".options", 800 * 0.567, 138 * 0.567);
    const then = makeRoom(host, "below", first, true) as Aside;
    expect(then.to.zoom).toBe(1);
    await expect.poll(() => host.zoom).toBe(1);
    await frames();
    // The element of this test lays its options anew by the zoom: they had no height before.
    expect(Math.abs(at().bottom + 138 - (820 * 0.49 - 12))).toBeLessThan(1.5);
    giveBack(host, then, true);
    expect([host.zoom, viewport.scrollTop]).toEqual([1, 0]);
  });

  it("calls back a card scrolled half away, and leaves one scrolled out of sight", async () => {
    await page.viewport(390, 844);
    const { host, viewport, at } = sheetWith({ left: 87, width: 287, height: 600, options: 100 });
    viewport.scrollTop = 400;
    giveBack(host, room(host), true);
    expect(viewport.scrollTop).toBe(400);
    room(host);
    await expect.poll(() => Math.round(at().top)).toBe(72);
    viewport.scrollTo({ top: 1500, behavior: "instant" });
    room(host);
    await frames();
    expect(viewport.scrollTop).toBe(1500);
  });

  it("moves nothing as the options open over the window, and raises them as the last answer's line makes them taller", async () => {
    await page.viewport(390, 844);
    const { host, viewport, at } = sheetWith({ left: 87, width: 287, height: 220, options: 100 });
    const band = host.shadowRoot?.querySelector(".tracing-choices") as HTMLElement;
    band.classList.remove("open");
    const option = document.createElement("button");
    option.style.cssText = "width: 44px; height: 44px";
    band.querySelector(".options")?.append(option);
    held(host);
    await expect.poll(() => Math.abs(at(".options").bottom - (844 * 0.49 - 12))).toBeLessThan(1);
    await frames();
    const stood = [host.zoom, viewport.scrollLeft, viewport.scrollTop];
    band.classList.add("open");
    await frames();
    expect([host.zoom, viewport.scrollLeft, viewport.scrollTop]).toEqual(stood);
    expect(at(".options").bottom).toBeLessThan(844 * 0.49);
    host.optionTries = { tries: 2, line: "One more try", state: "last" };
    sized(host, ".options", 287, 130);
    sized(host, ".tracing-choices", 287, 130);
    await expect.poll(() => Math.abs(at(".options").bottom - (844 * 0.49 - 12))).toBeLessThan(1);
  });

  it("raises the options a key opens behind the window, and not those that come with the paper", async () => {
    await page.viewport(390, 844);
    const behind = (buttoned: boolean) => {
      const made = sheetWith({ left: 87, width: 287, height: 600, options: 100 });
      const band = made.host.shadowRoot?.querySelector(".tracing-choices") as HTMLElement;
      band.classList.remove("open");
      const option = document.createElement("button");
      option.style.cssText = "width: 44px; height: 44px";
      band.querySelector(".options")?.append(option);
      const reveal = document.createElement("div");
      reveal.className = "reveal";
      reveal.style.cssText = "position: absolute; bottom: 20px; width: 40px; height: 40px";
      if (buttoned) band.append(reveal);
      const open = () => {
        reveal.remove();
        band.classList.add("open");
      };
      return { ...made, open };
    };
    const { host, at, open } = behind(true);
    held(host);
    await expect.poll(() => Math.round(at().top)).toBe(72);
    await frames();
    open();
    await expect.poll(() => Math.abs(at(".options").bottom - (844 * 0.49 - 12))).toBeLessThan(1);
    cleanup();
    document.body.replaceChildren();
    const came = behind(false);
    held(came.host);
    await expect.poll(() => Math.round(came.at().top)).toBe(72);
    await frames();
    came.open();
    await frames();
    await frames();
    expect(Math.round(came.at().top)).toBe(72);
  });

  it("keeps the card's first words in sight where its options are not looked for, and raises them as they grow", async () => {
    await page.viewport(390, 664);
    const card = { left: 97, width: 277, height: 400 };
    const { host, viewport, at } = sheetWith(card);
    const first = room(host);
    await expect.poll(() => Math.round(at().top)).toBe(72);
    const options = host.shadowRoot?.querySelector(".options") as HTMLElement;
    (options.parentElement as HTMLElement).style.height = "70px";
    options.style.height = "70px";
    options.style.width = "277px";
    const then = makeRoom(host, "below", first, true) as Aside;
    expect(then.from).toEqual(first.from);
    await expect.poll(() => Math.abs(at(".options").bottom - (664 * 0.49 - 12))).toBeLessThan(1);
    giveBack(host, then, true);
    expect(viewport.scrollTop).toBe(0);
  });
});

describe("the sheet of a task whose options' button opens under the row", () => {
  /** A card wider than the room beside the window and taller than the row leaves, both holds on it. */
  const both = async (open: boolean) => {
    await page.viewport(1194, 834);
    const made = sheetWith({ left: 90, width: 720, height: 720, options: 40 });
    const reveal = document.createElement("div");
    reveal.className = "reveal";
    reveal.style.cssText = "position: absolute; inset: 0";
    const band = made.host.shadowRoot?.querySelector(".tracing-choices") as HTMLElement;
    band.append(reveal);
    band.classList.remove("open");
    const row = document.createElement("div");
    row.style.cssText = "position: fixed; top: 760px; height: 60px";
    document.body.append(row);
    const element = { current: made.host as unknown as CanvasElement };
    const rowRef = { current: row };
    const hook = renderHook(
      ({ shown }) => {
        const at = useTutorPlace(element, "t", shown);
        useOptionsInSight(element, rowRef, "t");
        return at;
      },
      { initialProps: { shown: open } },
    );
    const over = () => 760 - made.at(".tracing-choices").bottom;
    return { ...made, ...hook, over, reveal, band };
  };

  it("gives the learner's zoom back where the window was open as the task came, and where it opened after", async () => {
    const first = await both(true);
    // Its options come once the window has its room.
    first.reveal.style.display = "none";
    await expect.poll(() => first.host.zoom).toBeLessThan(1);
    await frames();
    first.reveal.style.display = "";
    first.host.dispatchEvent(new Event("tracingchange"));
    const beside = first.host.zoom ?? 1;
    await expect.poll(first.over).toBeGreaterThan(0);
    await frames();
    expect(first.host.zoom).toBeLessThan(beside);
    expect(first.host.zoom).toBeGreaterThanOrEqual(0.8);
    first.unmount();
    expect(first.host.zoom).toBe(1);
    document.body.replaceChildren();
    const then = await both(false);
    await expect.poll(then.over).toBeGreaterThan(0);
    const alone = then.host.zoom;
    then.rerender({ shown: true });
    await frames();
    // No further than from the learner's own zoom.
    expect(then.host.zoom).toBeGreaterThanOrEqual(0.8);
    then.unmount();
    expect(then.host.zoom).toBe(1);
    expect(alone).toBeLessThan(1);
  });

  it("keeps the button in sight as the window closes over it", async () => {
    const { host, over, rerender, unmount } = await both(false);
    await expect.poll(over).toBeGreaterThan(0);
    const alone = host.zoom;
    rerender({ shown: true });
    await frames();
    rerender({ shown: false });
    await frames();
    expect(host.zoom).toBe(alone);
    expect(over()).toBeGreaterThan(0);
    unmount();
    expect(host.zoom).toBe(1);
  });

  it("leaves a zoom of the learner's since", async () => {
    const { host, over, rerender, unmount } = await both(false);
    await expect.poll(over).toBeGreaterThan(0);
    host.zoom = 1.25;
    rerender({ shown: true });
    await frames();
    rerender({ shown: false });
    await frames();
    expect(host.zoom).toBe(1.25);
    unmount();
    expect(host.zoom).toBe(1.25);
  });

  it("gives the zoom back as the window is turned, under the open window too, and not as the options open", async () => {
    const { host, viewport, over, reveal, band } = await both(true);
    await expect.poll(over).toBeGreaterThan(0);
    await frames();
    await page.viewport(834, 1194);
    await frames();
    // The window from below has the room, from the learner's own zoom.
    expect(host.zoom).toBeGreaterThanOrEqual(0.8);
    await page.viewport(1194, 834);
    await expect.poll(over).toBeGreaterThan(0);
    await frames();
    const stood = [host.zoom, viewport.scrollLeft, viewport.scrollTop];
    expect(stood[0]).toBeLessThan(1);
    reveal.style.display = "none";
    band.classList.add("open");
    await frames();
    expect([host.zoom, viewport.scrollLeft, viewport.scrollTop]).toEqual(stood);
  });
});

describe("the answers a Check asks for", () => {
  /** A sheet whose options stand at `left` and `top`, a card over the row at 700, and the hold on it. */
  const asked = async (card: Card) => {
    await page.viewport(1194, 834);
    const made = sheetWith(card);
    const foot = document.createElement("div");
    foot.innerHTML = `<div class="nt-card-verdict" style="position: fixed; top: 700px; height: 60px"></div>
      <div style="position: fixed; top: 770px; height: 60px"></div>`;
    document.body.append(foot);
    const element = { current: made.host as unknown as CanvasElement };
    const row = { current: foot.lastElementChild as HTMLElement };
    const hook = renderHook(
      ({ asks, open }: { asks?: number; open: boolean }) => {
        useTutorPlace(element, "t", open);
        useAnswersInSight(element, row, asks);
      },
      { initialProps: { open: false } as { asks?: number; open: boolean } },
    );
    await frames();
    return { ...made, ...hook };
  };
  const long = { left: 554, width: 624, height: 1500, options: 60 };

  it("come above the card by the least scroll, once for each Check", async () => {
    const { viewport, at, rerender } = await asked(long);
    expect(viewport.scrollTop).toBe(0);
    rerender({ asks: 1, open: false });
    await settled(viewport, 0, 1660 + 12 - 700);
    await frames();
    viewport.scrollTo({ top: 100, behavior: "instant" });
    rerender({ open: false });
    await frames();
    expect(viewport.scrollTop).toBe(100);
    // Scrolled past, they come back under the bar.
    viewport.scrollTo({ top: 1580, behavior: "instant" });
    rerender({ asks: 2, open: false });
    await expect.poll(() => Math.round(at(".options").top)).toBe(72);
  });

  it("come across too, clear of the tools and of the tutor's window beside", async () => {
    const { viewport, at, rerender } = await asked({ left: 1300, width: 200, options: 60 });
    rerender({ asks: 1, open: false });
    await expect.poll(() => Math.round(at(".options").right)).toBe(1194 - 12);
    await frames();
    viewport.scrollTo({ left: 1290, behavior: "instant" });
    rerender({ asks: 2, open: false });
    await expect.poll(() => Math.round(at(".options").left)).toBe(80);
    await frames();
    rerender({ open: true });
    await frames();
    viewport.scrollTo({ left: 400, behavior: "instant" });
    rerender({ asks: 3, open: true });
    await expect.poll(() => Math.round(at(".options").right)).toBe(1194 - 26 * 16 - 12);
  });

  /** The sheet laid by a phone's window, as the canvas does once it hears of the new size. */
  const layNarrow = (host: Host) => {
    for (const part of [".tracing-cover", ".tracing-choices"]) {
      const laid = host.shadowRoot?.querySelector(part) as HTMLElement;
      laid.style.left = "150px";
    }
  };

  it("come anew in a window turned, with nothing left of the way across in the old one", async () => {
    const { host, viewport, at, rerender } = await asked({ left: 1300, width: 200, options: 60 });
    rerender({ asks: 1, open: false });
    await expect.poll(() => viewport.scrollLeft).toBeGreaterThan(300);
    await frames();
    addEventListener("resize", () => layNarrow(host), { once: true });
    await page.viewport(390, 844);
    await settled(viewport, 0);
    // One the learner has a hand on stays where they have it.
    pen("pointerdown", host);
    pen("pointerup", window);
    viewport.scrollTo({ left: 60, behavior: "instant" });
    await page.viewport(1194, 834);
    await frames();
    expect(viewport.scrollLeft).toBe(60);
    expect(at(".options").left).toBe(90);
  });

  it("are not brought by a paper still laid for the window before", async () => {
    let untold = false;
    const hold = (event: Event) => {
      if (untold) event.stopImmediatePropagation();
    };
    addEventListener("resize", hold, true);
    onTestFinished(() => removeEventListener("resize", hold, true));
    const { host, viewport, rerender } = await asked({ left: 700, width: 200, options: 60 });
    // A pen on the sheet holds the answers back till the window has turned.
    pen("pointerdown", host);
    rerender({ asks: 1, open: false });
    await frames();
    untold = true;
    await page.viewport(390, 844);
    pen("pointerup", window);
    await frames();
    expect(viewport.scrollLeft).toBe(0);
    untold = false;
    layNarrow(host);
    window.dispatchEvent(new Event("resize"));
    await frames();
    expect(viewport.scrollLeft).toBe(0);
  });

  it("stay where they are while in sight, or while they fill the room, and show their first ones else", async () => {
    const near = await asked({ left: 554, width: 624, height: 500, options: 60 });
    near.rerender({ asks: 1, open: false });
    await frames();
    expect([near.viewport.scrollLeft, near.viewport.scrollTop]).toEqual([0, 0]);
    cleanup();
    document.body.replaceChildren();
    const { viewport, at, rerender } = await asked({ ...long, options: 900 });
    rerender({ asks: 1, open: false });
    await expect.poll(() => Math.round(at(".options").top)).toBe(72);
    await frames();
    viewport.scrollBy({ top: 80, behavior: "instant" });
    const stood = viewport.scrollTop;
    rerender({ asks: 2, open: false });
    await frames();
    expect(viewport.scrollTop).toBe(stood);
  });

  it("wait for a pen on the sheet, and for a sheet on its way", async () => {
    const { host, viewport, at, rerender } = await asked(long);
    pen("pointerdown", host);
    rerender({ asks: 1, open: false });
    await frames();
    expect(viewport.scrollTop).toBe(0);
    pen("pointerup", window);
    await settled(viewport, 0, 972);
    await frames();
    viewport.scrollTo({ top: 0, behavior: "instant" });
    rerender({ asks: 2, open: true });
    await frames();
    expect(Math.round(at(".options").bottom)).toBe(688);
    expect(Math.round(at(".options").right)).toBe(766);
  });

  it("come above a line over the card, and above the tutor's window from below", async () => {
    const { viewport, at, rerender } = await asked(long);
    const line = document.createElement("p");
    line.style.cssText = "position: fixed; top: 640px; height: 40px; margin: 0";
    document.querySelector(".nt-card-verdict")?.before(line);
    rerender({ asks: 1, open: false });
    await expect.poll(() => Math.round(at(".options").bottom)).toBe(640 - 12);
    await frames();
    await page.viewport(834, 1194);
    rerender({ open: true });
    await frames();
    viewport.scrollTo({ top: 0, behavior: "instant" });
    rerender({ asks: 2, open: true });
    await expect
      .poll(() => Math.abs(at(".options").bottom - (1194 * 0.49 - 12)))
      .toBeLessThanOrEqual(1);
  });

  it("stay in sight as the tutor's window closes while the sheet is on its way to them", async () => {
    const { host, viewport, at, rerender } = await asked(long);
    rerender({ open: true });
    await frames();
    rerender({ asks: 1, open: true });
    await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
    rerender({ asks: 1, open: false });
    await frames();
    expect(Math.round(at(".options").bottom)).toBe(688);
    expect(viewport.scrollLeft).toBe(0);
    expect(host.zoom).toBe(1);
  });

  it("come at once with reduced motion, and nothing moves without a card to say why", async () => {
    const real = window.matchMedia;
    window.matchMedia = (query) => ({ ...real(query), matches: true }) as MediaQueryList;
    onTestFinished(() => {
      window.matchMedia = real;
    });
    const { viewport, rerender } = await asked(long);
    const seen = new Set<number>();
    viewport.addEventListener("scroll", () => seen.add(Math.round(viewport.scrollTop)));
    rerender({ asks: 1, open: false });
    await settled(viewport, 0, 972);
    await frames();
    expect([...seen]).toEqual([972]);
    viewport.scrollTo({ top: 0, behavior: "instant" });
    rerender({ asks: 2, open: false });
    rerender({ open: false });
    await frames();
    expect(viewport.scrollTop).toBe(0);
  });
});

describe("the sheet over a lesson's plaque", () => {
  const card = { left: 87, width: 287, height: 140, widget: { left: 87, width: 287 } };
  const TAPPED = { tapped: true };

  it("draws a card with nothing to tap back further, and one that opens larger again for more room", async () => {
    await page.viewport(390, 844);
    // 72 to 548, for 700 of the card.
    const { host, viewport, at } = sheetWith({ ...card, height: 700 });
    viewport.scrollLeft = 0;
    expect(standWhole(host, 560, undefined, TAPPED)).toBeUndefined();
    const seen = standWhole(host, 560, undefined, { tapped: false }) as Aside;
    expect(host.zoom).toBe(0.68);
    expect(standWhole(host, 660, seen, { tapped: false })?.to.zoom).toBe(0.68);
    const more = standWhole(host, 660, seen, { tapped: false, anew: true }) as Aside;
    expect(host.zoom).toBeCloseTo(576 / 700, 2);
    expect(at().bottom).toBeLessThanOrEqual(649);
    const own = standWhole(host, 840, more, { tapped: false, anew: true }) as Aside;
    expect([host.zoom, viewport.scrollLeft]).toEqual([1, 0]);
    expect(own.from).toEqual(seen.from);
  });

  it("stands the card whole at once, drawn back as little as fits it, and gives the sheet back", async () => {
    await page.viewport(390, 844);
    // 72 to 548, for 540 of the card.
    const { host, viewport, at } = sheetWith({ ...card, height: 540 });
    viewport.scrollTop = 20;
    // The canvas would lay a paper of its own anew by the zoom: it is given the place it has.
    const place = { at: [0, 0], hidden: false } as const;
    Object.assign(host, { tracing: place });
    const aside = standWhole(host, 560, undefined, TAPPED) as Aside;
    expect(host.zoom).toBe(0.881);
    expect((host as { tracing?: unknown }).tracing).toEqual(place);
    expect((host as { tracing?: unknown }).tracing).not.toBe(place);
    expect(Math.abs(at().top - 72)).toBeLessThanOrEqual(1);
    expect(at().bottom).toBeLessThanOrEqual(548);
    giveBack(host, aside, true);
    expect([host.zoom, viewport.scrollTop]).toEqual([1, 20]);
  });

  it("only scrolls a card that fits at the learner's own zoom", async () => {
    await page.viewport(390, 844);
    const { host, viewport, at } = sheetWith({ ...card, height: 460 });
    expect(standWhole(host, 560, undefined, TAPPED)?.to).toMatchObject({ zoom: 1, top: 12 });
    expect([host.zoom, viewport.scrollTop, at().bottom]).toEqual([1, 12, 548]);
  });

  it("draws a card drawn back no larger for more room, further for less, and back to the learner's zoom", async () => {
    await page.viewport(390, 844);
    const { host, viewport } = sheetWith({ ...card, height: 540 });
    const first = standWhole(host, 580, undefined, TAPPED) as Aside;
    expect(host.zoom).toBe(0.918);
    const same = standWhole(host, 700, first, TAPPED) as Aside;
    expect(host.zoom).toBe(0.918);
    const less = standWhole(host, 560, same, TAPPED) as Aside;
    expect(host.zoom).toBeCloseTo(0.881, 2);
    giveBack(host, less, true);
    expect([host.zoom, viewport.scrollTop]).toEqual([1, 0]);
  });

  it("draws a tapped card with work on its sheet back till its letters are a phone's, and a clean one less", async () => {
    await page.viewport(1180, 820);
    const wide = { left: 360, width: 800, height: 1000, widget: { left: 360, width: 800 } };
    // Letters of 29 on a paper of 800; 72 to 659, for 1000 of the card.
    const step = { tapped: true, letters: 14.5 };
    const stroke = { id: 1, kind: "pen", points: [{ x: 1, y: 1, t: 1, p: 0.5 }] };
    const written = { kind: "write", t: 1, stroke };
    const clean = sheetWith(wide);
    expect(standWhole(clean.host, 671, undefined, step)).toBeUndefined();
    const { host, at } = sheetWith(wide);
    Object.assign(host, { history: [written] });
    expect(standWhole(host, 671, undefined, step)).toBeDefined();
    expect(host.zoom).toBe(0.587);
    expect(at().bottom).toBeLessThanOrEqual(659);
    // To 16 and no less: 0.552 of it.
    const tall = sheetWith({ ...wide, height: 1100 });
    Object.assign(tall.host, { history: [written] });
    expect(standWhole(tall.host, 671, undefined, step)).toBeUndefined();
  });

  it("keeps a card grown again clear of the room a plaque has beside it", async () => {
    await page.viewport(1180, 820);
    const { host, viewport } = sheetWith({ left: 420, width: 700, height: 800 });
    const step = { tapped: false, least: 0.8 };
    const first = standWhole(host, 760, undefined, step) as Aside;
    expect([host.zoom, viewport.scrollLeft]).toEqual([0.845, 0]);
    const more = standWhole(host, 800, first, { ...step, anew: true }) as Aside;
    // About its middle it would go to the sheet's start as it grows, over that room.
    expect(host.zoom).toBeCloseTo(0.895, 3);
    expect(viewport.scrollLeft).toBe(0);
    expect(more.from.left).toBe(0);
  });

  it("leaves the sheet as it stood under a card too tall, or zoomed by the learner since", async () => {
    await page.viewport(390, 844);
    const { host, viewport } = sheetWith({ ...card, height: 580 });
    viewport.scrollTop = 30;
    // 476 of 580 is under 0.85 of it.
    expect(standWhole(host, 560, undefined, TAPPED)).toBeUndefined();
    expect([host.zoom, viewport.scrollTop]).toEqual([1, 30]);
    const fits = sheetWith({ ...card, height: 540 });
    const aside = standWhole(fits.host, 560, undefined, TAPPED) as Aside;
    fits.host.zoom = 1.2;
    expect(standWhole(fits.host, 560, aside, TAPPED)).toBeUndefined();
    expect(fits.host.zoom).toBe(1.2);
    expect(standWhole(document.createElement("div"), 560, undefined, TAPPED)).toBeUndefined();
  });
});
