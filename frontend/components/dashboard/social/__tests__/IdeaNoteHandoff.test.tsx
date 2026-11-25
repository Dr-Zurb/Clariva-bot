import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider } from "@/components/liora/HaloSenseHandoff";
import { HeldHaloSensePanel as HaloSensePanel } from "@/components/liora/__tests__/held-panel";
import { askHaloSense } from "@/lib/liora/api";
import { IdeaNoteHandoff } from "../IdeaNoteHandoff";

vi.mock("@/lib/liora/api", () => ({
  getHaloSenseStatus: vi.fn(async () => ({
    data: {
      enabled: true,
      agreed: true,
      agreementVersion: "2026-11-18",
      asksLeft: 50,
      asksLimit: 50,
      resetsAt: null,
      earlierLimit: 6,
    },
  })),
  agreeHaloSense: vi.fn(),
  withdrawHaloSense: vi.fn(),
  askHaloSense: vi.fn(),
  streamHaloSenseAsk: vi.fn(() => "fallback" as const),
  getHaloSenseProfile: vi.fn(async () => ({
    data: { specialty: null, city: null, languages: [], claims: [] },
  })),
  patchHaloSenseProfile: vi.fn(),
  clearHaloSenseProfile: vi.fn(),
  HALO_SENSE_CITY_LIMIT: 80,
  HALO_SENSE_LANGUAGE_LIMIT: 40,
  HALO_SENSE_LANGUAGE_COUNT: 8,
  HALO_SENSE_CLAIM_LIMIT: 160,
  HALO_SENSE_CLAIM_COUNT: 12,
}));

function sheet(note: string, onInsert: (text: string) => void) {
  return render(
    <HaloSenseHandoffProvider>
      <IdeaNoteHandoff title="Fees" topic="Clinic" note={note} onInsert={onInsert} />
      <HaloSensePanel
        pageName="Idea"
        pageKey="/dashboard/social/idea"
        pageKind="content"
        draft=""
        token="token"
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />
    </HaloSenseHandoffProvider>,
  );
}

describe("idea note handoff", () => {
  beforeEach(() => {
    vi.mocked(askHaloSense).mockReset();
    vi.mocked(askHaloSense).mockResolvedValue({
      success: true,
      data: {
        reply: { kind: "draft", text: "A draft of the note.", draft: "Who it is for." },
        asksLeft: 49,
        resetsAt: "2026-11-20T18:30:00.000Z",
      },
    });
  });

  it("sends the idea and inserts into an empty note", async () => {
    const onInsert = vi.fn();
    sheet("", onInsert);
    fireEvent.click(await screen.findByRole("button", { name: "Write this idea out" }));
    expect(askHaloSense).toHaveBeenCalledWith(
      "token",
      expect.objectContaining({
        question: "Write this idea out",
        pageKey: "/dashboard/social/idea",
        pageSummary: expect.stringContaining("Title: Fees"),
      }),
      expect.anything(),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(onInsert).toHaveBeenCalledWith("Who it is for.");
  });

  it("asks before replacing a note that already has text", async () => {
    const onInsert = vi.fn();
    sheet("already written", onInsert);
    fireEvent.click(await screen.findByRole("button", { name: "Write this idea out" }));
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(onInsert).not.toHaveBeenCalled();
    expect(screen.getByText("Replace what is in Note?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    expect(onInsert).toHaveBeenCalledWith("Who it is for.");
  });
});