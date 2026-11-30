// @vitest-environment node
import { createHmac } from "crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forwardDeletionToBackend,
  generateInvalidConfirmationCode,
  generateManualConfirmationCode,
  getMetaAppSecret,
  isIssuedConfirmationCode,
  isManualConfirmationCode,
  lookupDeletionStatus,
  parseSignedRequest,
} from "@/lib/meta/data-deletion-callback";

afterEach(() => {
  vi.unstubAllEnvs();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const APP_SECRET = "test-app-secret";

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

describe("parseSignedRequest", () => {
  it("returns the payload for a valid signature", () => {
    const signed = makeSignedRequest({ user_id: "fb-user-9" }, APP_SECRET);
    expect(parseSignedRequest(signed, APP_SECRET)).toEqual({
      user_id: "fb-user-9",
    });
  });

  it("returns null for a wrong secret or missing secret", () => {
    const signed = makeSignedRequest({ user_id: "fb-user-9" }, APP_SECRET);
    expect(parseSignedRequest(signed, "wrong-secret")).toBeNull();
    expect(parseSignedRequest(signed, "")).toBeNull();
    expect(parseSignedRequest("", APP_SECRET)).toBeNull();
  });
});

describe("confirmation codes", () => {
  it("recognises backend, invalid, and manual codes, and rejects junk", () => {
    expect(isIssuedConfirmationCode("del-1780000000000-abcdef123456")).toBe(true);
    expect(isIssuedConfirmationCode(generateInvalidConfirmationCode())).toBe(true);
    expect(isIssuedConfirmationCode(generateManualConfirmationCode())).toBe(true);
    expect(isManualConfirmationCode(generateManualConfirmationCode())).toBe(true);
    expect(isManualConfirmationCode("del-1780000000000-abcdef123456")).toBe(false);
    expect(isIssuedConfirmationCode("not-a-code")).toBe(false);
  });
});

describe("forwardDeletionToBackend", () => {
  it("posts the signed request to the backend and returns its code", async () => {
    vi.stubEnv("API_URL", "https://backend.test/");
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ confirmation_code: "del-1780000000000-abcdef123456" }),
      );

    const code = await forwardDeletionToBackend("sig.payload", fetchImpl);

    expect(code).toBe("del-1780000000000-abcdef123456");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://backend.test/data-deletion-callback");
    expect(init.method).toBe("POST");
    expect(init.body).toBe("signed_request=sig.payload");
  });

  it("returns null when the backend fails or answers with a bad code", async () => {
    vi.stubEnv("API_URL", "https://backend.test");
    expect(
      await forwardDeletionToBackend(
        "sig.payload",
        vi.fn().mockRejectedValue(new Error("down")),
      ),
    ).toBeNull();
    expect(
      await forwardDeletionToBackend(
        "sig.payload",
        vi.fn().mockResolvedValue(jsonResponse({}, 500)),
      ),
    ).toBeNull();
    expect(
      await forwardDeletionToBackend(
        "sig.payload",
        vi.fn().mockResolvedValue(jsonResponse({ confirmation_code: "x" })),
      ),
    ).toBeNull();
  });
});

describe("lookupDeletionStatus", () => {
  it("returns the backend's status for a backend code", async () => {
    vi.stubEnv("API_URL", "https://backend.test");
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ status: "completed" }));

    const status = await lookupDeletionStatus(
      "del-1780000000000-abcdef123456",
      fetchImpl,
    );

    expect(status).toBe("completed");
    expect(fetchImpl.mock.calls[0][0]).toBe(
      "https://backend.test/data-deletion-callback/status?code=del-1780000000000-abcdef123456",
    );
  });

  it("answers manual and junk codes without calling the backend", async () => {
    const fetchImpl = vi.fn();
    expect(
      await lookupDeletionStatus(generateManualConfirmationCode(), fetchImpl),
    ).toBe("manual");
    expect(await lookupDeletionStatus("not-a-code", fetchImpl)).toBe("unknown");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("maps an unexpected backend status to unknown and throws on failure", async () => {
    vi.stubEnv("API_URL", "https://backend.test");
    expect(
      await lookupDeletionStatus(
        "del-1780000000000-abcdef123456",
        vi.fn().mockResolvedValue(jsonResponse({ status: "weird" })),
      ),
    ).toBe("unknown");
    await expect(
      lookupDeletionStatus(
        "del-1780000000000-abcdef123456",
        vi.fn().mockResolvedValue(jsonResponse({}, 503)),
      ),
    ).rejects.toThrow();
  });
});

describe("getMetaAppSecret", () => {
  it("prefers META_APP_SECRET then INSTAGRAM_APP_SECRET", () => {
    expect(
      getMetaAppSecret({
        META_APP_SECRET: " meta-secret ",
        INSTAGRAM_APP_SECRET: "ig-secret",
      }),
    ).toBe("meta-secret");
    expect(getMetaAppSecret({ INSTAGRAM_APP_SECRET: "ig-secret" })).toBe(
      "ig-secret",
    );
    expect(getMetaAppSecret({})).toBe("");
  });
});
