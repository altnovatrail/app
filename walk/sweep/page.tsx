// The page of the sweep: one lesson that goes by stages at one of its stops, as app draws it — its
// player, its styles, the canvas element and the widgets' bundles —, with api played in the page by
// the fixture of the tests, the tasks before that stop ended, and the top bar and the switch of voicing
// a learner has. `sweep` of its window says where the card stands and answers for the learner's marks.
import "@altnovatrail/canvas";
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create } from "@bufbuild/protobuf";
import { createRoot } from "react-dom/client";
import { type Learner, LearnerProvider } from "../../src/account/AccountGate.tsx";
import { lay } from "../../src/lesson/interactive/picture.ts";
import { statementLetters, statementWidth } from "../../src/paper/statement.ts";
import { memoryDevice } from "../../src/test/device.ts";
import { inLanguage } from "../../src/test/language.tsx";
import { fakeSpeech, voice } from "../../src/test/speech.ts";
import { walkFixture } from "../../src/test/walk.tsx";
import "../../src/theme/theme.css";
import { SpeechProvider, VoicingProvider } from "../../src/voice/VoicingContext.tsx";
import type { Act, Box, Setup, Shown, Stand, SweepPage } from "./stand.ts";

/**
 * When the card stands still: looked at so many times running, a frame drawn between, and the same for
 * no less than this, ms. A step that opens is given longer, as a learner reads it before they act: its
 * widget tells its size anew at each new width, app lays the card by each, and once the learner has
 * touched the screen it lays it no more.
 */
const STILL_LOOKS = 6;
const STILL_OPENS = 1000;
const STILL_ACTS = 300;
/** From one look to the next, ms: a page that draws each frame takes the machine's time from the others. */
const BETWEEN = 40;
/** How long that, and a button that may be pressed, is waited for, ms. */
const WITHIN = 30_000;

// The seed of the lesson's widget is drawn from here: the same scenes at each run.
let drawn = 0;
crypto.getRandomValues = ((words: Uint8Array | Uint32Array) => {
  for (let i = 0; i < words.length; i += 1) {
    drawn += 1;
    words[i] = Math.imul(drawn, 0x9e3779b1) >>> 0;
  }
  return words;
}) as typeof crypto.getRandomValues;

const canvas = () => document.querySelector<CanvasElement>("novatrail-canvas");
const part = (name: string) => canvas()?.shadowRoot?.querySelector<HTMLElement>(name) ?? null;

/** Where the first word of any step's picture stands on it, px of the picture. */
const FIRST = (() => {
  const step = { statement: [{ text: "x", word: "x" }], lines: [] } as unknown;
  const { words } = lay(step as open.WalkthroughStep, [], "", () => 1, statementWidth());
  const [word] = words;
  if (word === undefined) throw new Error("the step's picture has no word");
  return word.box;
})();

/** A part's box; none while it is not laid. */
function boxOf(element: Element | null): Box | null {
  const box = element?.getBoundingClientRect();
  if (box === undefined || box.height === 0) return null;
  return [box.left, box.top, box.right, box.bottom].map(Math.round) as unknown as Box;
}

/** A box laid out, whatever moves it as it comes in. */
function placeOf(element: HTMLElement | null): Box | null {
  if (element === null || element.offsetHeight === 0) return null;
  const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight } = element;
  return [left, top, left + offsetWidth, top + offsetHeight];
}

/** How much of each choice over the plaque's row its fold leaves in sight, and how tall it is. */
function choicesOf(plaque: HTMLElement | null): Stand["choices"] {
  const over = plaque?.querySelector(".nt-plaque-over")?.getBoundingClientRect();
  if (plaque === null || over === undefined) return [];
  return Array.from(plaque.querySelectorAll(".nt-plaque-over .nt-walk-choice"), (choice) => {
    const { top, bottom, height } = choice.getBoundingClientRect();
    const seen = Math.min(bottom, over.bottom) - Math.max(top, over.top);
    return [Math.max(0, Math.round(seen)), Math.round(height)] as const;
  });
}

function stand(): Stand {
  const sheet = canvas();
  const plaque = document.querySelector<HTMLElement>(".nt-tutor-plaque");
  const paper = boxOf(part(".tracing-cover"));
  const scale = paper === null ? 0 : (paper[2] - paper[0]) / statementWidth();
  const [left, top] = paper ?? [0, 0];
  return {
    step: sheet?.widgetView?.step ?? null,
    zoom: sheet?.zoom ?? 0,
    paper,
    panel: boxOf(part(".widget-panel")),
    pills: Array.from(document.querySelectorAll(".nt-top > *"))
      .map(boxOf)
      .filter((box) => box !== null),
    plaque: placeOf(plaque),
    over: plaque?.dataset.at !== "side",
    choices: choicesOf(plaque),
    line: [Math.round(left + FIRST.x * scale), Math.round(top + FIRST.y * scale)],
    letters:
      Math.round((statementLetters(statementWidth()) / 400) * statementWidth() * scale * 10) / 10,
  };
}

/** The box of a part in this frame as text; "" while it is out of sight. */
function shownOf(name: string): string {
  const element = part(name);
  const seen = element?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  return seen === true ? (boxOf(element)?.join() ?? "") : "";
}

/** Whether the step's card is laid whole: its picture, and its widget once it runs. */
function laid(now: Stand): boolean {
  return now.paper !== null && now.panel !== null && canvas()?.widgetStatus === "ready";
}

// What the card shows at Next is read frame by frame as it is painted: once a ResizeObserver tells of a
// part this changes in each frame, which is after the page's own changes of it.
let shown: Shown[] = [];
let watching = false;
const look = () => {
  const now: Shown = [shownOf(".tracing-cover"), shownOf(".widget-panel")];
  const before = shown.at(-1);
  if (before?.[0] !== now[0] || before[1] !== now[1]) shown.push(now);
};
const probe = document.body.appendChild(document.createElement("div"));
probe.style.cssText = "position:fixed;left:-99px;top:0;height:1px;visibility:hidden";
new ResizeObserver(() => {
  if (watching) look();
}).observe(probe);
let wide = 1;
const frame = () => {
  if (!watching) return;
  wide = 3 - wide;
  probe.style.width = `${wide}px`;
  requestAnimationFrame(frame);
};

/** Where the card stands once it has been the same for so long, ms. */
async function still(enough: number): Promise<Stand> {
  const from = performance.now();
  let last = "";
  let looks = 0;
  let since = from;
  for (;;) {
    await new Promise((later) => setTimeout(later, BETWEEN));
    await new Promise(requestAnimationFrame);
    const now = stand();
    const time = performance.now();
    const status = canvas()?.widgetStatus;
    if (status === "failed" || status === "closed") throw new Error(`the widget is ${status}`);
    const all = JSON.stringify(now);
    if (all !== last) {
      last = all;
      looks = 0;
      since = time;
    }
    looks += 1;
    if (laid(now) && looks >= STILL_LOOKS && time - since >= enough) return now;
    if (time - from > WITHIN) {
      throw new Error(`the card is ${laid(now) ? "never still" : "not laid"}: ${all}`);
    }
  }
}

/** The learner's press, which app takes as their touch of the screen. */
const touch = (on: Element) =>
  on.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));

/** Presses a button of the plaque, once it may be pressed. */
async function press(selector: string, nth = 0): Promise<void> {
  const from = performance.now();
  for (;;) {
    const button = document.querySelectorAll<HTMLElement>(selector)[nth];
    if (button !== undefined && button.getAttribute("aria-disabled") !== "true") {
      touch(button);
      button.click();
      return;
    }
    if (performance.now() - from > WITHIN) throw new Error(`${selector} ${nth} takes no press`);
    await new Promise(requestAnimationFrame);
  }
}

/** The widget tells a state as the learner's own. */
function tell(state: unknown, move?: unknown): void {
  const event = { by: "learner", move };
  canvas()?.dispatchEvent(
    new CustomEvent("widgetstate", { detail: { version: 1_000_000, state, event } }),
  );
}

/** Does an act; false where the step has none such, as no Hint. */
async function done(act: Act): Promise<boolean> {
  const has = (selector: string) => document.querySelector(selector) !== null;
  if (act.do === "hint") {
    if (!has(".nt-walk-hint")) return false;
    await press(".nt-walk-hint");
  } else if (act.do === "choose") await press(".nt-walk-choice", act.option);
  else if (act.do === "unsure") {
    if (has(".nt-walk-choice")) await press(".nt-walk-choice");
    // The scene has the choice as an option of its own, and app no button for it.
    else tell({ chosen: "unsure" }, { choose: "unsure" });
  } else {
    const sheet = canvas();
    if (sheet === null) throw new Error("no sheet");
    if (act.do === "tell") tell(act.state);
    else {
      sheet.checkMarks = () => act.judgement;
      if (!act.check) {
        // The tap of a single choice: the press, and the ring it puts, which asks the check.
        touch(document.body);
        const events = [{ kind: "mark", on: true }];
        sheet.dispatchEvent(new CustomEvent("historychange", { detail: { events } }));
      }
    }
    if (act.check) await press(".nt-walk-primary");
  }
  return true;
}

const sweep: SweepPage = {
  strokes: () => (canvas()?.history ?? []).filter(({ kind }) => kind === "write").length,
  still: () => still(STILL_OPENS),
  play: async (act) => ((await done(act)) ? still(STILL_ACTS) : null),
  next: async () => {
    shown = [];
    look();
    watching = true;
    requestAnimationFrame(frame);
    try {
      await press(".nt-walk-primary");
      return { stand: await still(STILL_OPENS), shown };
    } finally {
      watching = false;
    }
  },
};
Object.assign(window, { sweep });

const asked = new URLSearchParams(location.search);
const language = asked.get("language") === "ru" ? "ru" : "en";
// The lesson lies beside the page, whose own address names which.
const setup = (await (await fetch("setup.json")).json()) as Setup;
const { element } = walkFixture({
  // By the ID the fixture's run names, whatever the lesson is.
  lesson: { ...(setup.lesson as open.Lesson), id: "attributes" },
  ...(setup.classes === undefined ? {} : { classes: setup.classes as open.Classes }),
  textLanguage: language,
  ended: (asked.get("ended") ?? "").split(",").filter(Boolean).map(Number),
  files: setup.files,
  widgets: asked.get("widgets") ?? "",
  kept: Number(asked.get("stop")),
});
const learner: Learner = {
  learner: create(ProfileSchema, {
    profileId: "p1",
    pseudonym: "Sam",
    ageCategory: "under_13",
  }),
  switchLearner: () => {},
  signOut: () => {},
  openLegal: () => {},
  onSaved: () => {},
  onFailed: () => {},
};
const voices = [voice("English", "en-GB"), voice("Russian", "ru-RU")];
const root = document.getElementById("root");
if (root === null) throw new Error("no root to draw in");
createRoot(root).render(
  inLanguage(
    <SpeechProvider value={fakeSpeech(voices).speech}>
      <LearnerProvider value={learner}>
        <VoicingProvider
          profile={learner.learner}
          device={memoryDevice().device}
          place="lesson"
          onSaved={learner.onSaved}
          onFailed={learner.onFailed}
        >
          {element}
        </VoicingProvider>
      </LearnerProvider>
    </SpeechProvider>,
    language,
  ),
);
