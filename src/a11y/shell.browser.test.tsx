// The window of the native shell as it changes under a screen: turned, halved and covered by the
// keyboard, with what the system keeps of it laid in as src/test/insets.ts has it. A stroke under way
// and the work before it stay, the field in use stands above the keyboard, and no row breaks in two.
import "@altnovatrail/canvas";
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../theme/theme.css";
import type { Language } from "../i18n/language.ts";
import { cardOf } from "../paper/aside.ts";
import { atRest, overflows, underSystem } from "../test/a11y.ts";
import { type Insets, keepBySystem, WINDOWS } from "../test/insets.ts";
import { inLanguage } from "../test/language.tsx";
import { home, inviteCode, statementPicture, taskSheet } from "../test/scenes.tsx";
import { walkFixture } from "../test/walk.tsx";

const frames = async (count = 2) => {
  for (let frame = 0; frame < count; frame++) await new Promise(requestAnimationFrame);
};

/** The shell's window at this size, with this much kept by the system; gone after the test. */
async function windowOf(width: number, height: number, insets: Insets): Promise<void> {
  await page.viewport(width, height);
  onTestFinished(keepBySystem(insets));
  await frames();
}

const show = (scene: ReactNode, language: Language = "en") => render(inLanguage(scene, language));

const sheet = () => document.querySelector("novatrail-canvas") as CanvasElement;

/** The layer of the sheet that takes the pen. */
async function surface(): Promise<HTMLElement> {
  await vi.waitFor(() => expect(sheet()?.shadowRoot?.querySelector("canvas")).toBeTruthy());
  await atRest();
  const box = sheet().getBoundingClientRect();
  let at: Element | null = null;
  // Where nothing of app's own stands over it.
  await vi.waitFor(() => {
    at = sheet().shadowRoot?.elementFromPoint(box.left + box.width / 2, box.top + 420) ?? null;
    expect(at?.tagName).toBe("CANVAS");
  });
  return at as unknown as HTMLElement;
}

const pen = (on: Element, type: string, x: number, y: number) =>
  on.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 7,
      pointerType: "pen",
      pressure: 0.5,
      button: type === "pointermove" ? -1 : 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: x,
      clientY: y,
    }),
  );

afterEach(async () => {
  await page.viewport(1194, 834);
});

/** A window by its width and height, with what the system keeps of it. */
type Shape = readonly [number, number, Insets];

describe("the sheet of a task as the window changes", () => {
  const CHANGES: [string, Shape, Shape][] = [
    [
      "an iPad turned",
      [744, 1133, WINDOWS["an iPad mini"][2]],
      [1133, 744, WINDOWS["an iPad mini"][2]],
    ],
    ["an iPad's window halved", [1376, 1032, WINDOWS["an iPad mini"][2]], WINDOWS["half an iPad"]],
    ["an iPhone turned", WINDOWS["an iPhone"], WINDOWS["an iPhone on its side"]],
    [
      "the keyboard over an iPhone",
      WINDOWS["an iPhone"],
      [402, 874, { ...WINDOWS["an iPhone"][2], keys: 336 }],
    ],
  ];

  it.each(CHANGES)(
    "keeps the work, the scale and the stroke under way: %s",
    async (_, before, after) => {
      await windowOf(...before);
      const kept = vi.fn();
      show(taskSheet(await statementPicture(), kept));
      const on = await surface();
      const stroke = (y: number) => {
        pen(on, "pointerdown", 180, y);
        for (let i = 1; i <= 6; i++) pen(on, "pointermove", 180 + i * 10, y);
      };
      stroke(400);
      pen(on, "pointerup", 240, 400);
      expect(sheet().history).toHaveLength(1);
      const [first] = sheet().history;
      const scale = sheet().zoom;

      stroke(440);
      await windowOf(...after);
      await atRest();
      await frames(4);
      // The pen is still down, and writes on where it now is.
      const box = on.getBoundingClientRect();
      for (let i = 1; i <= 4; i++) pen(on, "pointermove", 240 + i * 10, box.top + 380);
      pen(on, "pointerup", 280, box.top + 380);

      const history = sheet().history;
      expect(history).toHaveLength(2);
      expect(history[0]).toEqual(first);
      const last = history[1];
      if (last?.kind !== "write") throw new Error("the stroke under way was not written");
      expect(last.stroke.points.length).toBeGreaterThanOrEqual(10);
      expect(sheet().zoom).toBe(scale);
      expect(kept).toHaveBeenCalled();
    },
  );
});

describe("the size of a task's paper beside the work as a phone is turned and turned back", () => {
  const [UP, SIDE] = [WINDOWS["an iPhone"], WINDOWS["an iPhone on its side"]];
  const paper = () => cardOf(sheet());
  const wide = () => {
    const card = paper();
    return card === undefined ? 0 : card.right - card.left;
  };
  const turn = async (to: Shape) => {
    await windowOf(...to);
    await atRest();
    await frames(8);
  };
  const line = (on: Element, y: number) => {
    pen(on, "pointerdown", 180, y);
    for (let i = 1; i <= 6; i++) pen(on, "pointermove", 180 + i * 10, y);
    pen(on, "pointerup", 240, y);
  };

  /** A task with a tall statement and a stroke under it, on a phone turned on its side. */
  async function turned() {
    await windowOf(...UP);
    const kept = vi.fn();
    show(taskSheet(await statementPicture(700), kept));
    const on = await surface();
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await atRest();
    const [before, tracing] = [wide(), sheet().tracing];
    line(on, 640);
    expect(sheet().history).toHaveLength(1);
    await turn(SIDE);
    await vi.waitFor(() =>
      expect(sheet().tracing?.scale).toBeLessThan((tracing?.scale ?? 1) * 0.7),
    );
    return { on, before, tracing, kept };
  }

  it("comes back with the window", async () => {
    const { before, tracing, kept } = await turned();
    await turn(UP);
    await vi.waitFor(() => expect(sheet().tracing).toEqual(tracing));
    await vi.waitFor(() => expect(wide()).toBeCloseTo(before, 0));
    // The work is kept with the paper as it lies now.
    const last = kept.mock.lastCall?.[1];
    expect(last({ taskId: "t" }).tracing).toEqual(tracing);
  });

  it("is the next step's own, whose statement is laid on the phone on its side", async () => {
    const { on } = await turned();
    const next = { ...sheet().paper, statement: await statementPicture(300) };
    Object.assign(sheet(), { paper: next });
    const laid = { ...sheet().tracing, at: [620, 130] as const, hidden: false, scale: 0.6 };
    sheet().tracing = laid;
    sheet().dispatchEvent(new CustomEvent("tracingchange", { detail: laid }));
    expect(on.isConnected).toBe(true);
    await turn(UP);
    expect(sheet().tracing?.scale).toBeLessThanOrEqual(0.6);
  });

  it("comes back in a lesson", async () => {
    await windowOf(...UP);
    show(walkFixture().element);
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await turn(UP);
    const before = wide();
    line(await surface(), 420);
    expect(sheet().history).toHaveLength(1);
    await turn(SIDE);
    await turn(UP);
    await vi.waitFor(() => expect(Math.abs(wide() - before)).toBeLessThan(2));
  });

  it("is not given back in the window that has made it small, whose size is told twice", async () => {
    const { tracing } = await turned();
    const small = sheet().tracing;
    // Told again before the canvas has laid the paper in it.
    sheet().tracing = tracing;
    window.dispatchEvent(new Event("resize"));
    sheet().tracing = small;
    sheet().dispatchEvent(new CustomEvent("tracingchange", { detail: small }));
    await frames(12);
    expect(sheet().tracing).toEqual(small);
  });

  it("comes back where the canvas has heard of the window first", async () => {
    const { before, tracing } = await turned();
    const small = sheet().tracing;
    await turn(UP);
    await vi.waitFor(() => expect(sheet().tracing).toEqual(tracing));
    const unheard = (event: Event) => event.stopImmediatePropagation();
    window.addEventListener("resize", unheard, true);
    await turn(SIDE);
    await vi.waitFor(() => expect(sheet().tracing?.scale).toBe(small?.scale));
    window.removeEventListener("resize", unheard, true);
    window.dispatchEvent(new Event("resize"));
    await frames(12);
    await turn(UP);
    await vi.waitFor(() => expect(sheet().tracing).toEqual(tracing));
    await vi.waitFor(() => expect(wide()).toBeCloseTo(before, 0));
  });

  it("stays small beside what was written on the phone on its side", async () => {
    const { on } = await turned();
    const small = sheet().tracing;
    line(on, 300);
    expect(sheet().history).toHaveLength(2);
    await turn(UP);
    expect(sheet().tracing?.scale).toBe(small?.scale);
  });

  it("stays where the learner has put it since", async () => {
    await turned();
    const small = sheet().tracing;
    if (small === undefined) throw new Error("no paper lies on the sheet");
    const moved = { ...small, at: [small.at[0] - 40, small.at[1]] as const };
    sheet().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    sheet().tracing = moved;
    sheet().dispatchEvent(new CustomEvent("tracingchange", { detail: moved }));
    await turn(UP);
    expect(sheet().tracing?.scale).toBe(small.scale);
  });
});

describe("the field in use above the keyboard", () => {
  const COVERED = {
    "a small iPhone": [375, 667, { ...WINDOWS["a small iPhone"][2], keys: 260 }],
    "an iPhone": [402, 874, { ...WINDOWS["an iPhone"][2], keys: 336 }],
    "an iPhone on its side": [874, 402, { ...WINDOWS["an iPhone on its side"][2], keys: 220 }],
    "an iPad mini": [744, 1133, { ...WINDOWS["an iPad mini"][2], keys: 380 }],
    "an iPad mini on its side": [1133, 744, { ...WINDOWS["an iPad mini"][2], keys: 440 }],
    "half an iPad": [560, 1032, { ...WINDOWS["half an iPad"][2], keys: 440 }],
  } as const;

  it("leaves a line of its own whole once the keyboard has gone, on a phone on its side", async () => {
    const [width, height, insets] = WINDOWS["an iPhone on its side"];
    await windowOf(width, height, insets);
    show(taskSheet(await statementPicture()));
    await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
    const field = await screen.findByRole("textbox");
    const line = document.createElement("p");
    line.className = "nt-ask-said";
    line.textContent = "Stopped: your question is back in the field";
    field.closest("form")?.append(line);
    await atRest();
    const cut = () => line.scrollHeight - line.getBoundingClientRect().height;
    expect(cut()).toBeLessThanOrEqual(1);
    expect(line.getBoundingClientRect().bottom).toBeLessThanOrEqual(height - insets.foot);
    await windowOf(width, height, { ...insets, keys: 260 });
    await atRest();
    expect(cut()).toBeGreaterThan(1);
  });

  it.each(Object.entries(COVERED))(
    "the tutor's, with the last words over it and the way to close it: %s",
    async (_, [width, height, insets]) => {
      await windowOf(width, height, { ...insets, keys: 0 });
      show(taskSheet(await statementPicture()));
      await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
      const field = await screen.findByRole("textbox");
      await windowOf(width, height, insets);
      await atRest();
      const own = field.getBoundingClientRect();
      const panel = document.querySelector(".nt-tutor-panel") as HTMLElement;
      expect(own.bottom).toBeLessThanOrEqual(height - insets.keys);
      expect(own.top).toBeGreaterThanOrEqual(insets.top);
      expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(insets.top - 1);
      const close = panel.querySelector("button[aria-label=Close]")?.getBoundingClientRect();
      expect(close?.top).toBeGreaterThanOrEqual(insets.top);
      expect(close?.bottom).toBeLessThanOrEqual(own.top + 1);
    },
  );

  // Between the clock and the keys, in px: what the smallest and the largest iPhone leave on their
  // side, and every height about them, over which nothing jumps.
  it.each([
    ["the smallest iPhone on its side", 667, 375, { top: 0, right: 0, foot: 0, left: 0 }, 101],
    ["the largest", 956, 440, { top: 18, right: 62, foot: 20, left: 62 }, 152],
  ] as const)(
    "the tutor's whole, with Send and the way to close it, where little is left: %s",
    async (_, width, height, insets, left) => {
      await windowOf(width, height, { ...insets, keys: 0 });
      show(taskSheet(await statementPicture()));
      await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
      const field = await screen.findByRole("textbox");
      await userEvent.fill(field, "One line\nand two\nand three\nand four\nand five");
      const panel = document.querySelector(".nt-tutor-panel") as HTMLElement;
      const box = (on: Element | null) => (on as Element).getBoundingClientRect();
      const form = panel.querySelector("form") as HTMLElement;
      const close = panel.querySelector("button[aria-label=Close]") as HTMLElement;
      const send = panel.querySelector("button[aria-label=Send]") as HTMLElement;
      const seen = async (above: number) => {
        await windowOf(width, height, { ...insets, keys: height - above });
        await atRest();
        const [whole, inside, out] = [box(form), box(panel), box(close)];
        const where = `${above} px`;
        expect(whole.top, where).toBeGreaterThanOrEqual(inside.top);
        expect(whole.bottom, where).toBeLessThanOrEqual(above);
        expect(box(field).top, where).toBeGreaterThanOrEqual(whole.top);
        expect(box(field).bottom, where).toBeLessThanOrEqual(whole.bottom);
        expect(box(field).height, where).toBeGreaterThanOrEqual(20);
        expect(out.top, where).toBeGreaterThanOrEqual(insets.top);
        expect(out.bottom <= whole.top + 0.5 || out.left >= whole.right, where).toBe(true);
        for (const key of [close, send]) {
          const { left: x, top: y, width: w, height: h } = box(key);
          for (const [across, down] of [
            [0.1, 0.5],
            [0.9, 0.5],
            [0.5, 0.1],
            [0.5, 0.9],
          ] as const) {
            const on = document.elementFromPoint(x + w * across, y + h * down);
            expect(key.contains(on) || on === form, `${where} ${key.ariaLabel}`).toBe(true);
          }
        }
        return { top: whole.top - inside.top, high: whole.height };
      };
      await seen(left);
      let last = await seen(90 + insets.top);
      for (let above = 95 + insets.top; above <= 300; above += 5) {
        const now = await seen(above);
        expect(Math.abs(now.top - last.top), `${above} px`).toBeLessThanOrEqual(20);
        expect(Math.abs(now.high - last.high), `${above} px`).toBeLessThanOrEqual(20);
        last = now;
      }
    },
  );

  it.each(Object.entries(COVERED))(
    "the invitation's code, with the button under it where the clock leaves it the room: %s",
    async (_, [width, height, insets]) => {
      await windowOf(width, height, { ...insets, keys: 0 });
      show(inviteCode());
      const box = (on: Element | null | undefined) => (on as Element).getBoundingClientRect();
      const card = document.querySelector(".nt-welcome .nt-column");
      const stood = box(card).top;
      await windowOf(width, height, insets);
      await atRest();
      const over = height - insets.keys;
      const code = box(document.querySelector(".nt-code-boxes"));
      expect(code.bottom).toBeLessThanOrEqual(over);
      expect(code.top).toBeGreaterThanOrEqual(insets.top);
      expect(box(card).top).toBeLessThanOrEqual(stood);
      // Its head stands under the clock, or the field would be under the keys.
      if (over > 390 + insets.top) {
        expect(box(card).top).toBeGreaterThanOrEqual(insets.top);
        expect(box(card?.querySelector(".nt-main")).bottom).toBeLessThanOrEqual(over);
      }
      // The name is beside the card or has left.
      const name = box(document.querySelector(".nt-welcome-brand"));
      const apart =
        name.bottom <= box(card).top || name.right <= box(card).left || name.bottom <= insets.top;
      expect(apart).toBe(true);
    },
  );
});

describe("the interactive lesson in the shell's window", () => {
  it.each(Object.entries(WINDOWS))(
    "has no target under what the system keeps: %s",
    async (_, [width, height, insets]) => {
      await windowOf(width, height, insets);
      show(walkFixture().element);
      await vi.waitFor(() => expect(document.querySelector(".nt-tutor-plaque")).toBeTruthy());
      await atRest();
      await expect.poll(() => [...underSystem(insets), ...overflows()]).toEqual([]);
      const plaque = document.querySelector(".nt-tutor-plaque")?.getBoundingClientRect();
      expect(plaque?.bottom).toBeLessThanOrEqual(height - insets.foot);
    },
  );
});

describe("the row of places in half a window", () => {
  it.each([600, 630, 660])("stays one row at %i px in either language", async (width) => {
    const insets = WINDOWS["half an iPad"][2];
    await windowOf(width, 1032, insets);
    for (const language of ["en", "ru"] as const) {
      const { unmount } = show(home(), language);
      await atRest();
      const bar = document.querySelector(".nt-shell-bar") as HTMLElement;
      const tops = [...bar.querySelectorAll("button, a")]
        .map((each) => each.getBoundingClientRect())
        .filter((box) => box.width > 0)
        .map((box) => box.top + box.height / 2);
      expect(Math.max(...tops) - Math.min(...tops), language).toBeLessThan(4);
      expect(underSystem(insets), language).toEqual([]);
      expect(overflows(), language).toEqual([]);
      unmount();
    }
  });
});
