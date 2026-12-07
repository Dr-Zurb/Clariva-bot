import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ConsultTimelinePane, voiceChip } from "../ConsultTimelinePane";
import {
  getPatientConsultTimeline,
  type ConsultTimelineEntry,
} from "@/lib/api/patients";

vi.mock("@/lib/api/patients", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/patients")>(
    "@/lib/api/patients",
  );
  return {
    ...actual,
    getPatientConsultTimeline: vi.fn(),
  };
});

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: unknown;
  }) => (
    <a href={href} {...rest}>
      {children as never}
    </a>
  ),
}));

const mockedTimeline = vi.mocked(getPatientConsultTimeline);

const PATIENT_ID = "22222222-2222-2222-2222-222222222222";
const APPT_ID = "a1111111-1111-1111-1111-111111111111";

function entry(
  overrides: Partial<ConsultTimelineEntry> = {},
): ConsultTimelineEntry {
  return {
    sessionId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    appointmentId: APPT_ID,
    consultedAt: "2026-08-01T10:00:00.000Z",
    modality: "video",
    durationSeconds: 900,
    artifacts: {
      hasRecording: true,
      recordingDeleted: false,
      hasTranscript: true,
      hasPrescription: false,
      hasSnapshots: false,
    },
    transcriptStatus: null,
    ...overrides,
  };
}

beforeEach(() => {
  mockedTimeline.mockReset();
});

describe("ConsultTimelinePane", () => {
  it("renders an honest empty state when there are no consults", async () => {
    mockedTimeline.mockResolvedValue({ items: [], hasMore: false });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    expect(await screen.findByText("No consults yet for this patient.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows artifact chips and reuses the appointment cockpit drill-down", async () => {
    mockedTimeline.mockResolvedValue({ items: [entry()], hasMore: false });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);

    expect(await screen.findByText(/Recording/)).toBeInTheDocument();
    expect(screen.getByText(/Transcript/)).toBeInTheDocument();
    expect(screen.getByText(/15m 00s/)).toBeInTheDocument();

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute(
      "href",
      `/dashboard/appointments/${APPT_ID}?from=patients-v2&pid=${PATIENT_ID}`,
    );
    expect(screen.queryByRole("button", { name: /delete|hide|remove/i })).not.toBeInTheDocument();
  });

  it("labels a hard-deleted recording instead of pretending it was never recorded", async () => {
    mockedTimeline.mockResolvedValue({
      items: [
        entry({
          artifacts: {
            hasRecording: false,
            recordingDeleted: true,
            hasTranscript: false,
            hasPrescription: false,
            hasSnapshots: false,
          },
        }),
      ],
      hasMore: false,
    });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    expect(
      await screen.findByText("Recording deleted (retention)"),
    ).toBeInTheDocument();
  });

  it("shows a consult with no artifacts as present, not as an error", async () => {
    mockedTimeline.mockResolvedValue({
      items: [
        entry({
          artifacts: {
            hasRecording: false,
            recordingDeleted: false,
            hasTranscript: false,
            hasPrescription: false,
            hasSnapshots: false,
          },
        }),
      ],
      hasMore: false,
    });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    expect(
      await screen.findByText(
        "No recording, transcript, prescription, or snapshots",
      ),
    ).toBeInTheDocument();
  });

  it("surfaces an error and retries", async () => {
    mockedTimeline
      .mockRejectedValueOnce(new Error("Unable to load consults."))
      .mockResolvedValueOnce({ items: [], hasMore: false });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load consults.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(screen.getByText("No consults yet for this patient.")).toBeInTheDocument();
    });
    expect(mockedTimeline).toHaveBeenCalledTimes(2);
  });

  it("offers transcript review only when consultation_transcripts is completed", async () => {
    mockedTimeline.mockResolvedValue({
      items: [entry({ transcriptStatus: "completed" })],
      hasMore: false,
    });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    const review = await screen.findByRole("link", {
      name: "Review transcript for uncharted items",
    });
    expect(review).toHaveAttribute(
      "href",
      `/dashboard/appointments/${APPT_ID}?from=patients-v2&pid=${PATIENT_ID}&amendTranscript=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa`,
    );
  });

  it("offers nothing when there is no usable transcript", async () => {
    mockedTimeline.mockResolvedValue({
      items: [entry({ transcriptStatus: null })],
      hasMore: false,
    });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    await screen.findByText(/Recording/);
    expect(
      screen.queryByRole("link", { name: "Review transcript for uncharted items" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("consult-timeline-transcript-status")).not.toBeInTheDocument();
  });

  it("labels processing and failed transcripts distinctly", async () => {
    mockedTimeline.mockResolvedValue({
      items: [
        entry({
          sessionId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          transcriptStatus: "processing",
        }),
        entry({
          sessionId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
          appointmentId: "b1111111-1111-1111-1111-111111111111",
          transcriptStatus: "failed",
        }),
      ],
      hasMore: false,
    });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    expect(await screen.findByText("Transcript still processing")).toBeInTheDocument();
    expect(screen.getByText("Transcript failed")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Review transcript for uncharted items" }),
    ).not.toBeInTheDocument();
  });

  // bvr-13 §3.3: the timeline says what the ended consult says.
  it("shows the voice keep outcome as a chip, and nothing when there was no voice", async () => {
    expect(voiceChip(entry({ voice: { status: "kept", locksAt: null } }))).toBe("Voice kept. It cannot be deleted.");
    expect(voiceChip(entry({ voice: { status: "not_kept", locksAt: null } }))).toBe("Voice not kept.");
    expect(voiceChip(entry({ voice: { status: "patient_withdrew", locksAt: null } }))).toBe(
      "Voice not kept (patient said no)",
    );
    expect(voiceChip(entry({ voice: { status: "open", locksAt: "2026-08-02T10:15:00.000Z" } }))).toMatch(
      /^Voice: keep or not until /,
    );
    expect(voiceChip(entry({ voice: { status: "deleted_retention", locksAt: null } }))).toBe(
      "Voice deleted at the end of the retention period.",
    );
    expect(voiceChip(entry({ voice: { status: "deleted_on_request", locksAt: null } }))).toBe(
      "Voice deleted at the patient's request.",
    );
    expect(voiceChip(entry({ voice: { status: "patient_said_no", locksAt: null } }))).toBeNull();
    expect(voiceChip(entry({ voice: { status: "nothing_captured", locksAt: null } }))).toBeNull();
    expect(voiceChip(entry({ voice: null }))).toBeNull();
    expect(voiceChip(entry())).toBeNull();

    mockedTimeline.mockResolvedValue({
      items: [entry({ voice: { status: "kept", locksAt: "2026-08-02T10:15:00.000Z" } })],
      hasMore: false,
    });
    render(<ConsultTimelinePane patientId={PATIENT_ID} token="t1" />);
    expect(await screen.findByText(/Voice kept\. It cannot be deleted\./)).toBeInTheDocument();
  });
});
