// The legs of the walk, each on the app opened anew and able to go by itself: what one leaves behind
// the next does not need, but for the account, which every leg between the first and the last finds.
import { NAMES as NAMES_OF_LANGUAGES } from "../../src/i18n/language.ts";
import type { Thing, Until, Walker } from "./walker.ts";

export interface Given {
  /** The code of an invitation a recording spends; any other will do where the answers are recorded. */
  readonly code?: string | undefined;
}

const PIN = "1357";
/** Made up, and no one's. */
const NAMES = { en: { owner: "Owl", child: "Comet" }, ru: { owner: "Сова", child: "Комета" } };

const HOME: Thing = { css: "button.nt-grade-pill" };
const PAD: Thing = { css: ".nt-pinpad-key" };

async function pin(w: Walker, brings: Until): Promise<void> {
  for (const [n, digit] of [...PIN].entries()) {
    const key = { name: digit, css: PAD.css as string };
    const dots = { css: ".nt-pin-dots", name: w.text("grown.pin-dots", { n: n + 1 }) };
    await w.press(key, n < PIN.length - 1 ? dots : brings);
  }
}

const past = async (w: Walker) =>
  (await w.has({ css: ".nt-learner" })) || (await w.has({ css: "main form input" }));

/** The first screen. A device whose language could not be set speaks its own: chosen by the pill then. */
async function opened(w: Walker): Promise<void> {
  const pill: Thing = { css: ".nt-welcome-corner button" };
  await w.see(async () => (await w.has(pill)) || (await past(w)), "the first screen", 60);
  if ((await past(w)) || (await w.state()).lang === w.language) return;
  w.say("  the device speaks another language: chosen by hand");
  const own: Thing = { name: NAMES_OF_LANGUAGES[w.language], css: ".nt-lang-list button" };
  await w.press(pill, own);
  await w.press(own, async () => (await w.state()).lang === w.language);
}

/** From the launch past Google's window, where the sign-in is not kept. */
async function signIn(w: Walker): Promise<void> {
  await opened(w);
  const google = w.named("signin.google", { in: "main" });
  if (!(await past(w))) await w.press(google, () => past(w), { seconds: 60 });
}

/** The button that asks again for a screen that had no answer. */
const again = (w: Walker) => w.named("boot.retry", { in: "main" });

/** From the launch to a learner's Home: the owner's card stands first, the child's after it. */
async function enter(w: Walker, who: "owner" | "child"): Promise<void> {
  await signIn(w);
  const learner: Thing = { css: "button.nt-learner", n: who === "owner" ? 0 : 1 };
  const came = async () => (await w.has(HOME)) || (await w.has(again(w)));
  if (who === "child") {
    const got = w.named("notice.ok");
    await w.press(learner, async () => (await came()) || (await w.has(got)));
    if (await w.has(got)) {
      await w.calm();
      await w.press(got, came);
    }
  } else {
    await w.press(learner, PAD);
    await pin(w, came);
  }
  await w.answered(HOME, again(w), "Home");
  await w.calm();
}

/** The first sign-in: the code, the statement and the texts, the owner's profile, the PIN, a child. */
async function first(w: Walker, given: Given): Promise<void> {
  const code = given.code ?? "ABCD-EFGH-JKMN-PQRS";
  const names = NAMES[w.language];
  await w.step("sign-in", () => opened(w));
  await w.both("sign-in");
  await w.step("code", () => signIn(w));
  const next = w.named("account.next");
  await w.step("code-typed", () => w.write({ css: "main form input" }, code, next));
  await w.step("agree", () => w.press(next, w.named("account.adult", { how: "starts" })));
  await sheet(w, "terms", w.named("account.texts-terms"));
  await tick(w, w.named("account.adult", { how: "starts", css: "input" }));
  await tick(w, { css: 'main input[type="checkbox"]', n: 1 });
  await w.step("own-profile", () =>
    w.press(w.named("account.create"), w.named("profile.title", { css: "h1" }), { seconds: 40 }),
  );
  await w.step("own-name", () =>
    w.write({ css: 'main input[type="text"]' }, names.owner, async () => true),
  );
  await country(w);
  const add = w.named("choose.add", { how: "starts" });
  await w.step("who", () => w.press(w.named("profile.create"), add));
  await w.both("who");
}

/** The first child: the PIN for grown-ups set, a made-up name, the age and the country, the consent. */
async function child(w: Walker): Promise<void> {
  const names = NAMES[w.language];
  await signIn(w);
  await w.step("pin", () => w.press(w.named("choose.add", { how: "starts" }), PAD));
  const repeat = w.named("pin.again", { css: "h1, h2" });
  const naming = w.named("add.title", { css: "h1" });
  // Where the account has its PIN already, once is enough.
  await w.step("pin-again", () =>
    pin(w, async () => (await w.has(repeat)) || (await w.has(naming))),
  );
  if (await w.has(repeat)) await w.step("child", () => pin(w, naming));
  await w.step("child-name", () =>
    w.write({ css: 'main input[type="text"]' }, names.child, async () => true),
  );
  await w.step("child-age", () =>
    w.press(w.named("profile.create"), w.named("add.age-title", { css: "h1" })),
  );
  const next = w.named("profile.create");
  const nine = w.text("add.age-years", { count: 9 });
  await w.step("ages", () =>
    w.press(w.named("add.age", { how: "starts" }), { css: "dialog button, .nt-pop button" }),
  );
  await w.step("nine", () =>
    w.press({ name: String(9), css: "button" }, { name: nine, how: "has", css: "main button" }),
  );
  await w.step("consent", () => w.press(next, w.named("add.consent-title", { css: "h1" })));
  // The whole text is a page in the step's place, and the step comes back as it was.
  await w.step("consent-whole", () =>
    w.press(w.named("add.read-whole"), async () => (await w.state()).hash.startsWith("#/legal")),
  );
  await w.both("consent-whole");
  await w.step("consent-back", () => w.press(w.named("common.close"), w.named("add.create")));
  await tick(w, { css: 'main input[type="checkbox"]' });
  await w.step("made", () =>
    w.press(w.named("add.create"), async () => !(await w.has(w.named("add.create"))), {
      seconds: 40,
    }),
  );
  const own: Thing = { css: "button.nt-learner", n: 1 };
  await w.step("notice", async () => {
    await w.answered(own, again(w), "the cards of the learners");
    await w.press(own, w.named("notice.ok"));
  });
  await w.both("notice");
  await w.step("home", async () => {
    await w.press(w.named("notice.ok"), async () => (await w.has(HOME)) || (await w.has(again(w))));
    await w.answered(HOME, again(w), "Home");
  });
}

const DIALOG: Thing = { css: "dialog[open]" };
/** Opens a sheet over the screen, looks at it, on its side too, and closes it. */
async function sheet(w: Walker, name: string, opens: Thing): Promise<void> {
  await w.step(name, () => w.press(opens, DIALOG));
  await w.both(name);
  await w.step(`${name}-closed`, () => shut(w));
}

/** Closes what stands over the screen: by its own button, or where it has none by a press outside. */
async function shut(w: Walker): Promise<void> {
  const gone = async () => !(await w.has(DIALOG));
  if (await gone()) return;
  const close = w.named("common.close", { in: "dialog[open]", n: -1 });
  if (await w.has(close)) return w.press(close, gone);
  const [wide, high] = (await w.state()).window;
  await w.hand.tap([wide * 0.03, high * 0.6]);
  await w.see(gone, "it closed by a press outside");
}

/** Ticks a box; pressed again it would be cleared, so it is looked at first. */
async function tick(w: Walker, box: Thing): Promise<void> {
  const ticked = async () => (await w.find(box)).on;
  if (!(await ticked())) await w.press(box, ticked);
}

async function country(w: Walker): Promise<void> {
  const row = w.named("profile.country", { how: "starts", css: "main button" });
  await w.step("countries", () => w.press(row, { css: ".nt-choice-list button" }));
  const name = await w.region("US");
  await w.step("country", () =>
    w.press({ name, css: ".nt-choice-list button" }, { name, how: "has", css: "main button" }),
  );
}

/** Settings, from Home, by the profile's menu and the PIN. */
async function settings(w: Walker): Promise<void> {
  const row = w.named("learner.settings", { css: "button.nt-menu-row", how: "starts" });
  await w.step("menu", () => w.press({ css: "button.nt-learner-pill" }, row));
  const inside = w.named("adults.close");
  const pad: Thing = { ...PAD, in: ".nt-menu-pin" };
  const came = async () => (await w.has(inside)) || (await w.has(pad));
  await w.step("menu-pin", () => w.press(row, came));
  if (!(await w.has(inside))) await w.step("settings", () => pin(w, inside));
}

/** A page of Settings: on a phone the list of them stands in its place, and is come back to. */
async function page(w: Walker, name: string, row: Thing): Promise<void> {
  const list: Thing = w.phone ? row : { ...row, in: ".nt-set-side" };
  if (!(await w.has(list))) await w.press({ css: "button.nt-set-back" }, list);
  const before = (await w.state()).hash;
  await w.step(name, () =>
    w.press(list, async () => (await w.state()).hash !== before || !(await w.has(list))),
  );
}

async function erase(w: Walker): Promise<void> {
  await w.step("who", () => signIn(w));
  const google = w.named("signin.google", { in: "dialog" });
  const asked = async () => (await w.has(PAD)) || (await w.has(google));
  await w.step("owner", () => w.press({ css: "button.nt-learner", n: 0 }, asked));
  if (!(await w.has(PAD))) {
    await w.step("pin-first", () => w.press(google, PAD));
    await w.step("pin-again", () => pin(w, w.named("pin.again", { css: "h1, h2, p" })));
  }
  await w.step("home", () => pin(w, HOME));
  await settings(w);
  await page(w, "account", w.named("adults.account"));
  await w.step("ask", () => w.press(w.named("adults.account-delete"), { css: "dialog[open]" }));
  await w.step("sign-in-again", () =>
    w.press(
      w.named("account.delete-yes", { in: "dialog" }),
      w.named("signin.google", { in: "dialog" }),
    ),
  );
  const out = async () =>
    !(await w.has({ css: "dialog[open]" })) &&
    (await w.has(w.named("signin.google", { in: "main" })));
  await w.step("deleted", () => w.press(google, out, { seconds: 60 }));
}

const at = (w: Walker, hash: string) => async () => (await w.state()).hash.startsWith(hash);

/** Opens a window over the screen, looks at it and closes it. */
async function over(w: Walker, name: string, opens: Thing, inside: Thing): Promise<void> {
  await w.step(name, () => w.press(opens, inside));
  await shut(w);
}

/** The places of the app: Home and what it opens, subjects, lessons, the skill map, the cognitive map. */
async function places(w: Walker): Promise<void> {
  await w.step("home", () => enter(w, "child"));
  await w.both("home");
  const pop: Thing = { css: ".nt-pop-content" };
  await over(w, "tutor-time", { css: "button", name: w.text("quota.title"), how: "starts" }, pop);
  await over(w, "bell", w.named("bell.title"), pop);
  await w.step("away", () => w.hand.away(10));
  await w.press({ css: "button.nt-learner-pill" }, { css: "button.nt-menu-row" });
  await w.step("help", () =>
    w.press(
      w.named("icon.help", { css: "button.nt-menu-row" }),
      w.named("help.child-ai", { css: "b, h2, h3, p" }),
    ),
  );
  await shut(w);
  await w.step("subjects", () => w.press(w.named("nav.subjects"), at(w, "#/subjects")));
  await w.both("subjects");
  await w.step("module", () =>
    w.press(
      w.named("subjects.about", { n: 2 }),
      async () => !(await w.has(w.named("subjects.about"))),
    ),
  );
  await w.press(w.named("nav.subjects"), async () => (await w.state()).hash === "#/subjects");
  await w.step("cognitive", () => w.press(w.named("nav.cognitive"), at(w, "#/cognitive-map")));
  await w.both("cognitive");
  await w.step("progress", () => w.press(w.named("cognitive.tab-progress")));
  await w.step("portrait", () => w.press(w.named("cognitive.tab-portrait")));
  await w.both("portrait");
  await w.go("#/skill-map/novatrail%2Folympiad-tasks-3");
  await w.see({ css: "button.tile" }, "the skills");
  await w.look("skill-map");
  await w.both("skill-map");
  await w.step("skill", () => w.press({ css: "button.tile", n: 0 }));
  await w.go("#/home");
  await w.see(HOME, "Home");
}

const SHEET: Thing = { css: "novatrail-canvas" };
// Laid out unseen in their band till the learner opens them.
const OPTION: Thing = { css: '.tracing-choices.open .options button[role="radio"]' };
const CARD: Thing = { css: '.nt-task-foot > .nt-card-verdict:not([data-kind="reading"])' };

/** A line drawn on the sheet, by parts of its window. */
async function draw(w: Walker, points: readonly (readonly [number, number])[]): Promise<void> {
  const [wide, high] = (await w.state()).window;
  await w.hand.drag(points.map(([x, y]) => [x * wide, y * high]));
}

/** The task as it lies on the sheet, with the room of its options, and the row of buttons at the foot. */
const PAPER: Thing = { css: ".tracing-cover" };
const ROOM: Thing = { css: ".tracing-choices" };
const ROW: Thing = { css: ".nt-task-row" };
/** There is a stroke to take back. */
const WRITTEN: Thing = { css: 'button:has(> svg[data-icon^="undo"]):not([aria-disabled="true"])' };

/** A line under the task's card, where a learner writes: on the card and in the room of its options none stays. */
async function strokeUnder(w: Walker): Promise<void> {
  const foot = async (thing: Thing) => {
    const { count, box } = await w.find(thing, false);
    return count === 0 ? 0 : (box[1] ?? 0) + (box[3] ?? 0);
  };
  const card = Math.max(await foot(PAPER), await foot(ROOM));
  const row = (await w.find(ROW, false)).box[1] ?? 0;
  if (card === 0 || row - card < 40) throw new Error(`no room to write from ${card} to ${row}`);
  const [wide, high] = (await w.state()).window;
  const y = (card + row) / 2 / high;
  await draw(w, [
    [0.3, y],
    [0.45, y + 6 / high],
    [0.6, y],
  ]);
  await w.see(WRITTEN, `the stroke at ${Math.round(y * high)} of ${wide} × ${high}`);
}

/**
 * The tutor's window opened over a sheet with nothing written, its keyboard up where the device has one,
 * and the device turned on its side and back: closed again, it leaves the card where it lay.
 */
async function turnedEmpty(w: Walker): Promise<void> {
  const lies = async () => (await w.find(PAPER, false)).box;
  const before = await lies();
  const back = async () =>
    (await lies()).every((side, n) => Math.abs(side - (before[n] ?? 0)) <= 2);
  await w.step("empty-tutor", () =>
    w.press(w.named("paper.ask", { css: "button" }), { css: "textarea.nt-ask-input" }),
  );
  await w.both("empty-tutor");
  const close = w.named("common.close", { in: ".nt-tutor-panel" });
  await w.step("empty-closed", async () => {
    await w.press(close, async () => !(await w.has(close)));
    if (!(await w.until(back, 10)))
      throw new Error(`the card lay at ${before}, and lies at ${await lies()} after the turns`);
  });
}

/**
 * A task of a module: the device turned over an empty sheet, a stroke, a hint, the app left and come back
 * to, the answers tapped, the next.
 */
async function task(w: Walker): Promise<void> {
  await w.step("home", () => enter(w, "child"));
  const solve: Thing = { css: '.nt-way[data-mode="tasks"] .nt-way-go' };
  // With no service the app says so, and goes on once there is one.
  await w.service(false);
  await w.step("no-service", async () => {
    await w.press(solve);
    await w.see(() => w.reads(w.text("boot.offline")), "what stands with no service", 60);
  });
  await w.service(true);
  await w.step("sheet", () => w.press(solve, SHEET, { seconds: 60 }));
  await turnedEmpty(w);
  await w.step("stroke", () => strokeUnder(w));
  await w.both("stroke");
  await w.step("away", () => w.hand.away(20));
  await w.step("hint", () =>
    w.press(w.named("task.hint"), { css: ".nt-bubble-hint" }, { seconds: 40 }),
  );
  await w.both("hint");
  await ask(w, w.language === "ru" ? "С чего начать?" : "Where do I start?");
  const close = w.named("common.close", { in: ".nt-tutor-panel" });
  if (await w.has(close))
    await w.step("tutor-closed", () => w.press(close, async () => !(await w.has(close))));
  // Whatever the task, one of its options is right, and the program says of each which it is.
  await w.step("options", () => w.press({ css: "button.reveal" }, OPTION));
  const options = await w.names(OPTION);
  await answer(w, "answer", { name: options[0] as string });
  // The words on a wrong answer come after its card, and the work goes to api as the sheet is left.
  const words = w.text("task.marker-finding");
  await w.until(async () => !(await w.reads(words)), 30);
  await w.look("look");
  await w.step("left", () => w.press(w.named("task.home"), { css: "button.nt-learner-pill" }));
}

/** A question to the tutor, by the keyboard. */
async function ask(w: Walker, words: string): Promise<void> {
  const field: Thing = { css: "textarea.nt-ask-input" };
  if (!(await w.has(field)))
    await w.step("tutor", () => w.press(w.named("paper.ask", { css: "button" }), field));
  const send: Thing = { css: "button.nt-ask-send" };
  await w.step("question", () => w.write(field, words, async () => !(await w.find(send)).off));
  await w.step("question-side", () => w.turn("side"));
  await w.step("question-up", () => w.turn("up"));
  const said = async () => (await w.names({ css: ".nt-bubble" })).length;
  const before = await said();
  const asking: Thing = { css: "button.nt-ask-stop-asking" };
  await w.step("reply", () =>
    w.press(send, async () => (await said()) >= before + 2 && !(await w.has(asking)), {
      seconds: 60,
    }),
  );
}

const TITLES = { en: "Order from clues", ru: "Порядок по подсказкам" };

/** What is done on a step of the lesson: parts of the widget tapped, words underlined, options taken. */
interface Act {
  readonly name: string;
  readonly tap?: readonly string[];
  readonly words?: readonly string[];
  readonly options?: readonly number[];
  /** Of a task: what is answered, the wrong first. */
  readonly answers?: { readonly en: readonly string[]; readonly ru: readonly string[] };
}
/** "Order from clues" of grade 3, by its own keys: it has a step of every kind. */
const STEPS: readonly Act[] = [
  { name: "riddle", tap: ["box-max"] },
  { name: "key-words", words: ["sam-1", "sam-2"] },
  { name: "key-lay", tap: ["2", "box-leo", "3", "box-sam", "4", "box-eva"] },
  { name: "key-mark", tap: ["1"] },
  { name: "key-lay-last", tap: ["1", "box-nia"] },
  { name: "fork", options: [0, 2] },
  { name: "fork-mark", tap: ["box-una"] },
  { name: "own-1", answers: { en: ["Sheep", "Horse"], ru: ["Овца", "Лошадь"] } },
  { name: "own-2", answers: { en: ["Owl"], ru: ["Сова"] } },
  { name: "own-3", answers: { en: ["2"], ru: ["2"] } },
  { name: "own-4", answers: { en: ["It cannot be told"], ru: ["Нельзя сказать"] } },
  { name: "recognize", tap: ["th1"] },
  { name: "box-lay", tap: ["1", "box-tom", "3", "box-ida", "4", "box-max", "5", "box-lila"] },
  { name: "box-mark", tap: ["box-max"] },
  { name: "box-why", options: [1] },
];

/**
 * Waits for the widget of a step. One that did not load is pictured and asked for again by the button, as a
 * learner would: that it came then stays a doubt, and only one that did not come fails the leg.
 */
async function widget(w: Walker): Promise<void> {
  const there = async () => (await w.parts()).parts.length > 0;
  const failed = () => w.reads(w.text("walk.failed"));
  // The app goes on trying for over a minute.
  await w.until(async () => (await there()) || (await failed()), 90);
  if (await there()) return;
  await w.look("no-widget");
  await w.sayFrames();
  w.doubt("the widget did not load");
  await w.press(w.named("boot.retry", { css: ".nt-walk-again" }));
  const came = await w.until(there, 90);
  await w.sayFrames();
  if (!came) throw new Error("the widget did not load, nor when asked for again");
  w.doubt("the widget came when asked for again");
  await w.calm();
}

async function tapPart(w: Walker, id: string): Promise<void> {
  let last = "it is not there";
  const came = await w.until(async () => {
    const seen = await w.parts();
    const part = seen.parts.find((one) => one.id === id);
    if (part === undefined) last = `it is not among ${seen.parts.map((one) => one.id).join(" ")}`;
    else if (!part.hit) last = `it is covered at ${Math.round(part.x)}, ${Math.round(part.y)}`;
    if (part === undefined || !part.hit || seen.moving) return false;
    await w.hand.tap([part.x, part.y]);
    return true;
  });
  if (!came) throw new Error(`cannot tap the part ${id}: ${last}`);
  await w.calm();
}

const PRIMARY: Thing = { css: ".nt-walk-primary" };

/** A lesson with every kind of a step: a guess, a mark by the pen, a tap on a part, the widget's own
 *  moves, a fork with many ways, a task. */
async function lesson(w: Walker): Promise<void> {
  if (w.upstream !== undefined) w.upstream.lesson = "novatrail/olympiad-tasks-3/lesson/ordering";
  await w.step("home", () => enter(w, "child"));
  await w.go("#/lessons/novatrail%2Folympiad-tasks-3");
  await w.see({ css: "button.nt-lessons-row" }, "the lessons");
  await w.look("lessons");
  const row: Thing = { name: TITLES[w.language], how: "starts", css: "button.nt-lessons-row" };
  await w.step("opened", () => w.press(row, PRIMARY, { seconds: 40 }));
  await w.both("opened");
  await w.step("hint", () => w.press(w.named("walk.hint", { css: ".nt-walk-hint" })));
  const where = async () =>
    (
      await w.names({ css: ".nt-segments-open, .nt-walk-step, .nt-bubble, .nt-walk-primary" })
    ).join();
  for (const { name, tap = [], words = [], options = [], answers } of STEPS) {
    w.say(`parts: ${(await w.parts()).parts.map((one) => one.id).join(" ")}`);
    if (answers !== undefined) {
      for (const [n, text] of answers[w.language].entries())
        await answer(w, `${name}-${n + 1}`, { name: text });
      // The next task is the same stage of the lesson by its bar, and the step after the last one has
      // a button of this name too.
      const next = w.named("lesson.next", { css: "button" });
      const before = await where();
      await w.press(next, async () => !(await w.has(next)) || (await where()) !== before);
      await w.calm();
      continue;
    }
    if (tap.length > 0) await widget(w);
    await w.step(name, async () => {
      for (const id of tap) await tapPart(w, id);
      for (const id of words) {
        const { x, y, to } = await w.word(id);
        await w.hand.drag([
          [x + 2, y],
          [(x + to) / 2, y + 1],
          [to - 2, y],
        ]);
        await w.calm();
      }
      for (const n of options) await w.press({ css: ".nt-walk-choice", n });
    });
    // What is written on the card stays on it as the device is turned.
    if (words.length > 0) await w.both(name);
    if ((await w.find(PRIMARY)).name === w.text("walk.check")) {
      await w.step(`${name}-checked`, () => w.press(PRIMARY, { css: ".nt-walk-verdict" }));
    }
    const before = await where();
    await w.press(PRIMARY, async () => (await where()) !== before);
    await w.calm();
  }
  await w.sayFrames();
  await w.step("end", async () => {});
}

/** Answers a task by an option of its list, which is opened first where it is not. */
async function answer(w: Walker, name: string, option: Thing): Promise<void> {
  if (!(await w.has(OPTION))) {
    await w.step(`${name}-options`, () => w.press({ css: "button.reveal" }, OPTION));
  }
  const cards = async () => (await w.names(CARD)).join();
  const before = await cards();
  await w.step(name, () =>
    w.press(
      { ...OPTION, ...option },
      async () => (await cards()) !== before && (await w.has(CARD)),
      { seconds: 40 },
    ),
  );
}

/** A page of one's own book: the photo, the tasks found on it, one solved on the sheet. */
async function paper(w: Walker): Promise<void> {
  await w.step("home", () => enter(w, "child"));
  await w.step("camera", () =>
    w.press(w.named("subjects.paper-open"), w.named("icon.choose-photos")),
  );
  await w.both("camera");
  await w.step("photo", async () => {
    await w.press(w.named("icon.choose-photos"));
    await w.hand.photo();
    await w.see(w.named("paper.start"), "the page", 40);
  });
  const found: Thing = { name: w.text("paper.deselect", { n: 1 }) };
  // The app waits for the tasks of a page for a minute and a half.
  await w.step("found", () =>
    w.answered(found, w.named("paper.find-again"), "the tasks on the page", 100),
  );
  await w.both("found");
  await w.step("sheet", () => w.press(w.named("paper.start"), SHEET, { seconds: 60 }));
  await w.step("solution", () =>
    draw(w, [
      [0.3, 0.6],
      [0.5, 0.605],
      [0.65, 0.6],
    ]),
  );
  await w.step("checked", () => w.press(w.named("task.check"), CARD, { seconds: 60 }));
  await w.both("checked");
  await w.look("look");
}

/** Settings: each page, the export of a profile. */
async function grown(w: Walker): Promise<void> {
  await w.step("home", () => enter(w, "owner"));
  await settings(w);
  await w.both("settings");
  const row = w.named("export.row");
  // A phone opens the settings at the list of their pages.
  if (!(await w.has(row))) await page(w, "owner", { name: NAMES[w.language].owner, how: "starts" });
  await w.step("export", () => w.press(row, w.named("export.save"), { seconds: 90 }));
  await w.step("shared", async () => {
    await w.press(w.named("export.save"));
    await w.hand.share();
  });
  const done = w.named("export.done", { in: "dialog" });
  await w.press(
    (await w.has(done)) ? done : w.named("common.cancel", { in: "dialog" }),
    async () => !(await w.has(DIALOG)),
  );
  await page(w, "child", { name: NAMES[w.language].child, how: "starts" });
  await page(w, "device", w.named("device.title"));
  await page(w, "own-key", w.named("ownkey.title"));
  await page(w, "account", w.named("adults.account"));
  await page(w, "privacy", w.named("adults.privacy"));
}

/** The app in half of an iPad's screen, which it keeps to its end: the last leg there. */
async function half(w: Walker): Promise<void> {
  await w.step("home", () => enter(w, "child"));
  if (!(await w.hand.half())) return;
  await w.look("half");
  for (const [name, hash] of [
    ["subjects", "#/subjects"],
    ["cognitive", "#/cognitive-map"],
    ["skill-map", "#/skill-map/novatrail%2Folympiad-tasks-3"],
    ["back-home", "#/home"],
  ] as const) {
    await w.go(hash);
    await w.look(name);
  }
  const solve: Thing = { css: '.nt-way[data-mode="tasks"] .nt-way-go' };
  await w.step("sheet", () => w.press(solve, SHEET, { seconds: 60 }));
  await w.step("tutor", () =>
    w.press(w.named("paper.ask", { css: "button" }), { css: "textarea.nt-ask-input" }),
  );
}

/** The legal pages, and those on the tutor and the license, by their addresses. */
async function legal(w: Walker): Promise<void> {
  await w.step("home", () => enter(w, "child"));
  await w.go("#/legal");
  await w.look("list");
  await w.both("list");
  for (const text of [
    "privacy-policy",
    "terms-of-use",
    "storage-consent",
    "parent-consent",
    "teen-consent",
    "operator",
    "accessibility",
    "notices",
  ]) {
    await w.go(`#/legal/${text}`);
    await w.look(text);
  }
  await w.both("notices");
  await w.go("#/tutor");
  await w.look("tutor");
  await w.both("tutor");
}

export const LEGS: Record<string, (w: Walker, given: Given) => Promise<void>> = {
  first,
  child,
  places,
  task,
  lesson,
  paper,
  grown,
  legal,
  half,
  erase,
};
