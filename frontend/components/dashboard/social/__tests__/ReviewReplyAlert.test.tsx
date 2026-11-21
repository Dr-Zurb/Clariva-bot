import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewReplyAlert, mayShowReply } from "../ReviewReplyAlert";
import { setReviewSheetCard } from "../review-sheet";

const watchReviewReplies = vi.hoisted(() => vi.fn());
const listSocialCards = vi.hoisted(() => vi.fn());
const listEditorCards = vi.hoisted(() => vi.fn());

vi.mock("../social-cards", () => ({
  watchReviewReplies,
  listSocialCards,
}));

vi.mock("@/lib/api", () => ({
  listEditorCards,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

const CARD = "11111111-1111-4111-8111-111111111111";

let hear: (reply: { cardId: string; writer: "doctor" | "editor" }) => void = () => undefined;

describe("ReviewReplyAlert", () => {
  beforeEach(() => {
    watchReviewReplies.mockReset();
    listSocialCards.mockReset();
    listEditorCards.mockReset();
    setReviewSheetCard(null);
    hear = () => undefined;
    watchReviewReplies.mockImplementation(
      (_viewer: string, onLine: (reply: { cardId: string; writer: "doctor" | "editor" }) => void) => {
        hear = onLine;
        return () => undefined;
      }
    );
  });

  it("shows one alert for the editor’s line and never the words", async () => {
    listSocialCards.mockResolvedValue([
      {
        id: CARD,
        title: "Fever reel",
        editorName: "Priya",
        words: { note: "room two" },
      },
    ]);
    render(<ReviewReplyAlert token="token" viewer="doctor" />);
    hear({ cardId: CARD, writer: "doctor" });
    hear({ cardId: CARD, writer: "editor" });
    hear({ cardId: CARD, writer: "editor" });
    expect(await screen.findByText("Priya replied · Fever reel")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute(
      "href",
      `/dashboard/social?card=${CARD}`
    );
    expect(document.body.textContent).not.toContain("room two");
    expect(listSocialCards).toHaveBeenCalledTimes(1);
  });

  it("stays quiet when that card’s sheet is already open", async () => {
    listSocialCards.mockResolvedValue([
      { id: CARD, title: "Fever reel", editorName: "Priya", words: { note: "room two" } },
    ]);
    setReviewSheetCard(CARD);
    render(<ReviewReplyAlert token="token" viewer="doctor" />);
    hear({ cardId: CARD, writer: "editor" });
    await waitFor(() => expect(watchReviewReplies).toHaveBeenCalled());
    expect(screen.queryByText(/replied/)).not.toBeInTheDocument();
    expect(listSocialCards).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("room two");
  });

  it("closes by hand", async () => {
    listSocialCards.mockResolvedValue([
      { id: CARD, title: "Fever reel", editorName: "Priya" },
    ]);
    render(<ReviewReplyAlert token="token" viewer="doctor" />);
    hear({ cardId: CARD, writer: "editor" });
    expect(await screen.findByText("Priya replied · Fever reel")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Priya replied · Fever reel")).not.toBeInTheDocument();
  });

  it("names the doctor for the editor and opens that card", async () => {
    listEditorCards.mockResolvedValue({
      data: { cards: [{ id: CARD, title: "Fever reel", hasFile: true }] },
    });
    render(<ReviewReplyAlert token="token" viewer="editor" />);
    hear({ cardId: CARD, writer: "editor" });
    hear({ cardId: CARD, writer: "doctor" });
    expect(await screen.findByText("The doctor replied · Fever reel")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", `/editor/${CARD}`);
    expect(listEditorCards).toHaveBeenCalledTimes(1);
  });

  it("refuses your own line, the open card, and a repeat inside a minute", () => {
    const reply = { cardId: CARD, writer: "editor" as const };
    expect(mayShowReply(reply, "doctor", null, null, 1_000)).toBe(true);
    expect(mayShowReply({ cardId: CARD, writer: "doctor" }, "doctor", null, null, 1_000)).toBe(false);
    expect(mayShowReply(reply, "doctor", CARD, null, 1_000)).toBe(false);
    expect(mayShowReply(reply, "doctor", null, 1_000, 30_000)).toBe(false);
    expect(mayShowReply(reply, "doctor", null, 1_000, 70_000)).toBe(true);
  });
});
