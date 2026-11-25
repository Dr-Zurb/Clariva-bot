# Task lio-56: Thumbs in the panel

## 📋 Task Overview

Put a thumbs up and a thumbs down beside **Copy reply** under each of her replies. One tap saves, a second tap clears, the other thumb changes it.

**Program / Phase:** liora · Phase 12 (feedback)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-10
**Batch:** [`plan-p12-liora-feedback-batch.md`](../plan-p12-liora-feedback-batch.md) — FB-1, FB-3
**Execution order:** [`EXECUTION-ORDER-p12-liora-feedback.md`](./EXECUTION-ORDER-p12-liora-feedback.md)
**Estimated Time:** 2 hours
**Status:** Coded 25 Nov 2026. Thumbs sit beside Copy reply when the reply has a `rate` ticket.

**Change Type:**
- [x] **Update existing** — the panel and the API client. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Since 25 Nov each reply has an action row: **Copy reply**, and **Ask again** on the latest. Turns have stable ids. The route and reply field come from `lio-55`.
- ❌ **What's missing:** The thumbs, their state per reply, and the API calls.
- ⚠️ **Notes:** A failed save should not block the chat. Show a small inline note and let the doctor try again.

**Scope Guard:**
- Expected files touched: `HaloSensePanel.tsx`, `frontend/lib/liora/api.ts`, tests
- No free-text box

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the ratings route

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a rating
- [ ] **RLS verified?** Y — through the route from `lio-55`
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N — handled in `lio-55`

---

## ✅ Task Breakdown

### 1. The buttons
- [x] 1.1 Thumbs up and down beside **Copy reply** on every reply that carries `rate`. A local refusal has no ticket, so no thumbs.
- [x] 1.2 Pressed state is visible and announced (`aria-pressed`)
- [x] 1.3 One tap saves, a second clears, the other changes it

### 2. Failure
- [x] 2.1 A failed save restores the previous state and shows "That thumb was not saved."

### 3. Tests
- [x] 3.1 Up, then up again, clears. Up then down changes. `HaloSensePanel.rate.test.tsx`, 25 Nov 2026.
- [x] 3.2 The request carries no reply text

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/liora/HaloSensePanel.tsx`
- ⚠️ `frontend/lib/liora/api.ts`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Same size and style as **Copy reply**. Keyboard reachable.

---

## ✅ Acceptance & Verification Criteria

- [x] A thumb saves, clears, and changes, and the request has no words

---

## 🔗 Related Tasks

- [`task-lio-55-ratings-record.md`](./task-lio-55-ratings-record.md)

---

**Last Updated:** 2026-11-25
**Pattern:** The reply action row in `HaloSensePanel.tsx`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
