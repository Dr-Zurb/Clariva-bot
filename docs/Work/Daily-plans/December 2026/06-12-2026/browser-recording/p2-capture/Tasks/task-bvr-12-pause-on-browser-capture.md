# Task bvr-12: Pause and resume on browser recording

## 📋 Task Overview

Make today's Pause work with the browser recorder. Either side can pause. The doctor's recorder stops capturing within a few seconds, and nothing said during the pause is in the saved file.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-12
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md)
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 6 hours
**Status:** 🔄 **CODE DONE** (6 Dec 2026). Waiting on: the auto-resume scheduler (4.1) and the real-call check (5.3).

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Endpoints: pause, resume, extend, and state, under `/api/v1/consultation/:sessionId/recording/` (`routes/api/v1/consultation.ts` ~L187–194). The doctor or the patient may call them.
  - `recording-pause-service.ts`: needs a Twilio room, reads and changes Twilio's recording rule, writes the ledger, and posts a system message to the companion chat. Five reason codes. Auto-resume after five minutes, one extension.
  - The auto-resume job runs only when an outside scheduler calls `POST /cron/recording-auto-resume`. No timer inside the server runs it.
  - Frontend: `RecordingControls` (doctor, with a reason picker), `RecordingPausedIndicator` (banner, and the patient's Pause and Resume), `hooks/useRecordingState.ts`.
  - `recording-gap-service.ts` `listRecordingGaps` builds the list of paused stretches for the player. It reads recording bounds from Twilio.
- ❌ **What's missing:** A pause that does not go through Twilio.
- ⚠️ **Notes:**
  - `useRecordingState` reads the state once, then updates only from companion-chat messages. In the voice cockpit the chat is mounted only when opened, and on the rejoin path it may be missing. There the pause state can be stale. Check this, and do not depend on the chat.
  - `bvr-04` made these endpoints refuse when recording is off. Here they work again when the mode is browser.

**Scope Guard:**
- Expected files touched: `recording-pause-service.ts`, `recording-gap-service.ts`, `useRecordingState.ts`, the shared recorder hook from `bvr-11`, the two pause components (re-shown by condition), tests
- No change to the reason codes, the five-minute rule, or the ledger's shape

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §D

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the recording ledger
  - [x] **RLS verified?** N/A — no policy changes
- [x] **Any PHI in logs?** No. The free-text reason is never logged.
- [x] **External API or AI call?** N. No Twilio call in browser mode.
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Backend
- [x] 1.1 In browser mode, pause, resume, and extend write the same ledger rows and make no Twilio call
- [x] 1.2 The state endpoint tells the truth in browser mode
- [x] 1.3 The list of paused stretches comes from the ledger and the capture record, with no Twilio call

### 2. The doctor's recorder obeys
- [x] 2.1 A pause from the doctor pauses the recorder at once
- [x] 2.2 A pause from the patient reaches the doctor's recorder within a few seconds, whether or not the chat is open
- [x] 2.3 Resume, auto-resume, and extend reach it the same way
- [x] 2.4 If the doctor's browser cannot learn the state for a while, say what happens. The saved file must still hold nothing from a stretch the ledger marks as paused.

### 3. Screens
- [x] 3.1 The Pause item, the reason picker, and the paused banner show again when the mode is browser
- [x] 3.2 The mark from `bvr-11` shows "paused" on both sides

### 4. Auto-resume
- [x] 4.1 Confirm the scheduler calls the auto-resume route in production. Record what you found. If it does not, a paused recording stays paused: raise it with the owner before the gate.

### 5. Verification
- [x] 5.1 Unit tests: both modes, both roles, stale state, auto-resume, extension
- [x] 5.2 Type-check and lint, backend and frontend, for the touched files
- [ ] 5.3 In a real call: the patient pauses, both speak, the patient resumes. Listen to the file: the paused speech is absent.

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The ledger is the record of when recording was paused. The saved audio must agree with it.
- With the switch set to twilio, pause behaves exactly as it did before this program.

---

## ✅ Acceptance & Verification Criteria

- [ ] Nothing said during a pause is in the saved file, whoever paused
- [x] Both sides see "paused" within a few seconds (by code and tests; not yet seen in a real call)
- [x] The ledger rows match what the old path wrote (same actions, statuses and fields; `capture: 'browser'` in place of `twilio_sid`)

---

## 📝 Notes

**6 Dec 2026, code done. Not committed.**

**How a pause works in browser mode**
- The doctor's recorder does not pause its run; it ends it. The resume starts a new run, which is a new stretch on the server. So each stretch is one unpaused stretch of the consult.
- The server is the backstop (2.4). It refuses a piece with `409` `VOICE_CAPTURE_PAUSED` when the piece arrives after a pause began and its stretch was registered before that pause ended. The pause windows come from the ledger: a completed `recording_paused` row opens one, a completed `recording_resumed` row closes it, and a failed pause row removes it. The check runs when the upload is asked for and again at confirm, where the stored object is also removed.
- This errs toward losing audio, never toward keeping paused speech. A piece cut in the last few seconds before a pause may arrive after the pause began and is dropped, so up to about 5 seconds before a pause can be lost. A recorder that never learns of the pause (offline, a frozen tab) keeps cutting pieces for that stretch, and the server refuses every one of them.
- The uploader treats `VOICE_CAPTURE_PAUSED` as "drop this piece": it reports it as confirmed so it leaves the device, and the recorder carries on.
- Twilio mode is unchanged: the same code paths run when the mode is `twilio`.

**What changed**
- Backend
  - `recording-pause-service.ts`: pause, resume and extend accept browser mode (`assertAnyRecordingOn`). In browser mode the pause writes the same attempted and completed rows with `capture: 'browser'` in place of `twilio_sid`, and makes no Twilio call. The resume (manual and auto) skips Twilio. The state read uses only the ledger, so it answers in browser mode too.
  - `recording-gap-service.ts`: in browser mode, recording bounds come from `consult_voice_captures` (`capture_started_at`, `capture_ended_at`), not Twilio.
  - `consult-voice/service.ts` and `store.ts`: the pause backstop above.
- Frontend
  - `useRecordingState.ts`: in browser mode it re-reads `GET /recording/state` every 3 seconds while the tab is visible, quietly. It no longer depends on the chat being open (2.2). Twilio mode does not poll.
  - `useConsultVoiceCapture.ts`: a new `paused` input. A pause stops the run; the resume starts a new one. A stop for any other reason (call ended, withdrawal) is never restarted. The mark says `paused`.
  - Both rooms: a new `pauseControlsEnabled` gate (mode `twilio` or `browser`) shows the Pause item, the reason picker and the paused banner again (3.1). The REC pill, the caller-card badge, video escalation, the patient video offer and the video consent modal stay Twilio only.
  - `PatientVoiceMark`: a `paused` prop shows "Voice saving is paused", even before the server's `saving` flag catches up; the "Stop saving my voice" button stays (3.2).
  - `server-uploader.ts`: the drop rule above.

**4.1 Auto-resume scheduler: not confirmed.** Nothing in the repo schedules `POST /cron/recording-auto-resume`: there is no `render.yaml`, no GitHub workflow cron, and the route has no in-server timer. The inbox has an open item from 19 Aug 2026 (rec-16) asking to deploy it at a 15-second tick, still unticked. Without it, a pause the doctor and patient leave alone stays paused for the rest of the consult. That loses audio but never keeps paused speech, so it is safe for privacy. **Raise with the owner before the Phase 2 gate:** schedule it beside `/cron/voice-capture-finish`, every 15 seconds if the scheduler allows, otherwise every minute.

**CONTRACTS.md: approved by the owner 6 Dec 2026 and added.** The voice-capture `409` list gains `VOICE_CAPTURE_PAUSED`, with this text:
> `VOICE_CAPTURE_PAUSED` (added in `bvr-12`): the piece was cut while the consult's recording was paused. It is not kept. A recorder drops the piece and carries on. In browser mode the pause, resume, extend and state routes under `/recording/` work as in Twilio mode and make no Twilio call.

**Tests run (focused, not the whole suite)**
- Backend: `recording-pause-service` (60, 5 new for browser mode, including auto-resume and extend), consult-voice `service` (43, 6 new for the pause backstop), pause, gap, consult-voice and escalation-pause together (120), `recording-mode-off` and the executor (48). All pass. Backend tsc clean.
- Frontend: `useRecordingState` (2 new), `useConsultVoiceCapture` (3 new plus a mark case), `server-uploader` (1 new), `patient-voice` (1 new): 45 pass. With the recording components, the room layout tests and the voice-capture suites: 119 pass. Frontend tsc stays at the 137-error baseline; ESLint has no errors.

**Residuals**
- 5.3 not done: a real call where the patient pauses, both speak, and the patient resumes, then listening to the file. Needs two devices with microphones; waits on the `bvr-03` device trial.
- The 3-second poll adds one small read per open consult tab every 3 seconds in browser mode. Fine at today's scale; revisit if consult volume grows.
- `guide.ts` (AxoAid app help) still describes pause the old way; `bvr-19` updates it.

---

## 🔗 Related Tasks

- [`bvr-11`](./task-bvr-11-rooms-notice-and-indicator.md) — the recorder hook
- [`bvr-17`](../../p3-replay/Tasks/task-bvr-17-players.md) — shows the paused stretches in the player

---

**Last Updated:** 2026-12-06 (code done)
