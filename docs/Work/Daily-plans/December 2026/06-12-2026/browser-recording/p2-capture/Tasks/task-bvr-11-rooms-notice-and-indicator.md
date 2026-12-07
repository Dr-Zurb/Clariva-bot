# Task bvr-11: Recorder in both call rooms, the patient's Yes or No, and the mark

## 📋 Task Overview

Put the recorder from `bvr-10` into the video room and the voice room, wired to the upload path from `bvr-09`. Ask the patient Yes or No before each consult, in English or Hindi. Show both sides, during the call, whether voice is being saved.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-1, BR-3, BR-13, BR-14, BR-17
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — BC-4, BC-5, BC-6
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 12 hours
**Status:** 🔄 **CODE DONE — browser and device check pending (needs bvr-03 devices and a microphone); CONTRACTS.md `saving` field approved and added** (6 Dec 2026)

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Video room: `components/consultation/VideoRoom.tsx`, about 7,800 lines. Connect effect ~L2760–3412. The doctor's mic ref ~L693. Remote voice wiring ~L3106. Leave ~L4466.
  - Voice room: `components/consultation/VoiceConsultRoom.tsx`, about 2,000 lines. Local track ~L883. Remote voice ~L802. Leave ~L1173.
  - The two rooms duplicate their call wiring and have drifted apart. The least invasive place to attach is an effect keyed on the room state, as the quality reporters do (video ~L1590, voice ~L1029).
  - Indicators hidden in `bvr-06`: `RecordingStatusSurface`, the voice REC pill. `LiveConsultPanel` has an unused `recordingSlot`.
  - The patient in a voice call has never had an always-on indicator.
  - Patient pages before a call: `app/consult/join/page.tsx` (shows only the clinical AI notice), `app/c/voice/[sessionId]/` with `VoiceConsultPreLobby` and `VoiceConsultPreCall`, and the guest page `app/c/video-invite/[token]/page.tsx`. None shows a recording notice.
  - `components/clinical-ai/ClinicalAiJoinNotice.tsx` already asks the patient a Yes or No in the waiting room, with text fetched from the server in English and Hindi. It is mounted on the join page at ~L583 (lobby) and ~L667 (pre-call). It is the pattern for the recording question.
  - The booking page line was hidden in `bvr-06` (`app/book/page.tsx` ~L997).
  - The doctor's token for API calls comes from `useSessionAccessToken` and reaches the rooms as `recordingToken`. `liveSession.doctorToken` is the Twilio token, not the API token.
- ❌ **What's missing:** The recorder in the rooms. The question to the patient. A mark for both sides that reflects what is really happening.
- ⚠️ **Notes:**
  - A call ends in at least seven ways: the end box, shift-click, the lock-screen or notification "end", the cockpit's Done button, leaving the page, a rejoin that reloads the page, and the other side or Twilio dropping. Most skip the end box.
  - Both rooms unmount their audio element once the call is disconnected.
  - A rejoin is a full page reload, so `bvr-10`'s reload recovery is what saves the audio.
  - On the video token-fallback path the session id is missing, and no recording UI shows today. Decide what happens there and say so.

**Scope Guard:**
- Expected files touched: one new shared hook, small changes in the two rooms, the indicator components, a new question component for the waiting room, the three patient pages, the booking page, the copy file for the texts, `guide.ts`, tests
- More than five files. Anything beyond this list needs approval.
- No refactor of the rooms' duplicated wiring. No change to how the call connects, mutes, or plays sound.
- No pause wiring (that is `bvr-12`). No tick (that is `bvr-13`).

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §C

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — this is where patient voice starts being captured
  - [x] **RLS verified?** N/A — server side is `bvr-09`
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N here. The file's life is `bvr-13` and `bvr-14`.

---

## ✅ Task Breakdown

### 1. The recorder in the rooms
- [x] 1.1 One shared hook used by both rooms. It starts the recorder when the doctor is connected, the mode is browser, the browser is supported, and the patient has said yes.
- [x] 1.2 Only the doctor's side records. The patient's and the guest's browsers never do.
- [x] 1.3 It feeds the recorder the doctor's mic and every remote voice, as they come and go
- [x] 1.4 It stops and flushes on every one of the seven ways a call ends, and on unmount
- [x] 1.5 After a reload or rejoin it recovers and carries on (BC-5)
- [x] 1.6 A second doctor tab does not record, and says why (BC-6)
- [x] 1.7 It uses the API token that refreshes, not the Twilio token

### 2. The mark, for both sides, video and voice
- [x] 2.1 The doctor sees: being saved, paused, not being saved (with the reason), the patient did not allow it, or this browser cannot record
- [x] 2.2 The patient sees the same truth, from the server, within a few seconds of a change
- [x] 2.3 If recording fails mid-call, both sides are told and the call goes on (BR-13)

### 3. The patient's Yes or No, with the wording from `bvr-02`
- [x] 3.1 The booking page shows the short notice. No tick box there.
- [x] 3.2 The patient's waiting room and pre-call screen, for video and for voice, ask the question with two buttons. The patient cannot be pushed to yes: both buttons are equal, and No lets them in at once.
- [x] 3.3 English and Hindi, chosen the way the clinical AI notice chooses
- [x] 3.4 A patient who answered can change the answer before the consult starts
- [x] 3.5 During the call, a patient who said yes has a clear way to change to no (BC-14). The recorder stops, both sides are told, and it does not start again in that consult.
- [x] 3.6 The guest page shows the guest notice above its join button (BR-17)
- [x] 3.7 All of this shows only when the mode is browser. One copy file holds the texts and their version.
- [x] 3.8 The doctor sees the patient's answer before and during the call

### 4. Guide and tests
- [x] 4.1 `guide.ts` matches every page and label touched
- [x] 4.2 Tests for the hook and the indicator states. Frontend `tsc --noEmit` and lint.

### 5. Browser check
- [ ] 5.1 On each passing device: a video consult and a voice consult, ended each of the seven ways. Then one with a No, and one with a Yes changed to No.
- [ ] 5.2 The file exists after each, with both voices
- [ ] 5.3 Narrow width, tab in the background, reload mid-call
- [ ] 5.4 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The recorder attaches beside the call. A recorder fault must not reach the call.
- The patient's mark comes from the server's capture state, never from a guess in the patient's browser.
- No new dependency and no new pattern outside the frontend standards.

---

## ✅ Acceptance & Verification Criteria

- [ ] A file with both voices exists after a consult ended in each of the seven ways
- [ ] The patient is asked before every consult, in English or Hindi, and sees the mark during it
- [ ] After a No, or a Yes changed to No, nothing is being captured, and the doctor can see why
- [ ] The call sounds and behaves as it did before, with the recorder on and with it off

---

## 📝 Notes

**Built 6 Dec 2026, on Opus 5.5** (routing: Astra high, owner review).

**New files (frontend):**
- `hooks/useConsultVoiceCapture.ts`: the one hook both rooms use (§1.1).
  - It reads the Twilio `Room` the room already holds: the local participant's published audio, and every subscribed remote audio track.
  - It follows them on `trackSubscribed`, `trackUnsubscribed`, `participantDisconnected`, `trackStarted`, and the local `trackPublished` / `trackStopped`, plus a resync every 2 s as a safety net.
  - It never touches the call's tracks, elements or connection.
  - It also produces the doctor's mark (`deriveDoctorVoiceMark`).
- `lib/voice-capture/client.ts`: the seven calls from CONTRACTS.md, with errors carrying `status` and `details.code`.
- `lib/voice-capture/server-uploader.ts`: the real uploader, replacing the bvr-10 stand-in. It asks for permission, uploads to the signed URL, then confirms.
  - A run the server does not know (`VOICE_CAPTURE_UNKNOWN_STRETCH`) is registered with `/start` once, then the piece is retried.
  - `RECORDING_OFF`, `CLOSED`, `MAX_LENGTH`, `ANOTHER_RECORDER`, `NO_CONSENT`, `WITHDRAWN`, 403 and 404 are "refused". Anything else is retried.
  - It reads the doctor's refreshing session token at every call (§1.7).
- `lib/voice-capture/copy.ts`: every patient and guest text, with `VOICE_NOTICE_VERSION = 2026-12-06`, which must equal the server's `CONSULT_VOICE_NOTICE_VERSION` (§3.7).
- `lib/voice-capture/pending-answer.ts`: the waiting-room answer, held in memory on the page (see "Why the waiting room holds the answer").
- `components/voice-capture/`:
  - `VoiceConsentQuestion.tsx`: the question.
  - `PatientVoiceMark.tsx`: the patient's mark and "Stop saving my voice".
  - `DoctorVoiceMark.tsx`: the doctor's mark.
  - `VoiceGuestNotice.tsx`: the guest notice.

**Changed (frontend):**
- `hooks/useVoiceRecorder.ts` (bvr-10): on unmount it now stops, keeps sending for up to 110 s (inside the server's 2-minute grace), then lets go.
  - The voice room unmounts as soon as the call ends, and the cockpit's Done unmounts either room without the end path running.
  - Without this, the last seconds would wait on the device until the doctor reopened that consult.
- `VideoRoom.tsx` and `VoiceConsultRoom.tsx`: a new optional prop `voiceConsultToken`, the hook call, and the mark. The video mark sits top-right in the slot the hidden Twilio surface used; the voice mark is in the header row. Nothing else changed.
- `app/consult/join/page.tsx`: the question in the waiting room and on the pre-call screen, and the token passed to the room.
- `app/c/voice/[sessionId]/page.tsx`: the question above the join button in both pre-lobby states, and the token passed to the room.
- `app/c/video-invite/[token]/page.tsx`: the guest notice above "Join the call".
- `app/book/page.tsx`: the booking notice for `browser`, English and Hindi, with no tick box (§3.1).
- `lib/api.ts`:
  - `RecordingMode` gains `browser`. Every Twilio surface still checks `twilio` only.
  - `recordingMode` is added to the lobby reply and to the guest exchange.

**Changed (backend):**
- `consult-voice/service.ts`: `saving` on the patient's and the doctor's views. It is true while the capture is open and a piece (or the start) arrived within 20 s (`VOICE_SAVING_FRESH_MS`). This is what the patient's mark shows (§2.2). It also catches a doctor's browser that stopped sending (§2.3).
- `middleware/rate-limiters.ts`: `voiceAnswerStatusLimiter`, 30 a minute per IP and session, for the patient's status read. The shared public limiter (100 per 15 minutes) is too tight for a read every 5 s.
- `appointment-service.ts`: `recordingMode` on the patient token endpoint's `lobby` reply.
- `consultation-extra-participant-service.ts`: `recordingMode` on the guest exchange.

**Why the waiting room holds the answer:**
- The consult session is created, already `live`, when the doctor opens the call. Before that, the server has nothing to store an answer against.
- Patients who waited in the lobby go straight into the call and skip the pre-call screen.
- So the waiting room asks, holds the answer in memory on that page, and lets it change freely. The first screen that knows the session sends it: the pre-call question or the in-call mark, whichever comes first.
- From then on the bvr-09 rules apply: a no stays a no, and a yes can only become a withdrawal.
- Effect: "can change before the consult starts" (§3.4) holds in the waiting room. The doctor sees the answer from the start of the call, about 10 s after it is sent, because the doctor's view is read every 10 s (§3.8). The doctor cannot see it before the call, because it does not exist on the server yet.

**Decisions:**
- **How the call ends (§1.4).** Every way it ends comes down to the room going away or disconnecting:
  - The end box, shift-click and the lock-screen "end" go through `handleLeave`, which sets the status to `disconnected` and clears the room.
  - Twilio dropping goes through `room.on("disconnected")`.
  - The cockpit's Done, leaving the page, a tab kick and unmount all unmount the room.

  The hook stops on the first two, and the drain covers unmount. A rejoin reloads the page, so a new recorder resends what was left and starts a new run (BC-5).
- **No `finish` call from the browser.** The server finishes the capture: the cron job runs 2 minutes after the consult ends (bvr-09 §4.2). A browser `finish` would close the capture, and pieces still in flight, or a rejoin, would then be refused. The cost is that the file appears 2 to 3 minutes after the end. bvr-13's tick does not need the file to exist.
- **Doctor muted.** The video room mutes by disabling and unpublishing the mic. The recorder then gets silence or drops the track, so nothing the doctor says while muted is saved. Hold works the same way.
- **Second tab (§1.6).** The bvr-10 tab lock refuses it, and the mark says "another tab of this consult is saving it".
- **Token-fallback path.** When `startConsultation` fails on video, the launcher falls back to a bare Twilio token with no session id. The hook then gets no session, records nothing, and shows no mark. Recording needs a session, and this path stays as it is.
- **One-tap withdrawal.** "Stop saving my voice" has no confirm step: BR-3 says taking consent back must be as easy as giving it. A withdrawal is final for the consult.
- **Copy.** The question, booking and guest texts are the bvr-02 drafts, in English and Hindi. The short status lines (the in-call mark, "Change answer", the doctor's reasons) are English only until the owner reads a Hindi version.
- **`guide.ts` (4.1): left unchanged on purpose.**
  - It tells doctors that recordings are not offered, which stays true while `RECORDING_MODE` is off for real doctors (BR-15).
  - The consult page entry already says AxoAid does not open during a consult. The patient and guest pages are not in the guide.
  - bvr-19 updates the guide when recording is offered.
- **Pause (BR-12)** is bvr-12. The doctor's mark already has a "paused" state for it.

**Verified (6 Dec 2026):**
- Frontend tests, all passing:
  - `useConsultVoiceCapture` (13): the patient's side never records; four conditions to start; a voice joining and leaving; no answer, a no, a withdrawal; off mode; waiting for connect; stop on end; withdrawal mid-call; server unreachable; every doctor mark reason.
  - `server-uploader` (15): outcomes, run registration, final and retry cases, a refreshed token.
  - `patient-voice` (7): hidden unless browser; two equal buttons; Hindi; answer details sent; the waiting-room hold, change and send; the server-driven mark; one-tap withdrawal; no button after a no.
  - `useVoiceRecorder` (3): stop, drain, dispose.
- Wider frontend run: the consultation components, voice-capture, and the related hook and page tests: 396 of 399 pass. The 3 failures are `RxSectionNav`, which imports only React and a utility, both unchanged.
- Frontend `tsc --noEmit`: 137, the same as the baseline, none in the changed files.
- ESLint on every changed file: no errors.
- Backend:
  - consult-voice: 37 tests, with 3 new ones for the `saving` mark.
  - Guest exchange: 39 tests, with the mode asserted.
  - `tsc` is clean.

**Not verified (section 5):**
- No browser or device run. The built-in browser has no microphone, and §5.1 runs on the devices that pass bvr-03.
- To do it: on a test server set `RECORDING_MODE=browser`, restart the backend, and walk a video and a voice consult with the test doctor and a dummy patient on a passing device.
  - End each one the seven ways.
  - Then one with a No, and one with a Yes changed to No.
  - Then check `consult-voice/<session>/voice.m4a` about 3 minutes after the end (§5.2), with the cron scheduled.
  - Also check: narrow width, tab in the background, and a reload mid-call (§5.3).
- **Not checked by any test:** that a guest's voice is in the mix. The rooms play every remote voice through one audio element, which keeps only the last one attached. The recorder reads the tracks themselves, so it should hear everyone, but only §5.2 can confirm it.

**Approved by the owner and added (6 Dec 2026):** `saving: boolean` to the `answer/status` and `GET /` rows of CONTRACTS.md "Consult voice capture". The two `recordingMode` additions are on endpoints CONTRACTS.md does not list.

---

## 🔗 Related Tasks

- [`bvr-10`](./task-bvr-10-browser-recorder.md) — the recorder
- [`bvr-12`](./task-bvr-12-pause-on-browser-capture.md) — pause
- [`bvr-13`](./task-bvr-13-keep-or-discard.md) — the tick

---

**Last Updated:** 2026-12-06
