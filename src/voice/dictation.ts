// The microphone of the tutor's field: the browser's recognition of speech,
// `SpeechRecognition` or WebKit's `webkitSpeechRecognition`, which turns what the learner says into
// text in the field — the interim text while it listens, the final once it stops —, and the learner
// reads it and corrects it before Send. The app asks the browser to recognise on the device where
// it offers that; where it runs is the browser's all the same, and the app gets text alone. A
// browser without it, as Firefox, draws no microphone.
//
// In the native shell the browser's own is never used, since where it runs is not the app's to say:
// there it is the device's, of src/shell/dictation.ts, which sends no sound anywhere, and a language
// the device does not recognise itself has no microphone.
//
// A press stops what the app is saying, and where the browser has nothing to ask first — no
// `available`, as WebKit — starts the recognition within the press itself. A listening never hangs
// on "Listening…": one with no sound NO_AUDIO_MS after its start ends as one that heard nothing,
// but only once the browser has the microphone granted — a prompt for it waits for the learner,
// however long —; one whose sound began and gave no word NO_WORDS_MS later, too.
import { useEffect, useRef, useState } from "react";
import { type Missed, recognisesOnDevice, ShellRecognition } from "../shell/dictation.ts";
import { inShell } from "../shell/shell.ts";
import { heardOf, type Recognition } from "./recognition.ts";
import { useSpeech } from "./VoicingContext.tsx";

/** How long a started recognition may go with no sound before it counts as one that heard nothing. */
export const NO_AUDIO_MS = 3000;

/**
 * How long a recognition may hear sound, or speech, with no word before it counts as one that heard
 * nothing: long enough for a learner who thinks before speaking.
 */
export const NO_WORDS_MS = 10_000;

type RecognitionClass = (new () => Recognition) & {
  /** Whether the browser can recognise the languages, on the device alone if asked. */
  available?: (options: {
    readonly langs: readonly string[];
    readonly processLocally: boolean;
  }) => Promise<string>;
};

/** Whether the browser can recognise the language on the device alone. */
async function onDevice(Class: RecognitionClass, language: string): Promise<boolean> {
  try {
    return (await Class.available?.({ langs: [language], processLocally: true })) === "available";
  } catch {
    return false;
  }
}

/** The browser's recognition, or none where it has none. */
export function recognitionClass(): RecognitionClass | undefined {
  const scope = globalThis as {
    SpeechRecognition?: RecognitionClass;
    webkitSpeechRecognition?: RecognitionClass;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

/**
 * The recognition for a language: the browser's own, or in the native shell the device's, once the
 * shell has said that the device recognises the language; none is asked for where none is wanted.
 */
function useRecognition(
  language: string,
  wanted: boolean,
  shell: boolean,
): RecognitionClass | undefined {
  const [onDevice, setOnDevice] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!shell || !wanted) return;
    let gone = false;
    void recognisesOnDevice(language).then((can) => {
      if (!gone) setOnDevice(can ? language : undefined);
    });
    return () => {
      gone = true;
    };
  }, [language, wanted, shell]);
  if (!wanted) return undefined;
  if (!shell) return recognitionClass();
  return onDevice === language ? ShellRecognition : undefined;
}

/**
 * The microphone: `start` listens in `language` and gives each reading to `onText`, the whole of
 * this listening so far; `stop` ends it, and `onEnd` comes once it has ended, by Stop, by the
 * browser, or by a failure, with whether anything was heard and, in the native shell, why the
 * device could not listen at all. An unmount, or `off`, puts the listening away with nothing more
 * said. It is `available` where the microphone is `wanted` and there is a recognition for it.
 * `start` stops what the app is saying first; a listening with no sound `NO_AUDIO_MS` after it
 * began, the microphone granted, or with sound and no word `NO_WORDS_MS` after the sound began, ends
 * as one that heard nothing.
 */
export function useDictation({
  language,
  wanted,
  off,
  onText,
  onEnd,
  shell = inShell(),
}: {
  readonly language: string;
  /** The microphone may stand at all: a child has none. */
  readonly wanted: boolean;
  readonly off: boolean;
  readonly onText: (heard: string) => void;
  readonly onEnd: (heard: boolean, missed?: Missed) => void;
  /** In the native shell, whose device recognises speech itself. */
  readonly shell?: boolean;
}) {
  const Class = useRecognition(language, wanted, shell);
  const speech = useSpeech();
  const [listening, setListening] = useState(false);
  const live = useRef<Recognition | undefined>(undefined);
  const deaf = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The recognitions started: one is asked whether it can recognise on the device first.
  const began = useRef(new WeakSet<Recognition>()).current;
  // Whether the browser has the microphone granted: unknown counts as not, so no prompt is cut short.
  const granted = useRef(false);
  useEffect(() => {
    // The shell asks for the microphone itself, and what the page knows of it says nothing there.
    if (shell) return;
    let status: PermissionStatus | undefined;
    let gone = false;
    const read = () => {
      granted.current = status?.state === "granted";
    };
    void (async () => {
      try {
        status = await navigator.permissions?.query({ name: "microphone" as PermissionName });
        if (gone) return;
        read();
        status?.addEventListener("change", read);
      } catch {
        // A browser that does not say: the timer stays off.
      }
    })();
    return () => {
      gone = true;
      status?.removeEventListener("change", read);
    };
  }, [shell]);
  // The callbacks of the render the recognition ends in, not of the one it began in.
  const callbacks = useRef({ onText, onEnd });
  callbacks.current = { onText, onEnd };
  const unwatch = () => {
    clearTimeout(deaf.current);
    deaf.current = undefined;
  };
  /** Puts `recognition` away as one that heard nothing `ms` from now, unless watched again. */
  const watch = (recognition: Recognition, ms: number) => {
    unwatch();
    deaf.current = setTimeout(() => {
      if (live.current !== recognition) return;
      put();
      callbacks.current.onEnd(false);
    }, ms);
  };
  const put = () => {
    unwatch();
    const was = live.current;
    live.current = undefined;
    if (was === undefined) return;
    was.onresult = null;
    was.onerror = null;
    was.onend = null;
    was.onaudiostart = null;
    was.onspeechstart = null;
    was.abort();
    setListening(false);
  };
  // The field going off or on, and the unmount, put the listening away.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs on `off` and at the unmount.
  useEffect(() => put, [off]);
  const ended = (recognition: Recognition, heard: boolean, missed?: Missed) => {
    if (live.current !== recognition) return;
    unwatch();
    live.current = undefined;
    setListening(false);
    callbacks.current.onEnd(heard, missed);
  };
  const start = () => {
    if (Class === undefined || live.current !== undefined) return;
    speech.stop();
    const recognition = new Class();
    recognition.lang = language;
    recognition.interimResults = true;
    // It listens until Stop, through the learner's pauses.
    recognition.continuous = true;
    let heard = false;
    recognition.onaudiostart = () => watch(recognition, NO_WORDS_MS);
    // Speech, with or without the sound's event before it, gives the words their time again.
    recognition.onspeechstart = () => watch(recognition, NO_WORDS_MS);
    // A result with no word leaves the watch on: WebKit gives one where it hears sound and no word.
    recognition.onresult = (event) => {
      const text = heardOf(event);
      if (text === "") return;
      unwatch();
      heard = true;
      callbacks.current.onText(text);
    };
    recognition.onerror = () => {};
    recognition.onend = () =>
      ended(
        recognition,
        heard,
        recognition instanceof ShellRecognition ? recognition.missed : undefined,
      );
    live.current = recognition;
    setListening(true);
    const begin = (local: boolean) => {
      // Stopped, or put away, before it began.
      if (live.current !== recognition) return;
      if (local) recognition.processLocally = true;
      began.add(recognition);
      // Set before the start, so that a sound the start reports at once clears it.
      if (granted.current) watch(recognition, NO_AUDIO_MS);
      try {
        recognition.start();
      } catch {
        // Started already elsewhere, or refused at once: nothing was heard.
        ended(recognition, false);
      }
    };
    if (Class.available === undefined) begin(false);
    else void onDevice(Class, language).then(begin);
  };
  const stop = () => {
    const now = live.current;
    if (now === undefined) return;
    // Stop before it began: it ends with nothing heard.
    if (!began.has(now)) {
      ended(now, false);
      return;
    }
    now.stop();
  };
  return { available: Class !== undefined, listening, start, stop };
}
