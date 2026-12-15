import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { CancelVisitDialog } from "@/components/patient-profile/CancelVisitDialog";
import { queryKeys } from "@/lib/query/keys";

const cancelDeskAppointment = vi.hoisted(() => vi.fn());

vi.mock("@/lib/desk/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/desk/api")>()),
  cancelDeskAppointment,
}));

function setup() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const onCancelled = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <CancelVisitDialog
        open
        onOpenChange={onOpenChange}
        appointment={{
          id: "appt-1",
          patient_name: "Test Patient",
          appointment_date: "2027-01-29T16:30:00.000Z",
        }}
        token="token"
        onCancelled={onCancelled}
      />
    </QueryClientProvider>,
  );
  return { invalidate, onCancelled, onOpenChange };
}

const cancelButton = () =>
  screen.getByRole("button", { name: "Cancel appointment" });

describe("CancelVisitDialog", () => {
  beforeEach(() => {
    cancelDeskAppointment.mockReset();
  });

  it("says whose visit it is, and that nobody is told or refunded", () => {
    setup();
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("Test Patient");
    expect(dialog).toHaveTextContent(/29 Jan 2027/);
    expect(dialog).toHaveTextContent(/patient is not told/i);
    expect(dialog).toHaveTextContent(/not returned/i);
    expect(cancelDeskAppointment).not.toHaveBeenCalled();
  });

  it("keeps the appointment when the doctor backs out", () => {
    const { onOpenChange, onCancelled } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Keep appointment" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(cancelDeskAppointment).not.toHaveBeenCalled();
    expect(onCancelled).not.toHaveBeenCalled();
  });

  it("cancels once, refreshes the day list, and closes", async () => {
    cancelDeskAppointment.mockResolvedValue({ success: true, data: {} });
    const { invalidate, onCancelled, onOpenChange } = setup();
    const button = cancelButton();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(onCancelled).toHaveBeenCalledWith("appt-1"));
    expect(cancelDeskAppointment).toHaveBeenCalledTimes(1);
    expect(cancelDeskAppointment).toHaveBeenCalledWith("token", "appt-1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.opd.all });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("explains a refusal in the doctor's words and stays open", async () => {
    cancelDeskAppointment.mockRejectedValue(
      Object.assign(new Error("Already checked in. Use Left."), { status: 400 }),
    );
    const { onCancelled, onOpenChange } = setup();
    fireEvent.click(cancelButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/may have arrived/i);
    expect(alert).not.toHaveTextContent(/Use Left/);
    expect(onCancelled).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(cancelButton()).toBeEnabled();
  });

  it("lets the doctor try again after a network failure", async () => {
    cancelDeskAppointment
      .mockRejectedValueOnce(new Error("Failed to fetch"))
      .mockResolvedValueOnce({ success: true, data: {} });
    const { onCancelled } = setup();
    fireEvent.click(cancelButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
    fireEvent.click(cancelButton());
    await waitFor(() => expect(onCancelled).toHaveBeenCalledTimes(1));
  });
});
