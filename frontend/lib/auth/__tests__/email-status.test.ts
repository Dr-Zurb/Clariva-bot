import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-base", () => ({
  requireApiBaseUrl: () => "http://api.test",
}));

import { checkEmailStatus } from "@/lib/auth/email-status";

describe("checkEmailStatus", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { exists: true, confirmed: true, finished: true },
        }),
      })
    );
  });

  it("posts email and returns what the backend knows", async () => {
    const result = await checkEmailStatus("Doc@Example.com");
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/api/v1/auth/email-status",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "doc@example.com" }),
      })
    );
    expect(result).toEqual({
      ok: true,
      exists: true,
      confirmed: true,
      finished: true,
    });
  });

  it("maps unconfirmed stub from backend", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { exists: true, confirmed: false, finished: false },
        }),
      })
    );
    await expect(checkEmailStatus("stub@example.com")).resolves.toEqual({
      ok: true,
      exists: true,
      confirmed: false,
      finished: false,
    });
  });

  it("older backend without finished: goes by confirmed, as before", async () => {
    for (const confirmed of [true, false]) {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { exists: true, confirmed } }),
        })
      );
      await expect(checkEmailStatus("doc@example.com")).resolves.toMatchObject({
        confirmed,
        finished: confirmed,
      });
    }
  });

  it("fail-closed: missing confirmed on an existing row → confirmed true", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { exists: true } }),
      })
    );
    await expect(checkEmailStatus("legacy@example.com")).resolves.toEqual({
      ok: true,
      exists: true,
      confirmed: true,
      finished: true,
    });
  });

  it("maps 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ success: false }),
      })
    );
    const result = await checkEmailStatus("doc@example.com");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/too many/i);
  });

  it("marks a missing email-status route as unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({
          success: false,
          error: { code: "NotFoundError", message: "Route not found" },
        }),
      })
    );
    await expect(checkEmailStatus("doc@example.com")).resolves.toEqual({
      ok: false,
      unavailable: true,
      message: "Could not verify email. Please try again.",
    });
  });
});
