// The language of the page, `<html lang>` (WCAG 3.1.1): the device's, which Boot sets, while no
// learner's screens are open, and the learner's while they are. One place writes the attribute.
import type { Language } from "./language.ts";

let device: Language | undefined;
/** The learner's screens open, each with its language: the last one opened speaks. */
const held: Language[] = [];

function write(): void {
  const language = held.at(-1) ?? device;
  if (language !== undefined) document.documentElement.lang = language;
}

/** The device's language, the page's unless a learner's screens are open. */
export function setDeviceLanguage(language: Language): void {
  device = language;
  write();
}

/**
 * The page in a learner's language while their screens are open: what it gives back lets it go, and
 * the page speaks the device's language again once none is held.
 */
export function holdPageLanguage(language: Language): () => void {
  held.push(language);
  write();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held.splice(held.lastIndexOf(language), 1);
    write();
  };
}
