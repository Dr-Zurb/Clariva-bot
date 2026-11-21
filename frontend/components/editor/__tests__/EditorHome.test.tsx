import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EditorHome } from "@/components/editor/EditorHome";
import { getEditorSession, patchEditorSettings } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  getEditorSession: vi.fn().mockResolvedValue({ data: { ready: true, capabilities: [], roundsIncluded: 3 } }),
  patchEditorSettings: vi.fn(),
}));

describe("EditorHome", () => {
  it("says there is nothing there yet and has no card controls", () => {
    render(<EditorHome />);
    expect(screen.getByRole("heading", { name: "Content cards" })).toBeTruthy();
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /mark ready/i })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText(/instagram/i)).toBeNull();
    expect(screen.queryByText(/instruction/i)).toBeNull();
  });

  it("lists handed cards and still has no message box", () => {
    render(<EditorHome cards={[{ id: "card-1", title: "Fever reel" }]} />);
    expect(screen.getByRole("link", { name: "Fever reel" }).getAttribute("href")).toBe(
      "/editor/card-1"
    );
    expect(screen.queryByText("Nothing here yet.")).toBeNull();
    expect(screen.queryByRole("button", { name: /mark ready/i })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("puts cards with new lines first and shows the count", () => {
    render(
      <EditorHome
        cards={[
          { id: "old", title: "Quiet reel" },
          { id: "new", title: "Fever reel", unread: 2 },
          { id: "also", title: "Cough reel", unread: 1 },
        ]}
      />
    );
    const links = screen.getAllByRole("link").map((link) => link.textContent ?? "");
    expect(links[0]).toContain("Fever reel");
    expect(links[0]).toContain("2 new");
    expect(links[1]).toContain("Cough reel");
    expect(links[1]).toContain("1 new");
    expect(links[2]).toContain("Quiet reel");
    expect(links[2]).not.toContain("new");
  });

  it("shows whose turn it is and keeps a failed save on the last number", async () => {
    const save = vi.mocked(patchEditorSettings);
    save.mockRejectedValueOnce(new Error("Could not save"));
    render(
      <EditorHome
        token="token"
        cards={[
          {
            id: "doctor",
            title: "Quiet reel",
            round: {
              holder: "doctor",
              since: "2026-11-18T00:00:00.000Z",
              cut: 2,
              sent: 1,
              included: 3,
              extra: 0,
            },
          },
          {
            id: "mine",
            title: "Fever reel",
            round: {
              holder: "editor",
              since: "2026-11-18T00:00:00.000Z",
              cut: 1,
              sent: 2,
              included: 3,
              extra: 0,
            },
          },
        ]}
      />
    );
    const links = screen.getAllByRole("link").map((link) => link.textContent ?? "");
    expect(links[0]).toContain("Fever reel");
    expect(links[0]).toContain("Changes sent · Round 2");
    expect(links[1]).toContain("With the doctor · Cut 2");
    const field = await screen.findByRole("textbox", { name: "Rounds you include" });
    await waitFor(() => expect((field as HTMLInputElement).value).toBe("3"));
    fireEvent.change(field, { target: { value: "4" } });
    fireEvent.blur(field);
    expect(await screen.findByText("Could not save")).toBeTruthy();
    expect((field as HTMLInputElement).value).toBe("3");
    expect(getEditorSession).toHaveBeenCalled();
  });
});
