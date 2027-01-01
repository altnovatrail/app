// What a script has placed at a part of the page is placed again as the window changes: the part may move
// some frames after the window's word and tell of nothing, as a dialog placed anew or a mark the canvas
// draws in its next frame.

/** How long after its window has changed what stands over the page may still be moving, ms. */
const SETTLES_MS = 1000;

/** Does `place` as the window changes, and in each frame for a second after; the call ends it. */
export function whileSettles(place: () => void): () => void {
  let frame = 0;
  const follow = () => {
    const from = performance.now();
    const next = () => {
      place();
      if (performance.now() - from < SETTLES_MS) frame = requestAnimationFrame(next);
    };
    cancelAnimationFrame(frame);
    next();
  };
  window.addEventListener("resize", follow);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", follow);
  };
}
