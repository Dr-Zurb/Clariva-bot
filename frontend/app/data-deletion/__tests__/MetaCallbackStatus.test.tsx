import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MetaCallbackStatus } from "../MetaCallbackStatus";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("MetaCallbackStatus", () => {
  it("shows the confirmation code and a received status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          code: "del-1780000000000-abcdef123456",
          status: "received",
        }),
      }),
    );

    render(<MetaCallbackStatus code="del-1780000000000-abcdef123456" />);

    expect(screen.getByText("del-1780000000000-abcdef123456")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Request received/i)).toBeInTheDocument();
    });
  });

  it("says the connection is removed when the backend completed it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "completed" }),
      }),
    );

    render(<MetaCallbackStatus code="del-1780000000000-abcdef123456" />);

    await waitFor(() => {
      expect(screen.getByText(/access token is deleted/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/backend is live/i)).not.toBeInTheDocument();
  });

  it("asks the person to email us when the request could not be finished", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "manual" }),
      }),
    );

    render(<MetaCallbackStatus code="del-1780000000000-manual" />);

    await waitFor(() => {
      expect(
        screen.getByText(/could not finish it automatically/i),
      ).toBeInTheDocument();
    });
  });
});
