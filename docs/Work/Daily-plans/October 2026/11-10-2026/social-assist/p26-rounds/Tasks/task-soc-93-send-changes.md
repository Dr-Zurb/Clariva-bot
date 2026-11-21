# Task soc-93: Send changes

## 📋 Task Overview

The doctor sends the open rows to the editor as one round. The route checks whose turn it is, needs an open row, and refuses an extra round the doctor did not confirm.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-18. The doctor route exists. The sheet does not show the button yet.

**Change Type:**
- [ ] **Create new** — one doctor route

**Current State:**
- ✅ **What exists:** `soc-92` when this task starts. The doctor's change routes under `/api/v1/social/cards/:id/changes`. Typed conflict and validation errors.
- ❌ **What's missing:** A way to close a review and start a round.
- ⚠️ **Notes:** The editor gets no such route. This task sends no email.

**Scope Guard:**
- Expected files touched: the doctor card routes, the doctor card controller, the social card service, their tests, `CONTRACTS.md`
- No sheet
- The body cannot carry a round number or a role

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a `sent` step, and the round on draft rows
- [ ] **RLS verified?** N/A — no new policy. Writes stay on the service role
- [ ] **Any PHI in logs?** No. Do not log the rows
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The route
- [ ] 1.1 `POST /api/v1/social/cards/:id/rounds`. Validate with Zod before the service. The body may hold `extra` as true, and nothing else
- [ ] 1.2 The controller uses the shared async wrapper. No try/catch in the controller

### 2. The rules
- [ ] 2.1 Only a handed Making card that is with the doctor. Otherwise a typed conflict the sheet can tell apart: the card is with the editor
- [ ] 2.2 At least one open row on the current list, whether it is a draft or carried from an earlier round. Otherwise a validation error: add a change first
- [ ] 2.3 When a number was copied at handoff and this round would pass it, refuse unless `extra` is true, with a typed conflict the sheet can tell apart from 2.1. With `extra` true, save the round as extra
- [ ] 2.4 Write `sent` with the next round number for this handoff. Stamp every draft row with that round. Open rows carried from an earlier round keep their own round
- [ ] 2.5 Two Sends at once cannot both take the same round
- [ ] 2.6 The response is the card with its new status

### 3. Audit and contract
- [ ] 3.1 Audit `social_card_round` with field names only
- [ ] 3.2 `CONTRACTS.md` — the route, the body, the three refusals, and that the editor has no such route

### 4. Verification
- [ ] 4.1 A controller test: an unknown key is refused before the service
- [ ] 4.2 Refused while the card is with the editor
- [ ] 4.3 Refused when no row is open
- [ ] 4.4 Refused past the copied number without `extra`. Saved as extra with it
- [ ] 4.5 Drafts take the new round. Carried open rows keep theirs
- [ ] 4.6 A second Send for the same round is refused

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/routes/api/v1/social-cards.ts`
- ⚠️ `backend/src/controllers/social-card-controller.ts`
- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/tests/unit/controllers/social-card-controller.test.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-31, CH-33, CH-34, and CH-36.
- The server, not the sheet, decides that a round is extra.

---

## ✅ Acceptance & Verification Criteria

- [ ] A round cannot start while the editor is cutting
- [ ] An extra round always carries the doctor's confirmation

---

## 🔗 Related Tasks

- [`task-soc-92-round-steps.md`](./task-soc-92-round-steps.md) — whose turn it is
- [`task-soc-96-round-sheet.md`](./task-soc-96-round-sheet.md) — the button and the question

---

**Last Updated:** 2026-11-18
**Pattern:** The doctor's change routes.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
