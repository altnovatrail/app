// A screen that tells the native shell what it is while it stands, and on the site nothing.
import { useLayoutEffect } from "react";
import { type ShellGround, showScreen } from "./screen.ts";
import { inShell } from "./shell.ts";

/**
 * Tells the shell what the screen is while it stands; `undefined` while it is not to be shown yet.
 * `over` is a screen that fills the window over another.
 */
export function useShellScreen(ground: ShellGround | undefined, over = false): void {
  useLayoutEffect(
    () => (ground === undefined || !inShell() ? undefined : showScreen(ground, over)),
    [ground, over],
  );
}
