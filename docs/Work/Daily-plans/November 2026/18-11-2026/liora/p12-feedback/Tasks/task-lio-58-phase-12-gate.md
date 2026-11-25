# Task lio-58: Phase 12 gate

## 📋 Task Overview

Walk ratings on test doctors: save, change, clear, privacy between doctors, the readout, and account deletion. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 12 (feedback)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p12-liora-feedback-batch.md`](../plan-p12-liora-feedback-batch.md)
**Execution order:** [`EXECUTION-ORDER-p12-liora-feedback.md`](./EXECUTION-ORDER-p12-liora-feedback.md)
**Estimated Time:** 1.5 hours
**Status:** Passed 25 Nov 2026. Walked on the laptop. Render was left for later.

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-55` through `lio-57` when this gate starts. The migration is applied.
- ❌ **What's missing:** The walk and the record.
- ⚠️ **Notes:** Use a throwaway doctor for account deletion, not the main test doctor.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v3's status
- Dummy data only

**Reference Documentation:**
- The batch plan's acceptance gate
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — test doctors' ratings
- [ ] **RLS verified?** Y — a second doctor cannot read them
- [ ] **Any PHI in logs?** No reply text in logs, audit, or console
- [ ] **External API or AI call?** Y — the asks that make replies to rate
  - [ ] **Consent + redaction confirmed?** Y
- [ ] **Retention / deletion impact?** Y — deletion is walked

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 Thumb up a coach reply, then clear it, then thumb it down. The row was up, then down. Clearing removed it. 25 Nov 2026.
- [x] 1.2 The row holds skill, rating, model, page kind, and time. No text anywhere
- [x] 1.3 A second throwaway doctor saw only their own row. Desk and editor were not signed in. The route still does not opt them in.
- [x] 1.4 `npm run liora:ratings` showed coach 3 up, share 100%, and writing as too few. No doctor id.
- [x] 1.5 On a throwaway doctor with a rating, the account scrub removed it, then the login was deleted.

### 2. Record
- [x] 2.1 Remove the test data. The signed-in thumb was cleared. The throwaway logins and their rows are gone. A later readout said no ratings.
- [x] 2.2 Mark this task, the batch gate, the program index, and v3 with the date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctors only. If a step fails, write it down and stop.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the gate, or each miss is written down

Walk record, 25 Nov 2026:

- On the Social board, a coach reply showed thumbs. Up saved a row: skill coach, rating up, the model name, page kind content, and a time. Up again cleared it. Down saved rating down. Down again cleared it. The screen never said the thumb was not saved.
- The API log for that ask had no question text.
- Four throwaway logins were created. Three coach ratings and one writing rating. The writing login could read only its own row. Scrubbing the first login left that rating at zero. Both remaining cells then said too few. The logins were deleted and a later readout said no ratings.
- Desk and editor were not signed in on this walk.

---

## 🔗 Related Tasks

- [`task-lio-54-phase-11-gate.md`](../../p11-streaming/Tasks/task-lio-54-phase-11-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 8 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
