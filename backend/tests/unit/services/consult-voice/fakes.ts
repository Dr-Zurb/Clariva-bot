/**
 * In-memory store and storage for consult voice tests (bvr-09).
 * They enforce the same state rules the migration's CHECKs enforce, so a
 * service bug that would break the database breaks the tests too.
 */

import type {
  CaptureInsert,
  CapturePatch,
  LedgerEntry,
  PauseEvent,
  StoredPiece,
  VoiceArtifact,
  VoiceCaptureStorage,
  VoiceCaptureStore,
  VoiceSession,
} from '../../../../src/services/consult-voice/store';
import {
  isConsultVoiceStateAllowed,
  type ConsultVoiceCaptureRow,
  type ConsultVoiceErasureState,
} from '../../../../src/types/consult-voice-capture';

/** The 298 columns, held apart from the 296 row like the real select. */
type ErasureCols = Pick<
  ConsultVoiceErasureState,
  'erasure_requested_at' | 'erasure_request_source' | 'erasure_hold_at' | 'erasure_hold_reason'
>;
const NO_ERASURE: ErasureCols = {
  erasure_requested_at: null,
  erasure_request_source: null,
  erasure_hold_at: null,
  erasure_hold_reason: null,
};

export function memoryStore(sessions: VoiceSession[], clock: () => Date = () => new Date()) {
  const sessionMap = new Map(sessions.map((s) => [s.id, { ...s }]));
  const captures = new Map<string, ConsultVoiceCaptureRow>();
  const ledger: Array<LedgerEntry & { at?: string }> = [];
  const artifacts: Array<{ sessionId: string; uri: string; bytes: number }> = [];
  // bvr-12: pause rows written by the pause service, kept apart from the voice ledger.
  const pauseEvents: Array<PauseEvent & { sessionId: string }> = [];
  // bvr-14: archival_history rows and stamped index entries (by artifact id).
  const history: Array<{
    artifactId: string;
    sessionId: string;
    artifactKind: string;
    storageUri: string;
    bytes: number | null;
    reason: string;
    policyId?: string | null;
  }> = [];
  // bvr-18: the 298 columns per session.
  const erasure = new Map<string, ErasureCols>();
  const erasureOf = (id: string): ErasureCols => erasure.get(id) ?? NO_ERASURE;
  const hardDeleted = new Set<string>();
  const artifactId = (uri: string) => `art:${uri}`;

  function check(row: ConsultVoiceCaptureRow): void {
    if (!isConsultVoiceStateAllowed(row.state, row.patient_answer, row.keep)) {
      throw new Error(`CHECK violated: state ${row.state} with answer ${row.patient_answer}`);
    }
    if (row.state === 'declined' && row.capture_started_at) throw new Error('CHECK violated: declined with capture');
    if ((row.patient_answer === 'withdrawn') !== (row.withdrawn_at !== null)) throw new Error('CHECK violated: withdrawn_at');
    if (['awaiting_choice', 'kept'].includes(row.state) && (!row.capture_started_at || !row.capture_ended_at)) {
      throw new Error('CHECK violated: capture times');
    }
    if (row.state === 'awaiting_choice' && !row.choice_locks_at) throw new Error('CHECK violated: lock time');
    // 296 + 298: deleted has a time and a reason that fits the facts.
    if ((row.state === 'deleted') !== (row.deleted_at !== null) || (row.state === 'deleted') !== (row.deleted_reason !== null)) {
      throw new Error('CHECK violated: deleted time and reason');
    }
    const e = erasureOf(row.session_id);
    const fits =
      row.deleted_reason === null ||
      (row.deleted_reason === 'patient_withdrew' && row.patient_answer === 'withdrawn') ||
      (row.deleted_reason === 'not_kept' && row.patient_answer === 'yes' && !row.keep) ||
      (row.deleted_reason === 'retention_expired' && row.patient_answer === 'yes' && row.keep) ||
      (row.deleted_reason === 'patient_erasure' && row.patient_answer === 'yes' && row.keep && e.erasure_requested_at !== null);
    if (!fits) throw new Error(`CHECK violated: deleted_reason ${row.deleted_reason}`);
    checkErasure(row, e);
  }

  // 298: a request only on a record with a file; a hold only while kept.
  function checkErasure(row: Pick<ConsultVoiceCaptureRow, 'state'>, e: ErasureCols): void {
    if ((e.erasure_requested_at === null) !== (e.erasure_request_source === null)) throw new Error('CHECK violated: erasure request');
    if (e.erasure_requested_at !== null && !['awaiting_choice', 'kept', 'pending_deletion', 'deleted'].includes(row.state)) {
      throw new Error('CHECK violated: erasure request state');
    }
    if ((e.erasure_hold_at === null) !== (e.erasure_hold_reason === null)) throw new Error('CHECK violated: erasure hold');
    if (e.erasure_hold_at !== null && row.state !== 'kept') throw new Error('CHECK violated: hold only while kept');
  }

  function erasureState(id: string): ConsultVoiceErasureState | null {
    const r = captures.get(id);
    if (!r) return null;
    return { session_id: id, state: r.state, patient_answer: r.patient_answer, keep: r.keep, ...erasureOf(id) };
  }

  const store: VoiceCaptureStore & {
    sessions: typeof sessionMap;
    captures: typeof captures;
    ledger: typeof ledger;
    artifacts: typeof artifacts;
    pauseEvents: typeof pauseEvents;
    history: typeof history;
    hardDeleted: typeof hardDeleted;
    erasure: typeof erasure;
  } = {
    sessions: sessionMap,
    captures,
    ledger,
    artifacts,
    pauseEvents,
    history,
    hardDeleted,
    erasure,
    async getSession(id) {
      const s = sessionMap.get(id);
      return s ? { ...s } : null;
    },
    async getCapture(id) {
      const r = captures.get(id);
      return r ? { ...r } : null;
    },
    async insertCapture(row: CaptureInsert) {
      if (!captures.has(row.session_id)) {
        const full: ConsultVoiceCaptureRow = {
          id: `cap-${row.session_id}`,
          withdrawn_at: null,
          capture_started_at: null,
          capture_ended_at: null,
          duration_seconds: null,
          bytes: null,
          has_gaps: false,
          gap_seconds: null,
          keep: false,
          choice_by: null,
          choice_at: null,
          choice_locks_at: null,
          deleted_at: null,
          deleted_reason: null,
          created_at: clock().toISOString(),
          updated_at: clock().toISOString(),
          ...row,
        };
        check(full);
        captures.set(row.session_id, full);
      }
      return { ...captures.get(row.session_id)! };
    },
    async updateCapture(id, fromStates, patch: CapturePatch) {
      const r = captures.get(id);
      if (!r || !fromStates.includes(r.state)) return null;
      // Like the table's updated_at trigger.
      const next = { ...r, ...patch, updated_at: clock().toISOString() } as ConsultVoiceCaptureRow;
      check(next);
      captures.set(id, next);
      return { ...next };
    },
    async writeLedger(entry) {
      // Stamped like the table's created_at default.
      ledger.push({ ...entry, at: clock().toISOString() });
    },
    async listStretches(id) {
      return Array.from(
        new Set(
          ledger
            .filter((e) => e.sessionId === id && e.action === 'voice_capture_started' && e.status === 'completed')
            .map((e) => Number(e.metadata?.stretch)),
        ),
      ).sort((a, b) => a - b);
    },
    async listStretchRegistrations(id) {
      const out = new Map<number, string>();
      for (const e of ledger) {
        if (e.sessionId !== id || e.action !== 'voice_capture_started' || e.status !== 'completed') continue;
        const s = Number(e.metadata?.stretch);
        if (!out.has(s)) out.set(s, e.at ?? clock().toISOString());
      }
      return Array.from(out.entries())
        .map(([stretch, registeredAt]) => ({ stretch, registeredAt }))
        .sort((a, b) => a.stretch - b.stretch);
    },
    async listPauseEvents(id) {
      return pauseEvents.filter((e) => e.sessionId === id).map(({ action, status, at }) => ({ action, status, at }));
    },
    async latestAttestationVersion() {
      return 'att-v1';
    },
    async listUnfinished(endedBefore, limit) {
      return Array.from(captures.values())
        .filter((c) => c.state === 'capturing')
        .filter((c) => {
          const s = sessionMap.get(c.session_id);
          return !!s && ['ended', 'cancelled', 'no_show'].includes(s.status) && !!s.actualEndedAt && s.actualEndedAt < endedBefore;
        })
        .slice(0, limit)
        .map((c) => c.session_id);
    },
    async indexArtifact(sessionId, uri, bytes) {
      if (!artifacts.some((a) => a.sessionId === sessionId && a.uri === uri)) artifacts.push({ sessionId, uri, bytes });
    },
    async updateChoice(id, fromStates, expectKeep, notLockedAt, patch) {
      const r = captures.get(id);
      if (!r || !fromStates.includes(r.state) || r.patient_answer !== 'yes' || r.keep !== expectKeep) return null;
      if (r.choice_locks_at && r.choice_locks_at <= notLockedAt) return null;
      return store.updateCapture(id, fromStates, patch);
    },
    async listLockDue(asOf, limit) {
      return Array.from(captures.values())
        .filter((c) => c.state === 'awaiting_choice' && !!c.choice_locks_at && c.choice_locks_at <= asOf)
        .sort((a, b) => a.choice_locks_at!.localeCompare(b.choice_locks_at!))
        .slice(0, limit)
        .map((c) => c.session_id);
    },
    async updateDueChoice(id, keep, asOf, patch) {
      const r = captures.get(id);
      if (!r || r.state !== 'awaiting_choice' || r.keep !== keep || !r.choice_locks_at || r.choice_locks_at > asOf) return null;
      return store.updateCapture(id, ['awaiting_choice'], patch);
    },
    async listPendingDeletion(limit) {
      return Array.from(captures.values())
        .filter((c) => c.state === 'pending_deletion')
        .slice(0, limit)
        .map((c) => c.session_id);
    },
    async listNotKeptOutstanding(lockedBefore, limit) {
      return Array.from(captures.values())
        .filter(
          (c) =>
            c.state === 'pending_deletion' ||
            (c.state === 'awaiting_choice' && !c.keep && !!c.choice_locks_at && c.choice_locks_at < lockedBefore),
        )
        .slice(0, limit)
        .map((c) => ({ sessionId: c.session_id, state: c.state, choiceLocksAt: c.choice_locks_at, withdrawnAt: c.withdrawn_at }));
    },
    async listVoiceArtifacts(sessionId) {
      return artifacts
        .filter((a) => a.sessionId === sessionId && !hardDeleted.has(artifactId(a.uri)))
        .map((a): VoiceArtifact => ({ id: artifactId(a.uri), storageUri: a.uri, bytes: a.bytes }));
    },
    async recordArtifactDeleted(artifact, sessionId, reason, policyId = null) {
      if (!history.some((h) => h.artifactId === artifact.id)) {
        history.push({
          artifactId: artifact.id,
          sessionId,
          artifactKind: 'consult_voice',
          storageUri: artifact.storageUri,
          bytes: artifact.bytes,
          reason,
          policyId,
        });
      }
      hardDeleted.add(artifact.id);
    },
    async listCaptureStates(ids) {
      const out = new Map<string, ConsultVoiceCaptureRow['state']>();
      for (const id of ids) {
        const c = captures.get(id);
        if (c) out.set(id, c.state);
      }
      return out;
    },
    async listRecentlyEnded(endedAfter, endedBefore, limit) {
      return Array.from(captures.values())
        .filter((c) => c.state !== 'capturing' && c.state !== 'pending_deletion')
        .filter((c) => {
          const s = sessionMap.get(c.session_id);
          return !!s?.actualEndedAt && s.actualEndedAt >= endedAfter && s.actualEndedAt < endedBefore;
        })
        .slice(0, limit)
        .map((c) => c.session_id);
    },
    async getErasureState(id) {
      return erasureState(id);
    },
    async listErasureStates(ids) {
      const out = new Map<string, ConsultVoiceErasureState>();
      for (const id of ids) {
        const e = erasureState(id);
        if (e) out.set(id, e);
      }
      return out;
    },
    async updateKept(id, held, patch) {
      const r = captures.get(id);
      const e = erasureOf(id);
      if (!r || r.state !== 'kept' || (e.erasure_hold_at !== null) !== held) return false;
      const { erasure_hold_at, erasure_hold_reason, ...rowPatch } = patch;
      const nextE: ErasureCols = {
        ...e,
        ...(erasure_hold_at !== undefined ? { erasure_hold_at } : {}),
        ...(erasure_hold_reason !== undefined ? { erasure_hold_reason } : {}),
      };
      const next = { ...r, ...rowPatch, updated_at: clock().toISOString() } as ConsultVoiceCaptureRow;
      const prevE = erasure.get(id);
      erasure.set(id, nextE);
      try {
        check(next);
      } catch (err) {
        if (prevE) erasure.set(id, prevE);
        else erasure.delete(id);
        throw err;
      }
      captures.set(id, next);
      return true;
    },
    async requestErasure(id, source, at) {
      const r = captures.get(id);
      if (!r || !['awaiting_choice', 'kept'].includes(r.state) || erasureOf(id).erasure_requested_at !== null) return false;
      erasure.set(id, { ...erasureOf(id), erasure_requested_at: at, erasure_request_source: source });
      return true;
    },
    async listErasureRequests(limit) {
      return Array.from(captures.keys())
        .map((id) => erasureState(id)!)
        .filter((e) => e.erasure_requested_at !== null && (e.state === 'awaiting_choice' || e.state === 'kept'))
        .sort((a, b) => a.erasure_requested_at!.localeCompare(b.erasure_requested_at!))
        .slice(0, limit);
    },
  };
  return store;
}

export function memoryStorage() {
  const objects = new Map<string, { data: Buffer; contentType?: string }>();
  const minted: string[] = [];
  const storage: VoiceCaptureStorage & { objects: typeof objects; minted: string[]; put(path: string, data: Buffer): void } = {
    objects,
    minted,
    put(path, data) {
      objects.set(path, { data });
    },
    async createUploadUrl(path) {
      minted.push(path);
      return { path, token: `tok-${minted.length}` };
    },
    async stat(path) {
      return objects.get(path)?.data.length ?? null;
    },
    async listPieces(sessionId) {
      const out: StoredPiece[] = [];
      for (const [path, obj] of objects) {
        const m = path.match(/^([^/]+)\/pieces\/(\d+)\/(\d{6})\.(webm|mp4|ogg)$/);
        if (!m || m[1] !== sessionId) continue;
        out.push({ path, stretch: Number(m[2]), seq: Number(m[3]), ext: m[4], bytes: obj.data.length });
      }
      return out.sort((a, b) => a.stretch - b.stretch || a.seq - b.seq);
    },
    async download(path) {
      const o = objects.get(path);
      if (!o) throw new Error('missing');
      return o.data;
    },
    async upload(path, data, contentType) {
      objects.set(path, { data, contentType });
    },
    async remove(paths) {
      for (const p of paths) objects.delete(p);
    },
    async listSessionFolders() {
      return Array.from(new Set(Array.from(objects.keys()).map((p) => p.split('/')[0]))).sort();
    },
  };
  return storage;
}
