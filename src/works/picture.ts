// The picture of a stored work, `StoredWork.picture`: the canvas draws it, as it draws the sheet and
// the crop, by exportPicture() of an element that holds the work's history and stands on no page —
// the strokes alone, black on white, whatever its task. So a work closed, whose screen
// has gone, and one sent from the device once its storage is switched on are drawn the same way.
import "@altnovatrail/canvas";
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { pngOf } from "../canvas/png.ts";
import type { Draw } from "./stored.ts";

/** The width of a statement's picture and a height for no word of it, px. */
const BLANK = { width: 1200, height: 8 };

/**
 * A paper with nothing printed on it. The canvas refuses a history with strokes on the tracing
 * paper, or the tutor's, on an element with no task from paper, and the work keeps no statement.
 * Where the learner moved the paper is not kept either: its strokes are drawn at its first place.
 */
function blankPaper(): Blob {
  const canvas = document.createElement("canvas");
  canvas.width = BLANK.width;
  canvas.height = BLANK.height;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2d context for the paper of a work");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, BLANK.width, BLANK.height);
  return pngOf(canvas);
}

export const drawPicture: Draw = async (history) => {
  const element: CanvasElement = document.createElement("novatrail-canvas");
  element.paper = { statement: blankPaper(), source: "module" };
  element.history = history;
  return element.exportPicture();
};
