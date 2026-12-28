// A module solved on the sheet in the browser: `#/paper/module/<module>` begins its tasks with
// BeginPaperAttempts by the module's ID, the shapes of a sheet standing meanwhile; each task is the
// screen of solving of a task from paper, its tracing paper the module's text drawn — the source
// "module", no Recognise —, its list with no Add; Check sends that picture as the statement; a
// closed task begins anew on the same page with no module; a failed beginning says why and tries
// again; a page held is shown again with no request — with api on connect-es's router.

import type { SubmitWorkRequest } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { AttemptService } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import {
  Cause,
  CloseReason,
  RefusalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type BeginPaperAttemptsRequest,
  BeginPaperAttemptsResponseSchema,
  PaperService,
} from "@altnovatrail/contracts/novatrail/api/v1/paper_pb.js";
import type { CanvasElement, HistoryEvent } from "@altnovatrail/spec/canvas";
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { formatHash } from "../app/hash.ts";
import { HOME, navigate, PAPER, useRoute } from "../app/router.ts";
import { TaskOpeningProvider, useTaskOpening } from "../app/TaskOpening.tsx";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import { modulePageOf, paperModuleRoute } from "./module.ts";
import { PaperProvider } from "./PaperContext.tsx";
import { PaperScreen } from "./PaperScreen.tsx";
import { heldText, statementPicture, statementText, wrapped } from "./statement.ts";

const MODULE = "novatrail/check-board";
const TEXTS = [
  "A notebook costs 14, an album three times as much. What do 2 albums cost?",
  "Find x.",
];

/** The open view of a task of the module, as api gives it. */
function viewOf(id: string, text: string) {
  return {
    json: new TextEncoder().encode(
      JSON.stringify({ id, canvas: { kind: "handwriting_sheet" }, statement: [{ text }] }),
    ),
    moduleFormatVersion: "0.6",
  };
}

/** Home, a word and Solve as Home's card has it, or the screen of `#/paper`, as the app routes them. */
function Routed() {
  const { begin } = useTaskOpening();
  if (useRoute().screen === "paper") return <PaperScreen profileId="p1" adult />;
  return (
    <>
      <p>Home</p>
      <button
        type="button"
        onClick={() => {
          begin(PAPER.screen);
          navigate(paperModuleRoute(MODULE));
        }}
      >
        Solve
      </button>
    </>
  );
}

/** A refusal of an attempt closed: solved, as by another tab, or as its task was taken away. */
function closedFor(reason: CloseReason) {
  return new ConnectError("closed", Code.FailedPrecondition, undefined, [
    {
      desc: RefusalSchema,
      value: create(RefusalSchema, {
        cause: Cause.ATTEMPT_CLOSED,
        data: { case: "closeReason", value: reason },
      }),
    },
  ]);
}

const closedSolved = () => closedFor(CloseReason.CORRECT);

/**
 * The screen on the module's route, or Home with `home`; `fail` refuses each beginning under the
 * first key; `away` closes these attempts' tasks as taken away.
 */
function renderModule({ fail = false, home = false, away = [] as readonly string[] } = {}) {
  const begins: BeginPaperAttemptsRequest[] = [];
  const submits: SubmitWorkRequest[] = [];
  const hinted: string[] = [];
  const api = routedApi((router) => {
    router.service(PaperService, {
      beginPaperAttempts(request) {
        begins.push(request);
        if (fail && request.idempotencyKey === begins[0]?.idempotencyKey)
          throw new ConnectError("down", Code.Unavailable);
        if (request.moduleId === "")
          return { attemptIds: Array.from({ length: request.tasks }, (_, i) => `renewed-${i}`) };
        return {
          attemptIds: TEXTS.map((_, i) => `a${i + 1}`),
          tasks: TEXTS.map((text, i) => viewOf(`t${i + 1}`, text)),
          packageDigest: "sha256:board",
        };
      },
    });
    router.service(AttemptService, {
      // The first attempt is closed, solved in another tab: the refusal begins the task anew; the
      // attempt begun anew is closed too, by another page, with no reason told.
      getHint(request) {
        hinted.push(request.attemptId);
        if (away.includes(request.attemptId)) throw closedFor(CloseReason.TASK_STOPPED);
        if (request.attemptId === "a1") throw closedSolved();
        if (request.attemptId === "renewed-0")
          throw new ConnectError("closed", Code.FailedPrecondition, undefined, [
            { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.ATTEMPT_CLOSED }) },
          ]);
        return { hint: { case: "rung", value: { rung: 1, words: "Look at the tens." } } };
      },
      // The first attempt's Check solves its task; any other is refused as solved elsewhere.
      submitWork(request) {
        submits.push(request);
        if (away.includes(request.attemptId)) throw closedFor(CloseReason.TASK_STOPPED);
        if (request.attemptId !== "a1") throw closedSolved();
        return {
          solved: {},
          items: [
            {
              verdict: "correct",
              answerSlots: [{ answerSlot: { item: 1, slot: 1 }, verdict: "correct", value: "84" }],
            },
          ],
        };
      },
    });
  });
  if (!home) navigate(paperModuleRoute(MODULE));
  render(
    inLanguage(
      <ApiProvider value={api}>
        <PaperProvider>
          <TaskOpeningProvider>
            <Routed />
          </TaskOpeningProvider>
        </PaperProvider>
      </ApiProvider>,
    ),
  );
  return { begins, submits, hinted };
}

/** The sheet of the task shown. */
function sheet(): CanvasElement {
  const element = document.querySelector<CanvasElement>("novatrail-canvas");
  if (element === null) throw new Error("no sheet");
  return element;
}

/** A stroke on the sheet, given to it and told as the element tells one. */
function writeOn(element: CanvasElement) {
  const write: HistoryEvent = {
    kind: "write",
    t: 30,
    stroke: {
      id: 1,
      kind: "pen",
      points: [
        { x: 300, y: 900, t: 10, p: 0.5 },
        { x: 340, y: 960, t: 30, p: 0.5 },
      ],
    },
  };
  element.history = [write];
  element.dispatchEvent(
    new CustomEvent("historychange", { detail: { from: 0, events: [write] }, bubbles: true }),
  );
}

const SLOW = { timeout: 15_000 };

beforeEach(() => navigate(HOME));
afterEach(() => {
  cleanup();
  navigate(HOME);
});

it("begins the module's tasks by its ID, each a sheet under its text, with no Recognise and no Add", async () => {
  const { begins } = renderModule();
  expect(await screen.findByRole("heading", { name: "Task 1" }, SLOW)).toBeVisible();
  expect(begins).toHaveLength(1);
  expect(begins[0]?.moduleId).toBe(MODULE);
  expect(begins[0]?.tasks).toBe(0);
  expect(begins[0]?.pageId).toMatch(/^[0-9a-f-]{36}$/);
  const paper = sheet().paper;
  expect(paper?.source).toBe("module");
  expect(sheet().reading).toBeUndefined();
  // No flag: api takes no report of a task a model judges by no key.
  expect(screen.queryByRole("button", { name: /^Report this task/ })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Tasks, 1 / 2" }));
  expect(await screen.findByText("0 of 2 done")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Add" })).toBeNull();
});

it("sends the module's text drawn as the statement of Check, goes on, and marks a task solved elsewhere", async () => {
  const { submits } = renderModule();
  await screen.findByRole("heading", { name: "Task 1" }, SLOW);
  writeOn(sheet());
  await userEvent.click(screen.getByRole("button", { name: "Check" }));
  await expect.poll(() => submits.length).toBe(1);
  const work = submits[0]?.work?.surface;
  if (work?.case !== "paper") throw new Error("no work of a task from paper");
  expect([...work.value.statement.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  const statement = sheet().paper?.statement;
  if (statement === undefined) throw new Error("no paper");
  const picture = new Uint8Array(await statement.arrayBuffer());
  expect(work.value.statement).toEqual(picture);
  expect(submits[0]?.attemptId).toBe("a1");
  // The row's Next task, not the bar's › of the same name.
  const row = document.querySelector<HTMLElement>(".nt-task-row");
  if (row === null) throw new Error("no row");
  await userEvent.click(await within(row).findByRole("button", { name: "Next task" }, SLOW));
  expect(await screen.findByRole("heading", { name: "Task 2" })).toBeVisible();
  writeOn(sheet());
  await userEvent.click(screen.getByRole("button", { name: "Check" }));
  // Refused as solved elsewhere, the Check goes again in an attempt begun anew, refused so too.
  await expect.poll(() => submits.map((s) => s.attemptId)).toEqual(["a1", "a2", "renewed-0"]);
  await userEvent.click(screen.getByRole("button", { name: "Tasks, 2 / 2" }));
  expect(await screen.findByText("2 of 2 done")).toBeVisible();
});

it("begins a task api closed anew on the same page, with no module, naming the attempt it renews", async () => {
  const { begins, hinted } = renderModule();
  await screen.findByRole("heading", { name: "Task 1" }, SLOW);
  await userEvent.click(screen.getByRole("button", { name: "Hint" }));
  await expect.poll(() => begins.length).toBe(2);
  expect(begins[1]?.moduleId).toBe("");
  expect(begins[1]?.tasks).toBe(1);
  expect(begins[1]?.pageId).toBe(begins[0]?.pageId);
  // The attempt renewed, so that api counts a solution of the new one for the module's task.
  expect(begins[1]?.renews).toBe("a1");
  await expect.poll(() => hinted).toEqual(["a1", "renewed-0"]);
});

/** The card above the row, not the panel's line. */
const card = () => within(document.querySelector<HTMLElement>(".nt-card-verdict") as HTMLElement);

it("closes a task of the page taken away calmly and goes on to the page's next", async () => {
  const { begins } = renderModule({ away: ["a1"] });
  await screen.findByRole("heading", { name: "Task 1" }, SLOW);
  writeOn(sheet());
  await userEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(await screen.findByText("This task is closed", undefined, SLOW)).toBeVisible();
  expect(sheet().history).toHaveLength(1);
  // The task is not begun anew, and is no task of the page to count.
  expect(begins).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: "Tasks, 1 / 2" }));
  expect(await screen.findByText("0 of 1 done")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await userEvent.click(card().getByRole("button", { name: "Next task" }));
  expect(await screen.findByRole("heading", { name: "Task 2" })).toBeVisible();
});

it("leads Home from the last task of the page, taken away", async () => {
  const { submits } = renderModule({ away: ["a2"] });
  navigate(paperModuleRoute(MODULE, 2));
  await screen.findByRole("heading", { name: "Task 2" }, SLOW);
  await userEvent.click(screen.getByRole("button", { name: "Hint" }));
  expect(await screen.findByText("This task is closed")).toBeVisible();
  expect(submits).toHaveLength(0);
  // The panel, which the hint opened, says it in a line; the card with the way on is under it.
  await userEvent.click(
    within(screen.getByRole("complementary")).getByRole("button", { name: "Close" }),
  );
  // The row has no Ask to give the focus back to.
  expect(card().getByRole("button", { name: "Back to Home" })).toHaveFocus();
  await userEvent.click(card().getByRole("button", { name: "Back to Home" }));
  expect(await screen.findByText("Home")).toBeVisible();
});

it("opens at the task Home counts, one taken away not among them", async () => {
  renderModule({ away: ["a1"] });
  await screen.findByRole("heading", { name: "Task 1" }, SLOW);
  await userEvent.click(screen.getByRole("button", { name: "Hint" }));
  expect(await screen.findByText("This task is closed")).toBeVisible();
  navigate(HOME);
  expect(await screen.findByText("Home")).toBeVisible();
  navigate(paperModuleRoute(MODULE, 1));
  expect(await screen.findByRole("heading", { name: "Task 2" })).toBeVisible();
});

it("stands the shapes of a sheet while it begins, says a failure, and tries again", async () => {
  const { begins } = renderModule({ fail: true });
  expect(await screen.findByRole("button", { name: "Try again" }, SLOW)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Task 1" }, SLOW)).toBeVisible();
  expect(begins.at(-1)?.idempotencyKey).not.toBe(begins[0]?.idempotencyKey);
});

it("covers Home from Solve till the page of tasks is drawn, or till its beginning fails", async () => {
  renderModule({ home: true });
  // Whether the cover came at all: the press's round trip to the browser may outlast the cover,
  // which the page drawn takes away.
  let covered = false;
  const seen = (records: MutationRecord[]) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (
          node instanceof Element &&
          (node.matches(".nt-opening") || node.querySelector(".nt-opening"))
        )
          covered = true;
  };
  const watch = new MutationObserver(seen);
  watch.observe(document.body, { childList: true, subtree: true });
  await userEvent.click(screen.getByRole("button", { name: "Solve" }));
  seen(watch.takeRecords());
  watch.disconnect();
  expect(covered).toBe(true);
  expect(await screen.findByRole("heading", { name: "Task 1" }, SLOW)).toBeVisible();
  await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
  cleanup();
  navigate(HOME);
  renderModule({ fail: true, home: true });
  await userEvent.click(screen.getByRole("button", { name: "Solve" }));
  expect(await screen.findByRole("button", { name: "Try again" }, SLOW)).toBeVisible();
  await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
});

it("shows the page held again with no request, and the route names the module alone", async () => {
  const { begins } = renderModule();
  await screen.findByRole("heading", { name: "Task 1" }, SLOW);
  writeOn(sheet());
  navigate(HOME);
  expect(await screen.findByText("Home")).toBeVisible();
  navigate(paperModuleRoute(MODULE));
  expect(await screen.findByRole("heading", { name: "Task 1" })).toBeVisible();
  expect(sheet().history).toHaveLength(1);
  expect(begins).toHaveLength(1);
  expect(formatHash(paperModuleRoute(MODULE))).toBe("#/paper/module/novatrail%2Fcheck-board");
});

it("opens at the task its route names, and at the first where the page has no such task", async () => {
  renderModule();
  navigate(paperModuleRoute(MODULE, 2));
  expect(await screen.findByRole("heading", { name: "Task 2" }, SLOW)).toBeVisible();
  navigate(HOME);
  expect(await screen.findByText("Home")).toBeVisible();
  navigate(paperModuleRoute(MODULE, 9));
  expect(await screen.findByRole("heading", { name: "Task 1" })).toBeVisible();
});

it("breaks a statement's lines at its ordinary spaces alone", () => {
  const fits = (width: number) => (line: string) => line.length <= width;
  expect(wrapped("find x\u00a0+\u00a0y now", fits(9))).toEqual(["find", "x\u00a0+\u00a0y now"]);
  expect(wrapped("it is 5\u202fkg\n\tin  all", fits(7))).toEqual(["it is", "5\u202fkg in", "all"]);
  // A number keeps its "%", whichever space is between them.
  expect(wrapped("cut by 20 % now", fits(9))).toEqual(["cut by", "20\u00a0% now"]);
  expect(wrapped("cut by 20\u00a0% now", fits(9))).toEqual(["cut by", "20\u00a0% now"]);
  // A formula wider than the paper breaks all the same: its end would be cut off.
  expect(wrapped("a 1\u00a0+\u00a020\u00a0=\u00a021", fits(6))).toEqual(["a 1 +", "20 =", "21"]);
});

it.each([
  // A number with its unit, its square and its speed, and its thousands.
  ["ride 8 km in 20 min", "ride 8_km in 20_min"],
  ["at 60 km/h, 12 cm² of 5 °C", "at 60_km/h, 12_cm² of 5_°C"],
  ["Поезд прошёл 120 км за 2 ч, это 60 км/ч", "Поезд прошёл 120_км за 2_ч, это 60_км/ч"],
  ["стоит 45 р. и 16 000 м", "стоит 45_р. и 16_000_м"],
  ["На листке 517 3★2 и 64 7★5", "На листке 517_3★2 и 64_7★5"],
  ["mark 7 ★ and 12 stars", "mark 7 ★ and 12 stars"],
  // The seconds of Russian, and its word that looks the same.
  ["через 8 с, потом 5 с.", "через 8_с, потом 5_с."],
  ["за 9 с и ещё за 3 с", "за 9_с и ещё за 3_с"],
  ["пошли 5 с мамой, а 3 с половиной остались", "пошли 5 с мамой, а 3 с половиной остались"],
  ["сравни 1 с 2", "сравни 1 с 2"],
  // A word that begins as a unit does is no unit.
  ["5 hens, 3 minus, 4 мальчика, 6 ground", "5 hens, 3 minus, 4 мальчика, 6 ground"],
  // A ratio, a short sum and its parts, letters and blanks among them.
  ["mix 7 : 6 or 1 : 4 now", "mix 7_:_6 or 1_:_4 now"],
  ["take 40 × 20 = 800 now", "take 40_×_20_=_800 now"],
  ["now A + B = 12", "now A_+_B_=_12"],
  ["what is 6 × ? here", "what is 6_×_? here"],
  ["then − 7 and = 800", "then −_7 and =_800"],
  // A long equality breaks before its "=", or before a sign, never after one.
  ["1 000 + 2 000 + 3 000 = 6 000", "1_000 +_2_000 +_3_000 =_6_000"],
  ["12 × 15 + 40 = 220 m", "12_×_15_+_40 =_220_m"],
  ["4 × x + y = 71 / 3 × x + y = 57", "4_×_x_+_y_=_71 / 3_×_x_+_y_=_57"],
  // No number is left bare before the sign of its product.
  ["3 × x + y + z + n + m = 57", "3_×_x +_y +_z +_n +_m =_57"],
  ["3 × 3 × 3 × 3 × 3 × 3 = 729", "3 ×_3 ×_3 ×_3 ×_3 ×_3 =_729"],
  // A dash and a colon of a sentence are no signs of a sum.
  ["Row 1: 70 — that is all", "Row 1: 70 — that is all"],
] as const)("holds on one line what is read as one: %s", (text, held) => {
  expect(heldText(text).replaceAll("\u00a0", "_")).toBe(held);
  // As long as it was: the statement's places are cut out of it by their offsets.
  expect(heldText(text)).toHaveLength(text.length);
});

it("breaks a held sum wider than the paper all the same", () => {
  const fits = (line: string) => line.length <= 6;
  expect(wrapped("is 40 × 20 = 800", fits)).toEqual(["is 40", "× 20 =", "800"]);
});

it("draws the statement's text parts as one wrapped picture, wider than tall", async () => {
  expect(
    statementText(
      new TextEncoder().encode(
        JSON.stringify({ statement: [{ text: " Two " }, { media: "x.png" }, { text: "parts." }] }),
      ),
    ),
  ).toBe("Two parts.");
  for (const json of ["null", "3", '{"statement":3}', '{"statement":[3,{"text":4}]}'])
    expect(statementText(new TextEncoder().encode(json))).toBe("");
  expect(wrapped("a bb ccc", (line) => line.length <= 4)).toEqual(["a bb", "ccc"]);
  expect(wrapped("", () => true)).toEqual([""]);
  const picture = await createImageBitmap(await statementPicture(TEXTS[0] as string));
  expect(picture.width).toBeGreaterThan(picture.height);
});

it("gives the page a turn between the pictures of a module's tasks", async () => {
  const texts = ["One and two.", "Two and three.", "Three and four."];
  const answer = create(BeginPaperAttemptsResponseSchema, {
    attemptIds: texts.map((_, n) => `a${n + 1}`),
    tasks: texts.map((text, n) => viewOf(`t${n + 1}`, text)),
  });
  // What the page has to do as each picture is encoded, and how much of it was done by the next.
  let done = 0;
  const before: number[] = [];
  const encode = HTMLCanvasElement.prototype.toDataURL;
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (
    this: HTMLCanvasElement,
    ...args
  ) {
    before.push(done);
    setTimeout(() => {
      done += 1;
    });
    return encode.apply(this, args);
  });
  onTestFinished(() => spy.mockRestore());
  const { begun } = await modulePageOf(answer, "page", MODULE);
  expect(begun.map((task) => task.crop.size > 0)).toEqual([true, true, true]);
  expect(before).toEqual([0, 1, 2]);
});

it("refuses an answer that began another number of tasks than it gave", async () => {
  const answer = create(BeginPaperAttemptsResponseSchema, {
    attemptIds: ["a1", "a2"],
    tasks: [viewOf("t1", "x")],
  });
  await expect(modulePageOf(answer, "page", MODULE)).rejects.toThrow("another number");
  await expect(
    modulePageOf(create(BeginPaperAttemptsResponseSchema, {}), "page", MODULE),
  ).rejects.toThrow("another number");
});
