# Task bvr-05: Transcription off

## 📋 Task Overview

Stop sending consult audio for a transcript, by default and everywhere.

**Program / Phase:** browser-recording · Phase 1 (off)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-2, BR-16
**Batch:** [`plan-p1-browser-recording-off-batch.md`](../plan-p1-browser-recording-off-batch.md) — BO-5, BO-6
**Execution order:** [`EXECUTION-ORDER-p1-browser-recording-off.md`](./EXECUTION-ORDER-p1-browser-recording-off.md)
**Estimated Time:** 2 hours
**Status:** 🟡 **CODE DONE 2026-12-06** — the test-server check (4.3) and the old-consult check (3.2) are left for `bvr-07`

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `VOICE_TRANSCRIPTION_ENABLED` in `config/env.ts` (~L757). On unless set to `false` or `0`. When off it stops the queue, the worker tick, and the server's timer.
  - A transcript is queued from three places: `video-session-twilio.ts` `endSession`, `voice-session-twilio.ts` `endSession`, and `consultation-verification-service.ts` `handleRoomEnded`.
  - The worker: `workers/voice-transcription-worker.ts`. Providers: Groq, Deepgram, OpenAI.
  - Readers of transcripts: the transcript PDF (`transcript-pdf-service.ts`), the visit-note draft (`visit-narrative-extraction-service.ts`, `POST /api/v1/visit-narrative/extract`), the patient timeline, and an audio replay fallback in `recording-access-service.ts`.
- ❌ **What's missing:** A default of off.
- ⚠️ **Notes:**
  - The sweep that indexes raw Twilio tracks runs inside this worker (`resolveRawTracks` ~L240 calls `registerSessionRecordings`). With the worker off it no longer runs. That is accepted: the old recordings are test data, and the owner deletes them in `bvr-07` (BO-4).
  - The visit-note draft from a transcript was never shipped to production. It is gate-green and blocked (visit-narrative Phase 2).

**Scope Guard:**
- Expected files touched: `config/env.ts`, `backend/.env.example`, the visit-narrative extraction service or its controller, their tests
- No deletion of transcript rows, tables, provider code, or keys (BO-5)
- No frontend (that is `bvr-06`)

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) (external AI, §F) · [SUBPROCESSORS.md](../../../../../../../Reference/engineering/compliance/SUBPROCESSORS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** Y — fewer. No consult audio leaves for a transcript.
- [x] **Retention / deletion impact?** N. Transcripts that already exist are not touched.

---

## ✅ Task Breakdown

### 1. Off by default
- [x] ✅ 1.1 The transcript switch is off when unset (BO-6). Only an explicit value turns it on. - **Completed: 2026-12-06**
- [x] ✅ 1.2 With it off: nothing is queued, the worker tick does nothing, and the server's timer does not start. Confirm each with a test. - **Completed: 2026-12-06**
- [x] ✅ 1.3 Update `backend/.env.example` - **Completed: 2026-12-06**

### 2. The visit-note draft from a transcript
- [x] ✅ 2.1 With transcription off, the extract endpoint answers with a clear "not available" error. It makes no AI call. - **Completed: 2026-12-06**
- [x] ✅ 2.2 Provenance already saved stays readable - **Completed: 2026-12-06**

### 3. Old test consults
- [x] ✅ 3.1 No backfill and no new indexing path. The old recordings are test data (BO-4). - **Completed: 2026-12-06**
- [ ] 3.2 With the worker off, an old test consult still opens, and shows the transcript it already has, if any

### 4. Verification
- [x] ✅ 4.1 Unit tests for the default, the three queue points, and the extract refusal - **Completed: 2026-12-06**
- [x] ✅ 4.2 Backend type-check and lint for the touched files - **Completed: 2026-12-06**
- [ ] 4.3 On a test server: end a consult, then check that no transcript row exists and no transcription request was made

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Existing transcript rows and cached transcript PDFs are not changed or deleted here.
- Provider keys stay in the environment. Dictation and other AI features that use the same providers are out of scope.

---

## ✅ Acceptance & Verification Criteria

- [x] With nothing set, no consult audio goes to any transcript provider
- [x] The visit-note draft from a transcript refuses cleanly

---

## 📝 Notes

**6 Dec 2026 — built (not deployed, not committed).**

- `VOICE_TRANSCRIPTION_ENABLED` now defaults to off and is on only for `true` or `1` (it used to be on for anything but `false` or `0`). Documented in `backend/.env.example` next to `RECORDING_MODE`.
- The three queue points (video end, voice end, room-ended webhook) all go through `enqueueVoiceTranscription`, which already returns early when the switch is off; the worker tick and the poll timer already did too. Tests now prove all three with the switch off.
- `extractVisitNarrative` refuses with 409 `ConflictError` ("Drafting from a transcript is not available.", `details.code = TRANSCRIPTION_OFF`) before reading the session or transcripts and before any AI call.
- 2.2: provenance code is untouched; its suite passes.
- No transcript row, provider code, or key was changed or deleted (BO-5).
- **Deploy note:** any server that relied on the old "on unless false" default stops transcribing after deploy. That is the intent (BO-6). Owner, 6 Dec 2026: accepted. `bvr-07` 0.1 checks no server sets it to `true`.
- Checks: see `bvr-04` Notes (same runs).


---

## 🔗 Related Tasks

- [`bvr-04`](./task-bvr-04-recording-switch.md) — the recording switch
- [`bvr-06`](./task-bvr-06-screens-when-off.md) — hides the transcript entry points
- [`bvr-19`](../../p3-replay/Tasks/task-bvr-19-legal-and-reference-docs.md) — removes "Groq may receive consult audio" from the notices

---

**Last Updated:** 2026-12-06
