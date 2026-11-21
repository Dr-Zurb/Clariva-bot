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
}));

describe("HaloSensePanel", () => {
  beforeEach(() => {
    window.localStorage.clear();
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
    await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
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
    fireEvent.click(screen.getByRole("button", { name: "Where do I set my fee?" }));
    fireEvent.click(await screen.findByRole("button", { name: "Add to Ideas" }));
    expect(onAddIdeas).toHaveBeenCalledWith(["Fees", "Water"]);
    expect(askHaloSense).toHaveBeenCalledTimes(1);
    expect(vi.mocked(askHaloSense).mock.calls[0]?.[1]).toMatchObject({ titles: ["Already here"] });
  });

  it("offers three questions for this page and sends the one that is tapped", async () => {
    vi.mocked(askHaloSense).mockResolvedValue({
      data: { reply: { kind: "text", text: "Ideas, Chosen, Making, Ready." }, asksLeft: 49, resetsAt: null },
    });
    const onDraftChange = vi.fn();
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        onDraftChange={onDraftChange}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    expect(await screen.findByRole("button", { name: "What are the columns on Social?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Where are my invoices?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Where do I set my fee?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "What are the columns on Social?" }));
    expect(onDraftChange).toHaveBeenCalledWith("What are the columns on Social?");
    expect(await screen.findByText("Ideas, Chosen, Making, Ready.")).toBeInTheDocument();
    expect(askHaloSense).toHaveBeenCalled();
  });
});
