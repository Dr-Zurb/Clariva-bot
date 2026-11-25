# Task lio-37: The notes record

## 📋 Task Overview

Store a doctor's approved notes. Only that doctor can read or change them. Doctor-only routes list, add, edit, delete, and clear notes. Withdrawal and account deletion clear them, and account deletion also clears the profile.

**Program / Phase:** liora · Phase 8 (memory)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-8, JP-9
**Batch:** [`plan-p8-liora-memory-batch.md`](../plan-p8-liora-memory-batch.md) — ME-3, ME-6, ME-8, ME-9
**Execution order:** [`EXECUTION-ORDER-p8-liora-memory.md`](./EXECUTION-ORDER-p8-liora-memory.md)
**Estimated Time:** 6 hours
**Status:** ⏳ **CODED 25 Nov 2026. Migration `289` applied the same day.**

**Change Type:**
- [x] **Create new** — a migration, store methods, routes
- [x] **Update existing** — withdrawal and the account-deletion scrub. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Migration `289_liora_notes.sql`. Store methods, doctor routes, mask refusal, caps of 20 notes and 160 characters, withdrawal clears notes, and account deletion clears notes and the profile.
- ❌ **What's missing:** A signed-in walk of add, edit, delete, and clear through the screen.
- ⚠️ **Notes:** The owner applied migration `289` on 25 Nov 2026. The notes table is present on the database this app uses. Desk and editor use the same `authenticateToken` refusal proven on 25 Nov 2026. They were not logged in again. The second-doctor test uses the memory store. The SQL test checks the own-row policy.
- ⚠️ **Notes:** `account-deletion-pii-scrub.ts` does not name any Halo Sense table today. Their rows go only if the login itself is deleted. Close that for the notes and the profile here. No doctor data export exists in the backend yet. Record that the notes and profile must be in it when it is built.

**Scope Guard:**
- Expected files touched: one migration, `store.ts`, a notes service, the Liora controller and routes, `ask.ts` (withdrawal), `account-deletion-pii-scrub.ts`, tests, `CONTRACTS.md`, `DB_SCHEMA.md` if the repo keeps one
- No chat text is stored
- Read every earlier migration in order before writing this one

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Access Control, Data Lifecycle, Audit
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — doctor-written notes. Not PHI by rule, and the mask refuses any note it would change
- [ ] **RLS verified?** Y — own-row only, proven by a test with a second doctor
- [ ] **Any PHI in logs?** No. No note text in logs or audit
- [ ] **External API or AI call?** N in this task
- [ ] **Retention / deletion impact?** Y — cleared by the doctor, by withdrawal, and by account deletion

---

## ✅ Task Breakdown

### 1. Migration
- [x] 1.1 Read migrations in order, with `287` and `288` in full
- [x] 1.2 A notes table keyed to the doctor, with RLS on and own-row policies, following `288`
- [x] 1.3 The owner applies it in each environment. Record the date. Applied 25 Nov 2026. The notes table is present.

### 2. Store and service
- [x] 2.1 List, add, edit, delete one, and clear all for the asking doctor
- [x] 2.2 Every add and edit passes the mask. If the mask would change the line, it is refused with a plain reason
- [x] 2.3 Caps on count and length. Record the numbers in v2's open numbers
- [x] 2.4 Each change is audited as metadata only

### 3. Routes
- [x] 3.1 Doctor only. Desk and editor refused. The switch applies. The agreement is not required to view or delete, so a doctor can always clear their notes
- [x] 3.2 Zod validation in the controller. Business rules in the service
- [x] 3.3 `CONTRACTS.md` documents the routes and errors

### 4. Clearing
- [x] 4.1 Withdrawing the agreement clears the notes
- [x] 4.2 The account-deletion scrub clears the notes and the profile
- [x] 4.3 Record the export gap in the batch plan's notes

### 5. Tests
- [x] 5.1 Another doctor can never read or change a note
- [x] 5.2 A note with a dummy patient name is refused
- [x] 5.3 Withdrawal and the scrub leave no notes

---

## 📁 Files to Create/Update

- ⚠️ `backend/migrations/` next free number
- ⚠️ `backend/src/services/liora/store.ts`, a notes service
- ⚠️ `backend/src/controllers/liora-controller.ts`, `backend/src/routes/api/v1/liora.ts`
- ⚠️ `backend/src/services/liora/ask.ts` (withdrawal)
- ⚠️ `backend/src/services/account-deletion-pii-scrub.ts`
- ⚠️ Tests, `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the `288` profile pattern for the table, RLS, store, and routes.
- `asyncHandler`, typed errors, and the canonical response helpers.

---

## ✅ Acceptance & Verification Criteria

- [ ] A doctor can add, list, edit, delete, and clear notes through the routes
- [x] RLS, withdrawal, and account deletion are proven by tests

---

## 🔗 Related Tasks

- [`task-lio-10-profile-records.md`](../../p2-profile/Tasks/task-lio-10-profile-records.md) — the pattern
- [`task-lio-38-propose-a-note.md`](./task-lio-38-propose-a-note.md) · [`task-lio-39-notes-on-profile-and-skills.md`](./task-lio-39-notes-on-profile-and-skills.md)

---

**Last Updated:** 2026-11-25
**Pattern:** Migration `288` and the profile routes.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
