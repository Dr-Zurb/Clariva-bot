# Task lio-58: Phase 12 gate

## 📋 Task Overview

Walk ratings on test doctors: save, change, clear, privacy between doctors, the readout, and account deletion. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 12 (feedback)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md)
**Batch:** [`plan-p12-liora-feedback-batch.md`](../plan-p12-liora-feedback-batch.md)
**Execution order:** [`EXECUTION-ORDER-p12-liora-feedback.md`](./EXECUTION-ORDER-p12-liora-feedback.md)
**Estimated Time:** 1.5 hours
**Status:** ⏳ PENDING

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
- [ ] 1.1 Thumb up a coach reply, then clear it, then thumb it down. The row matches each step
- [ ] 1.2 The row holds skill, rating, model, page kind, and time. No text anywhere
- [ ] 1.3 A second doctor cannot read the first doctor's ratings. Desk and editor are refused
- [ ] 1.4 `npm run liora:ratings` shows the counts, with "too few" where it should
- [ ] 1.5 On a throwaway doctor with ratings, account deletion removes them

### 2. Record
- [ ] 2.1 Remove the test data
- [ ] 2.2 Mark this task, the batch gate, the program index, and v3 with the date

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, the program index, `v3.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctors only. If a step fails, write it down and stop.

---

## ✅ Acceptance & Verification Criteria

- [ ] The walk matches the gate, or each miss is written down

---

## 🔗 Related Tasks

- [`task-lio-54-phase-11-gate.md`](../../p11-streaming/Tasks/task-lio-54-phase-11-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 8 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
