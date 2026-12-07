"use client";

/**
 * PatientMessagesControl (wam-15)
 *
 * Ribbon button that shows what reached the patient for this visit: one line
 * per moment, with each channel's status. Status only, never message text.
 * The button names failed sends so the doctor knows to call the patient.
 *
 * Lives in the cockpit ribbon beside Past visits. It must not sit above the
 * cockpit: the cockpit owns the full page height.
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import type { AppointmentMessageRow } from "@/lib/api";
import { appointmentMessagesQueryOptions } from "@/lib/query/options";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const MOMENT_LABELS: Record<string, string> = {
  booking_confirmed: "Booking confirmed",
  checkin_30: "Check-in, 30 min before",
  starting_now: "Starting now",
  consultation_ready: "Join link",
  prescription_ready: "Prescription",
};

const CHANNEL_LABELS: Record<AppointmentMessageRow["channel"], string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  email: "Email",
};

const CHANNEL_ORDER: AppointmentMessageRow["channel"][] = ["whatsapp", "sms", "email"];

const STATUS_LABELS: Record<AppointmentMessageRow["status"], string> = {
  accepted: "sent",
  delivered: "delivered",
  read: "read",
  failed: "Failed",
  skipped: "not sent",
};

const TIME_FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

export function momentLabel(moment: string): string {
  if (MOMENT_LABELS[moment]) return MOMENT_LABELS[moment];
  const words = moment.replace(/_/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Message";
}

function skipReasonLabel(row: AppointmentMessageRow): string | null {
  if (row.status !== "skipped") return null;
  switch (row.skipReason) {
    case "channel_disabled":
      return "WhatsApp is off";
    case "patient_opted_out":
      return "not on WhatsApp";
    case "no_recipient":
      return row.channel === "email" ? "no email" : "no phone";
    case "no_template":
      return "no template";
    case "whatsapp_accepted":
      return "WhatsApp went";
    default:
      return null;
  }
}

interface MomentGroup {
  moment: string;
  latestAt: string;
  rows: AppointmentMessageRow[];
}

function groupByMoment(rows: AppointmentMessageRow[]): MomentGroup[] {
  const groups = new Map<string, MomentGroup>();
  for (const row of rows) {
    const group = groups.get(row.moment);
    if (group) {
      group.rows.push(row);
      if (row.createdAt > group.latestAt) group.latestAt = row.createdAt;
    } else {
      groups.set(row.moment, { moment: row.moment, latestAt: row.createdAt, rows: [row] });
    }
  }
  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort(
        (a, b) => CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel),
      ),
    }))
    .sort((a, b) => (a.latestAt < b.latestAt ? 1 : -1));
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : TIME_FORMAT.format(date);
}

const WHATSAPP_STATE_LABELS = {
  opted_in: "WhatsApp on",
  never_asked: "Not on WhatsApp. The patient has not opted in.",
  opted_out: "Not on WhatsApp. The patient turned it off.",
} as const;

export interface PatientMessagesControlProps {
  appointmentId: string;
  token: string;
}

export function PatientMessagesControl({ appointmentId, token }: PatientMessagesControlProps) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    ...appointmentMessagesQueryOptions(token, appointmentId),
    enabled: Boolean(token && appointmentId),
    select: (res) => res.data,
  });

  const data = query.data;
  const failedCount = data?.messages.filter((row) => row.status === "failed").length ?? 0;
  const groups = data ? groupByMoment(data.messages) : [];

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void query.refetch();
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="ribbon-open-messages"
          aria-label={
            failedCount > 0
              ? `Patient messages, ${failedCount} failed`
              : "Patient messages"
          }
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground",
            "transition-colors hover:bg-accent hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <MessageSquare className="h-4 w-4" aria-hidden />
          <span>Messages</span>
          {failedCount > 0 ? (
            <span className="font-semibold text-destructive">· {failedCount} failed</span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 max-w-[calc(100vw-2rem)] p-3 text-sm"
        data-testid="patient-messages-popover"
      >
        <h3 className="font-medium text-foreground">Patient messages</h3>
        {query.isPending ? (
          <p className="mt-2 text-muted-foreground">Loading…</p>
        ) : query.isError || !data ? (
          <div className="mt-2 space-y-2">
            <p className="text-muted-foreground">Messages could not be loaded.</p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-xs text-muted-foreground">
              {WHATSAPP_STATE_LABELS[data.whatsappOptInState]}
            </p>
            {groups.length === 0 ? (
              <p className="mt-3 text-muted-foreground">No messages for this visit yet.</p>
            ) : (
              <ul className="mt-3 max-h-72 space-y-3 overflow-y-auto">
                {groups.map((group) => (
                  <li key={group.moment}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-foreground">
                        {momentLabel(group.moment)}
                      </span>
                      <time
                        dateTime={group.latestAt}
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        {formatTime(group.latestAt)}
                      </time>
                    </div>
                    <ul className="mt-0.5 text-xs text-muted-foreground">
                      {group.rows.map((row) => {
                        const reason = skipReasonLabel(row);
                        return (
                          <li key={row.id}>
                            {CHANNEL_LABELS[row.channel]}{" "}
                            {row.status === "failed" ? (
                              <strong className="font-semibold text-destructive">
                                {STATUS_LABELS.failed}
                              </strong>
                            ) : (
                              STATUS_LABELS[row.status]
                            )}
                            {reason ? ` (${reason})` : null}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
