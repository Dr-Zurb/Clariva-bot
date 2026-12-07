# Task bvr-06: Screens and the booking page when recording is off

## 📋 Task Overview

When the server says recording is off, no screen says or implies that a consult is being recorded, and no control offers to pause, save video, or draft from a transcript. An old test consult whose recording was deleted shows "unavailable", not an error.

**Program / Phase:** browser-recording · Phase 1 (off)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-2, BR-16
**Batch:** [`plan-p1-browser-recording-off-batch.md`](../plan-p1-browser-recording-off-batch.md) — BO-3, BO-4
**Execution order:** [`EXECUTION-ORDER-p1-browser-recording-off.md`](./EXECUTION-ORDER-p1-browser-recording-off.md)
**Estimated Time:** 5 hours
**Status:** 🟡 **CODE DONE 2026-12-06** — the browser walk (6.x) is left for `bvr-07`; 4.3 and 4.4 decided by the owner

**Change Type:**
- [x] **Update existing** — follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Booking page: `app/book/page.tsx` ~L997 shows `BOOKING_AUDIO_RECORDING_DISCLOSURE` from `lib/recording-audio-disclosure.ts`.
  - Call screens: `RecordingStatusSurface` ("Audio is being saved"), `RecordingControls`, `RecordingPausedIndicator`, a REC pill in the voice room, and "More" menu items (`VideoRoom.tsx` ~L7073, `VoiceConsultRoom.tsx` ~L1788).
  - Saving video: `VideoEscalationButton`, `PatientVideoOfferButton`, `DoctorVideoGrantExtendButton`, `VideoRecordingIndicator`, `VideoConsentModal`.
  - Pause state: `hooks/useRecordingState.ts` reads `GET /consultation/:id/recording/state` once.
  - Attestation: the page `app/dashboard/recording-attestation/`, and the gate in `ConsultationLauncher.tsx` (~L275, notice ~L754, button disabled ~L799).
  - After the call: `CallPostCallSummary.tsx` has a recording row with pills for available, processing, not recorded, and unavailable. `TranscriptDownloadButton.tsx` offers the transcript PDF.
  - The visit-note draft from a transcript: `components/cockpit/rx/subjective/VisitNarrativeAmendment.tsx`.
  - The patient's voice end screen says "Recording / transcript view coming soon." (`app/c/voice/[sessionId]/page.tsx` ~L549).
  - The in-app guide: `backend/src/services/liora/guide/guide.ts` ~L68–73 already says recordings are not offered today.
- ❌ **What's missing:** Any screen that asks the server whether recording is on.
- ⚠️ **Notes:**
  - `VideoRoom.tsx` is about 7,800 lines and `VoiceConsultRoom.tsx` about 2,000. Change as little as possible in them.
  - Tests exist for most recording components under `components/consultation/__tests__/`. The two rooms have no tests.

**Scope Guard:**
- Expected files touched: the booking page, the two rooms (small conditional changes), `ConsultationLauncher.tsx`, the attestation client, `CallPostCallSummary.tsx`, `VisitNarrativeAmendment.tsx`, the patient voice end screen, `guide.ts`, and tests
- More than five files, each a small change. Anything beyond this list needs approval.
- No component, hook, or copy file is deleted (BO-5)
- No new recording UI. That is Phase 2.

**Reference Documentation:**
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md) · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md) · [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Know the mode
- [x] ✅ 1.1 The screens learn from the server whether recording is on (BO-3), from an answer `bvr-04` already gives - **Completed: 2026-12-06**
- [x] ✅ 1.2 Until the answer arrives, show nothing about recording - **Completed: 2026-12-06**

### 2. Booking page
- [x] ✅ 2.1 No recording line when recording is off - **Completed: 2026-12-06**

### 3. Call screens, for doctor and patient, video and voice
- [x] ✅ 3.1 No "being saved" mark and no REC pill - **Completed: 2026-12-06**
- [x] ✅ 3.2 No Pause item in the menu and no paused banner - **Completed: 2026-12-06**
- [x] ✅ 3.3 No "save video" offer from either side - **Completed: 2026-12-06**

### 4. Before and after the call
- [x] ✅ 4.1 A doctor who has not accepted the attestation can start a consult. The attestation page says recording is not in use. - **Completed: 2026-12-06**
- [x] ✅ 4.2 A new consult shows no recording row after the call and in history - **Completed: 2026-12-06**
- [x] ✅ 4.3 An old test consult whose recording is gone from Twilio shows "unavailable" and no error screen (BO-4) - **Completed: 2026-12-06** (owner chose: no recording row, no error)
- [x] ✅ 4.4 No transcript download and no "draft from the transcript" entry for a consult with no transcript - **Completed: 2026-12-06** (owner chose to keep the PDF, renamed "chat and files")
- [x] ✅ 4.5 The patient's voice end screen no longer promises a recording or transcript view - **Completed: 2026-12-06**

### 5. Guide and tests
- [x] ✅ 5.1 Check `guide.ts` still matches every page touched here. Update it if a label changed. - **Completed: 2026-12-06**
- [x] ✅ 5.2 Update the component tests. Add a test for each surface with recording off. - **Completed: 2026-12-06**
- [x] ✅ 5.3 Frontend `tsc --noEmit`, lint, and the tests for the touched files - **Completed: 2026-12-06**

### 6. Browser check
- [ ] 6.1 With a test doctor and a dummy patient: book, join, run a video consult and a voice consult, end, and open history
- [ ] 6.2 At a narrow width as well
- [ ] 6.3 Record the route, what was done, and what was seen for each

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No build-time flag (BO-3).
- No new dependency and no new pattern outside the frontend standards.
- Hide by condition. Do not remove code that Phase 2 will reuse: the indicator, the pause controls, the paused banner.

---

## ✅ Acceptance & Verification Criteria

- [ ] No screen mentions recording for a new consult when recording is off
- [ ] An old test consult shows no error after its recording is deleted (checked in `bvr-07` 2.6)
- [ ] With the switch set to twilio on a test server, every surface comes back

---

## 📝 Notes

**6 Dec 2026 — built (not deployed, not committed, not walked in a browser).**

- **Mode from the server (1.1, 1.2):** the rooms read `recordingMode` from `GET /recording/state` through `useRecordingState`, which they already call; the booking page reads it from its page-info answer; the launcher, attestation page and setup checklist read it from `GET /recording-attestation`. Until an answer says `twilio`, nothing about recording shows. No build-time flag.
- **Rooms:** in `VideoRoom.tsx` and `VoiceConsultRoom.tsx` the old `recordingEnabled` gate now also needs `recordingMode === 'twilio'` (about 10 lines each). Every existing recording surface was already behind that gate: the status line, REC pill and header pill, Pause menu item, paused banner, save-video buttons, video consent modal. The save-video state hook no longer runs when off. No component was deleted.
- **Booking page:** the recording line shows only for `twilio`.
- **Attestation (4.1):** the launcher no longer blocks voice or video when off. The attestation page shows "Consults are not recorded right now…" with no clauses and no accept button. The setup checklist and the dashboard "Finish setup" card drop the "Accept recording terms" step (`onboarding-steps.ts`, `GettingStartedClient.tsx`, `OnboardingChecklistCard.tsx`: beyond the listed files, but they told doctors "Audio is recorded on every voice and video consult").
- **After the call (4.2):** the server answers `not-recorded` when off, and the summary now shows no recording row for `not-recorded`. With `twilio`, a failed recording also shows no row now (it used to show "Not recorded"). Owner, 6 Dec 2026: accepted; `twilio` is for rollback only.
- **4.3 — owner decision, 6 Dec 2026: keep it.** Was flagged as differing from the plan: with recording off, an old test consult also shows no recording row (the server does not ask Twilio), rather than "unavailable". No error screen either way. If the owner wants "unavailable" for old consults, it needs a lookup of whether the session ever had a recording.
- **4.4 — owner decision, 6 Dec 2026: keep the PDF button and rename it.** Done the same day: the button now reads "Download chat and files (PDF)" ("Preparing PDF…" while it works), its error messages say "PDF", and the panel heading and text read "Chat and files" / "A PDF of the chat and files from this consult. Every download is audited." (`TranscriptDownloadButton.tsx`, `ConsultArtifactsPanel.tsx`). Only the wording changed; the PDF itself is untouched. Earlier note: the disabled "View transcript" placeholder in the after-call summary is removed. The draft-from-transcript panel only opens for a completed transcript and the server now refuses it. `TranscriptDownloadButton` is left as is: its PDF is also the chat record (chat, attachments), and the phase's scope guard says not to change the chat export. Owner decision whether to hide it for voice and video consults.
- **4.5:** "Recording / transcript view coming soon." is removed from the patient's voice end screen.
- **5.1:** `guide.ts` already says recordings are not offered today; no label changed, so no edit.
- **Tests added:** `useRecordingState` keeps the mode; booking page shows the line only for `twilio`; attestation page off and on; checklist without the step; after-call summary hides the row for `not-recorded` and keeps it for `not-available`.
- **Checks run:** frontend `tsc --noEmit`: 138 errors, the same count as the recorded baseline, none in changed lines. ESLint on touched files: 0 errors, 6 old warnings. Vitest on consultation, hooks, onboarding, attestation and booking folders: 479 passed, 5 failed; 4 of those fail the same way on a clean copy of `HEAD`, and the fifth (`NextPatientCountdown`) passes when run alone (timing).


---

## 🔗 Related Tasks

- [`bvr-04`](./task-bvr-04-recording-switch.md) — gives the mode
- [`bvr-11`](../../p2-capture/Tasks/task-bvr-11-rooms-notice-and-indicator.md) — brings the indicator and the notice back for browser recording

---

**Last Updated:** 2026-12-06
