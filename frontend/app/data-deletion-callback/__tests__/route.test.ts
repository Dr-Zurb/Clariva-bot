// @vitest-environment node
import { createHmac } from "crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../route";
import { GET } from "../status/route";

const APP_SECRET = "test-app-secret";
const BACKEND_CODE = "del-1780000000000-abcdef123456";

function b64url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function makeSignedRequest(payloadObj: unknown, secret: string): string {
  const payload = b64url(Buffer.from(JSON.stringify(payloadObj)));
  const sig = b64url(createHmac("sha256", secret).update(payload).digest());
  return `${sig}.${payload}`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("API_URL", "https://backend.test");
  // Default: backend unreachable. Tests that need it up override this.
  fetchMock = vi.fn().mockRejectedValue(new Error("backend down"));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /data-deletion-callback", () => {
  it("returns 400 when signed_request is missing", async () => {
    const req = new NextRequest("https://haloaid.com/data-deletion-callback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards the request to the backend and returns the backend's code", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ confirmation_code: BACKEND_CODE }));
    const signed = makeSignedRequest({ user_id: "fb-user-9" }, APP_SECRET);
    const req = new NextRequest("https://axolem.com/data-deletion-callback", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-forwarded-host": "axolem.com",
        "x-forwarded-proto": "https",
      },
      body: new URLSearchParams({ signed_request: signed }).toString(),
    });
    const res = await POST(req);
    const body = (await res.json()) as { url: string; confirmation_code: string };

    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://backend.test/data-deletion-callback",
    );
    expect(body.confirmation_code).toBe(BACKEND_CODE);
    expect(body.url).toBe(`https://axolem.com/data-deletion?code=${BACKEND_CODE}`);
  });

  it("keeps the host Meta posted to in the status link", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ confirmation_code: BACKEND_CODE }));
    const req = new NextRequest("https://haloaid.com/data-deletion-callback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signed_request: "sig.payload" }),
    });
    const res = await POST(req);
    const body = (await res.json()) as { url: string };
    expect(body.url).toBe(`https://haloaid.com/data-deletion?code=${BACKEND_CODE}`);
  });

  it("issues a manual code for a verified request when the backend is down", async () => {
    vi.stubEnv("META_APP_SECRET", APP_SECRET);
    const signed = makeSignedRequest({ user_id: "fb-user-9" }, APP_SECRET);
    const req = new NextRequest("https://axolem.com/data-deletion-callback", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ signed_request: signed }).toString(),
    });
    const res = await POST(req);
    const body = (await res.json()) as { confirmation_code: string };
    expect(res.status).toBe(200);
    expect(body.confirmation_code).toMatch(/^del-\d+-manual$/);
  });

  it("issues an invalid code for a bad signature when the backend is down", async () => {
    vi.stubEnv("META_APP_SECRET", APP_SECRET);
    const signed = makeSignedRequest({ user_id: "fb-user-9" }, "wrong-secret");
    const req = new NextRequest("https://haloaid.com/data-deletion-callback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signed_request: signed }),
    });
    const res = await POST(req);
    const body = (await res.json()) as { confirmation_code: string };
    expect(res.status).toBe(200);
    expect(body.confirmation_code).toContain("invalid");
  });

  it("does not leak Render's internal origin into the status URL", async () => {
    const req = new NextRequest("http://localhost:10000/data-deletion-callback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signed_request: "not-valid" }),
    });
    const res = await POST(req);
    const body = (await res.json()) as { url: string };
    expect(res.status).toBe(200);
    expect(body.url).toMatch(/^https:\/\/axolem\.com\/data-deletion\?code=/);
  });
});

describe("GET /data-deletion-callback/status", () => {
  it("returns 400 without a code", async () => {
    const req = new NextRequest("https://haloaid.com/data-deletion-callback/status");
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it("returns the status the backend recorded", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ code: BACKEND_CODE, status: "completed" }));
    const req = new NextRequest(
      `https://axolem.com/data-deletion-callback/status?code=${BACKEND_CODE}`,
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ code: BACKEND_CODE, status: "completed" });
  });

  it("answers a manual code without the backend", async () => {
    const req = new NextRequest(
      "https://axolem.com/data-deletion-callback/status?code=del-1780000000000-manual",
    );
    const res = await GET(req);
    expect(await res.json()).toEqual({
      code: "del-1780000000000-manual",
      status: "manual",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 502 when the backend cannot answer", async () => {
    const req = new NextRequest(
      `https://axolem.com/data-deletion-callback/status?code=${BACKEND_CODE}`,
    );
    const res = await GET(req);
    expect(res.status).toBe(502);
  });
});
