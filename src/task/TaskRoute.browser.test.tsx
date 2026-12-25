// The attempt of `#/task` read and what became of it, in the browser: an attempt api closed, with
// why, "Try it again" by `BeginAttempt` of the same task, one key until it is done and a failure
// beside it; one whose task was taken away, on a card of its own, with the engine's next task and no
// "Try it again"; an attempt api does not know, which goes home; and a read that failed, or came with
// no start, read again by "Try again" — with api on connect-es's router and the storage on the
// device's memory.
import {
  Cause,
  ChoiceKind,
  CloseReason,
  type EngineChoiceSchema,
  RefusalSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import {
  type BeginAttemptRequest,
  type ChooseNextRequest,
  LearningService,
} from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { TaskOpeningProvider } from "../app/TaskOpening.tsx";
import type { Language } from "../i18n/language.ts";
import { WORDS } from "../i18n/words.ts";
import { type AttemptOrigin, originOf } from "../next/origin.ts";
import type { Packages } from "../packages/PackagesContext.tsx";
import { PackagesProvider } from "../packages/PackagesContext.tsx";
import type { LessonSide } from "../paper/ModuleSheet.tsx";
import { type Attempt, addProfile } from "../storage/profile.ts";
import { setAccount } from "../storage/registry.ts";
import { settledViolations, smallTargets } from "../test/a11y.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { Task } from "./TaskRoute.tsx";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const closed = (reason: CloseReason) =>
  new ConnectError("refused", Code.FailedPrecondition, undefined, [
    {
      desc: RefusalSchema,
      value: create(RefusalSchema, {
        cause: Cause.ATTEMPT_CLOSED,
        data: { case: "closeReason", value: reason },
      }),
    },
  ]);

const notFound = () =>
  new ConnectError("refused", Code.NotFound, undefined, [
    { desc: RefusalSchema, value: create(RefusalSchema, { cause: Cause.NOT_FOUND }) },
  ]);

interface Setup {
  /** Throws in place of the open attempt, or gives it with no start, by the count of the reads before. */
  readonly read: (reads: number) => "no start" | undefined;
  /** Throws in place of the attempt begun again, by the count of the calls before. */
  readonly begin?: (calls: number) => void;
  /** How the attempt began, as the device keeps it. */
  readonly origin?: AttemptOrigin;
  /** What the engine chooses next; throws in its place, by the count of the calls before. */
  readonly choose?: (calls: number) => MessageInitShape<typeof EngineChoiceSchema>;
  /** The device keeps the package's manifest no more. */
  readonly unkept?: true;
  readonly lesson?: LessonSide;
  readonly language?: Language;
}

async function renderTask(setup: Setup) {
  const { device } = memoryDevice();
  await setAccount(device, "account-1");
  if (setup.origin !== undefined) {
    const profile = await addProfile(device, "p1");
    await profile?.beginAttempt({
      attemptId: "a1",
      digest: "d",
      task: {} as Attempt["task"],
      origin: setup.origin,
    });
  }
  const begun: BeginAttemptRequest[] = [];
  const chosen: ChooseNextRequest[] = [];
  const check = vi.fn(async () => {});
  let reads = 0;
  const api = routedApi((router) => {
    router.service(LearningService, {
      getOpenAttempt() {
        if (setup.read(reads++) === "no start") return { attempt: { wrongAnswers: 0 } };
        throw new Error("a test that reads no attempt");
      },
      beginAttempt(request) {
        begun.push(request);
        setup.begin?.(begun.length - 1);
        return { attempt: { attemptId: "a2", packageDigest: "d" } };
      },
      chooseNext(request) {
        chosen.push(request);
        return { choice: setup.choose?.(chosen.length - 1) ?? { kind: ChoiceKind.NOTHING } };
      },
    });
  });
  const viewsRead = vi.fn(async (_digest: string, _kind: string) => {
    if (setup.unkept) throw new Error("no manifest");
    return { view: { id: "example/olympiad" } };
  });
  const packages = {
    views: { get: viewsRead },
    checks: { check },
    files: {},
  } as unknown as Packages;
  const attempts: (string | undefined)[] = [];
  render(
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <TaskOpeningProvider>
            <Task
              profileId="p1"
              attemptId="a1"
              device={device}
              adult={false}
              onAttempt={(id) => attempts.push(id)}
              {...(setup.lesson === undefined ? {} : { lesson: setup.lesson })}
            />
          </TaskOpeningProvider>
        </PackagesProvider>
      </ApiProvider>,
      setup.language ?? "en",
    ),
  );
  return { begun, chosen, attempts, check, viewsRead };
}

describe("the attempt of the task screen", () => {
  it("says why api closed it, and begins it again by Try it again, with one key until it is done", async () => {
    let offline = true;
    const { begun, attempts, check } = await renderTask({
      read: () => {
        throw closed(CloseReason.UNCHECKED);
      },
      begin: () => {
        if (offline) throw new ConnectError("down", Code.Unavailable);
      },
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "This task is already over" }),
    ).toBeVisible();
    expect(check).toHaveBeenCalledOnce();
    expect(attempts).toEqual([undefined]);
    await userEvent.click(screen.getByRole("button", { name: "Try it again" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No connection");
    offline = false;
    await userEvent.click(screen.getByRole("button", { name: "Try it again" }));
    await waitFor(() => expect(attempts).toEqual([undefined, "a2"]));
    expect(new Set(begun.map((request) => request.start.value))).toEqual(new Set(["a1"]));
    expect(begun.every((request) => request.start.case === "previousAttemptId")).toBe(true);
    expect(new Set(begun.map((request) => request.idempotencyKey)).size).toBe(1);
    expect(screen.getByRole("button", { name: "Back to Home" })).toBeVisible();
  });

  it("begins it again from where the attempt closed began", async () => {
    const origin: AttemptOrigin = { map: true, goal: { kind: "area", value: "logic" } };
    const { attempts } = await renderTask({
      read: () => {
        throw closed(CloseReason.LEFT);
      },
      origin,
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try it again" }));
    await waitFor(() => expect(attempts).toEqual([undefined, "a2"]));
    expect(originOf("a2")).toEqual(origin);
  });

  it("names the reason a task was left", async () => {
    await renderTask({
      read: () => {
        throw closed(CloseReason.LEFT);
      },
    });
    expect(await screen.findByText("Another task was begun")).toBeVisible();
  });

  it("says the task is given no more where Try it again finds it stopped since, and goes on in its module", async () => {
    const { chosen, viewsRead } = await renderTask({
      read: () => {
        throw closed(CloseReason.LEFT);
      },
      begin: () => {
        throw new ConnectError("no", Code.FailedPrecondition, undefined, [
          {
            desc: RefusalSchema,
            value: create(RefusalSchema, { cause: Cause.NO_CURRENT_VERSION }),
          },
        ]);
      },
      origin: {},
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try it again" }));
    expect(await screen.findByText("It is not given any more. Take the next one")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Try it again" })).toBeNull();
    // The module is read only once it is needed.
    expect(viewsRead).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Next task" }));
    await waitFor(() => expect(chosen.map((each) => each.moduleId)).toEqual(["example/olympiad"]));
    expect(viewsRead).toHaveBeenCalledExactlyOnceWith("d", "manifest");
  });

  describe("of a task taken away", () => {
    const read = () => {
      throw closed(CloseReason.TASK_STOPPED);
    };
    const TASK = { kind: ChoiceKind.TASK, choiceId: "c1" };

    it("says so calmly and goes on to the engine's next task of the module, from where it began", async () => {
      const { begun, chosen, check } = await renderTask({
        read,
        origin: { map: true, goal: { kind: "area", value: "logic" } },
        choose: () => TASK,
      });
      const heading = await screen.findByRole("heading", { level: 1, name: "This task is closed" });
      expect(heading).toBeVisible();
      expect(
        screen.getByText("It was taken away, and it doesn’t count. Take the next one"),
      ).toBeVisible();
      // Nobody is given the task again.
      expect(screen.queryByRole("button", { name: "Try it again" })).toBeNull();
      expect(screen.getByRole("button", { name: "Back to Home" })).toBeVisible();
      expect(check).toHaveBeenCalledOnce();
      await userEvent.click(screen.getByRole("button", { name: "Next task" }));
      // The wait for the task covers the card at once.
      expect(document.querySelector(".nt-opening")).not.toBeNull();
      await waitFor(() => expect(begun).toHaveLength(1));
      expect(chosen.map((each) => each.moduleId)).toEqual(["example/olympiad"]);
      expect(begun[0]?.start).toEqual({ case: "choiceId", value: "c1" });
      await waitFor(() => expect(originOf("a2")).toEqual({ map: true }));
    });

    it("asks across the modules after a task chosen so, and where the device knows no module", async () => {
      const across = await renderTask({ read, origin: { across: true }, choose: () => TASK });
      await userEvent.click(await screen.findByRole("button", { name: "Next task" }));
      await waitFor(() => expect(across.chosen.map((each) => each.moduleId)).toEqual([""]));
      cleanup();
      const bare = await renderTask({ read, origin: {}, unkept: true, choose: () => TASK });
      await userEvent.click(await screen.findByRole("button", { name: "Next task" }));
      await waitFor(() => expect(bare.chosen.map((each) => each.moduleId)).toEqual([""]));
    });

    it("says when the engine gives nothing, and a failure, with the way on still there", async () => {
      await renderTask({
        read,
        choose: (calls) => {
          if (calls === 0) return { kind: ChoiceKind.NOTHING };
          throw new ConnectError("no", Code.InvalidArgument);
        },
      });
      const next = await screen.findByRole("button", { name: "Next task" });
      await userEvent.click(next);
      expect(await screen.findByText("There is nothing more to offer for now")).toBeVisible();
      await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
      await userEvent.click(next);
      expect(await screen.findByRole("alert")).toBeVisible();
      await waitFor(() => expect(document.querySelector(".nt-opening")).toBeNull());
      expect(screen.queryByText("There is nothing more to offer for now")).toBeNull();
      expect(next).toHaveAttribute("aria-disabled", "false");
    });

    it("goes on along the lesson whose task it was", async () => {
      const onNext = vi.fn();
      const { chosen } = await renderTask({ read, lesson: { onNext } as unknown as LessonSide });
      await userEvent.click(await screen.findByRole("button", { name: "Next" }));
      expect(onNext).toHaveBeenCalledOnce();
      expect(chosen).toHaveLength(0);
    });

    it.each(["en", "ru"] as const)(
      "passes axe with targets big enough, in %s",
      async (language) => {
        await renderTask({ read, language });
        await screen.findByRole("heading", {
          level: 1,
          name: WORDS[language].text("task.stopped"),
        });
        expect(await settledViolations()).toEqual([]);
        expect(smallTargets()).toEqual([]);
      },
    );
  });

  it("goes home from an attempt api does not know", async () => {
    window.location.hash = "#/task";
    const { attempts } = await renderTask({
      read: () => {
        throw notFound();
      },
    });
    await waitFor(() => expect(window.location.hash).toBe("#/home"));
    expect(attempts).toEqual([undefined]);
  });

  it("reads the attempt again by Try again after a failure, and after one with no start", async () => {
    await renderTask({
      read: (reads) => {
        if (reads === 0) throw new ConnectError("no", Code.Internal);
        if (reads === 1) return "no start";
        throw closed(CloseReason.CORRECT);
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("It was answered correctly")).toBeVisible();
  });
});
