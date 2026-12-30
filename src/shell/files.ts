// The app's own files in the native shell, where the copy of the work lies: the page's side of the
// part in Swift, ios/App/App/WorkFiles.swift. It keeps texts by folder and name in one folder of the
// app, marked to stay out of backups, and knows nothing of what they hold.
import type { CopyFile, CopyFiles } from "../storage/copy.ts";
import { askShell, failure } from "./bridge.ts";

const ask = (method: string, options: object) => askShell("WorkFiles", method, options);

/** A file as the shell lists it; anything else is none. */
function fileOf(listed: unknown): readonly CopyFile[] {
  const { folder, name } = (listed ?? {}) as Partial<Record<keyof CopyFile, unknown>>;
  return typeof folder === "string" && typeof name === "string" ? [{ folder, name }] : [];
}

export const workFiles: CopyFiles = {
  async list() {
    const { files } = ((await ask("list", {})) ?? {}) as { readonly files?: unknown };
    // No list is no answer, never "nothing is kept": what is not listed would be taken for gone.
    if (!Array.isArray(files)) throw failure("no-list");
    return files.flatMap(fileOf);
  },
  async read(folder, name) {
    const { text } = ((await ask("read", { folder, name })) ?? {}) as { readonly text?: unknown };
    if (typeof text !== "string") throw failure("no-text");
    return text;
  },
  async write(folder, name, text) {
    await ask("write", { folder, name, text });
  },
  async remove(folder, name) {
    await ask("remove", name === undefined ? { folder } : { folder, name });
  },
};
