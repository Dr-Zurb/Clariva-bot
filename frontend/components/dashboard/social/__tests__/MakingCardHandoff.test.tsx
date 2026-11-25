import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider } from "@/components/liora/HaloSenseHandoff";
import { HeldHaloSensePanel as HaloSensePanel } from "@/components/liora/__tests__/held-panel";
import { askHaloSense } from "@/lib/liora/api";
import { MakingCardHandoff, type MakingField } from "../MakingCardHandoff";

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

function sheet(input: {
  format: string;
  caption?: string;
  hook?: string;
  focused?: MakingField | null;
  hookLocked?: boolean;
  captionLocked?: boolean;
  onInsertHook?: (text: string) => void;
  onInsertCaption?: (text: string) => void;
}) {
  return render(
    <HaloSenseHandoffProvider>
      <MakingCardHandoff
        title="Cough reel"
        topic="Cough"
        format={input.format}
        note={"A short note. ".repeat(20)}
        hook={input.hook ?? ""}
        caption={input.caption ?? ""}
        focused={input.focused ?? null}
        hookLocked={input.hookLocked}
        captionLocked={input.captionLocked}
        onInsertHook={input.onInsertHook ?? vi.fn()}
        onInsertCaption={input.onInsertCaption ?? vi.fn()}
      />
      <HaloSensePanel
        pageName="Making card"
        pageKey="/dashboard/social/making"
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

describe("making card handoff", () => {
  beforeEach(() => {
    vi.mocked(askHaloSense).mockReset();
    vi.mocked(askHaloSense).mockResolvedValue({
      success: true,
      data: {
        reply: { kind: "draft", text: "A draft.", draft: "The first line." },
        asksLeft: 49,
        resetsAt: "2026-11-25T18:30:00.000Z",
      },
    });
  });

  it("sends the card summary and inserts into an empty caption", async () => {
    const onInsertCaption = vi.fn();
    sheet({ format: "reel", onInsertCaption });
    expect(screen.getByText("Making card")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Write a hook and caption" }));
    expect(askHaloSense).toHaveBeenCalledWith(
      "token",
      expect.objectContaining({
        question: "Write a hook and caption",
        pageKey: "/dashboard/social/making",
        pageSummary: expect.stringContaining("Format: reel"),
      }),
      expect.anything(),
    );
    const summary = vi.mocked(askHaloSense).mock.calls[0]?.[1].pageSummary ?? "";
    expect(summary).toContain("Title: Cough reel");
    expect(summary).toContain("Topic: Cough");
    expect(summary).not.toContain("http");
    expect(summary.length).toBeLessThanOrEqual(500);
    const insert = await screen.findByRole("button", { name: "Insert" });
    expect(insert).toBeEnabled();
    insert.focus();
    fireEvent.keyDown(insert, { key: "Enter" });
    fireEvent.click(insert);
    expect(onInsertCaption).toHaveBeenCalledWith("The first line.");
  });

  it("asks before replacing a caption that already has text", async () => {
    const onInsertCaption = vi.fn();
    sheet({ format: "post", caption: "already written", onInsertCaption });
    fireEvent.click(await screen.findByRole("button", { name: "Write a hook and caption" }));
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(onInsertCaption).not.toHaveBeenCalled();
    expect(screen.getByText("Replace what is in Caption?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    expect(onInsertCaption).toHaveBeenCalledWith("The first line.");
  });

  it("inserts into the hook when that field was focused", async () => {
    const onInsertHook = vi.fn();
    const onInsertCaption = vi.fn();
    sheet({ format: "reel", focused: "hook", onInsertHook, onInsertCaption });
    fireEvent.click(await screen.findByRole("button", { name: "Write a hook and caption" }));
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(onInsertHook).toHaveBeenCalledWith("The first line.");
    expect(onInsertCaption).not.toHaveBeenCalled();
  });

  it("skips a locked caption and offers the hook", async () => {
    const onInsertHook = vi.fn();
    const onInsertCaption = vi.fn();
    sheet({ format: "reel", captionLocked: true, onInsertHook, onInsertCaption });
    fireEvent.click(await screen.findByRole("button", { name: "Write a hook and caption" }));
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(onInsertHook).toHaveBeenCalledWith("The first line.");
    expect(onInsertCaption).not.toHaveBeenCalled();
  });

  it("offers no field on a story", async () => {
    sheet({ format: "story" });
    fireEvent.click(await screen.findByRole("button", { name: "Write a hook and caption" }));
    expect(await screen.findByText("A draft.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Insert" })).not.toBeInTheDocument();
  });

  it("shows Check this above both drafts and inserts each field on its own", async () => {
    vi.mocked(askHaloSense).mockResolvedValueOnce({
      success: true,
      data: {
        reply: {
          kind: "draft",
          text: "A draft.",
          hook: "The first line.",
          draft: "The caption itself.",
          checks: ["PCOS is a hormone condition."],
        },
        asksLeft: 49,
        resetsAt: "2026-11-25T18:30:00.000Z",
      },
    });
    const onInsertHook = vi.fn();
    const onInsertCaption = vi.fn();
    sheet({ format: "reel", onInsertHook, onInsertCaption });
    fireEvent.click(await screen.findByRole("button", { name: "Write a hook and caption" }));
    const fact = await screen.findByText("PCOS is a hormone condition.");
    const caption = screen.getByText("The caption itself.");
    expect(fact.compareDocumentPosition(caption) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Insert hook" }));
    fireEvent.click(screen.getByRole("button", { name: "Insert caption" }));
    expect(onInsertHook).toHaveBeenCalledWith("The first line.");
    expect(onInsertCaption).toHaveBeenCalledWith("The caption itself.");
    expect(screen.queryByRole("button", { name: "Insert" })).not.toBeInTheDocument();
  });
});
