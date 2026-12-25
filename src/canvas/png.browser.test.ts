// The PNG of what is drawn on a canvas: the pixels as they were drawn, the canvas let go, and all of
// it before the page does anything else; a canvas that gives no picture is an error.
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { pngOf } from "./png.ts";

function drawn(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D context");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#0000ff";
  context.fillRect(0, 0, width / 2, height);
  return canvas;
}

describe("the PNG of a canvas", () => {
  it("is what was drawn, and the canvas holds no pixels after it", async () => {
    const canvas = drawn(20, 10);
    const png = pngOf(canvas);
    expect(png.type).toBe("image/png");
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
    const image = await createImageBitmap(png);
    expect([image.width, image.height]).toEqual([20, 10]);
    const context = new OffscreenCanvas(20, 10).getContext("2d");
    if (context === null) throw new Error("no 2D context");
    context.drawImage(image, 0, 0);
    expect([...context.getImageData(4, 5, 1, 1).data]).toEqual([0, 0, 255, 255]);
    expect([...context.getImageData(15, 5, 1, 1).data]).toEqual([255, 255, 255, 255]);
  });

  it("is an error where the browser gives no picture", () => {
    const none = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:,");
    onTestFinished(() => none.mockRestore());
    expect(() => pngOf(drawn(20, 10))).toThrow("the canvas gave no picture");
  });
});
