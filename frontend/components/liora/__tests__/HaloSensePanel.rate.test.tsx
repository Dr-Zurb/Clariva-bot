import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type SetStateAction } from "react";
import { describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider } from "@/components/liora/HaloSenseHandoff";
import { HaloSensePanel } from "@/components/liora/HaloSensePanel";
import { emptyHaloSenseChat, type HaloSenseChat } from "@/components/liora/useHaloSensePanel";
import { clearHaloSenseRating, setHaloSenseRating } from "@/lib/liora/api";

vi.mock("@/lib/liora/api", () => ({
  getHaloSenseStatus: vi.fn(async () => ({
    data: {
      enabled: true,
      agreed: true,
      agreementVersion: "2026-11-25",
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
  addHaloSenseNote: vi.fn(),
  setHaloSenseRating: vi.fn(async () => ({ data: { rating: {} } })),
  clearHaloSenseRating: vi.fn(async () => ({ data: { cleared: true } })),
  HALO_SENSE_NOTE_LIMIT: 160,
}));

const TICKET = {
  id: "11111111-1111-4111-8111-111111111111",
  skill: "app-help",
  model: "gpt-4o-mini",
  pageKind: "app",
};

function seeded(): HaloSenseChat {
  return {
    ...emptyHaloSenseChat(),
    nextId: 3,
    turns: [
      {
        id: 1,
        role: "assistant",
        text: "Fees are on Pricing.",
        reply: { kind: "text", text: "Fees are on Pricing.", rate: TICKET },
      },
      {
        id: 2,
        role: "assistant",
        text: "Halo Sense cannot help with that here.",
        reply: { kind: "text", text: "Halo Sense cannot help with that here." },
      },
    ],
  };
}

function Panel() {
  const [chat, setChat] = useState(seeded);
  const onChatChange = (next: SetStateAction<HaloSenseChat>) => setChat(next);
  return (
    <HaloSensePanel
      pageName="Billing"
      pageKey="/dashboard/settings/billing"
      pageKind="app"
      draft=""
      token="token"
      onDraftChange={vi.fn()}
      onClose={vi.fn()}
      onOpenPage={vi.fn()}
      chat={chat}
      onChatChange={onChatChange}
    />
  );
}

describe("Halo Sense thumbs", () => {
  it("saves, clears, and changes a thumb, and the request has no reply text", async () => {
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    const ups = await screen.findAllByRole("button", { name: "Thumbs up" });
    const downs = screen.getAllByRole("button", { name: "Thumbs down" });
    expect(ups).toHaveLength(1);
    expect(downs).toHaveLength(1);

    fireEvent.click(ups[0]);
    await waitFor(() => expect(ups[0]).toHaveAttribute("aria-pressed", "true"));
    expect(setHaloSenseRating).toHaveBeenCalledWith("token", { ...TICKET, rating: "up" });
    expect(JSON.stringify(vi.mocked(setHaloSenseRating).mock.calls)).not.toContain("Fees");

    fireEvent.click(ups[0]);
    await waitFor(() => expect(ups[0]).toHaveAttribute("aria-pressed", "false"));
    expect(clearHaloSenseRating).toHaveBeenCalledWith("token", TICKET.id);

    fireEvent.click(ups[0]);
    await waitFor(() => expect(ups[0]).toHaveAttribute("aria-pressed", "true"));
    fireEvent.click(downs[0]);
    await waitFor(() => expect(downs[0]).toHaveAttribute("aria-pressed", "true"));
    expect(ups[0]).toHaveAttribute("aria-pressed", "false");
    expect(setHaloSenseRating).toHaveBeenLastCalledWith("token", { ...TICKET, rating: "down" });
  });

  it("puts the thumb back when the save fails", async () => {
    vi.mocked(setHaloSenseRating).mockRejectedValueOnce(new Error("no"));
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    const up = await screen.findByRole("button", { name: "Thumbs up" });
    fireEvent.click(up);
    expect(await screen.findByText("That thumb was not saved.")).toBeInTheDocument();
    expect(up).toHaveAttribute("aria-pressed", "false");
  });
});
