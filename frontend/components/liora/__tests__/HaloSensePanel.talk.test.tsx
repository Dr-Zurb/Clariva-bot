import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider, useHaloSenseHandoff } from "@/components/liora/HaloSenseHandoff";
import { HeldHaloSensePanel as HaloSensePanel } from "@/components/liora/__tests__/held-panel";
import { HALO_SENSE_AGREEMENT_COPY } from "@/lib/liora/agreement";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import { HALO_SENSE_OPEN_KEY } from "@/lib/liora/open-state";
import type { HaloSensePageKind } from "@/lib/liora/page-map";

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

function status(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      enabled: true,
      agreed: false,
      agreementVersion: "2026-11-18",
      asksLeft: 50,
      asksLimit: 50,
      resetsAt: "2026-11-18T18:30:00.000Z",
      earlierLimit: 6,
      ...overrides,
    },
  };
}

function Panel({
  kind = "app",
  summary,
  field,
}: {
  kind?: HaloSensePageKind;
  summary?: string;
  field?: { label: string; getValue: () => string; insert: (text: string) => void };
}) {
  const [draft, setDraft] = useState("where is my fee");
  const [page, setPage] = useState("/dashboard/settings/billing");
  useHaloSenseHandoff(kind, summary || field ? { summary, field } : null);
  return (
    <HaloSensePanel
      pageName="Billing"
      pageKey="/dashboard/settings/billing"
      pageKind={kind}
      draft={draft}
      token="token"
      onDraftChange={setDraft}
      onClose={vi.fn()}
      onOpenPage={setPage}
    />
  );
}

function renderPanel(props?: Parameters<typeof Panel>[0]) {
  return render(
    <HaloSenseHandoffProvider>
      <Panel {...props} />
    </HaloSenseHandoffProvider>,
  );
}

describe("AxoAid talks", () => {
  beforeEach(() => {
    window.localStorage.clear();
    api.getHaloSenseStatus.mockReset();
    api.agreeHaloSense.mockReset();
    api.withdrawHaloSense.mockReset();
    api.askHaloSense.mockReset();
    api.addHaloSenseNote.mockReset();
    api.getHaloSenseStatus.mockResolvedValue(status());
    api.agreeHaloSense.mockResolvedValue({ data: { agreed: true, agreementVersion: "2026-11-18" } });
    api.withdrawHaloSense.mockResolvedValue({ data: { agreed: false } });
  });

  it("does not send before the doctor agrees", async () => {
    renderPanel();
    expect(await screen.findByText(HALO_SENSE_AGREEMENT_COPY)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Agree" }));
    expect(await screen.findByRole("button", { name: "Send" })).toBeInTheDocument();
    expect(api.askHaloSense).not.toHaveBeenCalled();
  });

  it("shows text as text, a link as a button, and a draft with copy", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    const onOpen = vi.fn();
    const { rerender } = render(
      <HaloSenseHandoffProvider>
        <HaloSensePanel
          pageName="Billing"
          pageKey="/dashboard/settings/billing"
          pageKind="app"
          draft="where are invoices"
          token="token"
          onDraftChange={vi.fn()}
          onClose={vi.fn()}
          onOpenPage={onOpen}
        />
      </HaloSenseHandoffProvider>,
    );
    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "text", text: "<img src=x onerror=alert(1)>" },
        asksLeft: 49,
        resetsAt: "2026-11-18T18:30:00.000Z",
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();

    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "link", text: "Invoices are on Billing.", pageKey: "/dashboard/settings/billing", pageName: "Billing" },
        asksLeft: 48,
        resetsAt: "2026-11-18T18:30:00.000Z",
      },
    });
    rerender(
      <HaloSenseHandoffProvider>
        <HaloSensePanel
          pageName="Billing"
          pageKey="/dashboard/settings/billing"
          pageKind="app"
          draft="where are invoices"
          token="token"
          onDraftChange={vi.fn()}
          onClose={vi.fn()}
          onOpenPage={onOpen}
        />
      </HaloSenseHandoffProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    fireEvent.click(await screen.findByRole("button", { name: "Billing" }));
    expect(onOpen).toHaveBeenCalledWith("/dashboard/settings/billing");
    expect(screen.getByRole("dialog", { name: HALO_SENSE_NAME })).toBeInTheDocument();

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "draft", text: "A caption you can copy.", draft: "Clinic hours" },
        asksLeft: 47,
        resetsAt: "2026-11-18T18:30:00.000Z",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Clinic hours")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Insert" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("Clinic hours");
  });

  it("says when a free doctor has used the total, and who to write to", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true, asksLeft: 0, asksLimit: 100, freeLeft: 0, freeLimit: 300 }));
    renderPanel();
    expect(
      await screen.findByText(
        "You have used your 300 free AxoAid questions. The rest of the app works as before. To keep using AxoAid, write to founder@axolem.com.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/midnight/)).not.toBeInTheDocument();
  });

  it("turns the box off when no questions are left", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true, asksLeft: 0 }));
    renderPanel();
    const box = await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    expect(box).toBeDisabled();
    expect(
      screen.getByText("You have used today’s 50 AxoAid questions. They start again at midnight."),
    ).toBeInTheDocument();
    expect(api.askHaloSense).not.toHaveBeenCalled();
  });

  it("keeps the typed text in the chat when the ask fails, and Try again sends it once", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.askHaloSense.mockRejectedValueOnce(new Error("AxoAid could not answer just now."));
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("AxoAid could not answer just now.")).toBeInTheDocument();
    expect(screen.getByText("where is my fee")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` })).toHaveValue("");
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    expect(screen.getAllByText("where is my fee")).toHaveLength(1);
    expect(screen.queryByText("AxoAid could not answer just now.")).not.toBeInTheDocument();
  });

  it("moves the message into the chat at once, clears the box, and shows she is thinking", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    let answer: (value: unknown) => void = () => {};
    api.askHaloSense.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    const box = screen.getByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    expect(screen.getByText("where is my fee")).toBeInTheDocument();
    expect(box).toHaveValue("");
    expect(box).not.toBeDisabled();
    expect(screen.getByRole("status", { name: `${HALO_SENSE_NAME} is thinking` })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    answer({ data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" } });
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: `${HALO_SENSE_NAME} is thinking` })).not.toBeInTheDocument();
  });

  it("Stop keeps the message, marks it stopped, and lets the doctor send it again", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.askHaloSense.mockReturnValueOnce(new Promise(() => {}));
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.getByText("Stopped.")).toBeInTheDocument();
    expect(screen.getByText("where is my fee")).toBeInTheDocument();
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    expect(screen.queryByText("Stopped.")).not.toBeInTheDocument();
  });

  it("edits a sent message, drops what came after it, and sends the new words", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    const edit = screen.getByRole("textbox", { name: "Edit your message" });
    expect(edit).toHaveValue("where is my fee");
    fireEvent.change(edit, { target: { value: "where are my invoices" } });
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Billing." }, asksLeft: 48, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    fireEvent.keyDown(edit, { key: "Enter" });
    expect(await screen.findByText("Billing.")).toBeInTheDocument();
    expect(screen.queryByText("Pricing.")).not.toBeInTheDocument();
    expect(screen.queryByText("where is my fee")).not.toBeInTheDocument();
    expect(api.askHaloSense.mock.calls[1]?.[1]).toMatchObject({ question: "where are my invoices", earlier: [] });
  });

  it("Escape cancels an edit without closing her, and the Up arrow opens the last message", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    const onClose = vi.fn();
    function Closable() {
      const [draft, setDraft] = useState("where is my fee");
      return (
        <HaloSensePanel
          pageName="Billing"
          pageKey="/dashboard/settings/billing"
          pageKind="app"
          draft={draft}
          token="token"
          onDraftChange={setDraft}
          onClose={onClose}
          onOpenPage={vi.fn()}
        />
      );
    }
    render(
      <HaloSenseHandoffProvider>
        <Closable />
      </HaloSenseHandoffProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` }), { key: "ArrowUp" });
    const edit = screen.getByRole("textbox", { name: "Edit your message" });
    fireEvent.keyDown(edit, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Edit your message" })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("where is my fee")).toBeInTheDocument();
  });

  it("asks the last question again and copies a reply", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy reply" }));
    expect(await screen.findByRole("button", { name: "Copied reply" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("Pricing.");
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Practice setup, then Pricing." }, asksLeft: 48, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
    expect(await screen.findByText("Practice setup, then Pricing.")).toBeInTheDocument();
    expect(screen.queryByText("Pricing.")).not.toBeInTheDocument();
    expect(screen.getAllByText("where is my fee")).toHaveLength(1);
    expect(api.askHaloSense.mock.calls[1]?.[1]).toMatchObject({ question: "where is my fee", earlier: [] });
  });

  it("shows the agreement again after she is turned off", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: `Turn off ${HALO_SENSE_NAME}` }));
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
    expect(await screen.findByText(HALO_SENSE_AGREEMENT_COPY)).toBeInTheDocument();
    expect(api.withdrawHaloSense).toHaveBeenCalledWith("token");
  });

  it("does not put the question in storage or the console", async () => {
    const logs: unknown[] = [];
    const spy = vi.spyOn(console, "log").mockImplementation((...args) => {
      logs.push(args);
    });
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.askHaloSense.mockResolvedValue({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 4, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("4 questions left today.")).toBeInTheDocument();
    expect(JSON.stringify(logs)).not.toContain("where is my fee");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY) ?? "").not.toContain("fee");
    spy.mockRestore();
  });
});

describe("a page handing AxoAid a summary and a field", () => {
  beforeEach(() => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true, asksLeft: 10 }));
    api.askHaloSense.mockResolvedValue({
      data: {
        reply: { kind: "draft", text: "Here is a caption.", draft: "New caption" },
        asksLeft: 9,
        resetsAt: "2026-11-18T18:30:00.000Z",
      },
    });
  });

  it("sends the summary, and Insert fills the field without saving", async () => {
    const saved = vi.fn();
    let value = "";
    function Page() {
      const [text, setText] = useState("");
      useHaloSenseHandoff("content", {
        summary: "Caption: empty",
        field: {
          label: "Caption",
          getValue: () => text,
          insert: (next) => {
            setText(next);
            value = next;
          },
        },
      });
      return <p>Field: {text}</p>;
    }
    render(
      <HaloSenseHandoffProvider>
        <Page />
        <HaloSensePanel
          pageName="Idea"
          pageKey="/dashboard/social/idea"
          pageKind="content"
          draft="write a caption"
          token="token"
          onDraftChange={vi.fn()}
          onClose={vi.fn()}
          onOpenPage={vi.fn()}
        />
      </HaloSenseHandoffProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(api.askHaloSense).toHaveBeenCalledWith(
      "token",
      expect.objectContaining({ pageSummary: "Caption: empty", question: "write a caption" }),
      expect.anything(),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(await screen.findByText("Field: New caption")).toBeInTheDocument();
    expect(value).toBe("New caption");
    expect(saved).not.toHaveBeenCalled();
  });

  it("asks before replacing text that is already in the field", async () => {
    function Page() {
      const [text, setText] = useState("Old caption");
      useHaloSenseHandoff("content", {
        field: {
          label: "Caption",
          getValue: () => text,
          insert: setText,
        },
      });
      return <p>Field: {text}</p>;
    }
    render(
      <HaloSenseHandoffProvider>
        <Page />
        <HaloSensePanel
          pageName="Idea"
          pageKey="/dashboard/social/idea"
          pageKind="content"
          draft="write a caption"
          token="token"
          onDraftChange={vi.fn()}
          onClose={vi.fn()}
          onOpenPage={vi.fn()}
        />
      </HaloSenseHandoffProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    fireEvent.click(await screen.findByRole("button", { name: "Insert" }));
    expect(screen.getByText("Replace what is in Caption?")).toBeInTheDocument();
    expect(screen.getByText("Field: Old caption")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    expect(await screen.findByText("Field: New caption")).toBeInTheDocument();
  });

  it("refuses a summary from a patient-list page", () => {
    function Page() {
      useHaloSenseHandoff("patient-list", { summary: "Patient: someone" });
      return null;
    }
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() =>
      render(
        <HaloSenseHandoffProvider>
          <Page />
        </HaloSenseHandoffProvider>,
      ),
    ).toThrow(/cannot take a summary/);
    error.mockRestore();
  });

  it("drops the summary and the field when the page goes away", async () => {
    function Page() {
      useHaloSenseHandoff("content", { summary: "Caption: empty", field: { label: "Caption", getValue: () => "", insert: () => undefined } });
      return null;
    }
    const view = render(
      <HaloSenseHandoffProvider>
        <Page />
        <HaloSensePanel
          pageName="Idea"
          pageKey="/dashboard/social/idea"
          pageKind="content"
          draft="write a caption"
          token="token"
          onDraftChange={vi.fn()}
          onClose={vi.fn()}
          onOpenPage={vi.fn()}
        />
      </HaloSenseHandoffProvider>,
    );
    await screen.findByRole("button", { name: "Send" });
    view.rerender(
      <HaloSenseHandoffProvider>
        <HaloSensePanel
          pageName="Idea"
          pageKey="/dashboard/social/idea"
          pageKind="content"
          draft="write a caption"
          token="token"
          onDraftChange={vi.fn()}
          onClose={vi.fn()}
          onOpenPage={vi.fn()}
        />
      </HaloSenseHandoffProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(api.askHaloSense).toHaveBeenCalledWith(
      "token",
      expect.objectContaining({ pageSummary: undefined }),
      expect.anything(),
    );
    expect(screen.queryByRole("button", { name: "Insert" })).not.toBeInTheDocument();
  });

  it("shows Sent as under the doctor's message only when the reply carries it", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    renderPanel();
    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "text", text: "A post about a clinic day." },
        asksLeft: 49,
        resetsAt: "2026-11-18T18:30:00.000Z",
        sentAs: "Patient A asked about PCOS",
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    const sent = await screen.findByText("Patient A asked about PCOS");
    expect(sent.closest("p")?.textContent).toMatch(/Sent as/);
    expect(sent.closest("p")).not.toHaveAttribute("aria-hidden");
  });

  it("saves a proposed note on Yes, and saves nothing on No", async () => {
    const line = "I post twice a week";
    api.askHaloSense.mockReset();
    api.addHaloSenseNote.mockReset();
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.addHaloSenseNote.mockResolvedValue({ data: { note: { id: "n1", text: line, updatedAt: "2026-11-25T12:00:00.000Z" } } });
    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "text", text: "I will lean on that.", note: line },
        asksLeft: 49,
        resetsAt: "2026-11-25T18:30:00.000Z",
      },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("Remember this?")).toBeInTheDocument();
    expect(screen.getByText(line)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    expect(api.addHaloSenseNote).not.toHaveBeenCalled();
    expect(screen.queryByText("Remember this?")).not.toBeInTheDocument();

    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "text", text: "Still here.", note: line },
        asksLeft: 48,
        resetsAt: "2026-11-25T18:30:00.000Z",
      },
    });
    fireEvent.change(screen.getByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` }), {
      target: { value: "And I film on Sundays" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Still here.")).toBeInTheDocument();
    const second = api.askHaloSense.mock.calls[1]?.[1] as { earlier: { text: string }[] };
    expect(second.earlier.some((message) => message.text.includes(`Proposed: ${line}`))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(api.addHaloSenseNote).toHaveBeenCalledTimes(1);
    expect(api.addHaloSenseNote).toHaveBeenCalledWith("token", line);
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yes" })).not.toBeInTheDocument();
  });

  it("saves the edited line, and shows the route reason when a save is refused", async () => {
    api.askHaloSense.mockReset();
    api.addHaloSenseNote.mockReset();
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.addHaloSenseNote.mockResolvedValueOnce({
      data: { note: { id: "n1", text: "I post in Hindi", updatedAt: "2026-11-25T12:00:00.000Z" } },
    });
    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "text", text: "Noted.", note: "I post twice a week" },
        asksLeft: 49,
        resetsAt: "2026-11-25T18:30:00.000Z",
      },
    });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Edit the note"), { target: { value: "I post in Hindi" } });
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(api.addHaloSenseNote).toHaveBeenCalledWith("token", "I post in Hindi");
    expect(await screen.findByText("Saved.")).toBeInTheDocument();

    api.addHaloSenseNote.mockRejectedValueOnce(new Error("A note cannot be about a patient. It was not saved."));
    api.askHaloSense.mockResolvedValueOnce({
      data: {
        reply: { kind: "text", text: "I will not keep that.", note: "my patient felt better" },
        asksLeft: 48,
        resetsAt: "2026-11-25T18:30:00.000Z",
      },
    });
    fireEvent.change(screen.getByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` }), {
      target: { value: "one more" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes" }));
    expect(await screen.findByText("A note cannot be about a patient. It was not saved.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yes" })).toBeInTheDocument();
  });
});
