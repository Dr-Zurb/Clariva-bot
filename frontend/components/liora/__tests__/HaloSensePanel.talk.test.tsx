import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider, useHaloSenseHandoff } from "@/components/liora/HaloSenseHandoff";
import { HaloSensePanel } from "@/components/liora/HaloSensePanel";
import { HALO_SENSE_AGREEMENT_COPY } from "@/lib/liora/agreement";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import { HALO_SENSE_OPEN_KEY } from "@/lib/liora/open-state";
import type { HaloSensePageKind } from "@/lib/liora/page-map";

const api = vi.hoisted(() => ({
  getHaloSenseStatus: vi.fn(),
  agreeHaloSense: vi.fn(),
  withdrawHaloSense: vi.fn(),
  askHaloSense: vi.fn(),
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

describe("Halo Sense talks", () => {
  beforeEach(() => {
    window.localStorage.clear();
    api.getHaloSenseStatus.mockReset();
    api.agreeHaloSense.mockReset();
    api.withdrawHaloSense.mockReset();
    api.askHaloSense.mockReset();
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

  it("turns the box off when no asks are left", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true, asksLeft: 0 }));
    renderPanel();
    const box = await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    expect(box).toBeDisabled();
    expect(screen.getByText(/done for today/)).toBeInTheDocument();
    expect(api.askHaloSense).not.toHaveBeenCalled();
  });

  it("keeps the typed text when the ask fails", async () => {
    api.getHaloSenseStatus.mockResolvedValue(status({ agreed: true }));
    api.askHaloSense.mockRejectedValue(new Error("Halo Sense could not answer just now."));
    const onDraftChange = vi.fn();
    render(
      <HaloSenseHandoffProvider>
        <HaloSensePanel
          pageName="Billing"
          pageKey="/dashboard/settings/billing"
          pageKind="app"
          draft="where is my fee"
          token="token"
          onDraftChange={onDraftChange}
          onClose={vi.fn()}
          onOpenPage={vi.fn()}
        />
      </HaloSenseHandoffProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));
    expect(await screen.findByText("Halo Sense could not answer just now.")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("where is my fee");
    expect(onDraftChange).not.toHaveBeenCalledWith("");
    api.askHaloSense.mockResolvedValueOnce({
      data: { reply: { kind: "text", text: "Pricing." }, asksLeft: 49, resetsAt: "2026-11-18T18:30:00.000Z" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Pricing.")).toBeInTheDocument();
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
    expect(await screen.findByText("4 asks left today.")).toBeInTheDocument();
    expect(JSON.stringify(logs)).not.toContain("where is my fee");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY) ?? "").not.toContain("fee");
    spy.mockRestore();
  });
});

describe("a page handing Halo Sense a summary and a field", () => {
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
});
