import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { RecordingAttestationClient } from "../RecordingAttestationClient";

const queryResult: { current: unknown } = { current: null };

vi.mock("@/hooks/queries/useRecordingAttestationQuery", () => ({
  useRecordingAttestationQuery: () => queryResult.current,
}));

vi.mock("@/lib/api", () => ({
  acceptRecordingAttestation: vi.fn(),
}));

function renderClient() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <RecordingAttestationClient token="tok" />
    </QueryClientProvider>,
  );
}

const baseData = {
  accepted: false,
  policyVersion: "DRAFT",
  acceptedAt: null,
  clauses: ["Every voice and video consult is audio-recorded."],
};

// browser-recording bvr-06
describe("RecordingAttestationClient", () => {
  beforeEach(() => {
    queryResult.current = null;
  });

  it("says recording is not in use, with no clauses and no accept button, when off", () => {
    queryResult.current = {
      isLoading: false,
      isError: false,
      data: { ...baseData, recordingMode: "off" },
    };
    renderClient();
    expect(screen.getByText(/consults are not recorded right now/i)).toBeInTheDocument();
    expect(screen.queryByText(/audio-recorded/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /i accept/i })).not.toBeInTheDocument();
  });

  it("shows the clauses and the accept button when recording is on", () => {
    queryResult.current = {
      isLoading: false,
      isError: false,
      data: { ...baseData, recordingMode: "twilio" },
    };
    renderClient();
    expect(screen.getByText(/audio-recorded/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /i accept/i })).toBeInTheDocument();
  });
});
