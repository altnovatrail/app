// The device's storage as the browser has it: IndexedDB, the origin's web storage and its clock. In
// the native shell the system may clear all of it and grants no persistent storage, so the work has
// its copy in the app's own files there (copy.ts).
import { workFiles } from "../shell/files.ts";
import { inShell } from "../shell/shell.ts";
import type { Backend } from "./backend.ts";
import { type CopyFiles, copiedBackend } from "./copy.ts";
import { Device } from "./device.ts";
import { indexedDbBackend } from "./idb.ts";

/** Clears one web storage; a browser that bars it has nothing of app's in it. */
function clear(storage: () => Storage): void {
  try {
    storage().clear();
  } catch {
    // Storage barred by the browser's settings: there is nothing to clear.
  }
}

/** The copy's backend, brought up to date as the page goes out of sight. */
function copiedInFiles(backend: Backend, files: CopyFiles): Backend {
  const hidden = () => document.visibilityState === "hidden";
  const copied = copiedBackend(backend, { files, hidden });
  document.addEventListener("visibilitychange", () => {
    if (hidden()) void copied.settle?.();
  });
  return copied;
}

/** The device's storage; `files` hold the copy of the work, the shell's in the shell alone. */
export function browserDevice(files: CopyFiles | undefined = inShell() ? workFiles : undefined) {
  const backend = indexedDbBackend(indexedDB);
  return new Device({
    backend: files === undefined ? backend : copiedInFiles(backend, files),
    webStorage: {
      clear() {
        clear(() => localStorage);
        clear(() => sessionStorage);
      },
    },
    now: Date.now,
  });
}

/** What the browser tells of keeping the site's data: the Storage Standard's API. */
export interface SiteStorage {
  /** The browser's estimate of the whole site, in bytes; none when it gives none. */
  estimate(): Promise<{ readonly usage: number; readonly quota: number } | undefined>;
  /** Whether the browser keeps the site's data until the user erases it; none when it can't say. */
  persisted(): Promise<boolean | undefined>;
  /** Asks the browser to keep it, on an adult's press or their first sign-in: whether it said yes. */
  persist(): Promise<boolean>;
}

/** The browser's: a browser without the API, or one that bars it, has nothing to tell. */
export const siteStorage: SiteStorage = {
  async estimate() {
    try {
      const { usage, quota } = (await navigator.storage?.estimate?.()) ?? {};
      return usage === undefined || quota === undefined ? undefined : { usage, quota };
    } catch {
      return undefined;
    }
  },
  async persisted() {
    try {
      return await navigator.storage?.persisted?.();
    } catch {
      return undefined;
    }
  },
  async persist() {
    try {
      return (await navigator.storage?.persist?.()) === true;
    } catch {
      return false;
    }
  },
};
