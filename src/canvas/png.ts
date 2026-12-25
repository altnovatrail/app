// A picture app draws for the sheet — a task's statement, a lesson's step, the blank paper of a
// work —, encoded as a PNG before anything else runs on the page.

/**
 * The PNG of what is drawn on a canvas, which is let go: it holds no pixels afterwards. Encoded at
 * once, on the main thread: Chromium puts `toBlob`, and `convertToBlob` on the page, off to the
 * page's idle time, for up to seven seconds where there is none, and a learner waits for the picture
 * till then. So it is for a picture as large as a statement, not for a photo, whose encoding would
 * hold the page up. A canvas the browser gives no picture of is an error.
 */
export function pngOf(canvas: HTMLCanvasElement): Blob {
  const [, data = ""] = canvas.toDataURL("image/png").split(",");
  // The pixels go now, not at a collection: WebKit caps what all canvases hold together.
  canvas.width = 0;
  canvas.height = 0;
  if (data === "") throw new Error("the canvas gave no picture");
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  // Counted, not `Uint8Array.from`: that takes the string character by character, as long again as the
  // encoding itself.
  for (let at = 0; at < bytes.length; at++) bytes[at] = binary.charCodeAt(at);
  return new Blob([bytes], { type: "image/png" });
}
