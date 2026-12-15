import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AddAppointmentModal from "../AddAppointmentModal";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({
  createAppointment: vi.fn(),
  getAvailableSlots: vi.fn(),
  getDoctorSettings: vi.fn(),
  getPatients: vi.fn(),
}));

const SLOT = { start: "2099-01-02T05:00:00.000Z", end: "2099-01-02T05:15:00.000Z" };

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AddAppointmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} token="t" />
    </QueryClientProvider>,
  );
}

describe("AddAppointmentModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getDoctorSettings).mockResolvedValue({
      data: { settings: { doctor_id: "doc" } },
    } as never);
    vi.mocked(api.getAvailableSlots).mockResolvedValue({ data: { slots: [SLOT] } } as never);
    vi.mocked(api.createAppointment).mockResolvedValue({} as never);
  });

  it("adds a walk-in while the patient list is still loading", async () => {
    vi.mocked(api.getPatients).mockReturnValue(new Promise(() => {}) as never);
    open();
    expect(screen.getByText("Loading patients…")).toBeTruthy();
    fireEvent.click(screen.getByText("Walk-in"));
    fireEvent.change(screen.getByPlaceholderText("Name"), { target: { value: "Dummy" } });
    fireEvent.change(screen.getByPlaceholderText(/^Phone/), { target: { value: "+12025550100" } });
    await waitFor(() => expect(api.getDoctorSettings).toHaveBeenCalled());
    fireEvent.change(document.getElementById("appt-date")!, { target: { value: "2099-01-02" } });
    await waitFor(() => expect(document.querySelectorAll("#appt-slot option")).toHaveLength(2));
    fireEvent.change(document.getElementById("appt-slot")!, { target: { value: SLOT.start } });
    fireEvent.change(document.getElementById("reason")!, { target: { value: "Test" } });
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() =>
      expect(api.createAppointment).toHaveBeenCalledWith(
        "t",
        expect.objectContaining({ patientName: "Dummy", appointmentDate: SLOT.start }),
      ),
    );
  });

  it("says so when the patient list fails, and tries again", async () => {
    vi.mocked(api.getPatients).mockRejectedValueOnce(new Error("500"));
    vi.mocked(api.getPatients).mockResolvedValue({ data: { patients: [] } } as never);
    open();
    expect(await screen.findByText(/You can still add a walk-in/)).toBeTruthy();
    fireEvent.click(screen.getByText("Try again"));
    await waitFor(() => expect(screen.queryByText(/You can still add a walk-in/)).toBeNull());
    expect(api.getPatients).toHaveBeenCalledTimes(2);
  });
});
