/**
 * Consult voice capture — HTTP calls (browser-recording bvr-11).
 *
 * Shapes follow CONTRACTS.md "Consult voice capture". Patient calls carry
 * the consultation token in the body, never in the URL. Doctor calls go
 * through `authorizedFetch`, which refreshes the session token once on a
 * 401. Responses and errors are never logged.
 */

import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import { requireApiBaseUrl } from "@/lib/api-base";

export type VoiceRecordingMode = "off" | "twilio" | "browser";
export type VoicePatientAnswer = "yes" | "no" | "withdrawn";
export type VoiceCaptureState =
  | "declined"
  | "not_captured"
  | "capturing"
  | "awaiting_choice"
  | "kept"
  | "pending_deletion"
  | "deleted";

export interface PatientVoiceAnswerView {
  recordingMode: VoiceRecordingMode;
  answer: VoicePatientAnswer | null;
  canAnswer: boolean;
  noticeVersion: string;
  /** Pieces are reaching the server right now. Absent on an older server. */
  saving?: boolean;
}

/**
 * bvr-13: what the doctor's keep choice looks like now. The server owns the
 * rule; screens only map it to words.
 */
export type VoiceKeepStatus =
  | "open"
  | "kept"
  | "not_kept"
  | "nothing_captured"
  | "patient_said_no"
  | "patient_withdrew"
  /** bvr-18: a kept recording deleted at the end of retention. */
  | "deleted_retention"
  /** bvr-18: a kept recording erased on the patient's request. */
  | "deleted_on_request";

export interface VoiceKeepChoiceView {
  status: VoiceKeepStatus;
  /** The tick. False until the doctor ticks it. */
  keep: boolean;
  /** True once the doctor made a choice, either way. */
  chosen: boolean;
  /** When the choice locks. Null while the consult has not ended. */
  locksAt: string | null;
  hasGaps: boolean;
  gapSeconds: number;
}

export interface DoctorVoiceCaptureView {
  recordingMode: VoiceRecordingMode;
  answer: VoicePatientAnswer | null;
  state: VoiceCaptureState | null;
  recordedSeconds: number;
  maxSeconds: number;
  saving?: boolean;
  /** bvr-13. In every recording mode; null when the consult has no capture record; absent on an older server. */
  keepChoice?: VoiceKeepChoiceView | null;
}

export interface VoicePieceUploadPermission {
  bucket: string;
  path: string;
  token: string;
}

/** A failed call. `code` is the server's `details.code` on a 409, else the error class. */
export class VoiceCaptureApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(status: number, code: string | null) {
    super("Voice capture request failed");
    this.name = "VoiceCaptureApiError";
    this.status = status;
    this.code = code;
  }
}

function url(sessionId: string, path: string): string {
  return `${requireApiBaseUrl()}/api/v1/consultation/${encodeURIComponent(sessionId)}/voice-capture${path}`;
}

async function readData<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; details?: { code?: unknown } } }
    | null;
  if (!res.ok || !body || body.data === undefined) {
    const detail = body?.error?.details?.code;
    const code = typeof detail === "string" ? detail : body?.error?.code ?? null;
    throw new VoiceCaptureApiError(res.status, code);
  }
  return body.data;
}

function postJson(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  };
}

// ── Patient (consultation token) ─────────────────────────────────────────

export async function fetchPatientVoiceAnswer(
  sessionId: string,
  consultToken: string,
): Promise<PatientVoiceAnswerView> {
  const res = await fetch(url(sessionId, "/answer/status"), postJson({ token: consultToken }));
  return readData<PatientVoiceAnswerView>(res);
}

export async function sendPatientVoiceAnswer(
  sessionId: string,
  consultToken: string,
  input: {
    answer: "yes" | "no";
    answeredBy: "patient" | "guardian";
    noticeVersion: string;
    noticeLanguage: "en" | "hi";
  },
): Promise<VoicePatientAnswer> {
  const res = await fetch(url(sessionId, "/answer"), postJson({ token: consultToken, ...input }));
  const data = await readData<{ answer: VoicePatientAnswer }>(res);
  return data.answer;
}

// ── Doctor (session token, refreshed on 401) ─────────────────────────────

export async function fetchDoctorVoiceCapture(
  sessionId: string,
  token: string,
): Promise<DoctorVoiceCaptureView> {
  const res = await authorizedFetch(url(sessionId, ""), { token });
  return readData<DoctorVoiceCaptureView>(res);
}

export async function startVoiceStretch(sessionId: string, token: string, stretch: number): Promise<void> {
  const res = await authorizedFetch(url(sessionId, "/start"), { ...postJson({ stretch }), token });
  await readData(res);
}

export async function requestVoicePieceUpload(
  sessionId: string,
  token: string,
  piece: { stretch: number; seq: number; mimeType: string },
): Promise<VoicePieceUploadPermission> {
  const res = await authorizedFetch(url(sessionId, "/pieces"), { ...postJson(piece), token });
  return readData<VoicePieceUploadPermission>(res);
}

export async function confirmVoicePiece(
  sessionId: string,
  token: string,
  piece: { stretch: number; seq: number; mimeType: string },
): Promise<void> {
  const res = await authorizedFetch(url(sessionId, "/pieces/confirm"), { ...postJson(piece), token });
  await readData(res);
}

export async function finishVoiceCapture(sessionId: string, token: string): Promise<void> {
  const res = await authorizedFetch(url(sessionId, "/finish"), { ...postJson({}), token });
  await readData(res);
}

/** bvr-13: tick or untick "keep the voice recording". The server enforces the 24-hour lock. */
export async function setVoiceKeepChoice(
  sessionId: string,
  token: string,
  keep: boolean,
): Promise<VoiceKeepChoiceView> {
  const res = await authorizedFetch(url(sessionId, "/keep"), {
    ...postJson({ keep }),
    method: "PUT",
    token,
  });
  return readData<VoiceKeepChoiceView>(res);
}
