// The native shell's window in a browser of the tests: what the system keeps of it, laid in the
// properties the styles take from the system there, and taken away again.

/** What the system keeps at the edges of the window, and the height its keyboard covers, CSS px. */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly foot: number;
  readonly left: number;
  readonly keys?: number;
}

/** Windows of the shell: an iPhone up and on its side, an iPad, and half of one with its buttons. */
export const WINDOWS = {
  "a small iPhone": [375, 667, { top: 20, right: 0, foot: 0, left: 0 }],
  "an iPhone": [402, 874, { top: 62, right: 0, foot: 34, left: 0 }],
  "an iPhone on its side": [874, 402, { top: 0, right: 62, foot: 20, left: 62 }],
  "an iPad mini": [744, 1133, { top: 24, right: 0, foot: 20, left: 0 }],
  "half an iPad": [560, 1032, { top: 56, right: 0, foot: 20, left: 0 }],
} as const satisfies Record<string, readonly [number, number, Insets]>;

const names = (insets: Insets) => Object.keys(insets) as (keyof Insets)[];

/** The page as in the shell, with these insets; the call takes them away. */
export function keepBySystem(insets: Insets): () => void {
  const { style, dataset } = document.documentElement;
  dataset.shell = "";
  for (const name of names(insets)) style.setProperty(`--nt-in-${name}`, `${insets[name]}px`);
  window.dispatchEvent(new Event("resize"));
  return () => {
    delete dataset.shell;
    for (const name of names(insets)) style.removeProperty(`--nt-in-${name}`);
    window.dispatchEvent(new Event("resize"));
  };
}
