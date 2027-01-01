// The shell's files in memory, for the tests of the work's copy: with what they make happen — a
// full disk, files that cannot be listed or erased, one that cannot be read.
import { byCodeUnits } from "../export/schema.ts";
import type { CopyFile, CopyFiles } from "../storage/copy.ts";

export class MemoryFiles implements CopyFiles {
  /** The texts by folder and name. */
  readonly folders = new Map<string, Map<string, string>>();
  /** What was written, in order, as `folder/name`. */
  readonly written: string[] = [];
  readonly refuse = { list: false, read: false, write: false, remove: false };
  private refused(what: keyof MemoryFiles["refuse"]): void {
    if (this.refuse[what]) throw Object.assign(new Error(what), { code: "refused" });
  }

  async list(): Promise<readonly CopyFile[]> {
    this.refused("list");
    return [...this.folders].flatMap(([folder, files]) =>
      [...files.keys()].map((name) => ({ folder, name })),
    );
  }

  async read(folder: string, name: string): Promise<string> {
    this.refused("read");
    const file = this.folders.get(folder)?.get(name);
    if (file === undefined) throw new Error("no such file");
    return file;
  }

  async write(folder: string, name: string, text: string): Promise<void> {
    this.refused("write");
    this.written.push(`${folder}/${name}`);
    const files = this.folders.get(folder) ?? new Map();
    this.folders.set(folder, files.set(name, text));
  }

  async remove(folder: string, name?: string): Promise<void> {
    this.refused("remove");
    if (name === undefined) this.folders.delete(folder);
    else this.folders.get(folder)?.delete(name);
  }

  /** The names of a folder's files, in order. */
  names(folder: string): string[] {
    return [...(this.folders.get(folder)?.keys() ?? [])].sort(byCodeUnits);
  }
}
