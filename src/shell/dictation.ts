// The microphone of the tutor's field in the native shell: the page's side of the part in Swift,
// ios/App/App/Dictation.swift, which recognises speech on the device alone and gives the page text.
// It has the shape of the browser's recognition, so that the one microphone of
// src/voice/dictation.ts drives both.
import type { Recognition, RecognitionEvent } from "../voice/recognition.ts";
import { askShell, hearShell } from "./bridge.ts";

const PART = "Dictation";

/**
 * How long the device may take for its last words after Stop: past it the listening has ended all the
 * same, with what came before.
 */
export const LAST_WORDS_MS = 5000;

/**
 * Why the device could not listen at all: `refused` — it has the microphone closed to the app;
 * `preparing` — it recognises the language, and is downloading the model it does so with;
 * `unprepared` — that download failed.
 */
export type Missed = (typeof MISSED)[number];
const MISSED = ["refused", "preparing", "unprepared"] as const;

/** Whether the device recognises a language itself; false where nothing answers. */
export async function recognisesOnDevice(language: string): Promise<boolean> {
  const answer = (await askShell(PART, "available", { language }).catch(() => undefined)) as
    | { readonly available?: unknown }
    | null
    | undefined;
  return answer?.available === true;
}

/** One listening of the device, of its own from `start` to `onend`. */
export class ShellRecognition implements Recognition {
  lang = "";
  // It always gives the words as they come, and listens until Stop.
  interimResults = true;
  continuous = true;
  onresult: ((event: RecognitionEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onend: (() => void) | null = null;
  onaudiostart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  /** Why it could not listen, once it has ended without. */
  missed: Missed | undefined;
  #over = false;
  #late: ReturnType<typeof setTimeout> | undefined;

  start(): void {
    hearShell(PART, "listen", { language: this.lang }, (answer) => this.#told(answer));
  }

  stop(): void {
    ask("stop");
    clearTimeout(this.#late);
    this.#late = setTimeout(() => {
      ask("cancel");
      this.#end();
    }, LAST_WORDS_MS);
  }

  abort(): void {
    if (this.#over) return;
    this.#over = true;
    clearTimeout(this.#late);
    ask("cancel");
  }

  #end(): void {
    if (this.#over) return;
    this.#over = true;
    clearTimeout(this.#late);
    this.onend?.();
  }

  #told(answer: unknown): void {
    if (this.#over) return;
    const { event, text, why } = (answer ?? {}) as Partial<
      Record<"event" | "text" | "why", unknown>
    >;
    if (event === "audio") this.onaudiostart?.();
    else if (event === "text" && typeof text === "string") {
      this.onresult?.({ results: [[{ transcript: text }]] });
    } else {
      // The end, or an answer of no form this build knows: nothing more is heard either way.
      this.missed = MISSED.find((known) => known === why);
      this.#end();
    }
  }
}

const ask = (method: string) => void askShell(PART, method, {}).catch(() => {});
