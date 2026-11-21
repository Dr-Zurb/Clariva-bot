# Task soc-102: How the card went

## 📋 Task Overview

A Ready or Posted card that had a handoff shows the doctor one line, built from the timeline. The editor does not see it.

**Program / Phase:** social-assist · Phase 27 (round history)
**Batch:** [`plan-p27-social-assist-round-history-batch.md`](../plan-p27-social-assist-round-history-batch.md)
**Execution order:** [`EXECUTION-ORDER-p27-social-assist-round-history.md`](./EXECUTION-ORDER-p27-social-assist-round-history.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-18. A Ready or Posted card shows the doctor one line. The editor does not see it. A card that was never handed has no line.

**Change Type:**
- [ ] **Update existing** — the doctor's Ready and Posted card
- [ ] **Create new** — a small summary on that sheet

**Current State:**
- ✅ **What exists:** `soc-99` when this task starts. Ready and Posted cards already have their own sheet. The timeline keeps the editor login after the handoff ends. The editor's display name on the card is cleared at that point.
- ❌ **What's missing:** Any summary after the review is gone.
- ⚠️ **Notes:** The name comes from the editor login, and only when that login still exists. Do not log it.

**Scope Guard:**
- Expected files touched: the social card service and its test, the doctor's card response, a small new summary component and its test, `SocialCardPanel.tsx` only to place it, `CONTRACTS.md`
- The editor's card response does not include it
- Do not grow the review sheet

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — a read of the timeline, plus the editor's display name when the login still exists
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No. Do not log the name
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The summary
- [ ] 1.1 The doctor's Ready or Posted card carries one summary of its last handoff: the editor's display name when that login still exists, otherwise "the editor"; the number of cuts; the number of rounds; how many rounds were extra; how many cuts were not requested; days with the editor; days with the doctor
- [ ] 1.2 Days with the editor run from a handoff or a Send to the next cut. Days with the doctor run from a cut to the next Send, **Mark ready**, or take-back
- [ ] 1.3 A card with more than one handoff shows the last one, plus "and 1 earlier handoff"
- [ ] 1.4 A card that was never handed carries no summary. The editor's card never carries it

### 2. The line
- [ ] 2.1 On the Ready and Posted sheet, one line: **Priya · 5 cuts · 4 rounds · 2 extra · 5 days with Priya · 3 days with you**
- [ ] 2.2 Omit a count that is zero, except cuts and rounds

### 3. Contract and verification
- [ ] 3.1 `CONTRACTS.md` names the summary and says the editor does not receive it
- [ ] 3.2 The day counts match CH-49 on a fixed set of steps
- [ ] 3.3 A cut nobody requested counts as a cut and not as a round
- [ ] 3.4 A removed editor shows "the editor"
- [ ] 3.5 The editor's card response has no summary

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts`
- ⚠️ `backend/src/controllers/social-card-controller.ts`
- ⚠️ `frontend/components/dashboard/social/` — one small summary component and its test
- ⚠️ `frontend/components/dashboard/social/SocialCardPanel.tsx`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-48 and CH-49.
- The component is its own file. The card sheet only places it.

---

## ✅ Acceptance & Verification Criteria

- [ ] The line matches the timeline and names no patient
- [ ] The editor cannot see it

---

## 🔗 Related Tasks

- [`task-soc-99-timeline-routes.md`](./task-soc-99-timeline-routes.md) — the same steps, for the open handoff
- [`task-soc-103-phase-27-gate.md`](./task-soc-103-phase-27-gate.md) — the walk that checks the line

---

**Last Updated:** 2026-11-18
**Pattern:** A small component placed by the card sheet, the way review is mounted.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
