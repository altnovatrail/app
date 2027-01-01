// The line marker's pop-over stays open once pressed open: React's development mode mounts it,
// takes it down and mounts it again, and the close of that first showing, which comes after, closes
// nothing. Escape and the close still close it. From 600 CSS px its arrow stands at the marker, on the
// side it hangs from; the flag in its head opens the form of a report, and what the report came to
// stands under the head.
import { cleanup, render, screen, within } from "@testing-library/react";
import { createRef, StrictMode, useState } from "react";
import { afterEach, describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../theme/theme.css";
import {
  ReportProblemResponseSchema,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Language } from "../i18n/language.ts";
import { smallTargets, underSystem } from "../test/a11y.ts";
import { keepBySystem } from "../test/insets.ts";
import { inLanguage } from "../test/language.tsx";
import { ReportProblem } from "../tutor/ReportProblem.tsx";
import { MarkerHint } from "./MarkerHint.tsx";

afterEach(async () => {
  cleanup();
  await page.viewport(414, 896);
});

/** The pop-over as a screen holds it: shown once the marker is pressed, put away by its close. */
function Host() {
  const [pressed, setPressed] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setPressed(true)}>
        Marker
      </button>
      {pressed ? (
        <MarkerHint
          at={{ x: 200, y: 300, width: 320, height: 44 }}
          sheet={createRef<CanvasElement>()}
          rung={1}
          of={3}
          words="Look at the tens."
          other={false}
          language="en"
          writing={false}
          onMore={() => {}}
          onClose={() => setPressed(false)}
        />
      ) : null}
    </>
  );
}

it("keeps its buttons clear of the bar of the gesture in the native shell on a phone", async () => {
  await page.viewport(402, 874);
  const insets = { top: 62, right: 0, foot: 34, left: 0 };
  onTestFinished(keepBySystem(insets));
  render(inLanguage(<Host />));
  await userEvent.click(screen.getByRole("button", { name: "Marker" }));
  const dialog = screen.getByRole("dialog");
  // The sheet rises: its buttons are measured where it stops.
  await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
  expect(dialog).toBeVisible();
  expect(underSystem(insets)).toEqual([]);
});

/** The tasks the browser queued have run: a dialog's close event among them. */
const settled = () => new Promise((done) => setTimeout(done, 100));

it("stays open in React's development mode, and closes by Escape and by its close", async () => {
  render(
    inLanguage(
      <StrictMode>
        <Host />
      </StrictMode>,
    ),
  );
  await userEvent.click(screen.getByRole("button", { name: "Marker" }));
  await settled();
  const hint = screen.getByRole("dialog", { name: "Tutor's hint, hint 1 of 3" });
  expect(hint).toBeVisible();
  expect(screen.getByText("Look at the tens.")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await settled();
  expect(screen.queryByRole("dialog")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Marker" }));
  await settled();
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  await settled();
  expect(screen.queryByRole("dialog")).toBeNull();
});

/** The pop-over of a marker at `at`, with the flag of a report unless words are on their way. */
function hintAt(at: { x: number; y: number }, writing = false, language: Language = "en") {
  const api = {
    attempt: { reportProblem: async () => create(ReportProblemResponseSchema, {}) },
  } as unknown as Api;
  render(
    inLanguage(
      <ApiProvider value={api}>
        <MarkerHint
          at={{ ...at, width: 320, height: 44 }}
          sheet={createRef<CanvasElement>()}
          rung={1}
          of={3}
          words="Look at the tens."
          other={false}
          language="en"
          writing={writing}
          report={
            <ReportProblem
              flag
              profileId="p1"
              attemptId="a1"
              said={{ text: "Look at the tens.", reply: TutorReply.RUNG, rung: 1 }}
            />
          }
          onMore={() => {}}
          onClose={() => {}}
        />
      </ApiProvider>,
      language,
    ),
  );
  return screen.getByRole("dialog");
}

/** The box of the pop-over's arrow, the square on its corner: its middle, and its box's height. */
function arrowOf(hint: HTMLElement) {
  const box = hint.querySelector(".nt-marker-arrow")?.getBoundingClientRect() ?? new DOMRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height };
}

it.each(["en", "ru"] as const)(
  "keeps its head whole in %s: the hint's number on one line, the flag and the close at the end",
  async (language) => {
    await page.viewport(1024, 768);
    const hint = hintAt({ x: 200, y: 100 }, false, language);
    await settled();
    const box = (css: string) => hint.querySelector(css)?.getBoundingClientRect() ?? new DOMRect();
    const whole = () => {
      const [step, flag, close] = [
        box(".nt-marker-step"),
        box(".nt-report-flag"),
        box(".nt-marker-close"),
      ];
      expect(step.height).toBeLessThan(26);
      expect(step.right).toBeLessThanOrEqual(flag.left);
      expect(flag.right).toBeLessThanOrEqual(close.left);
      expect(close.top).toBeCloseTo(flag.top, 0);
      expect(close.right).toBeLessThanOrEqual(hint.getBoundingClientRect().right);
    };
    whole();
    // The text spacing of WCAG 1.4.12.
    hint.style.letterSpacing = "0.12em";
    hint.style.wordSpacing = "0.16em";
    whole();
  },
);

describe("the arrow", () => {
  it("stands on the pop-over's edge at the marker, above it where it hangs under the marker", async () => {
    await page.viewport(1024, 768);
    const hint = hintAt({ x: 200, y: 100 });
    await settled();
    const box = hint.getBoundingClientRect();
    expect(hint.dataset.side).toBe("below");
    expect(box.top).toBeCloseTo(154, 0);
    // 28 past the marker's start, and its middle 6 further.
    expect(Math.abs(arrowOf(hint).x - 234)).toBeLessThanOrEqual(2);
    expect(Math.abs(arrowOf(hint).y - box.top)).toBeLessThanOrEqual(2);
  });

  it("stands at the foot where the pop-over hangs above, and inside its corner at the window's edge", async () => {
    await page.viewport(1024, 768);
    const hint = hintAt({ x: 900, y: 690 });
    await settled();
    const box = hint.getBoundingClientRect();
    expect(hint.dataset.side).toBe("above");
    expect(box.bottom).toBeCloseTo(680, 0);
    expect(Math.abs(arrowOf(hint).y - box.bottom)).toBeLessThanOrEqual(2);
    expect(arrowOf(hint).x).toBeLessThan(box.right - 16);
  });

  it("is not drawn on the phone's sheet", async () => {
    await page.viewport(390, 844);
    expect(arrowOf(hintAt({ x: 40, y: 100 })).height).toBe(0);
  });
});

describe("the flag of a report", () => {
  it("opens the form, and what the report came to stands under the head in its place", async () => {
    await page.viewport(1024, 768);
    const hint = within(hintAt({ x: 200, y: 100 }));
    const flag = hint.getByRole("button", { name: "Report a problem" });
    expect(flag.textContent).toBe("");
    // Its targets are of their size once it has grown to its own.
    await expect.poll(() => smallTargets()).toEqual([]);
    await userEvent.click(flag);
    const form = within(screen.getByRole("form", { name: "Report a problem with these words" }));
    await userEvent.click(form.getByRole("radio", { name: "Unclear" }));
    await userEvent.click(form.getByRole("button", { name: "Send" }));
    const said = await hint.findByRole("status");
    expect(document.activeElement).toBe(said);
    expect(hint.queryByRole("button", { name: "Report a problem" })).toBeNull();
    const close = hint.getByRole("button", { name: "Close" }).getBoundingClientRect();
    expect(said.getBoundingClientRect().top).toBeGreaterThanOrEqual(close.bottom - 1);
    expect(said.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      hint.getByText("Look at the tens.").getBoundingClientRect().top + 1,
    );
  });

  it("is off the head while words are on their way", () => {
    expect(
      within(hintAt({ x: 40, y: 100 }, true)).queryByRole("button", { name: "Report a problem" }),
    ).toBeNull();
  });
});
