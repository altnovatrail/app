// A file handed to whoever asked for it: on the site to the browser's downloads, in the native shell
// to the system's window "Share" with its "Save to Files", for a link that downloads does nothing
// there and says nothing. WebKit writes the file into the app's temporary folder for that window and
// erases it as the window closes.
import { inShell } from "./shell.ts";

/** How long the file outlives the press that saved it: a browser may read it a moment later. */
const REVOKED_AFTER_MS = 60_000;

/**
 * What came of it: `handed` — given to the downloads, or to what was chosen in the window; `closed` —
 * the window was closed with nothing chosen; `failed` — no window opened.
 */
export type Handed = "handed" | "closed" | "failed";

/** Called within the press itself: neither a download nor the window comes without one. */
export async function saveFile(file: Blob, name: string, shell = inShell()): Promise<Handed> {
  if (shell) return share(file, name);
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKED_AFTER_MS);
  return "handed";
}

async function share(file: Blob, name: string): Promise<Handed> {
  try {
    await navigator.share({ files: [new File([file], name, { type: file.type })] });
    return "handed";
  } catch (error) {
    const why = error instanceof DOMException ? error.name : "";
    // InvalidStateError is a second press while the window is open.
    return why === "AbortError" || why === "InvalidStateError" ? "closed" : "failed";
  }
}
