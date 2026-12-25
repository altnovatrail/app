// "Report this task": the flag of a module's task and its form in the browser, against api on
// connect-es's router — what goes, said before it goes and with no words of the tutor's; the five
// kinds; the thanks in the form's place, there again at the next press, and a new report of a new
// attempt; a refusal, and the form sent again; the grown-ups' PIN each time in a child's
// profile, with the call of a grown-up read aloud; the flag beside a lesson's bar on a phone; and a
// page with no fault for axe, in both languages.
import "@altnovatrail/canvas";
import {
  AccountService,
  type VerifyPinRequest,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  Action,
  AttemptService,
  ProblemKind,
  type ReportProblemRequest,
  TutorReply,
} from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import type { Language } from "../i18n/language.ts";
import { WORDS } from "../i18n/words.ts";
import { useReportPin } from "../solving/reportPin.tsx";
import { settledViolations, smallTargets } from "../test/a11y.ts";
import { routedApi } from "../test/api.ts";
import { inLanguage } from "../test/language.tsx";
import { fakeSpeech, voice } from "../test/speech.ts";
import { walkFixture } from "../test/walk.tsx";
import "../theme/theme.css";
import { SpeechProvider } from "../voice/VoicingContext.tsx";
import { ReportProblem } from "./ReportProblem.tsx";

afterEach(cleanup);

/** The flag as the sheet of a module's task has it. */
function Flag({ attemptId, adult }: { readonly attemptId: string; readonly adult: boolean }) {
  const pin = useReportPin(adult, true);
  return (
    <ReportProblem
      flag
      profileId="p1"
      attemptId={attemptId}
      action={adult ? Action.LEARNING : Action.ADULT}
      pin={pin}
    />
  );
}

function shown({
  adult = true,
  language = "en",
  answer = () => {},
}: {
  readonly adult?: boolean;
  readonly language?: Language;
  /** Throws or waits in place of the report received, by the count of the reports before. */
  readonly answer?: (calls: number) => void | Promise<void>;
} = {}) {
  const reports: ReportProblemRequest[] = [];
  const pins: VerifyPinRequest[] = [];
  const speech = fakeSpeech([voice("Samantha", "en-US"), voice("Milena", "ru-RU")]);
  const api = routedApi((router) => {
    router.service(AccountService, {
      verifyPin(request) {
        pins.push(request);
        return { check: { matches: request.pin === "5555", attemptsLeft: 2 } };
      },
    });
    router.service(AttemptService, {
      async reportProblem(request) {
        reports.push(request);
        await answer(reports.length - 1);
        return { reportId: "r1", reviewBy: timestampFromDate(new Date(2026, 11, 6, 12)) };
      },
    });
  });
  const of = (attemptId: string) =>
    inLanguage(
      <ApiProvider value={api}>
        <SpeechProvider value={speech.speech}>
          <TaskOpeningProvider>
            <main lang={language}>
              <h1>A task</h1>
              <Flag attemptId={attemptId} adult={adult} />
            </main>
          </TaskOpeningProvider>
        </SpeechProvider>
      </ApiProvider>,
      language,
    );
  const { rerender } = render(of("a1"));
  return { reports, pins, speech, begunAnew: () => rerender(of("a2")) };
}

const flag = (name = "Report this task") => screen.getByRole("button", { name });
const form = async (name = "Report this task") => within(await screen.findByRole("form", { name }));

describe("the report of a task", () => {
  it("says what goes, gives the five kinds, and asks for one", async () => {
    const { reports } = shown();
    await userEvent.click(flag());
    const asked = await form();
    // Before anything is sent: what goes, and what does not. No words are quoted.
    expect(
      asked.getByText("The task goes with the report, and nothing of the work or the answer"),
    ).toBeVisible();
    expect(document.querySelector("blockquote")).toBeNull();
    const kinds = within(asked.getByRole("group", { name: "What is wrong with the task?" }));
    expect(kinds.getAllByRole("radio").map((each) => each.closest("label")?.textContent)).toEqual([
      "The program judged the answer wrongly",
      "There is a mistake in the task",
      "The words or the picture are unclear",
      "Not right for the learner's age",
      "Something else",
    ]);
    expect(asked.getByRole("textbox")).toHaveAttribute("maxlength", "1000");
    await userEvent.click(asked.getByRole("button", { name: "Send" }));
    expect(await asked.findByRole("alert")).toHaveTextContent("Choose what is wrong");
    expect(reports).toHaveLength(0);
  });

  it("sends no words of the tutor's, and says thanks in the form's place, there at each press", async () => {
    const { reports, begunAnew } = shown();
    await userEvent.click(flag());
    const asked = await form();
    await userEvent.click(asked.getByRole("radio", { name: /^The program judged/ }));
    await userEvent.fill(asked.getByRole("textbox"), "12 is right too");
    await userEvent.click(asked.getByRole("button", { name: "Send" }));
    const thanks = await screen.findByText("Thank you: the report is sent");
    expect(thanks).toBeVisible();
    expect(screen.getByText("It will be reviewed by December 6, 2026")).toBeVisible();
    expect(thanks.closest('[role="status"]')).toHaveFocus();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      profileId: "p1",
      attemptId: "a1",
      action: Action.LEARNING,
      reply: TutorReply.TASK,
      rung: 0,
      words: "",
      kind: ProblemKind.WRONG_VERDICT,
      text: "12 is right too",
    });
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    // The flag stays, and says the same: one report of an attempt.
    expect(flag()).toHaveFocus();
    await userEvent.click(flag());
    expect(await screen.findByText("Thank you: the report is sent")).toBeVisible();
    expect(screen.queryByRole("form")).toBeNull();
    await userEvent.keyboard("{Escape}");
    begunAnew();
    await userEvent.click(flag());
    expect(await form()).toBeTruthy();
  });

  it("keeps an open form while an attempt begins anew, and opens empty on the new one next", async () => {
    const { reports, begunAnew } = shown();
    await userEvent.click(flag());
    const asked = await form();
    await userEvent.click(asked.getByRole("radio", { name: "Something else" }));
    await userEvent.fill(asked.getByRole("textbox"), "No answer fits");
    begunAnew();
    expect(asked.getByRole("textbox")).toHaveValue("No answer fits");
    await userEvent.click(asked.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Thank you: the report is sent")).toBeVisible();
    expect(reports[0]?.attemptId).toBe("a1");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(flag());
    expect((await form()).getByRole("textbox")).toHaveValue("");
    for (const each of (await form()).getAllByRole("radio")) expect(each).not.toBeChecked();
  });

  it("covers the form while it is sent, keeps it after a refusal, and sends it again", async () => {
    let received: () => void = () => {};
    const { reports } = shown({
      answer: (calls) => {
        if (calls === 0) throw new ConnectError("down", Code.InvalidArgument);
        return new Promise((done) => {
          received = done;
        });
      },
    });
    await userEvent.click(flag());
    const asked = await form();
    await userEvent.click(asked.getByRole("radio", { name: "There is a mistake in the task" }));
    await userEvent.click(asked.getByRole("button", { name: "Send" }));
    expect(await asked.findByRole("alert")).toBeVisible();
    expect(asked.getByRole("radio", { name: "There is a mistake in the task" })).toBeChecked();
    await userEvent.click(asked.getByRole("button", { name: "Send" }));
    expect(document.querySelector("dialog.nt-pop .nt-opening")).not.toBeNull();
    expect(
      await screen.findByText("Sending the report…", { selector: ".nt-opening-words" }),
    ).toBeTruthy();
    // On its way, it is not closed: what it comes to is to be shown.
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("form", { name: "Report this task" })).toBeInTheDocument();
    received();
    expect(await screen.findByText("Thank you: the report is sent")).toBeVisible();
    expect(document.querySelector(".nt-opening")).toBeNull();
    expect(reports).toHaveLength(2);
  });

  it("asks a grown-up's PIN each time in a child's profile, and calls the grown-up aloud first", async () => {
    const { reports, pins, speech } = shown({ adult: false });
    const locked = "Report this task, behind the PIN";
    expect(flag(locked).querySelector(".nt-flag-lock")).not.toBeNull();
    await userEvent.click(flag(locked));
    const pad = within(await screen.findByRole("dialog", { name: "For grown-ups" }));
    expect(pad.getByText("Only a grown-up can report a task. Call yours over")).toBeVisible();
    expect(pad.getByText("Enter the PIN")).toBeVisible();
    await userEvent.click(pad.getByRole("button", { name: "Read aloud" }));
    expect(speech.texts().join(" ")).toBe("Only a grown-up can report a task. Call yours over.");
    await userEvent.keyboard("1111");
    expect(await pad.findByRole("alert")).toHaveTextContent("Wrong PIN. 2 more tries");
    expect(pad.getByText("Only a grown-up can report a task. Call yours over")).toBeVisible();
    expect(screen.queryByRole("form")).toBeNull();
    await userEvent.keyboard("5555");
    expect(await form()).toBeTruthy();
    expect(pins).toHaveLength(2);
    expect(reports).toHaveLength(0);
  });

  it("asks the PIN again after a child's profile's report, before the thanks too", async () => {
    const { reports, pins } = shown({ adult: false });
    const locked = "Report this task, behind the PIN";
    await userEvent.click(flag(locked));
    await screen.findByRole("dialog", { name: "For grown-ups" });
    await userEvent.keyboard("5555");
    const asked = await form();
    await userEvent.click(asked.getByRole("radio", { name: "Not right for the learner's age" }));
    await userEvent.click(asked.getByRole("button", { name: "Send" }));
    await userEvent.click(await screen.findByRole("button", { name: "Done" }));
    expect(reports[0]?.action).toBe(Action.ADULT);
    // The next press asks it again.
    await userEvent.click(flag(locked));
    expect(await screen.findByRole("dialog", { name: "For grown-ups" })).toBeVisible();
    expect(screen.queryByText("Thank you: the report is sent")).toBeNull();
    expect(pins).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(flag(locked)).toHaveFocus();
  });

  it.each([
    ["en", 390, 844],
    ["ru", 390, 844],
    ["ru", 320, 640],
  ] as const)(
    "stands beside a lesson's bar on a phone, in %s at %i × %i",
    async (language, width, height) => {
      await page.viewport(width, height);
      const lesson = walkFixture({ open: { attemptId: "a7", segment: 4 }, task: "" });
      render(inLanguage(lesson.element, language));
      await lesson.ready;
      const button = await screen.findByRole(
        "button",
        { name: WORDS[language].text("report.task-pin") },
        { timeout: 10_000 },
      );
      const bar = document.querySelector(".nt-top-pill") as HTMLElement;
      // The bar gives way, in one line of its own, and the flag stands whole at the window's right.
      await waitFor(() => {
        const [pill, flagged] = [bar.getBoundingClientRect(), button.getBoundingClientRect()];
        expect(pill.right).toBeLessThan(flagged.left);
        expect(
          Math.abs(pill.top + pill.height / 2 - (flagged.top + flagged.height / 2)),
        ).toBeLessThan(2);
        expect(pill.height).toBeLessThan(50);
        expect(flagged.right).toBeLessThanOrEqual(width);
      });
    },
  );

  describe.each([
    ["en", 1194, 834],
    ["ru", 1194, 834],
    ["ru", 390, 844],
    ["en", 320, 640],
  ] as const)("in %s at %i × %i", (language, width, height) => {
    // Each ends with axe: Firefox under Playwright crashes at a click on a page axe has read.
    const words = WORDS[language];
    const clean = async () => {
      expect(await settledViolations()).toEqual([]);
      expect(smallTargets()).toEqual([]);
    };

    it("passes axe with the PIN's pad and its call", async () => {
      await page.viewport(width, height);
      shown({ adult: false, language });
      await userEvent.click(flag(words.text("report.task-pin")));
      const pad = within(await screen.findByRole("dialog", { name: words.text("adults.title") }));
      expect(pad.getByText(words.text("report.task-call"))).toBeVisible();
      await clean();
    });

    it("passes axe with the form refused, and with the thanks", async () => {
      await page.viewport(width, height);
      shown({ language });
      await userEvent.click(flag(words.text("report.task")));
      const asked = await form(words.text("report.task"));
      await userEvent.click(asked.getByRole("button", { name: words.text("report.send") }));
      await asked.findByRole("alert");
      await clean();
      // Pressed by the script, not the browser, for the same reason.
      asked.getByRole("radio", { name: words.text("report.task-kind-wrong") }).click();
      asked.getByRole("button", { name: words.text("report.send") }).click();
      await screen.findByText(words.text("report.sent-undated"));
      await clean();
    });
  });
});
