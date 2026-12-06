# Task bvr-09: The patient's answer, upload in pieces, and joining them

## 📋 Task Overview

Record the patient's Yes or No from the waiting room. Let the doctor's browser send voice to storage in small pieces during a consult, only after a yes, and join the pieces into one voice file when the consult ends. Add `browser` as a value of the recording switch.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-1, BR-3, BR-13, BR-15
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — BC-1, BC-3, BC-5, BC-6, BC-7, BC-11, BC-13, BC-14
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 9 hours
**Status:** 🔄 **CODE DONE — CONTRACTS.md updated (owner approved 6 Dec 2026); cron schedule and Fable review pending**

**Change Type:**
- [x] **New feature** — endpoints, a service, and one more value on the switch from `bvr-04`

**Current State:**
- ✅ **What exists:**
  - Signed uploads where the server mints a path and a token and the browser uploads straight to storage: `prescription-attachment-service.ts` `createUploadUrl`, `visit-documents-service.ts`, `social-card-service.ts` `mintUpload`. Each sends one whole file.
  - The API accepts at most 10 MB per request (`index.ts`, `BODY_SIZE_LIMIT`).
  - `audio-transcode-service.ts` uses `ffmpeg-static`, if joining or converting needs it.
  - Session end is seen in two places: `endSession` in `consultation-session-service.ts`, and the Twilio room-ended webhook (`consultation-verification-service.ts` `handleRoomEnded`).
  - Rate limiters: `middleware/rate-limiters.ts`.
  - The capture record and bucket from `bvr-08`.
  - A patient's yes or no is already taken in the waiting room for clinical AI: the public consent routes in `routes/api/v1/public-clinical-ai.ts`, which accept the consultation token (`CONTRACTS.md` ~L1195), and `services/chart-ai/consent-gate.ts`. Follow that pattern for who may answer and how the token is checked.
- ❌ **What's missing:** Any way to record the patient's answer about recording. Any upload in pieces. Any code that joins audio into a stored file.
- ⚠️ **Notes:**
  - `bvr-03` says which format each browser produces, whether pieces can be joined as they are, and whether the result plays on an iPhone. Read its Notes before designing the join.
  - In-call code on the frontend often holds one token for the whole call. The upload calls must work with a token that is refreshed mid-call.

**Scope Guard:**
- Expected files touched: a new service, a new controller and routes, Zod schemas, `config/env.ts`, a rate limiter, `CONTRACTS.md`, tests
- No frontend (that is `bvr-10` and `bvr-11`). No choice or deletion (that is `bvr-13` and `bvr-14`).

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [RECIPES.md](../../../../../../../Reference/engineering/development/RECIPES.md) §17 · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §B, §D, §H

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient voice
  - [ ] **RLS verified?** Y — only that consult's patient token can give the answer. Only the doctor of that consult can start a capture or get upload permission. The bucket stays server-read only.
- [ ] **Any PHI in logs?** No. Session id, piece number, sizes, and counts only. Never a signed link.
- [ ] **External API or AI call?** N. No audio leaves our storage.
  - [ ] **Consent confirmed?** Y — this task records it, and refuses capture without it (BC-13)
- [ ] **Retention / deletion impact?** Y — creates the file that the 24-hour deletion and retention act on

---

## ✅ Task Breakdown

### 1. The switch
- [x] 1.1 Add `browser` as a value. With it, Twilio still records nothing, and the capture endpoints work. With off, they refuse.

### 2. The patient's answer
- [x] 2.1 The patient's waiting room sends Yes or No for this consult, with the consultation token. It is stored on the capture record with the time, the language shown, and the notice version.
- [x] 2.2 With no answer, the answer is no. A missing answer is never treated as yes.
- [x] 2.3 The patient can change the answer before the consult starts
- [x] 2.4 During the consult the patient can change a yes to a no (BC-14). The capture is closed, further pieces are refused, and the record is marked so the clean-up job deletes what was captured.
- [x] 2.5 The doctor's side can read the answer, so the room can show it
- [x] 2.6 An audit row for each answer and each change

### 3. During the consult
- [x] 3.1 Start a capture: the doctor's own consult, session live, mode browser, and the patient's yes recorded (BC-13). Starting twice is safe.
- [x] 3.2 Permission to upload the next pieces: short-lived, the path fixed by the server, audio only, a size cap per piece (BC-1)
- [x] 3.3 Confirm a piece: its number, size, and where it sits in time
- [x] 3.4 A new stretch after a reload continues the numbering and records the gap (BC-5)
- [x] 3.5 A second recorder for the same consult is refused (BC-6)
- [x] 3.6 Past the maximum length of two hours, further pieces are refused with a clear answer (BC-11)

### 4. At the end
- [x] 4.1 Finish: the browser says the capture is done
- [x] 4.2 If the consult ends and no finish arrives, the server finishes it from the pieces it has
- [x] 4.3 Join the confirmed pieces in order into one file that plays from start to end, in the format `bvr-03` chose
- [x] 4.4 Record the length, the size, and each gap. A missing piece is a gap, not a failure.
- [x] 4.5 List the file in the artifact index before anything else can happen to it (BC-7)
- [x] 4.6 Remove the pieces once the file is safely stored
- [x] 4.7 Set the capture record to "waiting for the doctor's choice" and set the lock time (BC-8)
- [x] 4.8 No pieces at all means "nothing captured"

### 5. Verification
- [x] 5.1 Unit tests: no answer, a no, a yes changed to no mid-consult, another patient's token, wrong doctor, session not live, mode off, repeated calls, pieces out of order, a missing piece, a reload stretch, the length cap, finish with no pieces
- [x] 5.2 An integration test with small fake audio pieces, end to end
- [x] 5.3 Backend type-check and lint for the touched files
- [x] 5.4 `CONTRACTS.md`: the new endpoints. Ask for approval first.

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Validate every input with Zod in the controller. Business rules and storage access in the service.
- `asyncHandler`, typed `AppError` subclasses, canonical response helpers.
- Audio bytes never pass through the API server on the way in (BC-1).
- Every call is safe to repeat. A browser on a bad network will retry.
- A ledger row for capture started and capture stopped, in the attempted-then-completed style the ledger already uses.

---

## ✅ Acceptance & Verification Criteria

- [ ] Fake pieces sent through the endpoints become one file that plays
- [ ] Only the consult's own doctor can send pieces, and only after the patient's yes
- [ ] A no, or a yes changed to no, leaves nothing that can be kept
- [ ] A consult that ends with no finish call still gets its file
- [ ] No log line holds a link or a patient detail

---

## 📝 Notes

**Built 6 Dec 2026, on Opus 5.5.** The routing table puts this task at Astra max (Fable 5.2); the owner chose to build it here. A Fable review before merge is recommended because it handles patient voice, consent and the audit trail.

**Files:**
- `backend/src/config/env.ts`:
  - `RECORDING_MODE` gains `browser`;
  - new `VOICE_CAPTURE_MAX_SECONDS` (validated, 60 to 14 400, default 7200, BC-11).
- `backend/src/services/recording-mode.ts`: `isBrowserRecordingOn` and `assertBrowserRecordingOn`. Every Twilio guard still asks `isTwilioRecordingOn`, so `browser` keeps Twilio silent.
- `backend/src/services/recording-pause-service.ts`: the state read now returns "not paused" for any mode other than `twilio` (it used to check for `off` only). Browser pause is bvr-12.
- `backend/src/services/consult-voice/`:
  - `constants.ts`: piece 5 s, piece cap 1 MB, MIME map, file `voice.m4a`, late-piece grace 2 min, choice window 24 h, notice version `2026-12-06`.
  - `assemble.ts`: the ffmpeg join.
  - `store.ts`: the Supabase adapters, behind interfaces.
  - `service.ts`: the rules.
- `backend/src/controllers/consult-voice-controller.ts`: Zod in, `asyncHandler`, `successResponse`.
- Routes in `routes/api/v1/consultation.ts`. Patient routes use `publicSessionLimiter`; doctor routes use `authenticateToken` and the new `voiceCaptureLimiter` (240 a minute per user and session).
- `routes/cron.ts`: `POST /cron/voice-capture-finish`.
- `consultation-session-service.ts` `endSession`: a best-effort hook moves the lock time to 24 hours after the real end (BC-8).
- `.env.example`
- Tests:
  - `tests/unit/services/consult-voice/service.test.ts` (33 tests)
  - `end-to-end.test.ts` (1 test, real ffmpeg)
  - `fakes.ts`: an in-memory store that enforces the same rules as the migration's CHECKs.

**How it works:**
- **Answer.** `POST …/voice-capture/answer` takes the consultation token and the session id; the token's appointment must match the session.
  - With no row the answer is a no.
  - Yes creates `not_captured`; no creates `declined`.
  - Before the consult starts, either way can change.
  - During the consult, yes → no becomes `withdrawn`. A capture in progress, or a finished file still waiting for the choice, goes to `pending_deletion` for bvr-14.
  - Withdrawn cannot become yes again.
  - After the end, nothing changes.
  - Each answer and each change gets a ledger row (`action_by` is the session id for a patient, the 064/rec-13 convention).
- **Start.** Needs:
  - the doctor's own consult;
  - a live session;
  - `browser` mode;
  - a recorded yes (BC-13).

  Each recorder run is a *stretch* named by its start time in epoch ms (from bvr-10). It is registered by an attempted-then-completed `voice_capture_started` ledger row. A repeat of the same stretch is a no-op.
- **Pieces.** `POST …/pieces` mints a Supabase signed upload (upsert, so a retry is safe) for `<session>/pieces/<stretch>/<seq6>.<ext>`. Audio types only.

  It refuses:
  - an unregistered stretch;
  - a second recorder (BC-6): a piece cut after a newer stretch began, with one piece of slack. Leftovers from before a reload pass;
  - pieces past the cap.

  `POST …/pieces/confirm` checks the object exists. A piece over 1 MB, or a piece arriving after the capture closed, is deleted and refused. Confirm keeps running totals; a repeated confirm can over-count by one piece, and the join recomputes the true values.
- **Finish.** Comes from `POST …/finish`, or from the cron job for consults that ended more than 2 minutes ago (§4.2).
  1. The pieces are listed, downloaded and joined in order. Each stretch is byte-concatenated, then AAC at 48 kbps, then concatenated with `+faststart`.
  2. Gaps are counted: missing pieces at 5 s each, plus the time between stretches of 2 s or more.
  3. `voice.m4a` is stored.
  4. It is indexed in `recording_artifact_index` (`consult_voice`, `patient_self_serve_visible = false`) **before** the state changes (BC-7).
  5. The state moves `capturing` → `awaiting_choice` with `choice_locks_at` 24 hours after the end.
  6. The pieces are removed.

  No pieces gives `not_captured`. If the patient withdrew while the join ran, the state change fails; the file is already indexed, so bvr-14 deletes it. A join failure leaves `capturing`, writes a `failed` ledger row and keeps the pieces, so the job retries.
- Pieces after the consult ends are accepted for 2 minutes, so the browser's last flush lands.

**For the owner:**
1. **CONTRACTS.md (5.4):** approved and added 6 Dec 2026. The `recordingMode` rows on the booking pages now list `browser` too.
2. **Cron:** schedule `POST /cron/voice-capture-finish` every minute. Without it, a consult whose browser never sends "finish" stays `capturing`. **Do this only after the bvr-09 code is deployed.** Before that, the route doesn't exist and every run gets a 404. While `RECORDING_MODE` is not `browser`, the job does nothing.

   Set it up the same way as the other jobs, as a Render Cron Job (Render dashboard → New → Cron Job):
   - **Name:** `voice-capture-finish`
   - **Schedule:** `* * * * *` (every minute, UTC)
   - **Command:** `curl -fsS -X POST "$API_URL/cron/voice-capture-finish" -H "Authorization: Bearer $CRON_SECRET"`
   - **Environment:** `API_URL` is the backend's public address, with no trailing slash. `CRON_SECRET` must be the same value the backend uses; link the same environment group if you have one, and don't paste the secret into the command.
   - **Check:** the first run's log should show `{"success":true,"data":{"scanned":0,"finished":0,"failed":0}}`. A `401` means the secret doesn't match.

   Status 6 Dec 2026: not scheduled. The owner sets it up once the code is deployed.
3. **Notice version:** the patient question is versioned `2026-12-06`. When bvr-02 ships the final wording, bump `CONSULT_VOICE_NOTICE_VERSION`.

**Provisional until bvr-03:** the piece length (5 s), the piece cap (1 MB), and the output format (AAC in M4A, which plays in Chrome, Edge and Safari).

**For bvr-10/11:**
- Pieces are named by `(stretch, seq)` exactly as the recorder cuts them.
- The real uploader calls permission → `uploadToSignedUrl(bucket, path, token)` → confirm. A `409` with code `VOICE_CAPTURE_CLOSED`, `VOICE_CAPTURE_MAX_LENGTH` or `VOICE_CAPTURE_ANOTHER_RECORDER` is a "refused" outcome; any other error is a retry.
- The frontend `RecordingMode` type needs `"browser"`.

**For bvr-14:**
- Delete the `<session>/` prefix in `consult-voice` (pieces and file) for `pending_deletion` and not-kept captures.
- The file is in the artifact index; the pieces are not.

**Verified (6 Dec 2026):**
- 33 unit tests cover:
  - the switch;
  - a missing answer, a no, another patient's token, a bad token, an outdated notice;
  - changes before, during and after the consult;
  - the doctor's view, and the wrong doctor;
  - a session not live;
  - repeated start and finish;
  - the stretch rules, the second recorder, a reload;
  - oversized and missing pieces;
  - the length cap;
  - withdrawal mid-consult (pieces refused and deleted, nothing kept);
  - joining, a missing-piece gap, pieces out of order, the gap between stretches;
  - no pieces;
  - the lock-time move;
  - the finish job and its grace;
  - late pieces;
  - a join failure;
  - ledger metadata holding ids, numbers and short codes only.
- 1 end-to-end test with real ffmpeg: two runs of Opus WebM tones cut into 5 byte pieces and sent out of order. They became one AAC file of 18 s with the index at the front; the 18 s between runs was recorded as a gap, and the pieces were removed.
- Backend `tsc --noEmit` is clean.
- ESLint on the new source files: no errors. `store.ts` keeps return-type warnings on methods typed by their interface. The repo's ESLint project setting excludes `tests/`.
- Wider suites: 140 of 150 pass. The 10 that fail to load were checked on a clean HEAD worktree and fail there too. They are cron-route and session-service tests that fail on a missing Supabase env and the `@react-pdf` ESM import, unrelated to this work.

**Not verified:**
- Nothing has run against the real Supabase. Not yet exercised against it: the signed upload with upsert, the nested filter in `listUnfinished`, and the artifact index upsert. bvr-11's browser walk exercises them.
- No real browser pieces yet (bvr-03 / bvr-15).

### CONTRACTS.md entries (approved by the owner 6 Dec 2026, now in CONTRACTS.md v1.5.0 "Consult voice capture")

All under `/api/v1/consultation/:sessionId/voice-capture`. Errors use the standard error shape. `409` carries `details.code`.

| Method and path | Auth | Body | 200 `data` |
|---|---|---|---|
| `POST /answer/status` | none; consultation token in body | `{ token }` | `{ recordingMode: 'off'\|'twilio'\|'browser', answer: 'yes'\|'no'\|'withdrawn'\|null, canAnswer: boolean, noticeVersion: 'YYYY-MM-DD' }` |
| `POST /answer` | none; consultation token in body | `{ token, answer: 'yes'\|'no', answeredBy: 'patient'\|'guardian', noticeVersion, noticeLanguage }` | `{ answer: 'yes'\|'no'\|'withdrawn' }` |
| `GET /` | doctor JWT | none | `{ recordingMode, answer, state: <capture state>\|null, recordedSeconds, maxSeconds }` |
| `POST /start` | doctor JWT | `{ stretch: <epoch ms> }` | `{ state: 'capturing', stretch, pieceSeconds, maxSeconds, maxPieceBytes }` |
| `POST /pieces` | doctor JWT | `{ stretch, seq, mimeType: 'audio/webm'\|'audio/mp4'\|'audio/ogg' }` | `{ bucket: 'consult-voice', path, token }` |
| `POST /pieces/confirm` | doctor JWT | `{ stretch, seq, mimeType }` | `{ recordedSeconds }` |
| `POST /finish` | doctor JWT | none | `{ state, durationSeconds }` |

`409` codes:
- `RECORDING_OFF`
- `VOICE_NOTICE_OUTDATED`
- `VOICE_CAPTURE_CONSULT_OVER`
- `VOICE_ANSWER_LOCKED`
- `VOICE_CAPTURE_WITHDRAWN`
- `VOICE_CAPTURE_NO_CONSENT`
- `VOICE_CAPTURE_SESSION_NOT_LIVE`
- `VOICE_CAPTURE_CLOSED`
- `VOICE_CAPTURE_UNKNOWN_STRETCH`
- `VOICE_CAPTURE_ANOTHER_RECORDER`
- `VOICE_CAPTURE_MAX_LENGTH`

`404` covers another doctor's consult. `401` covers a token for another consult. `400` covers a non-audio type, a missing piece, or a piece over 1 MB.

Cron: `POST /cron/voice-capture-finish` (CRON_SECRET) returns `{ scanned, finished, failed }`.

---

## 🔗 Related Tasks

- [`bvr-03`](../../p0-decide/Tasks/task-bvr-03-browser-capture-trial.md) — format and joining
- [`bvr-08`](./task-bvr-08-storage-and-capture-record.md) — the bucket and the record
- [`bvr-10`](./task-bvr-10-browser-recorder.md) — the caller
- [`bvr-14`](./task-bvr-14-clean-up-job.md) — finishes abandoned captures

---

**Last Updated:** 2026-12-06
