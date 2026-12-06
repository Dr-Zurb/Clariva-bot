# Task bvr-10: The browser recorder

## 📋 Task Overview

Build the recorder as one self-contained piece of frontend code: it takes the voices of a call, mixes them, records, cuts small pieces, and hands each piece to an uploader. It keeps pieces safe on the device until the server has them. It does not know about the call rooms.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-1, BR-11, BR-13, BR-14
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — BC-4, BC-5, BC-6, BC-11, BC-12
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 10 hours
**Status:** 🔄 **CODE DONE — provisional on bvr-03; owner review pending** (6 Dec 2026)

**Change Type:**
- [x] **New feature** — new files under `frontend/lib/` and `frontend/hooks/`, with tests

**Current State:**
- ✅ **What exists:**
  - `lib/audio/gain-node.ts`: the volume boost on the remote audio element. An audio element can be wrapped only once, and this file already does it.
  - `lib/audio/mic-meter.ts`: reads a microphone stream.
  - `lib/video/quality-reporter.ts` and `lib/voice/quality-reporter.ts`: a good model for something that starts with the call, sends data on a timer, and flushes at the end.
  - `lib/auth/authorized-fetch.ts`: adds the token and retries once with a fresh one after a 401.
  - `hooks/useTabPresenceClaim`: warns a doctor with two tabs. It does not close the second.
  - Tests in `lib/audio/__tests__/` show how browser audio is faked in Vitest.
- ❌ **What's missing:** A recorder, a mixer, a local buffer for pieces, and a piece uploader.
- ⚠️ **Notes:**
  - Build only for the devices that passed `bvr-03`. Its Notes hold the format, the piece length, and what each browser does in the background.
  - The quality reporters capture the token once when the call starts and never refresh it. Do not copy that part.

**Scope Guard:**
- New files only, plus their tests. No edit to `VideoRoom.tsx` or `VoiceConsultRoom.tsx` (that is `bvr-11`).
- No new dependency unless `bvr-03` showed one is needed. If so, ask first.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient voice, held briefly on the doctor's device
  - [ ] **RLS verified?** N/A — the server side is `bvr-09`
- [ ] **Any PHI in logs?** No. Nothing about the audio goes to the console.
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — pieces held on the device are removed as soon as the server confirms them, and when the capture ends

---

## ✅ Task Breakdown

### 1. Voices in
- [x] 1.1 Takes the doctor's microphone track and any number of remote voice tracks
- [x] 1.2 Tracks can be added and removed while recording: a patient who reconnects, a guest who joins
- [x] 1.3 Does not change what anyone hears. Does not touch the existing remote audio element or its volume boost.
- [x] 1.4 A muted doctor is silent in the recording (BC-12)

### 2. Recording
- [x] 2.1 Voice at about 32 kbps, in the format `bvr-03` chose
- [x] 2.2 A piece every few seconds, at the length `bvr-03` set (BC-4)
- [x] 2.3 Pause and resume. Nothing is captured while paused.
- [x] 2.4 Stop and flush: the last piece is cut and handed over before stop returns
- [x] 2.5 Stops at the maximum length and says why (BC-11)

### 3. Getting pieces to the server
- [x] 3.1 Each piece goes to an uploader that is passed in. Here it is a stand-in. `bvr-11` passes the real one.
- [x] 3.2 A piece stays on the device until the server confirms it. Failed uploads are retried.
- [x] 3.3 After a reload, pieces left on the device for that consult are sent first, and recording starts as a new stretch (BC-5)
- [x] 3.4 When the capture ends and everything is confirmed, nothing about that consult remains on the device
- [x] 3.5 Pieces left behind by a consult that ended long ago are removed, not sent

### 4. State out
- [x] 4.1 One state the screen can show: recording, paused, stopped, failed, or not supported. With a reason for the last three.
- [x] 4.2 Reports "not supported" on a browser that did not pass `bvr-03`, before trying to record (BR-13)
- [x] 4.3 Only one tab records a consult (BC-6)

### 5. Verification
- [x] 5.1 Unit tests with faked browser audio: tracks added and removed, pause, stop and flush, retry, reload recovery, the cap, not supported, two tabs
- [x] 5.2 Frontend `tsc --noEmit`, lint, and the new tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The recorder never stops, slows, or errors the call. Every failure ends in the "failed" state and nothing else.
- Check current browser documentation for the recorder and for storage on the device. Do not rely on memory for iPhone Safari.
- Requests use the token helper that refreshes.
- No audio and no identifiers in the console.

---

## ✅ Acceptance & Verification Criteria

- [ ] All tests pass with faked audio
- [ ] A piece is never lost between "cut" and "confirmed", across a reload
- [ ] Nothing remains on the device after a finished capture

---

## 📝 Notes

**Built 6 Dec 2026, on Opus 5.5 (Astra high).** The owner chose to go ahead before the `bvr-03` trial. The format order, the piece length and the browser list are therefore **provisional**. They live in one place (`lib/voice-capture/config.ts` and `support.ts`) and must be checked against bvr-03's results before bvr-15.

**Files (all new):**
- `frontend/lib/voice-capture/`:
  - `types.ts`: states, reasons, the piece, the uploader contract.
  - `config.ts`:
    - about 32 kbps;
    - 5-second pieces;
    - a 2-hour fallback cap (the server passes the real value);
    - pieces older than 24 hours are dropped;
    - retry delays of 1, 3, 10 and 30 seconds;
    - format order webm/opus, then mp4, then ogg.
  - `support.ts`: desktop Chrome and Edge only (BR-14). It also needs a secure context, MediaRecorder, AudioContext, IndexedDB, and a format the browser takes. Phones, Safari, Firefox and Opera report "not supported" before anything records (BR-13).
  - `mixer.ts`: the WebAudio mixer.
    - It takes the voice tracks themselves and never touches the remote audio element or the volume boost.
    - It is not connected to the speakers.
    - It has a gain per voice, so a voice can be silenced in the recording (BC-12). Muting already switches the mic track off, which records as silence; the gain is a second safeguard.
  - `piece-store.ts`: IndexedDB store (`consult-voice-pieces`), plus an in-memory store with the same behaviour for tests.
  - `piece-sender.ts`: sends pieces one at a time, oldest first.
    - A piece is deleted only after the server confirms or refuses it.
    - A thrown error retries after a growing delay.
    - A refusal stops the recorder.
  - `tab-lock.ts`: a Web Locks lock per consult (BC-6). A second tab gets `failed / another_tab`.
  - `recorder.ts`: `createVoiceRecorder`, with `start`, `addTrack`, `removeTrack`, `setMuted`, `pause`, `resume`, `stop`, `flush` and `dispose`.
    - States: `idle`, `recording`, `paused`, `stopped`, `failed`, `not_supported`, with a reason.
    - It counts recorded time without pauses and stops at the cap with `max_length`.
    - `stop` resolves only after the last piece is stored.
    - No public method throws.
  - `stand-in-uploader.ts`: confirms every piece and discards it. For tests and wiring only; bvr-11 replaces it.
- `frontend/hooks/useVoiceRecorder.ts`: one recorder per session id, shows its state, and disposes on unmount.

**Design choices to review:**
- **The stretch number is the epoch milliseconds of the run's start.** Stretches stay ordered across reloads with nothing kept on the device beyond the pieces, so §3.4 "nothing remains" holds as soon as the last piece is confirmed. bvr-09 must accept a 13-digit stretch number in the path.
- **Leftovers from another consult** are sent only when that consult's recorder is created again. If it never is, they are dropped after 24 hours. This loses at most the unsent seconds of a consult the doctor never reopens; it is flagged for bvr-11 and bvr-15.
- **Without Web Locks**, the recorder refuses rather than risk two recorders. Every supported browser has Web Locks.
- **A piece the server refuses** (for example the patient withdrew) is deleted from the device, and the recorder stops with `server_refused`.

**Verified (6 Dec 2026):**
- Vitest: 34 tests across `lib/voice-capture/__tests__/recorder.test.ts`, `support-and-mixer.test.ts` and `hooks/__tests__/useVoiceRecorder.test.ts`, all passing. They cover:
  - not supported;
  - recording and clearing the device;
  - voices added, removed and muted;
  - pause leaves nothing in the file and no time on the clock;
  - stop stores the last piece;
  - retry until confirmed;
  - a refusal;
  - reload recovery (old stretch first, new stretch after, other consults untouched);
  - stale pieces dropped;
  - the 2-hour cap;
  - two tabs, and a different consult not blocked;
  - a recorder failure ends in "failed" without throwing and releases the lock;
  - no console output;
  - the browser matrix and format choice;
  - the mixer;
  - the hook's lifetime.
- Frontend `tsc --noEmit`: no errors in the new files. The total stays at the 137 errors that existed before.
- ESLint on the new files: clean.

**Not verified:**
- No real browser has run the recorder. That needs the rooms (bvr-11) and the trial devices (bvr-03 / bvr-15).
- The IndexedDB store has no unit test, because jsdom has no IndexedDB and no new dependency was added. It is a thin adapter; the in-memory store with the same contract is what the tests exercise. bvr-15's reload and network-off steps cover it on real browsers.


**Changed by bvr-11 (6 Dec 2026):** `useVoiceRecorder` no longer stops sending on unmount. It stops the recorder, keeps sending for up to 110 s (inside the server's 2-minute grace), then disposes. Reason: the voice room and the cockpit's Done unmount the room the moment a call ends. The stand-in uploader is replaced in the rooms by `server-uploader.ts`.
---

## 🔗 Related Tasks

- [`bvr-03`](../../p0-decide/Tasks/task-bvr-03-browser-capture-trial.md) — what each browser can do
- [`bvr-09`](./task-bvr-09-upload-and-assemble.md) — the real uploader's server side
- [`bvr-11`](./task-bvr-11-rooms-notice-and-indicator.md) — puts the recorder in the rooms

---

**Last Updated:** 2026-12-06
