import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { RescheduleVisitDialog } from "@/components/patient-profile/RescheduleVisitDialog";
import { clinicYmd } from "@/lib/desk/format";
import { queryKeys } from "@/lib/query/keys";
import type { Appointment } from "@/types/appointment";

const api = vi.hoisted(() => ({
  createAppointment: vi.fn(),
  getAvailableSlots: vi.fn(),
  previewResolveModeForDate: vi.fn(),
  rescheduleDeskAppointment: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("from=opd-today&date=2099-01-29"),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  createAppointment: api.createAppointment,
  getAvailableSlots: api.getAvailableSlots,
  previewResolveModeForDate: api.previewResolveModeForDate,
}));
vi.mock("@/lib/desk/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/desk/api")>()),
  rescheduleDeskAppointment: api.rescheduleDeskAppointment,
}));

// 29 Jan 2099: 10:00 pm, 10:15 pm and 10:30 pm in India.
const VISIT_AT = "2099-01-29T16:30:00.000Z";
const SLOT_A = "2099-01-29T16:45:00.000Z";
const SLOT_B = "2099-01-29T17:00:00.000Z";

function visit(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "appt-1",
    doctor_id: "doc-1",
    patient_id: "pat-1",
    patient_name: "Test Patient",
    patient_phone: "+12025550100",
    patient_age: null,
    patient_sex: null,
    appointment_date: VISIT_AT,
    status: "confirmed",
    consultation_type: "in_clinic",
    reason_for_visit: "Follow-up",
    created_at: VISIT_AT,
    updated_at: VISIT_AT,
    ...overrides,
  };
}

function setup(appointment: Appointment = visit()) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const onMoved = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <RescheduleVisitDialog
        open
        onOpenChange={onOpenChange}
        appointment={appointment}
        token="token"
        onMoved={onMoved}
      />
    </QueryClientProvider>,
  );
  return { invalidate, onMoved, onOpenChange };
}

const slotsAre = (...starts: string[]) =>
  api.getAvailableSlots.mockResolvedValue({
    success: true,
    data: { slots: starts.map((start) => ({ start, end: start })) },
  });
const modeIs = (mode: "queue" | "slot") =>
  api.previewResolveModeForDate.mockResolvedValue({ data: { mode } });
const time = (name: RegExp) => screen.findByRole("button", { name });
const failWith = (status: number, message: string) =>
  Object.assign(new Error(message), { status });

describe("RescheduleVisitDialog", () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    slotsAre(SLOT_A, SLOT_B);
    modeIs("slot");
  });

  it("starts on the visit's day and moves nothing until a time is confirmed", async () => {
    setup();
    expect(screen.getByLabelText("Date")).toHaveValue("2099-01-29");
    expect(screen.getByRole("dialog")).toHaveTextContent(/patient is not told/i);
    expect(screen.getByRole("button", { name: "Pick a time" })).toBeDisabled();
    fireEvent.click(await time(/^10:15/));
    expect(
      screen.getByRole("button", { name: /^Move to .*29 Jan.*10:15/ }),
    ).toBeEnabled();
    expect(api.rescheduleDeskAppointment).not.toHaveBeenCalled();
  });

  it("moves the visit once, updates the page, and says where it went", async () => {
    api.rescheduleDeskAppointment.mockResolvedValue({
      data: {
        appointment: {
          id: "appt-1",
          status: "confirmed",
          appointment_date: SLOT_B,
          opd_token_number: 4,
        },
      },
    });
    const { invalidate, onMoved, onOpenChange } = setup();
    fireEvent.click(await time(/^10:30/));
    const confirm = screen.getByRole("button", { name: /^Move to/ });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(onMoved).toHaveBeenCalledWith({
        id: "appt-1",
        appointment_date: SLOT_B,
        opd_token_number: 4,
      }),
    );
    expect(api.rescheduleDeskAppointment).toHaveBeenCalledTimes(1);
    expect(api.rescheduleDeskAppointment).toHaveBeenCalledWith(
      "token",
      "appt-1",
      SLOT_B,
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.opd.session("2099-01-29"),
    });
    expect(api.createAppointment).not.toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: "Moved" })).toBeVisible();
    expect(screen.getByRole("dialog")).toHaveTextContent(/29 Jan.*10:30/);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("forgets the chosen time when the day changes", async () => {
    setup();
    fireEvent.click(await time(/^10:15/));
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2099-01-30" },
    });
    expect(screen.getByRole("button", { name: "Pick a time" })).toBeDisabled();
    await waitFor(() =>
      expect(api.getAvailableSlots).toHaveBeenLastCalledWith(
        "doc-1",
        "2099-01-30",
      ),
    );
  });

  it("shows why a taken time failed and loads the free times again", async () => {
    api.rescheduleDeskAppointment.mockRejectedValue(
      failWith(409, "This time slot is no longer available"),
    );
    const { onMoved } = setup();
    fireEvent.click(await time(/^10:15/));
    fireEvent.click(screen.getByRole("button", { name: /^Move to/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This time slot is no longer available",
    );
    await waitFor(() => expect(api.getAvailableSlots).toHaveBeenCalledTimes(2));
    expect(onMoved).not.toHaveBeenCalled();
  });

  it("explains a refusal in plain words", async () => {
    api.rescheduleDeskAppointment.mockRejectedValue(
      failWith(400, "Already checked in"),
    );
    setup();
    fireEvent.click(await time(/^10:15/));
    fireEvent.click(screen.getByRole("button", { name: /^Move to/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /patient may have arrived/i,
    );
  });

  it("offers another date, not a made-up time, on a day with no open times", async () => {
    slotsAre();
    setup();
    expect(await screen.findByText(/no open times on this day/i)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Next in the queue" }),
    ).not.toBeInTheDocument();
  });

  it("lets a full queue day take one more at the end", async () => {
    slotsAre();
    modeIs("queue");
    api.rescheduleDeskAppointment.mockResolvedValue({
      data: {
        appointment: {
          id: "appt-1",
          status: "confirmed",
          appointment_date: "2099-01-29T06:30:00.000Z",
          opd_token_number: 81,
        },
      },
    });
    setup();
    fireEvent.click(await time(/^Next in the queue$/));
    fireEvent.click(
      screen.getByRole("button", { name: /^Move to .*next in the queue/ }),
    );
    await waitFor(() =>
      expect(api.rescheduleDeskAppointment).toHaveBeenCalledWith(
        "token",
        "appt-1",
        "2099-01-29T06:30:00.000Z",
      ),
    );
  });

  it("lets the doctor retry when the times do not load", async () => {
    api.getAvailableSlots.mockRejectedValueOnce(new Error("down"));
    setup();
    fireEvent.click(await time(/try again/i));
    expect(await time(/^10:15/)).toBeVisible();
  });

  it("opens on today when the visit's day has passed", () => {
    setup(visit({ appointment_date: "2020-01-01T06:30:00.000Z" }));
    expect(screen.getByLabelText("Date")).toHaveValue(clinicYmd("Asia/Kolkata"));
  });

  it("books a new visit for a cancelled one and links to it", async () => {
    api.createAppointment.mockResolvedValue({
      data: { appointment: { id: "appt-2" } },
    });
    const { onMoved } = setup(visit({ status: "cancelled" }));
    expect(screen.getByRole("heading", { name: "Book again" })).toBeVisible();
    expect(screen.getByRole("dialog")).toHaveTextContent(/does not carry over/i);
    expect(screen.getByLabelText("Reason for visit")).toHaveValue("Follow-up");
    fireEvent.click(await time(/^10:15/));
    fireEvent.click(screen.getByRole("button", { name: /^Book .*10:15/ }));
    const link = await screen.findByRole("link", { name: "Open the new visit" });
    expect(link).toHaveAttribute(
      "href",
      expect.stringContaining("/dashboard/appointments/appt-2"),
    );
    expect(api.createAppointment).toHaveBeenCalledWith("token", {
      patientId: "pat-1",
      appointmentDate: SLOT_A,
      reasonForVisit: "Follow-up",
      consultationType: "in_clinic",
    });
    expect(api.rescheduleDeskAppointment).not.toHaveBeenCalled();
    expect(onMoved).not.toHaveBeenCalled();
  });

  it("books a walk-in without a record by name and phone, and needs a reason", async () => {
    api.createAppointment.mockResolvedValue({
      data: { appointment: { id: "appt-2" } },
    });
    setup(
      visit({
        status: "no_show",
        patient_id: null,
        consultation_type: null,
        reason_for_visit: null,
      }),
    );
    fireEvent.click(await time(/^10:15/));
    const book = screen.getByRole("button", { name: /^Book .*10:15/ });
    fireEvent.click(book);
    expect(await screen.findByRole("alert")).toHaveTextContent(/reason/i);
    expect(api.createAppointment).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Reason for visit"), {
      target: { value: "Fever" },
    });
    fireEvent.click(screen.getByLabelText("Free of cost"));
    fireEvent.click(book);
    await waitFor(() =>
      expect(api.createAppointment).toHaveBeenCalledWith("token", {
        patientName: "Test Patient",
        patientPhone: "+12025550100",
        appointmentDate: SLOT_A,
        reasonForVisit: "Fever",
        freeOfCost: true,
      }),
    );
  });

  it("passes on the server's reason when a booking is refused", async () => {
    api.createAppointment.mockRejectedValue(
      failWith(409, "This patient already has a visit on that day."),
    );
    setup(visit({ status: "cancelled" }));
    fireEvent.click(await time(/^10:15/));
    fireEvent.click(screen.getByRole("button", { name: /^Book .*10:15/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "already has a visit on that day",
    );
  });
});
