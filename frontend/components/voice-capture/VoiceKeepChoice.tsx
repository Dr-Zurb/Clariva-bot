"use client";

/**
 * The doctor's "keep the voice recording" tick (browser-recording bvr-13).
 *
 * Two places show it, with the same words:
 *   - `EndBoxVoiceKeep`: inside the "End this call?" box. Unticked every
 *     time the box opens (BR-4).
 *   - `VoiceKeepPanel`: on the ended consult, with "You can change this
 *     until <time>", and the outcome once the 24 hours pass.
 *
 * The server decides the status and enforces the lock. These only map it
 * to words. Nothing here can delete a kept recording (BR-7).
 */

import type { DoctorVoiceCaptureView, VoiceKeepChoiceView, VoiceKeepStatus } from "@/lib/voice-capture/client";

export const VOICE_KEEP_COPY = {
  tickLabel: "Keep the voice recording of this consult",
  unticked: "If you leave this unticked, the recording is deleted 24 hours after the call ends.",
  cannotDelete: "A kept recording becomes part of the patient's record and cannot be deleted.",
  changeForADay: "You can change this for 24 hours after the call ends.",
  kept: "Voice kept. It cannot be deleted.",
  notKept: "Voice not kept.",
  nothingCaptured: "No voice was saved for this consult.",
  patientSaidNo: "The patient said no. No voice is saved for this consult.",
  patientWithdrew: "The patient changed their answer to no. Nothing from this consult is kept.",
  deletedRetention: "Voice deleted at the end of the retention period.",
  deletedOnRequest: "Voice deleted at the patient's request.",
} as const;

export function formatLockTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "24 hours after the call ended";
  return d.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function changeUntilText(locksAt: string | null): string {
  return locksAt ? `You can change this until ${formatLockTime(locksAt)}.` : VOICE_KEEP_COPY.changeForADay;
}

export function gapText(choice: Pick<VoiceKeepChoiceView, "hasGaps" | "gapSeconds">): string | null {
  if (!choice.hasGaps) return null;
  const amount =
    choice.gapSeconds < 60 ? `about ${choice.gapSeconds} s` : `about ${Math.round(choice.gapSeconds / 60)} min`;
  return `Parts of this consult are missing from the recording (${amount}), for example while it was paused or not reaching the server.`;
}

/** The one line shown instead of a tick, or null when the tick is offered. */
export function voiceKeepStatusText(status: VoiceKeepStatus): string | null {
  switch (status) {
    case "open":
      return null;
    case "kept":
      return VOICE_KEEP_COPY.kept;
    case "not_kept":
      return VOICE_KEEP_COPY.notKept;
    case "nothing_captured":
      return VOICE_KEEP_COPY.nothingCaptured;
    case "patient_said_no":
      return VOICE_KEEP_COPY.patientSaidNo;
    case "patient_withdrew":
      return VOICE_KEEP_COPY.patientWithdrew;
    case "deleted_retention":
      return VOICE_KEEP_COPY.deletedRetention;
    case "deleted_on_request":
      return VOICE_KEEP_COPY.deletedOnRequest;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// In the end-call box
// ---------------------------------------------------------------------------

/**
 * What the end-call box shows, from the doctor's in-call view: the keep
 * choice whenever the consult has a capture record, in any recording mode
 * (owner, 6 Dec 2026), else nothing.
 */
export function endBoxKeepChoice(view: DoctorVoiceCaptureView | null | undefined): VoiceKeepChoiceView | null {
  return view?.keepChoice ?? null;
}

export interface EndBoxVoiceKeepProps {
  choice: VoiceKeepChoiceView;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function EndBoxVoiceKeep({ choice, checked, onCheckedChange }: EndBoxVoiceKeepProps): JSX.Element {
  const line = voiceKeepStatusText(choice.status);
  if (line) {
    return (
      <p className="mt-4 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700" data-testid="end-call-voice-keep-status">
        {line}
      </p>
    );
  }
  const gaps = gapText(choice);
  return (
    <div className="mt-4 rounded-md border border-gray-200 bg-gray-50 px-3 py-3" data-testid="end-call-voice-keep">
      <label className="flex cursor-pointer items-start gap-3 text-sm font-medium text-gray-900">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
          checked={checked}
          onChange={(e) => onCheckedChange(e.target.checked)}
          aria-describedby="end-call-voice-keep-help"
          data-testid="end-call-voice-keep-tick"
        />
        <span>{VOICE_KEEP_COPY.tickLabel}</span>
      </label>
      <div id="end-call-voice-keep-help" className="mt-2 space-y-1 pl-7 text-xs text-gray-600">
        <p>{VOICE_KEEP_COPY.unticked}</p>
        <p>{VOICE_KEEP_COPY.cannotDelete}</p>
        <p>{changeUntilText(choice.locksAt)}</p>
        {gaps ? <p className="text-amber-800">{gaps}</p> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// On the ended consult
// ---------------------------------------------------------------------------

export interface VoiceKeepPanelProps {
  choice: VoiceKeepChoiceView | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  onChange: (keep: boolean) => void;
  onRetry: () => void;
}

export function VoiceKeepPanel({ choice, loading, saving, error, onChange, onRetry }: VoiceKeepPanelProps): JSX.Element | null {
  if (loading && !choice) {
    return (
      <section className="rounded-lg border border-border bg-card p-4" aria-busy="true" data-testid="voice-keep-panel">
        <p className="text-sm text-muted-foreground">Checking the voice recording…</p>
      </section>
    );
  }
  if (!choice) {
    if (!error) return null;
    return (
      <section className="rounded-lg border border-border bg-card p-4" data-testid="voice-keep-panel">
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Try again
        </button>
      </section>
    );
  }

  const line = voiceKeepStatusText(choice.status);
  const gaps = gapText(choice);
  return (
    <section
      className="rounded-lg border border-border bg-card p-4"
      aria-labelledby="voice-keep-heading"
      data-testid="voice-keep-panel"
      data-status={choice.status}
    >
      <h3 id="voice-keep-heading" className="text-sm font-semibold">
        Voice recording
      </h3>
      {line ? (
        <p className="mt-2 text-sm" data-testid="voice-keep-status">
          {line}
        </p>
      ) : (
        <>
          <label className="mt-2 flex cursor-pointer items-start gap-3 text-sm font-medium">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed"
              checked={choice.keep}
              disabled={saving}
              onChange={(e) => onChange(e.target.checked)}
              aria-describedby="voice-keep-help"
              data-testid="voice-keep-tick"
            />
            <span>{VOICE_KEEP_COPY.tickLabel}</span>
          </label>
          <div id="voice-keep-help" className="mt-2 space-y-1 pl-7 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">{changeUntilText(choice.locksAt)}</p>
            <p>{choice.keep ? VOICE_KEEP_COPY.cannotDelete : VOICE_KEEP_COPY.unticked}</p>
          </div>
        </>
      )}
      {gaps && (choice.status === "open" || choice.status === "kept") ? (
        <p className="mt-2 pl-7 text-xs text-amber-800" data-testid="voice-keep-gaps">
          {gaps}
        </p>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {saving ? "Saving your choice…" : ""}
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
