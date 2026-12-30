// The shape of a recognition of speech, the browser's own and the native shell's alike.

/** The part of the browser's recognition the microphone uses. */
export interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  /** Recognise on the device alone: where the browser has the property, and offers it. */
  processLocally?: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** A result of the recognition: every phrase of this listening so far, each its best reading. */
export interface RecognitionEvent {
  readonly results: ArrayLike<ArrayLike<{ readonly transcript: string }>>;
}

/** What the learner said in one listening: its phrases one after another. */
export function heardOf(event: RecognitionEvent): string {
  return Array.from(event.results, (result) => result[0]?.transcript ?? "")
    .join("")
    .trim();
}
