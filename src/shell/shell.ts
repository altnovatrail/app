// The native shell: the app for iOS carries the same build and opens it at an address of its own.
// This is the one place that knows it, and the rest of the code asks here — never the system or the
// browser's name, which an iPad gives as a Mac's. No DOM.

/** Where the page is open in the shell: Capacitor's own address, the same in every app on it. */
export const SHELL_ORIGIN = "capacitor://localhost";

/** Whether app is open in the native shell: by the origin given, or else by the page's own. */
export function inShell(origin: string | undefined = pageOrigin()): boolean {
  return origin === SHELL_ORIGIN;
}

/** The page's own origin; none in Node, where the scripts that build the shell's page read this. */
function pageOrigin(): string | undefined {
  return (globalThis as { location?: { readonly origin: string } }).location?.origin;
}
