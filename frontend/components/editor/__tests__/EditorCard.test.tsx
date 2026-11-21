import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EditorCard } from "@/components/editor/EditorCard";
import {
  editorCardFileUrl,
  uploadEditorCardFile,
  type SocialCard,
} from "@/components/dashboard/social/social-cards";
import type { EditorCardDetail } from "@/lib/api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/components/dashboard/social/social-cards", async () => {
  const actual = await vi.importActual<
    typeof import("@/components/dashboard/social/social-cards")
  >("@/components/dashboard/social/social-cards");
  return {
    ...actual,
    listEditorCardTurns: vi.fn().mockResolvedValue([]),
    listEditorCardChanges: vi.fn().mockResolvedValue([]),
    listSocialCardChanges: vi.fn().mockResolvedValue([]),
    uploadEditorCardFile: vi.fn(),
    saveEditorCard: vi.fn(),
    editorCardFileUrl: vi.fn().mockResolvedValue("https://files.example/current"),
    editorCardScrapUrl: vi.fn().mockResolvedValue("https://files.example/scrap"),
    editorCardFrameUrl: vi.fn().mockResolvedValue("https://files.example/frame"),
    getInstagramStatus: vi.fn().mockResolvedValue({ data: {} }),
  };
});

function card(patch: Partial<EditorCardDetail> = {}): EditorCardDetail {
  return {
    id: "card-1",
    stage: "making",
    title: "Fever reel",
    format: "reel",
    topic: null,
    words: { note: "Warm and short", caption: "Drink water" },
    hasFile: false,
    fileKind: null,
    postable: false,
    scraps: [{ id: "scrap-1", fileKind: "video", postable: true, face: null }],
    fileId: null,
    frames: [],
    links: [],
    sourceUrl: null,
    scheduledAt: null,
    makeAt: null,
    editorName: null,
    handoff: "with_editor",
    publishError: null,
    instagramUrl: null,
    visitCount: 0,
    columnId: null,
    linkCode: null,
    deletedAt: null,
    createdAt: "2026-11-09T00:00:00.000Z",
    updatedAt: "2026-11-09T00:00:00.000Z",
    ...patch,
  };
}

describe("EditorCard", () => {
  it("opens the doctor sheet without Mark ready or Post", async () => {
    render(<EditorCard token="token" card={card()} />);
    expect(await screen.findByRole("button", { name: "Draft" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Review" })).toBeTruthy();
    expect(screen.getByRole("complementary", { name: "Resources" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next cut" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /mark ready/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Post" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hand to editor" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Draft" }));
    expect(screen.getByText("Warm and short")).toBeTruthy();
    expect(screen.getByLabelText("Caption")).toHaveValue("Drink water");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("plays the next cut and leaves the current file when the upload fails", async () => {
    vi.mocked(uploadEditorCardFile).mockRejectedValue(new Error("no"));
    render(<EditorCard token="token" card={card({ hasFile: true, fileKind: "video" })} />);
    const playing = () =>
      Array.from(document.querySelectorAll("video")).map((node) => node.getAttribute("src"));
    await waitFor(() => {
      expect(playing()).toContain("https://files.example/current");
    });

    fireEvent.change(screen.getByLabelText("Next cut file"), {
      target: { files: [new File(["x"], "cut.webm", { type: "video/webm" })] },
    });
    expect(await screen.findByText("Use a JPEG, PNG, WebP, MP4, or MOV")).toBeTruthy();
    expect(uploadEditorCardFile).not.toHaveBeenCalled();

    vi.mocked(uploadEditorCardFile).mockRejectedValueOnce(new Error("no"));
    fireEvent.change(screen.getByLabelText("Next cut file"), {
      target: { files: [new File(["x"], "cut.mp4", { type: "video/mp4" })] },
    });
    expect(await screen.findByText("The upload did not land.")).toBeTruthy();
    expect(playing()).toContain("https://files.example/current");
    expect(screen.queryByRole("button", { name: /mark ready/i })).toBeNull();
  });

  it("opens when the card has no links yet", () => {
    render(
      <EditorCard
        token="token"
        card={card({
          links: undefined as unknown as EditorCardDetail["links"],
          scraps: undefined as unknown as SocialCard["scraps"],
        })}
      />
    );
    expect(screen.getByRole("button", { name: "Next cut" })).toBeTruthy();
  });

  it("locks the file when the login cannot cut", async () => {
    vi.mocked(editorCardFileUrl).mockClear();
    render(<EditorCard token="token" card={card()} capabilities={["write"]} />);
    expect(await screen.findByRole("button", { name: "Draft" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next cut" })).toBeNull();
    expect(screen.getAllByText("Locked").length).toBeGreaterThan(0);
    expect(editorCardFileUrl).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Draft" }));
    expect(screen.getByLabelText("Script")).not.toHaveAttribute("readonly");
    expect(screen.getByLabelText("Caption")).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: /mark ready/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish now" })).toBeNull();
  });

  it("lets a schedule set a time and keeps post off the sheet", async () => {
    render(<EditorCard token="token" card={card()} capabilities={["cut", "schedule"]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Draft" }));
    expect(screen.getByLabelText("Publish at")).toBeEnabled();
    expect(screen.getByLabelText("Caption")).not.toHaveAttribute("readonly");
    expect(screen.getByLabelText("Script")).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Publish now" })).toBeNull();
    expect(screen.queryByRole("button", { name: /mark ready/i })).toBeNull();
  });
});
