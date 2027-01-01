// What the shell itself draws and holds by the screen shown: the clock white over the sky and the
// camera and dark over the rest, whatever look the device is set to; on the sheet of a task the
// system's gestures from the top and the foot give way to the pen once, and a pinch is the sheet's
// alone, where elsewhere it zooms the page. The first screen told also ends the launch screen. The
// part in Swift, ios/App/App/ShellScreen.swift, answers; on the site nothing is asked.
import { askShell } from "./bridge.ts";

/** What a screen is to the shell. */
export type ShellGround = "page" | "sky" | "sheet";

/** A screen that stands, and whether it stands over the others. */
interface Shown {
  readonly ground: ShellGround;
  readonly over: boolean;
}

const shown = new Set<Shown>();
let told: string | undefined;
let waits = false;

/** Tells the shell of the screens there are, once those of one step have come and gone. */
function tell(): void {
  if (waits) return;
  waits = true;
  queueMicrotask(() => {
    waits = false;
    // Between two screens there is none for a moment, and the shell keeps what it has.
    const all = [...shown];
    const top = all.filter(({ over }) => over).at(-1) ?? all.at(-1);
    if (top === undefined) return;
    const screen = { sky: top.ground === "sky", sheet: top.ground === "sheet" };
    const words = JSON.stringify(screen);
    if (words === told) return;
    told = words;
    askShell("ShellScreen", "shown", screen).catch(() => {});
  });
}

/**
 * A screen has come; the call takes it away. One that fills the window over another, which stays
 * under it, is `over`: the shell is told of the top one alone.
 */
export function showScreen(ground: ShellGround, over = false): () => void {
  const screen = { ground, over };
  shown.add(screen);
  tell();
  return () => {
    shown.delete(screen);
    tell();
  };
}
