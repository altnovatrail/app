// How long a widget that has been silent is loaded anew: by whether its page, opened out of sight, has come.
import { afterEach, describe, expect, it, vi } from "vitest";
import { slowWidget } from "./slow.ts";

const frame = () => document.querySelector<HTMLIFrameElement>("iframe[hidden]");
const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
const page = () => URL.createObjectURL(new Blob(["<p>a widget"], { type: "text/html" }));

afterEach(() => {
  vi.useRealTimers();
});

describe("a widget that has been silent", () => {
  it("is loaded anew while its page has not come, for a minute", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const slow = slowWidget(page());
    expect(frame()?.getAttribute("sandbox")).toBe("allow-scripts");
    expect(slow.again()).toBe(true);
    pass(50_000);
    expect(slow.again()).toBe(true);
    pass(11_000);
    expect(slow.again()).toBe(false);
    // Asked for by the learner, it has another.
    slow.asked();
    expect(slow.again()).toBe(true);
    slow.end();
    expect(frame()).toBeNull();
  });

  it("has its own time once the page has come, and no more than that", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const slow = slowWidget(page());
    await new Promise((resolve) => frame()?.addEventListener("load", resolve));
    pass(4_000);
    expect(slow.again()).toBe(true);
    pass(2_000);
    expect(slow.again()).toBe(false);
    slow.asked();
    expect(slow.again()).toBe(false);
    slow.end();
  });
});
