import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppointmentMessagesData } from "@/lib/api";

const { getAppointmentMessagesMock } = vi.hoisted(() => ({
  getAppointmentMessagesMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  getAppointmentMessages: getAppointmentMessagesMock,
}));

import {
  PatientMessagesControl,
  momentLabel,
} from "@/components/patient-profile/PatientMessagesControl";

function renderControl() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PatientMessagesControl appointmentId="apt-1" token="tok" />
    </QueryClientProvider>,
  );
}

function respond(data: AppointmentMessagesData) {
  getAppointmentMessagesMock.mockResolvedValue({ success: true, data });
}

afterEach(() => {
  getAppointmentMessagesMock.mockReset();
});

describe("PatientMessagesControl", () => {
  it("names failed sends on the button and lists plain-word lines", async () => {
    respond({
      whatsappOptInState: "never_asked",
      messages: [
        { id: "1", moment: "starting_now", channel: "whatsapp", status: "skipped", skipReason: "patient_opted_out", createdAt: "2026-12-01T13:01:00Z" },
        { id: "2", moment: "starting_now", channel: "email", status: "skipped", skipReason: "no_recipient", createdAt: "2026-12-01T13:01:00Z" },
        { id: "3", moment: "starting_now", channel: "sms", status: "failed", skipReason: null, createdAt: "2026-12-01T13:01:00Z" },
        { id: "4", moment: "checkin_30", channel: "sms", status: "failed", skipReason: null, createdAt: "2026-12-01T12:31:00Z" },
      ],
    });

    renderControl();

    await waitFor(() => {
      expect(screen.getByTestId("ribbon-open-messages")).toHaveTextContent("2 failed");
    });

    fireEvent.click(screen.getByTestId("ribbon-open-messages"));
    const popover = await screen.findByTestId("patient-messages-popover");

    expect(popover).toHaveTextContent("Not on WhatsApp. The patient has not opted in.");
    expect(popover).toHaveTextContent("Starting now");
    expect(popover).toHaveTextContent("Check-in, 30 min before");
    expect(popover).toHaveTextContent("WhatsApp not sent (not on WhatsApp)");
    expect(popover).toHaveTextContent("Email not sent (no email)");
    expect(screen.getAllByText("Failed")).toHaveLength(2);
    expect(popover).not.toHaveTextContent("starting_now");
    expect(popover).not.toHaveTextContent("skipped");
  });

  it("shows WhatsApp on and an empty line when nothing was sent", async () => {
    respond({ whatsappOptInState: "opted_in", messages: [] });

    renderControl();
    fireEvent.click(screen.getByTestId("ribbon-open-messages"));

    const popover = await screen.findByTestId("patient-messages-popover");
    await waitFor(() => {
      expect(popover).toHaveTextContent("No messages for this visit yet.");
    });
    expect(popover).toHaveTextContent("WhatsApp on");
    expect(screen.getByTestId("ribbon-open-messages")).not.toHaveTextContent("failed");
  });

  it("offers a retry when the read fails", async () => {
    getAppointmentMessagesMock.mockRejectedValue(new Error("down"));

    renderControl();
    fireEvent.click(screen.getByTestId("ribbon-open-messages"));

    await waitFor(() => {
      expect(screen.getByText("Messages could not be loaded.")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows loading while the read is pending", async () => {
    getAppointmentMessagesMock.mockReturnValue(new Promise(() => {}));

    renderControl();
    fireEvent.click(screen.getByTestId("ribbon-open-messages"));

    expect(await screen.findByText("Loading…")).toBeInTheDocument();
  });

  it("turns an unknown moment into words", () => {
    expect(momentLabel("visit_follow_up")).toBe("Visit follow up");
    expect(momentLabel("prescription_ready")).toBe("Prescription");
  });
});
