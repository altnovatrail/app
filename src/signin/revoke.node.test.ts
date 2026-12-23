// The revocation of Google's link: what goes to Google, and what of its answers says the link is gone.
import { afterEach, describe, expect, it, vi } from "vitest";
import { revokeGoogle } from "./revoke.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the revocation of the link with Google", () => {
  it("sends the token as a form, with no cookie and no referrer, and takes Google's yes", async () => {
    const google = vi.fn(async (_input: string, _init: RequestInit) => new Response(null));
    vi.stubGlobal("fetch", google);
    expect(await revokeGoogle("synthetic-access-token")).toBe(true);
    const [address, init] = google.mock.calls[0] ?? [];
    expect(address).toBe("https://oauth2.googleapis.com/revoke");
    expect(String(init?.body)).toBe("token=synthetic-access-token");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  });

  it("says the link may stay past a refusal, a request that failed and no token", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 400 }));
    expect(await revokeGoogle("synthetic-access-token")).toBe(false);
    const down = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", down);
    expect(await revokeGoogle("synthetic-access-token")).toBe(false);
    expect(await revokeGoogle(undefined)).toBe(false);
    expect(down).toHaveBeenCalledOnce();
  });
});
