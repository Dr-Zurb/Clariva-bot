import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { RxNotSentAlert } from "@/components/cockpit/rx/RxNotSentAlert";
import { sendPrescriptionToPatient } from "@/lib/api";
import {
  addRxNotSent,
  clearRxNotSent,
  readRxNotSent,
  replaceRxNotSentSlip,
} from "@/lib/cockpit/rx-not-sent";

vi.mock("@/lib/api", () => ({ sendPrescriptionToPatient: vi.fn() }));

const send = vi.mocked(sendPrescriptionToPatient);
const answer = (data: { sent: boolean; reason?: string }) => ({ data }) as never;

describe("RxNotSentAlert", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    send.mockReset();
    addRxNotSent({ appointmentId: "a-1", prescriptionId: "rx-1", patientName: "Test Patient" });
  });

  afterEach(() => {
    vi.useRealTimers();
    readRxNotSent().forEach((item) => act(() => clearRxNotSent(item.appointmentId)));
  });

  const tryAgain = () =>
    act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });

  it("names the patient, links to the visit, and goes away once it is sent", async () => {
    send.mockResolvedValue(answer({ sent: true }));
    render(<RxNotSentAlert token="token" />);
    expect(screen.getByRole("alert").textContent).toContain("Not sent: Test Patient");
    expect(screen.getByRole("link", { name: "Open visit" }).getAttribute("href")).toBe(
      "/dashboard/appointments/a-1",
    );
    await tryAgain();
    expect(send).toHaveBeenCalledWith("token", "rx-1");
    expect(screen.getByRole("alert").textContent).toContain("Sent: Test Patient");
    act(() => {
      vi.advanceTimersByTime(4_000);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("stays when it fails again, and says when there is no email", async () => {
    render(<RxNotSentAlert token="token" />);
    send.mockRejectedValueOnce(new Error("offline"));
    await tryAgain();
    expect(screen.getByRole("alert").textContent).toContain("It failed again");
    send.mockResolvedValueOnce(answer({ sent: false, reason: "no_patient_link" }));
    await tryAgain();
    expect(screen.getByRole("alert").textContent).toContain("no email on file");
  });

  it("sends the revised slip, not the one it replaced", async () => {
    send.mockResolvedValue(answer({ sent: true }));
    render(<RxNotSentAlert token="token" />);
    act(() => replaceRxNotSentSlip("a-1", "rx-2"));
    await tryAgain();
    expect(send).toHaveBeenCalledWith("token", "rx-2");
  });

  it("keeps one alert per visit until it is dismissed", () => {
    render(<RxNotSentAlert token="token" />);
    act(() => {
      addRxNotSent({ appointmentId: "a-1", prescriptionId: "rx-1", patientName: "Test Patient" });
      addRxNotSent({ appointmentId: "a-2", prescriptionId: "rx-9", patientName: null });
    });
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Dismiss" })[0]!);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
