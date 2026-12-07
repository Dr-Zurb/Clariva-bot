# Task bvr-14: The 24-hour clean-up job

## 📋 Task Overview

Delete, for real, every voice file the doctor did not keep, once its 24 hours are up. Lock the ones that were kept. Finish or clear captures that were abandoned. Log each deletion.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-5, BR-6, BR-10
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — BC-7, BC-8, BC-9, BC-10
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 5 hours
**Status:** 🔄 **CODE DONE** (6 Dec 2026). Waiting on the owner: schedule the route (3.3) and the test-server check (4.3).

**Change Type:**
- [x] **New feature** — a job, its scheduler route, and tests

**Current State:**
- ✅ **What exists:**
  - Scheduler routes in `routes/cron.ts`, each guarded by `verifyCronAuth`. An outside scheduler must call them.
  - The archival worker (`workers/recording-archival-worker.ts`): a hide phase and a hard-delete phase. Hard delete runs as a dry run unless `ARCHIVAL_HARD_DELETE_ENABLED` is set. `destroyArtifactMedia` (~L862) can delete an object in our own storage and records it in `archival_history`.
  - `storage-service.ts` `deleteObject`.
  - Timers inside the server exist only for transcription and for video offers.
- ❌ **What's missing:** Any job that deletes a recording on a short clock.
- ⚠️ **Notes:**
  - Nothing has ever been hard-deleted in this product. This job is the first real deletion of patient audio. Treat it accordingly.
  - If no scheduler calls a route, its job never runs. That is true of the auto-resume and reconcile jobs today.

**Scope Guard:**
- Expected files touched: a new worker, a route in `cron.ts`, `config/env.ts` if a value is needed, the archival runbook, tests
- No change to the retention hard-delete phase or its flag (BC-9)
- Never touches a kept file

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §D, §F · the [archival runbook](../../../../../../../Reference/engineering/operations/setup/recording-archival-activation-runbook.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — permanent deletion of patient voice
  - [x] **RLS verified?** N/A — server only
- [x] **Any PHI in logs?** No. Ids, counts, and outcomes only.
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — this is the deletion

---

## ✅ Task Breakdown

### 1. What the job does on each run
- [x] 1.1 Past the lock time and kept: mark the record locked. Touch nothing else.
- [x] 1.2 Past the lock time and not kept: delete the file from storage, remove its index entry, write `archival_history` with the reason "not kept", write the ledger row, and mark the record deleted
- [x] 1.3 A capture that never finished, on a consult that has ended: join what is there, as `bvr-09` would have, so the doctor still gets the 24 hours
- [x] 1.4 Pieces with no capture record, or left over after a join: delete them
- [x] 1.5 Safe to run twice, and safe if two runs overlap
- [x] 1.6 The patient changed yes to no (BC-14): delete the file and its pieces on the next run, without waiting for the 24 hours. Log it with the reason "the patient withdrew".

### 2. Safety
- [x] 2.1 It never deletes a file whose record says kept. Test this first.
- [x] 2.2 If a deletion fails, the record is not marked deleted, and the next run tries again
- [x] 2.3 An error is logged for any not-kept file older than 26 hours (BC-10)
- [x] 2.4 ~~It runs only when the recording mode is browser.~~ **Changed by the owner, 6 Dec 2026:** locking, deleting (not kept and withdrawn), the piece sweep and the 26-hour error run in every recording mode, so a rollback to `off` or `twilio` never freezes a deletion the patient is owed. Only finishing unfinished captures (1.3) stays browser-mode only. In every mode it does not read `ARCHIVAL_HARD_DELETE_ENABLED` (BC-9), and it never touches a kept file.

### 3. Scheduling
- [x] 3.1 A guarded scheduler route, in the style of the others
- [x] 3.2 Say how often it should be called. At least hourly.
- [ ] 3.3 The owner adds it to the scheduler and confirms it ran. Record the date in Notes.

### 4. Docs and tests
- [x] 4.1 The archival runbook: a section on this job, separate from retention deletion
- [x] 4.2 Unit tests: kept, not kept, never chosen, the patient withdrew, unfinished capture, orphan pieces, failed delete, two runs at once, mode off
- [ ] 4.3 On a test server with a shortened window: a not-kept file is gone from the bucket after the run, and a kept file is still there
- [x] 4.4 Backend type-check and lint

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Deletion means the object is removed from storage. A flag that hides it is not deletion (BR-6).
- The audit trail keeps the fact of the deletion after the file is gone. It never keeps anything about what was said.
- A shortened window is a test-server setting only. Production is 24 hours.

---

## ✅ Acceptance & Verification Criteria

- [x] A not-kept file is gone from storage after its window, and the deletion is in `archival_history` and the ledger (unit tests; the test-server run is 4.3)
- [x] A kept file is never touched (unit tests; the test-server run is 4.3)
- [x] An unfinished capture still reaches the doctor's 24-hour choice
- [ ] The scheduler is calling the route in production, confirmed by the owner

---

## 📝 Notes

**Done 6 Dec 2026 (code). Owner steps open: 3.3 and 4.3.**

**Files:**
- New: `backend/src/workers/consult-voice-cleanup-worker.ts` (`runVoiceCleanupJob`).
- `backend/src/routes/cron.ts`: `POST /cron/voice-cleanup`, guarded by `verifyCronAuth`. It answers `500` when a whole step failed, so the scheduler shows it.
- `backend/src/services/consult-voice/store.ts`: eight store methods for the job (lock scan, conditional lock, pending list, not-kept list, index entries, record a deletion, states by session, recently ended), plus `listSessionFolders` on storage.
- `backend/src/services/consult-voice/constants.ts`: batch sizes, the 26-hour overdue mark, the 7-day piece-sweep window.
- Tests: `tests/unit/services/consult-voice/cleanup-worker.test.ts` (33), `tests/unit/routes/voice-cleanup-cron.test.ts` (4). `fakes.ts` implements the new store methods.
- Docs: archival runbook §9 (this job, separate from retention) and a pointer in §1.
- No migration. No env value. `recording-archival-worker.ts` and `ARCHIVAL_HARD_DELETE_ENABLED` untouched (BC-9).

**How it works (one run):**
1. **Finish.** Calls bvr-09's `runVoiceCaptureFinishJob` (reused, not copied). The lock is 24 hours after the consult ended (§1.3). Browser mode only; every other step runs in every mode (owner, 6 Dec 2026).
2. **Lock.** `awaiting_choice` past `choice_locks_at`: kept → `kept`; not kept or never chosen → `pending_deletion`. The update is conditional on state, `keep` and lock time, so a tick that lands after the scan wins.
3. **Delete.** Only `pending_deletion`, and only when the patient withdrew or `keep` is false (`deletionReasonFor`). The 296 CHECK already makes a kept record impossible in that state; the job checks again.
   1. Ledger `attempted`.
   2. Remove every indexed file, `voice.m4a` even if unindexed, and all pieces.
   3. Check every object is gone (BR-6).
   4. `archival_history` (`consult_voice_not_kept` / `consult_voice_patient_withdrew`, `policy_id` null).
   5. Stamp `hard_deleted_at`.
   6. State `deleted`.
   7. Ledger `completed`.

   Any failure: ledger `failed`, state stays pending, the next run retries (§2.2).
4. **Pieces.** Swept for consults ended more than 2 minutes ago and within 7 days, and for folders with no capture record whose consult is over or missing. Never a capture in progress, never a live consult, never a file.
5. **Overdue.** An error log `consult_voice_deletion_overdue` (ids, count) for a not-kept file 26 hours past its consult (BC-10).

Every step runs even if an earlier one failed. Logs and ledger rows hold session ids, counts and short codes only.

**Decided by the owner, 6 Dec 2026:** "remove its index entry" (1.2) is done by stamping `recording_artifact_index.hard_deleted_at`, as the archival worker does, not by deleting the row. The row holds ids only and keeps the fact of the deletion. The archival worker and any replay skip stamped rows.

**Call frequency (3.2):** every 15 minutes, `*/15 * * * *`. At least hourly. The setup steps are in the archival runbook §9.2.

**What ran (6 Dec 2026):**
- `npx jest tests/unit/services/consult-voice tests/unit/routes/voice-cleanup-cron.test.ts tests/unit/services/recording-mode-off.test.ts`: 93 passed (5 suites).
- After the owner's mode change (same day): the mode test was replaced by nine. In `off` and in `twilio`: a not-kept file is locked and deleted; a withdrawn recording is deleted; a kept file is locked and left alone; an unfinished capture is not finished and its pieces are not touched. In browser mode: captures are finished. Three of them make reading `ARCHIVAL_HARD_DELETE_ENABLED` throw; a deliberate read added to the worker failed exactly those three, and was reverted. The same focused run: 101 passed (5 suites). Backend `tsc --noEmit` is clean.
- The 2.1 tests were written first. Two deliberate breaks were checked: letting the gate delete any state failed 9 tests; dropping the tick re-check on lock failed the late-tick test. Both breaks were reverted.
- `npx tsc --noEmit` (backend): clean.
- ESLint on the touched source files: 0 errors. The new worker has no warnings. The new `store.ts` methods carry the same "missing return type" warnings as bvr-09's existing methods in that object.

**Residuals (honest):**
- **3.3 (owner):** schedule `POST /cron/voice-cleanup` every 15 minutes after the code is deployed (runbook §9.2). Until a scheduler calls it, nothing is ever deleted, and the 26-hour error never fires either. Record the date it first ran here.
- **4.3 (owner):** the test-server check. There is no shortened-window setting: the runbook §9.4 shortens one dummy record's `choice_locks_at` on the test database. That keeps production fixed at 24 hours with no setting that could shorten it by mistake.
- **CONTRACTS.md: approved by the owner, 6 Dec 2026, and added** after the `voice-capture-finish` line. Because of the mode change, `skipped` in the draft became `finishSkipped`: true when the mode is not `browser` and unfinished captures were not joined.
- **Mode: decided by the owner, 6 Dec 2026.** Deletion runs in every mode (see 2.4). What remains: a capture left `capturing` when the mode leaves `browser` is not joined until the mode returns. Its pieces stay until then. If the patient withdrew, they are deleted in any mode.
- **Overlap.** Two runs at once delete once and mark the record once. On the real database, both could still write `archival_history` for the same file, because there is no unique key on `artifact_id`. This is the archival worker's accepted trade-off. The in-memory test shows one row.
- **Late join.** If the finish job could not join a capture for more than 24 hours after the consult (repeated failures), the lock is already past when the file appears, and the next run deletes it as not kept. The doctor's window was lost to the failure. The finish job logs each failure.
- **Stuck live consult.** A capture whose consult never reaches `ended` is never finished or swept. Same as bvr-09.
- **Bucket listing.** The piece sweep lists the bucket's top-level folders each run: one call per 1,000 kept consults. Fine for now; revisit at scale.
- **Pieces of a kept consult older than 7 days** are no longer swept. Pieces only remain if removal failed for 7 days straight, and each failure is logged.
- **Unindexed file with no record.** The sweep never deletes a file, so a `voice.m4a` with no capture record would stay. That needs the record to be removed while the file is unindexed; the index's `ON DELETE RESTRICT` prevents it once indexed.
- The existing cron route tests (for example `ghost-account-sweep-cron.test.ts`) fail to load on this branch: `cron.ts` now imports `patient-message-record-service`, which builds a real Supabase client. That was there before this task. The new route test mocks it.
- Not run: the full backend suite, the browser, a real Supabase bucket.

---

## 🔗 Related Tasks

- [`bvr-09`](./task-bvr-09-upload-and-assemble.md) — the join this job falls back to
- [`bvr-13`](./task-bvr-13-keep-or-discard.md) — the choice this job acts on
- [`bvr-18`](../../p3-replay/Tasks/task-bvr-18-retention-and-erasure.md) — deletion of kept recordings at the end of retention

---

**Last Updated:** 2026-12-06
