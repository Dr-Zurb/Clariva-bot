# Task soc-99: Reading the timeline

## 📋 Task Overview

Both sides can read the card's steps in order. The editor sees only the handoff they are on, and never sees a staff id.

**Program / Phase:** social-assist · Phase 27 (round history)
**Batch:** [`plan-p27-social-assist-round-history-batch.md`](../plan-p27-social-assist-round-history-batch.md)
**Execution order:** [`EXECUTION-ORDER-p27-social-assist-round-history.md`](./EXECUTION-ORDER-p27-social-assist-round-history.md)
**Estimated Time:** 3 hours
**Status:** ✅ **COMPLETED** 2026-11-18. Both timeline reads exist. The editor sees the current handoff only. No staff id is returned.

**Change Type:**
- [ ] **Create new** — one read route on each side

**Current State:**
- ✅ **What exists:** `soc-98` when this task starts. The timeline and its writes from phase 26. Both sides already read lines through their `/turns` routes.
- ❌ **What's missing:** A read of the steps.
- ⚠️ **Notes:** No new table. The editor's route uses the same Cut check as their line list.

**Scope Guard:**
- Expected files touched: both route files, both card controllers, the social card service, their tests, `CONTRACTS.md`
- No sheet

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — a read of steps that hold no words
- [ ] **RLS verified?** N/A — the read policy is from `soc-91`. The routes still go through the service role, as the line lists do
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The doctor's route
- [ ] 1.1 `GET /api/v1/social/cards/:id/timeline`. The doctor, on any stage of their own card. Steps in time order
- [ ] 1.2 Each step returns the step, the number, whether a cut was requested, whether a round was extra, who, when, and the handoff number

### 2. The editor's route
- [ ] 2.1 `GET /api/v1/editor/cards/:id/timeline`, on the same chain and the same Cut check as the editor's line list
- [ ] 2.2 Only the current handoff. No staff id in the response

### 3. Contract and verification
- [ ] 3.1 `CONTRACTS.md` names both routes and the step shape
- [ ] 3.2 The doctor reads their card. Another doctor is refused
- [ ] 3.3 The handed editor reads the current handoff. After the handoff ends, the editor is refused

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/routes/api/v1/social-cards.ts`
- ⚠️ `backend/src/routes/api/v1/editor-cards.ts`
- ⚠️ `backend/src/controllers/social-card-controller.ts`
- ⚠️ `backend/src/controllers/editor-card-controller.ts`
- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-40 and CH-45.
- Validate the card id before the service. No try/catch in the controllers.

---

## ✅ Acceptance & Verification Criteria

- [ ] Both sides can read the steps they are allowed to see
- [ ] The editor's response has no staff id

---

## 🔗 Related Tasks

- [`task-soc-100-round-dividers.md`](./task-soc-100-round-dividers.md) — the thread that draws these steps

---

**Last Updated:** 2026-11-18
**Pattern:** The line-list routes on both sides.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
