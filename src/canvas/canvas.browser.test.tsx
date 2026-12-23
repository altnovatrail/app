// The probe of the element in JSX: the package registers it on import, before the first render,
// React gives it its properties and listens for its events, and the types of its
// contract are spec's. Then what canvas declares against WCAG for app's Accessibility page,
// held on the element itself.
import "@altnovatrail/canvas";
import type { CanvasElement, HistoryChangeEvent, Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { render, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";

describe("<novatrail-canvas> in JSX", () => {
  it("is the registered element, and takes its language as an attribute and media as a property", () => {
    const media: Media = () => Promise.reject(new Error("no file in this test"));
    const ref = createRef<CanvasElement>();
    render(<novatrail-canvas ref={ref} lang="ru" tool="pen" media={media} />);
    const element = ref.current;
    expect(element).toBeInstanceOf(
      customElements.get("novatrail-canvas") as CustomElementConstructor,
    );
    expect(element?.getAttribute("lang")).toBe("ru");
    expect(element?.media).toBe(media);
    expect(element?.tool).toBe("pen");
    expect(element?.hasAttribute("media")).toBe(false);
  });

  it("hands the element's events to the listener named in lower case", () => {
    const changed = vi.fn<(event: HistoryChangeEvent) => void>();
    const ref = createRef<CanvasElement>();
    render(<novatrail-canvas ref={ref} lang="en" onhistorychange={changed} />);
    const detail = { events: [], from: 0 };
    ref.current?.dispatchEvent(new CustomEvent("historychange", { detail }));
    expect(changed).toHaveBeenCalledOnce();
    expect(changed.mock.calls[0]?.[0].detail).toEqual(detail);
  });

  it("holds the contract's types: a tool the contract does not name does not compile", () => {
    // Never rendered: tsc checks it, and an unused directive would fail ci-lint.
    const wrong = () => (
      // @ts-expect-error -- "brush" is no Tool of the contract.
      <novatrail-canvas lang="en" tool="brush" />
    );
    expect(typeof wrong).toBe("function");
  });

  it("takes no element without its language, nor one the build has not", () => {
    // Never rendered, as above.
    const none = () => (
      // @ts-expect-error -- lang is no option: without it canvas fails WCAG 3.1.2.
      <novatrail-canvas tool="pen" />
    );
    const other = () => (
      // @ts-expect-error -- "de" is no language of the build, nor of canvas's labels.
      <novatrail-canvas lang="de" tool="pen" />
    );
    expect([typeof none, typeof other]).toEqual(["function", "function"]);
  });
});

const SHEET: open.Task = {
  id: "rungs",
  statement: [{ text: "How many rungs?" }],
  canvas: { kind: "handwriting_sheet", grid: "squares" },
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
};

/** The element's own button by its label, once the element has drawn its row. */
async function rowButton(element: CanvasElement, label: string): Promise<HTMLButtonElement> {
  let found: HTMLButtonElement | undefined;
  await waitFor(() => {
    found = [...(element.shadowRoot?.querySelectorAll("button") ?? [])].find(
      (button) => button.textContent?.trim() === label,
    );
    expect(found).toBeDefined();
  });
  return found as HTMLButtonElement;
}

/** The element's scroll container, while it is a region of its own. */
const region = (element: CanvasElement) =>
  element.shadowRoot?.querySelector<HTMLElement>('[role="region"]') ?? null;

/** Two frames of the page, for the element to have laid out what it was last given. */
const settled = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** Every button of the element, in any row, by its text and by a name of its own. */
const buttonLabels = (element: CanvasElement) =>
  [...(element.shadowRoot?.querySelectorAll("button") ?? [])].flatMap((button) => [
    button.textContent?.trim(),
    button.getAttribute("aria-label"),
  ]);

// What canvas declares, or does not, for app's Accessibility page, held on the element itself
// rather than taken from canvas's documents. A later canvas that changes any of it fails
// here, and the page's list is to be read again.
describe("what canvas declares for app's Accessibility page", () => {
  it("grows the page to twice its fit by the bar's Zoom in, and back by Zoom out: 1.4.4 is met", async () => {
    const ref = createRef<CanvasElement>();
    render(
      <div style={{ inlineSize: "20rem" }}>
        <novatrail-canvas ref={ref} lang="ru" task={SHEET} />
      </div>,
    );
    const element = ref.current as CanvasElement;
    element.style.blockSize = "12rem";
    const larger = await rowButton(element, "Крупнее");
    await waitFor(() => expect(region(element)).not.toBeNull());
    await settled();
    const width = () => region(element)?.scrollWidth ?? 0;
    const fit = width();
    // Zoom in on the bar steps the page's zoom by quarters to twice the fit, by the technique G178.
    for (let step = 0; step < 4; step++) larger.click();
    await waitFor(() => expect(width() / fit).toBeCloseTo(2, 1));
    expect(larger.getAttribute("aria-disabled")).toBe("true");
    const smaller = await rowButton(element, "Мельче");
    for (let step = 0; step < 4; step++) smaller.click();
    await waitFor(() => expect(width() / fit).toBeCloseTo(1, 1));
    // The sheet goes on past the page in a region, which the wheel, the trackpad and the keys scroll.
    expect(region(element)?.tabIndex).toBe(0);
  });

  it("moves the sheet by dragging alone, with no button that scrolls it: 2.5.7 is not met", async () => {
    const ref = createRef<CanvasElement>();
    render(<novatrail-canvas ref={ref} lang="ru" task={SHEET} />);
    const element = ref.current as CanvasElement;
    // The bar of glass holds the tools, the hand among them, and no button that scrolls.
    await rowButton(element, "Рука");
    const labels = buttonLabels(element);
    expect(labels).toEqual(expect.arrayContaining(["Перо", "Рука", "Отменить"]));
    for (const gone of ["Выше", "Ниже", "Левее", "Правее"]) expect(labels).not.toContain(gone);
  });

  it("names its scroll container in the language app always gives it: 3.1.2 is met", async () => {
    for (const [lang, name] of [
      ["ru", "Лист"],
      ["en", "Sheet"],
    ] as const) {
      const ref = createRef<CanvasElement>();
      const { unmount } = render(<novatrail-canvas ref={ref} lang={lang} task={SHEET} />);
      const element = ref.current as CanvasElement;
      // A height of its own, lower than its sheet: the container overflows and is a region.
      element.style.blockSize = "12rem";
      await waitFor(() => expect(region(element)?.getAttribute("aria-label")).toBe(name));
      const named = region(element) as HTMLElement;
      // The region names the element's language by an attribute of its own: Firefox, which gives a
      // shadow tree no language of its host, has it too.
      expect(named.getAttribute("lang")).toBe(lang);
      expect(named.matches(`:lang(${lang})`)).toBe(true);
      unmount();
    }
  });
});
