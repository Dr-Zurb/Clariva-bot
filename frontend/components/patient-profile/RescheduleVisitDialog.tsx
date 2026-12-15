"use client";

/**
 * "Reschedule" / "Book again" on the visit page.
 *
 * An open visit is moved with the front desk's reschedule route, which also
 * accepts the doctor. A cancelled or no-show visit cannot be moved (the server
 * refuses), so the same screen books a new visit for the same patient.
 * Neither one sends the patient a message, so the dialog says so.
 */

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createAppointment,
  getAvailableSlots,
  previewResolveModeForDate,
  type AvailableSlot,
} from "@/lib/api";
import { peekDoctorSettingsShared } from "@/lib/api/doctor-settings-shared";
import { appendCockpitOriginFromSearchParams } from "@/lib/cockpit/back-target";
import { deskErrorStatus, rescheduleDeskAppointment } from "@/lib/desk/api";
import {
  clinicYmd,
  deskVisitYmd,
  formatDeskTime,
  formatDeskWeekday,
  walkInAppointmentIsoOnDay,
} from "@/lib/desk/format";
import { isBookAgain } from "@/lib/patient-profile/state";
import { invalidateDoctorDay } from "@/lib/query/invalidate";
import type { Appointment } from "@/types/appointment";

/** The chosen place: a clock time, or the end of that day's queue. */
type Target = { kind: "slot"; iso: string } | { kind: "list" };

export type MovedVisit = Pick<Appointment, "id" | "appointment_date"> & {
  opd_token_number: number | null;
};

export interface RescheduleVisitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: Appointment;
  token: string;
  onMoved: (visit: MovedVisit) => void;
}

function errorMessage(err: unknown, bookAgain: boolean): string {
  const status = deskErrorStatus(err);
  const message = err instanceof Error ? err.message.trim() : "";
  // 409 is a taken time or a second visit that day; the server's words fit.
  if (status === 409 && message) return message;
  if (status === 400) {
    if (bookAgain && message) return message;
    return "This visit can't be moved now. The time may have passed, or the patient may have arrived. Reload the page to check.";
  }
  return bookAgain
    ? "Could not confirm the booking. Please try again."
    : "Could not confirm the move. Please try again.";
}

export function RescheduleVisitDialog(
  props: RescheduleVisitDialogProps
): JSX.Element {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => !busy && props.onOpenChange(next)}
    >
      <DialogContent
        className="max-h-[90vh] overflow-y-auto"
        data-testid="reschedule-visit-dialog"
      >
        {/* Mounted only while open, so every opening starts clean. */}
        <RescheduleVisitForm {...props} busy={busy} setBusy={setBusy} />
      </DialogContent>
    </Dialog>
  );
}

function RescheduleVisitForm({
  onOpenChange,
  appointment,
  token,
  onMoved,
  busy,
  setBusy,
}: RescheduleVisitDialogProps & {
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const dateId = useId();
  const reasonId = useId();
  const freeId = useId();
  // Kept from the moment it opened: a successful move must not turn the form
  // into something else while it closes.
  const [bookAgain] = useState(() => isBookAgain(appointment));
  const timezone =
    peekDoctorSettingsShared(token)?.data.settings.timezone?.trim() ||
    "Asia/Kolkata";
  const today = clinicYmd(timezone);
  const visitDay = deskVisitYmd(appointment.appointment_date, timezone);

  const [date, setDate] = useState(() =>
    visitDay && visitDay > today ? visitDay : today
  );
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [slotsState, setSlotsState] = useState<"loading" | "ready" | "failed">(
    "loading"
  );
  const [queueDay, setQueueDay] = useState(false);
  const [reload, setReload] = useState(0);
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState(
    () => appointment.reason_for_visit?.trim() || ""
  );
  const [freeOfCost, setFreeOfCost] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    label: string;
    newVisitId: string | null;
  } | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    let stale = false;
    setTarget(null);
    setSlots([]);
    setQueueDay(false);
    if (!date) {
      setSlotsState("ready");
      return;
    }
    setSlotsState("loading");
    void (async () => {
      try {
        const next = (await getAvailableSlots(appointment.doctor_id, date)).data
          .slots;
        // A full queue day has no free clock time but still takes patients.
        const isQueue =
          next.length === 0 &&
          (await previewResolveModeForDate(token, date)
            .then((res) => res.data.mode === "queue")
            .catch(() => false));
        if (stale) return;
        setSlots(next);
        setQueueDay(isQueue);
        setSlotsState("ready");
      } catch {
        if (!stale) setSlotsState("failed");
      }
    })();
    return () => {
      stale = true;
    };
    // The token is refreshed in the background; that must not clear a choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointment.doctor_id, date, reload]);

  const dayLabel = (iso: string) => formatDeskWeekday(timezone, new Date(iso));
  const timeLabel = (iso: string) =>
    `${dayLabel(iso)}, ${formatDeskTime(iso, timezone)}`;
  const targetLabel =
    target == null
      ? null
      : target.kind === "slot"
        ? timeLabel(target.iso)
        : `${dayLabel(walkInAppointmentIsoOnDay(date, timezone))}, next in the queue`;

  const submit = async () => {
    if (inFlightRef.current || !target || !targetLabel) return;
    const trimmedReason = reason.trim();
    if (bookAgain && !trimmedReason) {
      setError("Please write the reason for the visit.");
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    setError(null);
    const iso =
      target.kind === "slot"
        ? target.iso
        : walkInAppointmentIsoOnDay(date, timezone);
    try {
      if (bookAgain) {
        const phone = appointment.patient_phone?.trim();
        const res = await createAppointment(token, {
          ...(appointment.patient_id
            ? { patientId: appointment.patient_id }
            : phone
              ? { patientName: appointment.patient_name, patientPhone: phone }
              : { walkin: true, patientNameHint: appointment.patient_name }),
          appointmentDate: iso,
          reasonForVisit: trimmedReason,
          ...(appointment.consultation_type
            ? { consultationType: appointment.consultation_type }
            : {}),
          ...(freeOfCost ? { freeOfCost: true } : {}),
        });
        void invalidateDoctorDay(queryClient, date);
        setDone({
          label: targetLabel,
          newVisitId: res.data.appointment.id,
        });
      } else {
        const res = await rescheduleDeskAppointment(token, appointment.id, iso);
        void invalidateDoctorDay(queryClient, date);
        if (visitDay && visitDay !== date) {
          void invalidateDoctorDay(queryClient, visitDay);
        }
        const moved = res.data.appointment;
        onMoved({
          id: moved.id,
          appointment_date: moved.appointment_date,
          opd_token_number: moved.opd_token_number,
        });
        setDone({ label: targetLabel, newVisitId: null });
      }
    } catch (err) {
      setError(errorMessage(err, bookAgain));
      // The time was just taken: show what is free now.
      if (deskErrorStatus(err) === 409) setReload((n) => n + 1);
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  if (done) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{done.newVisitId ? "Booked" : "Moved"}</DialogTitle>
          <DialogDescription>
            {appointment.patient_name}, {done.label}. The patient is not told,
            so please let them know.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant={done.newVisitId ? "outline" : "default"}
            onClick={() => onOpenChange(false)}
          >
            {done.newVisitId ? "Stay here" : "Done"}
          </Button>
          {done.newVisitId ? (
            <Button asChild>
              <Link
                href={appendCockpitOriginFromSearchParams(
                  `/dashboard/appointments/${done.newVisitId}`,
                  searchParams
                )}
              >
                Open the new visit
              </Link>
            </Button>
          ) : null}
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {bookAgain ? "Book again" : "Reschedule this appointment"}
        </DialogTitle>
        <DialogDescription>
          {bookAgain
            ? `A new visit for ${appointment.patient_name}. This one stays ${
                appointment.status === "no_show" ? "a no-show" : "cancelled"
              }, and money paid for it does not carry over. The patient is not told, so please let them know.`
            : `${appointment.patient_name}, now on ${timeLabel(
                appointment.appointment_date
              )}. The patient is not told, so please let them know.`}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="w-fit space-y-1.5">
          <Label htmlFor={dateId}>Date</Label>
          <Input
            id={dateId}
            type="date"
            value={date}
            min={today}
            disabled={busy}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
            className="w-44"
          />
        </div>

        {slotsState === "loading" ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading times…
          </p>
        ) : null}
        {slotsState === "failed" ? (
          <p role="alert" className="text-sm text-destructive">
            Could not load the times.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => setReload((n) => n + 1)}
            >
              Try again
            </button>
          </p>
        ) : null}
        {slotsState === "ready" && slots.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {!date
                ? "Pick a date."
                : queueDay
                  ? "No free clock times. You can add them to the end of that day's queue."
                  : "No open times on this day. Pick another date."}
            </p>
            {queueDay ? (
              <Button
                type="button"
                size="sm"
                variant={target?.kind === "list" ? "default" : "outline"}
                aria-pressed={target?.kind === "list"}
                disabled={busy}
                onClick={() => setTarget({ kind: "list" })}
              >
                Next in the queue
              </Button>
            ) : null}
          </div>
        ) : null}
        {slotsState === "ready" && slots.length > 0 ? (
          <ul
            className="flex max-h-56 flex-wrap gap-2 overflow-y-auto p-0.5"
            aria-label="Open times"
          >
            {slots.map((slot) => {
              const chosen =
                target?.kind === "slot" && target.iso === slot.start;
              return (
                <li key={slot.start}>
                  <Button
                    type="button"
                    size="sm"
                    variant={chosen ? "default" : "outline"}
                    aria-pressed={chosen}
                    className="h-11 px-4 lg:h-8 lg:px-3"
                    disabled={busy}
                    onClick={() => {
                      setTarget({ kind: "slot", iso: slot.start });
                      setError(null);
                    }}
                  >
                    {formatDeskTime(slot.start, timezone)}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {bookAgain ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor={reasonId}>Reason for visit</Label>
              <Input
                id={reasonId}
                value={reason}
                maxLength={500}
                disabled={busy}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id={freeId}
                checked={freeOfCost}
                disabled={busy}
                onCheckedChange={(next) => setFreeOfCost(next === true)}
              />
              <Label htmlFor={freeId}>Free of cost</Label>
            </div>
          </>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <DialogFooter className="gap-2 sm:gap-0">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => onOpenChange(false)}
        >
          {bookAgain ? "Close" : "Keep as it is"}
        </Button>
        <Button
          type="button"
          disabled={busy || !target}
          onClick={() => void submit()}
        >
          {bookAgain
            ? busy
              ? "Booking…"
              : targetLabel
                ? `Book ${targetLabel}`
                : "Pick a time"
            : busy
              ? "Moving…"
              : targetLabel
                ? `Move to ${targetLabel}`
                : "Pick a time"}
        </Button>
      </DialogFooter>
    </>
  );
}
