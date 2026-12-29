// The adapter of Firebase Auth on mocks of its packages: the parameters of the file
// explicitly, indexedDBLocalPersistence alone and the popup resolver, Google's window — the popup of
// a browser and the native shell's own —, the language of the window, the tokens, and what each
// error of the window comes to; and, as Vitest runs it
// with import.meta.env.DEV, the local build's sign-in by the development token.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  languageCode: null as string | null,
  currentUser: null as null | {
    uid?: string;
    getIdToken: (refresh: boolean) => Promise<string>;
  },
  listener: undefined as undefined | ((user: { uid: string } | null) => void),
}));
const calls = vi.hoisted(() => ({
  app: [] as unknown[],
  auth: [] as unknown[],
  popup: 0,
  reauth: [] as unknown[],
  custom: [] as string[],
}));
// The native shell's window and what Firebase says of its tokens.
const shell = vi.hoisted(() => ({
  asked: [] as (string | null)[],
  closed: undefined as unknown,
  refused: undefined as unknown,
  signed: [] as unknown[],
}));
const popup = vi.hoisted(() => ({ error: undefined as unknown }));
const custom = vi.hoisted(() => ({
  error: undefined as unknown,
  uid: undefined as string | undefined,
}));
const reauth = vi.hoisted(() => ({
  error: undefined as unknown,
  signed: undefined as { accessToken?: string } | undefined,
}));

vi.mock("../shell/google.ts", () => ({
  askGoogle: async (language: string | null) => {
    shell.asked.push(language);
    if (shell.closed !== undefined) throw shell.closed;
    return { idToken: "synthetic-id-token", accessToken: "synthetic-access-token" };
  },
}));
vi.mock("@firebase/app", () => ({
  initializeApp: (options: unknown) => {
    calls.app.push(options);
    return { name: "[DEFAULT]" };
  },
}));
vi.mock("@firebase/auth", () => ({
  indexedDBLocalPersistence: { type: "LOCAL" },
  browserPopupRedirectResolver: { resolver: true },
  GoogleAuthProvider: class {
    readonly providerId = "google.com";
    static credential(idToken: string, accessToken: string) {
      return { idToken, accessToken };
    }
    static credentialFromResult(signed: { accessToken?: string } | undefined) {
      return signed === undefined ? null : { accessToken: signed.accessToken };
    }
  },
  initializeAuth: (_app: unknown, deps: unknown) => {
    calls.auth.push(deps);
    return auth;
  },
  onAuthStateChanged: (_auth: unknown, listener: (user: { uid: string } | null) => void) => {
    auth.listener = listener;
    return () => {};
  },
  signInWithPopup: async (_auth: unknown, provider: { providerId: string }) => {
    calls.popup += 1;
    expect(provider.providerId).toBe("google.com");
    if (popup.error !== undefined) throw popup.error;
  },
  reauthenticateWithPopup: async (user: unknown, provider: { providerId: string }) => {
    calls.reauth.push(user);
    expect(provider.providerId).toBe("google.com");
    if (reauth.error !== undefined) throw reauth.error;
    return reauth.signed;
  },
  signInWithCredential: async (_auth: unknown, credential: unknown) => {
    shell.signed.push(credential);
    if (shell.refused !== undefined) throw shell.refused;
  },
  reauthenticateWithCredential: async (user: unknown, credential: unknown) => {
    shell.signed.push([user, credential]);
    if (shell.refused !== undefined) throw shell.refused;
  },
  signInWithCustomToken: async (_auth: unknown, token: string) => {
    calls.custom.push(token);
    if (custom.error !== undefined) throw custom.error;
    if (custom.uid !== undefined)
      auth.currentUser = { uid: custom.uid, getIdToken: async () => "t" };
  },
  signOut: async () => {
    auth.listener?.(null);
  },
}));

// The development server: no token unless a test gives one.
const server = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.stubGlobal("fetch", async (path: string) =>
  path === "/__novatrail/custom-token" && server.token !== undefined
    ? new Response(server.token, { headers: { "Content-Type": "text/plain" } })
    : new Response(null, { status: 404 }),
);

const { firebaseSignIn, resultOf } = await import("./firebase.ts");

const SIGN_IN = {
  service: "firebase",
  apiKey: "synthetic-web-api-key",
  authDomain: "example-project.firebaseapp.com",
  projectId: "example-project",
  appId: "synthetic-web-app-id",
};

beforeEach(() => {
  calls.app.length = 0;
  calls.auth.length = 0;
  calls.custom.length = 0;
  calls.popup = 0;
  calls.reauth.length = 0;
  popup.error = undefined;
  custom.error = undefined;
  custom.uid = undefined;
  reauth.error = undefined;
  reauth.signed = undefined;
  server.token = undefined;
  auth.currentUser = null;
  auth.languageCode = null;
  shell.asked.length = 0;
  shell.signed.length = 0;
  shell.closed = undefined;
  shell.refused = undefined;
});

describe("firebaseSignIn", () => {
  it("starts Firebase with the file's parameters, the persistence in IndexedDB and the popup", () => {
    firebaseSignIn(SIGN_IN);
    expect(calls.app).toEqual([
      {
        apiKey: "synthetic-web-api-key",
        authDomain: "example-project.firebaseapp.com",
        projectId: "example-project",
        appId: "synthetic-web-app-id",
      },
    ]);
    expect(calls.auth).toEqual([
      { persistence: [{ type: "LOCAL" }], popupRedirectResolver: { resolver: true } },
    ]);
  });

  it("starts Firebase in the native shell without the popup, whose script fails at its address", () => {
    firebaseSignIn(SIGN_IN, true);
    expect(calls.auth).toEqual([{ persistence: [{ type: "LOCAL" }] }]);
  });

  it("tells who is signed in once Firebase has read its session, and of each change", async () => {
    const service = firebaseSignIn(SIGN_IN);
    const heard = vi.fn();
    const stop = service.subscribe(heard);
    expect(service.user()).toBeUndefined();
    auth.listener?.({ uid: "uid-1" });
    auth.listener?.({ uid: "uid-1" });
    expect(service.user()).toBe("uid-1");
    expect(heard).toHaveBeenCalledOnce();
    await service.signOut();
    expect(service.user()).toBeNull();
    stop();
    auth.listener?.({ uid: "uid-2" });
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("gives the token of the user, refreshed when asked, and none without one or when it fails", async () => {
    const service = firebaseSignIn(SIGN_IN);
    expect(await service.token(false)).toBeUndefined();
    const asked: boolean[] = [];
    auth.currentUser = {
      getIdToken: async (refresh) => {
        asked.push(refresh);
        return refresh ? "fresh" : "token";
      },
    };
    expect(await service.token(false)).toBe("token");
    expect(await service.token(true)).toBe("fresh");
    expect(asked).toEqual([false, true]);
    auth.currentUser = {
      getIdToken: async () => {
        throw new Error("network");
      },
    };
    expect(await service.token(true)).toBeUndefined();
  });

  it("opens Google's window in the language of the screen", async () => {
    const service = firebaseSignIn(SIGN_IN);
    service.setLanguage("ru");
    expect(auth.languageCode).toBe("ru");
    expect(await service.signIn()).toEqual({ kind: "done" });
    popup.error = { code: "auth/popup-blocked" };
    expect(await service.signIn()).toEqual({ kind: "blocked" });
    expect(calls.custom).toEqual([]);
  });

  it("in the local build, signs in by the development server's token, without the window", async () => {
    const service = firebaseSignIn(SIGN_IN);
    server.token = "header.payload.signature\n";
    expect(await service.signIn()).toEqual({ kind: "done" });
    expect(calls.custom).toEqual(["header.payload.signature"]);
    expect(calls.popup).toBe(0);
    custom.error = { code: "auth/network-request-failed" };
    expect(await service.signIn()).toEqual({ kind: "offline" });
    expect(calls.popup).toBe(0);
  });

  it("signs the same user in again in Google's window, and refreshes the token after it", async () => {
    const service = firebaseSignIn(SIGN_IN);
    expect(await service.reauthenticate()).toEqual({ kind: "unknown", code: "no-user" });
    const refreshed: boolean[] = [];
    const user = {
      uid: "uid-1",
      getIdToken: async (refresh: boolean) => {
        refreshed.push(refresh);
        return "fresh";
      },
    };
    auth.currentUser = user;
    expect(await service.reauthenticate()).toEqual({ kind: "done" });
    expect(calls.reauth).toEqual([user]);
    expect(refreshed).toEqual([true]);
    // Google's own token, which ends the account's link with Google, comes with the answer alone.
    reauth.signed = { accessToken: "synthetic-access-token" };
    expect(await service.reauthenticate()).toEqual({
      kind: "done",
      accessToken: "synthetic-access-token",
    });
    refreshed.length = 1;
    reauth.error = { code: "auth/user-mismatch" };
    expect(await service.reauthenticate()).toEqual({ kind: "mismatch" });
    reauth.error = { code: "auth/popup-closed-by-user" };
    expect(await service.reauthenticate()).toEqual({ kind: "closed" });
    expect(refreshed).toEqual([true]);
  });

  it("in the local build, signs in again by the development token, and only as the same user", async () => {
    const service = firebaseSignIn(SIGN_IN);
    auth.currentUser = { uid: "uid-1", getIdToken: async () => "t" };
    server.token = "header.payload.signature";
    custom.uid = "uid-1";
    expect(await service.reauthenticate()).toEqual({ kind: "done" });
    custom.uid = "uid-2";
    expect(await service.reauthenticate()).toEqual({ kind: "mismatch" });
    expect(calls.custom).toHaveLength(2);
    expect(calls.reauth).toEqual([]);
  });
});

describe("firebaseSignIn in the native shell", () => {
  const TOKENS = { idToken: "synthetic-id-token", accessToken: "synthetic-access-token" };

  it("signs in by the tokens of the system's window, in the language of the screen", async () => {
    const service = firebaseSignIn(SIGN_IN, true);
    service.setLanguage("ru");
    expect(await service.signIn()).toEqual({ kind: "done" });
    expect(shell.asked).toEqual(["ru"]);
    expect(shell.signed).toEqual([TOKENS]);
    expect(calls.popup).toBe(0);
  });

  it("signs the same user in again, refreshes the token and gives Google's for the revocation", async () => {
    const service = firebaseSignIn(SIGN_IN, true);
    const refreshed: boolean[] = [];
    const user = {
      uid: "uid-1",
      getIdToken: async (refresh: boolean) => {
        refreshed.push(refresh);
        return "fresh";
      },
    };
    auth.currentUser = user;
    expect(await service.reauthenticate()).toEqual({
      kind: "done",
      accessToken: "synthetic-access-token",
    });
    expect(shell.signed).toEqual([[user, TOKENS]]);
    expect(refreshed).toEqual([true]);
    expect(calls.reauth).toEqual([]);
    shell.refused = { code: "auth/user-mismatch" };
    expect(await service.reauthenticate()).toEqual({ kind: "mismatch" });
    expect(refreshed).toEqual([true]);
  });

  it("says a closed window, no network and a client the project does not know as on the site", async () => {
    const service = firebaseSignIn(SIGN_IN, true);
    auth.currentUser = { uid: "uid-1", getIdToken: async () => "t" };
    for (const [code, result] of [
      ["window-closed", { kind: "closed" }],
      ["no-network", { kind: "offline" }],
      ["no-client", { kind: "unconfigured", code: "no-client" }],
      ["client-refused", { kind: "unconfigured", code: "client-refused" }],
      ["no-window", { kind: "unknown", code: "no-window" }],
    ] as const) {
      shell.closed = { code };
      expect(await service.signIn(), code).toEqual(result);
      expect(await service.reauthenticate(), code).toEqual(result);
    }
    expect(shell.signed).toEqual([]);
    shell.closed = undefined;
    for (const [code, result] of [
      ["auth/invalid-credential", { kind: "unconfigured", code: "client-refused" }],
      ["auth/network-request-failed", { kind: "offline" }],
      ["auth/operation-not-allowed", { kind: "unconfigured", code: "operation-not-allowed" }],
    ] as const) {
      shell.refused = { code };
      expect(await service.signIn(), code).toEqual(result);
      expect(await service.reauthenticate(), code).toEqual(result);
    }
  });
});

describe("resultOf", () => {
  it("reads each error of the window by its code", () => {
    expect(resultOf({ code: "auth/popup-closed-by-user" })).toEqual({ kind: "closed" });
    expect(resultOf({ code: "auth/cancelled-popup-request" })).toEqual({ kind: "closed" });
    expect(resultOf({ code: "auth/user-cancelled" })).toEqual({ kind: "closed" });
    expect(resultOf({ code: "auth/network-request-failed" })).toEqual({ kind: "offline" });
    expect(resultOf({ code: "auth/user-mismatch" })).toEqual({ kind: "mismatch" });
    expect(resultOf({ code: "auth/unauthorized-domain" })).toEqual({
      kind: "unconfigured",
      code: "unauthorized-domain",
    });
    expect(resultOf({ code: "auth/invalid-api-key" }).kind).toBe("unconfigured");
    expect(resultOf({ code: "auth/operation-not-allowed" }).kind).toBe("unconfigured");
    expect(resultOf({ code: "auth/internal-error" })).toEqual({
      kind: "unknown",
      code: "internal-error",
    });
    expect(resultOf({ code: "auth/toString" })).toEqual({ kind: "unknown", code: "toString" });
    expect(resultOf(new Error("no code"))).toEqual({ kind: "unknown", code: "unknown" });
    expect(resultOf(null)).toEqual({ kind: "unknown", code: "unknown" });
  });
});
