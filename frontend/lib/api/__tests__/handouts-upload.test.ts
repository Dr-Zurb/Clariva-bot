import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHandout } from "../handouts";

const uploadToSignedUrl = vi.hoisted(() => vi.fn());
const authorizedFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: () => ({ uploadToSignedUrl }) } }),
}));
vi.mock("@/lib/auth/authorized-fetch", () => ({ authorizedFetch }));
vi.mock("@/lib/api-base", () => ({ requireApiBaseUrl: () => "" }));

const add = (name: string, type: string) =>
  createHandout(
    "token",
    { title: "Knee", folderId: null },
    { type: "file", file: new File(["x"], name, { type }) }
  );

describe("a handout file that storage refuses", () => {
  beforeEach(() => {
    authorizedFetch.mockImplementation(
      async () =>
        new Response(JSON.stringify({ success: true, data: { path: "d/a.mov", token: "t" } }))
    );
  });

  it.each([
    ["knee.mov", "video/quicktime", "413", /too large to upload.*YouTube as Unlisted/],
    ["diet.pdf", "application/pdf", "413", /^This file is too large to upload\.$/],
    ["knee.mov", "video/quicktime", "500", /try again/],
  ])("%s, %s, %s", async (name, type, statusCode, message) => {
    uploadToSignedUrl.mockResolvedValue({
      data: null,
      error: Object.assign(new Error("refused"), { status: 400, statusCode }),
    });
    await expect(add(name, type)).rejects.toThrow(message);
  });
});
