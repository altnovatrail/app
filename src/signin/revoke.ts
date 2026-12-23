// The link "Sign in with Google" taken off the owner's Google account once api has deleted the
// account here: the sign-in service's own deletion leaves it. Google revokes everything granted to
// the project by one access token, which the fresh sign-in before the deletion gave, and which
// lives in memory alone, for that action. The request is a form's own, so no preflight goes before
// it, and Google's answer is read where Google lets the page read it.

/** Google's address of the revocation: `connect-src` names its origin. */
const REVOKE = "https://oauth2.googleapis.com/revoke";

/** How long the deletion waits for Google, under its cover. */
export const REVOKE_MS = 5_000;

/** Whether Google said the link is gone; no token, no answer in time or another answer is no. */
export async function revokeGoogle(accessToken: string | undefined): Promise<boolean> {
  if (accessToken === undefined) return false;
  try {
    const { ok } = await fetch(REVOKE, {
      method: "POST",
      body: new URLSearchParams({ token: accessToken }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(REVOKE_MS),
    });
    return ok;
  } catch {
    return false;
  }
}
