/**
 * Visit chat (cai-59). Bubbles, starters, retry, and one conversation.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

import { ChartSensePanel } from "@/components/clinical-ai/ChartSensePanel";
import { askChartSense, streamChartSense } from "@/lib/clinical-ai/client";
import { planChartReply } from "@/lib/clinical-ai/chart-reply";
import { clearChartChat, setChartPatient } from "@/lib/cockpit/chart-chat-store";
import {
  acceptChartChanges,
  chartChangeSnapshot,
  registerChartSenseTarget,
  resetChartChanges,
  stageChartChanges,
} from "@/lib/cockpit/chart-change-store";
import { createEmptyRxFormFields, rxFormReducer, type RxFormAction } from "@/components/cockpit/rx/RxFormContext";
import type { HaloSenseStreamEvent } from "@/lib/liora/api";

vi.mock("@/lib/clinical-ai/client", () => ({
  askChartSense: vi.fn(),
  streamChartSense: vi.fn(async () => "fallback" as const),
}));

vi.mock("@/components/cockpit/rx/RxFormContext", async () => {
  const actual = await vi.importActual<typeof import("@/components/cockpit/rx/RxFormContext")>(
    "@/components/cockpit/rx/RxFormContext",
  );
  return {
    ...actual,
    useOptionalRxForm: () => ({
      appointmentId: "appt-1",
      patientId: "pat-1",
      token: "token",
      state: { fields: actual.createEmptyRxFormFields() },
      dispatch: () => undefined,
    }),
  };
});

function allow(on = true): () => void {
  return registerChartSenseTarget({
    appointmentId: "appt-1",
    patientId: "pat-1",
    token: "token",
    allowed: on,
    reason: on ? "" : "Agree to clinical AI before asking on a visit.",
    writable: true,
    fields: createEmptyRxFormFields,
    dispatch: () => undefined,
  });
}

const USED_UP = "You have used today's 100 AxoAid questions. They start again at midnight.";

describe("visit chat", () => {
  beforeEach(() => {
    resetChartChanges();
    clearChartChat();
    setChartPatient("pat-1");
    vi.mocked(askChartSense).mockReset();
    vi.mocked(askChartSense).mockResolvedValue({ kind: "text", text: "Hi. Tell me what to write on this visit." });
    vi.mocked(streamChartSense).mockReset();
    vi.mocked(streamChartSense).mockResolvedValue("fallback");
  });

  it("fills a starter and does not send it", () => {
    const stop = allow();
    render(<ChartSensePanel />);
    expect(screen.getByText("What should I write on this visit?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "The usual for …" }));
    expect(screen.getByRole("textbox", { name: "Message AxoAid" })).toHaveValue("The usual for ");
    expect(askChartSense).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Same as last time" }).textContent).not.toMatch(/\d|mg|cbc|metformin/i);
    stop();
  });

  it("sends on Enter and shows a thinking indicator until the reply arrives", async () => {
    let release: (value: { kind: "text"; text: string }) => void = () => undefined;
    vi.mocked(askChartSense).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const stop = allow();
    render(<ChartSensePanel />);
    const box = screen.getByRole("textbox", { name: "Message AxoAid" });
    fireEvent.change(box, { target: { value: "hey" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByRole("status", { name: "AxoAid is thinking" })).toBeInTheDocument();
    expect(box).toBeEnabled();
    expect(screen.getByRole("button", { name: "Stop" })).toBeEnabled();
    release({ kind: "text", text: "Hi. Tell me what to write on this visit." });
    expect(await screen.findByText("Hi. Tell me what to write on this visit.")).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "AxoAid is thinking" })).not.toBeInTheDocument();
    stop();
  });

  it("retries a failed send without a second copy of the message", async () => {
    vi.mocked(askChartSense).mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce({
      kind: "text",
      text: "Anytime. Tell me what to write next.",
    });
    const stop = allow();
    render(<ChartSensePanel />);
    const box = screen.getByRole("textbox", { name: "Message AxoAid" });
    fireEvent.change(box, { target: { value: "thanks" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Didn't send")).toBeInTheDocument();
    expect(screen.queryByText(/not available/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Anytime. Tell me what to write next.")).toBeInTheDocument();
    expect(screen.getAllByText("thanks")).toHaveLength(1);
    expect(askChartSense).toHaveBeenCalledTimes(2);
    stop();
  });

  it("says why the box is disabled", () => {
    const stop = allow(false);
    render(<ChartSensePanel />);
    expect(screen.getByRole("textbox", { name: "Message AxoAid" })).toHaveAttribute(
      "placeholder",
      "Agree to clinical AI before asking on a visit.",
    );
    stop();
  });

  it("keeps one conversation across the sheet and the pane, and clears it on leaving", async () => {
    const stop = allow();
    render(
      <div>
        <ChartSensePanel />
        <ChartSensePanel />
      </div>,
    );
    const boxes = screen.getAllByRole("textbox", { name: "Message AxoAid" });
    fireEvent.change(boxes[0], { target: { value: "hey" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Send" })[0]);
    await waitFor(() => expect(screen.getAllByText("hey")).toHaveLength(2));
    setChartPatient("pat-2");
    await waitFor(() => expect(screen.queryByText("hey")).not.toBeInTheDocument());
    stop();
  });

  it("keeps the message box outside the scrolling thread", () => {
    const stop = allow();
    render(<ChartSensePanel />);
    const thread = screen.getByTestId("chart-sense-thread");
    const box = screen.getByRole("textbox", { name: "Message AxoAid" });
    expect(thread.contains(box)).toBe(false);
    expect(thread.querySelector("[aria-label='Suggestions']")?.className).toContain("flex-wrap");
    stop();
  });

  it("shows words as they arrive and the change card after the reply", async () => {
    let emit: (event: HaloSenseStreamEvent) => void = () => undefined;
    let finish: (value: "streamed") => void = () => undefined;
    vi.mocked(streamChartSense).mockImplementation((_token, _body, _signal, onEvent) => {
      emit = onEvent;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    const stop = allow();
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "fever 3 days" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("status", { name: "AxoAid is thinking" })).toBeInTheDocument();
    emit({ event: "text", text: "Fever for 3 days. " });
    expect(await screen.findByText(/Fever for 3 days/)).toBeInTheDocument();
    expect(screen.queryByTestId("chart-change-card")).not.toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "AxoAid is thinking" })).not.toBeInTheDocument();
    emit({
      event: "reply",
      reply: {
        kind: "text",
        text: "Fever for 3 days.",
        operations: [{ op: "add", section: "complaints", value: { name: "Fever", duration: "3 days" }, source: "doctor" }],
        turnType: "document",
      } as unknown as HaloSenseStreamEvent extends { event: "reply"; reply: infer R } ? R : never,
    });
    emit({ event: "end", asksLeft: 20, resetsAt: "2026-11-18T18:30:00.000Z" });
    finish("streamed");
    expect(await screen.findByTestId("chart-change-card")).toBeInTheDocument();
    expect(screen.getByTestId("chart-asks-left")).toHaveTextContent("20 questions left today");
    stop();
  });

  it("says how many free questions are left in total", async () => {
    vi.mocked(streamChartSense).mockImplementation(async (_token, _body, _signal, onEvent) => {
      onEvent({ event: "reply", reply: { kind: "text", text: "Hi." } });
      onEvent({ event: "end", asksLeft: 30, freeLeft: 30, resetsAt: "2026-11-18T18:30:00.000Z" });
      return "streamed";
    });
    const stop = allow();
    render(<ChartSensePanel />);
    const box = screen.getByRole("textbox", { name: "Message AxoAid" });
    fireEvent.change(box, { target: { value: "hey" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByTestId("chart-asks-left")).toHaveTextContent("30 free questions left.");
    stop();
  });

  it("hides the questions left at 21", async () => {
    vi.mocked(streamChartSense).mockImplementation(async (_token, _body, _signal, onEvent) => {
      onEvent({ event: "reply", reply: { kind: "text", text: "Hi." } });
      onEvent({ event: "end", asksLeft: 21, resetsAt: "2026-11-18T18:30:00.000Z" });
      return "streamed";
    });
    const stop = allow();
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "hey" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Hi.")).toBeInTheDocument();
    expect(screen.queryByTestId("chart-asks-left")).not.toBeInTheDocument();
    stop();
  });

  it.each([
    [
      "as an event",
      async (_t: unknown, _b: unknown, _s: unknown, onEvent: (event: HaloSenseStreamEvent) => void) => {
        onEvent({ event: "error", message: USED_UP, status: 429 });
        return "streamed" as const;
      },
    ],
    [
      "as a refused request",
      async () => {
        throw Object.assign(new Error(USED_UP), { status: 429 });
      },
    ],
  ])("says why when the day's questions are used up, sent %s", async (_name, refuse) => {
    vi.mocked(streamChartSense).mockImplementation(refuse as typeof streamChartSense);
    const stop = allow();
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "fever 3 days" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(USED_UP)).toBeInTheDocument();
    expect(screen.getByText("fever 3 days")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(askChartSense).not.toHaveBeenCalled();
    stop();
  });

  it("keeps the doctor's message after Stop and stages nothing", async () => {
    vi.mocked(streamChartSense).mockImplementation((_token, _body, signal, onEvent) => {
      onEvent({ event: "text", text: "Fever for 3 days. " });
      return new Promise<"streamed">((resolve) => {
        signal?.addEventListener("abort", () => resolve("streamed"), { once: true });
      });
    });
    const stop = allow();
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "fever 3 days" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/Fever for 3 days/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(await screen.findByRole("button", { name: "Send" })).toBeInTheDocument();
    expect(screen.getByText("fever 3 days")).toBeInTheDocument();
    expect(screen.queryByTestId("chart-change-card")).not.toBeInTheDocument();
    stop();
  });

  it("stages nothing on a read-back", async () => {
    vi.mocked(askChartSense).mockResolvedValueOnce({
      kind: "changes",
      text: "So far: fever, 3 days.",
      turnType: "read-back",
      operations: [{ op: "add", section: "complaints", value: { name: "Fever", duration: "3 days" }, source: "doctor" }],
    });
    const stop = allow();
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "what have I written so far?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("So far: fever, 3 days.")).toBeInTheDocument();
    expect(screen.queryByTestId("chart-change-card")).not.toBeInTheDocument();
    stop();
  });

  it("says nothing to undo when undo is not available", async () => {
    vi.mocked(askChartSense).mockResolvedValueOnce({
      kind: "text",
      text: "That set is back.",
      undo: true,
      turnType: "undo",
    });
    const stop = allow();
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "undo that" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Nothing to undo.")).toBeInTheDocument();
    expect(screen.queryByTestId("chart-change-card")).not.toBeInTheDocument();
    stop();
  });

  it("does not render model text as HTML", async () => {
    vi.mocked(askChartSense).mockResolvedValueOnce({ kind: "text", text: "<b>nope</b>" });
    const stop = allow();
    const view = render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "hey" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("<b>nope</b>")).toBeInTheDocument();
    expect(view.container.querySelector("b")).toBeNull();
    stop();
  });

  it("runs the same undo as the button when undo is available", async () => {
    const decisions: { action: string }[] = [];
    let state = {
      fields: createEmptyRxFormFields(),
      isDirty: false,
      isSaving: false,
      isSubmitting: false,
      lastSavedAt: null as string | null,
      submitError: null as string | null,
    };
    const stop = registerChartSenseTarget({
      appointmentId: "appt-1",
      patientId: "pat-1",
      token: "token",
      allowed: true,
      reason: "",
      writable: true,
      fields: () => state.fields,
      dispatch: (action: RxFormAction) => {
        state = rxFormReducer(state, action);
      },
      onDecision: (event) => decisions.push(event),
    });
    stageChartChanges(
      [{ op: "add", section: "complaints", value: { name: "Fever", duration: "3 days" }, source: "doctor" }],
      "Fever",
    );
    acceptChartChanges();
    expect(chartChangeSnapshot().canUndo).toBe(true);
    vi.mocked(askChartSense).mockResolvedValueOnce({
      kind: "text",
      text: "Undid that.",
      undo: true,
      turnType: "undo",
    });
    render(<ChartSensePanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message AxoAid" }), { target: { value: "undo that" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Undid that.")).toBeInTheDocument();
    expect(screen.queryByText("Nothing to undo.")).not.toBeInTheDocument();
    expect(decisions.some((event) => event.action === "undo")).toBe(true);
    expect(chartChangeSnapshot().canUndo).toBe(false);
    stop();
  });
});

describe("visit reply plan", () => {
  it("stages a read-back as words only", () => {
    const plan = planChartReply(
      {
        kind: "changes",
        text: "Fever, 3 days.",
        turnType: "read-back",
        operations: [{ op: "add", section: "complaints", value: { name: "Fever" }, source: "doctor" }],
      },
      true,
    );
    expect(plan.operations).toEqual([]);
    expect(plan.runUndo).toBe(false);
  });
});
