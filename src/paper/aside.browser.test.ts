// How far the sheet goes sideways for the tutor's open panel, on a sheet of its own parts: a paper
// clear of the panel, one wider than the room beside it, which goes as far as the bar of tools, a
// widget's panel wider than the paper, a sheet already clear, one with no room to give; and the way
// back, left alone once the learner has scrolled the sheet past where it was brought.
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { moveAside, moveBack } from "./aside.ts";

/** A sheet as the element lays it at 1194: the bar of tools to 68, and the paper from `left` to 1178. */
function sheetWith(left: number, widget?: { readonly left: number; readonly width: number }) {
  const host = document.createElement("div");
  host.style.cssText = "position: fixed; inset: 0";
  document.body.append(host);
  const root = host.attachShadow({ mode: "open" });
  const box = (x: number, w: number) =>
    `position: absolute; left: ${x}px; top: 100px; width: ${w}px; height: 300px`;
  root.innerHTML = `<div class="viewport" style="position: absolute; inset: 0; overflow: auto">
      <div style="position: relative; width: 2372px; height: 900px">
        <div class="tracing-cover" style="${box(left, 1178 - left)}"></div>
        ${widget === undefined ? "" : `<div class="widget-panel" style="${box(widget.left, widget.width)}"></div>`}
      </div>
    </div>
    <div class="tools" style="${box(16, 52)}"></div>`;
  return { host, root, viewport: root.querySelector(".viewport") as HTMLElement };
}

/** The panel at the window's right: from 778 at 1194. */
function panel(): HTMLElement {
  const aside = document.createElement("aside");
  aside.style.cssText = "position: fixed; top: 74px; right: 16px; width: 400px; height: 700px";
  document.body.append(aside);
  return aside;
}

const settled = (viewport: HTMLElement, at: number) =>
  expect.poll(() => Math.round(viewport.scrollLeft)).toBe(at);

afterEach(() => document.body.replaceChildren());

describe("the sheet beside the tutor's open panel", () => {
  it("brings the paper 12 clear of the panel, and back", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith(554);
    const moved = moveAside(host, panel());
    await settled(viewport, 1178 + 12 - 778);
    if (moved === undefined) throw new Error("not moved");
    moveBack(moved);
    await settled(viewport, 0);
  });

  it("goes back to where it was after the panel is closed and opened again at once", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith(554);
    const beside = panel();
    const first = moveAside(host, beside);
    await settled(viewport, 412);
    if (first === undefined) throw new Error("not moved");
    moveBack(first);
    const again = moveAside(host, beside);
    expect(again?.from).toBe(0);
    await settled(viewport, 412);
    if (again !== undefined) moveBack(again);
    await settled(viewport, 0);
  });

  it("brings a paper wider than the room as far as the bar of tools", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith(378);
    moveAside(host, panel());
    await settled(viewport, 378 - 80);
  });

  it("goes by the widget's panel too, where it is wider than the paper", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith(554, { left: 460, width: 718 });
    moveAside(host, panel());
    await settled(viewport, 460 - 80);
  });

  it("moves nothing with no paper laid, with it clear already, or with no room worth a move", async () => {
    await page.viewport(1194, 834);
    const beside = panel();
    expect(moveAside(document.createElement("div"), beside)).toBeUndefined();
    const { host, root, viewport } = sheetWith(84);
    expect(moveAside(host, beside)).toBeUndefined();
    const paper = root.querySelector(".tracing-cover") as HTMLElement;
    paper.style.width = "500px";
    expect(moveAside(host, beside)).toBeUndefined();
    paper.style.height = "0";
    expect(moveAside(host, beside)).toBeUndefined();
    expect(viewport.scrollLeft).toBe(0);
  });

  it("leaves a sheet the learner has scrolled past it where it is", async () => {
    await page.viewport(1194, 834);
    const { host, viewport } = sheetWith(554);
    const moved = moveAside(host, panel());
    await settled(viewport, 412);
    viewport.scrollTo({ left: 900, behavior: "instant" });
    if (moved !== undefined) moveBack(moved);
    await new Promise((done) => setTimeout(done, 300));
    expect(viewport.scrollLeft).toBe(900);
  });
});
