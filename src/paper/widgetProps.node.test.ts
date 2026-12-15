import type { Widget } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { describe, expect, test } from "vitest";
import { answersOnWidget, widgetProps, widgetTakesPointers } from "./widgetProps.ts";

test("gives who takes the pointers before the widget, whose init says it", () => {
  const widget = { src: "https://widgets.example/cells.html", seed: "1" } as unknown as Widget;
  const props = widgetProps({ widget, active: true });
  expect(props).toEqual({ widgetActive: true, widget });
  expect(Object.keys(props)).toEqual(["widgetActive", "widget"]);
});

type Binding = "choice" | "widget" | "anywhere" | "zone";

/** A task on a widget of `kind` with an answer slot of each of `bindings`, one item each. */
function task(kind: string, scene: unknown, ...bindings: Binding[]): open.Task {
  return {
    id: "t",
    statement: [],
    canvas: { kind: "sheet" },
    widget: { kind, scene_schema: 3, scene },
    items: bindings.map((binding) => ({ answer_slots: [{ binding }] })),
  } as unknown as open.Task;
}

const square = {
  sheet: { rows: 3, cols: 3 },
  view: "flat",
  asked: "C2",
  operations: { fill: { box: ["kite", "drum", "bell"] } },
};

describe("who takes the pointers over a task's widget", () => {
  test("the widget, where the answer is its state, on any kind", () => {
    const balance = task("balance", { pans: [] }, "widget");
    expect(answersOnWidget(balance)).toBe(true);
    expect(widgetTakesPointers(balance)).toBe(true);
  });

  test("the widget, on cells with an option tapped, where the scene names an operation", () => {
    const fill = task("cells", square, "choice");
    expect(answersOnWidget(fill)).toBe(false);
    expect(widgetTakesPointers(fill)).toBe(true);
    const way = { sheet: { rows: 4, cols: 4 }, view: "flat", operations: { path: { from: "C2" } } };
    expect(widgetTakesPointers(task("cells", way, "choice"))).toBe(true);
    expect(widgetTakesPointers(task("cells", way, "choice", "choice"))).toBe(true);
  });

  test("the sheet, on cells whose answer is written on it", () => {
    expect(widgetTakesPointers(task("cells", square, "anywhere"))).toBe(false);
    expect(widgetTakesPointers(task("cells", square, "choice", "zone"))).toBe(false);
    expect(widgetTakesPointers(task("cells", square))).toBe(false);
  });

  test("the sheet, on cells whose scene names no operation", () => {
    const still = { sheet: { rows: 2, cols: 2 }, operations: {} };
    expect(widgetTakesPointers(task("cells", still, "choice"))).toBe(false);
    // A tap on an option would choose it in the panel, an answer that is not the task's.
    const options = { sheet: { rows: 2, cols: 2 }, options: [{ id: "a" }, { id: "b" }] };
    expect(widgetTakesPointers(task("cells", options, "choice"))).toBe(false);
    expect(widgetTakesPointers(task("cells", { operations: [{ fill: {} }] }, "choice"))).toBe(
      false,
    );
    expect(widgetTakesPointers(task("cells", null, "choice"))).toBe(false);
    expect(widgetTakesPointers(task("cells", [square], "choice"))).toBe(false);
  });

  test("the sheet, on another kind with a choice, whatever its scene allows", () => {
    expect(widgetTakesPointers(task("cards", square, "choice"))).toBe(false);
    expect(widgetTakesPointers(task("balance", square, "choice"))).toBe(false);
  });

  test("the sheet, on a task with no widget", () => {
    const plain = { ...task("cells", square, "choice"), widget: undefined } as open.Task;
    expect(widgetTakesPointers(plain)).toBe(false);
  });
});
