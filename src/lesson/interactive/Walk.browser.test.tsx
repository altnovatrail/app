// The player of a lesson that goes by stages, in the browser with the canvas element itself, on the
// synthetic lesson on signs: its stages under the title and their pop-over, a step the widget would
// serve while no widgets' domain is set, a step's marks on its words judged — the trap on the
// step's chip, Hint's question once, Correct — and its words kept as it moves on, a task of the
// stage of practice begun for its segment, a fork's options with their words, "lesson done" straight
// after Box and the end over the whole screen, with no sheet and no panel, its stages a list with no
// action and the grown-up's card from their foot — with api on connect-es's router and the storage
// on the device's memory.
import "@altnovatrail/canvas";
import { RunEndReason } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { CanvasElement, HistoryEvent, MarksVerdict } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DeviceFiles } from "../../packages/files.ts";
import {
  PAPER_LETTERS,
  statementLetters,
  statementWidth,
  stepLetters,
} from "../../paper/statement.ts";
import { inLanguage } from "../../test/language.tsx";
import { SIGNS, SIGNS_TASK } from "../../test/lesson.ts";
import { changePens } from "../../test/pens.ts";
import { type WalkSetup, walkFixture } from "../../test/walk.tsx";

/** How long the canvas gives a widget's page to say that it is ready, ms, before it takes it down. */
const READY_WITHIN = 10_000;
/** The longest a new sheet's card is out of sight, ms. */
const UNSEEN_WITHIN = 400;

beforeEach(async () => {
  await page.viewport(1194, 834);
  // No page stands behind the widgets of these tests, and none ever says so: on a loaded machine a
  // test that is right would outlast that time, and its widget would go from under it.
  const clock = window.setTimeout.bind(window) as (act: () => void, ms?: number) => number;
  const kept = vi
    .spyOn(window, "setTimeout")
    .mockImplementation(((act: () => void, ms?: number) =>
      ms === READY_WITHIN ? 0 : clock(act, ms)) as typeof setTimeout);
  return () => kept.mockRestore();
});

async function renderWalk(setup: WalkSetup = {}) {
  const fixture = walkFixture(setup);
  render(inLanguage(fixture.element));
  await fixture.ready;
  return fixture;
}

/** A part of the canvas element, and its top and its foot in the window, px. */
const part = (name: string) => canvas()?.shadowRoot?.querySelector(name) as HTMLElement;
const top = (name: string) => Math.round(part(name).getBoundingClientRect().top);
const foot = (name: string) => Math.round(part(name).getBoundingClientRect().bottom);
/** How far the top of the statement is from the top of the rail of tools, to a pixel's rounding. */
const underBar = () => {
  const by = top(".tracing-cover") - top(".rail");
  // A card drawn back to stand whole begins a gap under the bar.
  return by > 0 && by <= 12 ? 0 : Math.abs(by);
};

/** How far the panel's foot is from where it clears the window's, to a pixel's rounding. */
const offFoot = () => Math.abs(foot(".widget-panel") - (834 - 12));

/** The step laid with a widget too tall for the window under its statement, the plaque `at` its place. */
async function tallPanel(at: "side" | "middle" = "side", share = at === "side" ? 0.9 : 1.6) {
  await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
  const tall = document.createElement("style");
  // By its proportions, as the element scales the panel to its paper.
  tall.textContent = `.widget-panel { block-size: auto !important; aspect-ratio: 1 / ${share} }`;
  canvas()?.shadowRoot?.append(tall);
  await waitFor(() => {
    const { offsetWidth, offsetHeight } = part(".widget-panel");
    expect(offsetWidth).toBeGreaterThan(0);
    expect(offsetHeight / offsetWidth).toBeCloseTo(share, 1);
  });
  const plaque = screen.getByRole("complementary", { name: "Tutor" });
  await waitFor(() => expect(plaque.dataset.at).toBe(at));
  await frames();
  return tall;
}

/**
 * The panel of the step just laid as tall as ends it right over the plaque, on the screen: the element
 * scales it from the width it first had, smaller than its paper's where the frames came late, and may
 * lay the paper anew under it.
 */
async function panelToPlaque(plaque: HTMLElement) {
  await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
  await waitFor(() => expect(plaque.dataset.at).toBe("middle"));
  const tall = document.createElement("style");
  canvas()?.shadowRoot?.append(tall);
  const off = () => {
    const panel = part(".widget-panel").getBoundingClientRect();
    const paper = part(".tracing-cover").getBoundingClientRect();
    // Not scrolled: the card as tall as the room under the bar.
    const down = part(".viewport").scrollTop;
    const share = (plaque.offsetTop - 12 - paper.bottom - down) / panel.width;
    tall.textContent = `.widget-panel { block-size: auto !important; aspect-ratio: 1 / ${share} }`;
    return paper.height > 0 && panel.width > 0
      ? Math.abs(
          part(".widget-panel").getBoundingClientRect().bottom + down - (plaque.offsetTop - 12),
        )
      : Number.POSITIVE_INFINITY;
  };
  await waitFor(() => expect(off()).toBeLessThanOrEqual(1));
  await frames();
  await waitFor(() => expect(off()).toBeLessThanOrEqual(1));
}

/** How the sheet stands: its scroll, its zoom, its parts and the plaque. */
const stands = () =>
  JSON.stringify([
    canvas()?.zoom,
    ...[".viewport", ".tracing-cover", ".widget-panel"].map((name) => {
      const found = part(name);
      if (!found) return undefined;
      const { top, width, height } = found.getBoundingClientRect();
      return [found.scrollTop, top, width, height];
    }),
    document.querySelector<HTMLElement>("[data-at]")?.offsetTop,
  ]);

/**
 * Frames till the sheet stands still through a few of them, and for longer than app lets the card of a
 * step that opens stand before it lays it: its scroll is settled.
 */
async function frames() {
  for (let was: string | undefined; was !== stands(); ) {
    was = stands();
    await new Promise((done) => setTimeout(done, 150));
    for (let i = 0; i < 6; i += 1) await new Promise((done) => requestAnimationFrame(done));
  }
}

/** The step's card laid with the beginning of its statement under the bar, however late, and left so. */
async function opensInSight() {
  await waitFor(() => expect(underBar()).toBeLessThanOrEqual(1));
  await frames();
  expect(underBar()).toBeLessThanOrEqual(1);
}

const canvas = () => document.querySelector("novatrail-canvas") as CanvasElement | null;
const panel = () => within(screen.getByRole("complementary", { name: "Tutor" }));
const primary = (name: string | RegExp) => panel().findByRole("button", { name });

/** A stage opened from the pop-over behind the line under the lesson's title. */
async function stage(name: string) {
  await userEvent.click(screen.getByRole("button", { name: /^The stages of the lesson: now / }));
  const dialog = await screen.findByRole("dialog", { name: "The stages of the lesson" });
  await userEvent.click(within(dialog).getByRole("button", { name: new RegExp(`^\\d · ${name}`) }));
}

/** A tap on an option of the tracing paper, as the element tells one. */
function tapOption(option: number) {
  canvas()?.dispatchEvent(
    new CustomEvent("optiontap", { detail: { option }, bubbles: true, composed: true }),
  );
}

/** The canvas of a step whose picture is laid, its marks judged as `verdict` says. */
async function judged(verdict: MarksVerdict) {
  await waitFor(() => expect(canvas()?.paper?.source).toBe("lesson"));
  const element = canvas() as CanvasElement;
  return vi.spyOn(element, "checkMarks").mockReturnValue(verdict);
}

describe("a lesson that goes by stages", () => {
  it("leads through Riddle and Key: a step the widget would serve, marks on the words, Hint once", async () => {
    const { kept } = await renderWalk();
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(
      screen.getByRole("button", { name: "The stages of the lesson: now Riddle" }),
    ).toHaveTextContent("Riddle · 1 of 6");
    // No bundle's files: the guess waits on the widget, which cannot come, and the way goes on.
    expect(
      await panel().findByText("The cards didn’t load. Go on to the next step."),
    ).toBeVisible();
    expect(panel().getByText(/These are Bips, and these are not/)).toHaveAttribute("lang", "en");
    // The plaque names neither the tutor nor the stage: the top bar names the stage.
    expect(panel().queryByText(/leads the lesson/)).toBeNull();
    expect(panel().queryByRole("heading")).toBeNull();
    await userEvent.click(await primary("Next"));

    // Key, step 1 of 4, Notice: its marks are on the question's words, which canvas reads alone.
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    expect(panel().getByText("Notice")).toBeVisible();
    const paper = await waitFor(() => {
      const laid = canvas()?.paper;
      expect(laid?.words?.map((word) => word.id)).toEqual(["horns", "no-hat"]);
      return laid;
    });
    expect(paper?.source).toBe("lesson");
    const marks = await judged({ verdict: "empty" });
    await userEvent.click(await primary("Check"));
    expect(marks).toHaveBeenCalledWith(SIGNS.segments[0]?.interactive?.walkthrough.steps[1]?.marks);
    expect(await panel().findByText("The sheet is empty")).toBeVisible();
    marks.mockReturnValue({
      verdict: "not_yet",
      text: "Read again what it says about the hat.",
      trap: true,
    });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().getByText("Trap")).toBeVisible();
    // Hint gives the step's question once.
    await userEvent.click(await primary("Hint"));
    expect(
      panel().getByText("What must the creature have? And what must it not have?"),
    ).toBeVisible();
    expect(panel().queryByRole("button", { name: "Hint" })).toBeNull();
    marks.mockReturnValue({ verdict: "right" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(panel().getByText(/Two signs to check on every card/)).toBeVisible();
    expect(panel().getByText("Notice")).toBeVisible();
    // Step 1 is drawn: no tap puts a mark on a card.
    expect((canvas() as CanvasElement).tapMark).toBeUndefined();
    expect((canvas() as CanvasElement).tapOn).toBeUndefined();
    // Moving on keeps the words the step expects marked under the marker, and takes its strokes on
    // words off, before the next step is laid; an element that cannot keep them stops nothing.
    const keep = vi.spyOn(canvas() as CanvasElement, "keepStep").mockImplementation(() => {
      throw new TypeError("no step of a lesson");
    });
    await userEvent.click(await primary("Next step"));
    expect(keep).toHaveBeenCalledExactlyOnceWith(["horns", "no-hat"]);
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    // Step 2 sifts the cards by taps.
    await waitFor(() => expect((canvas() as CanvasElement).tapMark).toBe("cross_out"));
    expect((canvas() as CanvasElement).tapOn).toEqual(["A", "B", "C", "D", "E"]);
    expect((canvas() as CanvasElement).tapPick).toBe(false);
    expect((canvas() as CanvasElement).tapJoined).toBe(false);
    // Its marks are on the cards: without the widget the step goes on.
    expect(
      await panel().findByText("The cards didn’t load. Go on to the next step."),
    ).toBeVisible();
    await waitFor(async () => expect((await kept())?.walk).toEqual({ stop: 2 }));
    // Step 4 fills the table in by taps, ✓ and then ✗ in a cell.
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 3 of 4")).toBeVisible();
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 4 of 4")).toBeVisible();
    await waitFor(() => expect((canvas() as CanvasElement).tapMark).toBe("tick"));
    expect((canvas() as CanvasElement).tapOn).toHaveLength(10);
  }, 30_000);

  it("begins a task of the stage of practice for its segment, and takes the one api has open", async () => {
    // A stage after the one reached is shut: the walk opens at the first task of practice.
    const first = await renderWalk({ kept: 6 });
    await waitFor(() => expect(first.begun).toHaveLength(1));
    expect(first.begun[0]?.start).toEqual({
      case: "segment",
      value: expect.objectContaining({ lessonRunId: "r1", segment: 2 }),
    });
    await waitFor(() => expect(first.asked).toContain("attempt a1"));
  });

  it("shows the window of a task's opening while a task of practice begins, and ends it as the begin fails", async () => {
    let answer = () => {};
    const { begun } = await renderWalk({
      beginTwice: true,
      beginAfter: new Promise((settle) => {
        answer = settle;
      }),
      kept: 7,
      open: undefined,
    });
    await waitFor(() => expect(begun).toHaveLength(1));
    // The begin unanswered: after 0.3 s the window with its words, never a blank.
    await waitFor(() => expect(document.querySelector(".nt-opening-card")).toBeVisible());
    expect(
      screen.getByText("Getting the task ready…", { selector: '[role="status"]' }),
    ).toBeInTheDocument();
    answer();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
  });

  it("finds the attempt api has open where a begin is refused as one already there", async () => {
    const { asked, begun } = await renderWalk({
      beginTwice: true,
      kept: 7,
      open: undefined,
    });
    await waitFor(() => expect(begun).toHaveLength(1));
    expect(begun[0]?.start.value).toEqual(expect.objectContaining({ segment: 3 }));
    // The run names no open attempt of this segment: the refusal stands, with a retry.
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    expect(asked.filter((each) => each === "run r1").length).toBeGreaterThanOrEqual(2);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(begun).toHaveLength(2));
  });

  it("begins the segment again where its attempt was closed elsewhere, not the attempt outside the lesson", async () => {
    const { begun, submitted } = await renderWalk({
      open: { attemptId: "a7", segment: 4 },
      ended: [2, 3],
      task: "",
      closed: ["a7"],
    });
    await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
    tapOption(3);
    await waitFor(() => expect(begun).toHaveLength(1));
    expect(begun[0]?.start).toEqual({
      case: "segment",
      value: expect.objectContaining({ lessonRunId: "r1", segment: 4 }),
    });
    await waitFor(() => expect(submitted.map((each) => each.attemptId)).toEqual(["a7", "a1"]));
    expect(await screen.findByRole("button", { name: "Next" })).toBeVisible();
  });

  it("opens the segment begun again as its own task where it is another instance, with no answer sent on it", async () => {
    const statement = [{ text: "Which of these is a Bop?" }];
    const { submitted, asked } = await renderWalk({
      open: { attemptId: "a7", segment: 4 },
      ended: [2, 3],
      task: "",
      closed: ["a7"],
      viewAnew: { ...SIGNS_TASK, statement },
    });
    await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
    const before = canvas();
    tapOption(3);
    await waitFor(() => expect(asked).toContain("attempt a1"));
    await waitFor(() => {
      expect(canvas()).not.toBe(before);
      expect(canvas()?.paper?.options).toBeDefined();
    });
    expect(submitted.map((each) => each.attemptId)).toEqual(["a7"]);
    expect(canvas()?.chosen).toBeUndefined();
  });

  it("keeps the way on over another instance, which an answer to the task solved already opens", async () => {
    const { begun } = await renderWalk({
      open: { attemptId: "a7", segment: 4 },
      ended: [2, 3],
      task: "",
      viewAnew: { ...SIGNS_TASK, statement: [{ text: "Which of these is a Bop?" }] },
    });
    await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
    tapOption(3);
    expect(await screen.findByRole("button", { name: "Next" })).toBeVisible();
    const before = canvas();
    tapOption(2);
    await waitFor(() => {
      expect(canvas()).not.toBe(before);
      expect(canvas()?.paper?.options).toBeDefined();
    });
    expect(begun.map((each) => each.start.case)).toEqual(["previousAttemptId"]);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(begun).toHaveLength(2));
    expect(begun[1]?.start.value).toEqual(expect.objectContaining({ segment: 5 }));
  });

  it("says a task that ended on another device is over, with the way on, at Check and at its begin", async () => {
    for (const unsaid of [{}, { unsaid: true } as const]) {
      const { begun } = await renderWalk({
        open: { attemptId: "a7", segment: 4 },
        ended: [2, 3],
        task: "",
        closed: ["a7"],
        endedElsewhere: { segments: [4], ...unsaid },
      });
      await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
      tapOption(3);
      expect(await screen.findByText("This task is over")).toBeVisible();
      expect(begun).toHaveLength(1);
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
      await waitFor(() => expect(begun).toHaveLength(2));
      expect(begun[1]?.start.value).toEqual(expect.objectContaining({ segment: 5 }));
      cleanup();
    }
    await renderWalk({ kept: 7, endedElsewhere: { segments: [2, 3] } });
    expect(await screen.findByText("This task is over")).toBeVisible();
  });

  it("opens the attempt another device has begun for the segment as it stands, with no answer sent on it", async () => {
    const { asked, submitted } = await renderWalk({
      open: { attemptId: "a7", segment: 4 },
      ended: [2, 3],
      task: "",
      closed: ["a7"],
      begunElsewhere: "a8",
    });
    await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
    const before = canvas();
    tapOption(3);
    await waitFor(() => expect(asked).toContain("attempt a8"));
    await waitFor(() => {
      expect(canvas()).not.toBe(before);
      expect(canvas()?.paper?.options).toBeDefined();
    });
    expect(canvas()?.chosen).toBeUndefined();
    expect(submitted.map((each) => each.attemptId)).toEqual(["a7"]);
    tapOption(3);
    await waitFor(() => expect(submitted.map((each) => each.attemptId)).toEqual(["a7", "a8"]));
  });

  it("begins the segment by Try it again where api says its attempt is closed", async () => {
    const { begun } = await renderWalk({
      open: { attemptId: "a7", segment: 4 },
      ended: [2, 3],
      task: "",
      closedAtRead: ["a7"],
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try it again" }));
    await waitFor(() => expect(begun).toHaveLength(1));
    expect(begun[0]?.start.case).toBe("segment");
    await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
  });

  describe("a task taken away", () => {
    const segmentOf = (begun: Awaited<ReturnType<typeof renderWalk>>["begun"][number]) =>
      begun.start.case === "segment" ? begun.start.value.segment : undefined;
    const now = (stageName: string) =>
      screen.findByRole("button", { name: `The stages of the lesson: now ${stageName}` });

    it("closes calmly at Check, and Next goes on to the lesson's next task", async () => {
      const { asked, begun } = await renderWalk({
        open: { attemptId: "a7", segment: 4 },
        ended: [2, 3],
        task: "",
        away: "check",
      });
      await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
      tapOption(3);
      expect(
        await screen.findByText("It was taken away, and it doesn’t count. Let’s go on!", {
          selector: ".nt-card-verdict:not(.nt-card-room *) *",
        }),
      ).toBeVisible();
      expect(begun).toEqual([]);
      const before = asked.filter((each) => each === "run r1").length;
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
      await waitFor(() => expect(begun.map(segmentOf)).toEqual([5]));
      // What is over is api's word: the run is read again.
      expect(asked.filter((each) => each === "run r1").length).toBe(before + 1);
    });

    it("says so where it is opened again, with the lesson's Next in place of Try it again", async () => {
      const { begun } = await renderWalk({
        open: { attemptId: "a7", segment: 4 },
        ended: [2, 3],
        away: "read",
      });
      expect(await screen.findByRole("heading", { name: "This task is closed" })).toBeVisible();
      expect(
        screen.getByText("It was taken away, and it doesn’t count. Let’s go on!"),
      ).toBeVisible();
      expect(screen.queryByRole("button", { name: "Try it again" })).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
      await waitFor(() => expect(begun.map(segmentOf)).toEqual([5]));
    });

    it("is gone past where the lesson opens on it, and on the way from the task before", async () => {
      const opened = await renderWalk({ kept: 7, stopped: [3, 4] });
      await waitFor(() => expect(opened.begun.map(segmentOf)).toEqual([5]));
      cleanup();
      const { begun } = await renderWalk({
        open: { attemptId: "a7", segment: 4 },
        ended: [2, 3],
        stopped: [5],
        task: "",
      });
      await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
      tapOption(3);
      await userEvent.click(await screen.findByRole("button", { name: "Next" }));
      expect(await now("Recognize")).toBeVisible();
      expect(begun).toEqual([]);
    });

    it.each([{}, { unsaid: true } as const])(
      "is gone past where api says so only at its begin, %o",
      async (unsaid) => {
        const { begun } = await renderWalk({
          kept: 7,
          ended: [2],
          stoppedSince: { segments: [3, 4], ...unsaid },
        });
        await waitFor(() => expect(begun.map(segmentOf)).toEqual([3, 5]));
        expect(screen.queryByText("This task is closed")).toBeNull();
      },
    );

    it.each([{}, { unsaid: true } as const])(
      "says so over the work where a Check found its attempt closed elsewhere before, %o",
      async (unsaid) => {
        const { begun } = await renderWalk({
          open: { attemptId: "a7", segment: 4 },
          ended: [2, 3],
          task: "",
          closed: ["a7"],
          stoppedSince: { segments: [4], ...unsaid },
        });
        await waitFor(() => expect(canvas()?.paper?.options).toBeDefined());
        const sheet = canvas();
        tapOption(3);
        expect(
          await screen.findByText("It is not given any more. Let’s go on!", {
            selector: ".nt-card-verdict:not(.nt-card-room *) *",
          }),
        ).toBeVisible();
        expect(canvas()).toBe(sheet);
        expect(begun.map(segmentOf)).toEqual([4]);
        await userEvent.click(screen.getByRole("button", { name: "Next" }));
        await waitFor(() => expect(begun.map(segmentOf)).toEqual([4, 5]));
      },
    );

    it("says so where Try it again finds it stopped, and Next goes on", async () => {
      const { begun } = await renderWalk({
        open: { attemptId: "a7", segment: 4 },
        ended: [2, 3],
        closedAtRead: ["a7"],
        stoppedSince: { segments: [4] },
      });
      await userEvent.click(await screen.findByRole("button", { name: "Try it again" }));
      expect(await screen.findByText("It is not given any more. Let’s go on!")).toBeVisible();
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
      await waitFor(() => expect(begun.map(segmentOf)).toEqual([4, 5]));
    });

    it("leaves a task before it, still to do, to be done first", async () => {
      const { begun } = await renderWalk({
        kept: 8,
        ended: [2],
        stoppedSince: { segments: [4] },
      });
      await waitFor(() => expect(begun.map(segmentOf)).toEqual([4, 3]));
    });

    it("is not the task a refused lesson done takes the learner to", async () => {
      const { begun } = await renderWalk({
        ended: [2, 3, 5],
        stopped: [4],
        taskLeft: [2, 3],
        kept: 12,
      });
      await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
      const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
      await userEvent.click(choices.getByRole("button", { name: "I told my grown-up" }));
      await userEvent.click(await primary("Put it in the box"));
      await waitFor(() => expect(begun.map(segmentOf)).toEqual([5]));
    });

    it("is gone past where its stage is opened again from the pop-over", async () => {
      const { begun } = await renderWalk({ ended: [3, 4, 5], stopped: [2], kept: 12 });
      await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
      await stage("On your own");
      expect(await panel().findByText("This task is over")).toBeVisible();
      expect(begun).toEqual([]);
    });

    it("at the lesson's end leaves the lesson to be done, at once or by Next", async () => {
      const short = { ...SIGNS, segments: SIGNS.segments.slice(0, 3) };
      const met = await renderWalk({
        lesson: short,
        kept: 7,
        ended: [2],
        stoppedSince: { segments: [3] },
      });
      await waitFor(() => expect(met.asked).toContain("lesson done"));
      await waitFor(() => expect(met.endedRuns).toEqual(["r1"]));
      cleanup();
      const opened = await renderWalk({ lesson: short, ended: [2], stopped: [3] });
      await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
      expect(await panel().findByText("This task is closed")).toBeVisible();
      expect(opened.begun).toEqual([]);
      await userEvent.click(await primary("Next"));
      await waitFor(() => expect(opened.asked).toContain("lesson done"));
    });
  });

  it("opens at the task the run has open, which it takes without a begin", async () => {
    const { asked, begun } = await renderWalk({ open: { attemptId: "a7", segment: 4 } });
    await waitFor(() => expect(asked).toContain("attempt a7"));
    expect(begun).toEqual([]);
  });

  it("ends with the Box: a fork's words, then lesson done and the end, with no card between", async () => {
    const { asked, endedRuns } = await renderWalk({ ended: [2, 3, 4, 5], kept: 11 });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    // The Box sifts the cards by taps, as Key does: those under A to E, never the Bips over them.
    await waitFor(() => expect((canvas() as CanvasElement).tapMark).toBe("cross_out"));
    expect((canvas() as CanvasElement).tapOn).toEqual(["A", "B", "C", "D", "E"]);
    // The Box's marks are on the cards: on without the widget.
    await userEvent.click(await primary("Next"));
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    // The why has no words of its own: the question it is about stands, and what was to be done is gone.
    expect(panel().getByText(/Which one is a Bip\?$/)).toHaveClass("nt-hidden-label");
    expect(panel().queryByText(/tap away the others, one by one\.$/)).toBeNull();
    const putIn = await primary("Put it in the box");
    expect(putIn).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(choices.getByRole("button", { name: "It’s green, like a Bip" }));
    expect(panel().getByText("Bips come in every colour. What do all three have?")).toBeVisible();
    expect(putIn).toHaveAttribute("aria-disabled", "true");
    const reason = choices.getByRole("button", {
      name: "It has stripes and two eyes, like every Bip",
    });
    await userEvent.click(reason);
    expect(putIn).toHaveAttribute("aria-disabled", "false");
    // A choice picked is told by its green and its thick edge, not by the underline of a pressed button.
    expect(reason).toHaveAttribute("aria-pressed", "true");
    expect(getComputedStyle(reason).textDecorationLine).toBe("none");
    await userEvent.click(putIn);

    // Lesson done at once, with no screen of the technique's card, and the end over the whole
    // screen: no sheet, no tutor's panel, and neither Techniques nor For the grown-up.
    expect(await screen.findByRole("heading", { level: 2, name: "Lesson complete" })).toBeVisible();
    expect(screen.queryByText("New technique")).toBeNull();
    expect(asked).toContain("lesson done");
    expect(endedRuns).toEqual(["r1"]);
    expect(
      screen.getByRole("button", { name: "The stages of the lesson: now its end" }),
    ).toHaveTextContent("Lesson complete · 6 of 6");
    const end = within(document.querySelector<HTMLElement>(".nt-walk-end") as HTMLElement);
    expect(end.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Riddle",
      "Key",
      "Fork",
      "On your own",
      "Recognize",
      "Box",
    ]);
    expect(end.getByText("Tick them off")).toHaveAttribute("lang", "en");
    expect(end.getByText("In your box of techniques")).toBeVisible();
    expect(screen.queryByRole("complementary", { name: "Tutor" })).toBeNull();
    expect(document.querySelector("novatrail-canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "Techniques" })).toBeNull();
    expect(screen.queryByRole("button", { name: "For the grown-up" })).toBeNull();
    // The bar is dark glass, white on it; the stages' pop-over inside it keeps its dark words.
    const bar = screen.getByRole("button", { name: /^The stages of the lesson/ });
    await waitFor(() => expect(getComputedStyle(bar).color).toBe("rgb(100, 168, 255)"));
    await userEvent.click(bar);
    const stagesPop = await screen.findByRole("dialog", { name: "The stages of the lesson" });
    expect(getComputedStyle(stagesPop).color).toBe("rgb(29, 29, 31)");
    // The run is over: the stages are a list with no action, and the way again is the lesson's.
    const all = within(stagesPop).getByRole("list", {
      name: "The stages of the lesson, all passed",
    });
    expect(within(all).getAllByRole("listitem")).toHaveLength(6);
    expect(within(all).queryByRole("button")).toBeNull();
    expect(within(stagesPop).getByText(/^To go through a stage again/)).toBeVisible();
    // For the grown-up at their foot opens the card in their place, with the class and the memo.
    await userEvent.click(within(stagesPop).getByRole("button", { name: /^For the grown-up/ }));
    const card = await screen.findByRole("dialog", { name: "For the grown-up" });
    expect(within(card).getByRole("heading", { level: 2 })).toHaveFocus();
    expect(within(card).getByText("How to spot such a task")).toBeVisible();
    expect(
      within(card).getByRole("button", { name: "The memo: how to help with any task ›" }),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(bar).toHaveFocus();
    window.location.hash = "#/lesson";
    await userEvent.click(end.getByRole("button", { name: "Back to Home" }));
    expect(window.location.hash).toBe("#/home");
    window.location.hash = "";
  });

  it.each([
    ["short options side by side, each on one line", true],
    ["long options a line each", false],
  ] as const)("lays a fork's %s", async (_, short) => {
    await renderWalk({ ended: [2, 3, 4, 5], kept: 12, lesson: short ? SHORT : SIGNS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const group = await panel().findByRole("group", { name: /^Choose · / });
    const boxes = within(group)
      .getAllByRole("button")
      .map((button) => button.getBoundingClientRect());
    const rows = new Set(boxes.map((box) => Math.round(box.top))).size;
    if (short) {
      expect(rows).toBeLessThan(boxes.length);
      // No word of a short option breaks: each button is one line high, as the shortest is.
      const heights = new Set(boxes.map((box) => Math.round(box.height)));
      expect(heights.size).toBe(1);
    } else expect(rows).toBe(boxes.length);
  });

  /** The last fork of the lesson on signs, its options as given, the first right; told in `language`. */
  async function forkOf(texts: readonly string[], language: "en" | "ru" = "en") {
    const lesson: open.Lesson = structuredClone(SIGNS);
    const why = lesson.segments.at(-1)?.interactive?.walkthrough.steps.at(-1) as unknown as {
      fork: { options: { text: string; right?: boolean; reply: string }[] };
    };
    why.fork.options = texts.map((text, i) => ({
      text,
      right: i === 0,
      reply: "Look at the eyes.",
    }));
    const fixture = walkFixture({ ended: [2, 3, 4, 5], kept: 12, lesson });
    render(inLanguage(fixture.element, language));
    await fixture.ready;
    const group = await screen.findByRole("group", { name: /^(?:Choose|Выбор) · / });
    const buttons = within(group).getAllByRole("button");
    /** The options' places on the screen, a line of numbers for each line of theirs. */
    const lines = () => {
      const tops = [...new Set(buttons.map((button) => button.offsetTop))];
      return tops.map((top) => buttons.flatMap((one, i) => (one.offsetTop === top ? [i] : [])));
    };
    return { group, buttons, lines };
  }

  it.each([
    [
      "four short ones two by two",
      Array(4).fill("Anna is first"),
      [
        [0, 1],
        [2, 3],
      ],
    ],
    ["three that fit in one row", ["4", "5", "6"], [[0, 1, 2]]],
    [
      "four words two by two, and never three and one",
      Array(4).fill("the car wins"),
      [
        [0, 1],
        [2, 3],
      ],
    ],
    [
      "a long one on a line of its own, and two short beside each other",
      ["It starts at Ilya and ends at Maya", "by 60 km more", "by 60 km less"],
      [[0], [1, 2]],
    ],
    [
      "a short one alone over the whole line",
      ["by 60 km more", "It starts at Ilya and ends at Maya"],
      [[0], [1]],
    ],
  ])("lays a fork's options on a phone: %s", async (_, texts, expected) => {
    await page.viewport(390, 844);
    const { group, buttons, lines } = await forkOf(texts);
    expect(lines()).toEqual(expected);
    for (const line of expected) {
      const row = line.map((i) => buttons[i] as HTMLElement);
      // A line is filled from edge to edge, its options as wide as each other.
      const widths = row.map((button) => button.offsetWidth);
      if (row.length === 2) expect(Math.abs((widths[0] ?? 0) - (widths[1] ?? 0))).toBeLessThan(2);
      const filled = widths.reduce((sum, width) => sum + width, 6 * (row.length - 1));
      expect(Math.abs(filled - group.offsetWidth)).toBeLessThan(3);
    }
    for (const button of buttons) expect(button.offsetHeight).toBe(44);
  });

  it.each([
    [320, "100%"],
    [390, "200%"],
  ])("keeps short options within the panel %i wide with letters of %s", async (width, size) => {
    document.documentElement.style.fontSize = size;
    onTestFinished(() => {
      document.documentElement.style.fontSize = "";
    });
    await page.viewport(width, 844);
    const { group, buttons } = await forkOf(Array(4).fill("the car wins"));
    const over = document.querySelector(".nt-plaque-over") as HTMLElement;
    expect(over.scrollWidth).toBeLessThanOrEqual(over.clientWidth);
    for (const button of buttons) {
      expect(button.offsetLeft + button.offsetWidth).toBeLessThanOrEqual(
        group.offsetLeft + group.offsetWidth + 1,
      );
    }
  });

  it("begins three long options over the fold of a phone, 6 apart, under their number", async () => {
    await page.viewport(390, 844);
    const { buttons, lines } = await forkOf([
      "It starts at Ilya and ends at Maya",
      "It starts at Maya and ends at Ilya",
      "It starts and ends at the tree",
    ]);
    expect(lines()).toEqual([[0], [1], [2]]);
    expect(buttons.map((button) => button.offsetTop - (buttons[0]?.offsetTop ?? 0))).toEqual([
      0, 50, 100,
    ]);
    expect(screen.getByText("Choose · 3 options")).toBeVisible();
    const over = document.querySelector<HTMLElement>(".nt-plaque-over");
    const fold = () => over?.getBoundingClientRect().bottom ?? 0;
    await waitFor(() =>
      expect(fold() - (buttons[2]?.getBoundingClientRect().top ?? 0)).toBeGreaterThan(4),
    );
  });

  it.each([
    [2, "Выбор · 2 варианта"],
    [5, "Выбор · 5 вариантов"],
  ])("counts %i options in Russian", async (count, told) => {
    const { group } = await forkOf(Array(count).fill("5"), "ru");
    expect(group).toHaveAccessibleName(told);
  });

  it("keeps the step's role on the line of its bars however many steps the stage has", async () => {
    await page.viewport(390, 844);
    const lesson: open.Lesson = structuredClone(SIGNS);
    const walkthrough = lesson.segments[0]?.interactive?.walkthrough as unknown as {
      steps: open.WalkthroughStep[];
    };
    const first = walkthrough.steps.find(({ stage }) => stage === "key") as open.WalkthroughStep;
    walkthrough.steps = Array.from({ length: 9 }, () => structuredClone(first));
    await renderWalk({ lesson });
    const row = (await screen.findByText(/^Step 1 of 9$/)).parentElement as HTMLElement;
    const bars = row.querySelector<HTMLElement>(".nt-walk-step-bars");
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    const middles = Array.from(row.children, (child) => {
      const { top, bottom } = child.getBoundingClientRect();
      return Math.round((top + bottom) / 2);
    });
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(2);
    expect(bars?.childElementCount).toBe(9);
    for (const bar of bars?.children ?? []) {
      expect((bar as HTMLElement).offsetWidth).toBeGreaterThanOrEqual(6);
    }
  });

  it("says a fork's praise at the pick that ends it where every right option is to be picked", async () => {
    await renderWalk({ ended: [2, 3, 4, 5], kept: 12, lesson: SHORT });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    const putIn = await primary("Put it in the box");
    await userEvent.click(choices.getByRole("button", { name: "I told" }));
    expect(panel().getByText("That’s it — say the signs, one at a time.")).toBeVisible();
    expect(putIn).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(choices.getByRole("button", { name: "Two signs" }));
    expect(panel().getByText("Both ways say it.")).toBeVisible();
    expect(
      panel().queryByText("That’s it — stripes and two eyes, checked one at a time."),
    ).toBeNull();
    expect(putIn).toHaveAttribute("aria-disabled", "false");
  });

  // Each pick with the option whose move the widget then lays, none where it lays the step's own view.
  it.each([
    ["a wrong move, then the right words", PLAYED, [["Play it", 1], ["End it"]]],
    [
      "a wrong move, wrong words, the move again",
      PLAYED,
      [["Play it", 1], ["Say it"], ["Play it", 1]],
    ],
    [
      "wrong words, a wrong move, the right words",
      PLAYED,
      [["Say it"], ["Play it", 1], ["End it"]],
    ],
    ["of all, a right move, then the right words", PLAYED_ALL, [["Play it", 0], ["End it"]]],
    [
      "of all, right words, wrong words, the right move",
      PLAYED_ALL,
      [["End it"], ["Say it"], ["Play it", 0]],
    ],
  ] as const)("lays the scene of the option picked last alone: %s", async (_, lesson, picks) => {
    await renderWalk({ files: CARDS, lesson });
    await waitFor(() => expect(canvas()?.widgetView).toEqual({ step: 0 }));
    for (const [name, option] of picks) {
      await userEvent.click(await primary(name));
      const view = option === undefined ? { step: 0 } : { step: 0, option };
      await waitFor(() => expect(canvas()?.widgetView).toEqual(view));
    }
  });

  it("leaves no words of an option picked before under one that has none", async () => {
    const silent = structuredClone(PLAYED);
    const first = silent.segments[0]?.interactive?.walkthrough.steps[0] as unknown as {
      fork: { options: { feedback?: string }[] };
    };
    delete first.fork.options[2]?.feedback;
    await renderWalk({ files: CARDS, lesson: silent });
    await waitFor(() => expect(canvas()?.widgetView).toEqual({ step: 0 }));
    await userEvent.click(await primary("Play it"));
    expect(await panel().findByText("Played.")).toBeVisible();
    await userEvent.click(await primary("End it"));
    await waitFor(() => expect(canvas()?.widgetView).toEqual({ step: 0 }));
    expect(panel().queryByText("Played.")).toBeNull();
  });

  it("opens a fork's stage afresh on the step's own scene, with no option's move", async () => {
    await renderWalk({ files: CARDS, lesson: PLAYED });
    await waitFor(() => expect(canvas()?.widgetView).toEqual({ step: 0 }));
    await userEvent.click(await primary("Play it"));
    await waitFor(() => expect(canvas()?.widgetView).toEqual({ step: 0, option: 1 }));
    await stage("Riddle");
    await waitFor(() => expect(canvas()?.widgetView).toEqual({ step: 0 }));
    expect(await primary("Play it")).toHaveAttribute("aria-pressed", "false");
  });

  it("holds a number to its unit, and a ratio, in the lines, the options and a verdict", async () => {
    const lesson = structuredClone(TRAPS);
    const why = lesson.segments.at(-1)?.interactive?.walkthrough.steps.at(-1) as unknown as {
      lines: string[];
      fork: { options: { text: string; feedback: string }[] };
    };
    why.lines = ["Who went 8 km?"];
    for (const option of why.fork.options) {
      option.text = `${option.text} 7 : 6`;
      option.feedback = "It took 20 min.";
    }
    await renderWalk({ ended: [2, 3, 4, 5], kept: 12, lesson });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect((await panel().findByText("Who went 8 km?")).textContent).toBe("Who went 8\u00a0km?");
    const option = await panel().findByRole("button", { name: /^It’s green, like a Bip/ });
    expect(option.textContent).toBe("It’s green, like a Bip 7\u00a0:\u00a06");
    await userEvent.click(option);
    expect((await panel().findByText("It took 20 min.")).textContent).toBe("It took 20\u00a0min.");
  });

  it("holds a % to its number in a fork's option and in the words of a verdict", async () => {
    const lesson = structuredClone(TRAPS);
    const fork = lesson.segments.at(-1)?.interactive?.walkthrough.steps.at(-1)?.fork as unknown as {
      options: { text: string; feedback: string }[];
    };
    for (const option of fork.options) {
      option.text = `${option.text} 20 %`;
      option.feedback = "It is 10 % less.";
    }
    await renderWalk({ ended: [2, 3, 4, 5], kept: 12, lesson });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const option = await panel().findByRole("button", { name: /^It’s green, like a Bip/ });
    expect(option.textContent).toBe("It’s green, like a Bip 20\u00a0%");
    await userEvent.click(option);
    expect((await panel().findByText("It is 10 % less.")).textContent).toBe(
      "It is 10\u00a0% less.",
    );
  });

  it("names a trap on a step with no role by its chip alone, with no row of steps", async () => {
    // Fork's step of marks: the wrong mark's trap.
    await renderWalk({ kept: 5, lesson: TRAPS, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const marks = await judged({
      verdict: "not_yet",
      text: "D has stripes, not spots.",
      trap: false,
    });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().queryByText("Trap")).toBeNull();
    marks.mockReturnValue({
      verdict: "not_yet",
      text: "C has spots — but does it have two eyes? One sign is not enough.",
      trap: true,
    });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Trap")).toBeVisible();
    expect(panel().queryByText(/^Step \d of \d$/)).toBeNull();
    expect(document.querySelector(".nt-walk-step-bars")).toBeNull();
    marks.mockReturnValue({ verdict: "right" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(panel().queryByText("Trap")).toBeNull();
  });

  it("lights the chip at a fork's option that is a trap, and the pick still counts for nothing", async () => {
    await renderWalk({ ended: [2, 3, 4, 5], kept: 12, lesson: TRAPS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    const putIn = await primary("Put it in the box");
    await userEvent.click(choices.getByRole("button", { name: "It has stripes, so it’s a Bip" }));
    expect(await panel().findByText("Trap")).toBeVisible();
    expect(
      panel().getByText("The purple not-Bip has stripes too. What else do Bips have?"),
    ).toBeVisible();
    expect(document.querySelector(".nt-walk-step-bars")).toBeNull();
    expect(putIn).toHaveAttribute("aria-disabled", "true");
    // Another wrong option is no trap, and the right one puts the chip out.
    await userEvent.click(choices.getByRole("button", { name: "It’s green, like a Bip" }));
    await waitFor(() => expect(panel().queryByText("Trap")).toBeNull());
    await userEvent.click(choices.getByRole("button", { name: "It has stripes, so it’s a Bip" }));
    expect(await panel().findByText("Trap")).toBeVisible();
    await userEvent.click(
      choices.getByRole("button", { name: "It has stripes and two eyes, like every Bip" }),
    );
    await waitFor(() => expect(panel().queryByText("Trap")).toBeNull());
    expect(putIn).toHaveAttribute("aria-disabled", "false");
  });

  it("lights the chip at Check on a wrong state that is a trap, and not while the sheet is empty", async () => {
    await renderWalk({ kept: 1, lesson: STATE_TRAP, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    // The state the view laid is a trap's entry: its words, and no trap, as nothing is a mistake yet.
    told([], "walkthrough");
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("The sheet is empty")).toBeVisible();
    expect(panel().getByText("Start with A: has it horns?")).toBeVisible();
    expect(panel().getByText("Notice")).toBeVisible();
    told(["B"], "learner", { version: 2 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().getByText("B alone? A has horns too.")).toBeVisible();
    expect(panel().getByText("Trap")).toBeVisible();
    expect(panel().queryByText("Notice")).toBeNull();
    // A move takes the verdict, and its trap, off until Check.
    told(["A", "B"], "learner", { version: 3 });
    await waitFor(() => expect(panel().queryByText("Trap")).toBeNull());
    expect(panel().getByText("Notice")).toBeVisible();
  });

  it("ends as any lesson where api ended the run otherwise than passed", async () => {
    const { asked, endedRuns } = await renderWalk({
      ended: [2, 3, 4, 5],
      kept: 12,
      over: RunEndReason.ABANDONED,
    });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    await userEvent.click(choices.getByRole("button", { name: "I told my grown-up" }));
    await userEvent.click(await primary("Put it in the box"));
    expect(await screen.findByText("The lesson wasn't opened for 30 days")).toBeVisible();
    expect(asked).toContain("lesson done");
    expect(endedRuns).toEqual(["r1"]);
    expect(screen.queryByRole("heading", { level: 2, name: "Lesson complete" })).toBeNull();
  });

  it("takes the learner to a task not ended where lesson done is refused", async () => {
    const { asked, begun } = await renderWalk({
      ended: [2, 3, 4, 5],
      taskLeft: [2, 3, 5],
      kept: 12,
    });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    await userEvent.click(choices.getByRole("button", { name: "I told my grown-up" }));
    await userEvent.click(await primary("Put it in the box"));
    // Task 3 of the stage, the segment 4, is still to do: its attempt begins.
    await waitFor(() => expect(asked).toContain("lesson done"));
    await waitFor(() =>
      expect(begun.at(-1)?.start.value).toEqual(expect.objectContaining({ segment: 4 })),
    );
  });

  it("reads the run again where lesson done is refused naming no task, and says so where none is left", async () => {
    const { asked } = await renderWalk({ ended: [2, 3, 4, 5], unsaid: true, kept: 12 });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    await userEvent.click(choices.getByRole("button", { name: "I told my grown-up" }));
    const before = asked.filter((each) => each === "run r1").length;
    await userEvent.click(await primary("Put it in the box"));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(asked.filter((each) => each === "run r1").length).toBe(before + 1);
    expect(screen.queryByRole("heading", { level: 2, name: "Lesson complete" })).toBeNull();
  });

  it.each(["gone", "down"] as const)(
    "ends as any lesson where the run read again after a refusal is %s, else says it failed",
    async (reread) => {
      await renderWalk({ ended: [2, 3, 4, 5], unsaid: true, reread, kept: 12 });
      await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
      const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
      await userEvent.click(choices.getByRole("button", { name: "I told my grown-up" }));
      await userEvent.click(await primary("Put it in the box"));
      if (reread === "gone") {
        expect(await screen.findByText("The lesson wasn't opened for 30 days")).toBeVisible();
      } else expect(await screen.findByRole("alert")).toBeVisible();
    },
  );

  it("ends with no box where the package's catalogs cannot be read", async () => {
    await renderWalk({ ended: [2, 3, 4, 5], noCatalogs: true, kept: 12 });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    const choices = within(await panel().findByRole("group", { name: /^Choose · / }));
    await userEvent.click(choices.getByRole("button", { name: "I told my grown-up" }));
    await userEvent.click(await primary("Put it in the box"));
    expect(await screen.findByRole("heading", { level: 2, name: "Lesson complete" })).toBeVisible();
    expect(screen.queryByText("In your box of techniques")).toBeNull();
    expect(screen.queryByRole("button", { name: "Techniques" })).toBeNull();
  });

  it("waits where the widget cannot yet judge", async () => {
    await renderWalk({ kept: 1 });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.paper?.source).toBe("lesson"));
    canvas()?.dispatchEvent(new CustomEvent("historychange", { detail: { events: [] } }));
    const element = canvas() as CanvasElement;
    const marks = vi.spyOn(element, "checkMarks").mockImplementation(() => {
      throw new Error("not ready");
    });
    await userEvent.click(await primary("Check"));
    expect(marks).toHaveBeenCalled();
    expect(panel().queryByText("Not yet")).toBeNull();
    expect(panel().queryByText("Correct")).toBeNull();
    await stage("Riddle");
    await stage("Key");
    await waitFor(() => expect(Array.isArray(canvas()?.history)).toBe(true));
  });
  it("answers a press off the words of a step of words with its line and the frame, till a stroke or Check", async () => {
    await renderWalk({ kept: 1 });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect((canvas() as CanvasElement).wordStep).toBe(true));
    const element = canvas() as CanvasElement;
    expect(element.statementFramed).toBe(false);
    element.dispatchEvent(new CustomEvent("offwords", { detail: null }));
    expect(await panel().findByText("Off the words")).toBeVisible();
    expect(
      panel().getByText(
        "Mark a word of the question with the pen: underline, circle or cross it out.",
      ),
    ).not.toHaveAttribute("lang");
    await waitFor(() => expect(element.statementFramed).toBe(true));
    // No verdict and no mistake: the step still waits on Check, its chip no trap.
    expect(panel().queryByText("Not yet")).toBeNull();
    expect(panel().queryByText("Trap")).toBeNull();
    // A stroke takes the line and the frame away; a mark of a tap does not.
    element.dispatchEvent(tapped(true));
    expect(panel().getByText("Off the words")).toBeVisible();
    element.dispatchEvent(written());
    await waitFor(() => expect(panel().queryByText("Off the words")).toBeNull());
    expect(element.statementFramed).toBe(false);
    // Check takes them away too, its verdict in their place, and so does one the sheet cannot judge.
    element.dispatchEvent(new CustomEvent("offwords", { detail: null }));
    await waitFor(() => expect(element.statementFramed).toBe(true));
    const marks = vi.spyOn(element, "checkMarks").mockImplementation(() => {
      throw new Error("not ready");
    });
    await userEvent.click(await primary("Check"));
    await waitFor(() => expect(element.statementFramed).toBe(false));
    expect(panel().queryByText("Off the words")).toBeNull();
    marks.mockReturnValue({
      verdict: "not_yet",
      text: "Read again what it says about the hat.",
      trap: true,
    });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().getByText("Trap")).toBeVisible();
    // A press off the words then takes the place of the verdict and of its trap.
    element.dispatchEvent(new CustomEvent("offwords", { detail: null }));
    expect(await panel().findByText("Off the words")).toBeVisible();
    expect(panel().queryByText("Not yet")).toBeNull();
    expect(panel().queryByText("Trap")).toBeNull();
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(element.statementFramed).toBe(false);
    // Once right, a press off the words changes nothing.
    marks.mockReturnValue({ verdict: "right" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    element.dispatchEvent(new CustomEvent("offwords", { detail: null }));
    expect(panel().queryByText("Off the words")).toBeNull();
    expect(element.statementFramed).toBe(false);
    // Step 2 sifts by taps: no step of words.
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    await waitFor(() => expect(element.wordStep).toBe(false));
  });

  it("judges a single choice at the tap that rings a part, with no Check", async () => {
    await renderWalk({ kept: 1, lesson: PICK });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect((canvas() as CanvasElement).tapPick).toBe(true));
    const element = canvas() as CanvasElement;
    expect(element.tapMark).toBe("loop");
    expect(element.tapJoined).toBe(false);
    expect(panel().queryByRole("button", { name: "Check" })).toBeNull();
    expect(await primary("Next step")).toBeDisabled();
    const marks = await judged({
      verdict: "not_yet",
      text: "Read again what it says about the hat.",
      trap: true,
    });
    // A ring taken off alone judges nothing.
    element.dispatchEvent(tapped(false));
    expect(marks).not.toHaveBeenCalled();
    element.dispatchEvent(tapped(true));
    expect(marks).toHaveBeenCalledExactlyOnceWith(
      PICK.segments[0]?.interactive?.walkthrough.steps[1]?.marks,
    );
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().getByText("Trap")).toBeVisible();
    expect(await primary("Next step")).toBeDisabled();
    marks.mockReturnValue({ verdict: "right" });
    element.dispatchEvent(tapped(true));
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(await primary("Next step")).toBeEnabled();
    expect(panel().queryByRole("button", { name: "Check" })).toBeNull();
  });

  it("gives a single choice Check where the sheet could not judge its tap yet", async () => {
    await renderWalk({ kept: 1, lesson: PICK });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.paper?.source).toBe("lesson"));
    const element = canvas() as CanvasElement;
    const marks = vi.spyOn(element, "checkMarks").mockImplementation(() => {
      throw new Error("not ready");
    });
    element.dispatchEvent(tapped(true));
    expect(marks).toHaveBeenCalledOnce();
    marks.mockReturnValue({ verdict: "right" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(panel().queryByRole("button", { name: "Check" })).toBeNull();
  });

  it("gives the canvas the first paper together with the widget, for the element to fit the two at once", async () => {
    const element = customElements.get("novatrail-canvas")?.prototype as unknown as {
      paper: unknown;
    };
    const { set } = Object.getOwnPropertyDescriptor(element, "paper") as PropertyDescriptor;
    const hosted: boolean[] = [];
    const given = vi.spyOn(element, "paper", "set").mockImplementation(function (
      this: CanvasElement,
      paper: unknown,
    ) {
      set?.call(this, paper);
      // Once the properties of the same change are all given.
      if (paper !== undefined) queueMicrotask(() => hosted.push(this.widget !== undefined));
    });
    onTestFinished(() => given.mockRestore());
    await renderWalk({ files: CARDS });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    expect(hosted[0]).toBe(true);
  });

  it("tells the canvas who takes the pointers and the manifest before it gives the widget, whose init says them", async () => {
    const element = customElements.get("novatrail-canvas")?.prototype as unknown as {
      widgetActive: boolean;
      widget: unknown;
      manifest: unknown;
    };
    const active = vi.spyOn(element, "widgetActive", "set");
    const given = vi.spyOn(element, "widget", "set");
    const manifest = vi.spyOn(element, "manifest", "set");
    try {
      await renderWalk({ kept: 1, lesson: STATE, files: CARDS });
      await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
      const waits = active.mock.calls.findIndex(([value]) => value === true);
      const comes = given.mock.calls.findIndex(([value]) => value !== undefined);
      expect(waits).toBeGreaterThanOrEqual(0);
      expect(comes).toBeGreaterThanOrEqual(0);
      expect(active.mock.invocationCallOrder[waits]).toBeLessThan(
        given.mock.invocationCallOrder[comes] as number,
      );
      // The manifest, whose explanation language is the lesson's text language, comes first too:
      // a widget lays its own words in it.
      const named = manifest.mock.calls.findIndex(([value]) => value !== undefined);
      expect(manifest.mock.calls[named]?.[0]).toMatchObject({ languages: { explanation: "en" } });
      expect(manifest.mock.invocationCallOrder[named]).toBeLessThan(
        given.mock.invocationCallOrder[comes] as number,
      );
    } finally {
      active.mockRestore();
      given.mockRestore();
      manifest.mockRestore();
    }
  });

  it("judges a state at Check, the sheet empty while it is the one the step's view laid", async () => {
    await renderWalk({ kept: 1, lesson: STATE, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    // The segment's first step: the widget told no state yet, nothing of the learner's, and the
    // step's words for the state its view laid are unknown with it: its instruction says them.
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("The sheet is empty")).toBeVisible();
    expect(panel().getByText("Tap each creature with horns.")).toHaveAttribute("lang", "en");
    // A move takes the verdict off, and is judged only at Check.
    told(["A"], "learner", { version: 1 });
    await waitFor(() => expect(panel().queryByText("The sheet is empty")).toBeNull());
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().getByText("Choose every creature with horns.")).toBeVisible();
    // Undone: the state the view laid, in the step's own words for it, and no mistake.
    told([], "learner", { version: 2, rewind: "undo" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("The sheet is empty")).toBeVisible();
    expect(panel().getByText("Start with A: has it horns?")).toBeVisible();
    expect(panel().getByText("Notice")).toBeVisible();
    // A card chosen and let go again by taps is the view's state too.
    told(["A"], "learner", { version: 3 });
    told([], "learner", { version: 4 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("The sheet is empty")).toBeVisible();
    told(["A", "B"], "learner", { version: 5 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(await primary("Next step")).toHaveAttribute("aria-disabled", "false");
    // A move after Correct: Check again.
    told(["B"], "learner", { version: 6 });
    expect(await primary("Check")).toHaveAttribute("aria-disabled", "false");
    expect(panel().queryByText("Correct")).toBeNull();
  });

  it("takes another state the step has as right, and lays the next step by its own view", async () => {
    const lesson = structuredClone(STATE);
    const notice = lesson.segments[0]?.interactive?.walkthrough.steps[1] as {
      state: open.ExpectedState;
    };
    notice.state = { ...notice.state, also_right: [{ chosen: ["A", "C"] }] };
    await renderWalk({ kept: 1, lesson, files: CARDS });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    told(["C"], "learner", { version: 1 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    told(["A", "C"], "learner", { version: 2 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    await userEvent.click(await primary("Next step"));
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(2));
    // The step's texts speak of the lesson's own way, so nothing the learner laid comes with it.
    expect(canvas()?.widget?.resume).toBeUndefined();
  });

  it("says the words for the state the view laid once the widget told it, app's own where a step has none", async () => {
    const plain: open.Lesson = structuredClone(STATE);
    Reflect.deleteProperty(
      plain.segments[0]?.interactive?.walkthrough.steps[1] ?? {},
      "instruction",
    );
    await renderWalk({ kept: 1, lesson: plain, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("The sheet is empty")).toBeVisible();
    expect(
      panel().getByText("First change the picture by taps, as the step asks."),
    ).not.toHaveAttribute("lang");
    told([], "walkthrough");
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Start with A: has it horns?")).toBeVisible();
  });

  it("takes a hint's showing off the widget once its step is right, not before", async () => {
    await renderWalk({ kept: 1, lesson: STATE, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    const shown = vi
      .spyOn(canvas() as CanvasElement, "showHint")
      .mockResolvedValue({ outcome: "done", version: 1 });
    await userEvent.click(await primary("Hint"));
    expect(shown).toHaveBeenLastCalledWith({ handle: "highlight", arguments: { parts: ["A"] } });
    told(["A"], "learner", { version: 1 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(shown).not.toHaveBeenCalledWith(CLEAR);
    told(["A", "B"], "learner", { version: 2 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    await waitFor(() => expect(shown).toHaveBeenLastCalledWith(CLEAR));
  });

  it("takes a guess's hint off the widget as the guess is left, or its stage opened afresh", async () => {
    await renderWalk({ files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    const shown = vi
      .spyOn(canvas() as CanvasElement, "showHint")
      .mockResolvedValue({ outcome: "done", version: 1 });
    await userEvent.click(await primary("Hint"));
    await stage("Riddle");
    expect(shown).toHaveBeenLastCalledWith(CLEAR);
    shown.mockClear();
    await userEvent.click(await primary("Hint"));
    told(["c"]);
    expect(await panel().findByText("Kept")).toBeVisible();
    expect(shown).not.toHaveBeenCalledWith(CLEAR);
    await userEvent.click(await primary("Next"));
    expect(shown).toHaveBeenLastCalledWith(CLEAR);
  });

  it("keeps the Riddle's guess in the words of its option, a card by its ID", async () => {
    await renderWalk({ lesson: BASKET, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    told(["a"]);
    expect(await panel().findByText(/^You chose Basket A\./)).toBeVisible();
    told(["C"], "learner", { version: 2 });
    expect(await panel().findByText(/^You chose C\./)).toBeVisible();
    told(["unsure"], "learner", { version: 3 });
    expect(await panel().findByText(/^Not sure yet\? That’s fine/)).toBeVisible();
  });

  it("offers 'Not sure yet' on a Riddle whose scene has none, a guess of nothing", async () => {
    await renderWalk({ files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    const unsure = await panel().findByRole("button", { name: "Not sure yet" });
    expect(panel().getByRole("group", { name: "Or" })).toContainElement(unsure);
    expect(unsure).toHaveAttribute("aria-pressed", "false");
    expect(await primary("Next")).toBeDisabled();
    // Hint leads to a guess, and goes once one is made.
    expect(await primary("Hint")).toBeVisible();
    told(["C"]);
    expect(await panel().findByText(/^You chose C\./)).toBeVisible();
    expect(panel().queryByRole("button", { name: "Hint" })).toBeNull();
    await userEvent.click(unsure);
    expect(await panel().findByText(/^Not sure yet\? That’s fine/)).toBeVisible();
    expect(unsure).toHaveAttribute("aria-pressed", "true");
    expect(unsure).toHaveAttribute("data-tone", "neutral");
    expect(await primary("Next")).toBeEnabled();
    // The card still shown let go: nothing was chosen, and "Not sure yet" stands.
    told([], "learner", { version: 2, move: { choose: "C" } });
    expect(panel().getByText(/^Not sure yet\? That’s fine/)).toBeVisible();
    // A card chosen is the guess now.
    told(["B"], "learner", { version: 3, move: { choose: "B" } });
    expect(await panel().findByText(/^You chose B\./)).toBeVisible();
    expect(unsure).toHaveAttribute("aria-pressed", "false");
    // Pressed twice, it stays pressed, as a fork's choice does.
    await userEvent.click(unsure);
    await userEvent.click(unsure);
    expect(unsure).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    expect(panel().queryByRole("button", { name: "Not sure yet" })).toBeNull();
  });

  it("on a phone shows what each guess is told, where the choices under it were scrolled to", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    const over = document.querySelector(".nt-plaque-over") as HTMLElement;
    over.style.setProperty("max-block-size", "60px");
    const unsure = await panel().findByRole("button", { name: "Not sure yet" });
    const down = () => {
      over.scrollTop = 1000;
      expect(over.scrollTop).toBeGreaterThan(0);
    };
    told(["C"]);
    expect(await panel().findByText(/^You chose C\./)).toBeVisible();
    down();
    unsure.click();
    expect(await panel().findByText(/^Not sure yet\? That’s fine/)).toBeVisible();
    expect(over.scrollTop).toBe(0);
    down();
    told(["B"], "learner", { version: 2, move: { choose: "B" } });
    expect(await panel().findByText(/^You chose B\./)).toBeVisible();
    expect(over.scrollTop).toBe(0);
  });

  it("leaves its 'Not sure yet' out where the Riddle's scene offers its own", async () => {
    await renderWalk({ lesson: BASKET, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    expect(await primary("Next")).toBeDisabled();
    expect(panel().queryByRole("button", { name: "Not sure yet" })).toBeNull();
    told(["unsure"]);
    expect(await panel().findByText(/^Not sure yet\? That’s fine/)).toBeVisible();
    expect(await primary("Next")).toBeEnabled();
  });

  it("keeps a guess of a number card by its digits, and lets the learner on", async () => {
    await renderWalk({ lesson: BASKET, files: CARDS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    await waitFor(() => expect(canvas()?.widgetActive).toBe(true));
    expect(await primary("Next")).toBeDisabled();
    canvas()?.dispatchEvent(
      new CustomEvent("widgetstate", {
        detail: { version: 1, state: { filled: {}, chosen: 7 }, event: { by: "learner" } },
      }),
    );
    expect(await panel().findByText(/^You chose 7\./)).toBeVisible();
    expect(await primary("Next")).toBeEnabled();
  });

  it("lets go Recognize's verdict, and its trap, where the card tapped is let go", async () => {
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5], lesson: TRAPS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    expect(panel().queryByRole("button", { name: "Check" })).toBeNull();
    told([], "walkthrough");
    told(["th0"]);
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().getByText("Trap")).toBeVisible();
    told([]);
    await waitFor(() => expect(panel().queryByText("Not yet")).toBeNull());
    expect(panel().queryByText("The sheet is empty")).toBeNull();
    expect(panel().queryByText("Trap")).toBeNull();
  });

  it("opens a stage from the pop-over afresh, with none of its marks of the way before", async () => {
    await renderWalk({ kept: 1 });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.paper?.source).toBe("lesson"));
    const element = canvas() as CanvasElement;
    const marks = await judged({ verdict: "right" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    marks.mockRestore();
    const before: readonly HistoryEvent[] = [{ kind: "erase", t: 1, ids: [] }];
    const read = vi.spyOn(element, "history", "get").mockReturnValue(before);
    element.dispatchEvent(tapped(true));
    read.mockRestore();
    const given = vi.spyOn(element, "history", "set");
    await stage("Riddle");
    await stage("Key");
    await waitFor(() => expect(given).toHaveBeenLastCalledWith([]));
    expect(given).not.toHaveBeenCalledWith(before);
    // Its steps lose their verdicts with their marks: the first asks for its Check again.
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    expect(await primary("Check")).toBeVisible();
    expect(panel().queryByText("Correct")).toBeNull();
  });
});

/** The change of the history by a stroke written on the tracing paper. */
function written() {
  const events: readonly HistoryEvent[] = [
    {
      kind: "write",
      t: 1,
      on: "tracing",
      stroke: { id: 1, kind: "pen", points: [{ x: 1, y: 1, t: 1, p: 0.5 }] },
    },
  ];
  return new CustomEvent("historychange", { detail: { events } });
}

/** The change of the history by a tap that puts a ring on a part, or takes it off. */
function tapped(on: boolean) {
  const events: readonly HistoryEvent[] = [
    { kind: "mark", t: 1, place: "horns", mark: "loop", on },
  ];
  return new CustomEvent("historychange", { detail: { events } });
}

/** The lesson on signs, its step Notice a single choice of the two words by a ring. */
const PICK: open.Lesson = structuredClone(SIGNS);
{
  const notice = PICK.segments[0]?.interactive?.walkthrough.steps[1] as { marks?: unknown };
  notice.marks = {
    tap: "loop",
    pick: "one",
    tap_on: ["horns", "no-hat"],
    places: [{ place: "no-hat", mark: "loop" }],
    wrong: [
      { place: "horns", mark: "loop", text: "Read again what it says about the hat.", trap: true },
    ],
    otherwise: "Ring the word about the hat.",
  };
}

/** The Box with its choice twice, the first in place of its marks. */
const TWO_WHYS: open.Lesson = structuredClone(SIGNS);
{
  const steps = TWO_WHYS.segments.at(-1)?.interactive?.walkthrough.steps as unknown as unknown[];
  steps[steps.length - 2] = structuredClone(steps.at(-1));
}

/**
 * The lesson on signs, the options of its Box's why short words, as a fork's counts are, every
 * right one to be picked, and the step's praise.
 */
const SHORT: open.Lesson = structuredClone(SIGNS);
{
  const why = SHORT.segments.at(-1)?.interactive?.walkthrough.steps.at(-1) as unknown as {
    praise?: string;
    fork: { pick?: string; options: { text: string }[] };
  };
  why.praise = "Both ways say it.";
  why.fork.pick = "all";
  why.fork.options.forEach((option, i) => {
    option.text = ["Green", "Two signs", "Stripes", "I told"][i] ?? option.text;
  });
}

/** The call that takes what a hint showed off the widget. */
const CLEAR = { handle: "clear", arguments: {} };

/**
 * The files of the kind `cards` in the package's device part: its bundle pinned, `highlight` and
 * `clear` handles that show.
 */
const CARDS = {
  "widgets/cards.bundle.json": JSON.stringify({
    kind: "cards",
    kind_version: "1.4",
    protocol: "1.5",
    digest: `sha256:${"4".repeat(64)}`,
    script: `sha256-${"A".repeat(43)}=`,
    style: `sha256-${"B".repeat(43)}=`,
  }),
  "widgets/cards.handles.json": JSON.stringify({
    handles: [
      { name: "highlight", class: "show" },
      { name: "clear", class: "show" },
    ],
  }),
};

/** The lesson on signs, its Riddle's scene with options that are no card: a basket, and its own "Not sure yet". */
const BASKET: open.Lesson = structuredClone(SIGNS);
{
  const riddle = BASKET.segments[0]?.interactive?.scenes.riddle?.scene as { options?: unknown };
  riddle.options = [
    { id: "a", label: "Basket A" },
    { id: "unsure", label: "Not sure yet" },
  ];
}

/**
 * The lesson on signs, its step Notice one that expects the widget's state: A and B chosen, its hint
 * a highlight of A.
 */
const STATE: open.Lesson = structuredClone(SIGNS);
{
  const notice = STATE.segments[0]?.interactive?.walkthrough.steps[1] as {
    marks?: unknown;
    state?: unknown;
    hint?: unknown;
    instruction?: string;
  };
  Reflect.deleteProperty(notice, "marks");
  notice.hint = { handle: "highlight", arguments: { parts: ["A"] } };
  notice.instruction = "Tap each creature with horns.";
  notice.state = {
    state: { chosen: ["A", "B"] },
    wrong: [{ state: { chosen: [] }, text: "Start with A: has it horns?" }],
    otherwise: "Choose every creature with horns.",
  };
}

/** That lesson, the second step of its Key one of words, which needs no widget. */
const WORDS_NEXT: open.Lesson = structuredClone(STATE);
{
  const steps = WORDS_NEXT.segments[0]?.interactive?.walkthrough.steps as unknown as unknown[];
  steps[2] = structuredClone(SIGNS.segments[0]?.interactive?.walkthrough.steps[1]);
}

/** That lesson, its Key from the second step on over another segment, of a widget of another kind. */
const TWO_KINDS: open.Lesson = structuredClone(STATE);
{
  const [first, ...rest] = TWO_KINDS.segments;
  const second = structuredClone(first);
  const steps = (segment: typeof first) => segment?.interactive?.walkthrough.steps as unknown[];
  steps(first).splice(2);
  steps(second).splice(0, 2);
  Object.assign(second?.interactive as object, { kind: "scales" });
  Object.assign(TWO_KINDS, { segments: [first, second, ...rest] });
}

/** The files of both kinds. */
const TWO_FILES = {
  ...CARDS,
  "widgets/scales.bundle.json": CARDS["widgets/cards.bundle.json"].replace('"cards"', '"scales"'),
  "widgets/scales.handles.json": CARDS["widgets/cards.handles.json"],
};

/** The lesson on signs, the second step of its Key one that expects the widget's state. */
const STATE_NEXT: open.Lesson = structuredClone(SIGNS);
{
  const next = STATE_NEXT.segments[0]?.interactive?.walkthrough.steps[2] as {
    marks?: unknown;
    state?: unknown;
  };
  Reflect.deleteProperty(next, "marks");
  next.state = { state: { chosen: ["A", "B"] }, otherwise: "Choose every creature with horns." };
}

/** The lesson on signs, its first step a fork of an option that only speaks and one that plays its move. */
const PLAYED: open.Lesson = structuredClone(SIGNS);
{
  const first = PLAYED.segments[0]?.interactive?.walkthrough.steps[0] as { fork?: unknown };
  first.fork = {
    options: [
      { text: "Say it", feedback: "Said." },
      { text: "Play it", feedback: "Played.", move: { choose: "A" } },
      { text: "End it", feedback: "Ended.", right: true },
    ],
  };
}

/** The lesson on signs, its first step a fork of two right options and a wrong one, all to be picked. */
const PLAYED_ALL: open.Lesson = structuredClone(SIGNS);
{
  const first = PLAYED_ALL.segments[0]?.interactive?.walkthrough.steps[0] as { fork?: unknown };
  first.fork = {
    pick: "all",
    options: [
      { text: "Play it", feedback: "Played.", move: { choose: "A" }, right: true },
      { text: "Say it", feedback: "Said." },
      { text: "End it", feedback: "Ended.", right: true },
    ],
  };
}

/** The lesson on signs, its Riddle's cards beads, which have no name, and its Key begun by a move. */
const BEADS: open.Lesson = structuredClone(STATE);
{
  const first = BEADS.segments[0]?.interactive as unknown as {
    kind: string;
    scenes: { riddle: { scene: unknown } };
    walkthrough: { steps: { view: { moves: unknown[] } }[] };
  };
  first.kind = "line";
  first.scenes.riddle.scene = { line: { things: { blue: { bead: "blue" } } } };
  first.walkthrough.steps[1]?.view.moves.push({ choose: "A" });
}

/** The lesson on signs, a step of its Key waiting on a state whose wrong ones are traps. */
const STATE_TRAP: open.Lesson = structuredClone(STATE);
{
  const notice = STATE_TRAP.segments[0]?.interactive?.walkthrough.steps[1] as {
    state: open.ExpectedState;
  };
  notice.state = {
    ...notice.state,
    wrong: [
      { state: { chosen: [] }, text: "Start with A: has it horns?", trap: true },
      { state: { chosen: ["B"] }, text: "B alone? A has horns too.", trap: true },
    ],
  };
}

/** The lesson on signs, a wrong reason of its Box and a wrong card of Recognize traps, as its Fork's card C is. */
const TRAPS: open.Lesson = structuredClone(SIGNS);
{
  const why = TRAPS.segments.at(-1)?.interactive?.walkthrough.steps.at(-1) as unknown as {
    fork: { options: { trap?: boolean }[] };
  };
  const stripes = why.fork.options[2];
  if (stripes !== undefined) stripes.trap = true;
  const recognize = TRAPS.segments
    .flatMap((segment) => segment.interactive?.walkthrough.steps ?? [])
    .find((step) => step.stage === "recognize")?.state?.wrong?.[0] as
    | { trap?: boolean }
    | undefined;
  if (recognize !== undefined) recognize.trap = true;
}

/**
 * The widget told the player a state, as the learner left it, as the host set it, or as the step's
 * view laid it.
 */
function told(
  chosen: readonly string[],
  by: "learner" | "host" | "walkthrough" = "learner",
  {
    version = 1,
    rewind,
    move,
  }: {
    readonly version?: number;
    readonly rewind?: "undo" | "reset";
    readonly move?: unknown;
  } = {},
) {
  const event =
    rewind === undefined ? { by, ...(move === undefined ? {} : { move }) } : { by, rewind };
  canvas()?.dispatchEvent(
    new CustomEvent("widgetstate", { detail: { version, state: { chosen }, event } }),
  );
}

describe("a lesson that goes by stages, with its widget's files", () => {
  it("lays the cards of a task of the stage of practice, seeded by its attempt where api drew none", async () => {
    const { asked } = await renderWalk({
      open: { attemptId: "a7", segment: 4 },
      task: "",
      files: CARDS,
    });
    await waitFor(() => expect(asked).toContain("attempt a7"));
    await waitFor(() => expect(canvas()?.widget?.seed).toMatch(/^\d+$/));
    expect(canvas()?.widget?.src).toContain("/device/widgets/cards.html");
  });

  it("seeds the cards of a task of the stage of practice by api's seed", async () => {
    await renderWalk({ open: { attemptId: "a7", segment: 4 }, task: "42", files: CARDS });
    await waitFor(() => expect(canvas()?.widget?.seed).toBe("42"));
  });

  it("opens a task of practice on a widget that takes the pointers as the learner left it", async () => {
    const taskView: open.Task = {
      ...SIGNS_TASK,
      items: [{ answer_slots: [{ binding: "widget" }] }],
    };
    const open = { attemptId: "a7", segment: 4 };
    const { device } = await renderWalk({ open, task: "42", taskView, files: CARDS });
    await waitFor(() => expect(canvas()?.widget?.seed).toBe("42"));
    expect(canvas()?.widgetActive).toBe(true);
    expect(canvas()?.widget?.resume).toBeUndefined();
    told(["B"], "learner", { version: 3 });
    cleanup();
    await renderWalk({ open, task: "42", taskView, files: CARDS, device });
    await waitFor(() =>
      expect(canvas()?.widget?.resume).toEqual({ state: { chosen: ["B"] }, version: 3 }),
    );
  });

  it("gives what was left on a widget to no other instance of the task, and lays the same by its seed", async () => {
    const taskView: open.Task = {
      ...SIGNS_TASK,
      items: [{ answer_slots: [{ binding: "widget" }] }],
    };
    const open = { attemptId: "a7", segment: 4 };
    const { device } = await renderWalk({ open, task: "42", taskView, files: CARDS });
    await waitFor(() => expect(canvas()?.widget?.seed).toBe("42"));
    told(["B"]);
    cleanup();
    await renderWalk({ open, task: "43", taskView, files: CARDS, device });
    await waitFor(() => expect(canvas()?.widget?.resume).toBeDefined());
    expect(canvas()?.widget?.seed).toBe("42");
    cleanup();
    const other = structuredClone(taskView);
    (
      other.widget as unknown as { scene: { groups: { cards: unknown[] }[] } }
    ).scene.groups[0]?.cards.pop();
    await renderWalk({ open, task: "43", taskView: other, files: CARDS, device });
    await waitFor(() => expect(canvas()?.widget?.seed).toBe("43"));
    expect(canvas()?.widget?.resume).toBeUndefined();
  });

  it("gives a widget the sheet takes the pointers of nothing to go on from", async () => {
    const open = { attemptId: "a7", segment: 4 };
    const { device } = await renderWalk({ open, task: "42", files: CARDS });
    await waitFor(() => expect(canvas()?.widget?.seed).toBe("42"));
    told(["B"]);
    cleanup();
    await renderWalk({ open, task: "42", files: CARDS, device });
    await waitFor(() => expect(canvas()?.widget?.seed).toBe("42"));
    expect(canvas()?.widget?.resume).toBeUndefined();
  });

  it("lays a task of the stage of practice without its cards where their files do not load", async () => {
    const { asked } = await renderWalk({ open: { attemptId: "a7", segment: 4 }, task: "42" });
    await waitFor(() => expect(asked).toContain("attempt a7"));
    await waitFor(() => expect(canvas()?.paper).toBeDefined());
    expect(canvas()?.widget).toBeUndefined();
  });

  it("keeps a new statement in sight on an iPad, and brings the panel into sight at the next step on it", async () => {
    await renderWalk({ files: CARDS, lesson: STATE_NEXT });
    // "Not sure yet" makes the plaque wide, and the column beside it narrow: a panel taller still.
    const taller = await tallPanel("side", 1.1);
    // The first stop: the statement is new, and stays under the bar.
    await opensInSight();
    taller.remove();
    await tallPanel();

    // Key brings another statement: a sheet left scrolled comes back to it.
    told(["c"]);
    part(".viewport").scrollTop = 200;
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await tallPanel();
    await opensInSight();
    // Its marks are on the words: its verdict leaves them in sight.
    const marks = await judged({ verdict: "right" });
    await waitFor(async () =>
      expect(await primary("Check")).toHaveAttribute("aria-disabled", "false"),
    );
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    await frames();
    expect(underBar()).toBeLessThanOrEqual(1);
    marks.mockRestore();
    // The next step waits on the panel, on the statement read: both stand whole in sight.
    part(".viewport").scrollTop = 200;
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    await waitFor(() => {
      expect(foot(".widget-panel")).toBeLessThanOrEqual(834 - 11);
      expect(underBar()).toBeLessThanOrEqual(1);
    });
  });

  it("beside the column, brings the panel into sight at an answer, its height unchanged, once an act", async () => {
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5] });
    await tallPanel();
    await opensInSight();
    const height = part(".widget-panel").offsetHeight;
    told(["th0"]);
    expect(await panel().findByText("Not yet")).toBeVisible();
    await waitFor(() => expect(offFoot()).toBeLessThanOrEqual(1));
    expect(part(".widget-panel").offsetHeight).toBe(height);
    // Scrolled back to the statement, the sheet stays there, till another act is answered.
    await frames();
    part(".viewport").scrollTop = 0;
    await frames();
    expect(part(".viewport").scrollTop).toBe(0);
    told(["th1"]);
    expect(await panel().findByText("Correct")).toBeVisible();
    await waitFor(() => expect(offFoot()).toBeLessThanOrEqual(1));
  });

  it("leaves the sheet at an answer whose panel is in sight", async () => {
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5] });
    const tall = await tallPanel();
    const viewport = part(".viewport");
    told(["th0"]);
    expect(await panel().findByText("Not yet")).toBeVisible();
    await waitFor(() => expect(offFoot()).toBeLessThanOrEqual(1));
    await frames();
    // A panel in sight, with room under it.
    tall.textContent = ".widget-panel { block-size: auto !important; aspect-ratio: 3 / 1 }";
    await frames();
    viewport.scrollTop = 10;
    await frames();
    expect(foot(".widget-panel")).toBeLessThan(834 - 12);
    told(["th1"]);
    expect(await panel().findByText("Correct")).toBeVisible();
    await frames();
    // The card, shorter now, has the learner's zoom again, and lies where they left it, to a pixel.
    expect(canvas()?.zoom).toBe(1);
    expect(Math.abs(viewport.scrollTop - 10)).toBeLessThanOrEqual(1);
  });

  it("brings the panel into sight at a fork's choice that plays its scene, and at no other", async () => {
    await renderWalk({ files: CARDS, lesson: PLAYED });
    const tall = await tallPanel("side", 1.1);
    // The learner has moved the paper, its panel grows, and they scroll its foot out of sight.
    const element = canvas() as CanvasElement;
    if (element.tracing !== undefined) element.tracing = { ...element.tracing };
    dispatchEvent(new PointerEvent("pointerdown"));
    // 700 high on the screen: the element scales the panel from the width it first had, small where
    // the frames came late, and one taller than the room under the bar would end below the window
    // however far it is brought.
    await frames();
    await waitFor(() => {
      const { width, height } = part(".widget-panel").getBoundingClientRect();
      const by = width / part(".widget-panel").offsetWidth;
      tall.textContent = `.widget-panel { block-size: ${700 / by}px !important }`;
      expect(Math.abs(height - 700)).toBeLessThanOrEqual(1);
    });
    await frames();
    part(".viewport").scrollTop = 0;
    await frames();
    expect(foot(".widget-panel")).toBeGreaterThan(834);
    const at = part(".viewport").scrollTop;
    await userEvent.click(await primary("Say it"));
    expect(await panel().findByText("Said.")).toBeVisible();
    await frames();
    expect(part(".viewport").scrollTop).toBe(at);
    await userEvent.click(await primary("Play it"));
    expect(await panel().findByText("Played.")).toBeVisible();
    await waitFor(() => expect(offFoot()).toBeLessThanOrEqual(1));
    await frames();
    // The learner scrolls as the scene played again is answered: the sheet stays theirs.
    const play = await primary("Play it");
    const press = () => {
      play.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      play.click();
    };
    press();
    part(".viewport").scrollTop = 5;
    await frames();
    expect(Math.abs(part(".viewport").scrollTop - 5)).toBeLessThan(1);
    // A scroll right before the act, told of only after it, is none since: the panel comes.
    part(".viewport").scrollTop = 0;
    press();
    await waitFor(() => expect(offFoot()).toBeLessThanOrEqual(1));
  });

  it("on a phone, opens a new stage at its statement, and leaves room to scroll the panel clear of a verdict", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS });
    await tallPanel("middle");
    // The Riddle left the sheet scrolled: Key opens at the top of its own statement.
    told(["c"]);
    part(".viewport").scrollTop = 200;
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await tallPanel("middle");
    await opensInSight();
    // A verdict grows the plaque over the panel's foot: the sheet scrolls until it is clear.
    const marks = await judged({ verdict: "not_yet", text: "Mark that word too.", trap: false });
    await waitFor(async () =>
      expect(await primary("Check")).toHaveAttribute("aria-disabled", "false"),
    );
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    await frames();
    const plaque = screen.getByRole("complementary", { name: "Tutor" });
    part(".viewport").scrollTop += Math.max(0, foot(".widget-panel") - plaque.offsetTop);
    await frames();
    expect(foot(".widget-panel")).toBeLessThanOrEqual(plaque.offsetTop + 1);
    marks.mockRestore();
  });

  it("on a phone, clears the panel as a verdict on a tap on the widget grows the plaque", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5] });
    await tallPanel("middle");
    const before = top(".tracing-cover");
    expect(before).toBeGreaterThanOrEqual(top(".rail") - 1);
    told(["th0"]);
    expect(await panel().findByText("Not yet")).toBeVisible();
    const plaque = screen.getByRole("complementary", { name: "Tutor" });
    await waitFor(() => expect(top(".tracing-cover")).toBeLessThan(before));
    await frames();
    // Its foot clears the plaque, or, taller than the room, its top is at the rail's.
    expect(
      foot(".widget-panel") <= plaque.offsetTop - 11 ||
        Math.abs(top(".widget-panel") - top(".rail")) <= 1,
    ).toBe(true);
  });

  it("on a phone, stands the whole card over a verdict's plaque, drawn back, and gives the next step the learner's zoom", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, lesson: STATE });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    const plaque = screen.getByRole("complementary", { name: "Tutor" });
    // The panel ends right over the plaque of the step, before its verdict.
    await panelToPlaque(plaque);
    const bar = document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0;
    const wholly = () => {
      expect(top(".tracing-cover")).toBeGreaterThanOrEqual(Math.floor(bar) + 11);
      expect(foot(".widget-panel")).toBeLessThanOrEqual(plaque.offsetTop - 11);
    };
    const element = canvas() as CanvasElement;
    told(["A"]);
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    await waitFor(wholly);
    await frames();
    const drawn = element.zoom;
    expect(drawn).toBeLessThan(1);
    expect(drawn).toBeGreaterThanOrEqual(0.85);
    // The next tap takes the verdict off, and the sheet stays still under the finger.
    told(["A", "B"]);
    await waitFor(() => expect(panel().queryByText("Not yet")).toBeNull());
    await frames();
    expect(element.zoom).toBe(drawn);
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    await waitFor(wholly);
    await frames();
    const last = element.zoom;
    // The next step's card has the learner's own zoom, and takes it once: the one before stands as it
    // stood till then.
    const zooms: (number | undefined)[] = [];
    let watching = true;
    const watch = () => {
      if (zooms.at(-1) !== element.zoom) zooms.push(element.zoom);
      if (watching) setTimeout(watch);
    };
    watch();
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    // A tap too many on the button, before the card is laid: it is laid all the same.
    dispatchEvent(new PointerEvent("pointerdown"));
    await waitFor(() => expect(element.zoom).toBe(1));
    await frames();
    watching = false;
    expect(zooms).toEqual([last, 1]);
    await waitFor(() => expect(underBar()).toBeLessThanOrEqual(40));
    expect(top(".tracing-cover")).toBeGreaterThanOrEqual(Math.floor(bar));
  });

  it("gives the stage after a card drawn back a sheet of its own, its paper laid as on any new one", async () => {
    await page.viewport(390, 844);
    const laid = async (drawn: boolean) => {
      await renderWalk({ files: CARDS, lesson: STATE });
      await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
      const riddle = canvas();
      if (drawn) await tallPanel("middle");
      expect((riddle?.zoom ?? 1) < 1).toBe(drawn);
      told(["c"]);
      await userEvent.click(await primary("Next"));
      expect(await panel().findByText("Step 1 of 4")).toBeVisible();
      await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
      await waitFor(() => expect(foot(".widget-panel")).toBeGreaterThan(0));
      await frames();
      expect(canvas() === riddle).toBe(!drawn);
      const { left, width } = part(".tracing-cover").getBoundingClientRect();
      const stood = [canvas()?.zoom, Math.round(left), Math.round(width)];
      cleanup();
      return stood;
    };
    expect(await laid(true)).toEqual(await laid(false));
  });

  /** A mark of the learner's on the paper of the step, given to its element and told as it tells one. */
  const ring = (
    mark: HistoryEvent = { kind: "mark", t: 40, place: "horns", mark: "loop", on: true },
  ) => {
    const element = canvas() as CanvasElement;
    element.history = [...element.history, mark];
    element.dispatchEvent(new CustomEvent("historychange", { detail: { events: [mark] } }));
    return element.history;
  };

  it("goes on from a card drawn back to a stage marked before, its marks and the learner's tools kept", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    const marks = ring();
    await stage("Riddle");
    await tallPanel("middle");
    const riddle = canvas() as CanvasElement;
    expect(riddle.zoom).toBeLessThan(1);
    const pens = changePens(riddle);
    riddle.tool = "eraser";
    riddle.grid = "lines";
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    const key = canvas() as CanvasElement;
    expect(key).not.toBe(riddle);
    expect(key.history).toEqual(marks);
    expect([key.pens, key.tool, key.grid]).toEqual([pens, "eraser", "lines"]);
  });

  it("shows a step passed before with its widget as the learner left it, once an earlier stage is gone through again", async () => {
    await renderWalk({ files: CARDS, lesson: STATE });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
    expect(canvas()?.widget?.resume).toBeUndefined();
    told([], "walkthrough", { version: 2 });
    told(["A"], "learner", { version: 3 });
    told(["A", "B"], "learner", { version: 4 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();

    await stage("Riddle");
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    // The stage opened has none of the learner's moves of the way before.
    expect(canvas()?.widget?.resume).toBeUndefined();
    const riddle = canvas();
    told([], "walkthrough", { version: 5 });
    told(["c"], "learner", { version: 6 });
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    expect(await panel().findByText("Correct")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
    const key = canvas();
    // The widget reads the state as it loads: the step has a sheet of its own.
    expect(key).not.toBe(riddle);
    expect(key?.widget?.resume).toEqual({
      state: { chosen: ["A", "B"] },
      version: 4,
      view: { step: 1 },
    });

    // A step with none of the learner's moves is laid by its view, the widget kept running.
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(2));
    expect(canvas()).toBe(key);
  });

  it("goes on with moves not checked yet where an earlier stage was opened meanwhile, and judges them", async () => {
    await renderWalk({ files: CARDS, lesson: STATE });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
    told(["A", "B"], "learner", { version: 2 });
    await stage("Riddle");
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    told(["c"], "learner", { version: 4 });
    await userEvent.click(await primary("Next"));
    await waitFor(() =>
      expect(canvas()?.widget?.resume).toMatchObject({ state: { chosen: ["A", "B"] } }),
    );
    expect(panel().queryByText("Correct")).toBeNull();
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
  });

  it("lays a stage's first step anew where the stage is opened over the moves made on it", async () => {
    await renderWalk({ files: CARDS, lesson: STATE });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
    told(["A", "B"], "learner", { version: 2 });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    const moved = canvas();
    await stage("Key");
    // The widget that runs would keep the moves on the same view: another comes, with none.
    await waitFor(() => expect(canvas()).not.toBe(moved));
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
    expect(canvas()?.widget?.resume).toBeUndefined();
    expect(panel().queryByText("Correct")).toBeNull();
    const laid = canvas();
    await stage("Key");
    expect(await primary("Check")).toBeVisible();
    expect(canvas()).toBe(laid);
  });

  it("knows the state a step begins on after one whose widget went on from what was left", async () => {
    // Step 2 waits on a state too, and its view lays the very state step 1 ends on.
    const lesson = structuredClone(STATE);
    const steps = lesson.segments[0]?.interactive?.walkthrough.steps as unknown as {
      marks?: unknown;
      state?: unknown;
    }[];
    const second = steps[2] as { marks?: unknown; state?: unknown };
    Reflect.deleteProperty(second, "marks");
    second.state = {
      state: { chosen: ["C"] },
      wrong: [{ state: { chosen: ["A", "B"] }, text: "Now the one with no horns." }],
      otherwise: "Look at C.",
    };
    await renderWalk({ files: CARDS, lesson });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    told(["c"]);
    await userEvent.click(await primary("Next"));
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
    told(["A", "B"], "learner", { version: 2 });
    await userEvent.click(await primary("Check"));
    await stage("Riddle");
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
    told(["c"], "learner", { version: 4 });
    await userEvent.click(await primary("Next"));
    await waitFor(() => expect(canvas()?.widget?.resume).toBeDefined());
    await userEvent.click(await primary("Next step"));
    await waitFor(() => expect(canvas()?.widgetView?.step).toBe(2));
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Now the one with no horns.")).toBeVisible();
    expect(panel().queryByText("Not yet")).toBeNull();
  });

  describe("the card of a new sheet, or of another widget", () => {
    /** The widget's status told by hand, and the longest wait for its size ended by hand. */
    const byHand = () => {
      let status = "loading";
      const waits: (() => void)[] = [];
      const element = customElements.get("novatrail-canvas")?.prototype as CanvasElement;
      const told = vi
        .spyOn(element, "widgetStatus", "get")
        .mockImplementation(() => status as never);
      onTestFinished(() => told.mockRestore());
      const clock = vi.mocked(window.setTimeout);
      const kept = clock.getMockImplementation() as (act: () => void, ms?: number) => number;
      clock.mockImplementation(((act: () => void, ms?: number) =>
        ms === UNSEEN_WITHIN ? waits.push(act) : kept(act, ms)) as typeof setTimeout);
      return {
        says: (now: string) => {
          status = now;
        },
        late: () => waits.at(-1)?.(),
      };
    };
    const unseen = () => canvas()?.hasAttribute("paper-hidden");

    it("stays out of sight till the widget has said its size, and a step of the same widget never goes", async () => {
      await page.viewport(390, 844);
      const widget = byHand();
      await renderWalk({ files: CARDS, lesson: STATE });
      await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
      await frames();
      expect(unseen()).toBe(true);
      widget.says("ready");
      await waitFor(() => expect(unseen()).toBe(false));

      await tallPanel("middle");
      const riddle = canvas();
      told(["c"]);
      widget.says("loading");
      await userEvent.click(await primary("Next"));
      await waitFor(() => expect(canvas()?.widgetView?.step).toBe(1));
      expect(canvas()).not.toBe(riddle);
      await frames();
      expect(unseen()).toBe(true);
      // The panel takes its size in the frames after the widget says it, and is laid by it unseen.
      const tall = await tallPanel("middle", 2);
      expect(unseen()).toBe(true);
      widget.says("ready");
      await waitFor(() => expect(unseen()).toBe(false));
      const zoom = canvas()?.zoom;
      expect(zoom).toBeLessThan(1);
      await frames();
      expect(canvas()?.zoom).toBe(zoom);
      tall.remove();

      const seen: unknown[] = [];
      const watch = new MutationObserver(() => seen.push(unseen()));
      watch.observe(canvas() as Element, { attributeFilter: ["paper-hidden"] });
      told(["A", "B"]);
      await userEvent.click(await primary("Check"));
      await userEvent.click(await primary("Next step"));
      expect(await panel().findByText("Step 2 of 4")).toBeVisible();
      await waitFor(() => expect(canvas()?.widgetView?.step).toBe(2));
      await frames();
      watch.disconnect();
      expect(seen).toEqual([]);
    });

    it.each([
      [820, 1180],
      [1180, 820],
      [390, 844],
    ])(
      "has its skeleton in its place till the first stands, however late its widget's kind: %i × %i",
      async (width, height) => {
        await page.viewport(width, height);
        let read = () => {};
        const late = new Promise<void>((resolve) => {
          read = resolve;
        });
        const { text } = DeviceFiles.prototype;
        const files = vi.spyOn(DeviceFiles.prototype, "text").mockImplementation(async function (
          this: DeviceFiles,
          ...asked
        ) {
          if (asked[1].startsWith("widgets/")) await late;
          return text.apply(this, asked);
        });
        onTestFinished(() => files.mockRestore());
        const widget = byHand();
        await renderWalk({ files: CARDS, lesson: STATE });
        const awaited = () => document.querySelector(".nt-walk-card");
        await waitFor(() => expect(awaited()).toBeVisible());
        expect(awaited()).toHaveAttribute("aria-busy", "true");
        await frames();
        expect(canvas()?.paper).toBeUndefined();
        const box = awaited()?.getBoundingClientRect() as DOMRect;
        // The kind has come, and the card is laid out of sight: no blank between the two.
        read();
        await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
        await frames();
        expect(unseen()).toBe(true);
        expect(awaited()).toBeVisible();
        widget.says("ready");
        await waitFor(() => expect(unseen()).toBe(false));
        await waitFor(() => expect(awaited()).toBeNull());
        const card = part(".tracing-cover").getBoundingClientRect();
        const off = (side: "left" | "top" | "right") => Math.abs(card[side] - box[side]);
        expect(off("top")).toBeLessThanOrEqual(8);
        expect(off("right")).toBeLessThanOrEqual(8);
        // In a wide window the card is as wide as its height leaves it, which the engine's text sets.
        expect(off("left")).toBeLessThanOrEqual(width > height ? 32 : 8);
      },
    );

    it("comes in sight with the widget still loading once it has waited its longest", async () => {
      const widget = byHand();
      await renderWalk({ files: CARDS, lesson: STATE });
      await waitFor(() => expect(canvas()?.widgetView?.step).toBe(0));
      await frames();
      expect(unseen()).toBe(true);
      widget.late();
      expect(unseen()).toBe(false);
      // Said later, the size hides nothing again.
      widget.says("ready");
      await frames();
      expect(unseen()).toBe(false);
    });

    it("goes out of sight as another widget comes to the same sheet", async () => {
      const widget = byHand();
      widget.says("ready");
      await renderWalk({ files: TWO_FILES, kept: 1, lesson: TWO_KINDS });
      await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
      await waitFor(() => expect(unseen()).toBe(false));
      const sheet = canvas();
      told(["A", "B"]);
      await userEvent.click(await primary("Check"));
      widget.says("loading");
      await userEvent.click(await primary("Next step"));
      await waitFor(() => expect(canvas()?.widget?.src).toContain("scales"));
      expect(canvas()).toBe(sheet);
      expect(unseen()).toBe(true);
      await frames();
      expect(unseen()).toBe(true);
      // The skeleton is the first card's alone.
      expect(document.querySelector(".nt-walk-card")).toBeNull();
      widget.says("ready");
      await waitFor(() => expect(unseen()).toBe(false));
    });

    it("shows a step whose picture could not be drawn at once", async () => {
      await page.viewport(390, 844);
      const widget = byHand();
      widget.says("ready");
      await renderWalk({ files: CARDS, lesson: STATE });
      await tallPanel("middle");
      const riddle = canvas();
      told(["c"]);
      widget.says("loading");
      const undrawn = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:,");
      onTestFinished(() => undrawn.mockRestore());
      await userEvent.click(await primary("Next"));
      await waitFor(() => expect(canvas()).not.toBe(riddle));
      await waitFor(() => expect(unseen()).toBe(false));
    });
  });

  it("gives a sheet of its own with its paper on it at once, and loads its widget there alone", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, lesson: STATE });
    await tallPanel("middle");
    const riddle = canvas() as CanvasElement;
    told(["c"]);
    const bare: boolean[] = [];
    const views: unknown[] = [];
    const seen = new MutationObserver(() => {
      const element = canvas();
      if (element !== null && element !== riddle) bare.push(element.paper === undefined);
    });
    seen.observe(document.querySelector(".nt-task-work") as HTMLElement, { childList: true });
    const hosted = vi.spyOn(riddle, "widget", "set").mockImplementation((widget) => {
      views.push(widget);
    });
    await userEvent.click(await primary("Next"));
    await waitFor(() => expect(canvas()).not.toBe(riddle));
    seen.disconnect();
    hosted.mockRestore();
    expect(bare).toEqual([false]);
    expect(views.filter((widget) => widget !== undefined)).toEqual([]);
  });

  it("keeps the marks of a step drawn back where its widget fails and the next step has it again", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, kept: 1, lesson: WORDS_NEXT });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await tallPanel("middle");
    expect(canvas()?.zoom).toBeLessThan(1);
    const marks = ring();
    canvas()?.dispatchEvent(new CustomEvent("widgetfail", { detail: { reason: "timeout" } }));
    expect(await panel().findByText(/^The cards didn’t load/)).toBeVisible();
    expect(canvas()?.widget).toBeUndefined();
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widget).toBeDefined());
    await frames();
    expect(canvas()?.history.slice(0, marks.length)).toEqual(marks);
  });

  it.each([
    ["", false],
    [", from a card drawn back too", true],
  ])(
    "keeps the sheet with its strokes while the next widget's kind is read, then gives the paper and the widget at once%s",
    async (_, back) => {
      if (back) await page.viewport(390, 844);
      let read = () => {};
      const late = new Promise<void>((resolve) => {
        read = resolve;
      });
      const { text } = DeviceFiles.prototype;
      const files = vi.spyOn(DeviceFiles.prototype, "text").mockImplementation(async function (
        this: DeviceFiles,
        ...asked
      ) {
        if (asked[1].includes("scales")) await late;
        return text.apply(this, asked);
      });
      onTestFinished(() => files.mockRestore());
      await renderWalk({ files: TWO_FILES, kept: 1, lesson: TWO_KINDS });
      await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
      expect(await panel().findByText("Step 1 of 4")).toBeVisible();
      await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
      if (back) {
        await tallPanel("middle", 2);
        expect(canvas()?.zoom).toBeLessThan(1);
      }
      const points = [0, 1, 2].map((i) => ({ x: 300 + i * 20, y: 300, t: i, p: 0.5 }));
      const marks = ring({
        kind: "write",
        t: 41,
        on: "tracing",
        stroke: { id: 1, kind: "pen", points },
      });
      const stood = canvas();
      const paper = stood?.paper;
      told(["A", "B"]);
      await userEvent.click(await primary("Check"));
      await userEvent.click(await primary("Next step"));
      expect(await panel().findByText("Step 2 of 4")).toBeVisible();
      await frames();
      expect(canvas()).toBe(stood);
      expect(canvas()?.paper).toBe(paper);
      expect(canvas()?.widget).toBeUndefined();
      expect(canvas()?.history.slice(0, marks.length)).toEqual(marks);
      // A touch meanwhile, and an answer to nothing: the sheet is still the step's before.
      dispatchEvent(new Event("pointerdown"));
      dispatchEvent(new Event("resize"));
      await frames();

      // What each frame shows once the kind has come: never the one without the other.
      const shown = new Set<string>();
      let looks = true;
      const look = () => {
        const now = canvas();
        shown.add(`${now?.paper === paper ? "old" : "new"} ${now?.widget !== undefined}`);
        if (looks) requestAnimationFrame(look);
      };
      look();
      read();
      await waitFor(() => expect(canvas()?.widget?.src).toContain("scales"));
      await frames();
      looks = false;
      expect([...shown]).toEqual(["old false", "new true"]);
      expect(canvas() === stood).toBe(!back);
      expect(canvas()?.history.slice(0, marks.length)).toEqual(marks);
    },
  );

  it("keeps the picture that stood where the next step's could not be drawn, after a card drawn back too", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, lesson: STATE });
    await tallPanel("middle");
    const stood = canvas()?.paper?.statement;
    told(["c"]);
    const undrawn = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:,");
    onTestFinished(() => undrawn.mockRestore());
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    await frames();
    expect(stood).toBeDefined();
    expect(canvas()?.paper?.statement).toBe(stood);
  });

  it("on a phone, gives the bar of tools back to the learner who zooms a step drawn back", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, lesson: STATE });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await panelToPlaque(screen.getByRole("complementary", { name: "Tutor" }));
    // So wide that it reaches under the card.
    part(".tools").style.paddingRight = "60px";
    told(["A"]);
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    const element = canvas() as CanvasElement;
    await waitFor(() => expect(element).toHaveAttribute("tools-hidden"));
    expect(element.zoom).toBeLessThan(1);
    element.zoom = 1.25;
    await waitFor(() => expect(element).not.toHaveAttribute("tools-hidden"));
    await frames();
    expect(element).not.toHaveAttribute("tools-hidden");
    // The zoom is the page's: the next test starts at the fit.
    element.zoom = 1;
  });

  it("opens each step at the top of its statement where its card fits, read before or not", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, lesson: STATE });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(part(".tracing-cover").offsetWidth).toBeGreaterThan(0));
    await tallPanel("middle", 0.3);
    // The learner has moved the paper, or written on it: the element lays it anew no more.
    const element = canvas() as CanvasElement;
    if (element.tracing !== undefined) element.tracing = { ...element.tracing };
    told(["A", "B"]);
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    await frames();
    part(".viewport").scrollTop = 200;
    await frames();
    expect(underBar()).toBeGreaterThan(1);
    await userEvent.click(await primary("Next step"));
    expect(await panel().findByText("Step 2 of 4")).toBeVisible();
    await waitFor(() => expect(top(".tracing-cover")).toBeGreaterThanOrEqual(top(".rail") - 1));
  });

  it("tells the sheet the letters of every step, by which its least leaves the instruction at 9 px", async () => {
    for (const setup of [{ files: CARDS }, { ended: [2, 3, 4, 5], kept: 11, lesson: TWO_WHYS }]) {
      await renderWalk(setup);
      await waitFor(() => expect(canvas()?.paper?.source).toBe("lesson"));
      const told = canvas()?.style.getPropertyValue(PAPER_LETTERS);
      expect(told).toBe(String(stepLetters(statementWidth())));
      // The canvas lays no letters it is told of under 12: the instruction's are 30 to the statement's 44.
      const least = (12 / Number(told)) * statementLetters(statementWidth());
      expect((least * 30) / 44).toBeCloseTo(9, 1);
      cleanup();
    }
  });

  it("on a phone holds a tall answer over the row, reads it from its beginning, and keeps the card whole over it", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5] });
    await tallPanel("middle", 1.2);
    const plaque = screen.getByRole("complementary", { name: "Tutor" });
    const over = plaque.querySelector(".nt-plaque-over") as HTMLElement;
    // Answers far longer than the room over the row.
    const long = document.createElement("style");
    long.textContent = ".nt-walk-verdict { min-block-size: 500px }";
    document.head.append(long);
    onTestFinished(() => long.remove());
    told(["th0"]);
    expect(await panel().findByText("Not yet")).toBeVisible();
    await waitFor(() => expect(over.hasAttribute("data-more")).toBe(true));
    await frames();
    expect(over.scrollTop).toBe(0);
    expect(over.clientHeight).toBeGreaterThanOrEqual(147);
    expect(over.clientHeight).toBeLessThan(400);
    expect(top(".tracing-cover")).toBeGreaterThanOrEqual(
      (document.querySelector(".nt-top")?.getBoundingClientRect().bottom ?? 0) - 1,
    );
    expect(part(".widget-panel").getBoundingClientRect().bottom).toBeLessThanOrEqual(
      plaque.offsetTop - 11,
    );
    // Read to its end, it goes on no further, and the sheet has not moved.
    const stood = stands();
    over.scrollTop = 1000;
    await waitFor(() => expect(over.hasAttribute("data-more")).toBe(false));
    await frames();
    expect(stands()).toBe(stood);
    // Another answer is read from its beginning.
    told(["th1"]);
    await waitFor(() => expect(over.scrollTop).toBe(0));
  });

  it("on a phone shows no frame of a tall answer at its full height before it is held over the row", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5] });
    await tallPanel("middle", 1.2);
    const plaque = screen.getByRole("complementary", { name: "Tutor" });
    const long = document.createElement("style");
    long.textContent = ".nt-walk-verdict { min-block-size: 500px }";
    document.head.append(long);
    onTestFinished(() => long.remove());
    // Its first rounds are over, and nothing asks for another.
    await waitFor(() => expect(canvas()).not.toHaveAttribute("paper-hidden"));
    await frames();
    for (const option of ["th0", "th1"]) {
      const shown: number[] = [];
      let looks = true;
      // After the frame's own work, as the browser paints it.
      const look = () => {
        shown.push(plaque.offsetHeight);
        if (looks) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      told([option]);
      expect(await panel().findByText("Not yet")).toBeVisible();
      await frames();
      looks = false;
      expect(Math.max(...shown)).toBeLessThanOrEqual(plaque.offsetHeight + 1);
    }
  });

  it("says how a tap goes round ✓, ✗ and none at Check with nothing done, where the step marks so", async () => {
    const lesson = structuredClone(SIGNS);
    const steps = lesson.segments[0]?.interactive?.walkthrough.steps as unknown as unknown[];
    steps[1] = structuredClone(steps[4]);
    await renderWalk({ files: CARDS, lesson });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["c"]);
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.tapMark).toBe("tick"));
    const marks = await judged({ verdict: "empty" });
    await waitFor(async () =>
      expect(await primary("Check")).toHaveAttribute("aria-disabled", "false"),
    );
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText(/one tap puts ✓ on a part, a second makes it ✗/)).toBeVisible();
    marks.mockRestore();
  });

  it.each([
    ["on a phone", 390, 844, false],
    ["on an iPad", 1194, 834, true],
  ] as const)(
    "%s, says Hint's question in the place of the step's words, or under them",
    async (_, width, height, both) => {
      await page.viewport(width, height);
      await renderWalk({ files: CARDS });
      const lines =
        "These are Bips, and these are not. Which of the five is a Bip? Just try — there is no score for this one.";
      expect(await screen.findByText(lines)).toBeVisible();
      const plaque = screen.getByRole("complementary", { name: "Tutor" });
      // The button of a guess of nothing comes with the widget, and stays.
      expect(await primary("Not sure yet")).toBeVisible();
      const tall = plaque.offsetHeight;
      await userEvent.click(await primary("Hint"));
      const asked = SIGNS.segments[0]?.interactive?.walkthrough.steps[0]?.leading_question ?? "";
      expect(panel().getByText(asked)).toBeVisible();
      expect(panel().queryAllByText(lines)).toHaveLength(both ? 1 : 0);
      if (!both) expect(plaque.offsetHeight).toBeLessThanOrEqual(tall + 21);
    },
  );

  it("on a phone gives a verdict the place of the step's words, and keeps a question asked in them alone", async () => {
    await page.viewport(390, 844);
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5], kept: 11 });
    const plaque = await screen.findByRole("complementary", { name: "Tutor" });
    const lines = plaque.querySelector(".nt-bubble")?.textContent ?? "no words";
    expect(panel().getByText(lines)).toBeVisible();
    const marks = await judged({ verdict: "not_yet", text: "Look.", trap: false });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(panel().queryByText(lines)).toBeNull();
    marks.mockReturnValue({ verdict: "right" });
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(panel().queryByText(lines)).toBeNull();
    marks.mockRestore();
    // Why, a step with no instruction on its paper: its words stay under a wrong option's.
    await userEvent.click(await primary("Next"));
    const reasons = await panel().findByRole("group", { name: /^Choose · / });
    const why = plaque.querySelector(".nt-bubble")?.textContent ?? "no words";
    const [wrong, right] = [false, true].map((held) => {
      const steps = SIGNS.segments.flatMap((each) => each.interactive?.walkthrough.steps ?? []);
      return steps.at(-1)?.fork?.options.find((each) => (each.right === true) === held)?.text ?? "";
    });
    await userEvent.click(within(reasons).getByRole("button", { name: wrong ?? "" }));
    expect(panel().getByText(why)).toBeVisible();
    await userEvent.click(within(reasons).getByRole("button", { name: right ?? "" }));
    expect(panel().queryByText(why)).toBeNull();
  });

  /** The Box on signs with its question on its last step, and none on the first. */
  const ASKED_LAST: open.Lesson = structuredClone(SIGNS);
  {
    const box = (ASKED_LAST.segments.at(-1)?.interactive?.walkthrough.steps ?? []) as unknown as {
      statement?: unknown;
    }[];
    const [first, last] = [box.at(-2), box.at(-1)];
    if (first === undefined || last === undefined) throw new Error("the Box has two steps");
    last.statement = first.statement;
    delete first.statement;
  }

  /** What a learner has done on the Box's first step: cards tapped out and the ring laid round the one left, or a stroke. */
  const CROSSED: readonly HistoryEvent[] = [
    ...["A", "B", "D", "E"].map(
      (place, i) => ({ kind: "mark", t: 40 + i, place, mark: "cross_out", on: true }) as const,
    ),
    { kind: "mark", t: 50, place: "C", mark: "loop", on: true },
  ];
  const DRAWN: readonly HistoryEvent[] = [
    {
      kind: "write",
      t: 60,
      on: "tracing",
      stroke: {
        id: 1,
        kind: "pen",
        points: [0, 10, 20].map((t) => ({ x: 400 + t, y: 700, t, p: 0.5 })),
      },
    },
  ];

  describe.each([
    ["a phone", 390, 844],
    ["an iPad", 1194, 834],
  ] as const)("on %s, holds the widget where the step before had it", (_, width, height) => {
    it.each([
      ["marks on its parts, as the instruction leaves", CROSSED, SIGNS],
      ["a stroke, as the instruction leaves", DRAWN, SIGNS],
      ["marks and a stroke, as a statement comes", [...CROSSED, ...DRAWN], ASKED_LAST],
    ] as const)("under %s", async (_, made, lesson) => {
      await page.viewport(width, height);
      await renderWalk({ files: CARDS, ended: [2, 3, 4, 5], kept: 11, lesson });
      await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
      await frames();
      const sheet = canvas();
      const picture = sheet?.paper?.statement;
      // In widths of the paper, by which the marks and the strokes lie on it whatever the zoom.
      const down = () => {
        const paper = part(".tracing-cover").getBoundingClientRect();
        return (part(".widget-panel").getBoundingClientRect().top - paper.top) / paper.width;
      };
      const stood = down();
      expect(stood).toBeGreaterThan(0);
      for (const event of made) ring(event);
      const judge = await judged({ verdict: "right" });
      await userEvent.click(await primary("Check"));
      judge.mockRestore();
      await userEvent.click(await primary("Next"));
      await panel().findByRole("group", { name: /^Choose · / });
      await waitFor(() => expect(canvas()?.paper?.statement).not.toBe(picture));
      await frames();
      expect(canvas()).toBe(sheet);
      expect(down()).toBeCloseTo(stood, 2);
      // All of it stands: nothing is taken off as the step moves on.
      const after = canvas()?.history ?? [];
      expect(after.slice(0, made.length)).toEqual(made);
      expect(after.slice(made.length).every((each) => each.kind === "keep")).toBe(true);
      expect(after.flatMap((each) => (each.kind === "keep" ? each.ids : []))).toEqual([]);
    });
  });

  it("puts the technique in the box at the Box's last choice alone", async () => {
    await renderWalk({ ended: [2, 3, 4, 5], kept: 11, lesson: TWO_WHYS });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    expect(await panel().findByRole("group", { name: /^Choose · / })).toBeVisible();
    expect(await primary("Next")).toBeVisible();
    expect(panel().queryByRole("button", { name: "Put it in the box" })).toBeNull();
    const right = "It has stripes and two eyes, like every Bip";
    await userEvent.click(await primary(right));
    await userEvent.click(await primary("Next"));
    expect(await primary("Put it in the box")).toBeVisible();
  });

  it("keeps a guess with no name without its ID, and says nothing is done yet over work laid", async () => {
    const files = {
      "widgets/line.bundle.json": CARDS["widgets/cards.bundle.json"].replace('"cards"', '"line"'),
      "widgets/line.handles.json": CARDS["widgets/cards.handles.json"],
    };
    await renderWalk({ files, lesson: BEADS });
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["blue"]);
    expect(await panel().findByText("Now let’s find out together.")).toBeVisible();
    expect(panel().queryByText(/blue/)).toBeNull();
    // Key begins on a scene with a move made: its sheet is not empty.
    await userEvent.click(await primary("Next"));
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(async () =>
      expect(await primary("Check")).toHaveAttribute("aria-disabled", "false"),
    );
    await userEvent.click(await primary("Check"));
    expect(await panel().findByText("Nothing done yet")).toBeVisible();
    expect(panel().queryByText("The sheet is empty")).toBeNull();
  });

  it("lays the widget under the paper: a pick kept, Hint shown on it, a state judged, and on past its failure", async () => {
    // The tasks ended, the walk opens at Recognize; a stage after the one reached is shut.
    await renderWalk({ files: CARDS, ended: [2, 3, 4, 5] });
    await screen.findByRole("heading", { level: 1, name: "Find it by its signs" });
    // Recognize: the widget's state judged by the step's check, its wrong state's words, then Correct.
    await waitFor(() => expect(canvas()?.widgetView?.step).toBeDefined());
    told(["th0"]);
    expect(await panel().findByText("Not yet")).toBeVisible();
    expect(
      panel().getByText("That one counts one kind of thing — it is Counting in a picture."),
    ).toBeVisible();
    told(["th1"]);
    expect(await panel().findByText("Correct")).toBeVisible();
    expect(panel().getByText(/Several signs at once/)).toBeVisible();

    // Riddle, a stage passed, opens again: its step waits on the widget, given its bundle on the
    // widgets' domain.
    await stage("Riddle");
    await waitFor(() =>
      expect(canvas()?.widget?.src).toMatch(
        /^http:\/\/127\.0\.0\.1:1\/.*\/device\/widgets\/cards\.html$/,
      ),
    );
    expect(canvas()?.widgetActive).toBe(true);
    expect(await primary("Next")).toHaveAttribute("aria-disabled", "true");
    // A state the host set is no pick; the learner's is kept, with no score.
    told(["c"], "host");
    expect(panel().queryByText("Kept")).toBeNull();
    told(["c"]);
    expect(await panel().findByText("Kept")).toBeVisible();
    expect(await primary("Next")).toHaveAttribute("aria-disabled", "false");
    told([]);
    await waitFor(() => expect(panel().queryByText("Kept")).toBeNull());
    // Hint calls the step's handle on the widget, where its kind lets it show.
    const shown = vi
      .spyOn(canvas() as CanvasElement, "showHint")
      .mockResolvedValue({ outcome: "done", version: 1 });
    await userEvent.click(await primary("Hint"));
    expect(shown).toHaveBeenCalledWith({ handle: "highlight", arguments: { parts: ["bips"] } });

    // The widget failed: a step that waits on it says so, and the way goes on.
    canvas()?.dispatchEvent(new CustomEvent("widgetfail", { detail: { code: "refused" } }));
    expect(
      await panel().findByText("The cards didn’t load. Go on to the next step."),
    ).toBeVisible();
  });

  it("loads a silent widget anew by itself while its page may be on its way, and then as the learner asks", async () => {
    await renderWalk({ files: CARDS });
    await waitFor(() => expect(canvas()?.widget).toBeDefined());
    const given: boolean[] = [];
    const silent = () => {
      canvas()?.dispatchEvent(new CustomEvent("widgetfail", { detail: { code: "silent" } }));
    };
    const element = canvas() as CanvasElement;
    const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "widget");
    vi.spyOn(element, "widget", "set").mockImplementation((widget) => {
      given.push(widget !== undefined);
      own?.set?.call(element, widget);
    });
    silent();
    await waitFor(() => expect(given).toEqual([false, true]));
    expect(element.widgetView?.step).toBeDefined();
    expect(panel().queryByText(/^The cards didn’t load/)).toBeNull();
    // Its page is opened out of sight, to stay while the element takes its own frame out.
    const page = () => document.querySelector<HTMLIFrameElement>("body > iframe[hidden]");
    expect(page()?.src).toBe(element.widget?.src);
    silent();
    await waitFor(() => expect(given).toEqual([false, true, false, true]));
    expect(panel().queryByText(/^The cards didn’t load/)).toBeNull();
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    vi.advanceTimersByTime(61_000);
    silent();
    expect(await panel().findByText(/^The cards didn’t load/)).toBeVisible();
    expect(await primary("Next")).toHaveAttribute("aria-disabled", "false");
    await userEvent.click(panel().getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(element.widget).toBeDefined());
    expect(panel().queryByText(/^The cards didn’t load/)).toBeNull();
    expect(panel().queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("offers a widget that failed again on a step that goes on without it, the row whole on a phone", async () => {
    await page.viewport(320, 720);
    onTestFinished(() => page.viewport(1194, 834));
    await renderWalk({ files: CARDS });
    await waitFor(() => expect(canvas()?.widget).toBeDefined());
    const fails = () => {
      canvas()?.dispatchEvent(new CustomEvent("widgetfail", { detail: { code: "refused" } }));
    };
    fails();
    await userEvent.click(await primary("Next"));
    // Key's first step is marked on the statement's words.
    expect(await panel().findByText("Step 1 of 4")).toBeVisible();
    await waitFor(() => expect(canvas()?.widget).toBeDefined());
    fails();
    const again = await panel().findByRole("button", { name: "Try again" });
    expect(panel().queryByText(/^The cards didn’t load/)).toBeNull();
    const row = again.parentElement as HTMLElement;
    const { left, right } = row.getBoundingClientRect();
    for (const name of ["Hint", "Try again", "Check"]) {
      const box = panel().getByRole("button", { name }).getBoundingClientRect();
      expect(box.left, name).toBeGreaterThanOrEqual(left - 1);
      expect(box.right, name).toBeLessThanOrEqual(right + 1);
    }
    const given = vi.spyOn(canvas() as CanvasElement, "widget", "set");
    await userEvent.click(again);
    await waitFor(() =>
      expect(given.mock.calls.map(([widget]) => widget !== undefined)).toEqual([false, true]),
    );
    expect(panel().queryByRole("button", { name: "Try again" })).toBeNull();
  });
});
