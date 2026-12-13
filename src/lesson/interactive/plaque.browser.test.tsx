// The tutor's plaque of a lesson's step, with the theme's rules: where `placePlaque` puts it by the
// column of the tracing paper and the widget it reads from a sheet's own parts — in the middle of
// the window's foot while it clears them, else beside them in the room the sheet leaves at its
// start, or in the middle still where that room is too narrow —; and the lesson's screen on an iPad
// held upright, its sheet across the whole width and the plaque no taller than what it says.
import "@altnovatrail/canvas";
import "../../theme/theme.css";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { inLanguage } from "../../test/language.tsx";
import { walkFixture } from "../../test/walk.tsx";
import { placePlaque } from "./plaque.ts";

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

  it("is never wider than 704 beside the column, and stays in the middle where the room there is under 280", async () => {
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
