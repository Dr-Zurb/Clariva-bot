"use client";

/**
 * Confirm step for "Cancel appointment" on the visit page.
 *
 * Uses the front desk's cancel route, which also accepts the doctor: it keeps
 * an audit entry, updates the OPD queue, and refuses a visit whose patient has
 * already arrived. It sends no message and returns no money, so the dialog
 * says both before the doctor confirms.
 */

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cancelDeskAppointment, deskErrorStatus } from "@/lib/desk/api";
import { formatDateTime } from "@/lib/format-date";
import { queryKeys } from "@/lib/query/keys";
import type { Appointment } from "@/types/appointment";

export interface CancelVisitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: Pick<Appointment, "id" | "patient_name" | "appointment_date">;
  token: string;
  onCancelled: (appointmentId: string) => void;
}

/** The server's refusals are worded for the front desk, so reword them here. */
function cancelErrorMessage(err: unknown): string {
  if (deskErrorStatus(err) === 400) {
    return "This visit can't be cancelled now. The patient may have arrived, or the visit may already be closed. Reload the page to check.";
  }
  return "Could not confirm the cancellation. Please try again.";
}

export function CancelVisitDialog({
  open,
  onOpenChange,
  appointment,
  token,
  onCancelled,
}: CancelVisitDialogProps): JSX.Element {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const confirm = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setError(null);
    const appointmentId = appointment.id;
    try {
      await cancelDeskAppointment(token, appointmentId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.opd.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.dashboard.appointments(),
      });
      onCancelled(appointmentId);
      onOpenChange(false);
    } catch (err) {
      setError(cancelErrorMessage(err));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <AlertDialogContent data-testid="cancel-visit-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this appointment?</AlertDialogTitle>
          <AlertDialogDescription>
            {appointment.patient_name}, {formatDateTime(appointment.appointment_date)}.
            You can&apos;t undo this. The patient is not told, so please let them
            know. Money already paid is not returned from here.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Keep appointment</AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? "Cancelling…" : "Cancel appointment"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
