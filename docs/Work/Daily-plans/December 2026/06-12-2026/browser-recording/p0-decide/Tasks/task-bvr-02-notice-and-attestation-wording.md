# Task bvr-02: Patient notice and doctor attestation wording

## 📋 Task Overview

Get the owner's approved words for two texts: what the patient is told before a call, and what the doctor accepts before using recording. Give each a version date.

**Program / Phase:** browser-recording · Phase 0 (decide)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-3, BR-7, BR-8, BR-9, "Wording"
**Batch:** [`plan-p0-browser-recording-decide-batch.md`](../plan-p0-browser-recording-decide-batch.md) — BD-3
**Execution order:** [`EXECUTION-ORDER-p0-browser-recording-decide.md`](./EXECUTION-ORDER-p0-browser-recording-decide.md)
**Estimated Time:** 1 hour of owner time
**Status:** ⏳ **PENDING** — the owner approved the drafts with two changes on 6 Dec 2026. The final read of the changed English, and of the Hindi draft, is open.

**Change Type:**
- [x] **Docs only** — the product plan

**Current State:**
- ✅ **What exists:**
  - Patient line: `frontend/lib/recording-audio-disclosure.ts`. "Every consult is audio-recorded as part of the medical record…" A disclosure with no tick box. Shown on the booking page only (`app/book/page.tsx` ~L997).
  - Doctor clauses: `backend/src/constants/recording-attestation.ts`. Six clauses, version `DRAFT-REC-D2-UNAPPROVED`. Clause 1: "You cannot disable this."
  - The same texts are copied in `docs/Legal/shown/booking-and-recording.md`.
  - The texts are in the product plan under "Wording": the booking notice, the waiting-room question, the guest notice, and eight doctor clauses, with a first Hindi draft of the patient texts.
- ❌ **What's missing:** Owner-approved text and a version date for either.
- ⚠️ **Notes:**
  - `Legal/README.md` L7: a changed notice gets a new version date, and people who already agreed are asked again.
  - No patient waiting room shows a recording notice today. The guest invite page shows none either.

**Scope Guard:**
- Wording only. No code and no change to `Legal/shown/` here. `bvr-11` puts the text in the product, and `bvr-19` updates the legal shelf.
- Expected files touched: `docs/Work/Product plans/browser-recording/v1.md`

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N. The text describes it.

---

## ✅ Task Breakdown

### 1. Patient notice
- [ ] 1.1 The owner reads the three patient texts in the product plan and corrects them. The waiting-room question must say: voice may be saved, no video, the patient can pause, not-kept voice is deleted within 24 hours, kept voice can be heard for 90 days, the patient is told about clinic replays, and saying no changes nothing about the consult.
- [x] ✅ 1.2 The patient agrees with a Yes or No before each consult (owner decision 3, BR-3) - **Completed: 2026-12-06**
- [x] ✅ 1.3 English and Hindi at launch (owner decision 9). A first Hindi draft is in the product plan - **Completed: 2026-12-06**
- [ ] 1.4 The owner reads the Hindi draft and corrects it

### 2. Doctor attestation
- [ ] 2.1 The owner reads the eight clauses. Clause 8 is new, and clauses 1 and 4 changed on 6 Dec 2026.
- [ ] 2.2 Choose the version string. It must not reuse `DRAFT-REC-D2-UNAPPROVED` or the retired patient consent `v1.0`.

### 3. Record
- [ ] 3.1 Mark the text in the product plan as final, with the version date and "approved by the owner on <date>"
- [ ] 3.2 Note whether counsel has seen it

---

## ✅ Acceptance & Verification Criteria

- [ ] Both texts in the product plan are marked approved, with a date
- [ ] The attestation has a version string
- [ ] Nothing in either text promises a transcript, a download, or saved video

---

## 📝 Notes

---

## 🔗 Related Tasks

- [`bvr-01`](./task-bvr-01-counsel-questions.md) — counsel may change the wording
- [`bvr-11`](../../p2-capture/Tasks/task-bvr-11-rooms-notice-and-indicator.md) — shows the notice
- [`bvr-19`](../../p3-replay/Tasks/task-bvr-19-legal-and-reference-docs.md) — updates the legal shelf and the attestation constant

---

**Last Updated:** 2026-12-06
