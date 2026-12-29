// Google's sign-in in the native shell: the part in Swift, ios/App/App/GoogleSignIn.swift, opens the
// system's own window, which Google allows an app where it refuses a page inside one, and gives
// Google's tokens back to the page.
import { askShell, failure } from "./bridge.ts";

/** Google's tokens of one sign-in: who signed in, and the right that the revocation takes back. */
export interface GoogleTokens {
  readonly idToken: string;
  readonly accessToken: string;
}

/**
 * Opens the window in a language, or in the one of the person's Google account without it. Rejects
 * with an error that has a `code`: `window-closed`, `no-network`, `no-client`, or one that only
 * names what went wrong.
 */
export async function askGoogle(language: string | null): Promise<GoogleTokens> {
  const page = globalThis as { navigator?: { readonly onLine?: boolean } };
  // The system's window would open on an error page of its own.
  if (page.navigator?.onLine === false) throw failure("no-network");
  const answer = (await askShell("GoogleSignIn", "open", language === null ? {} : { language })) as
    | Partial<Record<keyof GoogleTokens, unknown>>
    | null
    | undefined;
  const { idToken, accessToken } = answer ?? {};
  if (typeof idToken !== "string" || typeof accessToken !== "string") throw failure("no-tokens");
  return { idToken, accessToken };
}
