/**
 * Signing in while the browser still holds a sign-in the server has ended.
 * Runs the real auth library, because the fault was in its timing: clearing the
 * old sign-in also deleted what the new one had just saved.
 */
import { createBrowserClient } from "@supabase/ssr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signInWithGoogle, signInWithPassword } from "@/lib/auth/methods";

// A new client for each test. The app shares one, and a shared one has already
// cleared the old sign-in by the second test, which hides the fault.
vi.mock("@/lib/supabase/client", () => ({
  createClient: () =>
    createBrowserClient("https://testref.supabase.co", "anon-key", { isSingleton: false }),
}));

const KEY = "sb-testref-auth-token";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function sessionJson(refreshToken: string, expiresInSeconds: number) {
  return {
    access_token: `access-${refreshToken}`,
    refresh_token: refreshToken,
    token_type: "bearer",
    expires_in: expiresInSeconds,
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
    user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated" },
  };
}

function cookieValue(name: string): string {
  const found = document.cookie.split("; ").find((part) => part.startsWith(`${name}=`));
  return found ? found.slice(name.length + 1) : "";
}

function clearCookies() {
  for (const part of document.cookie.split("; ")) {
    document.cookie = `${part.split("=")[0]}=; path=/; max-age=0`;
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("sign-in with an ended sign-in still in the browser", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    clearCookies();
    const old = Buffer.from(JSON.stringify(sessionJson("old", -60))).toString("base64url");
    document.cookie = `${KEY}=base64-${old}; path=/`;
    // The server answers for the old sign-in later than for the new one.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("grant_type=refresh_token")) {
          await wait(40);
          return json(
            { code: "refresh_token_not_found", message: "Invalid Refresh Token: Refresh Token Not Found" },
            400
          );
        }
        if (url.includes("grant_type=password")) return json(sessionJson("new", 3600));
        throw new Error(`Unexpected request: ${url}`);
      })
    );
  });

  afterEach(() => {
    clearCookies();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Google: keeps the one-time key that the return from Google needs", async () => {
    expect(await signInWithGoogle()).toEqual({ ok: true });
    await wait(80);
    expect(cookieValue(`${KEY}-code-verifier`)).not.toBe("");
    expect(cookieValue(KEY)).toBe("");
  });

  it("password: keeps the new sign-in", async () => {
    expect((await signInWithPassword("doctor@example.test", "a-test-password")).ok).toBe(true);
    await wait(80);
    const saved = Buffer.from(cookieValue(KEY).replace(/^base64-/, ""), "base64url").toString();
    expect(saved).toContain('"refresh_token":"new"');
  });
});
