# Task soc-95: Both sheets stay current

## 📋 Task Overview

A Send, a cut, or the end of a handoff wakes the other open sheet. That sheet re-reads the card and its status.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** 2026-11-18. A timeline insert wakes the open sheet with reason `rounds`. The row is not forwarded.

**Change Type:**
- [ ] **Update existing** — the open-sheet watch

**Current State:**
- ✅ **What exists:** `soc-92` when this task starts. The open sheet already wakes on frame marks and on change rows, and re-reads through the API. The timeline joins the live publication in `soc-91`.
- ❌ **What's missing:** A wake when a step is written.
- ⚠️ **Notes:** Do not forward the step to the sheet. Do not draw the header here.

**Scope Guard:**
- Expected files touched: the social card client and its test
- Do not draw the review sheet

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A — the read policy is from `soc-91`
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The wake
- [ ] 1.1 Listen for new steps on the open card's timeline
- [ ] 1.2 Wake with a new reason, `rounds`, beside the existing `marks` and `changes` reasons
- [ ] 1.3 The payload of the wake is the reason only. The sheet re-reads the card

### 2. Verification
- [ ] 2.1 A new step wakes the watch with `rounds`
- [ ] 2.2 A change row still wakes with `changes`

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/social-cards.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__` — the watch test that already covers change rows

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-32 and CH-43.
- Residual: a locked editor without Cut still does not subscribe. Do not fix that here.

---

## ✅ Acceptance & Verification Criteria

- [ ] The other open sheet hears a Send and a cut without a reload
- [ ] The wake does not carry the step's fields

---

## 🔗 Related Tasks

- [`task-soc-92-round-steps.md`](./task-soc-92-round-steps.md) — what writes a step
- [`task-soc-96-round-sheet.md`](./task-soc-96-round-sheet.md) — the sheet that re-reads

---

**Last Updated:** 2026-11-18
**Pattern:** The change-row wake from phase 25.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
