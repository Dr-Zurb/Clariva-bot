# Task bvr-08: Storage and the capture record

## 📋 Task Overview

Give consult voice a private place to live, and give each consult a record of its capture: what the patient answered, whether voice was captured, what the doctor chose, when the choice locks, and what happened to the file.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-3, BR-5, BR-6, BR-7, BR-10
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — BC-2, BC-3, BC-7, BC-8, BC-13, BC-14
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 5 hours
**Status:** ✅ **DONE** — migration `296` applied by the owner (6 Dec 2026)

**Change Type:**
- [x] **New feature** — a migration, its test, and the reference docs

**Current State:**
- ✅ **What exists:**
  - `recording_artifact_index` (migration `056`): one row per recording, with a free-text kind and a storage address. Today it holds only Twilio addresses.
  - `archival_history` (`057`): a row for each recording that was deleted.
  - `consultation_recording_audit` (`064`, extended by `071` and `196`): the ledger for recording actions, written as an attempted row then a completed or failed row.
  - `regulatory_retention_policy` (`055`, values in `058`).
  - `storage-service.ts` reads a `<bucket>/<path>` address and can delete that object. The archival worker already uses it for non-Twilio addresses.
  - Bucket migrations to copy the style from: `027`, `051`, `068`, `184`, `212`, `247`.
  - The latest migration on 6 Dec 2026 is `295`.
- ❌ **What's missing:** A bucket for consult audio. Any record of a capture or of a keep choice.
- ⚠️ **Notes:**
  - `DB_SCHEMA.md` and `RLS_POLICIES.md` do not document any of the recording tables above. Document the new ones here. Listing the old ones is `bvr-19`.
  - `consultation_sessions.recording_consent_at_book` and `appointments.recording_consent_*` are dead columns. Do not reuse them. The patient's answer lives on the capture record.
  - `clinical_ai_consents` (migration `291`) records a patient's yes or no per purpose, taken in the waiting room. Read it as the model. Do not store the recording answer in it.
  - The `consultation-attachments` bucket (`051`) lets a live participant upload with their own token. Voice does not follow that pattern (BC-2).

**Scope Guard:**
- Expected files touched: one migration and its unit test, `DB_SCHEMA.md`, `RLS_POLICIES.md`, backend types for the new record
- No service or endpoint (that is `bvr-09` and `bvr-13`)

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md) · [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md) · [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §B, §D, §F, §H

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — where patient voice is stored, and the record of it
  - [ ] **RLS verified?** Y — the doctor reads the capture state of their own consults. Writes are server only. Nobody but the server reads the bucket.
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — this record is what the 24-hour deletion and retention read

---

## ✅ Task Breakdown

### 1. Read first
- [x] 1.1 The recording migrations in order: `049`, `054`–`058`, `064`, `065`, `071`, `196`, `210`. And the bucket migrations listed above.
- [x] 1.2 The migration rules

### 2. The bucket
- [x] 2.1 A private bucket for consult voice. Audio types only. A size limit per object that fits one piece and one whole file at the maximum length (BC-11).
- [x] 2.2 No policy lets a doctor or a patient read, list, write, or delete in it (BC-2)
- [x] 2.3 If the limit must be set by hand in the dashboard, as `027` did, say so in the file and in Notes

### 3. The capture record, one per consult session
- [x] 3.1 Its state: the patient said no, capturing, waiting for the doctor's choice, kept, not kept and deleted, or nothing captured
- [x] 3.2 When capture started and ended, the length, the size, and whether there are gaps
- [x] 3.3 The choice: keep or not, who made it, and when. And the moment the choice locks (BC-8).
- [x] 3.4 The patient's answer for that consult: yes, no, or yes changed to no. When it was given, who gave it (the patient, or a parent or guardian), the language it was shown in, and the notice version. And the doctor's attestation version in force.
- [x] 3.5 New ledger actions for: the patient's answer, a change of answer, capture started, capture stopped, choice made, choice changed, deleted because not kept, deleted because the patient withdrew

### 4. Access
- [x] 4.1 RLS as in the safety gate
- [x] 4.2 The rollback note in the file

### 5. Docs and tests
- [x] 5.1 A migration unit test in the style of the existing ones
- [x] 5.2 `DB_SCHEMA.md` and `RLS_POLICIES.md`: the new record, the new actions, and the bucket
- [x] 5.3 The owner applies the migration. Record the number and the date in Notes.

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The owner applies the migration. Do not apply it.
- A kept or waiting voice file is listed in the existing artifact index (BC-7). Do not build a second list of files.
- Paths and rows hold ids only (BC-3).
- A session with no capture record means nothing was captured. Old sessions need no backfill.

---

## ✅ Acceptance & Verification Criteria

- [ ] A doctor's token cannot read or list the bucket
- [ ] A doctor can read the capture state of their own consult and of no one else's
- [ ] Every state and every choice the product plan names can be stored, including the patient's answer
- [ ] The record cannot say "capturing" for a consult whose patient answer is not yes
- [ ] The reference docs describe what the migration adds

---

## 📝 Notes

**Built 6 Dec 2026 (code done, not applied).** The work was done on Opus 5.5. The routing table puts migrations, RLS and PHI fields on Fable 5.2 at high effort, so a Fable review of `296` before it is applied is recommended.

**Files:**
- `backend/migrations/296_consult_voice_capture.sql`
- `backend/tests/unit/migrations/296-consult-voice-capture.test.ts` (18 tests)
- `backend/src/types/consult-voice-capture.ts`
- `backend/src/types/consultation-recording-audit.ts` (new actions)
- `DB_SCHEMA.md` and `RLS_POLICIES.md`

**What `296` adds:**
- **Bucket `consult-voice`.**
  - Private, with no storage policy at all, so no doctor or patient can read, list, write or delete (BC-2).
  - The size cap and the MIME list are set in SQL, as `256` does, so there is no dashboard step (§2.3).
  - The first folder is the session id. bvr-09 fixes the rest of the path.
- **Table `consult_voice_captures`.** One row per session, with a unique `session_id` that cascades with the session. The voice file is still protected by `recording_artifact_index`, whose RESTRICT blocks deleting a session that has a file.
  - States: `declined`, `not_captured`, `capturing`, `awaiting_choice`, `kept`, `pending_deletion`, `deleted`.
  - The patient's answer is `yes`, `no` or `withdrawn`. Who answered is `patient` or `guardian`. It also stores the notice version, the notice language, the attestation version, and the time of any withdrawal.
  - The capture: start, end, seconds, bytes, `has_gaps` and `gap_seconds`.
  - The choice: `keep` (false by default), `choice_by`, `choice_at` and `choice_locks_at`. `choice_by` has no foreign key, like `consultation_recording_audit.action_by`, so deleting a doctor's account is not blocked.
  - Deletion: `deleted_at`, and `deleted_reason` (`not_kept` or `patient_withdrew`).
  - CHECKs enforce:
    - `capturing`, `awaiting_choice` and `kept` need a yes (BC-13);
    - `declined` needs a no and has no capture times;
    - `kept` needs `keep = true`;
    - a `not_kept` deletion needs `keep = false`;
    - a withdrawal is always deleted as `patient_withdrew` and has a time;
    - `awaiting_choice` and the later states need `choice_locks_at`, except after a withdrawal.
- **RLS.** `consult_voice_captures_select_own_doctor` lets a doctor select the rows for their own sessions. There is no write policy.
- **Ledger.** `recording_audit_action` gains eight values: `voice_patient_answered`, `voice_patient_answer_changed`, `voice_capture_started`, `voice_capture_stopped`, `voice_keep_choice_made`, `voice_keep_choice_changed`, `voice_deleted_not_kept` and `voice_deleted_patient_withdrew`.
  - Pause and resume reuse `recording_paused` and `recording_resumed`.
  - `recording_started` and `recording_stopped` stay reserved for the old Twilio path.
  - The new values are not used in the same file, so `ADD VALUE` is safe inside the transaction (as in `071`).
- **Artifact index.** The `artifact_kind` comment now lists `consult_voice` (BC-7). No schema change.

**Provisional until bvr-03 reports (forward migration to narrow):**
- The MIME list is `audio/webm`, `audio/mp4`, `audio/ogg`.
- The cap is 100 MB per object. Two hours at 32 kbps is about 29 MB, and the server-built file at 48 kbps is about 43 MB. The headroom covers a browser that ignores the requested bitrate.
- Uploads must send the bare MIME type, without `;codecs=`. That is for bvr-09.

**For bvr-09 to decide:** whether each 5-second piece is also indexed in `recording_artifact_index`, or whether pieces are found by the session-id folder prefix. Either way, BC-7 requires that deletion can find every object.

**Verified:**
- The content test passes (18 tests). It checks every state, the BC-13 check, the access rules, that types and SQL match, and that no path, name or free text is stored.
- Backend `tsc --noEmit` is clean.
- Migration, recording and worker suites: 168 of 175 pass. The 7 failing suites are DM-routing and webhook tests that were failing before this work and do not touch this change.

**Not verified:** the SQL has not run against a real Postgres, because none is installed locally. The CHECK logic was reviewed by hand and is mirrored in `isConsultVoiceStateAllowed`. The acceptance checks "a doctor's token cannot read the bucket" and "a doctor reads only their own consults" need the owner's applied database to prove.

**5.3:** The owner applied `296` on 6 Dec 2026. A read-only check the same day found:
- the table exists with 0 rows;
- the bucket is private, with a 100 MB cap and `audio/webm`, `audio/mp4`, `audio/ogg`;
- the anon key reads 0 rows and lists 0 objects.

A doctor-token check waits for the first real row (bvr-09/bvr-13 walk).

---

## 🔗 Related Tasks

- [`bvr-09`](./task-bvr-09-upload-and-assemble.md) — writes pieces and the file
- [`bvr-13`](./task-bvr-13-keep-or-discard.md) — writes the choice
- [`bvr-14`](./task-bvr-14-clean-up-job.md) — deletes what was not kept

---

**Last Updated:** 2026-12-06
