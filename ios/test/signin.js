// The stand-ins behind the sign-in, in the page of the app as it was built: Google's window gives
// synthetic tokens in place of the part in Swift, and the sign-in service takes them. Everything
// else the page asks of the network fails, api too, but what this machine itself answers, as on the walk.
{
  const native = window.Capacitor.nativePromise;
  window.Capacitor.nativePromise = (plugin, method, options) =>
    plugin === "GoogleSignIn" && method === "open"
      ? Promise.resolve({ idToken: "synthetic-id-token", accessToken: "synthetic-access-token" })
      : native(plugin, method, options);
  const part = (value) => btoa(JSON.stringify(value)).replaceAll("=", "");
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: "synthetic", user_id: "synthetic", iat: now, auth_time: now, exp: now + 3600 };
  const idToken = `${part({ alg: "none" })}.${part(claims)}.x`;
  const fetched = window.fetch;
  const json = (value) => new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json" } });
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.hostname === "localhost") return fetched(input, init);
    if (url.host === "identitytoolkit.googleapis.com") {
      if (url.pathname.endsWith("accounts:signInWithIdp") && init.body.includes("synthetic-id-token")) {
        return json({ localId: "synthetic", idToken, refreshToken: "synthetic", expiresIn: "3600", providerId: "google.com" });
      }
      if (url.pathname.endsWith("accounts:lookup")) return json({ users: [{ localId: "synthetic" }] });
    }
    if (url.host === "securetoken.googleapis.com") {
      return json({ access_token: idToken, refresh_token: "synthetic", expires_in: "3600", token_type: "Bearer", user_id: "synthetic" });
    }
    throw new TypeError("no network in this test");
  };
}
