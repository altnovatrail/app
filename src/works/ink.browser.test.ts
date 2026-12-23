import { expect, it } from "vitest";
import { inkOf } from "./ink.ts";

async function sheet(draw: (context: OffscreenCanvasRenderingContext2D) => void): Promise<Blob> {
  const surface = new OffscreenCanvas(1000, 1400);
  const context = surface.getContext("2d");
  if (context === null) throw new Error("no 2d context");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 1000, 1400);
  draw(context);
  return surface.convertToBlob({ type: "image/png" });
}
const sizeOf = async (picture: Blob) => {
  const { width, height } = await createImageBitmap(picture);
  return { width, height };
};

it("cuts a picture to its strokes, of any colour, with white round them, and to its edge", async () => {
  const inside = await sheet((context) => {
    context.fillStyle = "#1d1d1f";
    context.fillRect(300, 500, 100, 40);
    context.fillStyle = "#ffcc00";
    context.fillRect(420, 480, 10, 10);
  });
  expect(await sizeOf(await inkOf(inside))).toEqual({ width: 178, height: 108 });
  const corner = await sheet((context) => {
    context.fillStyle = "#1d1d1f";
    context.fillRect(0, 0, 10, 10);
  });
  expect(await sizeOf(await inkOf(corner))).toEqual({ width: 34, height: 34 });
});

it("leaves a picture with no stroke, and one that is no picture, as it is", async () => {
  const white = await sheet(() => {});
  expect(await inkOf(white)).toBe(white);
  const broken = new Blob(["no picture"], { type: "image/png" });
  expect(await inkOf(broken)).toBe(broken);
});
