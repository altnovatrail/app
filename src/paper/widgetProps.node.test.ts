import type { Widget } from "@altnovatrail/spec/canvas";
import { expect, test } from "vitest";
import { widgetProps } from "./widgetProps.ts";

test("gives who takes the pointers before the widget, whose init says it", () => {
  const widget = { src: "https://widgets.example/cells.html", seed: "1" } as unknown as Widget;
  const props = widgetProps({ widget, active: true });
  expect(props).toEqual({ widgetActive: true, widget });
  expect(Object.keys(props)).toEqual(["widgetActive", "widget"]);
});
