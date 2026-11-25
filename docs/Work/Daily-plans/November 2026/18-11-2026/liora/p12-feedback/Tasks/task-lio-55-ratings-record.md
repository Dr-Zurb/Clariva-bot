# Task lio-55: The ratings record

## 📋 Task Overview

Store a doctor's thumbs up or down on a reply, with metadata only. Add a doctor-only route to save, change, and clear a rating, and remove ratings with the account.

**Program / Phase:** liora · Phase 12 (feedback)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-10
**Batch:** [`plan-p12-liora-feedback-batch.md`](../plan-p12-liora-feedback-batch.md) — FB-1…FB-5, FB-7
**Execution order:** [`EXECUTION-ORDER-p12-liora-feedback.md`](./EXECUTION-ORDER-p12-liora-feedback.md)
**Estimated Time:** 4 hours
**Status:** Done 25 Nov 2026. The owner applied migration `290` the same day and accepted the contract wording.

**Change Type:**
- [x] **Create new** — a migration, store methods, a route
- [x] **Update existing** — the ask reply (it must say which skill and model answered), the deletion scrub, `COMPLIANCE.md`. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Migrations `288` (`liora_profiles`) and `289` (`liora_notes`) set the pattern: keyed to the doctor, `ON DELETE CASCADE` from the login, RLS on, a select-own policy, writes by the service. `store.ts` wraps them. `account-deletion-pii-scrub.ts` already clears `liora_notes` and `liora_profiles`. The audit row for each ask records the skill key and model, but the reply the panel receives does not name them.
- ❌ **What's missing:** A ratings table, store methods, a route, the skill and model on the reply, and deletion.
- ⚠️ **Notes:** The panel needs to tell the server which skill and model a rating is about. Either the reply carries them, or it carries a short opaque reference the server resolves. Pick one, write why, and keep it free of any words. This is a contract change: show the owner the `CONTRACTS.md` wording before merging.

**Scope Guard:**
- Expected files touched: one migration, `store.ts`, a ratings service, `liora-controller.ts`, `routes/api/v1/liora.ts`, `ask.ts` or `rules.ts` for the reply field, `account-deletion-pii-scrub.ts`, tests, `CONTRACTS.md`, `COMPLIANCE.md`
- Read every earlier migration in order before writing this one
- No text column. No question, reply, title, or note stored

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Data Minimization, Data Lifecycle, Audit
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — ratings: metadata only
- [ ] **RLS verified?** Y — select-own, service writes, proven by a test with a second doctor
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — kept until the doctor clears it or the account is deleted

---

## ✅ Task Breakdown

### 1. Migration
- [x] 1.1 Read `288` and `289` in full and followed that pattern. 25 Nov 2026.
- [x] 1.2 A ratings table: doctor, skill key, rating (up or down only), model, page kind, time. RLS on, select-own policy, following `289`
- [x] 1.3 The owner applied it on 25 Nov 2026.

### 2. Route and service
- [x] 2.1 Save, change, and clear a rating for one reply. Zod in the controller, rules in the service
- [x] 2.2 Doctor only. The switch applies. Desk and editor refused by `authenticateToken`, same as the other Halo Sense routes
- [x] 2.3 The reply carries `rate`: id, skill, model, page kind. No chat words. A local refusal omits it. The chat is not stored, so the server cannot look the reply up until the doctor rates it.

### 3. Deletion and records
- [x] 3.1 The account-deletion scrub clears ratings, beside notes and the profile
- [x] 3.2 `COMPLIANCE.md` names ratings: metadata, purpose (tuning skills), retention, deletion
- [x] 3.3 `CONTRACTS.md` documents the route and the reply field. The owner accepted the wording on 25 Nov 2026.

### 4. Tests
- [x] 4.1 A second doctor cannot read or change a rating. Memory store, 25 Nov 2026. The select-own policy is in the migration and is not applied yet.
- [x] 4.2 A body with text in it is refused by Zod
- [x] 4.3 The scrub leaves no ratings. The test checks the three tables are cleared.

---

## 📁 Files to Create/Update

- ⚠️ `backend/migrations/` next free number
- ⚠️ `backend/src/services/liora/store.ts`, a ratings service, `ask.ts` or `rules.ts`
- ⚠️ `backend/src/controllers/liora-controller.ts`, `backend/src/routes/api/v1/liora.ts`
- ⚠️ `backend/src/services/account-deletion-pii-scrub.ts`
- ⚠️ Tests, `CONTRACTS.md`, `COMPLIANCE.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the `289` notes pattern for the table, RLS, store, and routes.
- `asyncHandler`, typed errors, canonical response helpers.

---

## ✅ Acceptance & Verification Criteria

- [x] A rating saves with no words, and only its doctor can read it. The live table was walked the same day.

---

## 🔗 Related Tasks

- [`task-lio-37-notes-record.md`](../../p8-memory/Tasks/task-lio-37-notes-record.md) — the pattern
- [`task-lio-56-thumbs-in-panel.md`](./task-lio-56-thumbs-in-panel.md) · [`task-lio-57-owner-readout.md`](./task-lio-57-owner-readout.md)

---

**Last Updated:** 2026-11-25
**Pattern:** Migration `289` and the notes routes.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
