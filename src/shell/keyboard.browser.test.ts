// The keyboard over the shell's window, on a stand-in for what of the window it moves: how much it
// covers is told in the root's property, and a page the system slid up is put back where its field
// has risen by itself.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { insets } from "../app/view.ts";
import { coveredBy, followKeyboard, type KeyboardWindow } from "./keyboard.ts";

beforeEach(() => page.viewport(1000, 800));
afterEach(() => {
  document.body.replaceChildren();
  document.body.style.blockSize = "";
});

/**
 * A window as high as the page's own, whose keyboard, zoom and scroll the test sets. As in WebKit on
 * iOS, `innerHeight` and what is seen end where the page does: slid up, both are shorter by what of
 * them lies past its foot.
 */
class FakeWindow extends EventTarget implements KeyboardWindow {
  readonly document = document;
  readonly scrollX = 0;
  scrollY = 0;
  /** What the keyboard leaves of the window. */
  private left = this.high;
  readonly visualViewport = Object.assign(new EventTarget(), {
    height: this.left,
    scale: 1,
    offsetTop: 0,
  }) as unknown as VisualViewport & { height: number; scale: number; offsetTop: number };
  readonly scrolled = vi.fn();
  get high(): number {
    return document.documentElement.clientHeight;
  }
  get innerHeight(): number {
    const { scrollHeight } = document.documentElement;
    return Math.min(this.high, scrollHeight - this.scrollY);
  }
  scrollTo(_: number, y: number): void {
    this.scrolled(y);
    this.scrollY = y;
    this.visualViewport.offsetTop = 0;
    this.visualViewport.height = this.left;
    this.visualViewport.dispatchEvent(new Event("scroll"));
  }
  requestAnimationFrame(call: () => void): number {
    call();
    return 0;
  }
  /** The keyboard covers this much, and the system slides what is seen up by `slid`. */
  covers(keys: number, slid = 0): void {
    this.left = this.high - keys;
    this.visualViewport.height = this.left;
    this.visualViewport.offsetTop = slid;
    this.visualViewport.dispatchEvent(new Event("resize"));
  }
  /** The same on a page no longer than the window: all of it goes up, past its own foot. */
  slides(keys: number, by: number): void {
    this.left = this.high - keys;
    this.scrollY = by;
    this.visualViewport.offsetTop = by;
    this.visualViewport.height = Math.min(this.left, this.high - by);
    this.visualViewport.dispatchEvent(new Event("resize"));
  }
}

function follow(on: KeyboardWindow): void {
  const end = followKeyboard(on);
  ends.push(end);
}
const ends: (() => void)[] = [];
afterEach(() => {
  for (const end of ends.splice(0)) end();
  expect(insets().keys).toBe(0);
});

function field(inside?: string): HTMLElement {
  const box = document.createElement("div");
  if (inside !== undefined) box.className = inside;
  const input = document.createElement("input");
  box.append(input);
  document.body.append(box);
  return input;
}

it("reckons what is covered in the px of the page, whatever its zoom", () => {
  expect(coveredBy(800, { height: 464, scale: 1 })).toBe(336);
  expect(coveredBy(800, { height: 400, scale: 2 })).toBe(0);
  expect(coveredBy(800, { height: 232, scale: 2 })).toBe(336);
  expect(coveredBy(800, { height: 798.6, scale: 1 })).toBe(0);
});

it("holds the keyboard's height for the styles while it stands, and has the page laid out anew", () => {
  const on = new FakeWindow();
  const laid = vi.fn();
  on.addEventListener("resize", laid);
  follow(on);
  expect(insets().keys).toBe(0);
  on.covers(336);
  expect(insets().keys).toBe(336);
  on.covers(336);
  expect(laid).toHaveBeenCalledTimes(1);
  on.covers(0);
  expect(insets().keys).toBe(0);
  expect(laid).toHaveBeenCalledTimes(2);
});

it("puts a slid page back under a field that has risen itself, and where it stood", () => {
  document.body.style.blockSize = "4000px";
  const on = new FakeWindow();
  on.scrollY = 120;
  follow(on);
  field("nt-tutor-panel").focus();
  // The system slides the page before it tells of the keyboard.
  on.scrollY = 300;
  on.dispatchEvent(new Event("scroll"));
  on.covers(336, 40);
  expect(on.scrollY).toBe(120);
  on.scrollY = 260;
  on.dispatchEvent(new Event("scroll"));
  expect(on.scrollY).toBe(120);
  // Zoomed, it stands where the reader has moved it.
  on.visualViewport.scale = 1.5;
  on.visualViewport.offsetTop = 60;
  on.visualViewport.dispatchEvent(new Event("scroll"));
  expect(on.visualViewport.offsetTop).toBe(60);
});

it("leaves a page that scrolls to its field where the system put it", () => {
  document.body.style.blockSize = "4000px";
  const on = new FakeWindow();
  follow(on);
  field().focus();
  on.scrollY = 300;
  on.covers(336, 40);
  expect(on.scrolled).not.toHaveBeenCalled();
});

it("leaves a page to the learner's own scroll, once the keyboard stands", () => {
  document.body.style.blockSize = "4000px";
  const now = vi.spyOn(performance, "now").mockReturnValue(5000);
  const on = new FakeWindow();
  follow(on);
  field("nt-tutor-panel").focus();
  on.covers(336);
  now.mockReturnValue(7000);
  on.scrollY = 90;
  on.dispatchEvent(new Event("scroll"));
  now.mockRestore();
  expect(on.scrollY).toBe(90);
});

it.each([
  ["the tutor's field on an iPad on its side", 1376, 1032, "nt-tutor-panel", 498, 498],
  ["the tutor's field on an iPhone on its side", 956, 440, "nt-tutor-panel", 224, 288],
  ["the code on an iPad on its side", 1376, 1032, "welcome", 498, 224],
  ["the code on an iPhone on its side", 956, 440, "welcome", 224, 74],
  ["the tutor's field on an iPad turned with the keys up", 1032, 1376, "nt-tutor-panel", 403, 16],
])(
  "counts the whole keyboard under a page slid before it was told of: %s",
  async (_, width, height, inside, keys, slid) => {
    // The numbers are those of the simulators.
    await page.viewport(width, height);
    const on = new FakeWindow();
    follow(on);
    const input = field(inside);
    if (inside === "welcome") {
      const main = document.createElement("main");
      main.className = "nt-welcome";
      main.append(...document.body.childNodes);
      document.body.append(main);
    }
    input.focus();
    on.slides(keys, slid);
    expect(insets().keys).toBe(keys);
    expect(on.scrollY).toBe(0);
  },
);

it("leaves a page the learner scrolls past its foot, over the keyboard, and counts no higher one", () => {
  document.body.style.blockSize = "4000px";
  const now = vi.spyOn(performance, "now").mockReturnValue(5000);
  const on = new FakeWindow();
  follow(on);
  field("nt-tutor-panel").focus();
  on.covers(336);
  now.mockReturnValue(7000);
  // Its foot comes to 64 above the keys.
  const foot = document.documentElement.scrollHeight - 400;
  on.scrollY = foot;
  on.visualViewport.height = 400;
  on.visualViewport.dispatchEvent(new Event("scroll"));
  now.mockRestore();
  expect(insets().keys).toBe(336);
  expect(on.scrollY).toBe(foot);
});

it("puts a page of one window's height back at its top, but for a field that would be under the keys", () => {
  const on = new FakeWindow();
  follow(on);
  const input = field();
  input.focus();
  const box = vi.spyOn(input, "getBoundingClientRect");
  // As the page is slid, its layout stays, and so does the field in it.
  const slid = (bottom: number) => {
    box.mockReturnValue(new DOMRect(0, bottom - 40, 100, 40));
    on.slides(336, 80);
    return on.scrollY;
  };
  expect(slid(800 - 336 - 10)).toBe(0);
  expect(slid(800 - 336 + 10)).toBe(80);
  // The layout may go up with the page too: the field is then 80 higher in the window.
  on.visualViewport.offsetTop = 0;
  box.mockReturnValue(new DOMRect(0, 800 - 336 - 90 - 40, 100, 40));
  on.visualViewport.dispatchEvent(new Event("scroll"));
  expect(on.scrollY).toBe(0);
});

it("does nothing in a browser that does not tell what is seen", () => {
  const on = new FakeWindow();
  Object.assign(on, { visualViewport: null });
  follow(on);
  expect(document.documentElement.style.getPropertyValue("--nt-in-keys")).toBe("");
});
