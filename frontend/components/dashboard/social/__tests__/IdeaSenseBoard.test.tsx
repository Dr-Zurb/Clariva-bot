import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseIdeaBridgeProvider, type HaloSenseIdeaBridge } from "@/components/liora/idea-page";
import { SocialBoard } from "../SocialBoard";
import { createSocialCard, deleteSocialCard, updateSocialCard, type SocialCard } from "../social-cards";
import { suggestHaloSenseTitles } from "@/lib/liora/api";

vi.mock("@/lib/liora/enabled", () => ({
  isHaloSenseEnabled: () => true,
}));

vi.mock("@/lib/liora/api", () => ({
  suggestHaloSenseTitles: vi.fn(),
}));

vi.mock("../social-board-cache", () => ({
  peekSocialCards: () => null,
  loadSocialBoard: vi.fn(async () => []),
}));

vi.mock("../social-cards", async () => {
  const actual = await vi.importActual<typeof import("../social-cards")>("../social-cards");
  return {
    ...actual,
    createSocialCard: vi.fn(),
    updateSocialCard: vi.fn(),
    deleteSocialCard: vi.fn(),
  };
});

function card(partial: Pick<SocialCard, "id" | "title" | "stage">): SocialCard {
  return {
    format: null,
    topic: null,
    words: {},
    hasFile: false,
    fileKind: null,
    sourceUrl: null,
    scheduledAt: null,
    makeAt: null,
    editorName: null,
    handoff: null,
    publishError: null,
    instagramUrl: null,
    visitCount: 0,
    columnId: null,
    deletedAt: null,
    pagePath: null,
    postable: true,
    createdAt: "2026-11-20T00:00:00.000Z",
    updatedAt: "2026-11-20T00:00:00.000Z",
    ...partial,
  };
}

describe("Ideas column Halo Sense", () => {
  beforeEach(() => {
    vi.mocked(suggestHaloSenseTitles).mockReset();
    vi.mocked(createSocialCard).mockReset();
    vi.mocked(updateSocialCard).mockReset();
    vi.mocked(deleteSocialCard).mockReset();
  });

  it("adds titles to Ideas, refreshes one, and undoes only the card that stayed in the stack", async () => {
    vi.mocked(suggestHaloSenseTitles)
      .mockResolvedValueOnce({
        success: true,
        data: { titles: ["Fees", "Parents"], asksLeft: 49, resetsAt: "2026-11-20T18:30:00.000Z" },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { titles: ["School fees"], asksLeft: 48, resetsAt: "2026-11-20T18:30:00.000Z" },
      });
    vi.mocked(createSocialCard)
      .mockResolvedValueOnce(card({ id: "a", title: "Fees", stage: "thoughts" }))
      .mockResolvedValueOnce(card({ id: "b", title: "Parents", stage: "thoughts" }));
    vi.mocked(updateSocialCard).mockResolvedValue(card({ id: "a", title: "School fees", stage: "thoughts" }));
    vi.mocked(deleteSocialCard).mockResolvedValue(undefined);

    render(<SocialBoard token="token" />);
    expect(await screen.findByRole("button", { name: "Add quick ideas" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add quick ideas" })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Add quick ideas" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));

    await waitFor(() => expect(createSocialCard).toHaveBeenCalledTimes(2));
    expect(createSocialCard).toHaveBeenNthCalledWith(1, "token", "Fees", "thoughts");
    expect(createSocialCard).toHaveBeenNthCalledWith(2, "token", "Parents", "thoughts");
    expect(suggestHaloSenseTitles).toHaveBeenCalledWith("token", {
      count: 2,
      steer: undefined,
      titles: [],
    });

    fireEvent.click(await screen.findByRole("button", { name: "Refresh Fees" }));
    await waitFor(() =>
      expect(updateSocialCard).toHaveBeenCalledWith("token", "a", { title: "School fees" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "School fees" }));
    expect(screen.queryByRole("button", { name: "Refresh School fees" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(deleteSocialCard).toHaveBeenCalledTimes(1));
    expect(deleteSocialCard).toHaveBeenCalledWith("token", "b");
    expect(deleteSocialCard).not.toHaveBeenCalledWith("token", "a");
  });

  it("adds a chat list into Ideas without asking again, and Undo removes that stack", async () => {
    let bridge: HaloSenseIdeaBridge | null = null;
    vi.mocked(createSocialCard)
      .mockResolvedValueOnce(card({ id: "c", title: "One", stage: "thoughts" }))
      .mockResolvedValueOnce(card({ id: "d", title: "Two", stage: "thoughts" }));
    vi.mocked(deleteSocialCard).mockResolvedValue(undefined);

    render(
      <HaloSenseIdeaBridgeProvider
        onChange={(next) => {
          bridge = next;
        }}
      >
        <SocialBoard token="token" />
      </HaloSenseIdeaBridgeProvider>,
    );
    await screen.findByRole("button", { name: "Add quick ideas" });
    await waitFor(() => expect(bridge?.add).toEqual(expect.any(Function)));
    await bridge?.add(["One", "Two"]);

    expect(suggestHaloSenseTitles).not.toHaveBeenCalled();
    expect(createSocialCard).toHaveBeenNthCalledWith(1, "token", "One", "thoughts");
    expect(createSocialCard).toHaveBeenNthCalledWith(2, "token", "Two", "thoughts");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(deleteSocialCard).toHaveBeenCalledTimes(2));
    expect(deleteSocialCard).toHaveBeenCalledWith("token", "c");
    expect(deleteSocialCard).toHaveBeenCalledWith("token", "d");
  });
});
