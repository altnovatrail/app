import type { Widget } from "@altnovatrail/spec/canvas";

/**
 * The canvas's properties of a task on a widget. React sets an element's properties in the order
 * of their keys, and who takes the pointers comes first: the widget's init says whether its moves
 * are the learner's, and set after it, that would reach the widget only once it is ready.
 */
export function widgetProps(widget: { readonly widget: Widget; readonly active: boolean }): {
  readonly widgetActive: boolean;
  readonly widget: Widget;
} {
  return { widgetActive: widget.active, widget: widget.widget };
}
