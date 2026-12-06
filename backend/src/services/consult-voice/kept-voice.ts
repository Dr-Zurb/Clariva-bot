/**
 * Kept consult voice — retention, erasure and the hold (browser-recording bvr-18).
 *
 * A kept recording (state "kept") is part of the medical record (BR-7). It
 * leaves storage in exactly two ways, both through `deleteKeptVoice`:
 *
 *   - retention_expired  the archival job, at the end of retention. Still
 *                        behind ARCHIVAL_HARD_DELETE_ENABLED (BP-6): the
 *                        archival job calls this only when it is not a dry run.
 *   - patient_erasure    an operator, on the patient's request, after the
 *                        doctor was asked about any complaint or claim
 *                        (BR-18, BP-8). Not gated by the archival flag.
 *
 * Rules:
 *   - Only a "kept" record is ever deleted here. The 24-hour clean-up job
 *     (bvr-14) only ever deletes "pending_deletion" records, and nothing
 *     moves a kept record to "pending_deletion" (296 CHECK), so the two
 *     jobs never act on the same file (§1.6).
 *   - A held record (complaint or claim) is never deleted, by the operator
 *     or by retention. Only a kept record can be held, and the database
 *     refuses "deleted" while the hold is set (298 CHECK).
 *   - The order matches bvr-14: ledger "attempted"; remove the file and any
 *     pieces; check they are gone; `archival_history` and the index stamp;
 *     the record becomes "deleted"; ledger "completed". A failure writes a
 *     "failed" ledger row and leaves the record "kept", so a retry is safe.
 *   - Notes, prescriptions and the rest of the consult are not touched:
 *     only objects under `consult-voice/<session id>/`, the voice index
 *     entries, and the capture record.
 *
 * Logs and ledger rows carry the session id, counts, short codes and the
 * operator's ticket reference. Never a path, a patient detail, or audio.
 */

import { logger } from '../../config/logger';
import {
  CONSULT_VOICE_BUCKET,
  type ConsultVoiceErasureSource,
  type ConsultVoiceErasureState,
  type ConsultVoiceHoldReason,
} from '../../types/consult-voice-capture';
import { ConflictError, InternalError, NotFoundError } from '../../utils/errors';
import { SYSTEM_ACTOR, VOICE_FILE_NAME } from './constants';
import {
  createSupabaseVoiceCaptureStorage,
  createSupabaseVoiceCaptureStore,
  voiceFilePath,
  type LedgerEntry,
  type VoiceCaptureStorage,
  type VoiceCaptureStore,
} from './store';

export interface KeptVoiceDeps {
  store?: VoiceCaptureStore;
  storage?: VoiceCaptureStorage;
  now?: () => Date;
}

interface Resolved {
  store: VoiceCaptureStore;
  storage: VoiceCaptureStorage;
  now: () => Date;
}

function resolve(deps: KeptVoiceDeps): Resolved {
  return {
    store: deps.store ?? createSupabaseVoiceCaptureStore(),
    storage: deps.storage ?? createSupabaseVoiceCaptureStorage(),
    now: deps.now ?? ((): Date => new Date()),
  };
}

/**
 * Who acted. `system` is the archival job or the account-deletion job. An
 * operator is an admin: `userId` is their auth id on the admin-JWT path, or
 * null on the shared-secret (`ops`) path, which names no person.
 */
export type KeptVoiceActor = { kind: 'system' } | { kind: 'operator'; userId: string | null };

/** `archival_history.deletion_reason` for an erasure. No policy applies. */
export const CONSULT_VOICE_ERASURE_HISTORY_REASON = 'consult_voice_patient_erasure_provider=supabase_storage';

/** Refusal codes, carried in `details.code` on the admin routes' 409. */
export type KeptVoiceRefusal =
  | 'VOICE_ERASURE_NOT_KEPT'
  | 'VOICE_ERASURE_CHOICE_OPEN'
  | 'VOICE_ERASURE_ALREADY_DELETED'
  | 'VOICE_ERASURE_HELD'
  | 'VOICE_HOLD_NOT_KEPT'
  | 'VOICE_HOLD_ALREADY_SET'
  | 'VOICE_HOLD_NOT_SET';

function refuse(code: KeptVoiceRefusal, message: string): ConflictError {
  return new ConflictError(message, { code });
}

function ledgerActor(actor: KeptVoiceActor): Pick<LedgerEntry, 'actionBy' | 'actionByRole'> & { by: 'system' | 'admin' | 'ops' } {
  if (actor.kind === 'system') return { actionBy: SYSTEM_ACTOR, actionByRole: 'system', by: 'system' };
  return actor.userId
    ? { actionBy: actor.userId, actionByRole: 'support_staff', by: 'admin' }
    : { actionBy: SYSTEM_ACTOR, actionByRole: 'support_staff', by: 'ops' };
}

/**
 * May this record be deleted as a kept recording? Null when it may; the
 * refusal otherwise. The one gate in front of every deletion here.
 */
export function keptVoiceDeletionRefusal(row: ConsultVoiceErasureState | null): KeptVoiceRefusal | null {
  if (!row) return 'VOICE_ERASURE_NOT_KEPT';
  if (row.state === 'deleted') return 'VOICE_ERASURE_ALREADY_DELETED';
  if (row.state === 'awaiting_choice') return 'VOICE_ERASURE_CHOICE_OPEN';
  if (row.state !== 'kept' || row.patient_answer !== 'yes' || row.keep !== true) return 'VOICE_ERASURE_NOT_KEPT';
  if (row.erasure_hold_at !== null) return 'VOICE_ERASURE_HELD';
  return null;
}

const REFUSAL_TEXT: Record<KeptVoiceRefusal, string> = {
  VOICE_ERASURE_NOT_KEPT: 'This consult has no kept voice recording.',
  VOICE_ERASURE_CHOICE_OPEN:
    "The doctor's 24-hour keep choice is still open. If it is not kept, the clean-up job deletes it.",
  VOICE_ERASURE_ALREADY_DELETED: 'This voice recording is already deleted.',
  VOICE_ERASURE_HELD: 'This voice recording is held for a complaint or a claim. Clear the hold first.',
  VOICE_HOLD_NOT_KEPT: 'Only a kept voice recording can be held.',
  VOICE_HOLD_ALREADY_SET: 'This voice recording is already held.',
  VOICE_HOLD_NOT_SET: 'This voice recording is not held.',
};

/** `<bucket>/<session>/…` → `<session>/…`. Refuses anything outside this consult's folder (same rule as bvr-14). */
function pathInBucket(storageUri: string, sessionId: string): string {
  const prefix = `${CONSULT_VOICE_BUCKET}/${sessionId}/`;
  if (!storageUri.startsWith(prefix) || storageUri.includes('..')) {
    throw new InternalError('Voice index entry is outside the consult folder');
  }
  return storageUri.slice(CONSULT_VOICE_BUCKET.length + 1);
}

function errorCode(err: unknown): string {
  return err instanceof Error ? err.constructor.name : 'unknown';
}

// ---------------------------------------------------------------------------
// Delete one kept recording
// ---------------------------------------------------------------------------

export interface DeleteKeptVoiceInput {
  sessionId: string;
  reason: 'retention_expired' | 'patient_erasure';
  /** `archival_history.deletion_reason`. */
  historyReason: string;
  /** The retention policy that applied, or null (erasure). */
  policyId: string | null;
  actor: KeptVoiceActor;
  /** The operator's ticket reference (erasure). Never free text. */
  requestRef?: string;
  correlationId: string;
}

export interface DeleteKeptVoiceResult {
  outcome: 'deleted' | 'raced';
  files: number;
  pieces: number;
}

/**
 * Delete one kept recording and record why. Throws `ConflictError` (with
 * a `KeptVoiceRefusal` code) when the record is not kept, still open, already
 * deleted, or held; `NotFoundError` when the consult has no capture record.
 */
export async function deleteKeptVoice(input: DeleteKeptVoiceInput, deps: KeptVoiceDeps = {}): Promise<DeleteKeptVoiceResult> {
  const d = resolve(deps);
  const { sessionId, correlationId } = input;

  const row = await d.store.getErasureState(sessionId);
  if (!row) throw new NotFoundError('This consult has no voice capture record.');

  const who = ledgerActor(input.actor);
  const meta = {
    reason: input.reason,
    by: who.by,
    ...(input.requestRef ? { request_ref: input.requestRef } : {}),
    ...(input.policyId ? { policy_id: input.policyId } : {}),
  };
  const ledgerBase = {
    sessionId,
    action: input.reason === 'retention_expired' ? ('voice_deleted_retention' as const) : ('voice_deleted_patient_erasure' as const),
    actionBy: who.actionBy,
    actionByRole: who.actionByRole,
    correlationId,
  };

  const refusal = keptVoiceDeletionRefusal(row);
  if (refusal) {
    // An operator's refused attempt is on the ledger too. The retention
    // scan never offers a record this gate refuses, so it writes nothing.
    if (input.actor.kind === 'operator') {
      await d.store.writeLedger({ ...ledgerBase, status: 'failed', metadata: { ...meta, error: refusal } });
    }
    logger.warn({ correlationId, sessionId, reason: input.reason, refusal }, 'consult_voice_kept_delete_refused');
    throw refuse(refusal, REFUSAL_TEXT[refusal]);
  }

  await d.store.writeLedger({ ...ledgerBase, status: 'attempted', metadata: meta });

  try {
    // Re-check right before the irreversible step: a hold set since the
    // first read stops the deletion here.
    const fresh = await d.store.getErasureState(sessionId);
    const late = keptVoiceDeletionRefusal(fresh);
    if (late) throw refuse(late, REFUSAL_TEXT[late]);

    // Everything this consult holds: every indexed voice file, the joined
    // file's fixed path, and any pieces.
    const artifacts = await d.store.listVoiceArtifacts(sessionId);
    const files = new Set<string>([voiceFilePath(sessionId, VOICE_FILE_NAME)]);
    for (const a of artifacts) files.add(pathInBucket(a.storageUri, sessionId));
    const pieces = (await d.storage.listPieces(sessionId)).map((p) => p.path);

    await d.storage.remove([...files, ...pieces]);

    // Deletion means the object is gone. Check, do not trust.
    for (const f of files) {
      if ((await d.storage.stat(f)) !== null) throw new InternalError('Voice file still present after delete');
    }
    const removed = new Set(pieces);
    if ((await d.storage.listPieces(sessionId)).some((p) => removed.has(p.path))) {
      throw new InternalError('Voice pieces still present after delete');
    }

    // The fact of the deletion outlives the file.
    for (const a of artifacts) {
      await d.store.recordArtifactDeleted(a, sessionId, input.historyReason, input.policyId);
    }

    const marked = await d.store.updateKept(sessionId, false, {
      state: 'deleted',
      deleted_at: d.now().toISOString(),
      deleted_reason: input.reason,
    });
    if (!marked) {
      const after = await d.store.getErasureState(sessionId);
      if (after?.state === 'deleted') {
        await d.store.writeLedger({ ...ledgerBase, status: 'completed', metadata: { ...meta, raced: true } });
        return { outcome: 'raced', files: artifacts.length, pieces: pieces.length };
      }
      // A hold landed after the re-check. The file is gone; the record
      // cannot say so while held (298 CHECK). Loud, for a person to settle.
      logger.error({ correlationId, sessionId, reason: input.reason, state: after?.state ?? 'missing' }, 'consult_voice_kept_delete_record_not_marked');
      throw new InternalError('Voice removed but the record could not be marked deleted');
    }

    await d.store.writeLedger({
      ...ledgerBase,
      status: 'completed',
      metadata: { ...meta, files: artifacts.length, pieces: pieces.length },
    });
    logger.info(
      { correlationId, sessionId, reason: input.reason, by: who.by, files: artifacts.length, pieces: pieces.length },
      'consult_voice_kept_deleted',
    );
    return { outcome: 'deleted', files: artifacts.length, pieces: pieces.length };
  } catch (err) {
    const refused = err instanceof ConflictError;
    await d.store
      .writeLedger({ ...ledgerBase, status: 'failed', metadata: { ...meta, error: refused ? 'refused' : 'delete_failed' } })
      .catch(() => undefined);
    logger[refused ? 'warn' : 'error'](
      { correlationId, sessionId, reason: input.reason, error: errorCode(err) },
      'consult_voice_kept_delete_failed',
    );
    throw err;
  }
}

// ---------------------------------------------------------------------------
// The operator's erasure (BR-18, BP-8)
// ---------------------------------------------------------------------------

export interface EraseOnRequestInput {
  sessionId: string;
  actor: Extract<KeptVoiceActor, { kind: 'operator' }>;
  requestRef: string;
  correlationId: string;
}

/**
 * Erase one kept recording on the patient's request. Records the request
 * first (source `patient_request`, unless one is already on file), then
 * deletes. The caller confirms the doctor was asked about any complaint or
 * claim. Does not read ARCHIVAL_HARD_DELETE_ENABLED (§2.4).
 */
export async function eraseKeptVoiceOnRequest(input: EraseOnRequestInput, deps: KeptVoiceDeps = {}): Promise<DeleteKeptVoiceResult> {
  const d = resolve(deps);
  const row = await d.store.getErasureState(input.sessionId);
  if (!row) throw new NotFoundError('This consult has no voice capture record.');

  // A refused record gets no request; deleteKeptVoice logs the refusal.
  if (!keptVoiceDeletionRefusal(row) && !row.erasure_requested_at) {
    await raiseErasureRequest(
      { sessionId: input.sessionId, source: 'patient_request', actor: input.actor, requestRef: input.requestRef, correlationId: input.correlationId },
      deps,
    );
  }
  return deleteKeptVoice(
    {
      sessionId: input.sessionId,
      reason: 'patient_erasure',
      historyReason: CONSULT_VOICE_ERASURE_HISTORY_REASON,
      policyId: null,
      actor: input.actor,
      requestRef: input.requestRef,
      correlationId: input.correlationId,
    },
    deps,
  );
}

// ---------------------------------------------------------------------------
// Erasure requests (§3.2)
// ---------------------------------------------------------------------------

export type RaiseRequestOutcome = 'raised' | 'already_requested' | 'no_kept_file';

/**
 * Put an erasure request on the record. Deletes nothing: the doctor must
 * be asked about any complaint or claim first, then an operator acts.
 * Only a record with a file ("awaiting_choice" or "kept") takes a request.
 * Safe to repeat.
 */
export async function raiseErasureRequest(
  input: {
    sessionId: string;
    source: ConsultVoiceErasureSource;
    actor: KeptVoiceActor;
    requestRef?: string;
    correlationId: string;
  },
  deps: KeptVoiceDeps = {},
): Promise<RaiseRequestOutcome> {
  const d = resolve(deps);
  const set = await d.store.requestErasure(input.sessionId, input.source, d.now().toISOString());
  if (!set) {
    const row = await d.store.getErasureState(input.sessionId);
    return row?.erasure_requested_at ? 'already_requested' : 'no_kept_file';
  }
  const who = ledgerActor(input.actor);
  await d.store.writeLedger({
    sessionId: input.sessionId,
    action: 'voice_erasure_requested',
    actionBy: who.actionBy,
    actionByRole: who.actionByRole,
    status: 'completed',
    metadata: { source: input.source, by: who.by, ...(input.requestRef ? { request_ref: input.requestRef } : {}) },
    correlationId: input.correlationId,
  });
  logger.info({ correlationId: input.correlationId, sessionId: input.sessionId, source: input.source }, 'consult_voice_erasure_requested');
  return 'raised';
}

export interface OpenErasureRequest {
  sessionId: string;
  state: 'awaiting_choice' | 'kept';
  source: ConsultVoiceErasureSource;
  requestedAt: string;
  held: boolean;
  holdReason: ConsultVoiceHoldReason | null;
}

/** The operator's list of requests still to handle. Ids and codes only. */
export async function listOpenErasureRequests(limit: number, deps: KeptVoiceDeps = {}): Promise<OpenErasureRequest[]> {
  const d = resolve(deps);
  const rows = await d.store.listErasureRequests(limit);
  return rows
    .filter((r): r is ConsultVoiceErasureState & { state: 'awaiting_choice' | 'kept' } => r.state === 'awaiting_choice' || r.state === 'kept')
    .filter((r) => r.erasure_requested_at !== null && r.erasure_request_source !== null)
    .map((r) => ({
      sessionId: r.session_id,
      state: r.state,
      source: r.erasure_request_source as ConsultVoiceErasureSource,
      requestedAt: r.erasure_requested_at as string,
      held: r.erasure_hold_at !== null,
      holdReason: r.erasure_hold_reason,
    }));
}

// ---------------------------------------------------------------------------
// The complaint or claim hold (§2.2)
// ---------------------------------------------------------------------------

export interface HoldInput {
  sessionId: string;
  actor: Extract<KeptVoiceActor, { kind: 'operator' }>;
  requestRef: string;
  correlationId: string;
}

export interface HoldView {
  sessionId: string;
  held: boolean;
  holdReason: ConsultVoiceHoldReason | null;
}

async function changeHold(
  input: HoldInput & { set: { reason: ConsultVoiceHoldReason } | null },
  d: Resolved,
): Promise<HoldView> {
  const row = await d.store.getErasureState(input.sessionId);
  if (!row) throw new NotFoundError('This consult has no voice capture record.');
  if (row.state !== 'kept') throw refuse('VOICE_HOLD_NOT_KEPT', REFUSAL_TEXT.VOICE_HOLD_NOT_KEPT);
  const isHeld = row.erasure_hold_at !== null;
  if (input.set && isHeld) throw refuse('VOICE_HOLD_ALREADY_SET', REFUSAL_TEXT.VOICE_HOLD_ALREADY_SET);
  if (!input.set && !isHeld) throw refuse('VOICE_HOLD_NOT_SET', REFUSAL_TEXT.VOICE_HOLD_NOT_SET);

  const who = ledgerActor(input.actor);
  const meta = {
    by: who.by,
    request_ref: input.requestRef,
    ...(input.set ? { hold_reason: input.set.reason } : { cleared_reason: row.erasure_hold_reason }),
  };
  const ledgerBase = {
    sessionId: input.sessionId,
    action: input.set ? ('voice_erasure_hold_set' as const) : ('voice_erasure_hold_cleared' as const),
    actionBy: who.actionBy,
    actionByRole: who.actionByRole,
    correlationId: input.correlationId,
  };
  await d.store.writeLedger({ ...ledgerBase, status: 'attempted', metadata: meta });

  const patch = input.set
    ? { erasure_hold_at: d.now().toISOString(), erasure_hold_reason: input.set.reason }
    : { erasure_hold_at: null, erasure_hold_reason: null };
  const changed = await d.store.updateKept(input.sessionId, isHeld, patch);
  if (!changed) {
    await d.store.writeLedger({ ...ledgerBase, status: 'failed', metadata: { ...meta, error: 'state_changed' } });
    const fresh = await d.store.getErasureState(input.sessionId);
    if (fresh?.state !== 'kept') throw refuse('VOICE_HOLD_NOT_KEPT', REFUSAL_TEXT.VOICE_HOLD_NOT_KEPT);
    throw input.set
      ? refuse('VOICE_HOLD_ALREADY_SET', REFUSAL_TEXT.VOICE_HOLD_ALREADY_SET)
      : refuse('VOICE_HOLD_NOT_SET', REFUSAL_TEXT.VOICE_HOLD_NOT_SET);
  }
  await d.store.writeLedger({ ...ledgerBase, status: 'completed', metadata: meta });
  logger.info(
    { correlationId: input.correlationId, sessionId: input.sessionId, action: ledgerBase.action, by: who.by },
    'consult_voice_erasure_hold_changed',
  );
  return { sessionId: input.sessionId, held: input.set !== null, holdReason: input.set?.reason ?? null };
}

/** Hold a kept recording from deletion while a complaint or claim is open. */
export async function setErasureHold(
  input: HoldInput & { reason: ConsultVoiceHoldReason },
  deps: KeptVoiceDeps = {},
): Promise<HoldView> {
  return changeHold({ ...input, set: { reason: input.reason } }, resolve(deps));
}

/** Clear the hold once the complaint or claim is closed. */
export async function clearErasureHold(input: HoldInput, deps: KeptVoiceDeps = {}): Promise<HoldView> {
  return changeHold({ ...input, set: null }, resolve(deps));
}

// ---------------------------------------------------------------------------
// The retention gate (§1.1, §1.3, §1.6)
// ---------------------------------------------------------------------------

export type VoiceRetentionGate = 'eligible' | 'not_kept' | 'held' | 'no_record';

/**
 * For the archival job's scan: which of these consults' voice files may be
 * deleted at the end of retention. Only a kept, unheld record is eligible.
 * Everything else belongs to the 24-hour job (not kept, withdrawn), is
 * already gone, or is held.
 */
export async function voiceRetentionGate(
  sessionIds: readonly string[],
  deps: KeptVoiceDeps = {},
): Promise<Map<string, VoiceRetentionGate>> {
  const d = resolve(deps);
  const states = await d.store.listErasureStates(sessionIds);
  const out = new Map<string, VoiceRetentionGate>();
  for (const id of sessionIds) {
    const row = states.get(id) ?? null;
    if (!row) {
      out.set(id, 'no_record');
      continue;
    }
    const refusal = keptVoiceDeletionRefusal(row);
    out.set(id, refusal === null ? 'eligible' : refusal === 'VOICE_ERASURE_HELD' ? 'held' : 'not_kept');
  }
  return out;
}
