# Task bvr-16: Replay from our storage

## 📋 Task Overview

Let the doctor and the patient hear a kept browser recording, through the same checks, audit trail, limits, and notices that guard Twilio recordings today. The link comes from our own storage and lives a short time.

**Program / Phase:** browser-recording · Phase 3 (replay)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-6, BR-8, BR-9, BR-10, BR-16
**Batch:** [`plan-p3-browser-recording-replay-batch.md`](../plan-p3-browser-recording-replay-batch.md) — BP-1, BP-2, BP-3, BP-5
**Execution order:** [`EXECUTION-ORDER-p3-browser-recording-replay.md`](./EXECUTION-ORDER-p3-browser-recording-replay.md)
**Estimated Time:** 7 hours
**Status:** 🔄 **CODE DONE** (6 Dec 2026). CONTRACTS.md updated (owner approved, 6 Dec 2026). Follow-up fixes 1 and 2 done the same day. No browser check yet: recording is off locally.

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `recording-access-service.ts` `mintReplayUrl` (~L892). In order: policy checks, the video code gate, find the file, prepare it on demand, check revocation, check Twilio says it is ready, write the "granted" audit row, get the link, notify.
  - Policy checks: `runReplayPolicyChecks` (~L821). The patient's 90-day window is computed here from the end of the consult. Doctors have no time limit.
  - Every refusal writes an audit row (`writeDenialAudit`). Audit table: `recording_access_audit`.
  - Notices: `notifyReplayWatcher` (~L691). The patient is told of a doctor's play. The doctor's dashboard shows a patient's play.
  - Endpoints: `POST /:sessionId/replay-token`, `GET /replay/status`, `POST /replay/audio/mint`, `GET /replay/gaps`. Rate limit: 10 links an hour (`replayMintLimiter`).
  - Links live 15 minutes (`SIGNED_URL_TTL_SEC`).
- ❌ **What's missing:** Any path for a file in our own storage.
- ⚠️ **Notes:**
  - Twilio is assumed at several steps: ids must look like Twilio's (~L442, ~L451), the link comes from Twilio (~L1160), the readiness check asks Twilio, the revocation check builds a Twilio address (~L571), and the controller requires a Twilio id (`consultation-controller.ts` ~L1905).
  - `getReplayAvailability` returns "not ready" when raw Twilio tracks exist. That must not apply to our files.
  - Audio replay for old sessions can fall back to the transcript table for the file id (`TRANSCRIPT_AUDIO_FALLBACK_ENABLED`). Leave it as it is.
  - The 90-day "hide" flag set by the archival job is not read by replay. Replay recomputes the window. Keep one source of truth and say which.

**Scope Guard:**
- Expected files touched: `recording-access-service.ts`, the replay handlers in `consultation-controller.ts`, their Zod schemas, a small storage helper for links, `CONTRACTS.md`, tests
- No player (that is `bvr-17`). No retention (that is `bvr-18`).
- No work on the Twilio replay path beyond keeping its existing tests green (BP-5)

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §D, §E · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — who may hear patient voice
  - [x] **RLS verified?** Y — the bucket stays server-read only (no storage policy added). Access is decided by the service, and only then is a link made.
- [x] **Any PHI in logs?** No. Never log a link. Log lines hold the session id, the index entry id, the role and the TTL. Audit rows hold ids, the capture state and the folder prefix `consult-voice/<session>/` (ids only).
- [x] **External API or AI call?** N for browser voice. No Twilio call on this path (tested).
- [x] **Retention / deletion impact?** N here. A deleted file is refused cleanly (`voice_deleted`, 410).

---

## ✅ Task Breakdown

### 1. Who may play
- [x] 1.1 The doctor of the consult, while the tick is on (BP-2)
- [x] 1.2 The patient of the consult, once the choice is locked, until 90 days after the consult ended (BP-3)
- [x] 1.3 Nobody, for a recording that was not kept, was deleted, was erased at the patient's request, or never existed
- [x] 1.4 Each refusal has its own clear reason for the player to show, including "your 90 days have ended, ask your clinic"

### 2. The same guards as today (BP-1)
- [x] 2.1 The access is written to the audit trail before a link is made
- [x] 2.2 Every refusal is written to the audit trail
- [x] 2.3 The same rate limit
- [x] 2.4 The patient is told of a doctor's play. The doctor's dashboard shows a patient's play. The existing de-duplication applies.
- [x] 2.5 Revocation works for our files: an account marked for deletion cannot get a link

### 3. The link
- [x] 3.1 A short-lived link to the file in our storage. No longer than today's 15 minutes.
- [x] 3.2 No "being prepared" state for browser voice. The file is ready or it does not exist.
- [x] 3.3 The status endpoint answers truthfully for browser voice
- [x] 3.4 The paused stretches and gaps come from `bvr-12`'s list

### 4. Verification
- [x] 4.1 Unit tests: each role, before and after the lock, ticked then unticked, day 89 and day 91, not kept, deleted, another doctor, revoked, rate limit, erased at the patient's request
- [x] 4.2 An integration test: a link is made, the audit row exists first, the notice fires once
- [x] 4.3 Backend type-check and lint
- [x] 4.4 `CONTRACTS.md`: the replay endpoints as they now behave. They are not documented there today. Ask for approval first. — Added as "Consult recording replay (bvr-16)", approved by the owner 6 Dec 2026.

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Add our storage as a second source inside the existing checks. Do not copy the checks into a new path (BP-1).
- No check is loosened for Twilio recordings.
- If a check cannot be completed, refuse. The existing revocation check already fails closed.

---

## ✅ Acceptance & Verification Criteria

- [x] The right two people can play a kept recording, and nobody else can
- [x] Nothing can be played that was not kept
- [x] Every play and refusal is audited, and the notices fire
- [x] The existing replay tests still pass

---

## 📝 Notes

### 6 Dec 2026 — what was built

**Design.** Our storage is a second source inside the existing pipeline in `recording-access-service.ts` (BP-1). `mintReplayUrl` and `getReplayAvailability` run the shared checks first (authZ, then the patient's window). Then, if the consult has a row in `consult_voice_captures`, the request is answered from our storage only. If it has no row, the Twilio path runs exactly as before. A capture row exists only for consults captured in browser mode (`setPatientAnswer` requires it), so a consult is one source or the other, never both. Browser voice never reaches the Twilio-only steps: the video code gate, compose on demand, and the Twilio readiness check.

**Who may play (§1).** One rule, `decideVoiceReplay`:
- **Doctor:** `state = kept`. Before the clean-up job locks the choice, the doctor may also play when `state = awaiting_choice`, `keep = true` and the patient's answer is `yes` (BP-2, task 1.1). This is the one case where a state other than `kept` plays; see owner decision 2.
- **Patient:** `state = kept` only, which means the job has locked the choice with the tick on (BP-3). Before that, the patient gets `voice_choice_open` whatever the tick says, so the patient never learns how the tick stands before the lock. Between the lock time and the job's next run (up to 15 minutes), the patient still gets `voice_choice_open`.
- **Anyone else**, including `support_staff`: `not_a_participant`. The 90-day window applies to the patient only, as on the Twilio path.
- **Nothing to play:** `pending_deletion`, or `deleted` with reason `not_kept`/`patient_withdrew` → `voice_not_kept` (404). `deleted` with any other reason (bvr-18's `retention_expired`, `patient_erasure`), or a kept record whose index entry is stamped deleted → `voice_deleted` (410). `declined`, `not_captured`, no index entry, or the object missing from the bucket → `artifact_not_found` (404). `capturing` → `voice_choice_open` for the patient, `artifact_not_found` for the doctor.
- Only an index entry naming exactly `consult-voice/<this session>/voice.m4a` is signed. Any other path is refused.

**Refusal reasons (§1.4).** New codes on `MintReplayErrorCode`: `voice_not_kept` (404), `voice_choice_open` (409), `voice_deleted` (410). Existing codes keep their meaning: `beyond_self_serve_window` (409) is "your 90 days have ended, ask your clinic"; the player (`bvr-17`) writes the copy by code. A patient asking before the consult ended gets `voice_choice_open` on a browser voice consult, never `artifact_not_ready` (§3.2).

**Guards (§2).**
- Audit: the granted row is written before the link (pinned by test: the order is audit, then link, then notice). Every refusal writes a denial row. Browser voice rows carry `metadata.artifact_source = 'consult_voice'` and `metadata.voice_state`. `artifact_ref` is the voice file's `recording_artifact_index` id. Twilio rows are unchanged.
- Rate limit: the same route, `POST /:sessionId/replay/audio/mint`, so the same `replayMintLimiter` (10 links an hour per IP and consult). Tested: the 11th call gets 429.
- Notices: the same `notifyReplayWatcher` with the audit row id, so the existing de-duplication applies. Doctor plays → patient told. Patient plays → doctor dashboard. Each fires once (tested).
- Revocation (§2.5), fail-closed. If any list cannot be read, the request is refused as `revoked`:
  - **Everyone** is refused when a `signed_url_revocation` entry covers the file, the consult's folder (`consult-voice/<session>/`, or any shorter prefix such as `consult-voice/`), or names the session id.
  - **The patient** is also refused when their account has a deletion that was not cancelled (`account_deletion_audit`, pending or finalized), or when the account-deletion prefix `recordings/patient_<id>/` is listed. The doctor keeps access in that case until the erasure request is handled by hand (BR-18, BP-8). See owner decision 3.

**The link (§3).** `createSignedUrl` on the `consult-voice` bucket, 900 seconds, the same `SIGNED_URL_TTL_SEC` as Twilio. The returned `expiresAt` is taken before signing, so it is never later than the link's real end. Before any audit row is written, the object's presence is checked: the file is ready or it does not exist. Neither the link nor the path is logged.

**Status (§3.3).** `GET /replay/status` for browser voice returns `source: 'consult_voice'`, and the same reasons as the mint, never `artifact_not_ready`. When playable it also returns `voice: { durationSeconds, hasGaps, gapSeconds }`, `hasVideo: false` and empty composition lists. It writes no audit row. Twilio sessions now also return `source: 'twilio'`; the rest of their response is unchanged.

**Gaps (§3.4).** `GET /replay/gaps` already used bvr-12's list. Before, it placed the gaps against the capture record only while `RECORDING_MODE` was `browser`. Now it does so whenever the consult has a capture record, so a kept recording still gets its own gaps after the mode changes. With no capture record, the Twilio lookup runs as before.

**The 90-day window, one source of truth.** New module `backend/src/services/recording-replay-window.ts`: `resolvePatientReplayWindow`, `patientReplayDays` (the policy's `patient_self_serve_days`, or 90 when the policy gives none), `patientReplayWindowEndsAt`, `isPatientReplayWindowOpen` (open up to and including its last instant). `runReplayPolicyChecks` now reads the window from this module, for both sources and for the transcript export, with the same result as before. **Wired into the archival worker's hide phase** on 6 Dec 2026 by the parent session (bvr-18 §4.1), with `patientReplayDays(policy)` and `patientReplayWindowEndsAt`, so both agree.

**Files**
- New: `backend/src/services/recording-replay-window.ts`; `backend/src/services/consult-voice/replay-store.ts` (reads the capture record, its index entries, the revocation list and open account deletions; checks the object; makes the link). `store.ts` and `service.ts` are untouched.
- Changed: `recording-access-service.ts` (voice branch, codes, window module); `consultation-controller.ts` (HTTP codes for the three new reasons; `source` and `voice` on the status response; doc comments); `recording-gap-service.ts` (capture bounds in any mode); `transcript-pdf-service.ts` (maps the three new codes defensively; they never reach it).
- Tests, new: `tests/unit/services/recording-access-voice.test.ts` (49), `tests/unit/controllers/consultation-voice-replay-routes.test.ts` (7, real handler and service, plus the limiter), `tests/unit/services/recording-gap-voice-bounds.test.ts` (4), `tests/unit/services/recording-replay-window.test.ts` (3).
- Tests, harness only: `recording-access-service.test.ts` and `recording-artifact-service.test.ts` each gain one `jest.mock` saying their Twilio sessions have no capture record. No assertion changed.

**What ran (6 Dec 2026)**
- Focused: 19 suites, 332 tests pass. That covers the four new files, `recording-access-service`, `recording-artifact-service`, `transcript-pdf-service`, `post-call-summary-service`, `notification-service-mutual-replay`, `video-replay-otp-delivery`, `recording-gap-service`, the gaps-auth, pause-auth, video-revoke and attestation controller tests, all of `consult-voice/`, `voice-cleanup-cron`, `recording-mode-off`, and migration 296.
- `npx tsc --noEmit` (backend): clean.
- ESLint on the six changed source files: clean. Test files are outside the ESLint project for the whole repo, so they are not linted.
- `consultation-transcript-routes.test.ts` fails to load before and after this change: a parse error in `prescription-pdf-service`, which was already there.
- Full backend unit run (`npx jest`), for regressions: 5,821 pass, 60 fail, 34 skipped. That is the known baseline of 60. None of the failing suites touch replay. The controller suites among them (`consultation-transcript-routes`, `-chat-history-token`, `-text-token`) fail to load on the `prescription-pdf-service` parse error. `video-consult-artifact-parity` checks the Twilio video adapter's source.

### Owner decisions (approved 6 Dec 2026)
1. **CONTRACTS.md:** approved. Added as its own section, "Consult recording replay (bvr-16)", after bvr-18's section, and updated for fix 2. The version line was not changed.
2. **The doctor may play before the lock while the tick is on**, as built.
3. **Replay works in every `RECORDING_MODE`**, as built.
4. **Migration 298** has been applied by the owner.
5. **A patient's account deletion cuts off the patient only**, as built. The approval message did not list this one by name. bvr-18 writes no per-consult `consult-voice/<session>/` revocation entry at account deletion (see `account-deletion-worker.ts`), so the two tasks agree: the doctor keeps access until the erasure is handled.

### 6 Dec 2026 — follow-up fixes (owner's request)

**Fix 1: the post-call summary showed no row for a kept browser recording.** Before, `post-call-summary-service.resolveRecordingForSession` returned `not-recorded` whenever Twilio recording was off, `browser` mode included.
- **Now, with Twilio recording off:** it first asks `hasVoiceCaptureRecord` (new, in `recording-access-service.ts`). If the consult has a capture record, `getReplayAvailability` answers with the same replay rules, nothing duplicated.
- **The mapping:**
  - The caller may play → `available`.
  - `revoked`, `beyond_self_serve_window` or `not_a_participant` → `not-available`.
  - Any other browser voice refusal (never captured, not kept, choice still open, deleted) → `not-recorded`, so the row stays hidden.
  - It is never `processing`.
- **Lookup fails:** `not-available`.
- **No capture record:** `not-recorded`, as before.
- **Twilio mode:** unchanged, apart from mapping browser voice reasons the same way.

**Fix 2: unticking during the 24 hours read as "not kept".**
- **The new refusal:** `voice_keep_open` (409), for the doctor only, when the capture is `awaiting_choice`, the answer is `yes`, the tick is off, and the lock time has not passed. It uses bvr-13's `isChoiceLockedAt`.
- **What it carries:** the mint error has `details.locksAt`, and the status response has `keepLocksAt`.
- **After the lock time** (before the job runs), the doctor still gets `voice_not_kept`. The patient still gets only `voice_choice_open`, so they never learn how the tick stands.
- **Frontend:**
  - `lib/api.ts` gains the reason and `keepLocksAt`.
  - `RecordingReplayPlayer.tsx` shows the plain line "Not kept yet. You can tick keep until <date, time>." It is not an alert and not the amber block. It appears both from the status check and from a refusal at play time.

**Files (follow-up):**
- `recording-access-service.ts`: `voice_keep_open`, error `details`, `keepLocksAt`, `hasVoiceCaptureRecord`.
- `consultation-controller.ts`: 409 for `voice_keep_open`, `details` on the mint error, `keepLocksAt` on status.
- `transcript-pdf-service.ts`: one switch case.
- `post-call-summary-service.ts`.
- Tests: `post-call-summary-service.test.ts` (mock gains `hasVoiceCaptureRecord`, plus 11 cases), `recording-access-voice.test.ts`, `consultation-voice-replay-routes.test.ts`.
- Frontend: `lib/api.ts`, `RecordingReplayPlayer.tsx`, `RecordingReplayPlayer.voice.test.tsx` (2 cases).
- `CONTRACTS.md`.

**What ran (follow-up, 6 Dec 2026):**
- **Backend suites:** the recording, replay, archival, erasure, account-deletion, post-call-summary and consult-voice suites, plus the bvr-18 admin controller, voice-cleanup cron, migration 296 and transcript export. 41 suites, 663 tests, all pass.
- **Backend checks:** `npx tsc --noEmit` is clean, and ESLint on the four changed source files is clean.
- **Frontend tests:** the replay player (voice and multi-composition), the gap list, the post-call summary with recording off, the bvr-13 tick tests (`voice-keep.test.tsx`) and `ConsultTimelinePane`. 6 files, 65 tests, all pass.
- **Frontend `tsc --noEmit`:** 137 errors, the baseline. None is in a line this task changed.

### Residuals
- **No browser check.** Recording is off locally, no kept file exists, and the players are `bvr-17`. The acceptance gate's browser items wait for `bvr-17` and a test server.
- **The 90-day module is not yet used by the archival hide phase.** See above; the owner wires it.
- **A storage error while checking the object** (not "absent", but "could not ask") throws 500 with no denial row. That matches how the Twilio path treats provider errors. The revocation lists fail closed and are audited.
- **A link already issued cannot be recalled.** It ends within 15 minutes. This is true of Twilio links today too.
- **Gaps inside the file:** pauses are placed as markers (bvr-12's list). Pieces lost inside a stretch appear only as the totals `hasGaps` and `gapSeconds`, not as positioned markers.
- **The frontend types** (`MintReplayErrorCode`, the status shape) are not updated. That belongs to `bvr-17`.

---

## 🔗 Related Tasks

- [`bvr-13`](../../p2-capture/Tasks/task-bvr-13-keep-or-discard.md) — the choice and the lock
- [`bvr-17`](./task-bvr-17-players.md) — the players
- [`bvr-18`](./task-bvr-18-retention-and-erasure.md) — deletion and revocation

---

**Last Updated:** 2026-12-06
