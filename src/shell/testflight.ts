// The way to a newer build of the app for iOS: the part in Swift, ios/App/App/TestFlight.swift, opens
// TestFlight, or its page in the App Store on a device without it.
import { askShell } from "./bridge.ts";

/** Opens TestFlight; whether anything opened. */
export async function openTestFlight(): Promise<boolean> {
  const answer = (await askShell("TestFlight", "open", {}).catch(() => undefined)) as
    | { readonly opened?: unknown }
    | null
    | undefined;
  return answer?.opened === true;
}
