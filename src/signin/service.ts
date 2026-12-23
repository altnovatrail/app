// The sign-in service as app needs it: who is signed in, the sign-in window, the fresh sign-in of
// the same user, the sign-out, the ID tokens of the client of api and the language of the window.
// Firebase Auth gives it in the browser (firebase.ts); the tests give one of their own. No DOM.
import type { Tokens } from "../api/tokens.ts";

/** What came of the sign-in window. */
export type SignInResult =
  /**
   * Signed in. A fresh sign-in gives Google's own access token too, for the action it was asked
   * for: the account's deletion takes the link with Google back by it. It is kept nowhere.
   */
  | { readonly kind: "done"; readonly accessToken?: string }
  /** The window was closed, or another took its place: nothing to say. */
  | { readonly kind: "closed" }
  /** The window of a fresh sign-in was signed in by another user than the one signed in here. */
  | { readonly kind: "mismatch" }
  /** The browser did not open the window. */
  | { readonly kind: "blocked" }
  /** The network did not answer. */
  | { readonly kind: "offline" }
  /** The project of the sign-in service does not take this copy; `code` is its error. */
  | { readonly kind: "unconfigured"; readonly code: string }
  /** Anything else, by its code. */
  | { readonly kind: "unknown"; readonly code: string };

export interface SignInService extends Tokens {
  /**
   * The user signed in, by the sign-in service's own ID: `null` when nobody is, `undefined` until
   * the service has read its session.
   */
  user(): string | null | undefined;
  /** Calls `listener` when `user()` changes; gives what stops it. */
  subscribe(listener: () => void): () => void;
  /** Opens the sign-in window of Google, on a press. */
  signIn(): Promise<SignInResult>;
  /**
   * The sign-in window again for the user signed in, on a press, so that the tokens after it name a
   * sign-in api takes as fresh: deleting a profile asks one. Another user is refused, `mismatch`.
   */
  reauthenticate(): Promise<SignInResult>;
  /** The language of the sign-in window: the screen's. */
  setLanguage(language: string): void;
}
