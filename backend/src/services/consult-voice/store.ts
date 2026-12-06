/**
 * Consult voice capture — database and storage access (bvr-09).
 *
 * The service talks to these two interfaces only, so its rules can be
 * tested without a database. The Supabase versions are below.
 *
 * Nothing here logs a path, a signed link, a token, or audio.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseAdminClient } from '../../config/database';
import {
  CONSULT_VOICE_ARTIFACT_KIND,
  CONSULT_VOICE_BUCKET,
  type ConsultVoiceCaptureRow,
  type ConsultVoiceCaptureState,
  type ConsultVoiceDeletedReason,
  type ConsultVoiceErasureSource,
  type ConsultVoiceErasureState,
  type ConsultVoiceHoldReason,
} from '../../types/consult-voice-capture';
import type { ConsultVoiceAuditAction } from '../../types/consultation-recording-audit';
import { InternalError } from '../../utils/errors';

export interface VoiceSession {
  id: string;
  appointmentId: string;
  doctorId: string;
  status: 'scheduled' | 'live' | 'ended' | 'no_show' | 'cancelled';
  actualEndedAt: string | null;
}

export type CaptureInsert = Pick<
  ConsultVoiceCaptureRow,
  | 'session_id'
  | 'state'
  | 'patient_answer'
  | 'answered_at'
  | 'answered_by'
  | 'notice_version'
  | 'notice_language'
  | 'attestation_version'
>;

export type CapturePatch = Partial<Omit<ConsultVoiceCaptureRow, 'id' | 'session_id' | 'created_at' | 'updated_at'>>;

export interface LedgerEntry {
  sessionId: string;
  action: ConsultVoiceAuditAction;
  actionBy: string;
  /** 064 CHECK. `support_staff` is an operator acting on a kept recording (bvr-18). */
  actionByRole: 'doctor' | 'patient' | 'system' | 'support_staff';
  status: 'attempted' | 'completed' | 'failed';
  metadata?: Record<string, string | number | boolean | null>;
  correlationId: string;
}

export interface VoiceCaptureStore {
  getSession(sessionId: string): Promise<VoiceSession | null>;
  getCapture(sessionId: string): Promise<ConsultVoiceCaptureRow | null>;
  /** Inserts; if a row already exists for the session, returns that row unchanged. */
  insertCapture(row: CaptureInsert): Promise<ConsultVoiceCaptureRow>;
  /** Updates only while the row is in one of `fromStates`. Returns null if it was not. */
  updateCapture(
    sessionId: string,
    fromStates: readonly ConsultVoiceCaptureState[],
    patch: CapturePatch,
  ): Promise<ConsultVoiceCaptureRow | null>;
  writeLedger(entry: LedgerEntry): Promise<void>;
  /** Stretches registered by a completed capture-started row, oldest first. */
  listStretches(sessionId: string): Promise<number[]>;
  /** bvr-12: when each stretch was registered (first completed row), server clock. */
  listStretchRegistrations(sessionId: string): Promise<StretchRegistration[]>;
  /** bvr-12: pause and resume ledger rows for the consult, oldest first. */
  listPauseEvents(sessionId: string): Promise<PauseEvent[]>;
  latestAttestationVersion(doctorId: string): Promise<string | null>;
  /** Captures still "capturing" whose consult ended before `endedBefore`. */
  listUnfinished(endedBefore: string, limit: number): Promise<string[]>;
  /** Lists the voice file in the artifact index (BC-7). Safe to repeat. */
  indexArtifact(sessionId: string, storageUri: string, bytes: number): Promise<void>;

  // --- bvr-13: the doctor's keep choice ---------------------------------------

  /**
   * Sets the choice only while the row is in one of `fromStates`, the
   * patient's answer is still yes, `keep` still equals `expectKeep`, and
   * the row's lock time is unset or later than `notLockedAt`. Returns null
   * if any of those no longer holds (the patient withdrew, the job locked
   * it, or another tick landed first).
   */
  updateChoice(
    sessionId: string,
    fromStates: readonly ConsultVoiceCaptureState[],
    expectKeep: boolean,
    notLockedAt: string,
    patch: Pick<CapturePatch, 'keep' | 'choice_by' | 'choice_at'>,
  ): Promise<ConsultVoiceCaptureRow | null>;

  // --- bvr-14: the clean-up job ---------------------------------------------

  /** Sessions "awaiting_choice" whose choice locked at or before `asOf`, oldest lock first. */
  listLockDue(asOf: string, limit: number): Promise<string[]>;
  /**
   * Updates only while the row is "awaiting_choice", its `keep` equals
   * `keep`, and its lock time is at or before `asOf`. Returns null if any
   * of those no longer holds (a tick that lands late wins over the job).
   */
  updateDueChoice(sessionId: string, keep: boolean, asOf: string, patch: CapturePatch): Promise<ConsultVoiceCaptureRow | null>;
  /** Sessions "pending_deletion", oldest change first. */
  listPendingDeletion(limit: number): Promise<string[]>;
  /**
   * Not-kept files still held: every "pending_deletion" row, plus
   * "awaiting_choice" rows with `keep = false` whose lock is before
   * `lockedBefore`. Ids and times only (BC-10 check).
   */
  listNotKeptOutstanding(lockedBefore: string, limit: number): Promise<NotKeptOutstanding[]>;
  /** The live (not yet deleted) `consult_voice` index entries for a consult. */
  listVoiceArtifacts(sessionId: string): Promise<VoiceArtifact[]>;
  /**
   * After the object is gone: write `archival_history` (once per artifact)
   * and stamp the index entry `hard_deleted_at`. Safe to repeat.
   * `policyId` is the retention policy that applied (bvr-18 retention), or
   * null when none did.
   */
  recordArtifactDeleted(
    artifact: VoiceArtifact,
    sessionId: string,
    deletionReason: string,
    policyId?: string | null,
  ): Promise<void>;
  /** States of the capture records that exist for these sessions. */
  listCaptureStates(sessionIds: readonly string[]): Promise<Map<string, ConsultVoiceCaptureState>>;
  /**
   * Sessions with a capture record not "capturing" or "pending_deletion"
   * whose consult ended in [endedAfter, endedBefore). For the piece sweep.
   */
  listRecentlyEnded(endedAfter: string, endedBefore: string, limit: number): Promise<string[]>;

  // --- bvr-18: kept voice — retention, erasure and the hold (migration 298) ---

  /** The erasure columns of a capture record, or null when there is none. */
  getErasureState(sessionId: string): Promise<ConsultVoiceErasureState | null>;
  /** The same, for many consults at once (the retention scan). */
  listErasureStates(sessionIds: readonly string[]): Promise<Map<string, ConsultVoiceErasureState>>;
  /**
   * Updates only while the row is "kept" and its hold is set (`held` true)
   * or clear (`held` false). Returns false if either no longer holds.
   */
  updateKept(sessionId: string, held: boolean, patch: KeptPatch): Promise<boolean>;
  /**
   * Raises an erasure request only while the record has a file
   * ("awaiting_choice" or "kept") and no request is on it yet. Returns
   * false otherwise.
   */
  requestErasure(sessionId: string, source: ConsultVoiceErasureSource, at: string): Promise<boolean>;
  /** Open requests: raised, and the record still "awaiting_choice" or "kept". Oldest first. */
  listErasureRequests(limit: number): Promise<ConsultVoiceErasureState[]>;
}

/** What may change on a kept record (bvr-18). */
export interface KeptPatch {
  state?: 'deleted';
  deleted_at?: string;
  deleted_reason?: Extract<ConsultVoiceDeletedReason, 'retention_expired' | 'patient_erasure'>;
  erasure_hold_at?: string | null;
  erasure_hold_reason?: ConsultVoiceHoldReason | null;
}

export interface NotKeptOutstanding {
  sessionId: string;
  state: ConsultVoiceCaptureState;
  choiceLocksAt: string | null;
  withdrawnAt: string | null;
}

export interface VoiceArtifact {
  id: string;
  storageUri: string;
  bytes: number | null;
}

export interface StretchRegistration {
  stretch: number;
  registeredAt: string;
}

export interface PauseEvent {
  action: 'recording_paused' | 'recording_resumed';
  status: string;
  at: string;
}

export interface StoredPiece {
  path: string;
  stretch: number;
  seq: number;
  ext: string;
  bytes: number;
}

export interface VoiceCaptureStorage {
  createUploadUrl(path: string): Promise<{ path: string; token: string }>;
  /** Size of one object, or null if it does not exist. */
  stat(path: string): Promise<number | null>;
  listPieces(sessionId: string): Promise<StoredPiece[]>;
  download(path: string): Promise<Buffer>;
  upload(path: string, data: Buffer, contentType: string): Promise<void>;
  remove(paths: string[]): Promise<void>;
  /** bvr-14: the top-level folders of the bucket (one per consult session id). */
  listSessionFolders(): Promise<string[]>;
}

/** `<session>/pieces/<stretch>/<seq>.<ext>` — ids and numbers only (BC-3). */
export function piecePath(sessionId: string, stretch: number, seq: number, ext: string): string {
  return `${sessionId}/pieces/${stretch}/${String(seq).padStart(6, '0')}.${ext}`;
}

export function voiceFilePath(sessionId: string, fileName: string): string {
  return `${sessionId}/${fileName}`;
}

const PIECE_NAME = /^(\d{6})\.(webm|mp4|ogg)$/;

function admin(): SupabaseClient {
  const client = getSupabaseAdminClient();
  if (!client) throw new InternalError('Storage is not configured');
  return client;
}

/** 298 columns, read apart from CAPTURE_COLUMNS so capture works before 298 is applied. */
const ERASURE_COLUMNS =
  'session_id, state, patient_answer, keep, erasure_requested_at, erasure_request_source, erasure_hold_at, erasure_hold_reason';

const CAPTURE_COLUMNS =
  'id, session_id, state, patient_answer, answered_at, answered_by, notice_version, notice_language, attestation_version, withdrawn_at, capture_started_at, capture_ended_at, duration_seconds, bytes, has_gaps, gap_seconds, keep, choice_by, choice_at, choice_locks_at, deleted_at, deleted_reason, created_at, updated_at';

export function createSupabaseVoiceCaptureStore(): VoiceCaptureStore {
  return {
    async getSession(sessionId) {
      const { data, error } = await admin()
        .from('consultation_sessions')
        .select('id, appointment_id, doctor_id, status, actual_ended_at')
        .eq('id', sessionId)
        .maybeSingle();
      if (error) throw new InternalError('Could not load the consult');
      if (!data) return null;
      const row = data as {
        id: string;
        appointment_id: string;
        doctor_id: string;
        status: VoiceSession['status'];
        actual_ended_at: string | null;
      };
      return {
        id: row.id,
        appointmentId: row.appointment_id,
        doctorId: row.doctor_id,
        status: row.status,
        actualEndedAt: row.actual_ended_at,
      };
    },

    async getCapture(sessionId) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select(CAPTURE_COLUMNS)
        .eq('session_id', sessionId)
        .maybeSingle();
      if (error) throw new InternalError('Could not load the capture');
      return (data as ConsultVoiceCaptureRow | null) ?? null;
    },

    async insertCapture(row) {
      const { error } = await admin()
        .from('consult_voice_captures')
        .upsert(row, { onConflict: 'session_id', ignoreDuplicates: true });
      if (error) throw new InternalError('Could not save the answer');
      const saved = await this.getCapture(row.session_id);
      if (!saved) throw new InternalError('Could not save the answer');
      return saved;
    },

    async updateCapture(sessionId, fromStates, patch) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .update(patch)
        .eq('session_id', sessionId)
        .in('state', [...fromStates])
        .select(CAPTURE_COLUMNS)
        .maybeSingle();
      if (error) throw new InternalError('Could not update the capture');
      return (data as ConsultVoiceCaptureRow | null) ?? null;
    },

    async writeLedger(entry) {
      const { error } = await admin()
        .from('consultation_recording_audit')
        .insert({
          session_id: entry.sessionId,
          action: entry.action,
          action_by: entry.actionBy,
          action_by_role: entry.actionByRole,
          reason: null,
          metadata: { kind: 'audio', status: entry.status, ...(entry.metadata ?? {}) },
          correlation_id: entry.correlationId,
        });
      if (error) throw new InternalError('Could not write the audit row');
    },

    async listStretches(sessionId) {
      const { data, error } = await admin()
        .from('consultation_recording_audit')
        .select('metadata')
        .eq('session_id', sessionId)
        .eq('action', 'voice_capture_started')
        .eq('metadata->>status', 'completed');
      if (error) throw new InternalError('Could not load the capture');
      const out = new Set<number>();
      for (const row of (data ?? []) as Array<{ metadata: { stretch?: unknown } | null }>) {
        const s = Number(row.metadata?.stretch);
        if (Number.isSafeInteger(s)) out.add(s);
      }
      return Array.from(out).sort((a, b) => a - b);
    },

    async listStretchRegistrations(sessionId) {
      const { data, error } = await admin()
        .from('consultation_recording_audit')
        .select('metadata, created_at')
        .eq('session_id', sessionId)
        .eq('action', 'voice_capture_started')
        .eq('metadata->>status', 'completed')
        .order('created_at', { ascending: true });
      if (error) throw new InternalError('Could not load the capture');
      const out = new Map<number, string>();
      for (const row of (data ?? []) as Array<{ metadata: { stretch?: unknown } | null; created_at: string }>) {
        const s = Number(row.metadata?.stretch);
        if (Number.isSafeInteger(s) && !out.has(s)) out.set(s, row.created_at);
      }
      return Array.from(out.entries())
        .map(([stretch, registeredAt]) => ({ stretch, registeredAt }))
        .sort((a, b) => a.stretch - b.stretch);
    },

    async listPauseEvents(sessionId) {
      const { data, error } = await admin()
        .from('consultation_recording_audit')
        .select('action, metadata, created_at')
        .eq('session_id', sessionId)
        .in('action', ['recording_paused', 'recording_resumed'])
        .order('created_at', { ascending: true });
      if (error) throw new InternalError('Could not load the capture');
      return ((data ?? []) as Array<{ action: PauseEvent['action']; metadata: { status?: unknown } | null; created_at: string }>).map(
        (row) => ({
          action: row.action,
          status: typeof row.metadata?.status === 'string' ? row.metadata.status : 'unknown',
          at: row.created_at,
        }),
      );
    },

    async latestAttestationVersion(doctorId) {
      const { data, error } = await admin()
        .from('doctor_recording_attestation')
        .select('policy_version')
        .eq('doctor_id', doctorId)
        .order('accepted_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) return null;
      return (data as { policy_version?: string } | null)?.policy_version ?? null;
    },

    async listUnfinished(endedBefore, limit) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select('session_id, consultation_sessions!inner(status, actual_ended_at)')
        .eq('state', 'capturing')
        .in('consultation_sessions.status', ['ended', 'cancelled', 'no_show'])
        .lt('consultation_sessions.actual_ended_at', endedBefore)
        .limit(limit);
      if (error) throw new InternalError('Could not list unfinished captures');
      return ((data ?? []) as Array<{ session_id: string }>).map((r) => r.session_id);
    },

    async indexArtifact(sessionId, storageUri, bytes) {
      const { error } = await admin()
        .from('recording_artifact_index')
        .upsert(
          {
            session_id: sessionId,
            artifact_kind: CONSULT_VOICE_ARTIFACT_KIND,
            storage_uri: storageUri,
            bytes,
            patient_self_serve_visible: false,
          },
          { onConflict: 'session_id,artifact_kind,storage_uri', ignoreDuplicates: true },
        );
      if (error) throw new InternalError('Could not index the voice file');
    },

    async updateChoice(sessionId, fromStates, expectKeep, notLockedAt, patch): Promise<ConsultVoiceCaptureRow | null> {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .update(patch)
        .eq('session_id', sessionId)
        .in('state', [...fromStates])
        .eq('patient_answer', 'yes')
        .eq('keep', expectKeep)
        .or(`choice_locks_at.is.null,choice_locks_at.gt."${notLockedAt}"`)
        .select(CAPTURE_COLUMNS)
        .maybeSingle();
      if (error) throw new InternalError('Could not save the choice');
      return (data as ConsultVoiceCaptureRow | null) ?? null;
    },

    async listLockDue(asOf, limit) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select('session_id')
        .eq('state', 'awaiting_choice')
        .lte('choice_locks_at', asOf)
        .order('choice_locks_at', { ascending: true })
        .limit(limit);
      if (error) throw new InternalError('Could not list captures due to lock');
      return ((data ?? []) as Array<{ session_id: string }>).map((r) => r.session_id);
    },

    async updateDueChoice(sessionId, keep, asOf, patch) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .update(patch)
        .eq('session_id', sessionId)
        .eq('state', 'awaiting_choice')
        .eq('keep', keep)
        .lte('choice_locks_at', asOf)
        .select(CAPTURE_COLUMNS)
        .maybeSingle();
      if (error) throw new InternalError('Could not lock the choice');
      return (data as ConsultVoiceCaptureRow | null) ?? null;
    },

    async listPendingDeletion(limit) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select('session_id')
        .eq('state', 'pending_deletion')
        .order('updated_at', { ascending: true })
        .limit(limit);
      if (error) throw new InternalError('Could not list captures to delete');
      return ((data ?? []) as Array<{ session_id: string }>).map((r) => r.session_id);
    },

    async listNotKeptOutstanding(lockedBefore, limit) {
      const columns = 'session_id, state, choice_locks_at, withdrawn_at';
      const [pending, unlocked] = await Promise.all([
        admin().from('consult_voice_captures').select(columns).eq('state', 'pending_deletion').limit(limit),
        admin()
          .from('consult_voice_captures')
          .select(columns)
          .eq('state', 'awaiting_choice')
          .eq('keep', false)
          .lt('choice_locks_at', lockedBefore)
          .limit(limit),
      ]);
      if (pending.error || unlocked.error) throw new InternalError('Could not list not-kept captures');
      type Row = { session_id: string; state: ConsultVoiceCaptureState; choice_locks_at: string | null; withdrawn_at: string | null };
      return [...((pending.data ?? []) as Row[]), ...((unlocked.data ?? []) as Row[])].map((r) => ({
        sessionId: r.session_id,
        state: r.state,
        choiceLocksAt: r.choice_locks_at,
        withdrawnAt: r.withdrawn_at,
      }));
    },

    async listVoiceArtifacts(sessionId) {
      const { data, error } = await admin()
        .from('recording_artifact_index')
        .select('id, storage_uri, bytes')
        .eq('session_id', sessionId)
        .eq('artifact_kind', CONSULT_VOICE_ARTIFACT_KIND)
        .is('hard_deleted_at', null);
      if (error) throw new InternalError('Could not load the voice file index');
      return ((data ?? []) as Array<{ id: string; storage_uri: string; bytes: number | null }>).map((r) => ({
        id: r.id,
        storageUri: r.storage_uri,
        bytes: r.bytes,
      }));
    },

    async recordArtifactDeleted(artifact, sessionId, deletionReason, policyId = null) {
      // Once per artifact. Two overlapping runs can both pass this read and
      // both insert: an append-only duplicate, the archival worker's own
      // trade-off (no unique key on archival_history.artifact_id).
      const { data: existing, error: readErr } = await admin()
        .from('archival_history')
        .select('id')
        .eq('artifact_id', artifact.id)
        .limit(1);
      if (readErr) throw new InternalError('Could not read the deletion history');
      if ((existing ?? []).length === 0) {
        const { error } = await admin().from('archival_history').insert({
          artifact_id: artifact.id,
          session_id: sessionId,
          artifact_kind: CONSULT_VOICE_ARTIFACT_KIND,
          storage_uri: artifact.storageUri,
          bytes: artifact.bytes,
          deletion_reason: deletionReason,
          policy_id: policyId,
        });
        if (error) throw new InternalError('Could not write the deletion history');
      }
      const { error: stampErr } = await admin()
        .from('recording_artifact_index')
        .update({ hard_deleted_at: new Date().toISOString() })
        .eq('id', artifact.id)
        .is('hard_deleted_at', null);
      if (stampErr) throw new InternalError('Could not mark the voice file deleted');
    },

    async listCaptureStates(sessionIds) {
      const out = new Map<string, ConsultVoiceCaptureState>();
      for (let i = 0; i < sessionIds.length; i += 100) {
        const { data, error } = await admin()
          .from('consult_voice_captures')
          .select('session_id, state')
          .in('session_id', sessionIds.slice(i, i + 100));
        if (error) throw new InternalError('Could not load capture states');
        for (const r of (data ?? []) as Array<{ session_id: string; state: ConsultVoiceCaptureState }>) {
          out.set(r.session_id, r.state);
        }
      }
      return out;
    },

    async listRecentlyEnded(endedAfter, endedBefore, limit) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select('session_id, consultation_sessions!inner(actual_ended_at)')
        .not('state', 'in', '(capturing,pending_deletion)')
        .gte('consultation_sessions.actual_ended_at', endedAfter)
        .lt('consultation_sessions.actual_ended_at', endedBefore)
        .limit(limit);
      if (error) throw new InternalError('Could not list ended captures');
      return ((data ?? []) as Array<{ session_id: string }>).map((r) => r.session_id);
    },

    async getErasureState(sessionId) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select(ERASURE_COLUMNS)
        .eq('session_id', sessionId)
        .maybeSingle();
      if (error) throw new InternalError('Could not load the capture');
      return (data as ConsultVoiceErasureState | null) ?? null;
    },

    async listErasureStates(sessionIds) {
      const out = new Map<string, ConsultVoiceErasureState>();
      for (let i = 0; i < sessionIds.length; i += 100) {
        const { data, error } = await admin()
          .from('consult_voice_captures')
          .select(ERASURE_COLUMNS)
          .in('session_id', sessionIds.slice(i, i + 100));
        if (error) throw new InternalError('Could not load capture states');
        for (const r of (data ?? []) as ConsultVoiceErasureState[]) out.set(r.session_id, r);
      }
      return out;
    },

    async updateKept(sessionId, held, patch) {
      const base = admin()
        .from('consult_voice_captures')
        .update(patch)
        .eq('session_id', sessionId)
        .eq('state', 'kept');
      const guarded = held ? base.not('erasure_hold_at', 'is', null) : base.is('erasure_hold_at', null);
      const { data, error } = await guarded.select('session_id').maybeSingle();
      if (error) throw new InternalError('Could not update the kept recording');
      return data !== null;
    },

    async requestErasure(sessionId, source, at) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .update({ erasure_requested_at: at, erasure_request_source: source })
        .eq('session_id', sessionId)
        .in('state', ['awaiting_choice', 'kept'])
        .is('erasure_requested_at', null)
        .select('session_id')
        .maybeSingle();
      if (error) throw new InternalError('Could not record the erasure request');
      return data !== null;
    },

    async listErasureRequests(limit) {
      const { data, error } = await admin()
        .from('consult_voice_captures')
        .select(ERASURE_COLUMNS)
        .not('erasure_requested_at', 'is', null)
        .in('state', ['awaiting_choice', 'kept'])
        .order('erasure_requested_at', { ascending: true })
        .limit(limit);
      if (error) throw new InternalError('Could not list erasure requests');
      return (data ?? []) as ConsultVoiceErasureState[];
    },
  };
}

const SESSION_FOLDER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createSupabaseVoiceCaptureStorage(): VoiceCaptureStorage {
  const bucket = () => admin().storage.from(CONSULT_VOICE_BUCKET);

  async function listAll(folder: string): Promise<Array<{ name: string; id: string | null; size: number }>> {
    const out: Array<{ name: string; id: string | null; size: number }> = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await bucket().list(folder, { limit: pageSize, offset });
      if (error) throw new InternalError('Could not list voice pieces');
      const page = (data ?? []) as Array<{ name: string; id: string | null; metadata?: { size?: number } | null }>;
      for (const item of page) out.push({ name: item.name, id: item.id, size: Number(item.metadata?.size ?? 0) });
      if (page.length < pageSize) break;
    }
    return out;
  }

  return {
    async createUploadUrl(path) {
      const { data, error } = await bucket().createSignedUploadUrl(path, { upsert: true });
      if (error || !data?.path || !data?.token) throw new InternalError('Could not start the upload');
      return { path: data.path, token: data.token };
    },

    async stat(path) {
      const folder = path.slice(0, path.lastIndexOf('/'));
      const name = path.slice(path.lastIndexOf('/') + 1);
      const { data, error } = await bucket().list(folder, { limit: 10, search: name });
      if (error) throw new InternalError('Could not check the piece');
      const found = ((data ?? []) as Array<{ name: string; metadata?: { size?: number } | null }>).find(
        (item) => item.name === name,
      );
      return found ? Number(found.metadata?.size ?? 0) : null;
    },

    async listPieces(sessionId) {
      const root = `${sessionId}/pieces`;
      const folders = (await listAll(root)).filter((f) => f.id === null && /^\d+$/.test(f.name));
      const pieces: StoredPiece[] = [];
      for (const folder of folders) {
        const stretch = Number(folder.name);
        for (const item of await listAll(`${root}/${folder.name}`)) {
          const m = item.name.match(PIECE_NAME);
          if (!m) continue;
          pieces.push({
            path: `${root}/${folder.name}/${item.name}`,
            stretch,
            seq: Number(m[1]),
            ext: m[2],
            bytes: item.size,
          });
        }
      }
      return pieces.sort((a, b) => a.stretch - b.stretch || a.seq - b.seq);
    },

    async download(path) {
      const { data, error } = await bucket().download(path);
      if (error || !data) throw new InternalError('Could not read a voice piece');
      return Buffer.from(await data.arrayBuffer());
    },

    async upload(path, data, contentType) {
      const { error } = await bucket().upload(path, data, { contentType, upsert: true });
      if (error) throw new InternalError('Could not store the voice file');
    },

    async remove(paths) {
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await bucket().remove(paths.slice(i, i + 100));
        if (error) throw new InternalError('Could not remove voice pieces');
      }
    },

    async listSessionFolders() {
      // Folders come back with a null id. Only session-id folders are ours (BC-3).
      return (await listAll(''))
        .filter((item) => item.id === null && SESSION_FOLDER.test(item.name))
        .map((item) => item.name);
    },
  };
}
