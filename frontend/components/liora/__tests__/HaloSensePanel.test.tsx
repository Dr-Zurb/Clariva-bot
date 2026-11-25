import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSensePanel } from "@/components/liora/HaloSensePanel";
import { askHaloSense } from "@/lib/liora/api";
import { HALO_SENSE_NAME } from "@/lib/liora/name";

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
  getHaloSenseProfile: vi.fn(async () => ({
    data: { specialty: "Dermatology", city: null, languages: [], claims: [] },
  })),
  patchHaloSenseProfile: vi.fn(),
  clearHaloSenseProfile: vi.fn(),
  HALO_SENSE_CITY_LIMIT: 80,
  HALO_SENSE_LANGUAGE_LIMIT: 40,
  HALO_SENSE_LANGUAGE_COUNT: 8,
  HALO_SENSE_CLAIM_LIMIT: 160,
  HALO_SENSE_CLAIM_COUNT: 12,
  HALO_SENSE_NOTE_LIMIT: 160,
  HALO_SENSE_NOTE_COUNT: 20,
  listHaloSenseNotes: vi.fn(async () => ({ data: { notes: [] } })),
  addHaloSenseNote: vi.fn(),
  editHaloSenseNote: vi.fn(),
  deleteHaloSenseNote: vi.fn(),
  clearHaloSenseNotes: vi.fn(),
}));

describe("HaloSensePanel", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("closes from the close button and from Esc, and keeps what was typed", async () => {
    const onClose = vi.fn();
    const onDraftChange = vi.fn();
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        onDraftChange={onDraftChange}
        onClose={onClose}
        onOpenPage={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog", { name: HALO_SENSE_NAME })).toBeInTheDocument();
    expect(screen.getByText("Social board")).toBeInTheDocument();
    const box = await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    expect(box).toHaveFocus();
    fireEvent.change(box, { target: { value: "where is my fee" } });
    expect(onDraftChange).toHaveBeenCalledWith("where is my fee");

    fireEvent.click(screen.getByRole("button", { name: `Close ${HALO_SENSE_NAME}` }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem("clariva.halo-sense.open")).toBeNull();
  });

  it("closes from Esc after focus has left the panel", async () => {
    const onClose = vi.fn();
    render(
      <HaloSensePanel
        pageName="Settings"
        pageKey="/dashboard/settings"
        pageKind="app"
        draft=""
        token="token"
        onDraftChange={vi.fn()}
        onClose={onClose}
        onOpenPage={vi.fn()}
      />,
    );
    expect(await screen.findByText(/helps with the app/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Where do I set my fee?" })).toBeInTheDocument();
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps an unsaved profile edit when the doctor goes back to the chat", async () => {
    render(
      <HaloSensePanel
        pageName="Settings"
        pageKey="/dashboard/settings"
        pageKind="app"
        draft=""
        token="token"
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: `What ${HALO_SENSE_NAME} knows about you` }));
    const city = await screen.findByLabelText("City");
    fireEvent.change(city, { target: { value: "Pune" } });
    fireEvent.click(screen.getByRole("button", { name: "Back to chat" }));
    expect(screen.getByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: `What ${HALO_SENSE_NAME} knows about you` }));
    expect(screen.getByLabelText("City")).toHaveValue("Pune");
  });

  it("adds the listed titles from the chat and does not ask again", async () => {
    vi.mocked(askHaloSense).mockResolvedValue({
      data: {
        reply: { kind: "titles", text: "1. Fees\n2. Water", titles: ["Fees", "Water"] },
        asksLeft: 49,
        resetsAt: null,
      },
    });
    const onAddIdeas = vi.fn(async () => {});
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        ideaTitles={["Already here"]}
        onAddIdeas={onAddIdeas}
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    fireEvent.click(screen.getByRole("button", { name: "What should I post this week?" }));
    fireEvent.click(await screen.findByRole("button", { name: "Add to Ideas" }));
    expect(onAddIdeas).toHaveBeenCalledWith(["Fees", "Water"]);
    expect(askHaloSense).toHaveBeenCalledTimes(1);
    expect(vi.mocked(askHaloSense).mock.calls[0]?.[1]).toMatchObject({ titles: ["Already here"] });
  });

  it("shows a starting line on an empty board and does not ask", async () => {
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        boardCounts={{ thoughts: 0, chosen: 0, making: 0, ready: 0, oldestMakingDays: 0 }}
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    expect(await screen.findByText(/good moment to start one idea/)).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Help me start one idea" });
    expect(start.className).toContain("focus-visible:ring-ring");
    expect(screen.getByRole("button", { name: "What should I post this week?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "How often should I post?" })).toBeInTheDocument();
    expect(askHaloSense).not.toHaveBeenCalled();
  });

  it("shows a busy board and sends the suggestion that is tapped", async () => {
    vi.mocked(askHaloSense).mockResolvedValue({
      data: { reply: { kind: "text", text: "Finish the older one." }, asksLeft: 49, resetsAt: null },
    });
    const onDraftChange = vi.fn();
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        boardCounts={{ thoughts: 1, chosen: 0, making: 2, ready: 0, oldestMakingDays: 9 }}
        onDraftChange={onDraftChange}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    expect(
      await screen.findByText("2 cards are waiting in Making, and the oldest has been there 9 days."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Help me finish a card in Making" }));
    expect(screen.getByText("Help me finish a card in Making")).toBeInTheDocument();
    expect(onDraftChange).not.toHaveBeenCalled();
    expect(await screen.findByText("Finish the older one.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Help me finish a card in Making" })).not.toBeInTheDocument();
    expect(askHaloSense).toHaveBeenCalledTimes(1);
  });
});
