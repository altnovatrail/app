// The app's temporary folder in the native shell, where WebKit leaves the file of a picked photo: the
// part in Swift, ios/App/App/TemporaryFiles.swift, empties it. On the site nothing answers the call.
import { askShell } from "./bridge.ts";

export async function emptyTemporary(): Promise<void> {
  await askShell("TemporaryFiles", "empty", {}).catch(() => {});
}
