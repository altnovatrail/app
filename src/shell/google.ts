// Google's sign-in in the native shell: the part in Swift, ios/App/App/GoogleSignIn.swift, opens the
// system's own window, which Google allows an app where it refuses a page inside one, and gives
// Google's tokens back to the page. The page calls it by the bridge Capacitor puts into the page
// itself, so no package of Capacitor is in the build the site serves.

/** Google's tokens of one sign-in: who signed in, and the right that the revocation takes back. */
export interface GoogleTokens {
  readonly idToken: string;
  readonly accessToken: string;
}

/** The page's side of Capacitor's bridge, as far as it is called here. */
interface Bridge {
  nativePromise(plugin: string, method: string, options: object): Promise<unknown>;
}

const failure = (code: string) => Object.assign(new Error(code), { code });

/**
 * Opens the window in a language, or in the one of the person's Google account without it. Rejects
 * with an error that has a `code`: `window-closed`, `no-network`, `no-client`, or one that only
 * names what went wrong.
 */
export async function askGoogle(language: string | null): Promise<GoogleTokens> {
  const page = globalThis as {
    navigator?: { readonly onLine?: boolean };
    Capacitor?: Partial<Bridge>;
  };
  // The system's window would open on an error page of its own.
  if (page.navigator?.onLine === false) throw failure("no-network");
  const bridge = page.Capacitor;
  if (typeof bridge?.nativePromise !== "function") throw failure("no-bridge");
  const answer = (await bridge.nativePromise(
    "GoogleSignIn",
    "open",
    language === null ? {} : { language },
  )) as Partial<Record<keyof GoogleTokens, unknown>> | null | undefined;
  const { idToken, accessToken } = answer ?? {};
  if (typeof idToken !== "string" || typeof accessToken !== "string") throw failure("no-tokens");
  return { idToken, accessToken };
}
