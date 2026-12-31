// The mind of the walk: it asks the page's eyes, page.js, where a thing stands, has a hand press
// there — Playwright's in the container, XCTest's on a simulator — and waits for what comes of it.
// Things are named by the keys of app's own dictionaries, so one walk goes in both languages. Each
// step leaves a picture and the page's words; a step that fails ends its leg, and the next begins.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { en } from "../../src/i18n/en.ts";
import type { Language } from "../../src/i18n/language.ts";
import { ru } from "../../src/i18n/ru.ts";
import { type Key, type Words, wordsOf } from "../../src/i18n/words.ts";
import type { Served, Upstream } from "./server.ts";

export type Side = "up" | "side";
export type Point = readonly [number, number];

/** What presses, by the places of the page, CSS px from the window's corner. */
export interface Hand {
  /** Opens the app anew, in a language; what it keeps stays. */
  launch(language: Language): Promise<void>;
  tap(at: Point): Promise<void>;
  drag(points: readonly Point[]): Promise<void>;
  /** Types into the field in the focus. */
  type(text: string): Promise<void>;
  /** A picture of the screen; what the system asks over the app is answered, and given back here. */
  shot(name: string): Promise<string | undefined>;
  turn(side: Side): Promise<void>;
  /** Leaves the app for a while and comes back. */
  away(seconds: number): Promise<void>;
  /** The system's window that gives a photo, already asked for. */
  photo(): Promise<void>;
  /** Closes the system's window "Share", having seen it. */
  share(): Promise<void>;
  /** The app in half of the screen, till the walk's end; false where there is no such thing. */
  half(): Promise<boolean>;
}

/** What is looked for: by its name, whole unless `how` says otherwise, or by a selector. */
export interface Thing {
  readonly name?: string;
  readonly how?: "is" | "starts" | "has";
  readonly css?: string;
  readonly in?: string;
  readonly n?: number;
}
export interface Found {
  readonly count: number;
  readonly x: number;
  readonly y: number;
  readonly box: readonly number[];
  readonly hit: boolean;
  readonly over: string;
  readonly name: string;
  readonly off: boolean;
  readonly on: boolean;
}
export interface State {
  readonly page: string;
  readonly hash: string;
  readonly lang: string;
  readonly title: string;
  readonly calm: boolean;
  readonly shown: string;
  readonly window: readonly [number, number];
  readonly kept: readonly number[];
  readonly keys: number;
  readonly text: string;
  readonly errors: readonly string[];
  readonly doubts: readonly string[];
  /** The requests of the page that failed or have waited long, as the browser said it. */
  readonly lost: readonly string[];
}
export interface Part {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly hit: boolean;
}
/** What a press is to bring: a thing that comes, or anything asked of the page. */
export type Until = Thing | (() => Promise<boolean>);

/** Something of the page that was late: what, since when, and for how long. */
interface Note {
  readonly what: string;
  readonly at: number;
  readonly ms: number;
}

interface Question {
  readonly id: number;
  readonly asked: object;
  readonly done: (seen: unknown) => void;
  readonly failed: (reason: Error) => void;
}

/**
 * The door of the page or of the machine's hand, which come for a question at a time and bring the
 * answer to the last. One that comes with no answer has lost the question it was given — a page opened
 * anew, or the app come back —, and is given it again.
 */
export class Door {
  private readonly name: string;
  private readonly waiting: Question[] = [];
  private readonly given = new Map<number, Question>();
  private wake: () => void = () => {};
  private next = 0;
  private latest = 0;
  private opened: (() => void)[] = [];
  /** When it last came for a question; 0 before the first time. */
  seen = 0;
  /** The page that came last: another one after the app is opened anew. */
  page: unknown;
  /** What was late, as the page told it, till someone takes it. */
  readonly notes: Note[] = [];
  private readonly noted = new Set<string>();
  /** How long the page itself was busy with the last answer, ms: the rest it was silent. */
  own = 0;

  constructor(name: string) {
    this.name = name;
  }

  readonly come = async (said: Record<string, unknown>): Promise<unknown> => {
    this.seen = Date.now();
    if (this.page !== said.page) for (const come of this.opened.splice(0)) come();
    this.page = said.page;
    this.own = typeof said.own === "number" ? said.own : 0;
    for (const note of (said.notes ?? []) as Note[]) {
      // Told again by a page that had no answer.
      const key = `${said.page} ${note.at} ${note.what}`;
      if (!this.noted.has(key)) this.notes.push(note);
      this.noted.add(key);
    }
    const answered = this.given.get(said.id as number);
    if (answered !== undefined) {
      this.given.delete(answered.id);
      if (typeof said.failed === "string") {
        answered.failed(new Error(`${this.name}: ${said.failed}`));
      } else answered.done(said.seen);
    }
    this.waiting.unshift(...this.given.values());
    this.given.clear();
    this.latest += 1;
    const mine = this.latest;
    // The one that waited before has gone, or it would not have come again.
    this.wake();
    if (this.waiting.length === 0) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 10_000);
        this.wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
    if (mine !== this.latest) return undefined;
    const question = this.waiting.shift();
    if (question === undefined) return undefined;
    this.given.set(question.id, question);
    return { id: question.id, ...question.asked };
  };

  /** Till another page than the one that came last comes: the app opened anew. */
  another(): Promise<void> {
    return new Promise((resolve) => this.opened.push(resolve));
  }

  /** The limit is in ms; an infinite one is none. */
  ask<T>(look: string, wanted: object, limit: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.next += 1;
      const id = this.next;
      const late = () => {
        this.given.delete(id);
        const at = this.waiting.findIndex((one) => one.id === id);
        if (at >= 0) this.waiting.splice(at, 1);
        reject(new Error(`${this.name} never answered "${look}" in ${limit / 1000} s`));
      };
      const timer = Number.isFinite(limit) ? setTimeout(late, limit) : undefined;
      this.waiting.push({
        id,
        asked: { look, ...wanted },
        done: (seen) => {
          clearTimeout(timer);
          resolve(seen as T);
        },
        failed: (reason) => {
          clearTimeout(timer);
          reject(reason);
        },
      });
      this.wake();
    });
  }
}

/** A page silent for longer has stood still, ms. */
const QUICK = 2_000;
/** A stop that is told in the list, not in the log alone, ms. */
const LONG_STOP = 10_000;
/** What the page may stand still over the limits of the waits, s in the container: once in a language, or a page that is dead would take it in every leg. */
const MERCY = 120;

const clock = (at: number) => new Date(at).toISOString().slice(11, 19);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface WalkerOptions {
  readonly hand: Hand;
  readonly eyes: Door;
  readonly served: Served;
  readonly language: Language;
  /** The folder of the pictures and the words. */
  readonly out: string;
  /** Whether the window is narrow, as a phone's: what the walk opens differs in a few places. */
  readonly phone: boolean;
  /** How many times longer than in the container everything may take. */
  readonly slow: number;
  /** When the walk is over, by the clock. */
  readonly until?: number;
  readonly upstream?: Upstream;
  /** An error that the hand itself makes. */
  readonly own?: RegExp;
}

/** What a leg came to. */
export interface Outcome {
  readonly leg: string;
  readonly steps: number;
  readonly failed?: string;
  readonly doubts: readonly string[];
}

export class Walker {
  readonly words: Words;
  readonly language: Language;
  readonly phone: boolean;
  readonly hand: Hand;
  readonly served: Served;
  readonly upstream: Upstream | undefined;
  private readonly eyes: Door;
  private readonly out: string;
  private readonly slow: number;
  private readonly end: number | undefined;
  private readonly own: RegExp | undefined;
  private leg = "";
  private count = 0;
  /** Whether the step that failed has left its picture. */
  private pictured = false;
  private doubts: string[] = [];
  /** How long the page has stood still, ms: no wait counts it. */
  private stood = 0;

  constructor(options: WalkerOptions) {
    this.language = options.language;
    this.words = wordsOf(options.language === "ru" ? ru : en, options.language);
    this.phone = options.phone;
    this.hand = options.hand;
    this.eyes = options.eyes;
    this.served = options.served;
    this.upstream = options.upstream;
    this.out = join(options.out, options.language);
    this.slow = options.slow;
    this.end = options.until;
    this.own = options.own;
    mkdirSync(this.out, { recursive: true });
  }

  say(words: string): void {
    console.log(`${clock(Date.now())} ${this.language} ${words}`);
  }

  /** A string of the dictionary; the places of its values matter only to its type. */
  text(key: Key, values: Record<string, string | number> = {}): string {
    return (this.words.text as (key: Key, values: object) => string)(key, values);
  }

  /** The thing a key names. */
  named(key: Key, more: Omit<Thing, "name"> = {}): Thing {
    return { name: this.text(key), ...more };
  }

  private async ask<T>(look: string, wanted: object = {}): Promise<T> {
    const { page } = this.eyes;
    const began = Date.now();
    const mercy = MERCY * 1000 * this.slow - this.stood;
    let own = 0;
    try {
      const seen = await this.eyes.ask<T>(look, wanted, 15_000 * this.slow + mercy);
      own = this.eyes.own;
      return seen;
    } finally {
      const ms = Date.now() - began - own;
      if (ms > QUICK) {
        this.stood += Math.min(ms, mercy);
        const what =
          this.eyes.page === page ? `the page's answer to "${look}"` : "the page opened anew";
        this.late({ what, at: began, ms });
      }
      for (const note of this.eyes.notes.splice(0)) this.late(note);
    }
  }
  /** Tells what was late, in the log, and a long stop in the list too. */
  private late({ what, at, ms }: Note): void {
    if (ms > LONG_STOP)
      this.note(`stopped: ${what}: ${(ms / 1000).toFixed(1)} s from ${clock(at)}`);
    else this.say(`  late: ${what}: ${ms} ms from ${clock(at)}`);
  }
  find = (thing: Thing, bring = true) => this.ask<Found>("find", { ...thing, bring });
  names = (thing: Thing = {}) => this.ask<string[]>("names", thing);
  parts = () => this.ask<{ moving: boolean; messages: number; parts: Part[] }>("parts");
  word = (id: string) => this.ask<{ x: number; y: number; to: number }>("word", { word: id });
  state = () => this.ask<State>("state");
  has = async (thing: Thing) => (await this.find(thing, false)).count > 0;
  /** What the page's own language calls a country: the device's words, not this machine's. */
  region = (code: string) => this.ask<string>("region", { code });
  /** What came of each frame of the page, a widget's among them, in the log. */
  async sayFrames(): Promise<void> {
    for (const line of await this.ask<string[]>("frames")) this.say(`  frame: ${line}`);
  }
  reads = async (text: string) =>
    (await this.state()).text.replace(/\s+/g, " ").includes(text.replace(/\s+/g, " "));

  /** Takes the service away, and gives it back; what failed meanwhile was to fail. */
  async service(on: boolean): Promise<void> {
    this.served.cut = !on;
    if (on) await this.ask<State>("state", { take: true });
  }

  /** Something wrong that the leg goes on past. */
  doubt(words: string): void {
    this.note(words);
    this.tellAsked();
  }
  private note(words: string): void {
    const file = `${this.leg}-${String(this.count).padStart(2, "0")}`;
    this.doubts.push(`${file}: ${words}`);
    this.say(`  ? ${words}`);
  }

  /** What the page asked last, by the server and by the page itself: why a screen has no answer. */
  private tellAsked(): void {
    for (const line of this.served.asked().slice(-40)) this.say(`  asked: ${line}`);
  }

  /** Waits until it is so; false once the time is out, but for what the page stood still. */
  async until(so: Until, seconds = 20): Promise<boolean> {
    const end = Date.now() - this.stood + seconds * 1000 * this.slow;
    const is = typeof so === "function" ? so : () => this.has(so);
    for (;;) {
      if (await is().catch(() => false)) return true;
      if (Date.now() - this.stood > end) return false;
      await wait(250);
    }
  }

  async see(so: Until, what: string, seconds = 20): Promise<void> {
    if (!(await this.until(so, seconds))) throw new Error(`never came: ${what}`);
  }

  /** Until nothing loads and nothing moves. */
  async calm(seconds = 20): Promise<void> {
    let still = 0;
    await this.until(async () => {
      still = (await this.ask<{ calm: boolean }>("calm")).calm ? still + 1 : 0;
      return still >= 2;
    }, seconds);
  }

  /**
   * Presses a thing until what it brings has come. A press may be lost on an overloaded machine, and
   * is made again while the thing still stands there as it was.
   */
  async press(
    thing: Thing,
    brings?: Until,
    options: { readonly seconds?: number } = {},
  ): Promise<void> {
    const what = JSON.stringify(thing);
    let last = "it is not there";
    for (let n = 0; n < 3; n += 1) {
      let at: Found | undefined;
      const came = await this.until(async () => {
        const found = await this.find(thing);
        if (found.count === 0) last = "it is not there";
        else if (found.off) last = "it is off";
        else if (!found.hit) last = `it is under ${found.over}`;
        else at = found;
        return at !== undefined;
      }, options.seconds ?? 20);
      if (!came || at === undefined) {
        if (n > 0 && brings !== undefined && (await this.until(brings, 1))) return;
        throw new Error(`cannot press ${what}: ${last}`);
      }
      await this.hand.tap([at.x, at.y]);
      if (brings === undefined) return;
      if (await this.until(brings, n === 0 ? 8 : 20)) return;
      last = "the press brought nothing";
      this.say(`  ${what}: the press brought nothing, once more`);
    }
    throw new Error(`pressed ${what}, and what it brings never came`);
  }

  /**
   * Waits for what the app has asked its service for. A machine at a standstill cuts a request short, and
   * the app then offers to ask again: it is asked once, as a learner would, and that stays a doubt.
   */
  async answered(brings: Thing, retry: Thing, what: string, seconds = 60): Promise<void> {
    const came = async () => (await this.has(brings)) || (await this.has(retry));
    await this.see(came, what, seconds);
    if (await this.has(brings)) return;
    this.doubt(`${what}: no answer, and asked for once more`);
    await this.press(retry, brings, { seconds });
  }

  /** Types into a field, which takes the focus by a press. */
  async write(field: Thing, text: string, shown: Until): Promise<void> {
    await this.press(field);
    await wait(400 * this.slow);
    await this.hand.type(text);
    await this.see(shown, `what is typed: ${text}`);
  }

  /** A step: what it does, then the screen once it is still, in a picture and in words. */
  async step(name: string, work: () => Promise<void>): Promise<void> {
    this.count += 1;
    const file = `${this.leg}-${String(this.count).padStart(2, "0")}-${name}`;
    try {
      await work();
      await this.calm();
    } catch (reason) {
      this.pictured = true;
      await this.keep(`${file}-FAILED`).catch(() => {});
      this.say(`  to press: ${(await this.names().catch(() => [])).join(" | ").slice(0, 1500)}`);
      throw new Error(`${file}: ${reason instanceof Error ? reason.message : reason}`);
    }
    await this.keep(file);
  }

  /** Looks at the screen as it stands. */
  look = (name: string) => this.step(name, async () => {});

  private async keep(file: string): Promise<void> {
    const asked = await this.hand.shot(`${this.language}/${file}`);
    // What went wrong since the last picture is told once, and to this look alone.
    const state = await this.ask<State>("state", { take: true });
    writeFileSync(join(this.out, `${file}.json`), JSON.stringify(state, null, 1));
    const found = [
      ...(asked === undefined ? [] : [`the system asks: ${asked}`]),
      ...state.errors.filter((one) => !this.own?.test(one)).map((one) => `error: ${one}`),
      ...state.doubts,
      ...(this.served.cut ? [] : state.lost).map((one) => `no answer: ${one}`),
      ...(state.lang === this.language ? [] : [`the page speaks ${state.lang}`]),
    ];
    this.say(`${file} ${state.hash} ${state.window.join("x")}`);
    for (const one of found) {
      this.doubts.push(`${file}: ${one}`);
      this.say(`  ? ${one}`);
    }
  }

  /** Turns the device and waits for the page's new window. */
  async turn(side: Side): Promise<void> {
    await this.hand.turn(side);
    await this.see(async () => {
      const [wide, high] = (await this.state()).window;
      return wide > high === (side === "side");
    }, `the page turned ${side}`);
  }

  /** The screen on its side, and up again. */
  async both(name: string): Promise<void> {
    await this.step(`${name}-side`, () => this.turn("side"));
    await this.step(`${name}-up`, () => this.turn("up"));
  }

  /** Opens a screen by its address, as a way the walk need not go by presses. */
  async go(hash: string): Promise<void> {
    await this.ask("go", { hash });
    await this.see(async () => (await this.state()).hash === hash, hash);
  }

  /**
   * Opens the app, and goes on once its page is there, however long the system is about it: nothing but
   * the end of the whole walk ends this wait. A long one is told of.
   */
  private async open(): Promise<void> {
    const at = Date.now();
    let over: ReturnType<typeof setTimeout> | undefined;
    const end = new Promise<never>((_, reject) => {
      if (this.end === undefined) return;
      const why = "the app had not opened by the end of the walk";
      over = setTimeout(() => reject(new Error(why)), this.end - at);
    });
    const page = this.eyes.another();
    try {
      await Promise.race([Promise.all([this.hand.launch(this.language), page]), end]);
    } finally {
      clearTimeout(over);
    }
    const ms = Date.now() - at;
    if (ms > LONG_STOP) this.late({ what: "the app was opening", at, ms });
  }

  /** A leg of the walk, on the app opened anew; what fails in it leaves the other legs. */
  async walk(leg: string, work: () => Promise<void>): Promise<Outcome> {
    this.leg = leg;
    this.count = 0;
    this.pictured = false;
    this.doubts = [];
    let failed: string | undefined;
    const began = Date.now();
    try {
      this.served.begin(`${this.language}/${leg}`);
      this.served.cut = false;
      await this.open();
      await work();
    } catch (reason) {
      failed = reason instanceof Error ? reason.message : String(reason);
      this.say(`FAILED ${failed}`);
      const last = `${leg}-${String(this.count).padStart(2, "0")}-FAILED`;
      if (!this.pictured) await this.keep(last).catch(() => {});
      this.tellAsked();
      await this.hand.turn("up").catch(() => {});
    }
    for (const miss of this.served.misses()) this.say(`  not recorded: ${miss}`);
    this.say(
      `${leg}: ${failed ? "FAILED" : "passed"}, ${this.count} steps, ${Math.round((Date.now() - began) / 1000)} s`,
    );
    return { leg, steps: this.count, doubts: this.doubts, ...(failed ? { failed } : {}) };
  }
}
