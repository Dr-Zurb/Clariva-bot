/**
 * Consult voice capture — the rules (browser-recording bvr-09).
 *
 * The patient answers Yes or No in the waiting room. Only after a yes may
 * the consult's own doctor start a capture, get permission to upload
 * pieces straight to storage, and confirm them. When the capture finishes
 * (the doctor's browser says so, or the finish job sees the consult ended)
 * the pieces are joined into one voice file, the file is indexed, and the
 * record waits for the doctor's choice.
 *
 * Rules carried here:
 *   - No yes, no capture (BC-13). A missing answer is a no.
 *   - A yes can become a no during the consult (BC-14): the capture is
 *     closed, further pieces are refused, and the record is marked for the
 *     clean-up job (bvr-14).
 *   - Audio never passes through the API (BC-1): the server only mints a
 *     signed upload for a path it fixes.
 *   - Paths hold ids and numbers only (BC-3).
 *   - One recorder per consult (BC-6), and a cap on length (BC-11).
 *   - The file is indexed before anything else happens to it (BC-7).
 *   - The choice locks 24 hours after the consult ends (BC-8).
 *   - Every call is safe to repeat.
 *
 * Logs carry the session id, numbers, and outcomes. Never a path, a
 * signed link, a token, a patient detail, or audio.
 */

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import {
  CONSULT_VOICE_BUCKET,
  type ConsultVoiceAnsweredBy,
  type ConsultVoiceCaptureRow,
  type ConsultVoiceCaptureState,
  type ConsultVoicePatientAnswer,
} from '../../types/consult-voice-capture';
import { verifyConsultationToken } from '../../utils/consultation-token';
import {
  ConflictError,
  InternalError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../utils/errors';
import { assertBrowserRecordingOn, getRecordingMode, isBrowserRecordingOn, type RecordingMode } from '../recording-mode';
import { assembleVoice, type VoiceAssembler } from './assemble';
import { effectiveLockAt, voiceKeepStatus, type VoiceKeepStatus } from './keep-status';
import {
  CONSULT_VOICE_NOTICE_VERSION,
  SYSTEM_ACTOR,
  VOICE_CHOICE_WINDOW_MS,
  VOICE_FILE_MIME,
  VOICE_FILE_NAME,
  VOICE_FINISH_BATCH,
  VOICE_GAP_MIN_SECONDS,
  VOICE_LATE_PIECE_GRACE_MS,
  VOICE_PIECE_MAX_BYTES,
  VOICE_PIECE_MIME_EXT,
  VOICE_PIECE_SECONDS,
  VOICE_SAVING_FRESH_MS,
} from './constants';
import {
  createSupabaseVoiceCaptureStorage,
  createSupabaseVoiceCaptureStore,
  piecePath,
  voiceFilePath,
  type PauseEvent,
  type VoiceCaptureStorage,
  type VoiceCaptureStore,
  type VoiceSession,
} from './store';

export interface ConsultVoiceDeps {
  store?: VoiceCaptureStore;
  storage?: VoiceCaptureStorage;
  assemble?: VoiceAssembler;
  now?: () => Date;
  verifyToken?: (token: string) => { appointmentId: string };
  maxSeconds?: number;
}

interface ResolvedDeps {
  store: VoiceCaptureStore;
  storage: VoiceCaptureStorage;
  assemble: VoiceAssembler;
  now: () => Date;
  verifyToken: (token: string) => { appointmentId: string };
  maxSeconds: number;
}

function resolve(deps: ConsultVoiceDeps): ResolvedDeps {
  return {
    store: deps.store ?? createSupabaseVoiceCaptureStore(),
    storage: deps.storage ?? createSupabaseVoiceCaptureStorage(),
    assemble: deps.assemble ?? assembleVoice,
    now: deps.now ?? ((): Date => new Date()),
    verifyToken: deps.verifyToken ?? verifyConsultationToken,
    maxSeconds: deps.maxSeconds ?? env.VOICE_CAPTURE_MAX_SECONDS,
  };
}

const conflict = (code: string, message: string): ConflictError => new ConflictError(message, { code });

const ENDED: ReadonlyArray<VoiceSession['status']> = ['ended', 'cancelled', 'no_show'];

// ---------------------------------------------------------------------------
// Patient: the answer (bvr-09 §2)
// ---------------------------------------------------------------------------

export interface PatientAnswerView {
  recordingMode: RecordingMode;
  /** Null when the patient has not answered. A missing answer is a no. */
  answer: ConsultVoicePatientAnswer | null;
  /** Whether the patient may give or change an answer now. */
  canAnswer: boolean;
  noticeVersion: string;
  /** bvr-11: true while pieces are reaching the server. Drives the patient's mark. */
  saving: boolean;
}

/** Open capture with a piece (or the start) within the freshness window. */
function isSaving(row: ConsultVoiceCaptureRow | null, now: Date): boolean {
  if (!row || row.state !== 'capturing') return false;
  const touched = Date.parse(row.updated_at);
  return Number.isFinite(touched) && now.getTime() - touched <= VOICE_SAVING_FRESH_MS;
}

async function sessionForPatient(
  sessionId: string,
  token: string,
  d: ResolvedDeps,
): Promise<VoiceSession> {
  const { appointmentId } = d.verifyToken(token);
  const session = await d.store.getSession(sessionId);
  if (!session) throw new NotFoundError('This consult was not found.');
  if (session.appointmentId !== appointmentId) {
    throw new UnauthorizedError('This link does not open this consult.');
  }
  return session;
}

function patientCanAnswer(session: VoiceSession, row: ConsultVoiceCaptureRow | null): boolean {
  if (ENDED.includes(session.status)) return false;
  if (row?.patient_answer === 'withdrawn') return false;
  // During the consult only a yes can still change (to a no).
  if (session.status === 'live' && row && row.patient_answer !== 'yes') return false;
  return true;
}

export async function getPatientAnswer(
  input: { sessionId: string; token: string },
  deps: ConsultVoiceDeps = {},
): Promise<PatientAnswerView> {
  const d = resolve(deps);
  const session = await sessionForPatient(input.sessionId, input.token, d);
  const mode = getRecordingMode();
  if (mode !== 'browser') {
    return { recordingMode: mode, answer: null, canAnswer: false, noticeVersion: CONSULT_VOICE_NOTICE_VERSION, saving: false };
  }
  const row = await d.store.getCapture(session.id);
  return {
    recordingMode: mode,
    answer: row?.patient_answer ?? null,
    canAnswer: patientCanAnswer(session, row),
    noticeVersion: CONSULT_VOICE_NOTICE_VERSION,
    saving: isSaving(row, d.now()),
  };
}

export async function setPatientAnswer(
  input: {
    sessionId: string;
    token: string;
    answer: 'yes' | 'no';
    answeredBy: ConsultVoiceAnsweredBy;
    noticeVersion: string;
    noticeLanguage: string;
    correlationId: string;
  },
  deps: ConsultVoiceDeps = {},
): Promise<{ answer: ConsultVoicePatientAnswer }> {
  assertBrowserRecordingOn();
  const d = resolve(deps);
  const session = await sessionForPatient(input.sessionId, input.token, d);
  if (input.noticeVersion !== CONSULT_VOICE_NOTICE_VERSION) {
    throw conflict('VOICE_NOTICE_OUTDATED', 'The question has changed. Reload the page and answer again.');
  }
  if (ENDED.includes(session.status)) {
    throw conflict('VOICE_CAPTURE_CONSULT_OVER', 'This consult has ended.');
  }

  const nowIso = d.now().toISOString();
  const existing = await d.store.getCapture(session.id);
  const answerFields = {
    answered_at: nowIso,
    answered_by: input.answeredBy,
    notice_version: input.noticeVersion,
    notice_language: input.noticeLanguage,
  };

  if (!existing) {
    const row = await d.store.insertCapture({
      session_id: session.id,
      state: input.answer === 'yes' ? 'not_captured' : 'declined',
      patient_answer: input.answer,
      attestation_version: await d.store.latestAttestationVersion(session.doctorId),
      ...answerFields,
    });
    if (row.patient_answer === input.answer) {
      await d.store.writeLedger({
        sessionId: session.id,
        action: 'voice_patient_answered',
        actionBy: session.id,
        actionByRole: 'patient',
        status: 'completed',
        metadata: { answer: input.answer, answered_by: input.answeredBy, notice_version: input.noticeVersion },
        correlationId: input.correlationId,
      });
      return { answer: row.patient_answer };
    }
    // Another request answered first; apply this one as a change.
    return applyChange(session, row, input, answerFields, d);
  }
  return applyChange(session, existing, input, answerFields, d);
}

async function applyChange(
  session: VoiceSession,
  row: ConsultVoiceCaptureRow,
  input: { answer: 'yes' | 'no'; answeredBy: ConsultVoiceAnsweredBy; noticeVersion: string; correlationId: string },
  answerFields: { answered_at: string; answered_by: ConsultVoiceAnsweredBy; notice_version: string; notice_language: string },
  d: ResolvedDeps,
): Promise<{ answer: ConsultVoicePatientAnswer }> {
  const current = row.patient_answer;
  // Repeats change nothing.
  if (current === input.answer) return { answer: current };
  if (current === 'withdrawn') {
    if (input.answer === 'no') return { answer: 'withdrawn' };
    throw conflict('VOICE_CAPTURE_WITHDRAWN', 'Saving was turned off for this consult and cannot be turned back on.');
  }

  let next: { patient_answer: ConsultVoicePatientAnswer; state: ConsultVoiceCaptureState; withdrawn_at?: string };
  let from: ConsultVoiceCaptureState[];

  if (current === 'no' && input.answer === 'yes') {
    // Only before the consult starts (§2.3).
    if (session.status !== 'scheduled') {
      throw conflict('VOICE_ANSWER_LOCKED', 'The consult has started. The answer can no longer be changed to yes.');
    }
    next = { patient_answer: 'yes', state: 'not_captured' };
    from = ['declined'];
  } else {
    // A yes becomes a no.
    const capturedAnything = row.capture_started_at !== null;
    if (session.status === 'scheduled' && !capturedAnything) {
      next = { patient_answer: 'no', state: 'declined' };
      from = ['not_captured'];
    } else {
      // During the consult (BC-14): close the capture; the clean-up job deletes what exists.
      next = {
        patient_answer: 'withdrawn',
        withdrawn_at: answerFields.answered_at,
        state: row.state === 'capturing' || row.state === 'awaiting_choice' ? 'pending_deletion' : 'not_captured',
      };
      from = ['not_captured', 'capturing', 'awaiting_choice'];
    }
  }

  const updated = await d.store.updateCapture(session.id, from, { ...answerFields, ...next });
  if (!updated) {
    // The state moved under us (for example the capture just finished). Read and retry once.
    const fresh = await d.store.getCapture(session.id);
    if (fresh && fresh.state !== row.state) return applyChange(session, fresh, input, answerFields, d);
    throw conflict('VOICE_ANSWER_LOCKED', 'The answer can no longer be changed.');
  }
  await d.store.writeLedger({
    sessionId: session.id,
    action: 'voice_patient_answer_changed',
    actionBy: session.id,
    actionByRole: 'patient',
    status: 'completed',
    metadata: { from: current, to: updated.patient_answer, answered_by: input.answeredBy },
    correlationId: input.correlationId,
  });
  logger.info(
    { correlationId: input.correlationId, sessionId: session.id, from: current, to: updated.patient_answer },
    'consult_voice_answer_changed',
  );
  return { answer: updated.patient_answer };
}

// ---------------------------------------------------------------------------
// Doctor: during the consult (bvr-09 §3)
// ---------------------------------------------------------------------------

export interface DoctorCaptureView {
  recordingMode: RecordingMode;
  answer: ConsultVoicePatientAnswer | null;
  state: ConsultVoiceCaptureState | null;
  recordedSeconds: number;
  maxSeconds: number;
  /** bvr-11: same rule as the patient's mark. */
  saving: boolean;
  /** bvr-13: the keep choice, in every recording mode. Null when the consult has no capture record. */
  keepChoice: KeepChoiceView | null;
}

/** bvr-13: the doctor's keep choice, for the end box, the ended card and the timeline. */
export interface KeepChoiceView {
  status: VoiceKeepStatus;
  /** The tick. False until the doctor ticks it (BR-4). */
  keep: boolean;
  /** True once the doctor has made a choice, either way. */
  chosen: boolean;
  /** When the choice locks. Null while the consult has not ended. */
  locksAt: string | null;
  hasGaps: boolean;
  gapSeconds: number;
}

function keepChoiceView(row: ConsultVoiceCaptureRow, session: VoiceSession, now: Date): KeepChoiceView {
  return {
    status: voiceKeepStatus(row, session.actualEndedAt, now),
    keep: row.keep,
    chosen: row.choice_by !== null,
    locksAt: effectiveLockAt(row, session.actualEndedAt),
    hasGaps: row.has_gaps,
    gapSeconds: row.gap_seconds ?? 0,
  };
}

async function sessionForDoctor(
  sessionId: string,
  doctorId: string,
  d: ResolvedDeps,
): Promise<VoiceSession> {
  const session = await d.store.getSession(sessionId);
  // Another doctor's consult looks the same as a missing one.
  if (!session || session.doctorId !== doctorId) throw new NotFoundError('This consult was not found.');
  return session;
}

export async function getDoctorCaptureView(
  input: { sessionId: string; doctorId: string },
  deps: ConsultVoiceDeps = {},
): Promise<DoctorCaptureView> {
  const d = resolve(deps);
  const session = await sessionForDoctor(input.sessionId, input.doctorId, d);
  const mode = getRecordingMode();
  // The capture record is read in every mode for the keep choice (bvr-13,
  // owner 6 Dec 2026): a rollback must never hide a choice still open. The
  // in-call fields stay browser-only, so no recorder starts in another mode.
  const record = await d.store.getCapture(session.id);
  const row = mode === 'browser' ? record : null;
  return {
    recordingMode: mode,
    answer: row?.patient_answer ?? null,
    state: row?.state ?? null,
    recordedSeconds: row?.duration_seconds ?? 0,
    maxSeconds: d.maxSeconds,
    saving: isSaving(row, d.now()),
    keepChoice: record ? keepChoiceView(record, session, d.now()) : null,
  };
}

function piecesAllowedAt(session: VoiceSession, now: Date): boolean {
  if (session.status === 'live') return true;
  if (!ENDED.includes(session.status) || !session.actualEndedAt) return false;
  return now.getTime() - new Date(session.actualEndedAt).getTime() <= VOICE_LATE_PIECE_GRACE_MS;
}

export interface StartCaptureResult {
  state: 'capturing';
  stretch: number;
  pieceSeconds: number;
  maxSeconds: number;
  maxPieceBytes: number;
}

export async function startCapture(
  input: { sessionId: string; doctorId: string; stretch: number; correlationId: string },
  deps: ConsultVoiceDeps = {},
): Promise<StartCaptureResult> {
  assertBrowserRecordingOn();
  const d = resolve(deps);
  const session = await sessionForDoctor(input.sessionId, input.doctorId, d);
  if (session.status !== 'live') {
    throw conflict('VOICE_CAPTURE_SESSION_NOT_LIVE', 'The consult is not live.');
  }
  const row = await d.store.getCapture(session.id);
  // BC-13: no recorded yes, no capture. A missing answer is a no.
  if (!row || row.patient_answer !== 'yes' || (row.state !== 'not_captured' && row.state !== 'capturing')) {
    throw conflict('VOICE_CAPTURE_NO_CONSENT', 'The patient has not agreed to save the voice of this consult.');
  }
  const result: StartCaptureResult = {
    state: 'capturing',
    stretch: input.stretch,
    pieceSeconds: VOICE_PIECE_SECONDS,
    maxSeconds: d.maxSeconds,
    maxPieceBytes: VOICE_PIECE_MAX_BYTES,
  };

  const stretches = await d.store.listStretches(session.id);
  if (row.state === 'capturing' && stretches.includes(input.stretch)) return result; // repeat

  const ledgerBase = {
    sessionId: session.id,
    action: 'voice_capture_started' as const,
    actionBy: input.doctorId,
    actionByRole: 'doctor' as const,
    metadata: { stretch: input.stretch, reload: stretches.length > 0 },
    correlationId: input.correlationId,
  };
  await d.store.writeLedger({ ...ledgerBase, status: 'attempted' });
  const updated = await d.store.updateCapture(session.id, ['not_captured', 'capturing'], {
    state: 'capturing',
    capture_started_at: row.capture_started_at ?? d.now().toISOString(),
  });
  if (!updated || updated.patient_answer !== 'yes') {
    await d.store.writeLedger({ ...ledgerBase, status: 'failed', metadata: { ...ledgerBase.metadata, error: 'state_changed' } });
    throw conflict('VOICE_CAPTURE_NO_CONSENT', 'The patient has not agreed to save the voice of this consult.');
  }
  await d.store.writeLedger({ ...ledgerBase, status: 'completed' });
  logger.info(
    { correlationId: input.correlationId, sessionId: session.id, reload: stretches.length > 0 },
    'consult_voice_capture_started',
  );
  return result;
}

/**
 * BC-6: a piece is from a second recorder if a newer stretch began before
 * the piece was cut. Leftovers sent after a reload were cut before the new
 * stretch began, so they pass. One piece of slack covers timer jitter.
 */
// ---------------------------------------------------------------------------
// Pause (bvr-12 §2.4): the ledger is the record; the file must agree.
// ---------------------------------------------------------------------------

export interface PauseWindow {
  start: number;
  /** Null while the pause is open. */
  end: number | null;
}

/**
 * Paused stretches from the ledger, server clock. A pause opens at its
 * first row (attempted or completed) and closes at a completed resume. A
 * failed pause row removes the pause: it never took effect.
 */
export function pauseWindowsFrom(events: readonly PauseEvent[]): PauseWindow[] {
  const out: PauseWindow[] = [];
  let open: PauseWindow | null = null;
  for (const e of events) {
    const at = Date.parse(e.at);
    if (!Number.isFinite(at)) continue;
    if (e.action === 'recording_paused') {
      if (e.status === 'failed') {
        if (open) {
          out.pop();
          open = null;
        }
      } else if (!open) {
        open = { start: at, end: null };
        out.push(open);
      }
    } else if (e.action === 'recording_resumed' && e.status === 'completed' && open) {
      open.end = at;
      open = null;
    }
  }
  return out;
}

/**
 * A piece may hold paused speech when it reaches the server after a pause
 * began, from a recorder run that started before that pause ended. The
 * doctor's browser stops its run when it learns of a pause and starts a new
 * run after the resume, so its real pieces are never caught; a run that did
 * not learn in time, or a slow piece, is dropped. Dropping errs toward
 * losing a few seconds before a pause, never toward keeping paused speech.
 */
export function isBlockedByPause(nowMs: number, stretchRegisteredAt: number, windows: readonly PauseWindow[]): boolean {
  return windows.some((w) => nowMs >= w.start && stretchRegisteredAt < (w.end ?? Number.POSITIVE_INFINITY));
}

async function pieceBlockedByPause(sessionId: string, stretch: number, d: ResolvedDeps): Promise<boolean> {
  const events = await d.store.listPauseEvents(sessionId);
  if (events.length === 0) return false;
  const reg = (await d.store.listStretchRegistrations(sessionId)).find((r) => r.stretch === stretch);
  // An unknown stretch is refused elsewhere; treat it as registered now.
  const registeredAt = reg ? Date.parse(reg.registeredAt) : d.now().getTime();
  return isBlockedByPause(d.now().getTime(), registeredAt, pauseWindowsFrom(events));
}

function isFromSecondRecorder(stretch: number, seq: number, stretches: number[]): boolean {
  const newer = stretches.filter((s) => s > stretch);
  if (newer.length === 0) return false;
  const pieceStart = stretch + seq * VOICE_PIECE_SECONDS * 1000;
  return pieceStart > Math.min(...newer) + VOICE_PIECE_SECONDS * 1000;
}

async function capturingRowFor(
  session: VoiceSession,
  d: ResolvedDeps,
): Promise<ConsultVoiceCaptureRow> {
  const row = await d.store.getCapture(session.id);
  if (!row || row.state !== 'capturing' || row.patient_answer !== 'yes') {
    throw conflict('VOICE_CAPTURE_CLOSED', 'Saving the voice of this consult has stopped.');
  }
  return row;
}

export interface PieceUploadPermission {
  bucket: string;
  path: string;
  token: string;
}

export async function mintPieceUpload(
  input: { sessionId: string; doctorId: string; stretch: number; seq: number; mimeType: string },
  deps: ConsultVoiceDeps = {},
): Promise<PieceUploadPermission> {
  assertBrowserRecordingOn();
  const d = resolve(deps);
  const ext = VOICE_PIECE_MIME_EXT[input.mimeType];
  if (!ext) throw new ValidationError('Audio type not accepted.');
  const session = await sessionForDoctor(input.sessionId, input.doctorId, d);
  if (!piecesAllowedAt(session, d.now())) {
    throw conflict('VOICE_CAPTURE_CLOSED', 'Saving the voice of this consult has stopped.');
  }
  const row = await capturingRowFor(session, d);
  const stretches = await d.store.listStretches(session.id);
  if (!stretches.includes(input.stretch)) {
    throw conflict('VOICE_CAPTURE_UNKNOWN_STRETCH', 'Start the capture before sending audio.');
  }
  if (isFromSecondRecorder(input.stretch, input.seq, stretches)) {
    throw conflict('VOICE_CAPTURE_ANOTHER_RECORDER', 'Another window is saving this consult.');
  }
  if ((row.duration_seconds ?? 0) >= d.maxSeconds) {
    throw conflict('VOICE_CAPTURE_MAX_LENGTH', 'The longest recording allowed has been reached.');
  }
  if (await pieceBlockedByPause(session.id, input.stretch, d)) {
    throw conflict('VOICE_CAPTURE_PAUSED', 'Recording was paused; this piece is not kept.');
  }
  const { path, token } = await d.storage.createUploadUrl(piecePath(session.id, input.stretch, input.seq, ext));
  return { bucket: CONSULT_VOICE_BUCKET, path, token };
}

export async function confirmPiece(
  input: { sessionId: string; doctorId: string; stretch: number; seq: number; mimeType: string; correlationId: string },
  deps: ConsultVoiceDeps = {},
): Promise<{ recordedSeconds: number }> {
  assertBrowserRecordingOn();
  const d = resolve(deps);
  const ext = VOICE_PIECE_MIME_EXT[input.mimeType];
  if (!ext) throw new ValidationError('Audio type not accepted.');
  const session = await sessionForDoctor(input.sessionId, input.doctorId, d);
  const path = piecePath(session.id, input.stretch, input.seq, ext);
  const size = await d.storage.stat(path);
  if (size === null) throw new ValidationError('The piece was not uploaded.');

  const row = await d.store.getCapture(session.id);
  if (!row || row.state !== 'capturing' || row.patient_answer !== 'yes' || !piecesAllowedAt(session, d.now())) {
    // Nothing more is kept for this consult. Withdrawn pieces already
    // stored are removed by the clean-up job; this one goes now.
    await d.storage.remove([path]);
    throw conflict('VOICE_CAPTURE_CLOSED', 'Saving the voice of this consult has stopped.');
  }
  if (size > VOICE_PIECE_MAX_BYTES) {
    await d.storage.remove([path]);
    throw new ValidationError('The piece is too large.');
  }
  if (await pieceBlockedByPause(session.id, input.stretch, d)) {
    await d.storage.remove([path]);
    throw conflict('VOICE_CAPTURE_PAUSED', 'Recording was paused; this piece is not kept.');
  }
  // Running totals during capture. A repeated confirm can over-count by
  // one piece; the join recomputes both from the file (§4.4).
  const recordedSeconds = (row.duration_seconds ?? 0) + VOICE_PIECE_SECONDS;
  await d.store.updateCapture(session.id, ['capturing'], {
    duration_seconds: recordedSeconds,
    bytes: (row.bytes ?? 0) + size,
  });
  return { recordedSeconds };
}

// ---------------------------------------------------------------------------
// At the end (bvr-09 §4)
// ---------------------------------------------------------------------------

export interface FinishResult {
  state: ConsultVoiceCaptureState | null;
  durationSeconds: number | null;
}

export async function finishCapture(
  input: { sessionId: string; doctorId: string; correlationId: string },
  deps: ConsultVoiceDeps = {},
): Promise<FinishResult> {
  assertBrowserRecordingOn();
  const d = resolve(deps);
  const session = await sessionForDoctor(input.sessionId, input.doctorId, d);
  return finishForSession(session, input.doctorId, 'doctor', input.correlationId, d);
}

async function finishForSession(
  session: VoiceSession,
  actorId: string,
  actorRole: 'doctor' | 'system',
  correlationId: string,
  d: ResolvedDeps,
): Promise<FinishResult> {
  const row = await d.store.getCapture(session.id);
  if (!row) return { state: null, durationSeconds: null };
  if (row.state !== 'capturing') return { state: row.state, durationSeconds: row.duration_seconds }; // repeat

  const ledgerBase = {
    sessionId: session.id,
    action: 'voice_capture_stopped' as const,
    actionBy: actorId,
    actionByRole: actorRole,
    correlationId,
  };
  await d.store.writeLedger({ ...ledgerBase, status: 'attempted', metadata: { by: actorRole } });

  try {
    const now = d.now();
    const pieces = await d.storage.listPieces(session.id);

    // §4.8: nothing arrived.
    if (pieces.length === 0) {
      const updated = await d.store.updateCapture(session.id, ['capturing'], {
        state: 'not_captured',
        capture_ended_at: now.toISOString(),
        duration_seconds: 0,
        bytes: 0,
        has_gaps: false,
        gap_seconds: 0,
      });
      await d.store.writeLedger({ ...ledgerBase, status: 'completed', metadata: { by: actorRole, pieces: 0 } });
      const final = updated ?? (await d.store.getCapture(session.id));
      return { state: final?.state ?? 'not_captured', durationSeconds: 0 };
    }

    // §4.3: join in order.
    const withData = [];
    for (const p of pieces) withData.push({ stretch: p.stretch, seq: p.seq, ext: p.ext, data: await d.storage.download(p.path) });
    const voice = await d.assemble(withData);

    // §4.4: gaps. A missing piece inside a stretch, and the time between stretches.
    let gapSeconds = 0;
    voice.stretches.forEach((s, i) => {
      gapSeconds += s.missing * VOICE_PIECE_SECONDS;
      const next = voice.stretches[i + 1];
      if (next) {
        const between = (next.stretch - (s.stretch + s.durationMs)) / 1000;
        if (between >= VOICE_GAP_MIN_SECONDS) gapSeconds += Math.round(between);
      }
    });

    // §4.5 (BC-7): store, then index, before anything else can happen to it.
    const filePath = voiceFilePath(session.id, VOICE_FILE_NAME);
    await d.storage.upload(filePath, voice.data, VOICE_FILE_MIME);
    await d.store.indexArtifact(session.id, `${CONSULT_VOICE_BUCKET}/${filePath}`, voice.data.length);

    // §4.7 (BC-8): 24 hours from the consult's end. If the consult is
    // still live, a provisional lock is set and corrected when it ends.
    const endedAt = session.actualEndedAt ? new Date(session.actualEndedAt) : now;
    const updated = await d.store.updateCapture(session.id, ['capturing'], {
      state: 'awaiting_choice',
      capture_ended_at: now.toISOString(),
      duration_seconds: Math.round(voice.durationMs / 1000),
      bytes: voice.data.length,
      has_gaps: gapSeconds > 0,
      gap_seconds: gapSeconds,
      choice_locks_at: new Date(endedAt.getTime() + VOICE_CHOICE_WINDOW_MS).toISOString(),
    });

    if (!updated) {
      // The patient withdrew while we joined. The file is indexed, so the
      // clean-up job finds and deletes it with the pieces.
      await d.store.writeLedger({ ...ledgerBase, status: 'completed', metadata: { by: actorRole, superseded: true } });
      const fresh = await d.store.getCapture(session.id);
      return { state: fresh?.state ?? null, durationSeconds: fresh?.duration_seconds ?? null };
    }

    // §4.6: the file is safe; remove the pieces.
    try {
      await d.storage.remove(pieces.map((p) => p.path));
    } catch {
      logger.warn({ correlationId, sessionId: session.id }, 'consult_voice_piece_cleanup_failed');
    }
    await d.store.writeLedger({
      ...ledgerBase,
      status: 'completed',
      metadata: {
        by: actorRole,
        pieces: pieces.length,
        stretches: voice.stretches.length,
        duration_seconds: updated.duration_seconds,
        gap_seconds: gapSeconds,
      },
    });
    logger.info(
      {
        correlationId,
        sessionId: session.id,
        pieces: pieces.length,
        stretches: voice.stretches.length,
        durationSeconds: updated.duration_seconds,
        gapSeconds,
      },
      'consult_voice_capture_finished',
    );
    return { state: updated.state, durationSeconds: updated.duration_seconds };
  } catch (err) {
    await d.store
      .writeLedger({ ...ledgerBase, status: 'failed', metadata: { by: actorRole, error: 'finish_failed' } })
      .catch(() => undefined);
    logger.error({ correlationId, sessionId: session.id }, 'consult_voice_capture_finish_failed');
    if (err instanceof ConflictError) throw err;
    // The record stays "capturing"; the finish job tries again.
    throw new InternalError('Could not finish saving the voice of this consult.');
  }
}

/**
 * §4.2: finish captures whose consult ended and nobody finished.
 * Called by the cron route. Safe to run concurrently.
 */
export async function runVoiceCaptureFinishJob(
  correlationId: string,
  deps: ConsultVoiceDeps = {},
): Promise<{ scanned: number; finished: number; failed: number }> {
  if (!isBrowserRecordingOn()) return { scanned: 0, finished: 0, failed: 0 };
  const d = resolve(deps);
  const cutoff = new Date(d.now().getTime() - VOICE_LATE_PIECE_GRACE_MS).toISOString();
  const sessionIds = await d.store.listUnfinished(cutoff, VOICE_FINISH_BATCH);
  let finished = 0;
  let failed = 0;
  for (const id of sessionIds) {
    const session = await d.store.getSession(id);
    if (!session) continue;
    try {
      await finishForSession(session, SYSTEM_ACTOR, 'system', correlationId, d);
      finished += 1;
    } catch {
      failed += 1;
    }
  }
  return { scanned: sessionIds.length, finished, failed };
}

// ---------------------------------------------------------------------------
// Doctor: keep or not (bvr-13)
// ---------------------------------------------------------------------------

/** States in which a voice file exists or is being captured, and the choice is still open. */
const CHOICE_OPEN_STATES: readonly ConsultVoiceCaptureState[] = ['capturing', 'awaiting_choice'];

/**
 * The doctor ticks or unticks "keep the voice recording" (BR-4).
 *
 *   - Only the consult's own doctor (another doctor's consult is a 404).
 *   - Only while a file exists or is being captured, and the patient's
 *     yes still stands. A tick from the end box lands while the capture
 *     is still open, before the file is joined, and still counts (§2.6).
 *   - Only until the lock: 24 hours after the consult ended (BC-8). The
 *     lock is enforced here and again in the database update, so a hidden
 *     control is never the only guard.
 *   - Every choice and every change writes the ledger with who, when, and
 *     from what to what (BR-10). A repeat of the current choice changes
 *     nothing and writes nothing.
 *   - The clean-up job locks with a conditional update on the tick, so a
 *     tick that lands before its lock wins over a run already in flight.
 *   - Works in every RECORDING_MODE (owner, 6 Dec 2026), like the clean-up
 *     job: a rollback to off or twilio must never delete a recording the
 *     doctor wanted to keep. Every other rule above still applies.
 */
export async function setKeepChoice(
  input: { sessionId: string; doctorId: string; keep: boolean; correlationId: string },
  deps: ConsultVoiceDeps = {},
): Promise<KeepChoiceView> {
  const d = resolve(deps);
  const session = await sessionForDoctor(input.sessionId, input.doctorId, d);
  const now = d.now();
  const row = await d.store.getCapture(session.id);
  assertChoiceOpen(row, session, now);
  const current = row as ConsultVoiceCaptureRow;

  // Repeats change nothing.
  if (current.choice_by !== null && current.keep === input.keep) return keepChoiceView(current, session, now);

  const nowIso = now.toISOString();
  const ledgerBase = {
    sessionId: session.id,
    action: current.choice_by === null ? ('voice_keep_choice_made' as const) : ('voice_keep_choice_changed' as const),
    actionBy: input.doctorId,
    actionByRole: 'doctor' as const,
    metadata: { from: current.keep, to: input.keep, capture_state: current.state },
    correlationId: input.correlationId,
  };
  await d.store.writeLedger({ ...ledgerBase, status: 'attempted' });

  const updated = await d.store.updateChoice(session.id, CHOICE_OPEN_STATES, current.keep, nowIso, {
    keep: input.keep,
    choice_by: input.doctorId,
    choice_at: nowIso,
  });

  if (!updated) {
    await d.store.writeLedger({ ...ledgerBase, status: 'failed', metadata: { ...ledgerBase.metadata, error: 'state_changed' } });
    const fresh = await d.store.getCapture(session.id);
    // Another window set the same choice first: nothing left to do.
    if (fresh && fresh.choice_by !== null && fresh.keep === input.keep && voiceKeepStatus(fresh, session.actualEndedAt, now) === 'open') {
      return keepChoiceView(fresh, session, now);
    }
    assertChoiceOpen(fresh, session, now);
    throw conflict('VOICE_KEEP_CHANGED', 'The choice was changed in another window. Reload to see it.');
  }

  await d.store.writeLedger({ ...ledgerBase, status: 'completed' });
  logger.info(
    { correlationId: input.correlationId, sessionId: session.id, action: ledgerBase.action, from: current.keep, to: input.keep },
    'consult_voice_keep_choice_set',
  );
  return keepChoiceView(updated, session, now);
}

function assertChoiceOpen(row: ConsultVoiceCaptureRow | null, session: VoiceSession, now: Date): void {
  switch (voiceKeepStatus(row, session.actualEndedAt, now)) {
    case 'open':
      return;
    case 'nothing_captured':
      throw conflict('VOICE_KEEP_NOTHING_SAVED', 'No voice was saved for this consult.');
    case 'patient_said_no':
    case 'patient_withdrew':
      throw conflict('VOICE_KEEP_NO_CONSENT', 'The patient said no. The voice of this consult is not kept.');
    case 'kept':
    case 'not_kept':
    default:
      throw conflict('VOICE_KEEP_LOCKED', 'The 24 hours to choose have passed. The choice can no longer change.');
  }
}

/**
 * BC-8: when the consult ends, set the lock to 24 hours after the end for
 * a capture the doctor finished while the consult was still live.
 * Best-effort; never throws.
 */
export async function onConsultEndedForVoice(
  sessionId: string,
  endedAt: Date,
  deps: ConsultVoiceDeps = {},
): Promise<void> {
  if (!isBrowserRecordingOn()) return;
  try {
    const d = resolve(deps);
    await d.store.updateCapture(sessionId, ['awaiting_choice'], {
      choice_locks_at: new Date(endedAt.getTime() + VOICE_CHOICE_WINDOW_MS).toISOString(),
    });
  } catch {
    logger.warn({ sessionId }, 'consult_voice_lock_time_update_failed');
  }
}
