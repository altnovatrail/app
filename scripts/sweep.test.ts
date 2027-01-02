// The sweep's logic with no browser: a lesson read from a module and from its package, what is done
// at each step, what a card hides by its boxes, the moves counted at Next, and the list of what is
// known, by which a run fails on what is new alone.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { afterEach, describe, expect, it } from "vitest";
import type { Stand } from "../walk/sweep/stand.ts";
import {
  actsOf,
  against,
  findingsOf,
  hiddenOf,
  isWritten,
  kindsOf,
  knownOf,
  lineOf,
  moduleAt,
  modulesAt,
  movesOf,
  outcomeOf,
  type Played,
  playsToRepeat,
  rewritten,
  sizeOf,
  stopsOf,
  summaryOf,
  translated,
  unseenOf,
} from "./sweep.ts";

const made: string[] = [];
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true });
});

/** A folder with these files, taken away after the test. */
function folderOf(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), "sweep-test-"));
  made.push(folder);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  }
  return folder;
}

const step = (more: object): open.WalkthroughStep =>
  ({ stage: "key", lines: [], view: { scene: "a", moves: [] }, ...more }) as open.WalkthroughStep;

const SOURCE = {
  "manifest.yaml": "id: novatrail/small\n",
  "classes.yaml": "classes: {c: {title: Class, signals: [one]}}\n",
  "lessons/b.yaml": "id: b\ntitle: Bees\nsegments: []\n",
  "lessons/a.yaml": "id: a\ntitle: Ants\nsegments: []\n",
  "translations/ru/lessons/a.yaml": "title: Муравьи\n",
  "translations/ru/classes.yaml": "classes: {c: {title: Класс}}\n",
};

describe("a module", () => {
  it("is read from its own folder, its translation over it", () => {
    const module = moduleAt(folderOf(SOURCE));
    expect(module.name).toBe("small");
    expect(module.topics).toEqual(["a", "b"]);
    expect(module.lesson("a", "en")).toMatchObject({ id: "a", title: "Ants" });
    expect(module.lesson("a", "ru")).toMatchObject({ id: "a", title: "Муравьи" });
    expect(module.lesson("b", "ru")).toMatchObject({ title: "Bees" });
    expect(module.classes("ru")).toEqual({ classes: { c: { title: "Класс", signals: ["one"] } } });
    expect(() => module.lesson("c", "en")).toThrow("no lesson c");
  });

  it("is read from its package the same", () => {
    const folder = folderOf({
      "server.json": JSON.stringify({
        manifest: { id: "novatrail/small" },
        lessons: { b: { id: "b" }, a: { id: "a", title: "Ants" } },
        translations: { ru: { lessons: { a: { title: "Муравьи" } } } },
      }),
    });
    const module = moduleAt(folder);
    expect([module.name, module.topics]).toEqual(["small", ["a", "b"]]);
    expect(module.lesson("a", "ru")).toEqual({ id: "a", title: "Муравьи" });
    expect(module.lesson("a", "en")).toEqual({ id: "a", title: "Ants" });
    expect(module.classes("ru")).toBeUndefined();
    expect(module.widgets).toBe(join(folder, "device", "widgets"));
  });

  it("is each one with lessons in a worktree, and none where a folder holds none", () => {
    const files = Object.entries(SOURCE).map(([name, text]) => [`modules/small/${name}`, text]);
    const folder = folderOf({
      ...Object.fromEntries(files),
      "modules/bare/manifest.yaml": "id: novatrail/bare\n",
    });
    expect(modulesAt(folder).map(({ name }) => name)).toEqual(["small"]);
    expect(modulesAt(join(folder, "modules", "small"))[0]?.topics).toEqual(["a", "b"]);
    expect(moduleAt(join(folder, "modules", "bare")).topics).toEqual([]);
    expect(moduleAt(join(folder, "modules", "bare")).classes("en")).toBeUndefined();
    expect(() => moduleAt(join(folder, "modules"))).toThrow("no module");
  });

  it("has its lists translated item by item, and what has no translation left", () => {
    expect(translated([{ a: 1, b: "x" }, "y"], [{ b: "z" }])).toEqual([{ a: 1, b: "z" }, "y"]);
    expect(translated("x", null)).toBe("x");
    expect(translated({ a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 });
  });
});

describe("a lesson's stops", () => {
  it("are its steps by their stage and place, with its tasks between, and its kinds once", () => {
    const over = (kind: string, ...steps: open.WalkthroughStep[]) => ({
      interactive: { kind, scene_schema: 1, scenes: {}, walkthrough: { steps } },
    });
    const lesson = {
      segments: [
        over("cards", step({ stage: "riddle" }), step({}), step({})),
        { explanation: [] },
        { task: "small/t" },
        over("cards", step({ stage: "recognize" })),
        over("line", step({ stage: "box" })),
      ],
    } as unknown as open.Lesson;
    expect(stopsOf(lesson).map(({ name, place, task }) => [name, place, task])).toEqual([
      ["riddle-1", 0, undefined],
      ["key-1", 1, undefined],
      ["key-2", 2, undefined],
      ["task", undefined, 3],
      ["recognize-1", 0, undefined],
      ["box-1", 0, undefined],
    ]);
    expect(kindsOf(lesson)).toEqual(["cards", "line"]);
  });
});

describe("what is done at a step", () => {
  const options = [
    { text: "a" },
    { text: "b", right: true },
    { text: "c" },
    { text: "d", right: true },
  ];

  it("is every wrong option, Hint and a right one, or all of them where all are asked", () => {
    const pressed = (pick?: "all") =>
      actsOf(step({ fork: { options, ...(pick === undefined ? {} : { pick }) } })).map((act) =>
        act.do === "choose" ? `${act.option} ${act.to}` : act.do,
      );
    expect(pressed()).toEqual(["0 wrong", "2 wrong", "hint", "1 right"]);
    expect(pressed("all")).toEqual(["0 wrong", "2 wrong", "hint", "1 right", "3 right"]);
  });

  it("is the wrong state of the longest words, checked but on Recognize", () => {
    const state = {
      state: { n: 1 },
      otherwise: "no",
      wrong: [{ state: { n: 2 }, text: "longer" }],
    };
    expect(actsOf(step({ state }))).toEqual([
      { do: "tell", state: { n: 2 }, check: true, to: "wrong" },
      { do: "hint", to: "hint" },
      { do: "tell", state: { n: 1 }, check: true, to: "right" },
    ]);
    const [first] = actsOf(
      step({ stage: "recognize", state: { ...state, otherwise: "the longest" } }),
    );
    expect(first).toEqual({ do: "tell", state: { sweep: "unlike" }, check: false, to: "wrong" });
  });

  it("is the marks judged by the longest words, at the tap where one is chosen", () => {
    const marks = {
      places: [{ place: "a", mark: "loop" }],
      otherwise: "no",
      wrong: [{ place: "b", text: "a trap", trap: true }],
    };
    const [wrong, hint, right] = actsOf(step({ marks }));
    expect(wrong).toEqual({
      do: "judge",
      judgement: { verdict: "not_yet", text: "a trap", trap: true },
      check: true,
      to: "wrong",
    });
    expect(hint?.do).toBe("hint");
    expect(right).toMatchObject({ judgement: { verdict: "right" }, to: "right" });
    expect(actsOf(step({ marks: { places: [], otherwise: "no", pick: "one" } }))[0]).toMatchObject({
      judgement: { text: "no", trap: false },
      check: false,
    });
  });

  it("is Hint and no choice at a guess", () => {
    expect(actsOf(step({})).map((act) => act.do)).toEqual(["hint", "unsure"]);
  });
});

/** A card whole on a phone: the pills over it, the plaque in the middle under it. */
const WHOLE: Stand = {
  step: 0,
  zoom: 1,
  paper: [90, 70, 380, 200],
  panel: [90, 200, 380, 500],
  pills: [
    [16, 14, 326, 62],
    [340, 14, 376, 62],
  ],
  plaque: [8, 512, 382, 836],
  over: true,
  choices: [],
  line: [104, 108],
  letters: 16,
};

describe("what a card hides", () => {
  it("is nothing where it stands whole, or misses by less than a gap", () => {
    expect(hiddenOf(WHOLE, true, 844)).toEqual({ statement: 0, picture: 0 });
    const nearly = { ...WHOLE, line: [104, 58], panel: [90, 200, 380, 518] } as const;
    expect(hiddenOf(nearly, true, 844)).toEqual({ statement: 0, picture: 0 });
  });

  it("is the first line under a pill, where the step has a statement", () => {
    const up: Stand = { ...WHOLE, line: [104, 20] };
    expect(hiddenOf(up, true, 844).statement).toBe(42);
    expect(hiddenOf(up, false, 844).statement).toBe(0);
    // Beside both pills, only what is over the window's edge is out of sight.
    const between: Stand = { ...up, paper: [326, 0, 340, 200], line: [327, 20] };
    expect(hiddenOf(between, true, 844).statement).toBe(0);
    expect(hiddenOf({ ...between, line: [327, -20] }, true, 844).statement).toBe(20);
  });

  it("is the picture under the pills and under the plaque, or past the window's foot beside one", () => {
    expect(hiddenOf({ ...WHOLE, panel: [90, 32, 380, 552] }, true, 844).picture).toBe(70);
    const tall: Stand = { ...WHOLE, panel: [90, 200, 380, 860] };
    expect(hiddenOf(tall, true, 844).picture).toBe(348);
    expect(hiddenOf({ ...tall, over: false }, true, 844).picture).toBe(16);
    expect(hiddenOf({ ...tall, plaque: [400, 512, 700, 836] }, true, 844).picture).toBe(16);
    // No more than there is of it.
    expect(hiddenOf({ ...WHOLE, panel: [90, 900, 380, 950] }, true, 844).picture).toBe(50);
    expect(hiddenOf({ ...WHOLE, paper: null, panel: null }, true, 844)).toEqual({
      statement: 0,
      picture: 0,
    });
  });
});

describe("the choices out of sight", () => {
  const stand: Stand = {
    ...WHOLE,
    choices: [
      [44, 44],
      [20, 44],
      [3, 44],
      [0, 62],
    ],
  };

  it("are those with no edge over the fold", () => {
    expect(unseenOf(WHOLE)).toBe(0);
    expect(unseenOf(stand)).toBe(2);
  });

  it("are a finding as a Key or a Fork opens, and neither later nor on the Box", () => {
    const stands = [
      { at: "opening", stand },
      { at: "wrong", stand },
    ] as const;
    const plays = ["key-1", "fork-2", "box-1"].map((step) => row({ step, stands: [...stands] }));
    expect(findingsOf(plays).map(lineOf)).toEqual([
      "small/a en 390x844 fork-2 opening options 2",
      "small/a en 390x844 key-1 opening options 2",
    ]);
  });
});

describe("the moves at Next", () => {
  it("are the frames in which a part comes to another place, out of sight or not between", () => {
    expect(movesOf([])).toBe(0);
    expect(movesOf([["a", "b"]])).toBe(0);
    expect(
      movesOf([
        ["a", "b"],
        ["c", "d"],
        ["c", "e"],
      ]),
    ).toBe(2);
    expect(
      movesOf([
        ["a", "b"],
        ["", ""],
        ["a", "b"],
      ]),
    ).toBe(0);
    expect(
      movesOf([
        ["a", "b"],
        ["", ""],
        ["c", ""],
        ["c", "b"],
        ["c", "d"],
      ]),
    ).toBe(2);
  });
});

const row = (more: Partial<Played> = {}): Played => ({
  lesson: "small/a",
  language: "en",
  size: "390x844",
  step: "key-1",
  worded: true,
  stands: [],
  ...more,
});
const HID: Stand = { ...WHOLE, line: [104, 20] };

describe("the findings", () => {
  it("are a line for each moment and thing hidden, the worst of its kind, and for many moves", () => {
    const next = [
      ["a", ""],
      ["b", ""],
      ["c", ""],
      ["d", ""],
      ["e", ""],
    ] as const;
    const found = findingsOf([
      row({
        stands: [
          { at: "opening", stand: WHOLE },
          { at: "wrong", stand: { ...HID, line: [104, 40] } },
          { at: "wrong", stand: HID },
        ],
        next,
      }),
      row({ step: "key-2", next: next.slice(1) }),
    ]);
    expect(found.map(lineOf)).toEqual([
      "small/a en 390x844 key-1 next moves 4",
      "small/a en 390x844 key-1 wrong statement 42",
    ]);
  });

  /** The first line hidden by so much at Hint. */
  const hint = (statement: number): Partial<Played> => ({
    stands: [{ at: "hint", stand: { ...HID, line: [104, HID.line[1] + 42 - statement] } }],
  });
  const told = (known: string, ...plays: Parameters<typeof outcomeOf>) => {
    const { fresh, gone } = against(knownOf(known), outcomeOf(...plays));
    return { fresh: fresh.map(lineOf), gone: gone.map(lineOf) };
  };

  it("are new where the list has none, or one less by more than the runs differ", () => {
    const known = "# for people\nsmall/a en 390x844 key-1 hint statement 34\n";
    expect(told(known, [row(hint(42))])).toEqual({ fresh: [], gone: [] });
    expect(told(known, [row(hint(43)), row({ ...hint(42), language: "ru" })])).toEqual({
      fresh: [
        "small/a en 390x844 key-1 hint statement 43",
        "small/a ru 390x844 key-1 hint statement 42",
      ],
      gone: [],
    });
    const next = Array.from({ length: 6 }, (_, i) => [String(i), ""] as const);
    const moves = "small/a en 390x844 key-1 next moves";
    expect(told(`${moves} 4`, [row({ next })])).toEqual({ fresh: [], gone: [] });
    expect(told(`${moves} 3`, [row({ next })])).toEqual({ fresh: [`${moves} 5`], gone: [] });
  });

  it("of a hint's tag are the words under it and every tag past the first, each of them new", () => {
    const tagged = (tags: number, ...words: string[]) =>
      row({ stands: [{ at: "hint", stand: WHOLE, tagged: { tags, words } }] });
    expect(told("", [tagged(1)])).toEqual({ fresh: [], gone: [] });
    const words = "small/a en 390x844 key-1 hint words";
    const tags = "small/a en 390x844 key-1 hint tags";
    expect(told("", [tagged(3, "6 cm", "4")])).toEqual({
      fresh: [`${tags} 2`, `${words} 2`],
      gone: [],
    });
    expect(told(`${words} 1`, [tagged(1, "6 cm")]).fresh).toEqual([]);
    expect(told(`${words} 1`, [tagged(1, "6 cm", "4")]).fresh).toEqual([`${words} 2`]);
  });

  it("of a sheet written on are its own, by the height of its window", () => {
    const size = "390x844/written";
    expect(told("", [row({ ...hint(42), size })]).fresh).toEqual([
      `small/a en ${size} key-1 hint statement 42`,
    ]);
  });

  it("are gone where the lesson was played and shows none, or has no such step", () => {
    const known = [
      "small/a en 390x844 key-1 hint statement 42",
      "small/a en 390x844 key-2 hint statement 42",
      "small/a en 390x844 key-9 hint statement 42",
      "small/a ru 390x844 key-1 hint statement 42",
    ];
    expect(told(known.join("\n"), [row(), row({ step: "key-2", error: "no" })])).toEqual({
      fresh: [],
      gone: [known[0], known[2]],
    });
  });

  it("are what both plays found of a step played twice, by the lesser amount", () => {
    const line = "small/a en 390x844 key-1 hint statement";
    expect(told("", [row(hint(42))], [row(hint(30))]).fresh).toEqual([`${line} 30`]);
    expect(told("", [row(hint(30))], [row(hint(42))]).fresh).toEqual([`${line} 30`]);
    // One play alone makes nothing new, and nothing known gone.
    expect(told("", [row(hint(42))], [row()])).toEqual({ fresh: [], gone: [] });
    expect(told(`${line} 42`, [row()], [row(hint(42))])).toEqual({ fresh: [], gone: [] });
    expect(rewritten(`${line} 42\n`, outcomeOf([row()], [row(hint(20))]))).toBe(`${line} 42\n`);
  });

  it("are one play's where the other could not play the step, which fails by both alone", () => {
    const failed = row({ error: "no" });
    const line = "small/a en 390x844 key-1 hint statement 42";
    for (const plays of [
      [failed, row(hint(42))],
      [row(hint(42)), failed],
    ] as const) {
      const outcome = outcomeOf([plays[0]], [plays[1]]);
      expect(outcome.failed).toEqual([]);
      expect(against(new Map(), outcome).fresh.map(lineOf)).toEqual([line]);
    }
    expect(outcomeOf([failed], [failed]).failed).toEqual([failed]);
  });

  it("are looked at again where the play is not as the list has it, or failed", () => {
    const known = knownOf("small/a en 390x844 key-1 hint statement 42\n");
    const again = playsToRepeat(known, [
      row(hint(42)),
      row({ ...hint(42), language: "ru" }),
      row({ size: "1194x834", error: "no" }),
    ]);
    expect([...again]).toEqual(["small/a ru 390x844", "small/a en 1194x834"]);
    expect([...playsToRepeat(known, [row()])]).toEqual(["small/a en 390x844"]);
  });

  it("are written over the list, which keeps its words and what was not played", () => {
    const text =
      "# words\nsmall/b en 390x844 key-1 hint picture 9\nsmall/a en 390x844 key-1 hint picture 9\n";
    expect(rewritten(text, outcomeOf([row(hint(42))]))).toBe(
      "# words\nsmall/a en 390x844 key-1 hint statement 42\nsmall/b en 390x844 key-1 hint picture 9\n",
    );
  });

  it("refuse a line that is none, and a size that is none", () => {
    expect(() => knownOf("small/a en")).toThrow("not a line");
    expect(sizeOf("1194x834")).toEqual([1194, 834]);
    expect(isWritten("1194x834")).toBe(false);
    expect(sizeOf("390x844/written")).toEqual([390, 844]);
    expect(isWritten("390x844/written")).toBe(true);
    expect(() => sizeOf("390")).toThrow("no size");
  });
});

describe("the figures of a run", () => {
  it("count each window's steps, what is hidden and the moves", () => {
    const [phone, ipad, ...rest] = summaryOf([
      row({
        stands: [{ at: "opening", stand: HID }],
        next: [
          ["a", ""],
          ["b", ""],
        ],
      }),
      row({ step: "key-2", stands: [{ at: "opening", stand: WHOLE }] }),
      row({ size: "1194x834", worded: false }),
    ]);
    expect(rest).toEqual([]);
    expect(phone).toContain("390x844: 2 steps, 2 moments; hidden: the statement's first line at 1");
    expect(phone).toContain(
      "the least letters 16 px; at Next the card moves 1.00 times, 1 at most",
    );
    expect(ipad).toContain(
      "the least letters none px; at Next the card moves none times, 0 at most",
    );
  });
});
