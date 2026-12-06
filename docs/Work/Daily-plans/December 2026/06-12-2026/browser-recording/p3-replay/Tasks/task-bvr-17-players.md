# Task bvr-17: Players for the doctor and the patient

## 📋 Task Overview

Let the doctor and the patient listen to a kept recording in the product: play, seek, see where the recording was paused or has gaps. No download. Every state the recording can be in has plain words.

**Program / Phase:** browser-recording · Phase 3 (replay)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-8, BR-9
**Batch:** [`plan-p3-browser-recording-replay-batch.md`](../plan-p3-browser-recording-replay-batch.md) — BP-2, BP-3, BP-4
**Execution order:** [`EXECUTION-ORDER-p3-browser-recording-replay.md`](./EXECUTION-ORDER-p3-browser-recording-replay.md)
**Estimated Time:** 6 hours
**Status:** 🔄 **CODE DONE** (6 Dec 2026). 4.1 deferred to bvr-19. Section 5 is partly done: component and keyboard-label checks only; no real recording was played in a browser.

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `RecordingReplayPlayer.tsx`: asks for status and gaps, then a link. Shows "Recording is still processing" (~L162). Has tests, including for gaps.
  - `RecordingPlaybackPlayer`: the simple audio player. It offers the doctor a download.
  - `ConsultArtifactsPanel`: wraps the player for the doctor and the patient.
  - Doctor: `components/consultation/cockpit/EndedCard.tsx` shows the after-call summary and the artifacts panel.
  - Patient: `app/c/replay/[sessionId]/page.tsx` exchanges the patient's link for a short token, then shows the artifacts panel.
  - `CallPostCallSummary.tsx`: the recording row, with pills for available, processing, not recorded, and unavailable.
  - `VideoReplayWarningModal` and `VideoReplayOtpModal`: for saved video only.
  - Most replay API helpers in `lib/api.ts` use a plain fetch with no retry after a 401.
- ❌ **What's missing:** Words for the new states: waiting for the choice, kept, not kept, available to the patient from a date, patient access ended.
- ⚠️ **Notes:** The player fetches a new link when one expires. Check that still works with our links.

**Scope Guard:**
- Expected files touched: `RecordingReplayPlayer.tsx`, `RecordingPlaybackPlayer`, `ConsultArtifactsPanel`, `CallPostCallSummary.tsx`, the patient replay page, `guide.ts`, tests
- No new player. No change to the video replay modals.

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — reads through `bvr-16`
- [ ] **Any PHI in logs?** No. Never put a link in the console.
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The doctor
- [x] 1.1 Plays a kept recording from the ended consult and from history
- [x] 1.2 Sees a line that the patient is told when it is played
- [x] 1.3 No download control (BP-4)

### 2. The patient
- [x] 2.1 Plays a kept recording from the replay page once the choice is locked
- [x] 2.2 Before the lock: a plain line that says when it may become available, without promising it will
- [x] 2.3 Sees the date their access ends. After it, a plain line that it has ended and that they can ask the clinic (BR-8).
- [x] 2.4 If nothing was kept, or it was deleted at the patient's request: a plain line. No error.

### 3. Both
- [x] 3.1 Paused stretches and gaps are listed, as the gap list does today
- [x] 3.2 No "processing" or "being prepared" wording for browser voice
- [x] 3.3 Each refusal reason from `bvr-16` has its own words
- [x] 3.4 A link that expires mid-listen is renewed without losing the place
- [x] 3.5 An old test consult whose Twilio recording was deleted shows "unavailable" and no error

### 4. Guide and tests
- [ ] 4.1 (deferred to bvr-19) `guide.ts` matches the pages and labels touched
- [x] 4.2 Component tests for each state. Frontend `tsc --noEmit` and lint.

### 5. Browser check
- [ ] 5.1 Doctor and patient, each state, on a computer and on a phone
- [~] 5.2 Keyboard only: play, pause, and seek are reachable and labelled (labels checked in tests; native controls not driven in a browser)
- [x] 5.3 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Reuse the existing players. Remove what does not apply by condition.
- The wording must not promise the patient a recording. The doctor chooses.

---

## ✅ Acceptance & Verification Criteria

- [x] Both sides can listen, and neither can download (component tests)
- [x] Every state has plain words and no error screen
- [x] The paused stretches are visible

---

## 📝 Notes

### 6 Dec 2026 — what was built

**Design.** No new player. `RecordingReplayPlayer` reads the shapes from bvr-16 and shows words by refusal code. The doctor's ended card and the patient's `/c/replay/[sessionId]` page already mount it through `ConsultArtifactsPanel`, so both were covered with no change to those files.

**Changes**
- `lib/api.ts`: `ReplayDenyReason` gains `voice_not_kept`, `voice_choice_open`, `voice_deleted`. `ReplayStatusData` gains `source` and `voice`.
- `RecordingReplayPlayer.tsx`:
  - Words for each refusal, per role. Patient before the lock: "Not available yet", the doctor decides within 24 hours, and a recording is not guaranteed. Not kept, deleted, and "Your access has ended" (with the end date, and "ask the clinic") each have their own text. None is an error screen.
  - The same words appear when the refusal comes at play time (not only at the status check).
  - The doctor sees "The patient is told when you play this recording" for browser voice. The patient sees "Available to you until <date>".
  - The gap list is no longer shown when nothing can be played or while loading.
  - Renewal (3.4): when a link fails, the place is saved and restored on the new link. The player no longer resets when the patient page swaps in a new scoped token (token is read through a ref; the status and gap fetches depend on the session only).
  - Audio has an `aria-label`. The player already had `nodownload`, no download link, and no video toggle for voice (`hasVideo` is false).
- `RecordingPlaybackPlayer`, `ConsultArtifactsPanel`, the patient page and `CallPostCallSummary` are unchanged.
- Test, new: `components/consultation/__tests__/RecordingReplayPlayer.voice.test.tsx` (12 tests: each state, both roles, no download, gaps, refusal at play time, old Twilio "no recording", renew keeps place, token swap).

**What ran**
- Vitest: the new file, the existing multi-composition, gap list and post-call-summary tests (25 pass); bvr-13 tick tests (`voice-keep`, `patient-voice`) pass. In `components/voice-capture` and `cockpit`, 106 pass and 3 fail: the known `RxSectionNav` ones.
- `tsc --noEmit`: 137 errors, the baseline. None are in the files I changed. ESLint on the player and its new test: clean.

**Not done / residuals**
- **4.1 `guide.ts`:** deferred to bvr-19 (recording stays off for real doctors).
- **Section 5 browser check:** not done. Recording is off locally and the built-in browser has no microphone, so there is no kept recording to play. Not checked: real playback, seeking with the native controls, a phone-width layout, and keyboard use of the native audio controls. Only component tests ran.
- **Backend gap (not changed, for the owner):** `resolveRecordingForSession` in `post-call-summary-service.ts` returns "not-recorded" whenever Twilio recording is off, including `browser` mode. So the call-summary recording row stays hidden for a kept browser recording. The doctor can still play it from the artifacts panel below the summary, which is what the ended card and the appointment page mount. A truthful row needs the summary to ask the voice capture record.
- Status for `awaiting_choice` with the tick off returns `voice_not_kept` for the doctor, so the doctor may see "not kept" before the 24 hours end, while the tick can still be turned on. The words say "A recording that is not kept is deleted", which is early for that moment.
- `RecordingPlaybackPlayer` still offers the doctor a Download for Twilio recordings. It is reached only through the summary row, which cannot be reached for browser voice today. If the summary is fixed as above, it must use `RecordingReplayPlayer` for voice.
- The 24-hour wording is fixed text in the player, matching bvr-13. The status response carries no lock date.

---

## 🔗 Related Tasks

- [`bvr-16`](./task-bvr-16-replay-from-our-storage.md) — the server side
- [`bvr-12`](../../p2-capture/Tasks/task-bvr-12-pause-on-browser-capture.md) — the list of paused stretches

---

**Last Updated:** 2026-12-06
