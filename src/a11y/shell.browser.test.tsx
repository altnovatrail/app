// The window of the native shell as it changes under a screen: turned, halved and covered by the
// keyboard, with what the system keeps of it laid in as src/test/insets.ts has it. A stroke under way
// and the work before it stay, the field in use stands above the keyboard, and no row breaks in two.
import "@altnovatrail/canvas";
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../theme/theme.css";
import type { Language } from "../i18n/language.ts";
import { DeviceFiles } from "../packages/files.ts";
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

describe("the size of a task's paper as a phone is turned and turned back", () => {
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

  /** A task with a tall statement, laid where it was kept, on a phone turned on its side. */
  async function turned() {
    await windowOf(...UP);
    const kept = vi.fn();
    show(taskSheet(await statementPicture(700), kept));
    const on = await surface();
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await atRest();
    // The canvas draws the paper where it has laid it in its next frame.
    await frames(8);
    const [before, tracing] = [wide(), sheet().tracing];
    if (tracing === undefined) throw new Error("no paper lies on the sheet");
    sheet().tracing = { ...tracing };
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

  it("is as it was beside the work, seen whole from further off", async () => {
    await windowOf(...UP);
    show(taskSheet(await statementPicture(400)));
    const on = await surface();
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await atRest();
    await frames(8);
    const [tracing, zoom, lay] = [sheet().tracing, sheet().zoom, paper()];
    line(on, 640);
    expect(sheet().history).toHaveLength(1);
    await turn(SIDE);
    await vi.waitFor(() => expect(sheet().zoom).toBeLessThan(zoom));
    await frames(4);
    expect(sheet().tracing).toEqual(tracing);
    const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
    const row = document.querySelector(".nt-task-row")?.getBoundingClientRect().top ?? 0;
    expect(paper()?.top).toBeGreaterThanOrEqual(bar);
    expect(paper()?.bottom).toBeLessThanOrEqual(row);
    const [far, there] = [sheet().zoom, paper()];
    await turn(UP);
    await vi.waitFor(() => expect(sheet().zoom).toBe(zoom));
    await vi.waitFor(() => expect(paper()).toEqual(lay));
    expect(sheet().tracing).toEqual(tracing);
    await turn(SIDE);
    await vi.waitFor(() => expect(sheet().zoom).toBe(far));
    await vi.waitFor(() => expect(paper()?.top).toBeCloseTo(there?.top ?? 0, 0));
    expect(sheet().tracing).toEqual(tracing);
  });

  it("leaves the learner where they write, the card scrolled out of sight", async () => {
    await windowOf(...UP);
    show(taskSheet(await statementPicture(200)));
    const on = await surface();
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await atRest();
    line(on, 640);
    const [tracing, zoom] = [sheet().tracing, sheet().zoom];
    const viewport = sheet().shadowRoot?.querySelector(".viewport") as HTMLElement;
    viewport.scrollTo({ top: 480, behavior: "instant" });
    await frames(8);
    const over = paper()?.bottom ?? 0;
    expect(over).toBeLessThan(0);
    await turn(SIDE);
    expect(paper()?.bottom).toBeLessThan(0);
    expect([sheet().zoom, sheet().tracing]).toEqual([zoom, tracing]);
    await turn(UP);
    await vi.waitFor(() => expect(paper()?.bottom).toBeCloseTo(over, 0));
  });

  it("goes where the learner drags it, a window that changes meanwhile or none", async () => {
    await windowOf(...UP);
    show(taskSheet(await statementPicture(200)));
    const on = await surface();
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await atRest();
    line(on, 640);
    const { at: [x, y] = [0, 0], ...rest } = sheet().tracing ?? {};
    const moved = { hidden: false, ...rest, at: [x, y + 60] as const };
    // As the canvas tells of a paper dragged: once the pointer is lifted.
    sheet().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    window.dispatchEvent(new Event("resize"));
    const tell = () => {
      sheet().tracing = moved;
      sheet().dispatchEvent(new CustomEvent("tracingchange", { detail: moved }));
    };
    sheet().addEventListener("pointerup", tell, { once: true });
    sheet().dispatchEvent(new PointerEvent("pointerup", { bubbles: true, composed: true }));
    await frames(8);
    expect(sheet().tracing?.at).toEqual(moved.at);
  });

  it("has its words clear of the tutor's window, open as the phone is turned", async () => {
    await windowOf(...UP);
    show(taskSheet(await statementPicture(270)));
    const on = await surface();
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await atRest();
    line(on, 640);
    const { tracing } = sheet();
    await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
    await atRest();
    const before = paper();
    await turn(SIDE);
    const panel = document.querySelector(".nt-tutor-panel") as HTMLElement;
    const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
    await vi.waitFor(() => expect(panel.dataset.place).toBe("beside"));
    // Its first words between the bar and the row, though not the whole of its width.
    await vi.waitFor(() => expect(paper()?.top).toBeLessThan(SIDE[1] / 2));
    await frames(8);
    expect(paper()?.top).toBeGreaterThanOrEqual(bar);
    expect(paper()?.top).toBeLessThan(SIDE[1] / 2);
    expect(sheet().tracing).toEqual(tracing);
    await turn(UP);
    await vi.waitFor(() => expect(paper()).toEqual(before));
  });

  it("has its card clear of the tutor's words in a lesson, the work beside it where it was", async () => {
    await windowOf(...UP);
    show(walkFixture().element);
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await turn(UP);
    line(await surface(), 420);
    const { tracing } = sheet();
    await turn(SIDE);
    expect(sheet().tracing).toEqual(tracing);
    const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
    await vi.waitFor(() => expect(paper()?.top).toBeLessThan(SIDE[1] / 2));
    expect(paper()?.top).toBeGreaterThanOrEqual(bar - 1);
    await turn(UP);
    expect(sheet().tracing).toEqual(tracing);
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
    expect(sheet().history).toHaveLength(1);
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

// Several windows and strokes in one test, each waited for: long on a loaded machine.
const MANY = { timeout: 60_000 };

describe("the paper of a phone that turns in steps", MANY, () => {
  const [UP, SIDE] = [WINDOWS["an iPhone"], WINDOWS["an iPhone on its side"]];
  const IPAD: Insets = { top: 32, right: 0, foot: 20, left: 0 };
  const sizes = ["innerWidth", "innerHeight"] as const;
  /** The window tells of `size`, whatever the page is laid out in; what it gives back ends that. */
  const tells = (size: readonly [number, number]) => {
    const own = sizes.map((key) => Object.getOwnPropertyDescriptor(window, key));
    for (const [i, key] of sizes.entries()) {
      Object.defineProperty(window, key, { configurable: true, get: () => size[i] });
    }
    return () => {
      for (const [i, key] of sizes.entries()) {
        Object.defineProperty(window, key, own[i] as PropertyDescriptor);
      }
    };
  };
  /** Turns the window, its resize told before the page is laid out in it or after, and only then. */
  async function turner(first: boolean) {
    let muted = false;
    const hush = (event: Event) => {
      if (muted) event.stopImmediatePropagation();
    };
    window.addEventListener("resize", hush, true);
    onTestFinished(() => window.removeEventListener("resize", hush, true));
    await windowOf(...UP);
    return async ([width, height, insets]: Shape) => {
      const own = tells(first ? [width, height] : [innerWidth, innerHeight]);
      if (first) {
        window.dispatchEvent(new Event("resize"));
        await frames(8);
      }
      muted = true;
      await page.viewport(width, height);
      onTestFinished(keepBySystem(insets));
      await frames(8);
      own();
      muted = false;
      if (!first) window.dispatchEvent(new Event("resize"));
      await atRest();
      await frames(8);
    };
  }

  const write = async (on: Element) => {
    pen(on, "pointerdown", 180, 700);
    for (let i = 1; i <= 6; i++) pen(on, "pointermove", 180 + i * 10, 700);
    pen(on, "pointerup", 240, 700);
    await frames(8);
  };

  it.each([
    ["told before it is laid out", true, false],
    ["told before it is laid out, with work on the sheet", true, true],
    ["laid out before it is told", false, false],
    ["laid out before it is told, with work on the sheet", false, true],
  ])("comes back as it was, the turn %s", async (_, first, written) => {
    const turn = await turner(first);
    show(taskSheet(await statementPicture(700)));
    const on = await surface();
    await vi.waitFor(() => expect(cardOf(sheet())).toBeDefined());
    await atRest();
    await frames(8);
    if (written) await write(on);
    const [tracing, lay] = [sheet().tracing, cardOf(sheet())];
    for (let i = 0; i < 2; i++) {
      await turn(SIDE);
      if (written) expect(sheet().tracing).toEqual(tracing);
      else expect(sheet().tracing?.scale).toBeLessThan((tracing?.scale ?? 1) * 0.7);
      await turn(UP);
      await vi.waitFor(() => expect(sheet().tracing).toEqual(tracing));
      await vi.waitFor(() => expect(cardOf(sheet())).toEqual(lay));
    }
  });

  it.each([
    ["before", true],
    ["after", false],
  ])(
    "is with the line as it was once the tutor has gone, the turn told %s it is laid out",
    async (_, first) => {
      const turn = await turner(first);
      show(taskSheet(await statementPicture(420)));
      const on = await surface();
      await vi.waitFor(() => expect(cardOf(sheet())).toBeDefined());
      await atRest();
      await frames(8);
      await write(on);
      const [tracing, lay] = [sheet().tracing, cardOf(sheet())];
      await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
      await atRest();
      (await screen.findByRole("textbox")).focus();
      const [upWidth, upHeight, up] = UP;
      const [sideWidth, sideHeight, side] = SIDE;
      await turn([upWidth, upHeight, { ...up, keys: 340 }]);
      await turn([sideWidth, sideHeight, { ...side, keys: 210 }]);
      await turn([upWidth, upHeight, { ...up, keys: 340 }]);
      await turn(UP);
      const panel = document.querySelector(".nt-tutor-panel") as HTMLElement;
      await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
      await atRest();
      await frames(8);
      expect(sheet().tracing).toEqual(tracing);
      expect(cardOf(sheet())).toEqual(lay);
    },
  );

  it.each([
    ["beside the card, the turn told before it is laid out", 1032, 1376, "beside", true],
    ["beside the card, the turn told after", 1032, 1376, "beside", false],
    ["from below, the turn told before it is laid out", 820, 1180, "below", true],
    ["from below, the turn told after", 820, 1180, "below", false],
  ] as const)(
    "is where it was on an iPad turned with nothing written and the tutor %s",
    async (_, short, long, place, first) => {
      const turn = await turner(first);
      const up: Shape = [short, long, IPAD];
      const side: Shape = [long, short, IPAD];
      await turn(up);
      const options = { item: 0, slot: 0, options: ["5", "6", "7"], bound: true };
      show(taskSheet(await statementPicture(320), undefined, { options }));
      await surface();
      await vi.waitFor(() => expect(cardOf(sheet())).toBeDefined());
      await frames(8);
      const viewport = sheet().shadowRoot?.querySelector(".viewport") as HTMLElement;
      const stands = () => {
        const { left = 0, right = 0, top = 0 } = cardOf(sheet()) ?? {};
        return [viewport.scrollLeft, viewport.scrollTop, left, right, top].map(Math.round);
      };
      /** Where the sheet has come to rest: the same through more frames than any of its ways takes. */
      const rested = async () => {
        for (let was = ""; was !== stands().join(); ) {
          was = stands().join();
          await frames(24);
          await atRest();
        }
        return stands();
      };
      const before = await rested();
      // By the element: Firefox loses a press low in a window that has just grown past its own.
      (await screen.findByRole("button", { name: "Ask" })).click();
      await atRest();
      await frames(8);
      const panel = await vi.waitFor(() => {
        const shown = document.querySelector<HTMLElement>(".nt-tutor-panel");
        if (shown === null) throw new Error("the tutor's window has not opened");
        return shown;
      });
      for (let i = 0; i < 2; i++) {
        await turn(side);
        await vi.waitFor(() => expect(panel.dataset.place).toBe(place));
        await rested();
        await turn(up);
        await rested();
      }
      await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
      await vi.waitFor(() => expect(stands()).toEqual(before));
    },
  );

  it.each([
    ["before", true],
    ["after", false],
  ])("comes back in a lesson, the turn told %s it is laid out", async (_, first) => {
    const turn = await turner(first);
    show(walkFixture().element);
    const wide = () => (cardOf(sheet())?.right ?? 0) - (cardOf(sheet())?.left ?? 0);
    await vi.waitFor(() => expect(wide()).toBeGreaterThan(200));
    await turn(UP);
    const lay = wide();
    for (let i = 0; i < 2; i++) {
      await turn(SIDE);
      await turn(UP);
      await vi.waitFor(() => expect(wide()).toBeCloseTo(lay, 0));
    }
  });
});

describe("the work beside a task's card, over the tutor's field in use", MANY, () => {
  const UP = [820, 1180, { top: 32, right: 0, foot: 20, left: 0 }] as const;
  const SIDE = [1180, 820, { top: 32, right: 0, foot: 20, left: 0 }] as const;
  const card = () => cardOf(sheet());
  /** How the sheet stands: its zoom and scroll, and where the card lies on the screen. */
  const view = () => {
    const viewport = sheet().shadowRoot?.querySelector(".viewport") as HTMLElement;
    const { left = 0, top = 0, right = 0 } = card() ?? {};
    return [viewport.scrollLeft, viewport.scrollTop, left, top, right].map(Math.round);
  };
  const settled = async () => {
    await frames(8);
    await atRest();
    await frames(8);
  };
  /** The window, with the keyboard over its foot or none; the page goes up under it and is put back. */
  const windowBy = async ([width, height, insets]: Shape, keys: number) => {
    const own = Object.getOwnPropertyDescriptor(window, "innerHeight") as PropertyDescriptor;
    if (innerWidth !== width) await page.viewport(width, height);
    const { body } = document;
    if (keys > 0) {
      const slid = Math.round(keys * 0.9);
      body.style.translate = `0 ${-slid}px`;
      Object.defineProperty(window, "innerHeight", { ...own, get: () => height - slid });
    }
    onTestFinished(keepBySystem({ ...insets, keys }));
    await frames(4);
    body.style.translate = "";
    Object.defineProperty(window, "innerHeight", own);
    window.dispatchEvent(new Event("resize"));
    await settled();
  };

  /** A task with a line written under its card. */
  async function written(answers: Parameters<typeof taskSheet>[2] = {}) {
    await windowBy(UP, 0);
    show(taskSheet(await statementPicture(420), undefined, answers));
    const on = await surface();
    await vi.waitFor(() => expect(card()).toBeDefined());
    await settled();
    const y = Math.round((card()?.bottom ?? 0) + 24);
    pen(on, "pointerdown", 300, y);
    for (let i = 1; i <= 6; i++) pen(on, "pointermove", 300 + i * 20, y);
    pen(on, "pointerup", 420, y);
    expect(sheet().history).toHaveLength(1);
    await settled();
    return { lies: sheet().tracing, before: view(), work: await sheet().exportWork() };
  }
  const ask = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
    await settled();
  };
  const close = async () => {
    const panel = document.querySelector(".nt-tutor-panel") as HTMLElement;
    await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
    await settled();
  };

  const OPEN = {
    options: { item: 0, slot: 0, options: ["5", "6", "7"], bound: true },
    optionsOpen: true,
  };
  it.each([
    ["", {}],
    [", its options open by themselves", OPEN],
  ])("lies as it was written while the keyboard comes and goes%s", async (_, answers) => {
    const { lies, before, work } = await written(answers);
    await ask();
    const over = view();
    (await screen.findByRole("textbox")).focus();
    await windowBy(UP, 337);
    expect(sheet().tracing).toEqual(lies);
    expect(view()).toEqual(over);
    await windowBy(UP, 0);
    expect(view()).toEqual(over);
    await close();
    expect(view()).toEqual(before);
    expect(JSON.stringify(await sheet().exportWork())).toBe(JSON.stringify(work));
  });

  it("comes into sight in a window turned under the keyboard as in one turned with none", async () => {
    await written();
    await windowBy(SIDE, 0);
    const side = view();
    cleanup();
    await written();
    await ask();
    (await screen.findByRole("textbox")).focus();
    await windowBy(SIDE, 412);
    await windowBy(SIDE, 0);
    await close();
    expect(view()).toEqual(side);
  });

  it("lies so in a window turned, with the keyboard over it too, and comes back as it stood", async () => {
    const { lies, before, work } = await written();
    await windowBy(SIDE, 0);
    expect(sheet().tracing).toEqual(lies);
    expect(card()?.top).toBeGreaterThanOrEqual(74);
    const side = view();
    await windowBy(UP, 0);
    expect(view()).toEqual(before);
    await ask();
    const over = view();
    (await screen.findByRole("textbox")).focus();
    await windowBy(UP, 337);
    await windowBy(SIDE, 412);
    expect(sheet().tracing).toEqual(lies);
    await windowBy(UP, 337);
    expect(sheet().tracing).toEqual(lies);
    expect(view()).toEqual(over);
    await close();
    await windowBy(UP, 0);
    expect(view()).toEqual(before);
    await ask();
    await windowBy(SIDE, 412);
    await windowBy(SIDE, 0);
    await close();
    expect(view()).toEqual(side);
    await windowBy(UP, 0);
    expect(view()).toEqual(before);
    expect(JSON.stringify(await sheet().exportWork())).toBe(JSON.stringify(work));
  });
});

describe("the sheet as the learner has left it", MANY, () => {
  const UP = [820, 1180, { top: 32, right: 0, foot: 20, left: 0 }] as const;
  const SIDE = [1180, 820, { top: 32, right: 0, foot: 20, left: 0 }] as const;
  const port = () => sheet().shadowRoot?.querySelector(".viewport") as HTMLElement;
  const settled = async () => {
    await frames(8);
    await atRest();
    await frames(8);
  };
  const turn = async (to: Shape) => {
    await windowOf(...to);
    await settled();
  };
  const scrollTo = async (top: number) => {
    port().dispatchEvent(new WheelEvent("wheel", { bubbles: true, composed: true }));
    port().scrollTo({ top, behavior: "instant" });
    await settled();
  };
  const underCard = async () => {
    const on = await surface();
    await vi.waitFor(() => expect(cardOf(sheet())).toBeDefined());
    await settled();
    const { bottom = 0, left = 0 } = cardOf(sheet()) ?? {};
    pen(on, "pointerdown", left + 40, bottom + 24);
    for (let i = 1; i <= 6; i++) pen(on, "pointermove", left + 40 + i * 10, bottom + 24);
    pen(on, "pointerup", left + 100, bottom + 24);
    expect(sheet().history).toHaveLength(1);
    await settled();
  };
  const close = async () => {
    const panel = document.querySelector(".nt-tutor-panel") as HTMLElement;
    await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
    await settled();
  };

  it.each(["zoomed", "scrolled"])(
    "is as %s under the tutor's window once turned there and back",
    async (how) => {
      await turn(UP);
      show(taskSheet(await statementPicture(420)));
      await underCard();
      const act = async () => {
        if (how === "scrolled") return scrollTo(port().scrollTop + 90);
        const now = sheet() as CanvasElement & { zoom: number };
        now.zoom *= 1.3;
        await scrollTo(port().scrollTop + 1);
      };
      const now = () => [
        (sheet() as CanvasElement & { zoom: number }).zoom,
        Math.round(port().scrollTop),
      ];
      await userEvent.click(await screen.findByRole("button", { name: "Ask" }));
      await settled();
      await act();
      const left = now();
      await turn(SIDE);
      await turn(UP);
      const back = now();
      await close();
      expect([back, now()]).toEqual([left, left]);
    },
  );

  it("stays in a window a little narrower, its card partly scrolled away: a task", async () => {
    await page.viewport(1200, 820);
    show(taskSheet(await statementPicture(420)));
    await underCard();
    await scrollTo(150);
    const top = port().scrollTop;
    expect(top).toBeGreaterThan(100);
    await page.viewport(1190, 820);
    await settled();
    expect(Math.abs(port().scrollTop - top)).toBeLessThanOrEqual(3);
  });

  it("stays in a window a little narrower, its card partly scrolled away: a lesson", async () => {
    await page.viewport(1200, 820);
    show(walkFixture().element);
    await underCard();
    await scrollTo(150);
    const top = port().scrollTop;
    expect(top).toBeGreaterThan(50);
    await page.viewport(1190, 820);
    await settled();
    await settled();
    expect(Math.abs(port().scrollTop - top)).toBeLessThanOrEqual(3);
  });

  it("leaves what was written right under the card in sight as its options open, and sends it", async () => {
    await turn(UP);
    // With nothing dark but the stroke.
    const blank = document.createElement("canvas");
    Object.assign(blank, { width: 960, height: 420 });
    const drawing = blank.getContext("2d") as CanvasRenderingContext2D;
    drawing.fillStyle = "white";
    drawing.fillRect(0, 0, 960, 420);
    show(taskSheet(await new Promise<Blob>((done) => blank.toBlob((to) => done(to as Blob)))));
    await vi.waitFor(() => expect(cardOf(sheet())).toBeDefined());
    const paper = sheet().paper as NonNullable<CanvasElement["paper"]>;
    sheet().paper = { ...paper, source: "module", options: ["7", "8", "9"] };
    await underCard();
    const wrote = (cardOf(sheet())?.bottom ?? 0) + 24;
    const stood = [port().scrollTop, sheet().tracing, cardOf(sheet())];
    /** The darkest columns of the picture sent: how wide the stroke is there. */
    const inked = async () => {
      const work = await sheet().exportWork();
      if (work === null || work.statement === undefined) throw new Error("no work of a paper");
      return Promise.all(
        [work.strokes, work.png].map(async (picture) => {
          const image = await createImageBitmap(picture as Blob);
          const canvas = new OffscreenCanvas(image.width, image.height);
          const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(0, 0, image.width, image.height);
          const columns = new Set<number>();
          for (let i = 0; i < data.length; i += 4) {
            const [red = 255, green = 255, blue = 255, alpha = 0] = data.subarray(i, i + 4);
            if (alpha > 200 && red + green + blue < 150) columns.add((i / 4) % image.width);
          }
          return columns.size;
        }),
      );
    };
    const before = await inked();
    expect(Math.min(...before)).toBeGreaterThan(30);
    await userEvent.click(sheet().shadowRoot?.querySelector("button.reveal") as Element);
    await settled();
    expect(sheet().shadowRoot?.querySelector(".tracing-choices.open .options")).toBeTruthy();
    expect(cardOf(sheet())?.bottom).toBeLessThan(wrote - 20);
    expect([port().scrollTop, sheet().tracing, cardOf(sheet())]).toEqual(stood);
    const after = await inked();
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBeGreaterThanOrEqual((before[1] ?? 0) * 0.9);
  });

  it("has its card laid by a new window once what was written is taken off", async () => {
    const [up, side] = [WINDOWS["an iPhone"], WINDOWS["an iPhone on its side"]];
    await turn(up);
    show(taskSheet(await statementPicture(700)));
    await underCard();
    const scale = sheet().tracing?.scale ?? 1;
    expect((sheet() as CanvasElement & { undo(): boolean }).undo()).toBe(true);
    await turn(side);
    expect(sheet().tracing?.scale).toBeLessThan(scale * 0.7);
  });
});

describe("the field in use above the keyboard", () => {
  const COVERED = {
    "a small iPhone": [375, 667, { ...WINDOWS["a small iPhone"][2], keys: 260 }],
    "an iPhone": [402, 874, { ...WINDOWS["an iPhone"][2], keys: 336 }],
    "an iPhone, the bar over its keys": [402, 874, { ...WINDOWS["an iPhone"][2], keys: 396 }],
    "an iPhone on its side": [874, 402, { ...WINDOWS["an iPhone on its side"][2], keys: 220 }],
    "an iPad mini": [744, 1133, { ...WINDOWS["an iPad mini"][2], keys: 380 }],
    "an iPad mini on its side": [1133, 744, { ...WINDOWS["an iPad mini"][2], keys: 440 }],
    "an iPad on its side": [1180, 820, { top: 32, right: 0, foot: 20, left: 0, keys: 412 }],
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
      // But on a phone on its side it leaves the row at the top to its own buttons.
      if (height > 700) {
        const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
        expect(bar).toBeGreaterThan(insets.top);
        expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(bar);
      }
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
      // The name is beside the card or above it, clear of the clock, or has left the window whole.
      const name = box(document.querySelector(".nt-welcome-brand"));
      const apart = name.bottom <= box(card).top || name.right <= box(card).left;
      expect(name.bottom <= 0 || (apart && name.top >= insets.top)).toBe(true);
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

describe("the skeleton of a lesson's first card", () => {
  it.each(Object.entries(WINDOWS))(
    "stands where the card will: %s",
    async (_, [width, height, insets]) => {
      await windowOf(width, height, insets);
      let read = () => {};
      const late = new Promise<void>((resolve) => {
        read = resolve;
      });
      const { text } = DeviceFiles.prototype;
      const files = vi.spyOn(DeviceFiles.prototype, "text").mockImplementation(async function (
        this: DeviceFiles,
        ...asked
      ) {
        if (asked[1].startsWith("widgets/")) await late;
        return text.apply(this, asked);
      });
      onTestFinished(() => files.mockRestore());
      show(walkFixture().element);
      const awaited = () => document.querySelector(".nt-walk-card");
      await vi.waitFor(() => expect(awaited()).toBeTruthy());
      const box = awaited()?.getBoundingClientRect() as DOMRect;
      read();
      await vi.waitFor(() => expect(awaited()).toBeNull());
      // The canvas lays the card in the frame that first shows it, and no later.
      await frames(1);
      const card = sheet().shadowRoot?.querySelector(".tracing-cover")?.getBoundingClientRect();
      expect(Math.abs((card?.right ?? 0) - box.right)).toBeLessThanOrEqual(8);
      expect(Math.abs((card?.top ?? 0) - box.top)).toBeLessThanOrEqual(8);
      expect(box.right).toBeLessThanOrEqual(width - insets.right);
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
