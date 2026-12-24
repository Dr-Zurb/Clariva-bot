import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HeldHaloSensePanel as HaloSensePanel } from "@/components/liora/__tests__/held-panel";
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
  streamHaloSenseAsk: vi.fn(() => "fallback" as const),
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
    fireEvent.click(await screen.findByRole("button", { name: "Add 2 to Ideas" }));
    expect(onAddIdeas).toHaveBeenCalledWith(["Fees", "Water"]);
    expect(askHaloSense).toHaveBeenCalledTimes(1);
    expect(vi.mocked(askHaloSense).mock.calls[0]?.[1]).toMatchObject({ titles: ["Already here"] });
    expect(await screen.findByRole("button", { name: "Added" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Fees, added" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Water, added" })).toBeDisabled();
    expect(screen.queryByText("1. Fees")).toBeNull();
  });

  it("shows a short line above titles and sends titles already shown", async () => {
    vi.mocked(askHaloSense).mockImplementation(async () => {
      const calls = vi.mocked(askHaloSense).mock.calls.length;
      if (calls === 1) {
        return {
          data: {
            reply: { kind: "titles", text: "A few for this clinic.", titles: ["Winter skin"] },
            asksLeft: 49,
            resetsAt: null,
          },
        };
      }
      return {
        data: {
          reply: { kind: "text", text: "Noted." },
          asksLeft: 48,
          resetsAt: null,
        },
      };
    });
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: `Message ${HALO_SENSE_NAME}` });
    fireEvent.click(screen.getByRole("button", { name: "What should I post this week?" }));
    expect(await screen.findByText("A few for this clinic.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Winter skin" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "More like these" }));
    expect(await screen.findByText("Noted.")).toBeInTheDocument();
    expect(vi.mocked(askHaloSense).mock.calls[1]?.[1]).toMatchObject({
      question: "More like these",
      shown: ["Winter skin"],
    });
  });

  it("adds only the ticked titles, in order, and turns the button off at zero", async () => {
    const titles = ["Fees", "Water", "Sleep", "Walk", "Food"];
    vi.mocked(askHaloSense).mockResolvedValue({
      data: {
        reply: {
          kind: "titles",
          text: "Here are 5 titles. Ask again for the rest.\n1. Fees\n2. Water\n3. Sleep\n4. Walk\n5. Food",
          titles,
        },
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
        onAddIdeas={onAddIdeas}
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "What should I post this week?" }));
    expect(await screen.findByText("Here are 5 titles. Ask again for the rest.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeNull();
    const water = screen.getByRole("checkbox", { name: "Water" });
    const walk = screen.getByRole("checkbox", { name: "Walk" });
    expect(water.className).toContain("focus-visible:ring-ring");
    water.focus();
    fireEvent.keyDown(water, { key: " " });
    fireEvent.keyUp(water, { key: " " });
    fireEvent.click(water);
    expect(water).toHaveAttribute("aria-checked", "false");
    fireEvent.click(walk);
    expect(screen.getByRole("button", { name: "Add 3 to Ideas" })).toBeEnabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Fees" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sleep" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Food" }));
    expect(screen.getByRole("button", { name: "Add 0 to Ideas" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Fees" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sleep" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Food" }));
    fireEvent.click(screen.getByRole("button", { name: "Add 3 to Ideas" }));
    expect(onAddIdeas).toHaveBeenCalledWith(["Fees", "Sleep", "Food"]);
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

  it("offers no post ideas while Social is locked", async () => {
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        socialLocked
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    expect(await screen.findByRole("button", { name: "Where do I change my plan?" })).toBeInTheDocument();
    expect(screen.getByText(/Social is locked on your plan/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /should I post/ })).toBeNull();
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

  it("shows title follow-ups only on the latest reply, and sends the tapped words", async () => {
    vi.mocked(askHaloSense)
      .mockResolvedValueOnce({
        data: { reply: { kind: "titles", text: "1. Fees", titles: ["Fees"] }, asksLeft: 49, resetsAt: null },
      })
      .mockResolvedValueOnce({
        data: { reply: { kind: "text", text: "Try a shorter list." }, asksLeft: 48, resetsAt: null },
      });
    render(
      <HaloSensePanel
        pageName="Social board"
        pageKey="/dashboard/social"
        pageKind="content"
        draft=""
        token="token"
        onAddIdeas={vi.fn(async () => {})}
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "What should I post this week?" }));
    const more = await screen.findByRole("button", { name: "More like these" });
    expect(screen.getByRole("button", { name: "In Hindi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shorter titles" })).toBeInTheDocument();
    expect(more.className).toContain("focus-visible:ring-ring");
    expect(more.parentElement?.className).toContain("flex-wrap");
    fireEvent.click(more);
    expect(await screen.findByText("Try a shorter list.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More like these" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "In Hindi" })).not.toBeInTheDocument();
    expect(vi.mocked(askHaloSense).mock.calls[1]?.[1]).toMatchObject({ question: "More like these" });
  });

  it("shows draft follow-ups and none under a link", async () => {
    vi.mocked(askHaloSense).mockResolvedValueOnce({
      data: {
        reply: { kind: "draft", text: "A caption.", draft: "Clinic hours" },
        asksLeft: 49,
        resetsAt: null,
      },
    });
    render(
      <HaloSensePanel
        pageName="Idea"
        pageKey="/dashboard/social/idea"
        pageKind="content"
        draft=""
        token="token"
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Write this idea out" }));
    expect(await screen.findByRole("button", { name: "Shorter" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "In Hinglish" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Another version" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More like these" })).not.toBeInTheDocument();
  });

  it("keeps the view when a reply arrives above the bottom, and Jump to latest returns", async () => {
    let finish: (value: unknown) => void = () => undefined;
    vi.mocked(askHaloSense).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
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
    fireEvent.click(await screen.findByRole("button", { name: "Where do I set my fee?" }));
    const thread = screen.getByTestId("halo-sense-thread");
    Object.defineProperty(thread, "scrollHeight", { configurable: true, value: 800 });
    Object.defineProperty(thread, "clientHeight", { configurable: true, value: 200 });
    thread.scrollTop = 40;
    fireEvent.scroll(thread);
    expect(screen.getByRole("button", { name: "Jump to latest" })).toBeInTheDocument();
    finish({
      data: { reply: { kind: "text", text: "Pricing is in settings." }, asksLeft: 49, resetsAt: null },
    });
    expect(await screen.findByText("Pricing is in settings.")).toBeInTheDocument();
    expect(thread.scrollTop).toBe(40);
    fireEvent.click(screen.getByRole("button", { name: "Jump to latest" }));
    expect(thread.scrollTop).toBe(800);
    expect(screen.queryByRole("button", { name: "Jump to latest" })).not.toBeInTheDocument();
  });

  it("remembers a wider panel and does not store the chat", async () => {
    const view = render(
      <HaloSensePanel
        pageName="Settings"
        pageKey="/dashboard/settings"
        pageKind="app"
        draft="where is my fee"
        token="token"
        onDraftChange={vi.fn()}
        onClose={vi.fn()}
        onOpenPage={vi.fn()}
      />,
    );
    await screen.findByRole("textbox", { name: /Message/ });
    const wider = screen.getByRole("button", { name: "Wider panel" });
    expect(wider.className).toContain("hidden");
    expect(wider.className).toContain("lg:inline-flex");
    fireEvent.click(wider);
    expect(screen.getByRole("dialog", { name: "AxoAid" })).toHaveClass("lg:w-[36rem]");
    expect(window.localStorage.getItem("clariva.halo-sense.width")).toBe("wide");
    view.unmount();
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
    await screen.findByRole("textbox", { name: /Message/ });
    expect(screen.getByRole("dialog", { name: "AxoAid" })).toHaveClass("lg:w-[36rem]");
    expect(screen.getByRole("button", { name: "Usual width" })).toBeInTheDocument();
    const stored = Array.from({ length: window.localStorage.length }, (_, index) => {
      const key = window.localStorage.key(index) ?? "";
      return `${key}=${window.localStorage.getItem(key) ?? ""}`;
    }).join("\n");
    expect(stored).not.toContain("where is my fee");
    expect(stored).toContain("clariva.halo-sense.width=wide");
  });
});
