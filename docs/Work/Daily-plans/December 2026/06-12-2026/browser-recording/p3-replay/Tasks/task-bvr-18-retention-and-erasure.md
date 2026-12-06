# Task bvr-18: Retention and erasure cover kept voice

## 📋 Task Overview

Prove that a kept browser recording is deleted at the end of its retention period. Give an operator a logged way to delete one kept recording when a patient asks for erasure. Make a patient's account deletion raise that request. The retention and account-deletion jobs exist; neither has ever handled a file in our own storage, and neither has ever deleted anything for real.

**Program / Phase:** browser-recording · Phase 3 (replay)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-7, BR-10, BR-18
**Batch:** [`plan-p3-browser-recording-replay-batch.md`](../plan-p3-browser-recording-replay-batch.md) — BP-6, BP-8
**Execution order:** [`EXECUTION-ORDER-p3-browser-recording-replay.md`](./EXECUTION-ORDER-p3-browser-recording-replay.md)
**Estimated Time:** 7 hours
**Status:** 🟡 **CODE DONE 2026-12-06**. Migration `298` applied by the owner and the CONTRACTS text added, both 6 Dec 2026. 4.1 wired 6 Dec 2026. Owner residuals: 1.2 (lawyer, then a migration), 1.4 (needs a separate test database), 3.3 (lawyer).

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `workers/recording-archival-worker.ts`: the hide phase always runs at 90 days. The hard-delete phase is a dry run unless `ARCHIVAL_HARD_DELETE_ENABLED` is set. `computeRetentionCutoff` (~L349), `classifyStorageUri` (~L821), and `destroyArtifactMedia` (~L862), which can already delete an object in our own storage.
  - `regulatory_retention_policy`, seeded by migration `058`: India general 3 years, children until age 21, gynaecology 7 years.
  - Account deletion: `workers/account-deletion-worker.ts` writes revocation entries and builds an erasure plan (`recording-erasure-service.ts`). Media is destroyed only when the archival flag is on. Today retention outranks erasure (REC5-D7). BR-18 changes that for voice.
  - `account-deletion-pii-scrub.ts` leaves recordings in place on purpose.
  - The archival runbook and `GET /api/v1/admin/archival-preview`.
- ❌ **What's missing:** Any test of these jobs against a file in our storage. Any way to delete one recording on request.
- ⚠️ **Notes:**
  - The revocation entry written at account deletion uses a path pattern (`recordings/patient_<id>/…`) that no real file has ever matched. Check what our files need for revocation to bite.
  - The owner's answer (6 Dec 2026): 3 years for an adult, until age 21 for a child, no separate rule by speciality. The seeded values also hold 7 years for gynaecology. A lawyer confirms before anything changes.
  - Transcripts have no deletion path at all. That stays out of scope: transcripts are no longer made (BR-2). List it as a residual.

**Scope Guard:**
- Expected files touched: the archival worker, the erasure service, the account-deletion worker, the archival runbook, tests
- `ARCHIVAL_HARD_DELETE_ENABLED` stays false in production (BP-6)
- No change to how Twilio recordings are deleted
- No change to the 24-hour clean-up (`bvr-14`)
- No erasure button for the patient or the doctor (BP-8)

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §F, §K · the [archival runbook](../../../../../../../Reference/engineering/operations/setup/recording-archival-activation-runbook.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — permanent deletion of part of the medical record
  - [x] **RLS verified?** N/A — server only
- [x] **Any PHI in logs?** No. Ids, counts, and outcomes only.
- [x] **External API or AI call?** N for our files
- [x] **Retention / deletion impact?** Y — this is retention

---

## ✅ Task Breakdown

### 1. Retention
- [x] 1.1 A kept browser recording gets the right cutoff from the policy table: an adult, and a child
- [ ] 1.2 **Owner residual.** The gynaecology 7-year row: the owner chose no separate rule. After the lawyer confirms, align the policy table. That needs a migration, which the owner applies. Until then leave the seeded values.
- [x] 1.3 The dry run lists a recording that is past its cutoff
- [ ] 1.4 **Owner residual, not run** (no separate test database). Steps: runbook §10.6. On a test server with deletion on: the object is removed from our bucket, `archival_history` has the row, and the index entry is stamped deleted
- [x] 1.5 The capture record and the timeline then say "deleted at the end of retention"
- [x] 1.6 The 24-hour job and the retention job never act on the same file

### 2. Erasure at the patient's request (BR-18, BP-8)
- [x] 2.1 A guarded operator action deletes one kept recording. The object is removed from storage. The index entry and the capture record say "deleted at the patient's request". `archival_history` and the ledger hold the reason and who did it.
- [x] 2.2 It refuses when the recording is held for a complaint or a claim. Say how an operator sets and clears that hold. Both are logged.
- [x] 2.3 The notes, the prescription, and the rest of the consult are untouched
- [x] 2.4 It does not depend on `ARCHIVAL_HARD_DELETE_ENABLED`
- [x] 2.5 The steps are in the runbook: the request reaches the Grievance Officer, the doctor is asked about any complaint or claim, the operator deletes, and the patient is told it is done

### 3. Account deletion
- [x] 3.1 A patient's account deletion cuts that patient's access to their kept recordings at once
- [x] 3.2 It raises an erasure request for each kept recording, handled as in section 2. It does not delete the voice by itself, because the doctor must be asked first.
- [x] 3.3 **Decided by the owner 6 Dec 2026 (option a, lawyer to confirm); see Notes.** A doctor's account deletion: say what happens to their patients' kept recordings today, and whether that is right. If it is not clear, stop and ask.

### 4. The 90 days
- [x] 4.1 **Wired 6 Dec 2026 by the parent session.** One source of truth for the patient's 90-day window, used by both replay and the hide phase

### 5. Runbook and tests
- [x] 5.1 The archival runbook covers our storage and the erasure steps, and says the 24-hour clean-up is a separate job
- [x] 5.2 Unit tests for each case above
- [x] 5.3 Backend type-check and lint

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- For voice, a patient's erasure request wins over retention unless a hold is set (BR-18). Every hold and every deletion is recorded.
- The operator action runs on the server and is guarded like the scheduler routes. No doctor or patient screen can reach it.
- The retention years wait for the lawyer. Do not change the seeded values before that.
- A deletion is logged and the log is kept.

---

## ✅ Acceptance & Verification Criteria

- [ ] (owner, §1.4) On a test server, a kept recording past its cutoff is deleted from storage and logged
- [x] An erasure request handled by hand removes the voice from storage, leaves the notes, and is logged
- [x] A recording on hold cannot be deleted by the operator action
- [x] An erased patient cannot get a link
- [x] Production still deletes nothing at the end of retention until the owner turns it on

---

## 📝 Notes

### 2026-12-06: code done (side session for the parent). Nothing committed; migration `298` not applied.

Ticked items are proved by unit tests, not on a server. Nothing was run against a database or a bucket.

**What changed**

- `backend/migrations/298_consult_voice_retention_and_erasure.sql` (new, not applied; after `296`):
  - Columns: `erasure_requested_at`, `erasure_request_source` (`patient_request` or `account_deletion`), `erasure_hold_at`, `erasure_hold_reason` (`complaint` or `claim`).
  - Checks: a request only on a record that has or had a file. A hold only on a `kept` record, so a held record can never be marked deleted.
  - `deleted_reason` adds `retention_expired` (needs a yes and keep) and `patient_erasure` (needs a yes, keep and a request on file).
  - Five ledger actions: `voice_deleted_retention`, `voice_deleted_patient_erasure`, `voice_erasure_requested`, `voice_erasure_hold_set`, `voice_erasure_hold_cleared`.
  - The 296 state rule is untouched: a kept record still cannot be `pending_deletion`.
- `backend/src/services/consult-voice/kept-voice.ts` (new): the one place a kept file is deleted.
  - The steps: gate, `attempted` ledger row, re-check, remove, verify gone, `archival_history` with the policy id, index stamp, record `deleted`, `completed` ledger row.
  - Also: the erasure request, the hold set and clear, the list of open requests, and the retention gate.
  - It reads no archival flag.
- `consult-voice/store.ts`: new store methods. The erasure columns use their own select, so capture keeps working before `298` is applied. `history` takes the policy id.
- `consult-voice/keep-status.ts`: two new statuses, `deleted_retention` and `deleted_on_request`.
- `patient-consult-timeline-service.ts`: the voice select reads `deleted_reason`, so the timeline shows those two statuses.
- `workers/recording-archival-worker.ts`:
  - The hard-delete scan keeps a `consult_voice` entry only when its record is kept and not held. A file with no record is logged as an error and never deleted.
  - A real run hands voice to `deleteKeptVoice` (reason `retention_expired`), still behind `ARCHIVAL_HARD_DELETE_ENABLED`.
  - The hide phase is unchanged.
- `services/recording-erasure-service.ts`:
  - The plan lists voice sessions (`voiceSessionIds`) and never plans to delete voice.
  - Apply refuses if a voice artifact reaches it.
  - The result carries `voice_sessions` and `voice_erasure_requested`.
- `workers/account-deletion-worker.ts`: after the revocation entries, it raises one erasure request per voice session (source `account_deletion`). A failure stops the finalize, and the cron retries. It never deletes voice, whatever the flag.
- New admin routes, `controllers/admin-consult-voice-controller.ts` and `routes/api/v1/admin-consult-voice.ts`, mounted at `/api/v1/admin/consult-voice`. They sit behind `requireAdminJwtOrSecret`, like the admin archival routes. No doctor or patient path (BP-8).
- Frontend, so a deleted kept record does not show a tick:
  - `lib/voice-capture/client.ts`: the status union.
  - `components/voice-capture/VoiceKeepChoice.tsx`: two lines of copy, and the gaps line shows only while open or kept.
  - `components/patients-v2/ConsultTimelinePane.tsx`: two chips.
- Docs: the runbook §1, §4 (item 5), §6 and the new §10; `DB_SCHEMA.md` (migration 298).
- Not touched: `recording-access-service.ts`, the replay handlers, `CONTRACTS.md`, the 24-hour clean-up, and the Twilio deletion path.

**§1.6, why the two jobs never meet.**
- The 24-hour job deletes only `pending_deletion`.
- Retention and erasure delete only `kept`.
- The 296 check forbids a kept record from ever being `pending_deletion`.
- The retention gate drops every voice entry that is not kept.
- `deleteKeptVoice` re-checks right before removing.
- Tests run both jobs side by side; each deletes only its own file. A request or a hold on a kept record never lets the clean-up touch it.

**§3.1, the exact revocation rule (for bvr-16's check).** This differs from the brief's suggested path entry.
- The account-deletion worker writes **no** `consult-voice/<session id>/` entry. bvr-16's `isVoiceRevoked` applies any prefix that matches the storage path, or contains the session id, to **every** caller. That would lock the doctor out before the erasure request is handled, and bvr-16 says the doctor keeps access until then.
- The patient is cut by two things bvr-16 already checks for a patient caller only:
  - the `recordings/patient_<patientId>/` entry, which the worker has always written at finalize;
  - `hasOpenAccountDeletion(patientId)`, which refuses from the moment deletion is requested.
- So: patient caller and (`recordings/patient_<patientId>/` present, or an open account deletion) → revoked. Doctor → not revoked until an operator erases the file, after which there is no file.
- If bvr-16 changes either check, this rule must change with it. A test pins that only `recordings/patient_<id>/` is written.

**What ran (2026-12-06)**
- Backend jest, focused: 16 suites, 276 tests, all pass. Suites:
  - the archival worker, the account-deletion worker, the erasure service
  - the `consult-voice/` folder (including `kept-voice.test.ts`, 27 tests)
  - the timeline, migrations 296 and 298, the voice-cleanup cron
  - the admin controller, require-admin, regulatory retention, the PII scrub
- bvr-16's suites with these changes: 6 suites, 122 tests, all pass.
- Final combined rerun, after the docs were written: the two sets together, 23 suites, 413 tests, all pass. Backend `tsc --noEmit` clean.
- Backend `tsc --noEmit`: clean.
- ESLint on the touched backend files: 0 errors. 32 warnings, all explicit-return-type on `store.ts` methods, following the file's existing pattern.
- Frontend:
  - vitest on `voice-keep.test.tsx` and `ConsultTimelinePane.test.tsx`: 38 pass.
  - `tsc`: still at the 137-error baseline, none in the touched files.
- Not run: anything on a server, a database or a bucket (§1.4). Not a full suite.

**CONTRACTS.md text: approved by the owner 6 Dec 2026 and added** ("Admin consult voice (bvr-18)"), with one added sentence: a hold blocks both erasure and the end-of-retention deletion.

- Admin consult voice. All four routes take an admin JWT or `CRON_SECRET`. `:sessionId` is a uuid. `requestRef` matches `^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$` and is a ticket reference, never patient detail. Bodies are strict.
  - `GET /api/v1/admin/consult-voice/erasure-requests?limit=1..200` (default 50) → `200 { items: [{ sessionId, state, source, requestedAt, held, holdReason }] }`
  - `POST /api/v1/admin/consult-voice/:sessionId/erase`, body `{ requestRef, doctorAsked: true }` → `200 { sessionId, deleted: true, files, pieces }`
  - `POST …/:sessionId/hold`, body `{ requestRef, reason: "complaint" | "claim" }` → `200 { sessionId, held: true, holdReason }`
  - `POST …/:sessionId/hold/clear`, body `{ requestRef }` → `200 { sessionId, held: false, holdReason: null }`
  - Errors: `400` validation; `404` no capture record; `409` with `details.code`, one of `VOICE_ERASURE_HELD`, `VOICE_ERASURE_CHOICE_OPEN`, `VOICE_ERASURE_NOT_KEPT`, `VOICE_ERASURE_ALREADY_DELETED`, `VOICE_HOLD_NOT_KEPT`, `VOICE_HOLD_ALREADY_SET`, `VOICE_HOLD_NOT_SET`.
- The voice keep `status` and the timeline's `voice.status` gain `deleted_retention` and `deleted_on_request`. `not_kept` stays for every other deletion.

**Residuals and owner decisions**

1. **§1.2 policy table (blocks the flip).**
   - The policy is looked up by the doctor's country and specialty. The age-21 rule is on the India `pediatrics` row only.
   - So a child seen by any other doctor gets `IN/*` 3 years and is deleted too early under the owner's rule.
   - After the lawyer confirms: a migration putting `retention_until_age = 21` on `IN/*`, and the gynaecology row aligned. Recorded in runbook §4 item 5.
2. **Date of birth.** The account-deletion PII scrub clears the date of birth, so a child's cutoff falls back to years. This is covered for now, because account deletion also raises an erasure request that a person handles.
3. **§1.4** has not been run: there is no separate test database. Steps are in runbook §10.6.
4. **A hold also blocks the retention delete.** Confirmed by the owner 6 Dec 2026.
5. **A narrow race.** If a hold lands between the final re-check and the record update, the file is gone but the record stays `kept`. It is logged as an error (`consult_voice_kept_delete_record_not_marked`); the 298 check refuses `deleted` while held. The runbook says how to settle it.
6. **A request on a record still `awaiting_choice`.** If the doctor does not keep it, the 24-hour job deletes it as `not_kept`, and the request stays on the record.
7. **Operators.** The shared secret records `ops`, not a person. The runbook asks the operator to name themself in the ticket. An admin JWT records the admin's id.
8. **Transcripts** have no deletion path. Out of scope (BR-2).
9. **Migration `298`** applied by the owner, 6 Dec 2026 (the owner's word: "migration applied").
10. **§4.1** done 6 Dec 2026 (parent session). `scanHideCandidates` in `recording-archival-worker.ts` now reads `patientReplayDays`, `patientReplayWindowEndsAt` and `isPatientReplayWindowOpen` from `recording-replay-window.ts`, so the hide day and the last replay day are the same instant. Two behaviour changes: a policy row with no self-serve days now hides at 90 days, not at once; and the boundary instant counts as still open, as in replay. One known difference is left: the hide phase resolves the policy as of today and caches it per country and specialty, while replay resolves it as of the consult's end. They differ only if the policy table changes between those dates. New test: `uses the replay window: a policy with no self-serve days falls back to 90, not 0`. The recording, archival, replay, erasure, account-deletion and consult-voice suites pass together (53 suites, 769 tests); backend tsc is clean.
11. **§3.3, a doctor's account deletion. Owner decision 6 Dec 2026:** option (a). Keep the recordings until retention ends, as part of the medical record, with the policy pinned to the doctor's last country and specialty. Nothing is built now, because no doctor-deletion flow exists. The lawyer must confirm, because COMPLIANCE §F says to cascade-delete; until then COMPLIANCE.md is not changed. The background:
    - Today there is no flow for deleting a doctor's account.
    - The ghost-account sweep deletes only accounts with no appointments, so no recordings.
    - If a doctor's auth user were removed by hand:
      - `consultation_sessions.doctor_id` has no foreign key, so sessions, capture records and files stay.
      - `doctor_settings` cascades, so retention resolves to `*/*` 7 years instead of `IN/*` 3 years.
      - The doctor can no longer reach the files. The patient's 90-day replay and the 24-hour job carry on.
    - COMPLIANCE §F says "cascade delete if doctor account deleted", which conflicts with BR-7 (the recording is part of the medical record).
    - Options:
      - (a) keep until retention as today, but pin the policy to the doctor's last country and specialty;
      - (b) delete with the doctor's account, which conflicts with BR-7;
      - (c) hand custody to the clinic or a named custodian.
    - Nothing was built for this.

---

## 🔗 Related Tasks

- [`bvr-01`](../../p0-decide/Tasks/task-bvr-01-counsel-questions.md) — the retention years
- [`bvr-14`](../../p2-capture/Tasks/task-bvr-14-clean-up-job.md) — the 24-hour deletion
- [`bvr-16`](./task-bvr-16-replay-from-our-storage.md) — revocation at play time

---

**Last Updated:** 2026-12-06
