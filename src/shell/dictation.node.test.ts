// The page's side of the device's recognition of speech, on a stand-in for Capacitor's bridge.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heardOf } from "../voice/recognition.ts";
import { LAST_WORDS_MS, recognisesOnDevice, ShellRecognition } from "./dictation.ts";

/** A listening under way: what the shell tells it, and what the page asked and was told. */
function listen() {
  const asked: string[] = [];
  let told: (answer: unknown) => void = () => {};
  vi.stubGlobal("Capacitor", {
    nativePromise: async (_: string, method: string) => {
      asked.push(method);
    },
    nativeCallback: (
      plugin: string,
      method: string,
      options: object,
      callback: (answer: unknown) => void,
    ) => {
      expect([plugin, method, options]).toEqual(["Dictation", "listen", { language: "ru" }]);
      told = callback;
    },
  });
  const heard: string[] = [];
  const recognition = new ShellRecognition();
  recognition.lang = "ru";
  recognition.onaudiostart = () => heard.push("(sound)");
  recognition.onresult = (event) => heard.push(heardOf(event));
  recognition.onend = () => heard.push("(end)");
  recognition.start();
  return { recognition, asked, heard, tell: (answer: unknown) => told(answer) };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("recognisesOnDevice", () => {
  it("takes the shell's yes alone for one", async () => {
    const nativePromise = vi.fn(async (): Promise<unknown> => ({ available: true }));
    vi.stubGlobal("Capacitor", { nativePromise });
    expect(await recognisesOnDevice("en")).toBe(true);
    expect(nativePromise).toHaveBeenCalledExactlyOnceWith("Dictation", "available", {
      language: "en",
    });
    for (const answer of [{ available: false }, { available: "yes" }, {}, null, undefined]) {
      nativePromise.mockResolvedValueOnce(answer);
      expect(await recognisesOnDevice("en")).toBe(false);
    }
    nativePromise.mockRejectedValueOnce(new Error("refused"));
    expect(await recognisesOnDevice("en")).toBe(false);
    vi.unstubAllGlobals();
    expect(await recognisesOnDevice("en")).toBe(false);
  });
});

describe("ShellRecognition", () => {
  it("gives the sound, the words as they come and the end, and nothing after it", () => {
    const { recognition, asked, heard, tell } = listen();
    tell({ event: "audio" });
    tell({ event: "text", text: "почему" });
    tell({ event: "text", text: "почему двадцать" });
    recognition.stop();
    tell({ event: "text", text: "Почему двадцать?" });
    tell({ event: "end" });
    tell({ event: "text", text: "поздно" });
    vi.advanceTimersByTime(LAST_WORDS_MS);
    expect(heard).toEqual(["(sound)", "почему", "почему двадцать", "Почему двадцать?", "(end)"]);
    expect(recognition.missed).toBeUndefined();
    expect(asked).toEqual(["stop"]);
  });

  it("says why the device could not listen, by the reasons it knows", () => {
    for (const why of ["refused", "preparing", "unprepared"]) {
      const { recognition, heard, tell } = listen();
      tell({ event: "end", why });
      expect(heard).toEqual(["(end)"]);
      expect(recognition.missed).toBe(why);
    }
    const { recognition, tell } = listen();
    tell({ event: "end", why: "failed" });
    expect(recognition.missed).toBeUndefined();
  });

  it("ends at an answer of no form it knows, as the bridge's own refusal", () => {
    for (const answer of [null, undefined, {}, { event: "text" }, { event: "more" }]) {
      const { heard, tell } = listen();
      tell(answer);
      expect(heard).toEqual(["(end)"]);
    }
  });

  it("ends by itself where the last words do not come, and only the listening it was", () => {
    const { recognition, asked, heard } = listen();
    recognition.stop();
    vi.advanceTimersByTime(LAST_WORDS_MS - 1);
    recognition.stop();
    vi.advanceTimersByTime(LAST_WORDS_MS - 1);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(heard).toEqual(["(end)"]);
    expect(asked).toEqual(["stop", "stop", "cancel"]);
    // Nothing is left that would cut the next listening.
    vi.advanceTimersByTime(LAST_WORDS_MS * 2);
    recognition.abort();
    expect(asked).toHaveLength(3);
  });

  it("put away, says nothing more", () => {
    const { recognition, asked, heard, tell } = listen();
    recognition.stop();
    recognition.abort();
    tell({ event: "end" });
    vi.advanceTimersByTime(LAST_WORDS_MS);
    expect(heard).toEqual([]);
    expect(asked).toEqual(["stop", "cancel"]);
  });

  it("does not start where there is no shell", () => {
    vi.stubGlobal("Capacitor", {});
    expect(() => new ShellRecognition().start()).toThrow("no-bridge");
  });
});
