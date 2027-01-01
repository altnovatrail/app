// The app's own page in the system's Settings, where a refused camera is allowed again: the part in
// Swift, ios/App/App/SystemSettings.swift, opens it.
import { askShell } from "./bridge.ts";

export async function openSettings(): Promise<void> {
  await askShell("SystemSettings", "open", {}).catch(() => {});
}
