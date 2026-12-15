import type { Widget } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";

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

/** Whether a task's answer is its widget's state: an answer slot bound to the widget. */
export function answersOnWidget(task: open.Task): boolean {
  return task.items.some((item) => item.answer_slots?.some((slot) => slot.binding === "widget"));
}

/**
 * Whether every pointer over a task's widget, the pen's too, is the widget's, the pen writing
 * beside it; otherwise the sheet takes them, and the pen marks the sheet over it. A browser sends a
 * press to the frame on top before it tells the pointer's type, so a finger cannot go to the
 * widget while the pen stays with the sheet. The widget takes them where the task's answer is its
 * state, and on `cells` where every answer is an option tapped beside the sheet and the scene names
 * an operation: a finger fills a square, walks a way or cuts there for the learner's own work,
 * which no pen draws, and the option stays the answer. An answer written on the sheet keeps the
 * sheet over the panel, and so do the scene's options alone: a tap on one would choose it in the
 * panel, an answer that is not the task's. Other kinds keep the sheet: whether a move on their
 * panel would do a choice's work for the learner has not been weighed for each.
 */
export function widgetTakesPointers(task: open.Task): boolean {
  if (answersOnWidget(task)) return true;
  return task.widget?.kind === "cells" && chosenAlone(task) && operated(task.widget.scene);
}

/** Whether every answer slot of a task, and one at least, is an option tapped. */
function chosenAlone(task: open.Task): boolean {
  const slots = task.items.flatMap((item) => item.answer_slots ?? []);
  return slots.length > 0 && slots.every((slot) => slot.binding === "choice");
}

/** Whether a scene names an operation, by which the learner moves on the widget. */
function operated(scene: unknown): boolean {
  if (typeof scene !== "object" || scene === null) return false;
  const { operations } = scene as Record<string, unknown>;
  return (
    typeof operations === "object" &&
    operations !== null &&
    !Array.isArray(operations) &&
    Object.keys(operations).length > 0
  );
}
