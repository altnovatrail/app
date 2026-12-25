// A child's Tasks and mistakes in Settings, in the browser: the row on the child's page alone and its
// way back; the mistakes in the author's words with their window; the attempts by day, one not solved
// with no topic, one whose task was stopped with no result, why each was given and grown-up mode's
// mark; the module named where there are several; the next page by "Show earlier", its failure and the
// focus; nothing solved yet; the shapes while it is read and the failure with "Try again"; no jump of
// the page on a narrow window.
import {
  AccountService,
  type Profile,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { CloseReason, ReasonCode } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { ModuleService } from "@altnovatrail/contracts/novatrail/api/v1/module_pb.js";
import {
  type AttemptRecordSchema,
  type GetProgressRequest,
  type GetProgressResponseSchema,
  ProgressService,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { ApiProvider } from "../api/ApiContext.tsx";
import { parseHash } from "../app/hash.ts";
import type { Language } from "../i18n/language.ts";
import { type Packages, PackagesProvider } from "../packages/PackagesContext.tsx";
import { axeViolations, smallTargets } from "../test/a11y.ts";
import { routedApi } from "../test/api.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { AdultSection } from "./AdultSection.tsx";

type Answer = MessageInitShape<typeof GetProgressResponseSchema>;
type Attempt = MessageInitShape<typeof AttemptRecordSchema>;

const MATHS = "example/maths";
const CHESS = "example/chess";
const TITLES: Readonly<Record<string, string>> = {
  [MATHS]: "Олимпиадная математика",
  [CHESS]: "Chess",
};

/** Today at an hour, or a day before it. */
const on = (daysAgo: number, hour: number) => {
  const now = new Date();
  return timestampFromDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, 5),
  );
};
const solved = (init: Attempt): Attempt => ({
  task: `${MATHS}/task/t1`,
  closeReason: CloseReason.CORRECT,
  chosenAt: on(0, 0),
  reasonCode: ReasonCode.NEW_SKILL,
  ...init,
});

const WORK: Answer = {
  attempts: [
    {
      task: `${MATHS}/task/t9`,
      begunAt: on(0, 16),
      chosenAt: on(0, 16),
      reasonCode: ReasonCode.CONSOLIDATION,
    },
    solved({
      begunAt: on(0, 15),
      wrongAnswers: 2,
      skillTitles: ["Сколько треугольников"],
      reasonCode: ReasonCode.TO_GOAL,
    }),
    solved({ begunAt: on(3, 17), skillTitles: ["Что тяжелее"], grownUp: true }),
    solved({
      begunAt: on(3, 16),
      lesson: `${MATHS}/lesson/signs`,
      lessonTitle: "Найди по признакам",
      reasonCode: ReasonCode.LESSON_CHOSEN,
    }),
  ],
  repeatingTraps: [
    {
      trap: `${MATHS}/trap/small-only`,
      description: "Считает только маленькие части, на которые режут линии.",
      trapAdvice: "Большие фигуры тоже считаются.",
      attemptCount: 3,
      lastClosedAt: on(3, 17),
    },
  ],
};

/** The section at the window's address, as App draws it. */
function Routed({ profiles }: { readonly profiles: readonly Profile[] }) {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const moved = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", moved);
    return () => window.removeEventListener("hashchange", moved);
  }, []);
  return (
    <AdultSection
      route={route}
      device={memoryDevice().device}
      profiles={profiles}
      opened="c1"
      onSaved={() => {}}
      onFailed={() => {}}
      onEraseAll={async () => "erased"}
      onLegal={() => {}}
    />
  );
}

/** Settings with an owner and a child, at the address it stands at, api answering by `progress`. */
function settings(
  progress: (request: GetProgressRequest) => Answer | Promise<Answer>,
  {
    language = "en",
    connected = [MATHS],
    refused = false,
  }: {
    readonly language?: Language;
    readonly connected?: readonly string[];
    /** The list of the modules is refused, as for a child whose consent waits. */
    readonly refused?: boolean;
  } = {},
) {
  const asked: GetProgressRequest[] = [];
  const api = routedApi((router) => {
    router.service(AccountService, {});
    router.service(ProgressService, {
      getProgress(request) {
        asked.push(request);
        return progress(request);
      },
    });
    router.service(ModuleService, {
      listConnectedModules: () => {
        if (refused) throw new ConnectError("no consent", Code.FailedPrecondition);
        return { modules: connected.map((id) => ({ moduleId: id, packageDigest: id })) };
      },
    });
  });
  const manifest = (id: string) => ({
    view: { title: TITLES[id], languages: { explanation: "ru" } },
    textLanguage: id === MATHS ? "ru" : "en",
  });
  const packages = {
    views: {
      language,
      get: async (digest: string) => manifest(digest),
      keptManifests: async () => new Map(refused ? [[MATHS, manifest(MATHS)]] : []),
    },
  } as unknown as Packages;
  const profiles = [
    create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Sam", ageCategory: "adult" }),
    create(ProfileSchema, { profileId: "c1", pseudonym: "Comet", ageCategory: "under_13" }),
  ];
  render(
    inLanguage(
      <ApiProvider value={api}>
        <PackagesProvider value={packages}>
          <Routed profiles={profiles} />
        </PackagesProvider>
      </ApiProvider>,
      language,
    ),
  );
  return { asked };
}

const main = () => within(screen.getByRole("main"));
const rows = () =>
  [...document.querySelectorAll(".nt-work-row")].map((row) =>
    row.textContent?.replace(/\s+/g, " ").trim(),
  );

beforeEach(async () => {
  await page.viewport(390, 844);
  window.location.hash = "#/adults/profile/work";
});
afterEach(async () => {
  window.location.hash = "";
  await page.viewport(414, 896);
});

it("opens from the child's page, not the owner's, and goes back to it", async () => {
  await page.viewport(1194, 834);
  window.location.hash = "#/adults/profile";
  const { asked } = settings(() => WORK);
  expect(await screen.findByRole("heading", { level: 1, name: "Profile: Comet" })).toBeVisible();
  expect(
    screen.getByText(/Choose another grade on the course's card, on Home of Comet's profile/),
  ).toBeVisible();
  expect(asked).toHaveLength(0);
  await userEvent.click(main().getByRole("button", { name: "Tasks and mistakes" }));
  expect(
    await screen.findByRole("heading", { level: 1, name: "Tasks and mistakes" }),
  ).toBeVisible();
  // The child's row of the list beside it stays the one shown.
  expect(screen.getByRole("button", { name: "Comet Learner" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await userEvent.click(screen.getByRole("button", { name: "Back to Comet" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Profile: Comet" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Sam Your profile" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Profile: Sam" })).toBeVisible();
  expect(main().queryByRole("button", { name: "Tasks and mistakes" })).toBeNull();
});

it("says what was solved by day and why it was given, and names no topic of a task not solved", async () => {
  const { asked } = settings(() => WORK);
  await screen.findByText("Что тяжелее");
  expect(screen.getByRole("heading", { level: 2, name: "Today" })).toBeVisible();
  expect(asked[0]).toMatchObject({ profileId: "c1", pageToken: "", screenLanguage: "en" });
  const [trap, open, second, grown, lesson] = rows();
  expect(trap).toMatch(/^Считает только маленькие части.* 3 tasks · last on /);
  expect(open).toMatch(
    /^A task, not solved 4:05\sPM · being solved now Why: practice after a mistake$/,
  );
  expect(second).toMatch(/^Сколько треугольников .* · solved, 2 mistakes Why: towards the goal$/);
  expect(grown).toMatch(/solved at once Why: a new topic With grown-up mode: does not count$/);
  expect(lesson).toMatch(/^Lesson: Найди по признакам .* Why: the lesson was chosen$/);
  // A module's words in their own language; the module, the only one, is named nowhere.
  expect(screen.getByText("Что тяжелее")).toHaveAttribute("lang", "ru");
  expect(screen.queryByText("Олимпиадная математика")).toBeNull();
  expect(screen.getByText(/The topic of a task is named once it is solved/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Show earlier" })).toBeNull();
  expect(await axeViolations()).toEqual([]);
  expect(smallTargets()).toEqual([]);
});

it.each([
  ["en", "the task was stopped: it doesn't count", "A task, not solved"],
  ["ru", "задачу убрали: она не считается", "Задача, не решена"],
] as const)(
  "says in %s of a task stopped that it doesn't count, solved before or not",
  async (language, stopped, unsolved) => {
    const attempts = [
      {
        task: `${MATHS}/task/t9`,
        begunAt: on(0, 16),
        chosenAt: on(0, 16),
        reasonCode: ReasonCode.CONSOLIDATION,
        closeReason: CloseReason.TASK_STOPPED,
        wrongAnswers: 1,
        taskStopped: true,
      },
      solved({
        begunAt: on(0, 15),
        wrongAnswers: 2,
        skillTitles: ["Сколько треугольников"],
        taskStopped: true,
      }),
      solved({ begunAt: on(0, 14), skillTitles: ["Что тяжелее"] }),
    ];
    settings(() => ({ attempts }), { language });
    await screen.findByText("Что тяжелее");
    const [, open, before, counted] = rows();
    // The row of the task solved keeps its skill; neither says a result nor counts the mistakes.
    expect(open).toMatch(new RegExp(`^${unsolved} .* · ${stopped} `));
    expect(before).toMatch(new RegExp(`^Сколько треугольников .* · ${stopped} `));
    expect(counted).not.toContain(stopped);
    const green = [...document.querySelectorAll(".nt-work-how[data-solved]")];
    expect(green).toHaveLength(1);
    expect(green[0]?.closest(".nt-work-row")?.textContent).toContain("Что тяжелее");
    expect(await axeViolations()).toEqual([]);
  },
);

it("opens a mistake whole with what helps, and gives the focus back", async () => {
  settings(() => WORK, { language: "ru" });
  const row = await screen.findByRole("button", { name: /^Считает только маленькие части/ });
  await userEvent.click(row);
  const shown = within(screen.getByRole("dialog", { name: "Ошибка повторяется" }));
  expect(shown.getByText(/^3 задачи · последний раз /)).toBeVisible();
  expect(shown.getByRole("heading", { name: "Что поможет" })).toBeVisible();
  expect(shown.getByText("Большие фигуры тоже считаются.")).toBeVisible();
  expect(await axeViolations()).toEqual([]);
  await userEvent.click(shown.getByRole("button", { name: "Готово" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(row));
  await userEvent.click(row);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("names the module of each row where the child has several", async () => {
  settings(() => WORK, { connected: [CHESS, MATHS] });
  await screen.findByText("Что тяжелее");
  expect(rows().every((row) => row?.includes("Олимпиадная математика · "))).toBe(true);
});

it("shows it all where the child's modules are refused, by the names this device keeps", async () => {
  settings(() => WORK, { refused: true });
  expect(await screen.findByText("Что тяжелее")).toHaveAttribute("lang", "ru");
});

it("brings the earlier ones under the last, says why they did not come, and asks again", async () => {
  let fails = true;
  const { asked } = settings((request) => {
    if (request.pageToken === "") return { ...WORK, nextPageToken: "n2" };
    if (fails) throw new ConnectError("a refusal", Code.InvalidArgument);
    return { attempts: [solved({ begunAt: on(3, 9), skillTitles: ["Столбы и промежутки"] })] };
  });
  const more = await screen.findByRole("button", { name: "Show earlier" });
  await userEvent.click(more);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(rows()).toHaveLength(5);
  fails = false;
  await userEvent.click(more);
  const came = await screen.findByText("Столбы и промежутки");
  expect(rows()).toHaveLength(6);
  // The same day goes on in its own group, and the focus stands on what came.
  expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(3);
  await waitFor(() => expect(document.activeElement).toBe(came.closest(".nt-work-row")));
  expect(screen.queryByRole("button", { name: "Show earlier" })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(asked.map((each) => each.pageToken)).toEqual(["", "n2", "n2"]);
});

it("says that nothing is solved yet, or that no mistake has repeated", async () => {
  settings(() => ({}));
  expect(await screen.findByText("Nothing solved yet")).toBeVisible();
  expect(
    screen.getByText("What Comet solves will be here, with why each task was given."),
  ).toBeVisible();
  expect(rows()).toEqual([]);
});

it("says that no mistake has repeated over the tasks solved", async () => {
  settings(() => ({ attempts: WORK.attempts ?? [] }));
  expect(await screen.findByText("No mistake has repeated yet")).toBeVisible();
});

it("stands as shapes while it is read, the captions in their places, and asks again after a failure", async () => {
  let answer: () => void = () => {};
  let fails = true;
  settings(async () => {
    if (fails) throw new ConnectError("a refusal", Code.InvalidArgument);
    await new Promise<void>((done) => {
      answer = done;
    });
    return WORK;
  });
  expect(await screen.findByRole("alert")).toBeVisible();
  fails = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(document.querySelector("[aria-busy=true]")).toBeTruthy());
  const top = () =>
    screen.getByRole("heading", { level: 2, name: "Repeating mistakes" }).getBoundingClientRect();
  const before = top();
  await waitFor(() => answer());
  await screen.findByText("Что тяжелее");
  expect(document.querySelector("[aria-busy=true]")).toBeNull();
  expect(top().top).toBe(before.top);
  expect(top().left).toBe(before.left);
});

it.each([320, 390, 834])("keeps every row inside a window %s wide in Russian", async (width) => {
  await page.viewport(width, 844);
  const [open, ...rest] = WORK.attempts ?? [];
  settings(() => ({ ...WORK, attempts: [{ ...open, taskStopped: true }, ...rest] }), {
    language: "ru",
    connected: [CHESS, MATHS],
  });
  await screen.findByText("Что тяжелее");
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  for (const row of document.querySelectorAll(".nt-work-row")) {
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  }
});
