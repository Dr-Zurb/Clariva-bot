import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider } from "@/components/liora/HaloSenseHandoff";
import { HaloSensePanel } from "@/components/liora/HaloSensePanel";
import { useHaloSensePanel } from "@/components/liora/useHaloSensePanel";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import { HALO_SENSE_OPEN_KEY } from "@/lib/liora/open-state";

const api = vi.hoisted(() => ({
  getHaloSenseStatus: vi.fn(),
  agreeHaloSense: vi.fn(),
  withdrawHaloSense: vi.fn(),
  askHaloSense: vi.fn(),
  streamHaloSenseAsk: vi.fn(() => "fallback" as const),
  addHaloSenseNote: vi.fn(),
  HALO_SENSE_NOTE_LIMIT: 160,
}));

vi.mock("@/lib/liora/api", () => api);
vi.mock("@/lib/liora/enabled", () => ({ isHaloSenseEnabled: () => true }));

function Shell({ path }: { path: string }) {
  const halo = useHaloSensePanel(path, true);
  return (
    <HaloSenseHandoffProvider>
      <button type="button" onClick={() => halo.openPanel("where is my fee", null)}>
        Open
      </button>
      <button type="button" onClick={() => halo.openPanel(halo.draft, null)}>
        Reopen
      </button>
      <span data-testid="chat">
        {halo.chat.turns.map((turn) => `${turn.text}:${turn.state ?? "ok"}`).join("|")}
      </span>
      {halo.open ? (
        <HaloSensePanel
          pageName={halo.pageName}
          pageKey={halo.pageKey}
          pageKind={halo.pageKind}
          draft={halo.draft}
          token="token"
          onDraftChange={halo.setDraft}
          onClose={halo.closePanel}
          onOpenPage={() => undefined}
          chat={halo.chat}
          onChatChange={halo.setChat}
        />
      ) : null}
    </HaloSenseHandoffProvider>
  );
}

const answer = {
  data: {
    reply: { kind: "text" as const, text: "Pricing." },
    asksLeft: 49,
    resetsAt: "2026-11-25T18:30:00.000Z",
  },
};

describe("Halo Sense chat stays in the tab", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    api.getHaloSenseStatus.mockReset();
    api.askHaloSense.mockReset();
    api.getHaloSenseStatus.mockResolvedValue({
      data: {
        enabled: true,
        agreed: true,
        agreementVersion: "2026-11-18",
        asksLeft: 50,
        asksLimit: 50,
        resetsAt: null,
        earlierLimit: 6,
      },
    });
  });

  it("keeps the turns after close and reopen, and across Social and Settings", async () => {
    api.askHaloSense.mockResolvedValueOnce(answer);
    const view = render(<Shell path="/dashboard/social" />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: `Close ${HALO_SENSE_NAME}` }));
    expect(screen.queryByRole("dialog", { name: HALO_SENSE_NAME })).not.toBeInTheDocument();
    expect(screen.getByTestId("chat").textContent).toContain("where is my fee:ok");
    expect(screen.getByTestId("chat").textContent).toContain("Pricing.:ok");

    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    expect(screen.getByText("where is my fee")).toBeInTheDocument();

    view.rerender(<Shell path="/dashboard/settings" />);
    expect(screen.getByText("Pricing.")).toBeInTheDocument();
    view.rerender(<Shell path="/dashboard/social" />);
    expect(screen.getByText("Pricing.")).toBeInTheDocument();

    const stored = [window.localStorage, window.sessionStorage]
      .flatMap((store) =>
        Array.from({ length: store.length }, (_, index) => {
          const key = store.key(index) ?? "";
          return `${key}=${store.getItem(key) ?? ""}`;
        }),
      )
      .join("\n");
    expect(stored).not.toContain("where is my fee");
    expect(stored).not.toContain("Pricing");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY)).toBe("true");
    expect(window.sessionStorage.length).toBe(0);
  });

  it("marks the open ask Stopped when the panel closes, and Try again is there on reopen", async () => {
    api.askHaloSense.mockReturnValueOnce(new Promise(() => undefined));
    render(<Shell path="/dashboard/social" />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(screen.getByRole("status", { name: `${HALO_SENSE_NAME} is thinking` })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: `Close ${HALO_SENSE_NAME}` }));
    expect(screen.getByTestId("chat").textContent).toContain("where is my fee:stopped");

    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
    expect(await screen.findByText("Stopped.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByText("where is my fee")).toBeInTheDocument();
  });
});
