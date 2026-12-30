// The keyboard over the shell's window, on a stand-in for what of the window it moves: how much it
// covers is told in the root's property, and a page the system slid up is put back where its field
// has risen by itself.
import { afterEach, expect, it, vi } from "vitest";
import { insets } from "../app/view.ts";
import { coveredBy, followKeyboard, type KeyboardWindow } from "./keyboard.ts";

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.blockSize = "";
});

/** A window 800 high whose keyboard, zoom and scroll the test sets. */
class FakeWindow extends EventTarget implements KeyboardWindow {
  readonly innerHeight = 800;
  readonly document = document;
  readonly scrollX = 0;
  scrollY = 0;
  readonly visualViewport = Object.assign(new EventTarget(), {
    height: 800,
    scale: 1,
    offsetTop: 0,
  }) as unknown as VisualViewport & { height: number; scale: number; offsetTop: number };
  readonly scrolled = vi.fn();
  scrollTo(_: number, y: number): void {
    this.scrolled(y);
    this.scrollY = y;
    this.visualViewport.offsetTop = 0;
  }
  requestAnimationFrame(call: () => void): number {
    call();
    return 0;
  }
  /** The keyboard covers this much, and the system slides the page up by `slid`. */
  covers(keys: number, slid = 0): void {
    this.visualViewport.height = 800 - keys;
    this.visualViewport.offsetTop = slid;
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

it("puts a page of one window's height back at its top, but for a field that would be under the keys", () => {
  const on = new FakeWindow();
  const height = document.documentElement.scrollHeight + 10;
  Object.assign(on, { innerHeight: height });
  follow(on);
  const input = field();
  input.focus();
  const box = vi.spyOn(input, "getBoundingClientRect");
  const covers = (bottom: number) => {
    box.mockReturnValue(new DOMRect(0, bottom - 40, 100, 40));
    on.scrollY = 80;
    on.visualViewport.height = height - 336;
    on.visualViewport.dispatchEvent(new Event("resize"));
    return on.scrollY;
  };
  // 80 lower with the page at its top.
  expect(covers(height - 336 - 90)).toBe(0);
  expect(covers(height - 336 - 70)).toBe(80);
});

it("does nothing in a browser that does not tell what is seen", () => {
  const on = new FakeWindow();
  Object.assign(on, { visualViewport: null });
  follow(on);
  expect(document.documentElement.style.getPropertyValue("--nt-in-keys")).toBe("");
});
