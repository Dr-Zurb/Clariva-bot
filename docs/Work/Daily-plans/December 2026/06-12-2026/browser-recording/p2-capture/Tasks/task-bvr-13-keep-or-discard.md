# Task bvr-13: Keep or not — the tick and the 24-hour window

## 📋 Task Overview

Give the doctor the choice. A tick at the end of the consult, unticked by default, that can be changed for 24 hours and then locks. Every choice is written to the audit trail.

**Program / Phase:** browser-recording · Phase 2 (capture)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-4, BR-5, BR-6, BR-7, BR-10
**Batch:** [`plan-p2-browser-recording-capture-batch.md`](../plan-p2-browser-recording-capture-batch.md) — BC-8
**Execution order:** [`EXECUTION-ORDER-p2-browser-recording-capture.md`](./EXECUTION-ORDER-p2-browser-recording-capture.md)
**Estimated Time:** 7 hours
**Status:** 🔄 **CODE DONE** (6 Dec 2026). CONTRACTS.md updated (owner approved, 6 Dec 2026); 4.1 deferred to `bvr-19`; browser check not done (see Notes).

**Change Type:**
- [x] **New feature** — an endpoint and a service, plus changes to three existing screens

**Current State:**
- ✅ **What exists:**
  - `EndCallConfirmModal.tsx`: "End this call?" Its only props are open, cancel, and confirm. Both rooms use it. Shift-click and several other end paths skip it.
  - `CallPostCallSummary.tsx`: the after-call summary, used by both rooms and by history.
  - `components/consultation/cockpit/EndedCard.tsx`: shown for an ended consult in the cockpit. It is the one screen the doctor reaches after every way of ending.
  - `components/patients-v2/ConsultTimelinePane.tsx` shows chips "Recording" and "Recording deleted (retention)".
  - The capture record from `bvr-08`, with the choice and the lock time.
- ❌ **What's missing:** Any way to choose, and any screen that shows the choice.
- ⚠️ **Notes:**
  - In the voice cockpit the doctor appears never to reach the after-call splash or summary: the room is replaced as soon as the call ends. Check it. It is why the tick must also be on the ended card.
  - The cockpit keeps showing "live" until the doctor presses Done. Check when the ended card first appears.

**Scope Guard:**
- Expected files touched: a service, a controller and route, Zod schema, `EndCallConfirmModal.tsx`, `EndedCard.tsx` or `CallPostCallSummary.tsx`, `ConsultTimelinePane.tsx`, `CONTRACTS.md`, `guide.ts`, tests
- No "always keep" setting. No delete button. No playback (Phase 3).

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md) · [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) · [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) §D, §F · [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — whether patient voice becomes part of the record
  - [x] **RLS verified?** Y — only the doctor of that consult can choose (service check; another doctor gets 404). The service role writes; no new policy.
- [x] **Any PHI in logs?** No. Audit rows hold the session id, the actor, `from`, `to`, the capture state, and the time. The log line holds the session id, action, from and to.
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — this choice decides between deletion in 24 hours and retention for years

---

## ✅ Task Breakdown

### 1. Backend
- [x] 1.1 Set the choice: keep or not. Only the doctor of that consult. Only when a voice file exists and the patient's yes still stands.
- [x] 1.2 Allowed until the lock time, which is 24 hours after the consult ended (BC-8). After it, refused.
- [x] 1.3 The default with no choice made is "not kept"
- [x] 1.4 An audit row for every choice and every change: who, when, from what to what (BR-10)
- [x] 1.5 Read the choice, the lock time, and whether it is locked, for the screens

### 2. The tick
- [x] 2.1 On the end-call box, for the doctor only: "Keep the voice recording of this consult". Unticked.
- [x] 2.2 On the ended consult: the same tick, with "You can change this until <time>"
- [x] 2.3 Shown only when a voice file exists or is being captured. If nothing was captured, say so instead. If the patient said no, or changed to no, say that and offer no tick.
- [x] 2.4 If the recording has gaps, say so beside the tick
- [x] 2.5 Every way of ending a call that skips the box leaves it unticked (BR-4)
- [x] 2.6 A tick made on the end box before the file is joined still counts

### 3. After the window
- [x] 3.1 Kept: "Voice kept. It cannot be deleted." No control.
- [x] 3.2 Not kept: "Voice not kept." No control.
- [x] 3.3 The timeline chips say the same

### 4. Guide, docs, tests
- [ ] 4.1 `guide.ts` explains the tick and the 24 hours — **deferred to `bvr-19`** (recording stays off for real doctors; decided 6 Dec 2026)
- [x] 4.2 `CONTRACTS.md`: the new endpoint. Ask for approval first. — **approved by the owner and applied, 6 Dec 2026**
- [x] 4.3 Unit tests: wrong doctor, no file, the patient said no, the patient withdrew, inside and outside the window, change twice, the default
- [x] 4.4 Component tests for the tick in each state. Type-check and lint.

### 5. Browser check
- [ ] 5.1 End a call with the box and tick. End a call with shift-click and tick from the ended card. End with Done.
- [ ] 5.2 Keyboard only, and at a narrow width
- [ ] 5.3 Record the route, what was done, and what was seen

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The tick is never pre-ticked by the product.
- Nothing in the screen can delete a kept recording (BR-7).
- The lock is enforced by the server. Hiding the control is not enough.
- The wording must be plain to a doctor at the end of a clinic day: what is kept, until when the choice can change, and that a kept recording cannot be deleted.

---

## ✅ Acceptance & Verification Criteria

- [ ] Unticked by default on every path
- [ ] The choice can change until the lock time and never after, by screen or by API
- [ ] Every choice is in the audit trail with who and when
- [ ] No patient detail is in any audit row or log line

---

## 📝 Notes

### 6 Dec 2026 — what was built

**Backend**
- `backend/src/services/consult-voice/keep-status.ts` (new): one pure rule, `voiceKeepStatus`, used by the doctor view, the endpoint and the timeline. Statuses: `open`, `kept`, `not_kept`, `nothing_captured`, `patient_said_no`, `patient_withdrew`. A choice past its lock time reads as locked even before the clean-up job runs, so no screen offers a tick the server refuses. `effectiveLockAt`: the row's `choice_locks_at`, or 24 hours after `consultation_sessions.actual_ended_at` while the file is not yet joined, or null while the consult is live.
- `service.ts`: `setKeepChoice` (§1.1–1.4) and a `keepChoice` part on the doctor view (§1.5): returned whenever the consult has a capture record, in every mode; null when it has none. Rules:
  - consult's own doctor only (else 404), in every `RECORDING_MODE` (owner, 6 Dec 2026; see below);
  - only in `capturing` or `awaiting_choice` with `patient_answer = 'yes'` — so a tick from the end box before the join counts (§2.6), and the join keeps `keep`;
  - refused at or after the lock (`VOICE_KEEP_LOCKED`). Enforced twice: in the service, and in the database update (`choice_locks_at` null or later than now), so hiding the control is never the only guard;
  - the default stays `keep = false`, `choice_by = null` (no write until the doctor chooses);
  - ledger: `voice_keep_choice_made` for the first choice, `voice_keep_choice_changed` after, each `attempted` then `completed` (or `failed`), metadata `{ from, to, capture_state }`, `action_by` = the doctor. A repeat of the current choice writes nothing;
  - the update is conditional on the state, the yes, the current `keep` and the lock. A lost race re-reads: same value set elsewhere → accepted; job locked it → `VOICE_KEEP_LOCKED`; patient withdrew → `VOICE_KEEP_NO_CONSENT`; other value set elsewhere → `VOICE_KEEP_CHANGED`.
- bvr-14's race rule is unchanged: the job locks with a conditional update on `keep`, so a tick that lands before its lock wins; the job then locks the new value on its next run (tested).
- `store.ts` + `fakes.ts`: `updateChoice`. Controller `setVoiceKeepChoiceHandler` (Zod `{ keep: boolean }`, strict). Route `PUT /api/v1/consultation/:sessionId/voice-capture/keep` (`authenticateToken`, `voiceCaptureLimiter`).
- `patient-consult-timeline-service.ts`: each entry gains `voice: { status, locksAt } | null` (§3.3).
- No migration. Migration `296` already has every column and ledger action needed.

**Frontend**
- `lib/voice-capture/client.ts`: `VoiceKeepChoiceView`, `keepChoice` on the doctor view, `setVoiceKeepChoice`.
- `lib/voice-capture/pending-keep.ts` (new): the end-box tick is held in memory (never on disk) until the server accepts it; a refusal the server would repeat clears it.
- `components/voice-capture/VoiceKeepChoice.tsx` (new): the words, `EndBoxVoiceKeep`, `VoiceKeepPanel`, `endBoxKeepChoice`.
- `EndCallConfirmModal.tsx`: optional `voiceKeep`; the tick is reset to unticked every time the box opens; `onConfirm({ keepVoice })`. When the voice part shows, the body reads "The chat is not deleted." instead of "Your conversation will not be deleted.", so it does not contradict the 24-hour deletion.
- `VoiceConsultRoom.tsx`, `VideoRoom.tsx`: doctor side only, the box gets the keep view from the in-call poll; on confirm with the tick the tick is sent. Shift-click, the media-session stop key and the patient leaving go through `handleLeave` / `handleEndConfirmConfirm` directly and send no tick (§2.5).
- `hooks/useVoiceKeepChoice.ts` (new) + `EndedCard.tsx`: the tick on the ended consult with "You can change this until <time>", the outcome after the lock, a gap note, and a re-send of an end-box tick that did not reach the server (only if the server shows no choice yet). The panel sits **outside** the next-patient countdown overlay and beside the end-of-day card, so neither hides it. Shown whenever the consult has a capture record, in any mode.
- `ConsultTimelinePane.tsx` + `lib/api/patients.ts`: chips "Voice kept. It cannot be deleted.", "Voice not kept.", "Voice not kept (patient said no)", and, while open, "Voice: keep or not until <time>".

**The two checks in Current State (from the code, not seen in a browser):** the cockpit maps both `wrap_up` (session ended, appointment not yet completed) and `ended` to `EndedCard` (`CenterPane.tsx`), so the ended card shows as soon as the cockpit sees `consultation_sessions.status = 'ended'`, before Done. The voice room is replaced when the call ends, which is why the tick is on the ended card as well as the end box.

### What ran
- Backend: `npx jest tests/unit/services/consult-voice tests/unit/services/patient-consult-timeline-service.test.ts` — 5 suites, 109 tests pass (new `keep-choice.test.ts`: 21; bvr-14 `cleanup-worker.test.ts` re-run and passing). `npx tsc --noEmit` clean. ESLint on the touched source files: no new warnings or errors.
- Frontend: `npx vitest run components/voice-capture components/patients-v2/__tests__/ConsultTimelinePane.test.tsx hooks/__tests__/useConsultVoiceCapture.test.ts` — 60 pass (new `voice-keep.test.tsx`: 27). Wider run of `components/consultation` and the cockpit suites: 503 pass, 3 fail in `cockpit/__tests__/RxSectionNav.test.tsx` (IntersectionObserver mock; that file imports nothing touched here). `tsc --noEmit`: 137 errors, the known baseline, none in touched files. ESLint on touched files: clean (the two room files keep their two older warnings).

### Section 5 — browser check: not done
- The local backend runs with recording off, so the GET returns `keepChoice: null` and neither the box nor the card shows anything. A real end-of-call needs a live Twilio call and a microphone; the built-in browser has neither.
- The built-in browser showed `localhost:3000` up at the sign-in page. The only test login is in `frontend/.env.local`, which is not a seed or example file, so it was not typed into the page.
- Not checked: 5.1 (box + tick, Shift-click + card, Done), 5.2 (keyboard, narrow width; the component tests cover keyboard focus and the native checkbox), 5.3.

### Residuals
- The PostgREST filter `choice_locks_at.gt."<iso>"` in `updateChoice` is tested only against the in-memory fake. Check it once against the test database.
- An end-box tick lives in page memory. If the tab closes or reloads before the server answers, it is lost and the record stays unticked (the safe default). The ended card shows the truth.
- When the next-patient countdown or the doctor moves on, the ended card of the previous consult is out of sight. The doctor can still reach it from the patient timeline within 24 hours; nothing reminds them.
- In a mode other than `browser`, `onConsultEndedForVoice` (bvr-09) does not run, so a capture finished while the consult was still live keeps its provisional lock (finish time + 24 h) instead of end + 24 h. That lock is earlier than it should be. It can only happen if something finishes a capture during a live consult and the mode is then rolled back. Not changed here.

### Owner decisions (6 Dec 2026, "Yes, go ahead")
1. **CONTRACTS.md:** the draft below was approved and applied to `docs/Reference/engineering/architecture/CONTRACTS.md` (version 1.6.0), marked "approved by the owner 6 Dec 2026". It was applied with the change from decision 2.
2. **The tick works in every recording mode.** `setKeepChoice` no longer requires browser mode, and `GET /` returns `keepChoice` whenever a capture record exists, in any mode, so a rollback never deletes a recording the doctor wanted to keep. The in-call fields (`answer`, `state`, `saving`) stay browser-only, so no recorder starts in another mode. All other rules are unchanged: own doctor, a file or capture, the patient's yes, the 24-hour lock. Frontend: the box and the card show whenever `keepChoice` is present. Tests: `keep-choice.test.ts` proves the tick, the view and the job's keep with the mode `off` and `twilio`, and that every other rule holds with the mode `off`; `voice-keep.test.tsx` proves the card shows and sets the choice with the mode `off`.
3. **The open-window timeline chip** "Voice: keep or not until <time>" stays (approved).

Re-run after these changes: backend focused jest, 5 suites, 109 pass (bvr-14 `cleanup-worker.test.ts`: 33 pass); backend tsc clean. Frontend focused vitest, 4 files, 60 pass; frontend tsc at the 137 baseline. ESLint on touched files clean.

### Draft for CONTRACTS.md (applied 6 Dec 2026, with decision 2; the text as added is in CONTRACTS.md)

Add to the table in "Consult voice capture (browser recording, bvr-09)":

| Method and path | Auth | Body | 200 `data` |
|---|---|---|---|
| `PUT /keep` | doctor JWT | `{ keep: boolean }` | `{ status, keep, chosen, locksAt, hasGaps, gapSeconds }` |

Change the `GET /` row's `data` to `{ recordingMode, answer, state, recordedSeconds, maxSeconds, saving, keepChoice: <keep view> | null }`.

Add this paragraph:

> `PUT /keep` (added in `bvr-13`): the doctor's "keep the voice recording" tick. Unticked by default (`keep: false`, `chosen: false`). Allowed only to the consult's doctor, only while the capture is `capturing` or `awaiting_choice` and the patient's answer is `yes`, and only until `locksAt`: 24 hours after the consult ended (null while the consult is live). A tick sent before the file is joined counts. The server enforces the lock. Every choice and change writes `voice_keep_choice_made` or `voice_keep_choice_changed` to the recording ledger with `from` and `to`; repeating the current choice changes nothing. `status` is `open`, `kept`, `not_kept`, `nothing_captured`, `patient_said_no` or `patient_withdrew`; once `locksAt` passes it reads `kept` or `not_kept` even before the clean-up job runs. `GET /` returns the same object as `keepChoice`, or `null` when the mode is not `browser`.

Add to the `409` codes: `VOICE_KEEP_NOTHING_SAVED`, `VOICE_KEEP_NO_CONSENT`, `VOICE_KEEP_LOCKED`, `VOICE_KEEP_CHANGED` (another window set the other value first).

In the patient consult timeline (`GET /api/v1/patients/:id/consult-timeline`), each item gains `voice: { status, locksAt } | null` (null when the consult has no voice record).

---

## 🔗 Related Tasks

- [`bvr-08`](./task-bvr-08-storage-and-capture-record.md) — stores the choice
- [`bvr-14`](./task-bvr-14-clean-up-job.md) — acts on it after 24 hours
- [`bvr-16`](../../p3-replay/Tasks/task-bvr-16-replay-from-our-storage.md) — plays what was kept

---

**Last Updated:** 2026-12-06
