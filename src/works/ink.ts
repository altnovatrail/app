// The strokes of a work's picture, without the empty sheet round them: the picture is the whole
// sheet, and shown whole in a row of the list its strokes would be too small to read.

/** What of a picture is ink, by its darkest channel of 255: paper is white. */
const INK = 245;
/** The white left round the strokes, px of the picture. */
const MARGIN = 24;

/** The picture cut to its strokes; the picture as it is with none, or where it cannot be cut. */
export async function inkOf(picture: Blob): Promise<Blob> {
  const image = await createImageBitmap(picture).catch(() => undefined);
  if (image === undefined) return picture;
  const { width, height } = image;
  const sheet = new OffscreenCanvas(width, height);
  const context = sheet.getContext("2d", { willReadFrequently: true });
  if (context === null) return picture;
  context.drawImage(image, 0, 0);
  image.close();
  const { data } = context.getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = 4 * (y * width + x);
      const [r = 255, g = 255, b = 255, a = 255] = data.subarray(at, at + 4);
      if (a === 0 || Math.min(r, g, b) >= INK) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return picture;
  const x = Math.max(0, left - MARGIN);
  const y = Math.max(0, top - MARGIN);
  const wide = Math.min(width, right + 1 + MARGIN) - x;
  const high = Math.min(height, bottom + 1 + MARGIN) - y;
  const cut = new OffscreenCanvas(wide, high);
  const drawn = cut.getContext("2d");
  if (drawn === null) return picture;
  drawn.drawImage(sheet, x, y, wide, high, 0, 0, wide, high);
  return cut.convertToBlob({ type: "image/png" });
}
