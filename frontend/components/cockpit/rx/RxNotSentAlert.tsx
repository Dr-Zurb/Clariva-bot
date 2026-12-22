"use client";

/** Tells the doctor, on any page, that a finished visit's prescription was not sent. */

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendPrescriptionToPatient } from "@/lib/api";
import {
  clearRxNotSent,
  readRxNotSent,
  subscribeRxNotSent,
  type RxNotSent,
} from "@/lib/cockpit/rx-not-sent";

const NOTHING: readonly RxNotSent[] = [];
const SENT_MS = 4_000;

type Attempt = "none" | "sending" | "failed" | "no-address" | "sent";

const MESSAGE: Record<Attempt, string> = {
  none: "The prescription could not be sent.",
  sending: "Sending again…",
  failed: "It failed again. Open the visit to check the patient's email.",
  "no-address": "There is no email on file. Open the visit to add one.",
  sent: "The prescription has been sent.",
};

function NotSentCard({ item, token }: { item: RxNotSent; token: string }) {
  const { appointmentId, prescriptionId, patientName } = item;
  const [attempt, setAttempt] = useState<Attempt>("none");

  useEffect(() => {
    if (attempt !== "sent") return;
    const timer = window.setTimeout(() => clearRxNotSent(appointmentId), SENT_MS);
    return () => window.clearTimeout(timer);
  }, [appointmentId, attempt]);

  const tryAgain = async () => {
    setAttempt("sending");
    try {
      const { data } = await sendPrescriptionToPatient(token, prescriptionId);
      if (data.sent) setAttempt("sent");
      else setAttempt(data.reason === "no_patient_link" ? "no-address" : "failed");
    } catch {
      setAttempt("failed");
    }
  };

  const sent = attempt === "sent";
  return (
    <div
      role="alert"
      className={`rounded-lg border bg-card p-3 text-sm text-foreground shadow-lg ${
        sent ? "border-border" : "border-destructive/50"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words font-medium">
          <span className={sent ? "text-green-700" : "text-destructive"}>
            {sent ? "Sent" : "Not sent"}
          </span>
          {patientName ? `: ${patientName}` : null}
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          disabled={attempt === "sending"}
          onClick={() => clearRxNotSent(appointmentId)}
          className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <p className="mt-0.5 text-muted-foreground">{MESSAGE[attempt]}</p>
      {sent ? null : (
        <div className="mt-2 flex gap-2">
          <Button
            type="button"
            size="sm"
            disabled={attempt === "sending"}
            onClick={() => void tryAgain()}
          >
            Try again
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/dashboard/appointments/${appointmentId}`}>Open visit</Link>
          </Button>
        </div>
      )}
    </div>
  );
}

export function RxNotSentAlert({ token }: { token: string }): JSX.Element | null {
  const items = useSyncExternalStore(
    subscribeRxNotSent,
    readRxNotSent,
    () => NOTHING,
  );
  if (!token || items.length === 0) return null;
  return createPortal(
    // Below the short messages in the top corner, and clear of Done.
    <div className="fixed right-4 top-16 z-40 flex max-h-[60vh] w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 overflow-y-auto">
      {items.map((item) => (
        <NotSentCard
          key={`${item.appointmentId}:${item.prescriptionId}`}
          item={item}
          token={token}
        />
      ))}
    </div>,
    document.body,
  );
}
