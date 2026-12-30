// The tutor's plaque of a lesson's step, with the theme's rules: where `placePlaque` puts it by the
// column of the tracing paper and the widget it reads from a sheet's own parts — in the middle of
// the window's foot while it clears them, else beside them in the room the sheet leaves at its
// start, or in the middle still where that room is too narrow —; and the lesson's screen on an iPad
// held upright, its sheet across the whole width and the plaque no taller than what it says; and how
// `clearPanel` scrolls the sheet so that the widget's panel clears a plaque in the middle, or the
// window's foot beside the column, `clearCard` the whole card on a phone, and `showStatement` so that the top of a new statement stays in
// sight.
import "@altnovatrail/canvas";
import "../../theme/theme.css";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { giveBack, leastHeight } from "../../paper/aside.ts";
import { inLanguage } from "../../test/language.tsx";
import { walkFixture } from "../../test/walk.tsx";
import {
  clearCard,
  clearPanel,
  clearTools,
  fitsWhole,
  heightChanged,
  holdPlaque,
  placePlaque,
  type Resized,
  readNew,
  showStatement,
} from "./plaque.ts";

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const placed = (box: Box) =>
  `position: absolute; left: ${box.x}px; top: ${box.y}px; width: ${box.w}px; height: ${box.h}px`;

/** A sheet whose own parts are a bar of tools at its left, and the paper and the widget as given. */
function sheetWith(paper: Box | undefined, widget: Box | undefined): HTMLElement {
  const host = document.createElement("div");
  host.style.cssText = "position: fixed; inset: 0";
  document.body.append(host);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<div class="tools" style="${placed({ x: 16, y: 300, w: 52, h: 150 })}"></div>
    <svg class="tracing" style="position: absolute; inset: 0; width: 100%; height: 100%"></svg>
    ${paper === undefined ? "" : `<div class="tracing-frame" style="${placed(paper)}"></div>`}
    ${widget === undefined ? "" : `<div class="widget-panel" style="${placed(widget)}"></div>`}`;
  return host;
}

/**
 * A sheet that scrolls, as the element's viewport does, its rail of tools from 68, under the
 * consumer's bar, with the bar of tools in its middle, and the widget, and the paper if any, as given
 * within what scrolls.
 */
function scrollingSheet(widget: Box, paper?: Box): { host: HTMLElement; viewport: HTMLElement } {
  const host = document.createElement("div");
  host.style.cssText = "position: fixed; inset: 0";
  document.body.append(host);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<div class="viewport" style="position: absolute; inset: 0; overflow: auto">
      <div style="position: relative; height: 2400px">
        ${paper === undefined ? "" : `<div class="tracing-cover" style="${placed(paper)}"></div>`}
        <div class="widget-panel" style="${placed(widget)}"></div>
      </div>
    </div>
    <div class="rail" style="${placed({ x: 0, y: 68, w: 0, h: 600 })}">
      <div class="tools" style="${placed({ x: 16, y: 120, w: 52, h: 360 })}"></div>
    </div>`;
  return { host, viewport: root.querySelector(".viewport") as HTMLElement };
}

/** A plaque of the screen's, a line and Next, and over its row a block as tall as `over`. */
function plaqueOf(over: number): HTMLElement {
  const main = document.createElement("main");
  document.body.append(main);
  const aside = document.createElement("aside");
  aside.className = "nt-tutor-panel nt-tutor-plaque nt-glass nt-glass-panel";
  aside.innerHTML = `${over > 0 ? `<div class="nt-plaque-over"><div style="height: ${over}px">Not yet</div></div>` : ""}
    <div class="nt-plaque-row"><span class="nt-tutor-sign"></span>
      <section class="nt-plaque-lines"><p class="nt-bubble">Which task is like today’s? No need to solve it — just tap it.</p></section>
      <div class="nt-tutor-acts"><button type="button" class="nt-walk-primary">Next</button></div></div>`;
  main.append(aside);
  return aside;
}

/** The plaque's box with no transform, as it stands once it has come in. */
const boxOf = (plaque: HTMLElement) => ({
  left: plaque.offsetLeft,
  right: plaque.offsetLeft + plaque.offsetWidth,
  bottom: plaque.offsetTop + plaque.offsetHeight,
  width: plaque.offsetWidth,
  height: plaque.offsetHeight,
});

afterEach(() => {
  document.body.replaceChildren();
});

describe("the tutor's plaque of a lesson's step", () => {
  it("stands in the middle of the window's foot, 704 wide, while it clears the paper and the widget", async () => {
    await page.viewport(1194, 834);
    const sheet = sheetWith({ x: 540, y: 80, w: 630, h: 140 }, { x: 540, y: 236, w: 630, h: 220 });
    const plaque = plaqueOf(0);
    placePlaque(plaque, sheet);
    expect(plaque.dataset.at).toBe("middle");
    const box = boxOf(plaque);
    expect(box.width).toBe(704);
    expect(box.left).toBe((1194 - 704) / 2);
    expect(box.bottom).toBe(834 - 16);
    expect(box.height).toBeLessThan(120);
    // The element keeps a new task's paper above it, and its sheet scrolls past it.
    expect(sheet.style.getPropertyValue("--novatrail-canvas-pad-bottom")).toBe(
      `${834 - (834 - 16 - box.height) + 12}px`,
    );
  });

  it("goes beside the column, into the room at its start, where the middle would hide the widget", async () => {
    await page.viewport(1194, 834);
    const sheet = sheetWith({ x: 540, y: 80, w: 630, h: 140 }, { x: 540, y: 236, w: 630, h: 420 });
    const plaque = plaqueOf(160);
    placePlaque(plaque, sheet);
    expect(plaque.dataset.at).toBe("side");
    const box = boxOf(plaque);
    // From past the bar of tools, 16 + 52 and a gap of 12, to a gap of 12 before the column.
    expect(box.left).toBe(80);
    expect(box.right).toBe(540 - 12);
    expect(box.bottom).toBe(834 - 16);
    // A verdict gone, it is measured in the middle again, and comes back there.
    plaque.querySelector(".nt-plaque-over")?.remove();
    placePlaque(plaque, sheet);
    expect(plaque.dataset.at).toBe("middle");
  });

  it("goes beside the paper the element lays 800 wide on an iPad held sideways, into a room of 286", async () => {
    await page.viewport(1194, 834);
    const sheet = sheetWith({ x: 378, y: 100, w: 800, h: 650 }, { x: 378, y: 274, w: 800, h: 476 });
    const plaque = plaqueOf(0);
    placePlaque(plaque, sheet);
    expect(plaque.dataset.at).toBe("side");
    const box = boxOf(plaque);
    expect(box.left).toBe(80);
    expect(box.right).toBe(378 - 12);
    expect(box.bottom).toBe(834 - 16);
  });

  it("goes beside that paper in a window of 1180 too, into a room of 272, its sign beside its lines", async () => {
    await page.viewport(1180, 820);
    const sheet = sheetWith({ x: 364, y: 100, w: 800, h: 650 }, { x: 364, y: 274, w: 800, h: 476 });
    const plaque = plaqueOf(0);
    placePlaque(plaque, sheet);
    expect(plaque.dataset.at).toBe("side");
    expect(boxOf(plaque).width).toBe(272);
    const sign = plaque.querySelector(".nt-tutor-sign")?.getBoundingClientRect() as DOMRect;
    const lines = plaque.querySelector(".nt-plaque-lines")?.getBoundingClientRect() as DOMRect;
    expect(lines.left).toBeGreaterThan(sign.right);
    expect(lines.top).toBeLessThan(sign.bottom);
    // Its two buttons stand in one row within it, a longer caption in two lines.
    const acts = plaque.querySelector(".nt-tutor-acts") as HTMLElement;
    for (const caption of ["Проверить", "Следующий шаг"]) {
      acts.innerHTML = `<button type="button" class="nt-walk-hint">Подсказка</button>
        <button type="button" class="nt-walk-primary">${caption}</button>`;
      const [hint, next] = [...acts.children] as [HTMLElement, HTMLElement];
      expect(next.offsetLeft + next.offsetWidth).toBeLessThanOrEqual(272 - 12);
      expect(next.offsetTop).toBe(hint.offsetTop);
      expect(next.offsetHeight).toBe(52);
    }
  });

  it("is never wider than 704 beside the column, and stays in the middle where the room there is under 272", async () => {
    await page.viewport(1600, 834);
    const wide = sheetWith({ x: 960, y: 80, w: 630, h: 140 }, { x: 960, y: 236, w: 630, h: 500 });
    const plaque = plaqueOf(160);
    placePlaque(plaque, wide);
    expect(plaque.dataset.at).toBe("side");
    expect(boxOf(plaque).width).toBe(704);
    wide.remove();
    await page.viewport(820, 1180);
    const upright = sheetWith(
      { x: 180, y: 80, w: 630, h: 140 },
      { x: 180, y: 236, w: 630, h: 900 },
    );
    placePlaque(plaque, upright);
    expect(plaque.dataset.at).toBe("middle");
    expect(boxOf(plaque).width).toBe(704);
  });

  it("stays in the middle with no paper and no widget laid, and on a phone is 8 from the window's edges", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(0);
    placePlaque(plaque, sheetWith(undefined, undefined));
    expect(plaque.dataset.at).toBe("middle");
    const box = boxOf(plaque);
    expect(box.left).toBe(8);
    expect(box.right).toBe(390 - 8);
    expect(box.bottom).toBe(844 - 8);
  });
});

describe("the widget's panel under a plaque in the middle, or at the window's foot", () => {
  it("scrolls up to end 12 above a plaque that a verdict grows over its foot", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(0);
    placePlaque(plaque, null);
    // The panel ends 16 above the plaque with no verdict: it clears it, and nothing scrolls.
    const { host, viewport } = scrollingSheet({
      x: 88,
      y: 243,
      w: 290,
      h: plaque.offsetTop - 16 - 243,
    });
    placePlaque(plaque, host);
    clearPanel(plaque, host, false);
    expect(plaque.dataset.at).toBe("middle");
    expect(viewport.scrollTop).toBe(0);
    plaque.remove();
    const grown = plaqueOf(100);
    placePlaque(grown, host);
    clearPanel(grown, host, false);
    expect(grown.dataset.at).toBe("middle");
    expect(viewport.scrollTop).toBeGreaterThan(0);
    const panel = host.shadowRoot?.querySelector(".widget-panel")?.getBoundingClientRect();
    expect(Math.round(panel?.bottom ?? 0)).toBe(grown.offsetTop - 12);
  });

  it("keeps the panel's top at the rail's, under the consumer's bar, when the panel is taller than the room above the plaque", async () => {
    await page.viewport(390, 844);
    const { host, viewport } = scrollingSheet({ x: 88, y: 150, w: 290, h: 700 });
    const plaque = plaqueOf(100);
    placePlaque(plaque, host);
    clearPanel(plaque, host, false);
    expect(viewport.scrollTop).toBe(150 - 68);
  });

  it("brings the foot of such a panel above the plaque where its own taps stand there", async () => {
    await page.viewport(390, 664);
    const { host } = scrollingSheet({ x: 88, y: 150, w: 290, h: 520 });
    const plaque = plaqueOf(100);
    placePlaque(plaque, host);
    clearPanel(plaque, host, false, false, true);
    expect(plaque.dataset.at).toBe("middle");
    const panel = host.shadowRoot?.querySelector(".widget-panel")?.getBoundingClientRect();
    expect(Math.round(panel?.bottom ?? 0)).toBe(plaque.offsetTop - 12);
    expect(panel?.top).toBeLessThan(68);
  });

  it("leaves a panel the sheet has scrolled wholly under the plaque, as the child did", async () => {
    await page.viewport(390, 844);
    const { host, viewport } = scrollingSheet({ x: 88, y: 760, w: 290, h: 324 });
    const plaque = plaqueOf(100);
    placePlaque(plaque, host);
    clearPanel(plaque, host, false);
    expect(viewport.scrollTop).toBe(0);
  });

  it("scrolls nothing beside the column while the panel ends 12 above the window's foot", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = scrollingSheet({ x: 540, y: 236, w: 630, h: 834 - 12 - 236 });
    const plaque = plaqueOf(160);
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("side");
    clearPanel(plaque, host, true);
    expect(viewport.scrollTop).toBe(0);
  });

  it("beside the column, scrolls a panel laid taller than the room under the paper up to end 12 above the window's foot, and not for the plaque's words", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = scrollingSheet({ x: 540, y: 236, w: 630, h: 700 });
    const plaque = plaqueOf(160);
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("side");
    clearPanel(plaque, host, false);
    expect(viewport.scrollTop).toBe(0);
    clearPanel(plaque, host, true);
    const panel = host.shadowRoot?.querySelector(".widget-panel")?.getBoundingClientRect();
    expect(Math.round(panel?.bottom ?? 0)).toBe(834 - 12);
  });

  it("beside the column, keeps the panel's top at the rail's, and leaves a panel scrolled past the window's foot", async () => {
    await page.viewport(1194, 834);
    const tall = scrollingSheet({ x: 540, y: 236, w: 630, h: 1000 });
    const plaque = plaqueOf(160);
    placePlaque(plaque, tall.host);
    expect(plaque.dataset.at).toBe("side");
    clearPanel(plaque, tall.host, true);
    expect(tall.viewport.scrollTop).toBe(236 - 68);
    document.body.replaceChildren();
    const below = scrollingSheet({ x: 540, y: 900, w: 630, h: 300 });
    const again = plaqueOf(160);
    placePlaque(again, below.host);
    expect(again.dataset.at).toBe("side");
    clearPanel(again, below.host, true);
    expect(below.viewport.scrollTop).toBe(0);
  });
});

describe("the sheet as a step is laid", () => {
  const PAPER = { x: 378, y: 102, w: 800, h: 200 };
  const PANEL = { x: 378, y: 302, w: 800 };
  const boxIn = (host: HTMLElement, part: string) =>
    host.shadowRoot?.querySelector(part)?.getBoundingClientRect() as DOMRect;
  const resize = (host: HTMLElement, height: number) => {
    const panel = host.shadowRoot?.querySelector(".widget-panel") as HTMLElement;
    panel.style.height = `${height}px`;
  };

  it("keeps a new statement's top under the bar, beside the column, however tall the panel", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = scrollingSheet({ ...PANEL, h: 700 }, PAPER);
    const plaque = plaqueOf(160);
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("side");
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68);
    // The panel settles shorter, and the sheet goes no further than it asks.
    resize(host, 834 - 12 - 302 + 10);
    showStatement(plaque, host);
    expect(viewport.scrollTop).toBe(10);
    resize(host, 300);
    showStatement(plaque, host);
    expect(viewport.scrollTop).toBe(0);
    // The step before left the sheet scrolled past where the statement is: it comes back.
    viewport.scrollTop = 220;
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68);
    // A paper laid lower on the sheet stays there, however short its panel.
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68);
  });

  it("gives back no more than to where the element lays a new paper", async () => {
    await page.viewport(390, 844);
    const paper = { x: 90, y: 180, w: 284, h: 100 };
    const { host, viewport } = scrollingSheet({ x: 90, y: 280, w: 284, h: 700 }, paper);
    const plaque = plaqueOf(0);
    placePlaque(plaque, host);
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68);
    // The next step's panel is low, and leaves room under it.
    resize(host, 60);
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68 + 34);
    expect(viewport.scrollTop).toBe(180 - 68 - 34);
  });

  it("keeps it there over a plaque in the middle, and with no panel laid", async () => {
    await page.viewport(820, 1180);
    const paper = { x: 10, y: 102, w: 800, h: 200 };
    const { host, viewport } = scrollingSheet({ x: 10, y: 302, w: 800, h: 900 }, paper);
    const plaque = plaqueOf(100);
    viewport.scrollTop = 300;
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("middle");
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68);
    resize(host, 0);
    viewport.scrollTop = 0;
    showStatement(plaque, host);
    expect(viewport.scrollTop).toBe(0);
    viewport.scrollTop = 300;
    showStatement(plaque, host);
    expect(boxIn(host, ".tracing-cover").top).toBe(68);
  });

  it("gives back what a panel that settles shorter no longer needs, while the step is untouched and the sheet is where it was left", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = scrollingSheet({ ...PANEL, h: 700 }, PAPER);
    const plaque = plaqueOf(160);
    placePlaque(plaque, host);
    clearPanel(plaque, host, true, true);
    expect(viewport.scrollTop).toBe(302 + 700 + 12 - 834);
    resize(host, 600);
    clearPanel(plaque, host, true, true);
    expect(viewport.scrollTop).toBe(302 + 600 + 12 - 834);
    expect(boxIn(host, ".widget-panel").bottom).toBe(834 - 12);
    // Once the learner touched the step, a shrinking panel moves nothing.
    resize(host, 560);
    clearPanel(plaque, host, true, false);
    expect(viewport.scrollTop).toBe(302 + 600 + 12 - 834);
    // Nor is the learner's own scroll given back.
    viewport.scrollTop = 60;
    clearPanel(plaque, host, true, true);
    expect(viewport.scrollTop).toBe(60);
  });
});

describe("whether a step's card fits whole", () => {
  it("goes by the room between the rail's top and what covers its foot, wherever the sheet is scrolled", async () => {
    await page.viewport(390, 844);
    const paper = { x: 90, y: 102, w: 284, h: 150 };
    const { host, viewport } = scrollingSheet({ x: 90, y: 252, w: 284, h: 100 }, paper);
    const plaque = plaqueOf(0);
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("middle");
    const panel = host.shadowRoot?.querySelector(".widget-panel") as HTMLElement;
    const room = plaque.offsetTop - 68 - 12;
    panel.style.height = `${room - 150}px`;
    viewport.scrollTop = 200;
    expect(fitsWhole(plaque, host)).toBe(true);
    panel.style.height = `${room - 149}px`;
    expect(fitsWhole(plaque, host)).toBe(false);
    panel.style.height = "0px";
    expect(fitsWhole(plaque, host)).toBe(false);
  });
});

describe("the step's whole card over a plaque in the middle, on a phone", () => {
  const PAPER = { x: 87, y: 102, w: 287, h: 140 };
  const TAPPED = { tapped: true };
  /** The sheet under the top bar of its screen, which ends at 60. */
  const sheetOf = (h: number, x = PAPER.x, w = PAPER.w) => {
    const sheet = scrollingSheet({ x, y: 242, w, h }, { ...PAPER, x, w });
    const main = document.createElement("main");
    main.innerHTML = '<div class="nt-top" style="position: fixed; top: 0; height: 60px"></div>';
    document.body.append(main);
    main.append(sheet.host);
    return sheet;
  };
  /** Such a sheet with the page's zoom, as the element draws it. */
  const zooming = ({ host, viewport }: ReturnType<typeof sheetOf>) => {
    const page = viewport.firstElementChild as HTMLElement;
    Object.defineProperty(host, "zoom", {
      get: () => Number(page.style.zoom || 1),
      set: (value: number) => {
        page.style.zoom = String(value);
      },
    });
    return { host: host as HTMLElement & { zoom: number }, viewport };
  };
  const cardOf = (host: HTMLElement) => ({
    top: host.shadowRoot?.querySelector(".tracing-cover")?.getBoundingClientRect().top,
    foot: host.shadowRoot?.querySelector(".widget-panel")?.getBoundingClientRect().bottom,
  });

  it("scrolls the card whole over the plaque, and does nothing where it covers nothing", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(100);
    const { host, viewport } = sheetOf(1);
    placePlaque(plaque, host);
    expect(clearCard(plaque, null, TAPPED)).toBeUndefined();
    expect(clearCard(plaque, host, TAPPED)).toBeUndefined();
    // The panel ends 30 under where it is clear of the plaque.
    const panel = host.shadowRoot?.querySelector(".widget-panel") as HTMLElement;
    panel.style.height = `${plaque.offsetTop - 12 - 242 + 30}px`;
    expect(clearCard(plaque, host, TAPPED)?.from.top).toBe(0);
    expect(viewport.scrollTop).toBe(30);
    expect(cardOf(host)).toEqual({ top: 72, foot: plaque.offsetTop - 12 });
    // One the child has scrolled wholly under the plaque stays there, till an act of theirs is answered.
    panel.style.top = "1000px";
    panel.style.height = "100px";
    expect(clearCard(plaque, host, TAPPED)).toBeUndefined();
    expect(clearPanel(plaque, host, true, false, true)).toBe(false);
    expect(clearPanel(plaque, host, true, false, true, true)).toBe(true);
    expect(cardOf(host).foot).toBe(plaque.offsetTop - 12);
  });

  it("brings back at an answer a statement a longer one before it pushed under the bar, not the child's scroll", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(300);
    const { host, viewport } = sheetOf(340);
    placePlaque(plaque, host);
    expect(clearCard(plaque, host, TAPPED)).toBeUndefined();
    expect(clearPanel(plaque, host, true, false, true)).toBe(true);
    const pushed = viewport.scrollTop;
    expect(cardOf(host).top).toBeLessThan(60);
    plaque.querySelector(".nt-plaque-over")?.remove();
    placePlaque(plaque, host);
    // The plaque shrinks under the child's taps: the sheet stays.
    expect(clearCard(plaque, host, TAPPED)).toBeUndefined();
    expect(viewport.scrollTop).toBe(pushed);
    expect(clearCard(plaque, host, { ...TAPPED, answered: true })).toBeDefined();
    expect(cardOf(host).top).toBe(72);
    viewport.scrollTop = 90;
    expect(clearCard(plaque, host, { ...TAPPED, answered: true })).toBeUndefined();
  });

  it("draws a card too tall for its room back as far as it may be, its panel over the plaque and the least of its statement hidden", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(300);
    // A panel that fits at the learner's own zoom, one a little too tall, and one far too tall.
    for (const spare of [-20, 30, 400]) {
      const room = plaque.offsetTop - 12 - 72;
      const sheet = zooming(sheetOf(room + spare));
      const { host } = sheet;
      placePlaque(plaque, host);
      const { top = 0, foot = 0 } = cardOf(host);
      const aside = clearCard(plaque, host, { ...TAPPED, answered: true });
      expect(aside?.from).toMatchObject({ zoom: 1, top: 0 });
      expect(sheet.host.zoom).toBe(0.85);
      expect(Math.abs((cardOf(host).foot ?? 0) - (plaque.offsetTop - 12))).toBeLessThan(2);
      // What the room does not hold of the card as it is drawn.
      const over = (foot - top) * 0.85 - room;
      expect(Math.abs(72 - (cardOf(host).top ?? 0) - over)).toBeLessThan(2);
      // Drawn back as far as it may be, the next answer draws it no further.
      const drawn = host.zoom;
      expect(
        clearCard(plaque, host, { ...TAPPED, was: aside, answered: true })?.to.zoom ?? drawn,
      ).toBe(drawn);
      host.closest("main")?.remove();
    }
  });

  it("stands a step's card whole as it opens, at every width, and larger again as its parts settle", async () => {
    await page.viewport(820, 1180);
    const plaque = plaqueOf(300);
    const { host } = zooming(sheetOf(plaque.offsetTop - 242 + 100));
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("middle");
    const was = clearCard(plaque, host, { ...TAPPED, opening: true });
    expect(host.zoom).toBeLessThan(1);
    expect(cardOf(host).top).toBeGreaterThanOrEqual(71);
    expect(cardOf(host).foot).toBeLessThanOrEqual(plaque.offsetTop - 11);
    // A verdict after it goes by the same rule, though the window is wide.
    plaque
      .querySelector<HTMLElement>(".nt-plaque-over > div")
      ?.style.setProperty("height", "315px");
    placePlaque(plaque, host);
    const drawn = host.zoom;
    const less = clearCard(plaque, host, { ...TAPPED, was, answered: true });
    expect(host.zoom).toBeLessThan(drawn);
    plaque.querySelector(".nt-plaque-over")?.remove();
    placePlaque(plaque, host);
    clearCard(plaque, host, { ...TAPPED, was: less, opening: true });
    expect(host.zoom).toBe(1);
  });

  it("opens a card too tall even so at its statement, or at its picture where that was read", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(300);
    const opening = { ...TAPPED, opening: true };
    const first = zooming(sheetOf(500)).host;
    placePlaque(plaque, first);
    expect(clearCard(plaque, first, { ...opening, unread: true })).toBeDefined();
    expect(first.zoom).toBe(0.85);
    expect(Math.abs((cardOf(first).top ?? 0) - 72)).toBeLessThan(2);
    first.closest("main")?.remove();
    const next = zooming(sheetOf(500)).host;
    placePlaque(plaque, next);
    expect(clearCard(plaque, next, opening)).toBeDefined();
    expect(Math.abs((cardOf(next).foot ?? 0) - (plaque.offsetTop - 12))).toBeLessThan(2);
  });

  it("keeps a plaque its room beside a card too tall as it opens, drawn back no further than that", async () => {
    await page.viewport(1180, 820);
    const plaque = plaqueOf(200);
    const { host } = zooming(sheetOf(760, 412, 752));
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("side");
    const opening = { ...TAPPED, opening: true };
    const was = clearCard(plaque, host, opening);
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("side");
    expect(host.zoom).toBeLessThan(0.95);
    expect(host.zoom).toBeGreaterThan(0.88);
    // Its statement read already, the picture ends over the foot of the window.
    expect(Math.abs((cardOf(host).foot ?? 0) - (820 - 12))).toBeLessThan(2);
    clearCard(plaque, host, { ...opening, was });
    expect(host.zoom).toBe(was?.to.zoom);
    host.closest("main")?.remove();
    // With no room to spare beside it, it stays as it stands.
    const wide = zooming(sheetOf(900, 364, 800)).host;
    placePlaque(plaque, wide);
    expect(plaque.dataset.at).toBe("side");
    expect(clearCard(plaque, wide, opening)).toBeUndefined();
    expect(wide.zoom).toBe(1);
    wide.closest("main")?.remove();
    // One that stands whole over the plaque in the middle is drawn back for it there.
    plaque.querySelector(".nt-plaque-over")?.remove();
    const whole = zooming(sheetOf(640, 372, 792)).host;
    placePlaque(plaque, whole);
    expect(plaque.dataset.at).toBe("side");
    const room = clearCard(plaque, whole, { tapped: false, opening: true });
    placePlaque(plaque, whole);
    expect(plaque.dataset.at).toBe("middle");
    expect(cardOf(whole).top).toBeGreaterThanOrEqual(71);
    expect(cardOf(whole).foot).toBeLessThanOrEqual(plaque.offsetTop - 11);
    clearCard(plaque, whole, { tapped: false, opening: true, was: room });
    expect(whole.zoom).toBe(room?.to.zoom);
  });

  it("makes a paper left large by the step before smaller where the plaque beside has no room to give", async () => {
    await page.viewport(1180, 820);
    const plaque = plaqueOf(200);
    /** The sheet with its paper as the element lays it by `tracing`, right to 1164 at a scale of 1. */
    const laid = (h: number) => {
      const { host } = zooming(sheetOf(h, 364, 800));
      const parts = [".tracing-cover", ".widget-panel"].map(
        (name) => host.shadowRoot?.querySelector(name) as HTMLElement,
      );
      let tracing = { at: [364, 102] as [number, number], scale: 1, hidden: false, opaque: true };
      Object.defineProperty(host, "tracing", {
        get: () => tracing,
        set: (to: typeof tracing) => {
          tracing = to;
          const [cover, panel] = parts as [HTMLElement, HTMLElement];
          for (const part of [cover, panel]) {
            part.style.left = `${to.at[0]}px`;
            part.style.width = `${800 * to.scale}px`;
          }
          cover.style.height = `${140 * to.scale}px`;
          panel.style.top = `${102 + 140 * to.scale}px`;
          panel.style.height = `${h * to.scale}px`;
        },
      });
      return { host: host as typeof host & { tracing: typeof tracing } };
    };
    const { host } = laid(760);
    placePlaque(plaque, host);
    expect(plaque.dataset.at).toBe("side");
    const opening = { ...TAPPED, opening: true, letters: 24 };
    const was = clearCard(plaque, host, opening);
    expect(host.zoom).toBe(1);
    expect(host.tracing.scale).toBeLessThan(1);
    expect(host.tracing.scale).toBeGreaterThan(0.7);
    // About its right edge: what stands beside it at the start only gains room.
    expect(host.tracing.at[0] + 800 * host.tracing.scale).toBeCloseTo(1164, 0);
    expect(host.tracing).toMatchObject({ hidden: false, opaque: true });
    // Once: the round after stands the smaller card whole by a scroll alone.
    const { tracing } = host;
    clearCard(plaque, host, { ...opening, was });
    expect(host.tracing).toBe(tracing);
    expect(host.zoom).toBe(1);
    expect(cardOf(host).top).toBeGreaterThanOrEqual(68);
    expect(cardOf(host).foot).toBeLessThanOrEqual(820 - 11);
    // A taller step after it makes it no smaller than a finger's part of how it lay at first.
    const panel = host.shadowRoot?.querySelector(".widget-panel") as HTMLElement;
    panel.style.height = `${panel.offsetHeight + 60}px`;
    clearCard(plaque, host, { ...opening, was });
    expect(host.tracing).toEqual(tracing);
    if (was === undefined) throw new Error("no room made");
    // With a stroke beside it now, it stays where it is by it, and the stroke gone, goes back.
    const stroke = { id: 1, pointer: "pen", points: [] };
    const written = { kind: "write", t: 1, stroke };
    Object.assign(host, { history: [written] });
    giveBack(host, was, true);
    expect(host.tracing).toEqual(tracing);
    Object.assign(host, { history: [written, { kind: "keep", t: 2, ids: [1], words: ["a"] }] });
    // Given back, as before a window of another width, it lies as it did.
    giveBack(host, was, true);
    expect(host.tracing).toMatchObject({ at: [364, 102], scale: 1 });
    host.closest("main")?.remove();
    // It is made smaller beside strokes that are gone, and not beside one that is there.
    for (const [ids, smaller] of [
      [[1], true],
      [[], false],
    ] as const) {
      const other = laid(760).host;
      Object.assign(other, { history: [written, { kind: "keep", t: 2, ids, words: ["a"] }] });
      placePlaque(plaque, other);
      clearCard(plaque, other, opening);
      expect(other.tracing.scale < 1).toBe(smaller);
      other.closest("main")?.remove();
    }
    // One whose letters would be too small so stays as it was laid.
    const tall = laid(1600).host;
    placePlaque(plaque, tall);
    expect(plaque.dataset.at).toBe("side");
    clearCard(plaque, tall, opening);
    expect(tall.tracing.scale).toBe(1);
  });

  it("ends a picture too tall for its room over the plaque after an answer, drawn back already or not", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(260);
    const fork = { tapped: false };
    const stood = [undefined, { ...fork, opening: true }].map((first) => {
      const { host } = zooming(sheetOf(900));
      placePlaque(plaque, host);
      const was = first && clearCard(plaque, host, first);
      const block = plaque.querySelector<HTMLElement>(".nt-plaque-over > div");
      block?.style.setProperty("height", "330px");
      placePlaque(plaque, host);
      clearCard(plaque, host, { ...fork, was, answered: true });
      const { foot = 0 } = cardOf(host);
      expect(Math.abs(foot - (plaque.offsetTop - 12))).toBeLessThan(2);
      block?.style.setProperty("height", "260px");
      const { zoom } = host;
      host.closest("main")?.remove();
      return [zoom, Math.round(foot)];
    });
    expect(stood[0]).toEqual(stood[1]);
  });

  /** The letters of a phone's paper, by which the sheet's own of 287 px have 16. */
  const LETTERS = (16 * 400) / 287;
  const partsOf = (plaque: HTMLElement) => ({
    over: plaque.querySelector(".nt-plaque-over") as HTMLElement,
    lines: plaque.querySelector(".nt-plaque-lines") as HTMLElement,
  });

  it("draws a step's card back no further than its instruction is read, 9 px, and one laid small not at all", async () => {
    await page.viewport(390, 844);
    for (const [letters, tapped, least] of [
      [LETTERS, false, 13.2 / 16],
      [LETTERS, true, 0.85],
      [LETTERS * 0.9, false, 13.2 / 14.4],
      [LETTERS * 0.9, true, 13.2 / 14.4],
      [LETTERS * 0.8, true, 1],
      [LETTERS * 2, false, 0.6],
    ] as const) {
      const { host } = zooming(sheetOf(600));
      const { top = 0, foot = 0 } = cardOf(host);
      const tall = leastHeight(host, undefined, { tapped, letters }) ?? 0;
      expect(tall / (foot - top)).toBeCloseTo(least, 2);
      host.closest("main")?.remove();
    }
  });

  it("draws one too tall for that back further, to be whole: the statement still read, a paper of no words freely", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(100);
    for (const [letters, tapped, wordless, least] of [
      [LETTERS * 0.8, false, false, 9 / 12.8],
      [LETTERS * 0.8, false, true, 0.6],
      [LETTERS * 0.8, true, false, 0.8],
      [LETTERS * 0.75, true, false, 10 / 12],
    ] as const) {
      const { host } = zooming(sheetOf(1200));
      placePlaque(plaque, host);
      clearCard(plaque, host, { tapped, wordless, letters, answered: true });
      expect(host.zoom).toBeCloseTo(least, 2);
      host.closest("main")?.remove();
    }
  });

  it("holds the plaque so low that the card stands whole at that, its words over the row scrolled within it", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(400);
    const { host } = zooming(sheetOf(240));
    const step = { tapped: false, letters: LETTERS };
    // As tall as its words, whatever holds them.
    (partsOf(plaque).over.firstElementChild as HTMLElement).style.flex = "none";
    placePlaque(plaque, host);
    const natural = plaque.offsetHeight;
    expect(holdPlaque(plaque, host, undefined, step)).toBe(true);
    expect(plaque.offsetHeight).toBeLessThan(natural);
    const { over, lines } = partsOf(plaque);
    expect(over.clientHeight).toBeGreaterThanOrEqual(148);
    expect(over).toHaveAttribute("data-more");
    // Words with no button in them are reached by the keys.
    expect(over.tabIndex).toBe(0);
    expect(lines).not.toHaveAttribute("data-more");
    placePlaque(plaque, host);
    const was = clearCard(plaque, host, { ...step, answered: true });
    expect(cardOf(host).top).toBeGreaterThanOrEqual(71);
    expect(cardOf(host).foot).toBeLessThanOrEqual(plaque.offsetTop - 11);
    expect(host.zoom).toBeGreaterThanOrEqual(0.825);
    // Drawn back, the card asks for the same height of the plaque; under a sheet of the learner's own
    // zoom it stays, and shorter words need none.
    expect(holdPlaque(plaque, host, was, step)).toBe(false);
    const drawn = host.zoom;
    host.zoom = 1.4;
    expect(holdPlaque(plaque, host, was, step)).toBe(false);
    host.zoom = drawn;
    (over.firstElementChild as HTMLElement).style.height = "60px";
    holdPlaque(plaque, host, was, step);
    expect(over).not.toHaveAttribute("data-more");
    expect(over).not.toHaveAttribute("tabindex");
    // On a window with the room, and with no sheet, nothing holds it.
    (over.firstElementChild as HTMLElement).style.height = "400px";
    holdPlaque(plaque, host, was, step);
    expect(plaque.offsetHeight).toBeLessThan(natural);
    holdPlaque(plaque, null, undefined, step);
    expect(plaque.offsetHeight).toBe(natural);
    await page.viewport(820, 1180);
    holdPlaque(plaque, host, was, step);
    expect(partsOf(plaque).over.scrollHeight).toBe(partsOf(plaque).over.clientHeight);
  });

  it("holds what stands over the row a line lower where the card is hidden else", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(400);
    (partsOf(plaque).over.firstElementChild as HTMLElement).style.flex = "none";
    const step = { tapped: true, letters: LETTERS };
    const held = [300, 700].map((height) => {
      const { host } = zooming(sheetOf(height));
      placePlaque(plaque, host);
      holdPlaque(plaque, host, undefined, step);
      host.closest("main")?.remove();
      return partsOf(plaque).over.offsetHeight;
    });
    expect(held[1]).toBe(120);
    expect(held[0]).toBeGreaterThanOrEqual(148);
  });

  it("holds choices so that the fold cuts one of them, never at a gap between two", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(400);
    const { over } = partsOf(plaque);
    const step = { tapped: false, letters: LETTERS };
    for (const each of [34, 40, 46, 52, 58, 64, 70, 100]) {
      const choice = `<button type="button" style="flex: none; height: ${each}px">A</button>`;
      over.innerHTML = choice.repeat(6);
      const { host } = zooming(sheetOf(300));
      placePlaque(plaque, host);
      holdPlaque(plaque, host, undefined, step);
      host.closest("main")?.remove();
      expect(over).toHaveAttribute("data-more");
      const fold = over.getBoundingClientRect().bottom;
      const cut = [...over.children].some((one) => {
        const { top, bottom } = one.getBoundingClientRect();
        return top < fold - 15 && bottom > fold + 9;
      });
      expect(cut, `choices of ${each} px`).toBe(true);
    }
  });

  it("holds the lines of the row too where little stands over it, and shows what is said last, or a hint's question", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(60);
    const { host } = zooming(sheetOf(440));
    const step = { tapped: false, letters: LETTERS };
    const { over, lines } = partsOf(plaque);
    lines.innerHTML = [1, 2, 3]
      .map((n) => `<p class="nt-bubble" style="flex: none; height: 60px">${n}</p>`)
      .join("");
    placePlaque(plaque, host);
    readNew(plaque, {});
    expect(holdPlaque(plaque, host, undefined, step)).toBe(true);
    expect(over.scrollHeight).toBe(over.clientHeight);
    expect(lines.clientHeight).toBeGreaterThanOrEqual(84);
    expect(lines.clientHeight).toBeLessThan(200);
    // The last line whole, with nothing under it, its beginning clear of the edge that fades.
    const last = lines.lastElementChild as HTMLElement;
    const into = () => last.getBoundingClientRect().top - lines.getBoundingClientRect().top;
    expect(into()).toBeGreaterThanOrEqual(15);
    expect(lines).toHaveAttribute("data-gone");
    expect(lines).not.toHaveAttribute("data-more");
    readNew(plaque, { first: true });
    expect(lines.scrollTop).toBe(0);
    expect(lines).toHaveAttribute("data-more");
    readNew(plaque, { over: true });
    expect(lines.scrollTop).toBeGreaterThan(0);
    // One as tall as the room stands whole, to its last word, and nothing fades over its first ones.
    const above = () => getComputedStyle(lines).getPropertyValue("--nt-fold-above").trim();
    last.style.height = `${lines.clientHeight}px`;
    readNew(plaque, {});
    expect(Math.abs(into())).toBeLessThanOrEqual(1);
    expect(Number.parseFloat(above())).toBeLessThanOrEqual(1);
    expect(lines).not.toHaveAttribute("data-more");
    // One taller than the room is read from its beginning, the edge under it saying that more follows.
    last.style.height = "200px";
    readNew(plaque, {});
    expect(Math.abs(into())).toBeLessThanOrEqual(1);
    expect(Number.parseFloat(above())).toBeLessThanOrEqual(1);
    expect(lines).toHaveAttribute("data-more");
    // The fade cuts no ring of focus.
    lines.focus({ focusVisible: true } as FocusOptions);
    expect(getComputedStyle(lines).maskImage).toBe("none");
    // With no line to read, or no plaque, it reads nothing.
    lines.innerHTML = "";
    readNew(plaque, {});
    readNew(null, {});
    expect(lines).not.toHaveAttribute("data-more");
  });

  it("keeps a pull at the end of its words from the page, which Android would reload", () => {
    for (const part of Object.values(partsOf(plaqueOf(400)))) {
      expect(getComputedStyle(part).overscrollBehaviorY).toBe("contain");
    }
  });

  it("hides the sheet's tools while a card drawn back runs under them, on a phone alone", async () => {
    await page.viewport(390, 844);
    const { host } = sheetOf(100);
    clearTools(host, true);
    expect(host).not.toHaveAttribute("tools-hidden");
    const part = (name: string) => host.shadowRoot?.querySelector(name) as HTMLElement;
    for (const name of [".tracing-cover", ".widget-panel"]) part(name).style.left = "50px";
    clearTools(host, true);
    expect(host).toHaveAttribute("tools-hidden");
    part(".tools").style.display = "none";
    clearTools(host, true);
    expect(host).toHaveAttribute("tools-hidden");
    clearTools(host, false);
    expect(host).not.toHaveAttribute("tools-hidden");
    await page.viewport(820, 1180);
    part(".tools").style.display = "";
    clearTools(host, true);
    expect(host).not.toHaveAttribute("tools-hidden");
  });

  it("leaves a card too tall for a sheet with no zoom, and clears a plaque at every width", async () => {
    await page.viewport(390, 844);
    const plaque = plaqueOf(100);
    const tall = sheetOf(700);
    placePlaque(plaque, tall.host);
    expect(clearCard(plaque, tall.host, TAPPED)).toBeUndefined();
    expect(tall.viewport.scrollTop).toBe(0);
    await page.viewport(820, 1180);
    const wide = sheetOf(plaque.offsetTop - 12 - 242 + 30);
    placePlaque(plaque, wide.host);
    expect(plaque.dataset.at).toBe("middle");
    expect(clearCard(plaque, wide.host, TAPPED)).toBeDefined();
    expect(cardOf(wide.host).foot).toBeLessThanOrEqual(plaque.offsetTop - 11);
  });
});

describe("the rounds of the observer the panel's scroll answers", () => {
  const sized = (target: Element, width: number, height: number): Resized => ({
    target,
    contentRect: { width, height },
  });

  it("are a part laid, and a change of its height at the width it had", () => {
    const panel = document.createElement("div");
    const plaque = document.createElement("aside");
    const paper = document.createElement("div");
    const seen = new WeakMap<Element, Resized["contentRect"]>();
    const parts = [panel, plaque];
    // Hidden, then laid: the first round with a width.
    expect(heightChanged([sized(panel, 0, 0)], parts, seen)).toBe(false);
    expect(heightChanged([sized(panel, 298, 324)], parts, seen)).toBe(true);
    expect(heightChanged([sized(plaque, 374, 252)], parts, seen)).toBe(true);
    // A verdict grows the plaque; a new line of copies grows the panel.
    expect(heightChanged([sized(plaque, 374, 350)], parts, seen)).toBe(true);
    expect(heightChanged([sized(panel, 298, 370)], parts, seen)).toBe(true);
    // The window turned, the plaque gone beside the column: a change of width is none.
    expect(heightChanged([sized(plaque, 704, 120)], parts, seen)).toBe(false);
    expect(heightChanged([sized(panel, 630, 520)], parts, seen)).toBe(false);
    // Nor is a change of the paper's frame, which a zoom resizes, nor a round with no change.
    expect(heightChanged([sized(paper, 298, 400), sized(paper, 298, 500)], parts, seen)).toBe(
      false,
    );
    expect(heightChanged([sized(panel, 630, 520)], parts, seen)).toBe(false);
  });
});

describe("a choice over the plaque's row", () => {
  it("keeps its edge and its ring of focus inside what scrolls, and takes no more room for it", async () => {
    await page.viewport(1024, 768);
    const plaque = plaqueOf(0);
    const alone = plaque.offsetHeight;
    plaque.remove();
    const held = plaqueOf(60);
    const over = held.querySelector(".nt-plaque-over") as HTMLElement;
    const choice = over.firstElementChild as HTMLElement;
    const [out, box] = [over.getBoundingClientRect(), choice.getBoundingClientRect()];
    // The plaque comes in scaled.
    expect(out.bottom - box.bottom).toBeGreaterThan(3);
    expect(box.left - out.left).toBeGreaterThan(3);
    expect(over.scrollHeight).toBe(over.clientHeight);
    // The choice, and the 10 between it and the row.
    expect(held.offsetHeight).toBe(alone + 60 + 10);
    const row = held.querySelector(".nt-plaque-row") as HTMLElement;
    expect(Math.round(choice.getBoundingClientRect().left)).toBe(
      Math.round(row.getBoundingClientRect().left),
    );
  });
});

describe("a lesson's step on an iPad held upright", () => {
  it("lays the sheet across the whole width, and the plaque at its foot no taller than what it says", async () => {
    await page.viewport(820, 1180);
    const fixture = walkFixture();
    render(inLanguage(fixture.element));
    await fixture.ready;
    const plaque = await screen.findByRole("complementary", { name: "Tutor" });
    await screen.findByText("The cards didn’t load. Go on to the next step.");
    const sheet = document.querySelector("novatrail-canvas") as HTMLElement;
    await waitFor(() => expect(sheet.getBoundingClientRect().width).toBe(820));
    const box = boxOf(plaque);
    expect(box.bottom).toBe(1180 - 16);
    expect(box.width).toBe(704);
    expect(box.height).toBeLessThan(1180 / 3);
    // Its statuses with nothing to say yet stay in what a screen reader reads, and take no room.
    const quiet = plaque.querySelectorAll<HTMLElement>(".nt-plaque-over > p:empty");
    expect(quiet.length).toBeGreaterThan(0);
    for (const status of quiet) {
      expect(getComputedStyle(status).display).not.toBe("none");
      expect(status.offsetHeight).toBeLessThanOrEqual(1);
    }
  });
});
