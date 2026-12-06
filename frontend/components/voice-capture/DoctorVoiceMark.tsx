"use client";

/**
 * The doctor's in-call mark (browser-recording bvr-11 §2.1, §2.3, §3.8).
 *
 * Says, at all times, whether voice is being saved and, if not, why: the
 * patient did not allow it, this browser cannot record, another tab is
 * saving, or recording stopped. A failure never ends the call (BR-13).
 */

import type { DoctorVoiceMark as Mark, DoctorVoiceNotSavingReason } from "@/hooks/useConsultVoiceCapture";

const REASON_TEXT: Record<DoctorVoiceNotSavingReason, string> = {
  another_tab: "another tab of this consult is saving it",
  max_length: "the longest recording allowed was reached",
  server_refused: "the server stopped taking it",
  failed: "recording failed in this browser. The call goes on",
  not_reaching_server: "it is not reaching the server. Check the connection",
  call_ended: "the call has ended",
};

export function doctorVoiceMarkText(mark: Mark): string | null {
  switch (mark.kind) {
    case "hidden":
    case "checking":
      return null;
    case "no_answer":
      return "Voice not saved: the patient has not allowed it";
    case "declined":
      return "Voice not saved: the patient said no";
    case "withdrawn":
      return "Voice not saved: the patient changed to no. Nothing from this consult is kept";
    case "not_supported":
      return "Voice not saved: this browser cannot record. Use Chrome or Edge on a computer";
    case "starting":
      return "Starting to save voice…";
    case "saving":
      return "Voice is being saved";
    case "paused":
      return "Voice saving paused";
    case "not_saving":
      return `Voice not being saved: ${REASON_TEXT[mark.reason ?? "failed"]}`;
    default:
      return null;
  }
}

function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export interface DoctorVoiceMarkProps {
  mark: Mark;
  className?: string;
}

export function DoctorVoiceMark({ mark, className = "" }: DoctorVoiceMarkProps): JSX.Element | null {
  const text = doctorVoiceMarkText(mark);
  if (!text) return null;
  const saving = mark.kind === "saving";
  const alert = mark.kind === "not_saving" && mark.reason !== "call_ended";
  return (
    <div
      className={`inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
        alert ? "bg-amber-100 text-amber-900" : "bg-black/60 text-white"
      } ${className}`}
      role={alert ? "alert" : "status"}
      aria-live="polite"
      data-testid="doctor-voice-mark"
      data-kind={mark.kind}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 shrink-0 rounded-full ${
          saving ? "bg-red-500" : alert ? "bg-amber-600" : "bg-gray-400"
        }`}
      />
      <span className="truncate">{text}</span>
      {saving ? <span className="tabular-nums opacity-80">{formatElapsed(mark.recordedMs)}</span> : null}
    </div>
  );
}
