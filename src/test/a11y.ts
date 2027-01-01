// The checks of accessibility every screen's test runs in each engine: axe-core by the rules
// of WCAG 2.2 A and AA, outside the canvas element, whose own CI checks it, but for app's own
// buttons in its slot; each target at least 44 × 44 CSS px; and a page that does not scroll
// sideways, with no text cut or spilling out of its box; and a button that shows no caption only
// from the closed list, named by its caption.
import axe from "axe-core";
import { CAPTIONLESS, INSTEAD, type Instead } from "../app/IconButton.tsx";
import { ICONS, VALUES } from "../app/icons.ts";
import { pieces, type Words } from "../i18n/words.ts";
import type { Insets } from "./insets.ts";

/**
 * Whether an element is app's to check: outside the canvas element, or app's own child of it in a
 * slot, as "Continue" in a worked example's row.
 */
function ours(element: Element): boolean {
  const canvas = element.closest("novatrail-canvas");
  return canvas === null || element.closest("[slot]")?.parentElement === canvas;
}

/** The tags of the rules of the standard: WCAG 2.0, 2.1 and 2.2, levels A and AA. */
const STANDARD = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** What axe-core finds against the standard, a line for each rule and the nodes it found. */
export async function axeViolations(root: Element = document.body): Promise<string[]> {
  // A colour in its transition, a button just enabled, or a pop-over's sheet coming in as the
  // width crosses 600 px, is read as it ends, not halfway through; a spinner's never ends.
  await Promise.all(
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === "running" &&
          animation.effect?.getComputedTiming().iterations !== Infinity,
      )
      .map((animation) => animation.finished.catch(() => {})),
  );
  const result = await axe.run(
    // The deeper of an include and an exclude wins: the canvas's slotted children are checked.
    {
      include: [root, ...root.querySelectorAll("novatrail-canvas > [slot]")],
      exclude: [["novatrail-canvas"]],
    },
    { runOnly: { type: "tag", values: STANDARD }, resultTypes: ["violations", "incomplete"] },
  );
  // Words of the very colour they stand on are no violation to axe, which takes them for hidden on
  // purpose: here they are a mistake. In forced colours it reads the page's own, which are not drawn.
  const forced = matchMedia("(forced-colors: active)").matches;
  const unseen = (forced ? [] : result.incomplete).flatMap(({ id, nodes }) => {
    const same = nodes.filter((node) =>
      node.any.some((check) => check.data?.messageKey === "equalRatio"),
    );
    return id === "color-contrast" && same.length > 0 ? [{ id, nodes: same }] : [];
  });
  return [...result.violations, ...unseen].map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
  );
}

/**
 * axe's word once a screen's colours have settled: asked again a frame apart, each run awaited
 * whole, until two runs in a row say the same or `within` ms have gone, then the last word. A
 * colour still settling in a loaded WebKit reads as a violation for a moment, and a clean first
 * run may still be a colour on its way to a wrong one; a settled screen says the same twice.
 */
export async function settledViolations(within = 3000): Promise<string[]> {
  const until = performance.now() + within;
  let last = await axeViolations();
  for (;;) {
    await new Promise(requestAnimationFrame);
    const found = await axeViolations();
    if (found.join("\n") === last.join("\n") || performance.now() >= until) return found;
    last = found;
  }
}

/**
 * The animations of the page that end have ended, a skeleton's running on: a panel drawn as it comes
 * in, scaled down, is smaller than it stands. WebKit may hold one at its first frame, pending, for
 * as long as the page is busy.
 */
export async function atRest(): Promise<void> {
  const ending = document
    .getAnimations()
    .filter((each) => Number.isFinite(Number(each.effect?.getComputedTiming().endTime)))
    .filter((each) => each.playState !== "paused");
  // One taken away on its way rejects: it is over too.
  await Promise.all(ending.map((each) => each.finished.catch(() => undefined)));
}

const TARGETS = "button, a[href], input, select, textarea, [role='button'], [tabindex='0']";
/** The least a target is across and down, CSS px (2.5.5 Target Size (Enhanced)). */
export const TARGET_PX = 44;

/**
 * Whether a target is a frame over the photo of a page: its place and size are those of the task it
 * frames, and the task is what it shows (2.5.5's exception Essential).
 */
function aFrame(target: Element): boolean {
  return target.matches("button.nt-page-frame");
}

/**
 * Whether a button is the squares of a module's card, the button of a skill's hint or of the legend
 * of its tasks: the squares are what it shows, each the state of a skill or a task, and its name
 * says how many of each.
 */
function squares(button: Element): boolean {
  return button.matches("button.nt-dots-open");
}

/**
 * Whether a target is inline in a sentence: laid out as text, with more text of its block beside it.
 * Chromium and WebKit compute a button laid out inline as `inline-block`: one is in a sentence where
 * its parent flows as text, not as a row of boxes.
 */
function inSentence(target: HTMLElement): boolean {
  const parent = target.parentElement;
  const block = parent?.textContent?.trim() ?? "";
  if (parent === null || block === target.textContent?.trim()) return false;
  const display = getComputedStyle(target).display;
  if (display === "inline") return true;
  return (
    display === "inline-block" &&
    target.localName === "button" &&
    ["block", "inline"].includes(getComputedStyle(parent).display)
  );
}

const isSmall = (box: DOMRect) => box.width < TARGET_PX || box.height < TARGET_PX;

/** The label that holds a radio or a checkbox, which a press anywhere on it answers. */
function pressedWhole(target: HTMLElement): HTMLElement | null {
  return target.matches("input[type=radio], input[type=checkbox]") ? target.closest("label") : null;
}

/**
 * The targets smaller than 44 × 44 CSS px, by their text and size. A target not drawn, as a pop-over's
 * × above the phone, is none; nor is one inline in a sentence, as a text's name in a checkbox's line
 * (2.5.5's exception Inline), nor a frame over the photo of a page. A radio or a checkbox in its label
 * is pressed anywhere on it too: one of the two at the size is enough.
 */
export function smallTargets(root: ParentNode = document): string[] {
  return [...root.querySelectorAll<HTMLElement>(TARGETS)]
    .filter(ours)
    .filter((target) => target.getClientRects().length > 0)
    .filter((target) => !inSentence(target) && !aFrame(target))
    .map((target) => ({ target, box: target.getBoundingClientRect() }))
    .filter(({ box }) => isSmall(box))
    .filter(({ target }) => {
      const whole = pressedWhole(target);
      return whole === null || isSmall(whole.getBoundingClientRect());
    })
    .map(({ target, box }) => `${target.textContent ?? ""} ${box.width}×${box.height}`);
}

/** The box an element stands in: its parent, or the host of the shadow tree it is the top of. */
function above(element: Element): Element | null {
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

/** The boxes that scroll an element up and down, the page itself last. */
function scrollers(element: Element): Element[] {
  const found: Element[] = [];
  for (let box = above(element); box !== null; box = above(box)) {
    const { overflowY, position } = getComputedStyle(box);
    if (overflowY === "auto" || overflowY === "scroll") found.push(box);
    // What is fixed moves with no scroll of the page under it.
    if (position === "fixed" || box.matches("dialog")) return found;
  }
  return [...found, document.documentElement];
}

/**
 * The targets the system stands over in the native shell — its clock and window buttons, the cutout,
 * the bar of its gesture, the keyboard —, by `insets` and the window's size: those no scroll brings
 * out from under it. Under a modal window only its own count.
 */
export function underSystem(insets: Insets): string[] {
  const modal = [...document.querySelectorAll("dialog:modal")].at(-1) ?? document;
  const canvases = [...modal.querySelectorAll("novatrail-canvas")];
  const targets = [
    ...modal.querySelectorAll<HTMLElement>(TARGETS),
    // The canvas's own buttons: the sheet itself, a target too, lies under all of it on purpose.
    ...canvases.flatMap((canvas) => [...(canvas.shadowRoot?.querySelectorAll("button") ?? [])]),
  ];
  const foot = Math.max(insets.foot, insets.keys ?? 0);
  return targets.flatMap((target) => {
    const box = target.getBoundingClientRect();
    const seen = target.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    if (box.width === 0 || !seen || target.closest("[inert]") !== null) return [];
    const boxes = scrollers(target);
    const down = Math.max(0, ...boxes.map((each) => each.scrollTop));
    const up = Math.max(
      0,
      ...boxes.map((each) => each.scrollHeight - each.clientHeight - each.scrollTop),
    );
    const over = [
      insets.top - box.top - down,
      box.bottom - (innerHeight - foot) - up,
      insets.left - box.left,
      box.right - (innerWidth - insets.right),
    ].map((by) => Math.round(by));
    if (Math.max(...over) <= 0) return [];
    const name = target.getAttribute("aria-label") ?? target.textContent ?? "";
    return [`${name}: ${over.join(", ")} under the top, the foot, the left, the right`];
  });
}

/**
 * What does not fit the width: the page scrolling sideways, and every box whose content is wider
 * than it — text cut or spilling out (1.4.10 Reflow). A box clipped to nothing on purpose, a name
 * for assistive technology alone (`.nt-hidden-label`), and a drawing's frame (`.nt-deco`) show nothing
 * to cut.
 */
export function overflows(root: Element = document.body): string[] {
  const found: string[] = [];
  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth) {
    found.push(`the page scrolls sideways: ${page.scrollWidth} > ${page.clientWidth}`);
  }
  for (const element of root.querySelectorAll<HTMLElement>("*")) {
    if (!ours(element) || element.clientWidth === 0) continue;
    if (getComputedStyle(element).clipPath === "inset(50%)") continue;
    // A card's drawing past its edge, clipped by its frame on purpose and hidden from assistive
    // technology: no text in it to cut.
    if (element.classList.contains("nt-deco")) continue;
    if (element.scrollWidth > element.clientWidth + 1) {
      found.push(
        `${element.tagName.toLowerCase()} "${element.textContent ?? ""}": ${element.scrollWidth} > ${element.clientWidth}`,
      );
    }
  }
  return found;
}

/** A caption as a name matches it: each of its places `{name}` stands for any words. */
function captionMatch(pattern: string): RegExp {
  const parts = pieces(pattern).map((piece) =>
    "text" in piece ? piece.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : ".+",
  );
  return new RegExp(`^${parts.join("")}$`, "s");
}

/**
 * The buttons that show no text but are not of the closed list, by their names: a button of
 * the list is an IconButton, named by its caption in the screen's words, and every other button
 * shows its caption, but for a frame over the photo of a page, which shows the task it frames,
 * the squares of a module's card, which show what they count, and the unseen, inert cards whose room
 * the sheet is told, their words drawn by the style sheet.
 */
export function captionlessOffList(words: Words, root: ParentNode = document): string[] {
  const listed = Object.values(CAPTIONLESS).map(({ word }) => captionMatch(words.pattern(word)));
  // A caption of INSTEAD, by the icon of the one button it is for: "Leave the lesson" on back alone.
  const instead = (Object.keys(INSTEAD) as Instead[]).map((word) => {
    const { icon } = CAPTIONLESS[INSTEAD[word]];
    return [captionMatch(words.pattern(word)), ICONS[VALUES[icon].outline].paths[0]] as const;
  });
  const named = (button: Element) => {
    const label = button.getAttribute("aria-label") ?? "";
    if (listed.some((caption) => caption.test(label))) return true;
    const path = button.querySelector("path")?.getAttribute("d");
    return instead.some(([caption, icon]) => caption.test(label) && path === icon);
  };
  return [...root.querySelectorAll("button")]
    .filter((button) => ours(button) && button.closest(".nt-card-room") === null)
    .filter(
      (button) => (button.textContent ?? "").trim() === "" && !aFrame(button) && !squares(button),
    )
    .filter((button) => !button.classList.contains("nt-icon-only") || !named(button))
    .map((button) => button.getAttribute("aria-label") ?? "");
}
