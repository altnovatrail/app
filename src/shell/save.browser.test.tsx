// A file handed over: to the browser's downloads on the site, and in the shell to the system's
// window, of which the browsers here have a stand-in.
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveFile } from "./save.ts";

const FILE = new Blob(["PK"], { type: "application/zip" });

/** `navigator.share` as the shell has it; Firefox has none of its own to spy on. */
function withShare(share: ((data: ShareData) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, "share", { value: share, configurable: true });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
});

describe("saveFile", () => {
  it("on the site downloads the file by its name, and asks for no window", async () => {
    const share = vi.fn(async () => {});
    withShare(share);
    const saved: { name: string; url: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ name: this.download, url: this.href });
    });
    expect(await saveFile(FILE, "export.zip")).toBe("handed");
    expect(saved.map(({ name }) => name)).toEqual(["export.zip"]);
    expect(await (await fetch(saved[0]?.url ?? "")).text()).toBe("PK");
    expect(share).not.toHaveBeenCalled();
  });

  it("in the shell gives the system's window the file alone, and downloads nothing", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const share = vi.fn(async (_: ShareData) => {});
    withShare(share);
    // The window comes from a press alone, so nothing may be awaited before it.
    const handed = saveFile(FILE, "export.zip", true);
    expect(share).toHaveBeenCalledOnce();
    expect(await handed).toBe("handed");
    const data = share.mock.calls[0]?.[0];
    expect(Object.keys(data ?? {})).toEqual(["files"]);
    const [file] = data?.files ?? [];
    expect(file).toMatchObject({ name: "export.zip", type: "application/zip" });
    expect(await file?.text()).toBe("PK");
    expect(click).not.toHaveBeenCalled();
  });

  it("tells a window closed with nothing chosen from one that never opened", async () => {
    const refusing = (name: string) =>
      withShare(() => Promise.reject(new DOMException("refused", name)));
    refusing("AbortError");
    expect(await saveFile(FILE, "export.zip", true)).toBe("closed");
    refusing("InvalidStateError");
    expect(await saveFile(FILE, "export.zip", true)).toBe("closed");
    refusing("NotAllowedError");
    expect(await saveFile(FILE, "export.zip", true)).toBe("failed");
    withShare(undefined);
    expect(await saveFile(FILE, "export.zip", true)).toBe("failed");
  });
});
