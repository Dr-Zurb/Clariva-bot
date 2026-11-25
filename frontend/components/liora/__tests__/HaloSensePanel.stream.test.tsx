import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HaloSenseHandoffProvider } from "@/components/liora/HaloSenseHandoff";
import { HeldHaloSensePanel as HaloSensePanel } from "@/components/liora/__tests__/held-panel";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import type { HaloSenseStreamEvent } from "@/lib/liora/api";

const api = vi.hoisted(() => ({
  getHaloSenseStatus: vi.fn(),
  agreeHaloSense: vi.fn(),
  withdrawHaloSense: vi.fn(),
  askHaloSense: vi.fn(),
  streamHaloSenseAsk: vi.fn(),
  addHaloSenseNote: vi.fn(),
  HALO_SENSE_NOTE_LIMIT: 160,
}));

vi.mock("@/lib/liora/api", () => api);

const RESET = "2026-11-25T18:30:00.000Z";

function status() {
  return {
    data: {
      enabled: true,
      agreed: true,
      agreementVersion: "2026-11-18",
      asksLeft: 50,
      asksLimit: 50,
      resetsAt: RESET,
      earlierLimit: 6,
    },
  };
}

function Panel() {
  const [draft, setDraft] = useState("What should I post this week?");
  return (
    <HaloSensePanel
      pageName="Social"
      pageKey="/dashboard/social"
      pageKind="content"
      draft={draft}
      token="token"
      onDraftChange={setDraft}
      onClose={vi.fn()}
      onOpenPage={vi.fn()}
    />
  );
}

async function send() {
  fireEvent.click(await screen.findByRole("button", { name: "Send" }));
}

describe("Halo Sense streams", () => {
  beforeEach(() => {
    api.getHaloSenseStatus.mockReset();
    api.askHaloSense.mockReset();
    api.streamHaloSenseAsk.mockReset();
    api.getHaloSenseStatus.mockResolvedValue(status());
  });

  it("fills the reply in order and announces it once", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    api.streamHaloSenseAsk.mockImplementation(async (_token, _body, _signal, onEvent: (event: HaloSenseStreamEvent) => void) => {
      onEvent({ event: "text", text: "First words." });
      await gate;
      onEvent({ event: "text", text: " More." });
      onEvent({ event: "reply", reply: { kind: "text", text: "First words. More." } });
      onEvent({ event: "end", asksLeft: 2, resetsAt: RESET });
      return "streamed";
    });
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByText("First words.", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText("First words. More.", { exact: true })).not.toBeInTheDocument();
    expect(screen.getByTestId("halo-sense-thread")).toHaveAttribute("aria-live", "off");
    expect(screen.getByTestId("halo-sense-spoken")).not.toHaveAttribute("aria-label");
    release();
    expect(await screen.findByText("First words. More.", { exact: true })).toBeInTheDocument();
    expect(screen.getByTestId("halo-sense-spoken")).toHaveAttribute("aria-label", "First words. More.");
    expect(screen.getByText("2 asks left today.")).toBeInTheDocument();
    expect(api.askHaloSense).not.toHaveBeenCalled();
  });

  it("shows dots until the first words", async () => {
    let release: (value: "streamed") => void = () => undefined;
    api.streamHaloSenseAsk.mockImplementation(
      (_token, _body, _signal, onEvent: (event: HaloSenseStreamEvent) => void) =>
        new Promise<"streamed">((resolve) => {
          release = () => {
            onEvent({ event: "text", text: "Now it starts." });
            onEvent({ event: "reply", reply: { kind: "text", text: "Now it starts." } });
            onEvent({ event: "end", asksLeft: 49, resetsAt: RESET });
            resolve("streamed");
          };
        }),
    );
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByLabelText(`${HALO_SENSE_NAME} is thinking`)).toBeInTheDocument();
    release("streamed");
    expect(await screen.findByText("Now it starts.")).toBeInTheDocument();
    expect(screen.queryByLabelText(`${HALO_SENSE_NAME} is thinking`)).not.toBeInTheDocument();
  });

  it("replaces the words when the final text differs", async () => {
    api.streamHaloSenseAsk.mockImplementation(async (_token, _body, _signal, onEvent: (event: HaloSenseStreamEvent) => void) => {
      onEvent({ event: "text", text: "Hello there" });
      onEvent({
        event: "reply",
        replaced: true,
        reply: { kind: "text", text: "Halo Sense cannot help with that here." },
      });
      onEvent({ event: "end", asksLeft: 49, resetsAt: RESET });
      return "streamed";
    });
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByText("Halo Sense cannot help with that here.")).toBeInTheDocument();
    expect(screen.queryByText("Hello there")).not.toBeInTheDocument();
  });

  it("shows a link after the words", async () => {
    api.streamHaloSenseAsk.mockImplementation(async (_token, _body, _signal, onEvent: (event: HaloSenseStreamEvent) => void) => {
      onEvent({ event: "start", sentAs: "A shorter line" });
      onEvent({ event: "text", text: "Fees are on Pricing." });
      onEvent({
        event: "reply",
        reply: {
          kind: "link",
          text: "Fees are on Pricing.",
          pageKey: "/dashboard/settings/practice-setup/services-catalog",
          pageName: "Practice setup → Pricing",
          note: "Posts twice a week.",
        },
      });
      onEvent({ event: "end", asksLeft: 49, resetsAt: RESET });
      return "streamed";
    });
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByText("Fees are on Pricing.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Practice setup → Pricing" })).toBeInTheDocument();
    expect(screen.getByText("Remember this?")).toBeInTheDocument();
    expect(screen.getByText("A shorter line")).toBeInTheDocument();
    expect(screen.queryByText("{", { exact: false })).not.toBeInTheDocument();
  });

  it("keeps the words and marks Stopped", async () => {
    api.streamHaloSenseAsk.mockImplementation((_token, _body, signal: AbortSignal, onEvent: (event: HaloSenseStreamEvent) => void) => {
      onEvent({ event: "text", text: "Keep this." });
      return new Promise((_resolve, reject) => {
        const fail = () => reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
        if (signal.aborted) fail();
        else signal.addEventListener("abort", fail, { once: true });
      });
    });
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByText("Keep this.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(await screen.findByText("Stopped.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByText("Keep this.")).toBeInTheDocument();
  });

  it("asks once the old way when the stream cannot start", async () => {
    api.streamHaloSenseAsk.mockResolvedValue("fallback");
    api.askHaloSense.mockResolvedValue({
      data: {
        reply: { kind: "text", text: "The whole reply." },
        asksLeft: 48,
        resetsAt: RESET,
      },
    });
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByText("The whole reply.")).toBeInTheDocument();
    expect(api.streamHaloSenseAsk).toHaveBeenCalledTimes(1);
    expect(api.askHaloSense).toHaveBeenCalledTimes(1);
  });

  it("marks an error the way a failed ask is marked", async () => {
    api.streamHaloSenseAsk.mockImplementation(async (_token, _body, _signal, onEvent: (event: HaloSenseStreamEvent) => void) => {
      onEvent({ event: "error", message: "Halo Sense could not answer just now.", status: 503 });
      return "streamed";
    });
    render(
      <HaloSenseHandoffProvider>
        <Panel />
      </HaloSenseHandoffProvider>,
    );
    await send();
    expect(await screen.findByText("Halo Sense could not answer just now.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(api.askHaloSense).not.toHaveBeenCalled();
  });
});
