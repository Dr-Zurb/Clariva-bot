/**
 * Recording Access Service (Plan 07 Â· Task 29 Â· Decision 4 + 10 LOCKED).
 *
 * Patient-self-serve replay of a consult's audio recording, with the
 * **three-door policy pipeline** doctored into every call: AuthZ â†’
 * support-escalation validation â†’ patient self-serve window â†’
 * revocation list â†’ artifact readiness â†’ audit write â†’ URL mint â†’
 * mutual notification â†’ return.
 *
 * **Stream-only (Decision 10 LOCKED).** This service produces a signed
 * URL that the frontend hands to an HTML5 `<audio>` element. The URL
 * carries a 15-min TTL; the frontend re-mints transparently on expiry.
 * Server-side watermark is documented out-of-scope; the audit row is
 * the real defense.
 *
 * **Audit ledger semantics.** Every `mintReplayUrl()` call writes
 * exactly ONE `recording_access_audit` row regardless of outcome â€”
 * granted AND denied. Regulatory doctrine treats "denied access
 * attempt" as first-class signal (a support-ticket search for "denied:
 * revoked" must surface every attempt). `getReplayAvailability()` is
 * the preflight-for-UI helper and is intentionally NOT audited (would
 * pollute the trail with "is the button enabled?" reads).
 *
 * **Pipeline order is security-critical.** AuthZ first so non-
 * participants don't leak information about which artifacts exist /
 * are revoked. Support-staff escalation validated before any window
 * check so a missing reason fails fast as `ValidationError` (which
 * never audits â€” bad input never audits). Window check before
 * revocation so a 91-day-old replay attempt cleanly surfaces the
 * "contact support" empty state without needing to fetch Twilio
 * metadata. Revocation before artifact-readiness so a revoked artifact
 * never burns a Twilio API call. Audit row written BEFORE the URL is
 * minted so a process crash mid-mint still leaves an audit footprint.
 *
 * **Mutual notification stub.** Plan 07 Task 30 ships the helpers that
 * fan out the "your doctor just replayed your consult" /
 * "your patient just replayed the recording" DMs. Until Task 30 lands,
 * this service logs at `info` so the wiring is exercised; Task 30
 * swaps `notifyReplayWatcher()` for the real fan-out. Notification
 * failures are non-fatal â€” a granted mint succeeds even if the DM
 * never arrives.
 *
 * **v1 scope: `artifactKind: 'audio'` only.** Plan 08 Task 41 extends
 * for `'video'` (with audio-first + SMS OTP + warning-modal friction
 * layered on top); Task 32's transcript export uses `'transcript'`. The
 * discriminated-union shape is intentional so adding a new kind is an
 * additive change inside `mintReplayUrl()` without rewriting callers.
 *
 * @see backend/migrations/065_recording_access_audit.sql
 * @see backend/src/services/twilio-compositions.ts (Twilio adapter this service composes)
 * @see backend/src/services/regulatory-retention-service.ts (TTL window resolver)
 * @see docs/Work/Daily-plans/April 2026/19-04-2026/Tasks/task-29-recording-replay-player-patient-self-serve.md
 */

import { getSupabaseAdminClient } from '../config/database';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { InternalError, NotFoundError, ValidationError } from '../utils/errors';
import { findSessionById } from './consultation-session-service';
import { notifyDoctorOfPatientReplay, notifyPatientOfDoctorReplay } from './notification-service';
import { ensureCompositionForSession } from './recording-compose-on-demand-service';
import { getRecordingArtifactsForSession } from './recording-track-service';
import {
  getVoiceReplayStore,
  voiceObjectPathFor,
  voiceSessionPrefix,
  type VoiceReplayArtifact,
  type VoiceReplaySource,
} from './consult-voice/replay-store';
import { isChoiceLockedAt } from './consult-voice/keep-status';
import { isPatientReplayWindowOpen, resolvePatientReplayWindow } from './recording-replay-window';
import {
  fetchCompositionMetadata,
  getComputedTwilioMediaUrl,
  mintCompositionSignedUrl,
} from './twilio-compositions';
import { isVideoOtpRequired } from './video-replay-otp-service';

// ============================================================================
// Public types
// ============================================================================

export type MintReplayErrorCode =
  | 'not_a_participant'
  | 'beyond_self_serve_window'
  | 'revoked'
  | 'artifact_not_ready'
  | 'artifact_not_found'
  | 'no_video_artifact'
  // browser-recording bvr-16: browser voice from our own storage.
  /** Not kept: the doctor did not tick it, or the patient withdrew. */
  | 'voice_not_kept'
  /** Patient only: the doctor's keep choice has not locked yet. */
  | 'voice_choice_open'
  /** Doctor only: the tick is off, but it can still be turned on until the lock. */
  | 'voice_keep_open'
  /** It was kept and has since been deleted (retention or erasure). */
  | 'voice_deleted';

/** Extra facts a refusal carries for the player. Ids and times only. */
export interface MintReplayErrorDetails {
  /** bvr-16 `voice_keep_open`: when the keep choice locks (ISO-8601). */
  locksAt?: string;
}

export class MintReplayError extends Error {
  constructor(
    public readonly code: MintReplayErrorCode,
    message: string,
    public readonly details?: MintReplayErrorDetails
  ) {
    super(message);
    this.name = 'MintReplayError';
  }
}

/**
 * Thrown from `mintReplayUrl({ artifactKind: 'video' })` when the
 * patient's 30-day OTP window has lapsed. Carries `lastVerifiedAt`
 * so the controller can surface "last verified N days ago" copy to
 * the patient's OTP prompt. Plan 08 · Task 44 · Decision 10 LOCKED.
 */
export class VideoOtpRequiredError extends Error {
  constructor(public readonly lastVerifiedAt: Date | null) {
    super('Video replay requires SMS OTP re-verification');
    this.name = 'VideoOtpRequiredError';
  }
}

/**
 * v1 ships `'audio'`. Plan 08 · Task 44 additively lights up
 * `'video'` for the doctor-escalated / patient-gated video replay
 * path (`access_type='full_video'` in the audit trail). Plan 07
 * Task 32 writes `'transcript'` via a different service
 * (`transcript-pdf-service`) â€” that kind is NOT minted through
 * `mintReplayUrl`.
 */
export type ReplayArtifactKind = 'audio' | 'video';

export type ReplayCallerRole = 'doctor' | 'patient' | 'support_staff';

export interface MintReplayInput {
  sessionId: string;
  artifactKind: ReplayArtifactKind;
  /**
   * rec-29: mint this composition. When omitted, the existing
   * single-artifact resolver (newest index / Path B / first completed
   * Twilio row) is used so older callers keep working.
   */
  compositionSid?: string;
  /** Caller's user id. Patient: real `consultation_sessions.patient_id`. */
  requestingUserId: string;
  requestingRole: ReplayCallerRole;
  /** Required when role='support_staff'; â‰¥10 chars; persisted in audit metadata. */
  escalationReason?: string;
  correlationId: string;
}

export interface MintReplayResult {
  signedUrl: string;
  expiresAt: Date;
  /** Twilio Composition SID; surfaced for client-side cache-busting. */
  artifactRef: string;
}

export interface ReplayCompositionSummary {
  compositionSid: string;
  startedAt: Date;
  durationSeconds: number | null;
}

/** Where the consult's audio lives. bvr-16. */
export type ReplaySource = 'twilio' | 'consult_voice';

/** Browser voice facts the player needs (bvr-16 §3.3). Ids and numbers only. */
export interface VoiceReplayInfo {
  durationSeconds: number | null;
  hasGaps: boolean;
  gapSeconds: number | null;
}

export interface ReplayAvailability {
  available: boolean;
  reason?: MintReplayErrorCode;
  /**
   * bvr-16: set to `'consult_voice'` when the consult's voice was
   * captured in the doctor's browser. Unset means the Twilio path.
   */
  source?: ReplaySource;
  /** bvr-16: set with `source: 'consult_voice'` when the file can be played. */
  voice?: VoiceReplayInfo;
  /** bvr-16: set with reason `voice_keep_open` — when the keep choice locks. */
  keepLocksAt?: Date;
  /** Set when available=true for patient callers. */
  selfServeExpiresAt?: Date;
  /**
   * Plan 08 · Task 44 · Decision 10 LOCKED. Derived as
   * `videoCompositions.length > 0`. Kept so post-call summary and
   * older clients still compile. The player must read the arrays.
   */
  hasVideo?: boolean;
  /** Completed audio legs, `startedAt` ascending. rec-29 / REC5-D4. */
  audioCompositions?: ReplayCompositionSummary[];
  /** Completed video legs, `startedAt` ascending. rec-29 / REC5-D4. */
  videoCompositions?: ReplayCompositionSummary[];
}

export interface ReplayAvailabilityInput {
  sessionId: string;
  requestingUserId: string;
  requestingRole: ReplayCallerRole;
}

// ============================================================================
// Constants
// ============================================================================

const SIGNED_URL_TTL_SEC = 15 * 60;
const SUPPORT_ESCALATION_REASON_MIN = 10;
const SUPPORT_ESCALATION_REASON_MAX = 500;

// ============================================================================
// Internal: shared session shape
// ============================================================================

/**
 * Shared session-context shape used by the internal policy pipeline.
 * Exported so adjacent artifact services (Task 32 transcript PDF) can
 * reuse `runPolicyChecks` without re-loading the same rows.
 */
export interface SessionContext {
  id: string;
  doctorId: string;
  patientId: string | null;
  actualEndedAt: Date | null;
  doctorCountry: string | null;
  doctorSpecialty: string | null;
}

async function loadSessionContext(sessionId: string): Promise<SessionContext> {
  const session = await findSessionById(sessionId);
  if (!session) {
    throw new NotFoundError('Consultation session not found');
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('recording-access-service: Supabase admin client unavailable');
  }

  // SessionRecord doesn't expose actual_ended_at â€” read it directly.
  const { data: sessionRow, error: sessionErr } = await admin
    .from('consultation_sessions')
    .select('actual_ended_at')
    .eq('id', sessionId)
    .maybeSingle();
  if (sessionErr) {
    throw new InternalError(
      `recording-access-service: session lookup failed (${sessionErr.message})`
    );
  }
  const actualEndedAtIso =
    (sessionRow as { actual_ended_at: string | null } | null)?.actual_ended_at ?? null;

  // Pull doctor (country, specialty) for the policy lookup. Best-effort:
  // a missing row falls back to the global ('*', '*') policy in
  // `regulatory-retention-service`.
  let doctorCountry: string | null = null;
  let doctorSpecialty: string | null = null;
  const { data: ds } = await admin
    .from('doctor_settings')
    .select('country, specialty')
    .eq('doctor_id', session.doctorId)
    .maybeSingle();
  if (ds) {
    const row = ds as { country: string | null; specialty: string | null };
    doctorCountry = row.country ?? null;
    doctorSpecialty = row.specialty ?? null;
  }

  return {
    id: session.id,
    doctorId: session.doctorId,
    patientId: session.patientId,
    actualEndedAt: actualEndedAtIso ? new Date(actualEndedAtIso) : null,
    doctorCountry,
    doctorSpecialty,
  };
}

// ============================================================================
// Internal: artifact resolution
// ============================================================================

/**
 * REC1-D5 — transitional Path B (`consultation_transcripts`) for audio
 * replay. Exists because historical voice sessions have a composition
 * SID on the transcript row and no `recording_artifact_index` row.
 *
 * Retirement condition (legible here on purpose): flip to `false` and
 * delete Path B only after production residue is **zero** ended
 * sessions with no index row. rec-34 (2026-08-22): residue is **not**
 * zero — rec-05 historical apply was 0 / 14 (`noCompositions`); live
 * post-hook count is unmeasured. Path B stays. Do not delete it in p1.
 */
export const TRANSCRIPT_AUDIO_FALLBACK_ENABLED = true;

interface ResolvedAudioArtifact {
  compositionSid: string;
  /** Source row hint for debugging — 'index' or 'transcript'. */
  source: 'index' | 'transcript';
}

/**
 * Resolve the audio Composition SID for a session. Prefers
 * `recording_artifact_index` (REC-D19). Path B
 * (`consultation_transcripts`) stays until rec-05 backfill + p5
 * retirement (REC1-D5 / `TRANSCRIPT_AUDIO_FALLBACK_ENABLED`).
 *
 * Returns `null` when no artifact reference exists for the session
 * (caller throws `MintReplayError('artifact_not_found')`).
 */
async function sessionHasRawAudioTrack(sessionId: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from('recording_artifact_index')
    .select('id')
    .eq('session_id', sessionId)
    .eq('artifact_kind', 'audio_track')
    .is('hard_deleted_at', null)
    .limit(1);
  if (error) {
    logger.warn(
      { sessionId, error: error.message },
      'recording-access-service: raw-track lookup failed',
    );
    return false;
  }
  return Array.isArray(data) && data.length > 0;
}

async function resolveAudioArtifact(sessionId: string): Promise<ResolvedAudioArtifact | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('recording-access-service: Supabase admin client unavailable');
  }

  // Path A: recording_artifact_index (canonical when populated).
  const { data: artifactRows, error: artifactErr } = await admin
    .from('recording_artifact_index')
    .select('storage_uri, hard_deleted_at, patient_self_serve_visible')
    .eq('session_id', sessionId)
    .eq('artifact_kind', 'audio_composition')
    .is('hard_deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(1);
  if (artifactErr) {
    logger.warn(
      { sessionId, error: artifactErr.message },
      'recording-access-service: index audio lookup failed (falling through to transcript)'
    );
  } else if (artifactRows && artifactRows.length > 0) {
    const row = artifactRows[0] as {
      storage_uri: string | null;
      hard_deleted_at: string | null;
      patient_self_serve_visible: boolean | null;
    };
    const sid = extractCompositionSid(row.storage_uri ?? '');
    if (sid) {
      return { compositionSid: sid, source: 'index' };
    }
  }

  // Path B: consultation_transcripts. Transitional — see
  // TRANSCRIPT_AUDIO_FALLBACK_ENABLED. The Composition SID lives on
  // `composition_sid` for any non-failed row.
  if (!TRANSCRIPT_AUDIO_FALLBACK_ENABLED) {
    return null;
  }

  const { data: transcriptRows, error: transcriptErr } = await admin
    .from('consultation_transcripts')
    .select('composition_sid, status, created_at')
    .eq('consultation_session_id', sessionId)
    .neq('status', 'failed')
    .order('created_at', { ascending: false })
    .limit(1);
  if (transcriptErr) {
    logger.warn(
      { sessionId, error: transcriptErr.message },
      'recording-access-service: transcript lookup failed (non-fatal)'
    );
  }
  if (transcriptRows && transcriptRows.length > 0) {
    const row = transcriptRows[0] as { composition_sid: string | null };
    const sid = (row.composition_sid ?? '').trim();
    if (sid && sid.startsWith('CJ')) {
      // Twilio Composition SIDs start with 'CJ'. Room SIDs ('RM…')
      // are placeholders the worker hasn't resolved yet — those don't
      // correspond to a real composition and we treat them as
      // "not yet ready".
      logger.info(
        { sessionId, compositionSid: sid, source: 'transcript' },
        'recording-access-service: audio resolved via transcript fallback (REC1-D5 — retire after rec-05 backfill)'
      );
      return { compositionSid: sid, source: 'transcript' };
    }
  }

  return null;
}

// ============================================================================
// Internal: video artifact resolution (Plan 08 · Task 44 · Decision 10 LOCKED)
// ============================================================================

interface ResolvedVideoArtifact {
  compositionSid: string;
  source: 'index' | 'twilio';
}

/**
 * Resolve the VIDEO Composition SID for a session. Prefers
 * `recording_artifact_index` (`video_composition`, `hard_deleted_at IS
 * NULL`, newest first). Rec-02 only registers Twilio-`completed`
 * compositions, so an index hit is already media-ready.
 *
 * When no usable index row exists, falls back to the live Twilio
 * Compositions API via `getRecordingArtifactsForSession` and keeps
 * the completed-only filter. A lookup failure still degrades to
 * `null` rather than throwing into the replay pipeline.
 */
async function resolveVideoArtifact(sessionId: string): Promise<ResolvedVideoArtifact | null> {
  try {
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { data: artifactRows, error: artifactErr } = await admin
        .from('recording_artifact_index')
        .select('storage_uri, hard_deleted_at')
        .eq('session_id', sessionId)
        .eq('artifact_kind', 'video_composition')
        .is('hard_deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(1);
      if (artifactErr) {
        logger.warn(
          { sessionId, error: artifactErr.message },
          'recording-access-service: index video lookup failed (falling through to Twilio)'
        );
      } else if (artifactRows && artifactRows.length > 0) {
        const row = artifactRows[0] as { storage_uri: string | null };
        const sid = extractCompositionSid(row.storage_uri ?? '');
        if (sid) {
          return { compositionSid: sid, source: 'index' };
        }
      }
    }

    const { videoCompositions } = await getRecordingArtifactsForSession({ sessionId });
    // Pick the most recent completed video composition. The tracker
    // returns them ordered from Twilio; we filter on status to
    // avoid handing back a SID whose media URL isn't ready yet.
    const completed = videoCompositions.find((c) => c.status === 'completed');
    if (!completed) return null;
    return { compositionSid: completed.compositionSid, source: 'twilio' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(
      { sessionId, error: message },
      'recording-access-service: video artifact lookup failed (treating as not found)'
    );
    return null;
  }
}

/**
 * `recording_artifact_index.storage_uri` is opaque per-bucket but for
 * the audio_composition kind the convention is to embed the
 * Composition SID as either the path tail or as `compositions/CJxxx`.
 * Try a couple of common shapes; otherwise returns the input
 * untouched if it already looks like a SID.
 */
function extractCompositionSid(storageUri: string): string | null {
  const trimmed = storageUri.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('CJ')) return trimmed;
  // /compositions/CJxxx... or /audio/CJxxx.mp4
  const match = /(CJ[a-zA-Z0-9]{10,})/.exec(trimmed);
  return match?.[1] ?? null;
}

function isCompositionSid(value: string): boolean {
  return /^CJ[A-Za-z0-9]{2,32}$/.test(value.trim());
}

function toCompositionSummary(ref: {
  compositionSid: string;
  startedAt: Date;
  durationSeconds: number | null;
}): ReplayCompositionSummary {
  return {
    compositionSid: ref.compositionSid,
    startedAt: ref.startedAt,
    durationSeconds: ref.durationSeconds,
  };
}

/**
 * Confirm a caller-supplied SID belongs to this session + kind.
 * Index first, then Path B (audio), then the cached Twilio list.
 * Never mints a SID from another session.
 */
async function resolveSpecifiedArtifact(
  sessionId: string,
  artifactKind: ReplayArtifactKind,
  compositionSid: string,
): Promise<ResolvedAudioArtifact | ResolvedVideoArtifact | null> {
  const sid = compositionSid.trim();
  if (!isCompositionSid(sid)) return null;

  const indexKind =
    artifactKind === 'video' ? 'video_composition' : 'audio_composition';
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data: artifactRows, error: artifactErr } = await admin
      .from('recording_artifact_index')
      .select('storage_uri, hard_deleted_at')
      .eq('session_id', sessionId)
      .eq('artifact_kind', indexKind)
      .is('hard_deleted_at', null);
    if (artifactErr) {
      logger.warn(
        { sessionId, compositionSid: sid, error: artifactErr.message },
        'recording-access-service: index membership lookup failed',
      );
    } else {
      for (const raw of artifactRows ?? []) {
        const row = raw as { storage_uri: string | null };
        if (extractCompositionSid(row.storage_uri ?? '') === sid) {
          return {
            compositionSid: sid,
            source: 'index',
          };
        }
      }
    }
  }

  if (artifactKind === 'audio' && TRANSCRIPT_AUDIO_FALLBACK_ENABLED) {
    const fallback = await resolveAudioArtifact(sessionId);
    if (fallback && fallback.compositionSid === sid) {
      return fallback;
    }
  }

  try {
    const listed = await getRecordingArtifactsForSession({ sessionId });
    const pool =
      artifactKind === 'video' ? listed.videoCompositions : listed.audioCompositions;
    const hit = pool.find((row) => row.compositionSid === sid);
    if (hit) {
      return { compositionSid: sid, source: 'twilio' };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(
      { sessionId, compositionSid: sid, error: message },
      'recording-access-service: Twilio membership lookup failed',
    );
  }

  return null;
}

// ============================================================================
// Internal: revocation list check
// ============================================================================

/**
 * Check the `signed_url_revocation` blocklist for any prefix that
 * matches the canonical media URL prefix of this composition.
 * Returns true when revoked.
 *
 * The list stores prefixes like `'recordings/patient_<uuid>/'` (Plan 02
 * Task 33 convention) â€” but this service operates over Twilio
 * Composition URLs (`https://video.twilio.com/v1/Compositions/<sid>/Media`).
 * To bridge: at revocation-write time the worker SHOULD also write a
 * Twilio-prefixed entry; until that's wired we check both shapes:
 *   1. Twilio-prefixed `https://video.twilio.com/v1/Compositions/<sid>`
 *   2. Generic prefixes (substring match against the SID).
 */
/**
 * Exported for Task 32 transcript PDF service: the revocation list is
 * session-keyed in addition to URL-prefix-keyed, so a transcript export
 * must honor the same blocklist even though it's not a Twilio
 * composition URL. Callers can pass an empty `compositionSid` when
 * only the session-scoped shape matters.
 */
export async function isSessionOrCompositionRevoked(
  sessionId: string,
  compositionSid: string
): Promise<boolean> {
  return isRevoked(sessionId, compositionSid);
}

async function isRevoked(sessionId: string, compositionSid: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('recording-access-service: Supabase admin client unavailable');
  }

  const compositionUrl = getComputedTwilioMediaUrl(compositionSid);

  // Pull a small slice of the blocklist (prefixes only) and check
  // membership in application code. The list is small in practice
  // (one row per deleted patient + one per support-revoke). If it
  // grows beyond a few thousand entries, swap to a SQL prefix match
  // via `LIKE url_prefix || '%'`.
  const { data, error } = await admin
    .from('signed_url_revocation')
    .select('url_prefix')
    .order('revoked_at', { ascending: false })
    .limit(1000);
  if (error) {
    logger.warn(
      { sessionId, error: error.message },
      'recording-access-service: revocation lookup failed; treating as revoked (fail-closed)'
    );
    return true;
  }
  const rows = (data ?? []) as { url_prefix: string }[];
  for (const row of rows) {
    const prefix = (row.url_prefix ?? '').trim();
    if (!prefix) continue;
    if (
      compositionUrl.startsWith(prefix) ||
      compositionSid.startsWith(prefix) ||
      prefix.includes(compositionSid)
    ) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// Internal: audit row write
// ============================================================================

interface AuditMetadata {
  outcome: 'granted' | 'denied';
  deny_reason?: MintReplayErrorCode;
  escalation_reason?: string;
  ttl_seconds?: number;
  twilio_status?: string;
  url_prefix?: string;
  policy_id?: string;
  self_serve_window_ends_at?: string;
  /** bvr-16: set on browser voice rows only; Twilio rows are unchanged. */
  artifact_source?: 'consult_voice';
  /** bvr-16: the capture record's state at the time of the request. */
  voice_state?: string;
}

/**
 * Per Migration 069 the column is an ENUM (`recording_access_type`)
 * with values `'audio_only'` + `'full_video'`. `'audio_only'` is the
 * default for the audio branch + every denial row; the video branch
 * writes `'full_video'` to draw a clean line in the audit trail.
 */
type RecordingAccessType = 'audio_only' | 'full_video';

interface AuditRow {
  session_id: string;
  artifact_ref: string;
  artifact_kind: 'audio' | 'video';
  access_type?: RecordingAccessType;
  accessed_by: string;
  accessed_by_role: ReplayCallerRole;
  metadata: AuditMetadata;
  correlation_id: string | null;
}

async function writeAuditRow(row: AuditRow): Promise<string> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError(
      'recording-access-service: Supabase admin client unavailable â€” cannot write audit'
    );
  }
  const { data, error } = await admin
    .from('recording_access_audit')
    .insert(row as unknown as Record<string, unknown>)
    .select('id')
    .single();
  if (error || !data) {
    throw new InternalError(
      `recording-access-service: audit insert failed (${error?.message ?? 'no row returned'})`
    );
  }
  return (data as { id: string }).id;
}

// ============================================================================
// Internal: mutual-replay notification dispatch (Task 30)
// ============================================================================

interface NotifyReplayInput {
  sessionId: string;
  callerRole: ReplayCallerRole;
  callerUserId: string;
  artifactKind: ReplayArtifactKind;
  recordingAccessAuditId: string;
  escalationReason?: string;
  correlationId: string;
}

/**
 * Fire the Task 30 mutual-replay notification helpers based on caller
 * role. Decision 4 LOCKED routing:
 *
 *   - `'doctor'`         → notify the patient via IG-DM + SMS.
 *   - `'patient'`        → notify the doctor via dashboard event.
 *   - `'support_staff'`  → notify the doctor via dashboard event AND
 *                          the patient via IG-DM + SMS with support-staff
 *                          copy (rec-30 / REC-D24). escalationReason is
 *                          not forwarded to the patient.
 *
 * Both helpers are fire-and-forget â€” exceptions are logged but never
 * propagate (notification failures must not undo a granted mint).
 *
 * The input carries `recordingAccessAuditId` so the helpers can dedupe
 * against the persisted audit row id; retries from a Twilio 5xx don't
 * double-fire.
 */
async function notifyReplayWatcher(input: NotifyReplayInput): Promise<void> {
  try {
    // Plan 08 Task 44 lights up `'video'` here alongside audio. Both
    // map cleanly onto the `artifactType` parameter the Task 30
    // helpers accept. Transcript PDFs still flow through a different
    // path (Task 32) so they don't reach this function.
    if (input.artifactKind !== 'audio' && input.artifactKind !== 'video') {
      logger.warn(
        {
          correlationId: input.correlationId,
          sessionId: input.sessionId,
          artifactKind: input.artifactKind,
        },
        'recording-access-service: replay notification skipped (unsupported artifactKind)'
      );
      return;
    }

    const artifactType: 'audio' | 'video' = input.artifactKind;

    if (input.callerRole === 'doctor') {
      const result = await notifyPatientOfDoctorReplay({
        sessionId: input.sessionId,
        artifactType,
        recordingAccessAuditId: input.recordingAccessAuditId,
        correlationId: input.correlationId,
      });
      logger.info(
        {
          correlationId: input.correlationId,
          sessionId: input.sessionId,
          callerRole: input.callerRole,
          artifactType,
          result:
            'skipped' in result
              ? { skipped: true, reason: result.reason }
              : { anySent: result.anySent },
        },
        'recording-access-service: notifyPatientOfDoctorReplay dispatched'
      );
      return;
    }

    if (input.callerRole === 'patient') {
      const result = await notifyDoctorOfPatientReplay({
        sessionId: input.sessionId,
        artifactType,
        recordingAccessAuditId: input.recordingAccessAuditId,
        accessedByRole: input.callerRole,
        accessedByUserId: input.callerUserId,
        correlationId: input.correlationId,
      });
      logger.info(
        {
          correlationId: input.correlationId,
          sessionId: input.sessionId,
          callerRole: input.callerRole,
          artifactType,
          result,
        },
        'recording-access-service: notifyDoctorOfPatientReplay dispatched'
      );
      return;
    }

    if (input.callerRole === 'support_staff') {
      const doctorResult = await notifyDoctorOfPatientReplay({
        sessionId: input.sessionId,
        artifactType,
        recordingAccessAuditId: input.recordingAccessAuditId,
        accessedByRole: 'support_staff',
        accessedByUserId: input.callerUserId,
        ...(input.escalationReason ? { escalationReason: input.escalationReason } : {}),
        correlationId: input.correlationId,
      });
      const patientResult = await notifyPatientOfDoctorReplay({
        sessionId: input.sessionId,
        artifactType,
        recordingAccessAuditId: input.recordingAccessAuditId,
        accessedByRole: 'support_staff',
        correlationId: input.correlationId,
      });
      logger.info(
        {
          correlationId: input.correlationId,
          sessionId: input.sessionId,
          callerRole: input.callerRole,
          artifactType,
          doctorResult,
          patientResult:
            'skipped' in patientResult
              ? { skipped: true, reason: patientResult.reason }
              : { anySent: patientResult.anySent },
        },
        'recording-access-service: support-staff replay notified doctor and patient'
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(
      { correlationId: input.correlationId, error: message },
      'recording-access-service: replay notification threw (ignored â€” non-fatal)'
    );
  }
}

// ============================================================================
// Internal: pipeline check stages (shared by mint + availability)
// ============================================================================

export interface PipelineCheckOutput {
  session: SessionContext;
  policyId?: string;
  selfServeWindowEndsAt?: Date;
}

/**
 * Stages 1â€“3: AuthZ â†’ support-escalation â†’ patient-window. These are
 * the cheap, no-Twilio stages â€” both `mintReplayUrl` and
 * `getReplayAvailability` run them.
 *
 * Throws `ValidationError` for support-escalation bad-input (never
 * audited). Throws `MintReplayError` for the policy denials. Returns
 * the loaded session + window timestamps on pass.
 *
 * Exported for Task 32 (`transcript-pdf-service`) which reuses the same
 * three checks with an additional session-ended gate layered on top.
 * Do NOT add artifact-kind-specific branching inside; that belongs in
 * the caller.
 */
export async function runReplayPolicyChecks(input: {
  sessionId: string;
  requestingUserId: string;
  requestingRole: ReplayCallerRole;
  escalationReason?: string;
}): Promise<PipelineCheckOutput> {
  // Stage 1 â€” AuthZ.
  const session = await loadSessionContext(input.sessionId);
  const isParticipant =
    (input.requestingRole === 'doctor' && input.requestingUserId === session.doctorId) ||
    (input.requestingRole === 'patient' &&
      session.patientId !== null &&
      input.requestingUserId === session.patientId) ||
    input.requestingRole === 'support_staff';
  if (!isParticipant) {
    throw new MintReplayError(
      'not_a_participant',
      'Caller is not a participant of this consultation'
    );
  }

  // Stage 2 â€” Support-staff escalation reason.
  if (input.requestingRole === 'support_staff') {
    const reason = (input.escalationReason ?? '').trim();
    if (reason.length < SUPPORT_ESCALATION_REASON_MIN) {
      throw new ValidationError(
        `Support-staff replay requires escalationReason â‰¥ ${SUPPORT_ESCALATION_REASON_MIN} chars`
      );
    }
    if (reason.length > SUPPORT_ESCALATION_REASON_MAX) {
      throw new ValidationError(
        `Support-staff escalationReason must be â‰¤ ${SUPPORT_ESCALATION_REASON_MAX} chars`
      );
    }
  }

  // Stage 3 â€” Patient window check. Doctors and support-staff bypass.
  let policyId: string | undefined;
  let selfServeWindowEndsAt: Date | undefined;
  if (input.requestingRole === 'patient') {
    if (!session.actualEndedAt) {
      // The consult never ended â€” there's nothing to replay yet. Treat
      // as not-ready rather than not-in-window.
      throw new MintReplayError(
        'artifact_not_ready',
        'Consultation has not ended; no recording available yet'
      );
    }
    // One source of truth for the window (bvr-16 / bvr-18 §4.1).
    const window = await resolvePatientReplayWindow({
      consultEndedAt: session.actualEndedAt,
      doctorCountry: session.doctorCountry,
      doctorSpecialty: session.doctorSpecialty,
    });
    policyId = window.policyId;
    selfServeWindowEndsAt = window.endsAt;
    if (!isPatientReplayWindowOpen(window)) {
      throw new MintReplayError(
        'beyond_self_serve_window',
        'Patient self-serve replay window has expired; contact support to request access'
      );
    }
  }

  return { session, policyId, selfServeWindowEndsAt };
}

// ============================================================================
// Public: mintReplayUrl
// ============================================================================

export async function mintReplayUrl(input: MintReplayInput): Promise<MintReplayResult> {
  const sessionId = input.sessionId?.trim();
  const requestingUserId = input.requestingUserId?.trim();
  const correlationId = input.correlationId?.trim() || 'unknown';
  const escalationReason = (input.escalationReason ?? '').trim() || undefined;

  if (!sessionId) {
    throw new ValidationError('sessionId is required');
  }
  if (!requestingUserId) {
    throw new ValidationError('requestingUserId is required');
  }
  if (input.artifactKind !== 'audio' && input.artifactKind !== 'video') {
    throw new ValidationError(
      `artifactKind '${input.artifactKind}' is not supported (expected 'audio' or 'video')`
    );
  }
  const artifactKind: 'audio' | 'video' = input.artifactKind;
  const requestedSid = input.compositionSid?.trim();
  if (requestedSid && !isCompositionSid(requestedSid)) {
    throw new ValidationError('compositionSid is not a valid Composition SID');
  }

  // Stages 1â€“3 (cheap; no Twilio). Errors here are routed through the
  // shared denial-write helper EXCEPT ValidationError (bad input never
  // audits).
  let policyOutput: PipelineCheckOutput;
  try {
    policyOutput = await runReplayPolicyChecks({
      sessionId,
      requestingUserId,
      requestingRole: input.requestingRole,
      escalationReason,
    });
  } catch (err) {
    if (err instanceof MintReplayError) {
      // bvr-16 §3.2: browser voice has no "being prepared" state. A
      // patient asking before the consult ended is told the choice is
      // still open instead.
      const voiceRemap = await remapPolicyDenialForVoice(sessionId, err);
      await writeDenialAudit({
        sessionId,
        artifactRef: '',
        accessedBy: requestingUserId,
        accessedByRole: input.requestingRole,
        denyReason: voiceRemap.error.code,
        escalationReason,
        correlationId,
        artifactKind,
        ...(voiceRemap.voice ? { artifactSource: 'consult_voice' as const } : {}),
      });
      throw voiceRemap.error;
    }
    throw err;
  }

  const { policyId, selfServeWindowEndsAt } = policyOutput;

  // bvr-16: a consult with a capture record is browser voice. Its file is
  // in our storage and is answered from there only — the Twilio steps
  // below (video code, compose on demand, Twilio readiness) never run.
  // Same checks, same audit, same notices (BP-1).
  const voiceSource = await getVoiceReplayStore().loadSource(sessionId);
  if (voiceSource) {
    return mintVoiceReplayUrl({
      sessionId,
      artifactKind,
      requestedSid,
      requestingUserId,
      requestingRole: input.requestingRole,
      escalationReason,
      correlationId,
      session: policyOutput.session,
      policyId,
      selfServeWindowEndsAt,
      source: voiceSource,
    });
  }

  // Stage 3.5 â€” video OTP gate (Plan 08 Task 44 Decision 10 LOCKED).
  //
  // Patients replaying video must either already be within a 30-day
  // skip window (row in `video_otp_window` dated within 30 days) OR
  // have just re-verified via SMS OTP (the controller calls
  // `verifyVideoReplayOtp` before this and the UPSERT into
  // `video_otp_window` lands inside that call).
  //
  // Doctors + support staff are NOT subject to the patient OTP: the
  // friction protects the patient's self-serve replay path specifically.
  //
  // We gate AFTER policy checks so non-participants still hit
  // `not_a_participant` first (no point prompting OTP for someone
  // who can't access the session at all), but BEFORE any Twilio
  // traffic so the UI can render the OTP modal without us having
  // paid the compositions lookup.
  if (artifactKind === 'video' && input.requestingRole === 'patient') {
    const patientIdForWindow = policyOutput.session.patientId ?? requestingUserId;
    const otpState = await isVideoOtpRequired({ patientId: patientIdForWindow });
    if (otpState.required) {
      logger.info(
        {
          correlationId,
          sessionId,
          patientId: patientIdForWindow,
          lastVerifiedAt: otpState.lastVerifiedAt?.toISOString() ?? null,
        },
        'recording-access-service: video replay blocked â€” SMS OTP required'
      );
      // Intentionally NOT auditing this branch. The OTP prompt is
      // a UX gate, not an access denial: until the patient either
      // verifies or aborts, no access decision has been made. A
      // successful OTP → subsequent mintReplayUrl call will write
      // the `access_type='full_video'` granted row; an abandoned
      // OTP flow doesn't need a "denied because we asked for OTP"
      // audit row cluttering the trail.
      throw new VideoOtpRequiredError(otpState.lastVerifiedAt);
    }
  }

  // Stages 4â€“5 â€” revocation + artifact readiness.
  let artifact = requestedSid
    ? await resolveSpecifiedArtifact(sessionId, artifactKind, requestedSid)
    : artifactKind === 'video'
      ? await resolveVideoArtifact(sessionId)
      : await resolveAudioArtifact(sessionId);
  if (!artifact) {
    // Cost-cut step 7: with the Composition Hook off, a session can have
    // raw tracks and no composition. Compose now, tell the caller to come
    // back, and let the existing composition-status webhook register the
    // result — the retry then resolves through the normal index path.
    const composed = await ensureCompositionForSession({
      sessionId,
      artifactKind,
      correlationId,
    }).catch((err: unknown) => {
      logger.warn(
        {
          correlationId,
          sessionId,
          error: err instanceof Error ? err.message : String(err),
        },
        'recording-access-service: on-demand compose failed — falling back to not-found',
      );
      return { state: 'unavailable' as const, reason: 'disabled' as const };
    });

    if (composed.state === 'pending') {
      await writeDenialAudit({
        sessionId,
        artifactRef: composed.compositionSid,
        accessedBy: requestingUserId,
        accessedByRole: input.requestingRole,
        denyReason: 'artifact_not_ready',
        escalationReason,
        correlationId,
        artifactKind,
      });
      throw new MintReplayError(
        'artifact_not_ready',
        'This recording is being prepared. Try again in a minute.'
      );
    }

    // Twilio has a finished composition the index never learned about —
    // a dropped status webhook. Self-heal rather than 404.
    if (composed.state === 'ready') {
      artifact = { compositionSid: composed.compositionSid, source: 'index' };
    }
  }

  if (!artifact) {
    const missingCode: MintReplayErrorCode =
      artifactKind === 'video' ? 'no_video_artifact' : 'artifact_not_found';
    await writeDenialAudit({
      sessionId,
      artifactRef: '',
      accessedBy: requestingUserId,
      accessedByRole: input.requestingRole,
      denyReason: missingCode,
      escalationReason,
      correlationId,
      artifactKind,
    });
    throw new MintReplayError(
      missingCode,
      artifactKind === 'video'
        ? 'No video recording exists for this consultation'
        : 'No audio recording exists for this consultation'
    );
  }

  const revoked = await isRevoked(sessionId, artifact.compositionSid);
  if (revoked) {
    await writeDenialAudit({
      sessionId,
      artifactRef: artifact.compositionSid,
      accessedBy: requestingUserId,
      accessedByRole: input.requestingRole,
      denyReason: 'revoked',
      escalationReason,
      correlationId,
      artifactKind,
    });
    throw new MintReplayError(
      'revoked',
      'This recording has been revoked and is no longer accessible'
    );
  }

  let metadata: Awaited<ReturnType<typeof fetchCompositionMetadata>>;
  try {
    metadata = await fetchCompositionMetadata(artifact.compositionSid);
  } catch (err) {
    if (err instanceof NotFoundError) {
      await writeDenialAudit({
        sessionId,
        artifactRef: artifact.compositionSid,
        accessedBy: requestingUserId,
        accessedByRole: input.requestingRole,
        denyReason: 'artifact_not_found',
        escalationReason,
        correlationId,
        artifactKind,
      });
      throw new MintReplayError(
        'artifact_not_found',
        `${artifactKind === 'video' ? 'Video' : 'Audio'} recording artifact not found at provider`
      );
    }
    throw err;
  }
  if (metadata.status === 'deleted') {
    await writeDenialAudit({
      sessionId,
      artifactRef: artifact.compositionSid,
      accessedBy: requestingUserId,
      accessedByRole: input.requestingRole,
      denyReason: 'artifact_not_found',
      escalationReason,
      correlationId,
      twilioStatus: metadata.status,
      artifactKind,
    });
    throw new MintReplayError(
      'artifact_not_found',
      'This recording has been deleted at the provider',
    );
  }
  if (metadata.status !== 'completed') {
    await writeDenialAudit({
      sessionId,
      artifactRef: artifact.compositionSid,
      accessedBy: requestingUserId,
      accessedByRole: input.requestingRole,
      denyReason: 'artifact_not_ready',
      escalationReason,
      correlationId,
      twilioStatus: metadata.status,
      artifactKind,
    });
    throw new MintReplayError(
      'artifact_not_ready',
      `Recording is still ${metadata.status}; please retry shortly`
    );
  }

  // Stage 6 â€” write granted audit BEFORE the URL mint (so a process
  // crash mid-mint still leaves a footprint).
  const grantedMetadata: AuditMetadata = {
    outcome: 'granted',
    ttl_seconds: SIGNED_URL_TTL_SEC,
    twilio_status: metadata.status,
    url_prefix: metadata.mediaUrlPrefix,
  };
  if (escalationReason) {
    grantedMetadata.escalation_reason = escalationReason;
  }
  if (policyId) {
    grantedMetadata.policy_id = policyId;
  }
  if (selfServeWindowEndsAt) {
    grantedMetadata.self_serve_window_ends_at = selfServeWindowEndsAt.toISOString();
  }
  const recordingAccessAuditId = await writeAuditRow({
    session_id: sessionId,
    artifact_ref: artifact.compositionSid,
    artifact_kind: artifactKind,
    access_type: artifactKind === 'video' ? 'full_video' : 'audio_only',
    accessed_by: requestingUserId,
    accessed_by_role: input.requestingRole,
    metadata: grantedMetadata,
    correlation_id: correlationId,
  });

  // Stage 7 â€” mint.
  const minted = await mintCompositionSignedUrl({
    compositionSid: artifact.compositionSid,
    ttlSec: SIGNED_URL_TTL_SEC,
  });

  // Stage 8 â€” fire mutual notification (fire-and-forget; never throws).
  // The `void Promise.resolve().then(...)` wrapper ensures a hanging
  // helper (slow IG-DM API, slow dashboard insert) doesn't delay the
  // mint response â€” the helpers are observer-pattern writes on top of
  // an already-written audit row.
  void Promise.resolve().then(() =>
    notifyReplayWatcher({
      sessionId,
      callerRole: input.requestingRole,
      callerUserId: requestingUserId,
      artifactKind: input.artifactKind,
      recordingAccessAuditId,
      ...(escalationReason ? { escalationReason } : {}),
      correlationId,
    })
  );

  // Stage 9 â€” return.
  logger.info(
    {
      correlationId,
      sessionId,
      compositionSid: artifact.compositionSid,
      requestingRole: input.requestingRole,
      ttlSec: SIGNED_URL_TTL_SEC,
      artifactSource: artifact.source,
    },
    'recording-access-service: replay URL minted'
  );

  return {
    signedUrl: minted.signedUrl,
    expiresAt: minted.expiresAt,
    artifactRef: artifact.compositionSid,
  };
}

interface DenialAuditInput {
  sessionId: string;
  artifactRef: string;
  accessedBy: string;
  accessedByRole: ReplayCallerRole;
  denyReason: MintReplayErrorCode;
  escalationReason?: string;
  correlationId: string;
  twilioStatus?: string;
  /**
   * Artifact being denied. Defaults to `'audio'` to preserve the
   * existing caller contract; Plan 08 Task 44's video branch passes
   * `'video'` so denial rows line up with the granted-row's
   * `access_type='full_video'`.
   */
  artifactKind?: 'audio' | 'video';
  /** bvr-16: browser voice denials carry the source and capture state. */
  artifactSource?: 'consult_voice';
  voiceState?: string;
}

async function writeDenialAudit(input: DenialAuditInput): Promise<void> {
  try {
    const meta: AuditMetadata = {
      outcome: 'denied',
      deny_reason: input.denyReason,
    };
    if (input.escalationReason) {
      meta.escalation_reason = input.escalationReason;
    }
    if (input.twilioStatus) {
      meta.twilio_status = input.twilioStatus;
    }
    if (input.artifactSource) {
      meta.artifact_source = input.artifactSource;
    }
    if (input.voiceState) {
      meta.voice_state = input.voiceState;
    }
    const kind = input.artifactKind ?? 'audio';
    await writeAuditRow({
      session_id: input.sessionId,
      artifact_ref: input.artifactRef,
      artifact_kind: kind,
      access_type: kind === 'video' ? 'full_video' : 'audio_only',
      accessed_by: input.accessedBy,
      accessed_by_role: input.accessedByRole,
      metadata: meta,
      correlation_id: input.correlationId,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(
      {
        correlationId: input.correlationId,
        sessionId: input.sessionId,
        denyReason: input.denyReason,
        error: message,
      },
      'recording-access-service: denial audit write FAILED â€” original denial still propagates'
    );
    // Swallow â€” the original denial is the meaningful signal to the
    // caller. Losing the audit row is bad but not as bad as masking
    // the denial behind a cascade-write failure.
  }
}

// ============================================================================
// Public: getReplayAvailability (no audit; preflight for UI)
// ============================================================================

export async function getReplayAvailability(
  input: ReplayAvailabilityInput
): Promise<ReplayAvailability> {
  const sessionId = input.sessionId?.trim();
  const requestingUserId = input.requestingUserId?.trim();
  if (!sessionId) {
    throw new ValidationError('sessionId is required');
  }
  if (!requestingUserId) {
    throw new ValidationError('requestingUserId is required');
  }

  let policyOutput: PipelineCheckOutput;
  try {
    policyOutput = await runReplayPolicyChecks({
      sessionId,
      requestingUserId,
      requestingRole: input.requestingRole,
      // Availability never validates support-escalation reason â€” the
      // UI calls this to decide whether to show the player; the actual
      // mint will validate. Pass a placeholder so support-staff
      // availability doesn't 400 on the preflight.
      escalationReason: input.requestingRole === 'support_staff' ? 'preflight' : undefined,
    });
  } catch (err) {
    if (err instanceof MintReplayError) {
      const voiceRemap = await remapPolicyDenialForVoice(sessionId, err);
      return voiceRemap.voice
        ? { available: false, reason: voiceRemap.error.code, source: 'consult_voice' }
        : { available: false, reason: err.code };
    }
    throw err;
  }

  // bvr-16: browser voice answers from our storage, truthfully (§3.3).
  const voiceSource = await getVoiceReplayStore().loadSource(sessionId);
  if (voiceSource) {
    return voiceReplayAvailability({
      sessionId,
      requestingRole: input.requestingRole,
      session: policyOutput.session,
      selfServeWindowEndsAt: policyOutput.selfServeWindowEndsAt,
      source: voiceSource,
    });
  }

  const artifact = await resolveAudioArtifact(sessionId);
  if (!artifact) {
    // Hook-off consults have raw audio tracks and no composition until
    // someone presses play. That is "not ready", not "never recorded".
    // Availability stays read-only — the mint path is what starts compose.
    if (
      env.RECORDING_COMPOSE_ON_DEMAND &&
      (await sessionHasRawAudioTrack(sessionId))
    ) {
      return { available: false, reason: 'artifact_not_ready' };
    }
    return { available: false, reason: 'artifact_not_found' };
  }

  const revoked = await isRevoked(sessionId, artifact.compositionSid);
  if (revoked) {
    return { available: false, reason: 'revoked' };
  }

  let metadata: Awaited<ReturnType<typeof fetchCompositionMetadata>>;
  try {
    metadata = await fetchCompositionMetadata(artifact.compositionSid);
  } catch (err) {
    if (err instanceof NotFoundError) {
      return { available: false, reason: 'artifact_not_found' };
    }
    throw err;
  }
  if (metadata.status !== 'completed') {
    return { available: false, reason: 'artifact_not_ready' };
  }

  const result: ReplayAvailability = { available: true };
  if (input.requestingRole === 'patient' && policyOutput.selfServeWindowEndsAt) {
    result.selfServeExpiresAt = policyOutput.selfServeWindowEndsAt;
  }

  // rec-29: report every completed leg. One getRecordingArtifactsForSession
  // call (60 s cache). Listing failure never flips available=false —
  // we synthesize the resolved audio SID so older single-artifact tests
  // and Path B sessions still preflight.
  let audioCompositions: ReplayCompositionSummary[] = [];
  let videoCompositions: ReplayCompositionSummary[] = [];
  try {
    const listed = await getRecordingArtifactsForSession({ sessionId });
    audioCompositions = listed.audioCompositions
      .filter((row) => row.status === 'completed')
      .map(toCompositionSummary);
    videoCompositions = listed.videoCompositions
      .filter((row) => row.status === 'completed')
      .map(toCompositionSummary);
  } catch (err) {
    logger.warn(
      { sessionId, error: err instanceof Error ? err.message : String(err) },
      'recording-access-service: composition list failed in availability preflight',
    );
  }
  if (
    audioCompositions.length === 0 ||
    !audioCompositions.some((row) => row.compositionSid === artifact.compositionSid)
  ) {
    audioCompositions = [
      toCompositionSummary({
        compositionSid: artifact.compositionSid,
        startedAt: policyOutput.session.actualEndedAt ?? new Date(0),
        durationSeconds: metadata.durationSec ?? null,
      }),
      ...audioCompositions.filter((row) => row.compositionSid !== artifact.compositionSid),
    ];
  }
  result.audioCompositions = audioCompositions;
  result.videoCompositions = videoCompositions;
  result.hasVideo = videoCompositions.length > 0;

  return result;
}

// ============================================================================
// Browser voice from our own storage (browser-recording bvr-16)
// ============================================================================
//
// A consult whose voice was captured in the doctor's browser has a row in
// `consult_voice_captures` and its file in the private `consult-voice`
// bucket. It runs through the same pipeline as Twilio audio — authZ, the
// patient's window, revocation, readiness, audit before link, link,
// notice — with our storage as the source. The Twilio-only steps (video
// code, compose on demand, Twilio readiness) do not apply: there is no
// saved video (BR-1) and the file is ready or it does not exist.

const VOICE_MESSAGES = {
  not_a_participant: 'Only the doctor and the patient of this consultation can play its recording',
  no_video_artifact: 'No video is saved for this consultation',
  artifact_not_found: 'No voice recording exists for this consultation',
  voice_not_kept: 'The voice recording of this consultation was not kept',
  voice_choice_open: 'The voice recording is not available to play yet',
  voice_keep_open: 'The voice recording is not kept yet; the keep tick can be turned on until the choice locks',
  voice_deleted: 'The voice recording of this consultation has been deleted',
  revoked: 'This recording has been revoked and is no longer accessible',
} as const;

/** Account-deletion revocation prefix convention (account-deletion-worker, 054). */
function patientRevocationPrefix(patientId: string): string {
  return `recordings/patient_${patientId}/`;
}

export type VoiceReplayDecision =
  | { ok: true; artifact: VoiceReplayArtifact; objectPath: string }
  /** `locksAt` is set with `voice_keep_open` only. */
  | { ok: false; code: MintReplayErrorCode; artifactRef: string; locksAt?: string };

/**
 * Who may play browser voice (bvr-16 §1). Runs after authZ and the
 * patient's window have passed.
 *
 *   doctor   the recording is kept; or, before the clean-up job locks the
 *            choice, the doctor's tick is on (BP-2). With the tick off
 *            before the lock time the doctor is told the choice is still
 *            open (`voice_keep_open`, with `locksAt`), not "not kept".
 *   patient  the recording is kept: the choice has locked with the tick
 *            on (BP-3). Before that the patient is told it is not
 *            available yet, without learning how the tick stands.
 *   others   never
 *
 * Not kept, withdrawn, deleted, never captured: nobody (§1.3). A capture
 * whose index entry is gone, or names any path other than this consult's
 * voice file, is refused.
 */
export function decideVoiceReplay(
  source: VoiceReplaySource,
  role: ReplayCallerRole,
  sessionId: string,
  now: Date = new Date(),
): VoiceReplayDecision {
  const deny = (code: MintReplayErrorCode): VoiceReplayDecision => ({ ok: false, code, artifactRef: '' });
  if (role !== 'doctor' && role !== 'patient') return deny('not_a_participant');

  const { capture } = source;
  switch (capture.state) {
    case 'kept':
      break;
    case 'awaiting_choice':
      if (role === 'patient') return deny('voice_choice_open');
      if (capture.patient_answer !== 'yes') return deny('voice_not_kept');
      if (!capture.keep) {
        // Same lock rule as the keep tick (bvr-13): before the lock the
        // doctor can still tick it, so this is not "not kept" yet.
        const locksAt = capture.choice_locks_at;
        if (locksAt && !isChoiceLockedAt(locksAt, now)) {
          return { ok: false, code: 'voice_keep_open', artifactRef: '', locksAt };
        }
        return deny('voice_not_kept');
      }
      break;
    case 'capturing':
      // The consult's file is not joined yet. The patient cannot have a
      // locked choice; the doctor has nothing to play (§3.2).
      return deny(role === 'patient' ? 'voice_choice_open' : 'artifact_not_found');
    case 'pending_deletion':
      return deny('voice_not_kept');
    case 'deleted':
      return deny(
        capture.deleted_reason === 'not_kept' || capture.deleted_reason === 'patient_withdrew'
          ? 'voice_not_kept'
          : 'voice_deleted',
      );
    case 'declined':
    case 'not_captured':
    default:
      return deny('artifact_not_found');
  }

  for (const artifact of source.artifacts) {
    if (artifact.deleted) continue;
    const objectPath = voiceObjectPathFor(sessionId, artifact.storageUri);
    if (objectPath) return { ok: true, artifact, objectPath };
  }
  // Kept, but no live entry for this consult's file: it was deleted
  // (retention or erasure) if an entry was, otherwise it never was there.
  return deny(source.artifacts.some((a) => a.deleted) ? 'voice_deleted' : 'artifact_not_found');
}

/**
 * Revocation for our files (bvr-16 §2.5). Fails closed: if either list
 * cannot be read, the recording is treated as revoked.
 *
 *   - Any caller: a revocation entry covering this file, this consult's
 *     folder, or naming this consult.
 *   - The patient: their account is marked for deletion (pending or
 *     finalized), or the account-deletion prefix for them is listed.
 *     The doctor keeps access until the erasure request is handled by
 *     hand (BR-18, BP-8), which deletes the file.
 */
async function isVoiceRevoked(input: {
  sessionId: string;
  patientId: string | null;
  role: ReplayCallerRole;
  artifact: VoiceReplayArtifact;
  correlationId?: string;
}): Promise<boolean> {
  const store = getVoiceReplayStore();
  try {
    const patientCaller = input.role === 'patient' && input.patientId !== null;
    if (patientCaller && (await store.hasOpenAccountDeletion(input.patientId as string))) {
      return true;
    }
    const sessionPrefix = voiceSessionPrefix(input.sessionId);
    const patientPrefix = patientCaller ? patientRevocationPrefix(input.patientId as string) : null;
    for (const prefix of await store.listRevocationPrefixes()) {
      if (
        input.artifact.storageUri.startsWith(prefix) ||
        sessionPrefix.startsWith(prefix) ||
        prefix.startsWith(sessionPrefix) ||
        prefix.includes(input.sessionId)
      ) {
        return true;
      }
      if (patientPrefix && (patientPrefix.startsWith(prefix) || prefix.startsWith(patientPrefix))) {
        return true;
      }
    }
    return false;
  } catch {
    logger.warn(
      { correlationId: input.correlationId, sessionId: input.sessionId },
      'recording-access-service: voice revocation lookup failed; treating as revoked (fail-closed)',
    );
    return true;
  }
}

/**
 * A patient asking before the consult ended gets `artifact_not_ready`
 * from the shared window stage. Browser voice has no "being prepared"
 * state (§3.2), so for a consult with a capture record that becomes
 * `voice_choice_open`. Every other denial is unchanged. Only called for
 * a code raised after authZ passed.
 */
async function remapPolicyDenialForVoice(
  sessionId: string,
  err: MintReplayError,
): Promise<{ error: MintReplayError; voice: boolean }> {
  if (err.code !== 'artifact_not_ready') return { error: err, voice: false };
  try {
    const source = await getVoiceReplayStore().loadSource(sessionId);
    if (!source) return { error: err, voice: false };
    return {
      error: new MintReplayError('voice_choice_open', VOICE_MESSAGES.voice_choice_open),
      voice: true,
    };
  } catch {
    return { error: err, voice: false };
  }
}

interface VoiceMintInput {
  sessionId: string;
  artifactKind: 'audio' | 'video';
  requestedSid?: string;
  requestingUserId: string;
  requestingRole: ReplayCallerRole;
  escalationReason?: string;
  correlationId: string;
  session: SessionContext;
  policyId?: string;
  selfServeWindowEndsAt?: Date;
  source: VoiceReplaySource;
}

async function mintVoiceReplayUrl(input: VoiceMintInput): Promise<MintReplayResult> {
  const voiceState = input.source.capture.state;
  const deny = async (
    code: keyof typeof VOICE_MESSAGES,
    artifactRef = '',
    details?: MintReplayErrorDetails,
  ): Promise<never> => {
    await writeDenialAudit({
      sessionId: input.sessionId,
      artifactRef,
      accessedBy: input.requestingUserId,
      accessedByRole: input.requestingRole,
      denyReason: code,
      escalationReason: input.escalationReason,
      correlationId: input.correlationId,
      artifactKind: input.artifactKind,
      artifactSource: 'consult_voice',
      voiceState,
    });
    throw new MintReplayError(code, VOICE_MESSAGES[code], details);
  };

  if (input.artifactKind === 'video') return deny('no_video_artifact');
  // A Twilio composition id names nothing in our storage.
  if (input.requestedSid) return deny('artifact_not_found');

  const decision = decideVoiceReplay(input.source, input.requestingRole, input.sessionId);
  if (!decision.ok) {
    return deny(
      decision.code as keyof typeof VOICE_MESSAGES,
      decision.artifactRef,
      decision.locksAt ? { locksAt: decision.locksAt } : undefined,
    );
  }
  const { artifact, objectPath } = decision;

  const revoked = await isVoiceRevoked({
    sessionId: input.sessionId,
    patientId: input.session.patientId,
    role: input.requestingRole,
    artifact,
    correlationId: input.correlationId,
  });
  if (revoked) return deny('revoked', artifact.id);

  // Ready or absent — never "being prepared" (§3.2). A failed check
  // throws: no link without an answer.
  const store = getVoiceReplayStore();
  if (!(await store.objectExists(objectPath))) return deny('artifact_not_found', artifact.id);

  // Audit before the link (§2.1), so a crash mid-mint still leaves a row.
  const grantedMetadata: AuditMetadata = {
    outcome: 'granted',
    ttl_seconds: SIGNED_URL_TTL_SEC,
    url_prefix: voiceSessionPrefix(input.sessionId),
    artifact_source: 'consult_voice',
    voice_state: voiceState,
  };
  if (input.escalationReason) grantedMetadata.escalation_reason = input.escalationReason;
  if (input.policyId) grantedMetadata.policy_id = input.policyId;
  if (input.selfServeWindowEndsAt) {
    grantedMetadata.self_serve_window_ends_at = input.selfServeWindowEndsAt.toISOString();
  }
  const recordingAccessAuditId = await writeAuditRow({
    session_id: input.sessionId,
    artifact_ref: artifact.id,
    artifact_kind: 'audio',
    access_type: 'audio_only',
    accessed_by: input.requestingUserId,
    accessed_by_role: input.requestingRole,
    metadata: grantedMetadata,
    correlation_id: input.correlationId,
  });

  // Expiry taken before signing, so the reported time is never later
  // than the link's real end (§3.1: no longer than 15 minutes).
  const expiresAt = new Date(Date.now() + SIGNED_URL_TTL_SEC * 1000);
  const signedUrl = await store.createSignedUrl(objectPath, SIGNED_URL_TTL_SEC);

  // Same notices and de-duplication as the Twilio path (§2.4).
  void Promise.resolve().then(() =>
    notifyReplayWatcher({
      sessionId: input.sessionId,
      callerRole: input.requestingRole,
      callerUserId: input.requestingUserId,
      artifactKind: 'audio',
      recordingAccessAuditId,
      ...(input.escalationReason ? { escalationReason: input.escalationReason } : {}),
      correlationId: input.correlationId,
    }),
  );

  logger.info(
    {
      correlationId: input.correlationId,
      sessionId: input.sessionId,
      artifactId: artifact.id,
      requestingRole: input.requestingRole,
      ttlSec: SIGNED_URL_TTL_SEC,
      artifactSource: 'consult_voice',
    },
    'recording-access-service: voice replay URL minted',
  );

  return { signedUrl, expiresAt, artifactRef: artifact.id };
}

/**
 * True when the consult has a browser voice capture record, so its replay
 * answers come from our storage (bvr-16). Throws if it cannot tell.
 * For callers that skip replay entirely when nothing was recorded, such
 * as the post-call summary with Twilio recording off.
 */
export async function hasVoiceCaptureRecord(sessionId: string): Promise<boolean> {
  return (await getVoiceReplayStore().loadSource(sessionId)) !== null;
}

async function voiceReplayAvailability(input: {
  sessionId: string;
  requestingRole: ReplayCallerRole;
  session: SessionContext;
  selfServeWindowEndsAt?: Date;
  source: VoiceReplaySource;
}): Promise<ReplayAvailability> {
  const unavailable = (reason: MintReplayErrorCode): ReplayAvailability => ({
    available: false,
    reason,
    source: 'consult_voice',
  });

  const decision = decideVoiceReplay(input.source, input.requestingRole, input.sessionId);
  if (!decision.ok) {
    const out = unavailable(decision.code);
    if (decision.locksAt) out.keepLocksAt = new Date(decision.locksAt);
    return out;
  }

  const revoked = await isVoiceRevoked({
    sessionId: input.sessionId,
    patientId: input.session.patientId,
    role: input.requestingRole,
    artifact: decision.artifact,
  });
  if (revoked) return unavailable('revoked');

  if (!(await getVoiceReplayStore().objectExists(decision.objectPath))) {
    return unavailable('artifact_not_found');
  }

  const { capture } = input.source;
  const result: ReplayAvailability = {
    available: true,
    source: 'consult_voice',
    voice: {
      durationSeconds: capture.duration_seconds,
      hasGaps: capture.has_gaps,
      gapSeconds: capture.gap_seconds,
    },
    hasVideo: false,
    audioCompositions: [],
    videoCompositions: [],
  };
  if (input.requestingRole === 'patient' && input.selfServeWindowEndsAt) {
    result.selfServeExpiresAt = input.selfServeWindowEndsAt;
  }
  return result;
}
