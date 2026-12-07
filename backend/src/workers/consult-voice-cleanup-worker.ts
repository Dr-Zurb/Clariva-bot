/**
 * Consult voice clean-up job (browser-recording bvr-14).
 *
 * The first job in the product that deletes patient audio for real. Each
 * run, in this order:
 *
 *   1. Finish captures nobody finished on consults that have ended, by
 *      reusing the bvr-09 finish job, so the doctor still gets the 24-hour
 *      choice (§1.3). Browser mode only: joining makes a new file.
 *   2. Lock every choice whose 24 hours are up (BR-5, BC-8):
 *        kept      → "kept". Nothing else is touched (§1.1).
 *        not kept  → "pending_deletion".
 *      Each lock is a conditional update on the state, the tick and the
 *      lock time, so a tick that lands after the scan wins over the job.
 *   3. Delete every "pending_deletion" capture (§1.2, §1.6): the patient
 *      withdrew (BC-14), or the doctor did not keep it. The file and the
 *      pieces are removed from storage and checked gone (BR-6); then
 *      `archival_history` is written and the index entry stamped
 *      `hard_deleted_at`; then the record becomes "deleted"; then the
 *      ledger row. A failure anywhere leaves the record pending, and the
 *      next run tries again (§2.2).
 *   4. Sweep leftover pieces of consults that are over, and pieces with
 *      no capture record (§1.4). Only pieces: a file is never removed by
 *      the sweep.
 *   5. Log an error for any not-kept file still held 26 hours after its
 *      consult ended (BC-10, §2.3).
 *
 * Safety (§2):
 *   - Only a record in "pending_deletion" is ever deleted, and only when
 *     the patient withdrew or the tick is off. A kept record cannot be in
 *     that state (296 CHECK), and the job checks again before it deletes.
 *   - Steps 2 to 5 run in every RECORDING_MODE (owner, 6 Dec 2026), so a
 *     rollback to off or twilio never freezes a deletion the patient is
 *     owed. Only step 1 needs browser mode. In every mode the job never
 *     reads ARCHIVAL_HARD_DELETE_ENABLED (BC-9): that flag guards deletion
 *     of kept records at the end of retention, which this job never does.
 *   - Safe to run twice and safe when two runs overlap: every state move
 *     is conditional, and storage removal of a missing object succeeds.
 *
 * Logs and ledger rows carry the session id, counts and short codes.
 * Never a path, a patient detail, or audio.
 */

import { logger } from '../config/logger';
import { runVoiceCaptureFinishJob, type ConsultVoiceDeps } from '../services/consult-voice/service';
import {
  SYSTEM_ACTOR,
  VOICE_CHOICE_WINDOW_MS,
  VOICE_CLEANUP_BATCH,
  VOICE_DELETION_OVERDUE_AFTER_END_MS,
  VOICE_FILE_NAME,
  VOICE_LATE_PIECE_GRACE_MS,
  VOICE_ORPHAN_BATCH,
  VOICE_ORPHAN_LOOKBACK_MS,
} from '../services/consult-voice/constants';
import {
  createSupabaseVoiceCaptureStorage,
  createSupabaseVoiceCaptureStore,
  voiceFilePath,
  type VoiceCaptureStorage,
  type VoiceCaptureStore,
  type VoiceSession,
} from '../services/consult-voice/store';
import { isBrowserRecordingOn } from '../services/recording-mode';
import {
  CONSULT_VOICE_BUCKET,
  type ConsultVoiceCaptureRow,
  type ConsultVoiceDeletedReason,
} from '../types/consult-voice-capture';
import { InternalError } from '../utils/errors';

export interface VoiceCleanupResult {
  /** True when the recording mode is not browser, so step 1 (finish) did not run. */
  finishSkipped: boolean;
  finished: { scanned: number; finished: number; failed: number };
  locked: { kept: number; notKept: number };
  deleted: { notKept: number; patientWithdrew: number; failed: number };
  orphanPieces: { folders: number; removed: number; failed: number };
  /** Not-kept files still held 26 hours after their consult ended (BC-10). */
  overdue: number;
  /** Steps that failed as a whole (for example a database outage). */
  phaseErrors: string[];
}

interface Ctx {
  store: VoiceCaptureStore;
  storage: VoiceCaptureStorage;
  now: Date;
  correlationId: string;
}

const ENDED: ReadonlyArray<VoiceSession['status']> = ['ended', 'cancelled', 'no_show'];

function emptyResult(finishSkipped: boolean): VoiceCleanupResult {
  return {
    finishSkipped,
    finished: { scanned: 0, finished: 0, failed: 0 },
    locked: { kept: 0, notKept: 0 },
    deleted: { notKept: 0, patientWithdrew: 0, failed: 0 },
    orphanPieces: { folders: 0, removed: 0, failed: 0 },
    overdue: 0,
    phaseErrors: [],
  };
}

/**
 * Why this record may be deleted, or null if it may not. The one gate in
 * front of every deletion (§2.1).
 */
export function deletionReasonFor(row: ConsultVoiceCaptureRow): ConsultVoiceDeletedReason | null {
  if (row.state !== 'pending_deletion') return null;
  // BC-14: a withdrawn yes is deleted whatever the tick says.
  if (row.patient_answer === 'withdrawn') return 'patient_withdrew';
  if (row.patient_answer === 'yes' && row.keep === false) return 'not_kept';
  return null;
}

/** `<bucket>/<session>/…` → `<session>/…`. Refuses anything outside this consult's folder. */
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
// 2. Lock due choices
// ---------------------------------------------------------------------------

async function lockDueChoices(ctx: Ctx, out: VoiceCleanupResult): Promise<void> {
  const asOf = ctx.now.toISOString();
  const due = await ctx.store.listLockDue(asOf, VOICE_CLEANUP_BATCH);
  for (const sessionId of due) {
    try {
      const row = await ctx.store.getCapture(sessionId);
      if (!row || row.state !== 'awaiting_choice') continue;
      // The update re-checks the state, the tick and the lock time.
      const keep = row.keep;
      const updated = await ctx.store.updateDueChoice(sessionId, keep, asOf, {
        state: keep ? 'kept' : 'pending_deletion',
      });
      if (!updated) continue; // the tick changed, or another run locked it
      if (keep) out.locked.kept += 1;
      else out.locked.notKept += 1;
      logger.info({ correlationId: ctx.correlationId, sessionId, kept: keep }, 'consult_voice_choice_locked');
    } catch (err) {
      logger.error(
        { correlationId: ctx.correlationId, sessionId, error: errorCode(err) },
        'consult_voice_choice_lock_failed',
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Delete
// ---------------------------------------------------------------------------

type DeleteOutcome = ConsultVoiceDeletedReason | 'skipped' | 'raced';

async function deleteCapture(ctx: Ctx, sessionId: string): Promise<DeleteOutcome> {
  const row = await ctx.store.getCapture(sessionId);
  if (!row || row.state !== 'pending_deletion') return 'skipped'; // another run finished it
  const reason = deletionReasonFor(row);
  if (!reason) {
    // Cannot happen under the 296 CHECK. Refuse loudly rather than guess.
    logger.error({ correlationId: ctx.correlationId, sessionId }, 'consult_voice_deletion_refused');
    throw new InternalError('Capture is not deletable');
  }

  const ledgerBase = {
    sessionId,
    action: reason === 'not_kept' ? ('voice_deleted_not_kept' as const) : ('voice_deleted_patient_withdrew' as const),
    actionBy: SYSTEM_ACTOR,
    actionByRole: 'system' as const,
    correlationId: ctx.correlationId,
  };
  await ctx.store.writeLedger({ ...ledgerBase, status: 'attempted', metadata: { reason } });

  try {
    // Everything this consult holds: every indexed file, the file the join
    // writes (it may exist unindexed if the join failed half way), and the pieces.
    const artifacts = await ctx.store.listVoiceArtifacts(sessionId);
    const files = new Set<string>([voiceFilePath(sessionId, VOICE_FILE_NAME)]);
    for (const a of artifacts) files.add(pathInBucket(a.storageUri, sessionId));
    const pieces = (await ctx.storage.listPieces(sessionId)).map((p) => p.path);

    await ctx.storage.remove([...files, ...pieces]);

    // BR-6: deletion means the object is gone. Check, do not trust.
    for (const f of files) {
      if ((await ctx.storage.stat(f)) !== null) throw new InternalError('Voice file still present after delete');
    }
    const removedPieces = new Set(pieces);
    if ((await ctx.storage.listPieces(sessionId)).some((p) => removedPieces.has(p.path))) {
      throw new InternalError('Voice pieces still present after delete');
    }

    // The fact of the deletion outlives the file. Ids and a reason code only.
    for (const a of artifacts) await ctx.store.recordArtifactDeleted(a, sessionId, `consult_voice_${reason}`);

    const updated = await ctx.store.updateCapture(sessionId, ['pending_deletion'], {
      state: 'deleted',
      deleted_at: ctx.now.toISOString(),
      deleted_reason: reason,
    });
    if (!updated) {
      const fresh = await ctx.store.getCapture(sessionId);
      if (fresh?.state === 'deleted') return 'raced'; // an overlapping run marked it first
      throw new InternalError('Capture state changed during delete');
    }

    await ctx.store.writeLedger({
      ...ledgerBase,
      status: 'completed',
      metadata: { reason, files: artifacts.length, pieces: pieces.length },
    });
    logger.info(
      { correlationId: ctx.correlationId, sessionId, reason, files: artifacts.length, pieces: pieces.length },
      'consult_voice_deleted',
    );
    return reason;
  } catch (err) {
    await ctx.store
      .writeLedger({ ...ledgerBase, status: 'failed', metadata: { reason, error: 'delete_failed' } })
      .catch(() => undefined);
    logger.error(
      { correlationId: ctx.correlationId, sessionId, reason, error: errorCode(err) },
      'consult_voice_delete_failed',
    );
    throw err;
  }
}

async function deletePending(ctx: Ctx, out: VoiceCleanupResult): Promise<void> {
  const pending = await ctx.store.listPendingDeletion(VOICE_CLEANUP_BATCH);
  for (const sessionId of pending) {
    try {
      const outcome = await deleteCapture(ctx, sessionId);
      if (outcome === 'not_kept') out.deleted.notKept += 1;
      else if (outcome === 'patient_withdrew') out.deleted.patientWithdrew += 1;
    } catch {
      out.deleted.failed += 1;
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Orphan pieces
// ---------------------------------------------------------------------------

async function sweepOrphanPieces(ctx: Ctx, out: VoiceCleanupResult): Promise<void> {
  const nowMs = ctx.now.getTime();
  // No piece is accepted after the grace, and nothing can start capturing
  // again once the consult has ended, so pieces past it are leftovers.
  const endedBefore = new Date(nowMs - VOICE_LATE_PIECE_GRACE_MS).toISOString();
  const endedAfter = new Date(nowMs - VOICE_ORPHAN_LOOKBACK_MS).toISOString();

  const candidates = new Set(await ctx.store.listRecentlyEnded(endedAfter, endedBefore, VOICE_ORPHAN_BATCH));

  // Folders with no capture record at all.
  const folders = await ctx.storage.listSessionFolders();
  const states = await ctx.store.listCaptureStates(folders);
  for (const sessionId of folders) {
    if (candidates.size >= VOICE_ORPHAN_BATCH) break;
    if (states.has(sessionId)) continue;
    const session = await ctx.store.getSession(sessionId);
    const over =
      !session || (ENDED.includes(session.status) && (!session.actualEndedAt || session.actualEndedAt < endedBefore));
    if (over) candidates.add(sessionId);
  }

  for (const sessionId of candidates) {
    try {
      // Re-check: never touch a capture in progress or one the delete step owns.
      const row = await ctx.store.getCapture(sessionId);
      if (row && (row.state === 'capturing' || row.state === 'pending_deletion')) continue;
      const pieces = await ctx.storage.listPieces(sessionId);
      if (pieces.length === 0) continue;
      await ctx.storage.remove(pieces.map((p) => p.path));
      out.orphanPieces.folders += 1;
      out.orphanPieces.removed += pieces.length;
      logger.info(
        { correlationId: ctx.correlationId, sessionId, pieces: pieces.length, hasRecord: row !== null },
        'consult_voice_orphan_pieces_removed',
      );
    } catch (err) {
      out.orphanPieces.failed += 1;
      logger.error(
        { correlationId: ctx.correlationId, sessionId, error: errorCode(err) },
        'consult_voice_orphan_pieces_failed',
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Overdue (BC-10)
// ---------------------------------------------------------------------------

async function reportOverdue(ctx: Ctx, out: VoiceCleanupResult): Promise<void> {
  const nowMs = ctx.now.getTime();
  // A lock at end + 24 h is overdue at end + 26 h.
  const lockedBefore = new Date(nowMs - (VOICE_DELETION_OVERDUE_AFTER_END_MS - VOICE_CHOICE_WINDOW_MS)).toISOString();
  const rows = await ctx.store.listNotKeptOutstanding(lockedBefore, 500);
  const overdue = rows
    .filter((r) => {
      // The consult's end: the lock less the window, or (a withdrawal with
      // no lock) the withdrawal, which is never after the end.
      const end = r.choiceLocksAt
        ? Date.parse(r.choiceLocksAt) - VOICE_CHOICE_WINDOW_MS
        : r.withdrawnAt
          ? Date.parse(r.withdrawnAt)
          : Number.NaN;
      // An unknown age counts as overdue.
      return !Number.isFinite(end) || nowMs - end > VOICE_DELETION_OVERDUE_AFTER_END_MS;
    })
    .map((r) => r.sessionId);
  out.overdue = overdue.length;
  if (overdue.length > 0) {
    logger.error(
      { correlationId: ctx.correlationId, count: overdue.length, sessionIds: overdue.slice(0, 50) },
      'consult_voice_deletion_overdue',
    );
  }
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

/**
 * One run of the clean-up job. Called by `POST /cron/voice-cleanup`. Each
 * step runs even if an earlier one failed, so a broken join never blocks
 * a deletion.
 */
export async function runVoiceCleanupJob(
  correlationId: string,
  deps: ConsultVoiceDeps = {},
): Promise<VoiceCleanupResult> {
  const store = deps.store ?? createSupabaseVoiceCaptureStore();
  const storage = deps.storage ?? createSupabaseVoiceCaptureStorage();
  const now = (deps.now ?? ((): Date => new Date()))();
  const ctx: Ctx = { store, storage, now, correlationId };
  // Only joining a new file needs browser mode. Locking and deleting run in
  // every mode, so a rollback never freezes a deletion (owner, 6 Dec 2026).
  const finishOn = isBrowserRecordingOn();
  const out = emptyResult(!finishOn);

  const steps: Array<[string, () => Promise<void>]> = [
    [
      'finish',
      async (): Promise<void> => {
        if (!finishOn) return;
        out.finished = await runVoiceCaptureFinishJob(correlationId, { ...deps, store, storage, now: (): Date => now });
      },
    ],
    ['lock', (): Promise<void> => lockDueChoices(ctx, out)],
    ['delete', (): Promise<void> => deletePending(ctx, out)],
    ['orphan_pieces', (): Promise<void> => sweepOrphanPieces(ctx, out)],
    ['overdue', (): Promise<void> => reportOverdue(ctx, out)],
  ];
  for (const [name, step] of steps) {
    try {
      await step();
    } catch (err) {
      out.phaseErrors.push(name);
      logger.error({ correlationId, step: name, error: errorCode(err) }, 'consult_voice_cleanup_step_failed');
    }
  }

  logger.info(
    {
      correlationId,
      finishSkipped: out.finishSkipped,
      finished: out.finished.finished,
      lockedKept: out.locked.kept,
      lockedNotKept: out.locked.notKept,
      deletedNotKept: out.deleted.notKept,
      deletedWithdrew: out.deleted.patientWithdrew,
      deleteFailed: out.deleted.failed,
      orphanPiecesRemoved: out.orphanPieces.removed,
      overdue: out.overdue,
      phaseErrors: out.phaseErrors.length,
    },
    'consult_voice_cleanup_run',
  );
  return out;
}
