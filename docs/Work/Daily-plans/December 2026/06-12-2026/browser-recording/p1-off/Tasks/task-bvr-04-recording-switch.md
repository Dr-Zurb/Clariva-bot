# Task bvr-04: The recording switch, and Twilio records nothing

## 📋 Task Overview

Add one validated config value that says whether consults are recorded. With it off, which is the default, no path starts a Twilio recording, and everything that depends on a recording answers clearly instead of failing.

**Program / Phase:** browser-recording · Phase 1 (off)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-1, BR-15
**Batch:** [`plan-p1-browser-recording-off-batch.md`](../plan-p1-browser-recording-off-batch.md) — BO-1, BO-2, BO-5
**Execution order:** [`EXECUTION-ORDER-p1-browser-recording-off.md`](./EXECUTION-ORDER-p1-browser-recording-off.md)
**Estimated Time:** 5 hours
**Status:** 🟡 **CODE DONE 2026-12-06** — the Twilio check (5.3) needs a test server; `CONTRACTS.md` updated (5.4)

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Video start: `consultation-session-service.ts` `createSession` calls `startAudioOnlyRecording` for every video session (~L145). A failure is logged and the consult goes on.
  - Voice start: `voice-session-twilio.ts` `createSession` calls `applyAudioOnlyRecordingRules` (~L183). A failure stops the call.
  - Changes between text, voice, and video: `modality-transition-executor.ts` (escalate at ~L474, revert at ~L510 and ~L592).
  - Saving video: `recording-escalation-service.ts` and `workers/video-grant-expiry-worker.ts` switch the Twilio rule between audio and audio plus video.
  - Pause: four endpoints in `routes/api/v1/consultation.ts` (~L187–194) and `recording-pause-service.ts`, which needs a Twilio room and changes Twilio rules.
  - The doctor attestation gate: `assertDoctorRecordingAttestation`, called by the two start handlers in `consultation-controller.ts` (~L153, ~L1348).
  - Room creation: `video-session-twilio.ts` `createTwilioRoom` (~L93). It passes no record-on-connect setting.
- ❌ **What's missing:** Any switch. `env.ts` has no value that turns recording off.
- ⚠️ **Notes:**
  - Comments in `twilio-recording-rules.ts` disagree on what Twilio records when a room has no rule (~L57 against ~L283). Read Twilio's current documentation, then prove it (BO-2).
  - The text-to-video change appears to skip the audio-only rule today. Check it. With the switch off it must record nothing either way.

**Scope Guard:**
- Expected files touched: `config/env.ts`, `consultation-session-service.ts`, `voice-session-twilio.ts`, `modality-transition-executor.ts`, `recording-escalation-service.ts`, `recording-pause-service.ts`, the two start handlers, their tests, `backend/.env.example`, `CONTRACTS.md` if an answer changes
- More than five files. That is expected here: recording starts from many places. Anything beyond this list needs approval.
- No frontend (that is `bvr-06`). No transcript change (that is `bvr-05`).

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — whether consult audio exists at all
  - [ ] **RLS verified?** N/A — no table changes
- [x] **Any PHI in logs?** No. Log the session id and the mode only.
- [x] **External API or AI call?** Y — Twilio. Fewer calls than today.
- [x] **Retention / deletion impact?** Y — new consults leave no recording to retain. Old recordings are unchanged.

---

## ✅ Task Breakdown

### 1. The switch
- [x] ✅ 1.1 One validated config value with the values off and twilio. Off when unset (BO-1). Read through validated config only. - **Completed: 2026-12-06**
- [x] ✅ 1.2 Document it in `backend/.env.example` - **Completed: 2026-12-06**

### 2. Starting a consult with the switch off
- [x] ✅ 2.1 Video and voice consults start and no recording begins - **Completed: 2026-12-06**
- [x] ✅ 2.2 A voice consult no longer fails because a recording rule could not be applied - **Completed: 2026-12-06**
- [x] ✅ 2.3 Every change between text, voice, and video leaves recording off - **Completed: 2026-12-06**
- [x] ✅ 2.4 The room records nothing by default. Confirm from Twilio's documentation which room setting or rule guarantees that, and apply it. - **Completed: 2026-12-06**
- [x] ✅ 2.5 The attestation is not required to start a consult - **Completed: 2026-12-06**

### 3. Things that depend on a recording, with the switch off
- [x] ✅ 3.1 Pause, resume, and extend answer with a clear "recording is off" error. They make no Twilio call and write no ledger row. - **Completed: 2026-12-06**
- [x] ✅ 3.2 The recording state endpoint says recording is off - **Completed: 2026-12-06**
- [x] ✅ 3.3 A request to save video is refused the same way. The grant-expiry worker does nothing for such sessions. - **Completed: 2026-12-06**

### 4. The switch set to twilio
- [x] ✅ 4.1 Everything behaves as it does today - **Completed: 2026-12-06**

### 5. Verification
- [x] ✅ 5.1 Unit tests for both values on: video start, voice start, each modality change, pause, save video, the attestation gate - **Completed: 2026-12-06**
- [x] ✅ 5.2 Backend type-check and lint for the touched files - **Completed: 2026-12-06**
- [ ] 5.3 On a test server with the switch off, one video and one voice consult. Then list recordings for both rooms at Twilio: none (BO-2).
- [x] ✅ 5.4 `CONTRACTS.md` updated if any answer changed. Ask for approval first. - **Completed: 2026-12-06** (owner approved; `recordingMode` added to both booking page-info entries)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Business rules in services. Controllers validate and orchestrate (STANDARDS.md).
- Typed `AppError` subclasses and the canonical response helpers for the new refusals.
- No table, column, or endpoint is removed (BO-5).
- The value is read once through validated config. No `process.env` elsewhere.

---

## ✅ Acceptance & Verification Criteria

- [x] With nothing set, no consult is recorded
- [ ] Twilio's list shows no recording for a test video room and a test voice room
- [x] No consult fails to start because of recording
- [ ] Setting the value to twilio restores today's behaviour

---

## 📝 Notes

**6 Dec 2026 — built (not deployed, not committed).**

- **Switch:** `RECORDING_MODE` in `config/env.ts`, `off` | `twilio`, `off` when unset. Every check goes through a new helper, `services/recording-mode.ts` (`getRecordingMode`, `isTwilioRecordingOn`, `assertTwilioRecordingOn`), so Phase 2 adds `browser` in one place. New error `RecordingOffError` (409, `details.code = RECORDING_OFF`) in `utils/errors.ts`.
- **Twilio (2.4, BO-2):** Twilio's docs (rooms resource, recording rules, and the "understanding recordings" tutorial, read 6 Dec 2026) say recording is off by default, but a room created without `RecordParticipantsOnConnect` takes the Console's default; an explicit `false` wins "no matter what the Console specifies". So with `off`, `createTwilioRoom` now sends `recordParticipantsOnConnect: false`, and no rule is ever applied after. With `twilio`, the create call is unchanged. The comment at `twilio-recording-rules.ts` ~L283 ("no rules records all published tracks") is wrong per those docs; left as is (old path, BO-5). Proof at Twilio is still 5.3.
- **Starts:** video baseline (`consultation-session-service.ts`) and voice rules (`voice-session-twilio.ts`) run only with `twilio`. A voice consult can no longer fail on a recording rule with `off`.
- **Modality changes:** voice→video skips the escalate, video→voice and video→text skip the revert, and no recording pointer is written to the modality history (`modality-transition-executor.ts`). Text→video was checked: it never applied the audio-only rule; with `off` the room records nothing either way.
- **Refusals:** pause, resume, extend (`recording-pause-service.ts`) and all seven save-video actions (`recording-escalation-service.ts`) refuse before any database read or Twilio call. The grant-expiry worker returns at once. `GET /recording/state` answers `{ paused: false, recordingMode: 'off' }`.
- **Attestation:** `assertDoctorRecordingAttestation` returns at once with `off`; `GET /recording-attestation` now carries `recordingMode`.
- **Also touched, beyond the listed files (needed for bvr-06; accepted by the owner, 6 Dec 2026):** `video-session-twilio.ts` (room create), `workers/video-grant-expiry-worker.ts`, `post-call-summary-service.ts` (answers `not-recorded` without calling replay availability or Twilio when off), `booking-controller.ts` (both booking page-info answers carry `recordingMode`), `tests/setup.ts`.
- **Tests:** new `tests/unit/services/recording-mode-off.test.ts` (21 tests: defaults, refusals with database and Twilio mocks that throw if touched, attestation, worker, transcription). Off-mode cases added to the voice adapter, room creation, modality executor and post-call summary suites. The older suites now run with `RECORDING_MODE=twilio` and `VOICE_TRANSCRIPTION_ENABLED=true` set in `tests/setup.ts`, because they describe the old path; that is how 4.1 is covered.
- **Checks run:** backend `tsc --noEmit` clean; ESLint clean on every touched source file. Full backend Jest: 60 failed / 5,589 passed, the same 60 as the recorded baseline; none of the 44 failing suites is one this task touched (checked against a clean copy of `HEAD` for the recording suites).
- **5.4 — `CONTRACTS.md` change, approved by the owner and made 6 Dec 2026:** add `recordingMode: 'off' | 'twilio'` to the `GET /api/v1/bookings/slot-page-info` and `GET /api/v1/bookings/public/page-info` entries. The other changed answers (`/consultation/:id/recording/state`, `/recording-attestation`, the 409 `RECORDING_OFF` refusals, and the 409 `TRANSCRIPTION_OFF` on `/visit-narrative/extract`) have no entry in `CONTRACTS.md` today; add them if the owner wants them recorded there.


---

## 🔗 Related Tasks

- [`bvr-05`](./task-bvr-05-transcription-off.md) — the transcript switch
- [`bvr-06`](./task-bvr-06-screens-when-off.md) — reads the mode from the server
- [`bvr-09`](../../p2-capture/Tasks/task-bvr-09-upload-and-assemble.md) — adds the browser value

---

**Last Updated:** 2026-12-06
