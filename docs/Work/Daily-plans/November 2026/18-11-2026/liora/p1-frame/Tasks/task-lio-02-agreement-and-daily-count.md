# Task lio-02: The agreement and the daily count

## 📋 Task Overview

The server can remember two things about each doctor: whether they agreed to Liora, and how much they asked her today. Nothing the doctor types is stored, and neither is anything she answers.

**Program / Phase:** liora · Phase 1 (frame)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p1-liora-frame-batch.md`](../plan-p1-liora-frame-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-liora-frame.md`](./EXECUTION-ORDER-p1-liora-frame.md)
**Estimated Time:** 3 hours
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Create new** — one migration, with its schema and policy docs

**Current State:**
- ✅ **What exists:** Migrations through `286`. `audit_logs` holds AI events as metadata. `doctor_settings` has one row per doctor, with RLS that lets a doctor read and update their own row, and it holds the practice `timezone`. The rate limiters in `middleware/rate-limiters.ts` are in memory and reset on restart.
- ❌ **What's missing:** A lasting record of the doctor's agreement, and a count of each doctor's asks and tokens per day.
- ⚠️ **Notes:** Read every migration in order before writing this one (`TASK_MANAGEMENT_GUIDE.md`). The next number is `287`, unless another migration lands first. Counting a day must not scan `audit_logs` (FR-8).

**Scope Guard:**
- Expected files touched: one migration, `DB_SCHEMA.md`, `RLS_POLICIES.md`, and an RLS test if the repo has one for similar tables
- No route, no service, and no screen in this task

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — two new records per doctor. No PHI
- [ ] **RLS verified?** Y — must be checked in this task
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — both records are deleted with the doctor's account

---

## ✅ Task Breakdown

### 1. The agreement
- [ ] 1.1 One record per doctor: whether they have agreed, when, and which version of the wording they agreed to
- [ ] 1.2 Turning her off records when it happened. The record of the earlier agreement is not erased
- [ ] 1.3 A new wording version means the doctor has not agreed to that version yet

### 2. The daily count
- [ ] 2.1 For each doctor and each day: the number of asks, tokens sent, and tokens received
- [ ] 2.2 The day is the doctor's own day, in their practice timezone (FR-5)
- [ ] 2.3 Two asks landing at the same moment both count. Neither is lost
- [ ] 2.4 No words, page summaries, skill output, or page names. Only numbers

### 3. Access
- [ ] 3.1 RLS is on for both records. A doctor can read only their own rows. Writes go through the server
- [ ] 3.2 Both records are removed when the doctor's account is deleted
- [ ] 3.3 Reading today's count for one doctor is a single small lookup

### 4. Docs and checks
- [ ] 4.1 `DB_SCHEMA.md` describes both records and says they hold no PHI
- [ ] 4.2 `RLS_POLICIES.md` lists the policies
- [ ] 4.3 The migration applies cleanly on the dev database. Record its number in the batch plan
- [ ] 4.4 Doctor A cannot read doctor B's rows. A desk login cannot read either

---

## 📁 Files to Create/Update

- ❌ `backend/migrations/287_*.sql` — the number may move
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md`
- ⚠️ `docs/Reference/engineering/compliance/RLS_POLICIES.md`

**When creating a migration:**
- [ ] Read all previous migrations in numeric order: naming, RLS, triggers, and how the backend connects

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the naming, RLS, and trigger patterns of the latest migrations.
- No PHI in either record (COMPLIANCE §B).
- Track AI use per doctor (COMPLIANCE §G, AI audit).
- Keep egress low. No scheduled job, and no scan of a large table.

---

## ✅ Acceptance & Verification Criteria

- [ ] Both records exist with RLS on, and the cross-doctor check fails as it should
- [ ] Neither record can hold free text from the doctor or the model
- [ ] The schema and policy docs match the migration

---

## 📝 Notes

**Model:** Grok, high effort. The migration and RLS have a wide blast radius. The owner reviews before it is applied.

---

## 🔗 Related Tasks

- [`task-lio-04-ask-route.md`](./task-lio-04-ask-route.md) — reads and writes both records

---

**Last Updated:** 2026-11-18
**Pattern:** Recent migrations with doctor-owned RLS.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
