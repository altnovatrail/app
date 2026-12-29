// The page's side of the app's own files in the native shell, on a stand-in for Capacitor's bridge.
import { afterEach, describe, expect, it, vi } from "vitest";
import { workFiles } from "./files.ts";

const bridge = (answer: () => Promise<unknown>) => {
  const nativePromise = vi.fn(answer);
  vi.stubGlobal("Capacitor", { nativePromise });
  return nativePromise;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("workFiles", () => {
  it("asks the shell's part by its name, a folder whole where no file is named", async () => {
    const call = bridge(async () => ({ text: "kept" }));
    expect(await workFiles.read("f", "n")).toBe("kept");
    expect(call).toHaveBeenLastCalledWith("WorkFiles", "read", { folder: "f", name: "n" });
    await workFiles.write("f", "n", "new");
    const options = { folder: "f", name: "n", text: "new" };
    expect(call).toHaveBeenLastCalledWith("WorkFiles", "write", options);
    await workFiles.remove("f", "n");
    expect(call).toHaveBeenLastCalledWith("WorkFiles", "remove", { folder: "f", name: "n" });
    await workFiles.remove("f");
    expect(call).toHaveBeenLastCalledWith("WorkFiles", "remove", { folder: "f" });
  });

  it("gives the files listed, and leaves out what is none", async () => {
    const file = { folder: "f", name: "n" };
    bridge(async () => ({ files: [file, { folder: "f" }, null] }));
    expect(await workFiles.list()).toEqual([file]);
  });

  it("takes an answer of another form for a failure, never for no files", async () => {
    for (const answer of [undefined, null, {}, { files: "none", text: 1 }]) {
      bridge(async () => answer);
      await expect(workFiles.list()).rejects.toMatchObject({ code: "no-list" });
      await expect(workFiles.read("f", "n")).rejects.toMatchObject({ code: "no-text" });
    }
    vi.unstubAllGlobals();
    await expect(workFiles.list()).rejects.toMatchObject({ code: "no-bridge" });
  });

  it("passes on the shell's refusal", async () => {
    bridge(() => Promise.reject(Object.assign(new Error("full"), { code: "x 640" })));
    await expect(workFiles.write("f", "n", "t")).rejects.toMatchObject({ code: "x 640" });
  });
});
