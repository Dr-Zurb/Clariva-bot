import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import CallPostCallSummary from "../CallPostCallSummary";

const getPostCallSummary = vi.fn();

vi.mock("@/lib/api", () => ({
  getPostCallSummary: (...args: unknown[]) => getPostCallSummary(...args),
  getReplayUrl: vi.fn(),
}));

vi.mock("../RecordingPlaybackPlayer", () => ({ default: () => null }));
vi.mock("../RecordingReplayPlayer", () => ({ default: () => null }));
vi.mock("../SnapshotReviewPanel", () => ({ default: () => null }));

function summary(status: "available" | "processing" | "not-recorded" | "not-available") {
  return {
    success: true,
    data: {
      sessionId: "sess-1",
      modality: "voice",
      status: "ended",
      duration: { startedAt: null, endedAt: null, secondsTotal: 300 },
      counterparty: { name: "Dummy Patient", role: "patient" },
      attachmentsCount: 0,
      snapshotsCount: 0,
      prescriptionSent: false,
      recording: { status },
    },
  };
}

// browser-recording bvr-06
describe("CallPostCallSummary recording row", () => {
  beforeEach(() => {
    getPostCallSummary.mockReset();
  });

  it("shows no recording row and no transcript button for a consult that was not recorded", async () => {
    getPostCallSummary.mockResolvedValue(summary("not-recorded"));
    render(<CallPostCallSummary sessionId="sess-1" bearerJwt="tok" mountContext="history-detail" />);
    expect(await screen.findByText("Attachments")).toBeInTheDocument();
    expect(screen.queryByText("Recording")).not.toBeInTheDocument();
    expect(screen.queryByText(/not recorded/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /view transcript/i })).not.toBeInTheDocument();
  });

  it("still shows the row when an old recording is unavailable", async () => {
    getPostCallSummary.mockResolvedValue(summary("not-available"));
    render(<CallPostCallSummary sessionId="sess-1" bearerJwt="tok" mountContext="history-detail" />);
    expect(await screen.findByText("Recording")).toBeInTheDocument();
    expect(screen.getByText("Recording unavailable")).toBeInTheDocument();
  });
});
