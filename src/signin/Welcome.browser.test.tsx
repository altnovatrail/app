// The way in as the window's width changes, 1300 down to 320 CSS px in steps of 5 at the phone's
// height: nothing steps — the name, the corner, the card and its heading move and change size by
// no more than 5 px of the window can make them, at no width a breakpoint; the sign-in's card keeps
// one look, never widens as the window narrows, and stands in the middle below the name, under it
// where the window is too short; the trail keeps its size and slides out of view on a phone.
import {
  type LegalText,
  LegalTextSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../theme/theme.css";
import { InviteScreen } from "../account/InviteScreen.tsx";
import { inLanguage } from "../test/language.tsx";
import { SignInScreen } from "./SignInScreen.tsx";

const HEIGHT = 844;
/** How far a box's edge or size may move while the window's width changes by 5 px. */
const BOX = 6;
/** How far a font's size may change while the window's width changes by 5 px. */
const FONT = 0.5;

function element(selector: string): Element {
  const found = document.querySelector(selector);
  if (found === null) throw new Error(`no ${selector}`);
  return found;
}

const fontOf = (selector: string) =>
  Number.parseFloat(getComputedStyle(element(selector)).fontSize);

interface Seen {
  readonly box: DOMRect;
  readonly font: number;
  /** The width its words wrap in: the box less its padding. */
  readonly inner?: number;
}

function innerOf(selector: string): number {
  const style = getComputedStyle(element(selector));
  return (
    element(selector).getBoundingClientRect().width -
    Number.parseFloat(style.paddingLeft) -
    Number.parseFloat(style.paddingRight)
  );
}

/** What the test follows at one width: each part's box, and the font's size of the text parts. */
function seen(): Record<string, Seen> {
  const parts: Record<string, Seen> = {
    name: {
      box: element(".nt-welcome-brand").getBoundingClientRect(),
      font: fontOf(".nt-welcome-brand"),
    },
    card: {
      box: element(".nt-welcome .nt-column").getBoundingClientRect(),
      font: fontOf(".nt-welcome .nt-column"),
      inner: innerOf(".nt-welcome .nt-column"),
    },
    heading: {
      box: element(".nt-welcome h1").getBoundingClientRect(),
      font: fontOf(".nt-welcome h1"),
    },
    trail: { box: element(".nt-sky").getBoundingClientRect(), font: 0 },
  };
  if (document.querySelector(".nt-welcome-corner button") !== null) {
    parts.corner = {
      box: element(".nt-welcome-corner").getBoundingClientRect(),
      font: fontOf(".nt-welcome-corner button"),
    };
  }
  return parts;
}

const policy: LegalText = create(LegalTextSchema, {
  id: "privacy-policy",
  version: 2,
  inForceSince: "2026-11-11",
  body: "# Privacy Policy\n\nText.\n",
  summary: "In short, version 2.",
  summaryLanguage: "en",
});

const signIn = () =>
  inLanguage(<SignInScreen onSignIn={() => new Promise(() => {})} onLegal={() => {}} />);

const invite = () =>
  inLanguage(
    <InviteScreen
      texts={{ status: "done", value: { texts: [policy], next: [] }, retry: () => {} }}
      onCreate={() => new Promise(() => {})}
      onLegal={() => {}}
      onSignOut={() => {}}
    />,
  );

async function toAgree() {
  await userEvent.type(screen.getByRole("textbox", { name: "Invite code" }), "N7VA-K2QM-9XB4-ZD3H");
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("heading", { level: 1, name: "Create your account" });
}

const painted = () => new Promise((done) => requestAnimationFrame(done));

/** The width of the frame the test's window is, as the runner set it, while a test narrows it. */
let frameWidth: string | undefined;

/**
 * The window narrowed to `width` at once, from the width `page.viewport` gave it: the test's
 * window is a frame of the runner's page, and its width is the frame's. `page.viewport` goes
 * through the browser's driver, some 30 ms a call in Firefox, and a frame waited for after it some
 * 16 more: at two hundred widths a screen's run outlasts the test's time under load. A box read
 * after the frame's width changes is laid out at the new width, styles and media queries too, as a
 * painted frame shows it in the three engines.
 */
function narrowTo(width: number) {
  const frame = window.frameElement as HTMLElement | null;
  if (frame === null) throw new Error("the test's window is no frame");
  frameWidth ??= frame.style.width;
  frame.style.width = `${width}px`;
  expect(window.innerWidth, "the window's width").toBe(width);
}

afterEach(async () => {
  const frame = window.frameElement as HTMLElement | null;
  if (frame !== null && frameWidth !== undefined) frame.style.width = frameWidth;
  frameWidth = undefined;
  await page.viewport(1024, 768);
});

describe("the way in as the window narrows", () => {
  const steps: [string, () => ReactNode, (() => Promise<unknown>)?][] = [
    ["sign-in", signIn],
    ["invite code", invite],
    ["statement", invite, toAgree],
  ];
  it.each(steps)("%s: nothing steps from 1300 to 320", async (_, draw, settle) => {
    render(draw());
    await settle?.();
    await page.viewport(1300, HEIGHT);
    let before: Record<string, Seen> | undefined;
    for (let width = 1300; width >= 320; width -= 5) {
      narrowTo(width);
      const now = seen();
      for (const [part, { box, font }] of Object.entries(now)) {
        const was = before?.[part];
        if (was === undefined) continue;
        const at = `${part} at ${width}`;
        const within = BOX;
        if (part === "trail") {
          expect(Math.abs(box.width - was.box.width), `${at}: its own width`).toBeLessThanOrEqual(
            0.5,
          );
          expect(
            Math.abs(box.height - was.box.height),
            `${at}: its own height`,
          ).toBeLessThanOrEqual(0.5);
        }
        expect(Math.abs(box.left - was.box.left), `${at}: left`).toBeLessThanOrEqual(within);
        expect(Math.abs(box.width - was.box.width), `${at}: width`).toBeLessThanOrEqual(within);
        expect(Math.abs(font - was.font), `${at}: font`).toBeLessThanOrEqual(FONT);
        // A card whose words have less room wraps them, a line more or less: where the width
        // inside its padding changed, its height may change by that line, and its middle, not its
        // top, holds the sign-in's place.
        const wrapped = part === "card" && now.card?.inner !== was.inner;
        if (wrapped) {
          const middle = (r: DOMRect) => r.top + r.height / 2;
          const moved = Math.min(
            Math.abs(box.top - was.box.top),
            Math.abs(middle(box) - middle(was.box)),
          );
          expect(moved, `${at}: top or middle`).toBeLessThanOrEqual(within);
        } else if (part !== "heading") {
          expect(Math.abs(box.top - was.box.top), `${at}: top`).toBeLessThanOrEqual(within);
          expect(Math.abs(box.height - was.box.height), `${at}: height`).toBeLessThanOrEqual(
            within,
          );
        }
      }
      const card = element(".nt-welcome .nt-column").getBoundingClientRect();
      const heading = element(".nt-welcome h1").getBoundingClientRect();
      const cardBefore = before?.card?.box;
      const headingBefore = before?.heading?.box;
      if (cardBefore !== undefined && headingBefore !== undefined) {
        // The heading moves with its card: its place in the card changes no more than the card's
        // padding can.
        const inCard = heading.top - card.top;
        expect(
          Math.abs(inCard - (headingBefore.top - cardBefore.top)),
          `the heading in its card at ${width}`,
        ).toBeLessThanOrEqual(BOX);
        // Its words wrap too, where the room inside the card changed.
        if (now.card?.inner === before?.card?.inner) {
          expect(
            Math.abs(heading.height - headingBefore.height),
            `the heading's height at ${width}`,
          ).toBeLessThanOrEqual(BOX);
        }
      }
      // The card stands below the name and never wider than the window less its gutters.
      expect(card.top, `the card's top at ${width}`).toBeGreaterThanOrEqual(
        element(".nt-welcome-brand").getBoundingClientRect().bottom,
      );
      expect(card.width).toBeLessThanOrEqual(width - 32 + 0.5);
      before = now;
    }
  });

  it("keeps the sign-in's card of one look, never wider as the window narrows", async () => {
    render(signIn());
    await page.viewport(1300, HEIGHT);
    const look = () => {
      const card = getComputedStyle(element(".nt-welcome .nt-column"));
      return {
        padding: card.padding,
        radius: card.borderRadius,
        heading: fontOf(".nt-welcome h1"),
      };
    };
    const first = look();
    let widest = Number.POSITIVE_INFINITY;
    for (let width = 1300; width >= 320; width -= 10) {
      narrowTo(width);
      const card = element(".nt-welcome .nt-column").getBoundingClientRect();
      expect(card.width, `the card's width at ${width}`).toBeLessThanOrEqual(widest + 0.5);
      expect(look(), `the card's look at ${width}`).toEqual(first);
      widest = card.width;
    }
  });

  it("stands the sign-in in the middle below the name on a phone, under it where the window is short", async () => {
    render(signIn());
    await page.viewport(390, HEIGHT);
    await painted();
    const name = element(".nt-welcome-brand").getBoundingClientRect();
    const card = element(".nt-welcome .nt-column").getBoundingClientRect();
    // As the phone's reference: between 16 below the name and 16 above the window's foot.
    const above = card.top - (name.bottom + 16);
    const below = HEIGHT - 16 - card.bottom;
    expect(above).toBeGreaterThan(0);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
    expect(Math.abs(card.left + card.width / 2 - 195)).toBeLessThanOrEqual(0.5);
    expect(element(".nt-sky").getBoundingClientRect().right).toBeLessThanOrEqual(0);
    await page.viewport(390, 360);
    await painted();
    const short = element(".nt-welcome .nt-column").getBoundingClientRect();
    expect(short.top).toBeGreaterThanOrEqual(name.bottom + 10);
    expect(document.documentElement.scrollHeight).toBeGreaterThan(360);
  });
});
