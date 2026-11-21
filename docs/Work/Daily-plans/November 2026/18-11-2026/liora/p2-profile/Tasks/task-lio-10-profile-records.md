# Task lio-10: The profile records

## 📋 Task Overview

Store the parts of the doctor's profile the app does not already have: city, the languages they make content in, and claims they will not make. Specialty stays where it is.

**Program / Phase:** liora · Phase 2 (profile)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p2-liora-profile-batch.md`](../plan-p2-liora-profile-batch.md)
**Execution order:** [`EXECUTION-ORDER-p2-liora-profile.md`](./EXECUTION-ORDER-p2-liora-profile.md)
**Estimated Time:** 2 hours
**Status:** ⏳ **CODED — migration 288 applied 21 Nov 2026**

**Change Type:**
- [x] **Create new** — one migration, with its schema and policy docs

**Current State:**
- ✅ **What exists:** `doctor_settings.specialty`, `practice_name`, and `address_summary`. `address_summary` is free text for the letterhead, not a city. Liora's records from `lio-02`.
- ❌ **What's missing:** City, languages, and claims.
- ⚠️ **Notes:** Read every migration in order first. Decide, from the existing patterns, whether these sit with Liora's `lio-02` records or in a record of their own. Record the reason here. Do not add them to `doctor_settings` (PR-2 keeps specialty there only).

**Scope Guard:**
- Expected files touched: one migration, `DB_SCHEMA.md`, and `RLS_POLICIES.md`
- No route and no screen

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's own professional details. No PHI
- [ ] **RLS verified?** Y — must be checked in this task
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — removed with the doctor's account, and cleared by the doctor on request

---

## ✅ Task Breakdown

### 1. The fields
- [x] 1.1 City: short text
- [x] 1.2 Languages: a short list
- [x] 1.3 Claims the doctor will not make: a short list of lines, each with a length limit, and a limit on how many
- [x] 1.4 All three are optional

### 2. Access
- [x] 2.1 RLS is on. A doctor reads only their own profile. Writes go through the server
- [x] 2.2 Removed when the doctor's account is deleted

### 3. Docs and checks
- [x] 3.1 `DB_SCHEMA.md` and `RLS_POLICIES.md` updated
- [ ] 3.2 The migration applies cleanly on dev. Record its number in the batch plan
- [ ] 3.3 Doctor A cannot read doctor B's profile

---

## 📁 Files to Create/Update

- ✅ `backend/migrations/288_liora_profile.sql`
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md`
- ⚠️ `docs/Reference/engineering/compliance/RLS_POLICIES.md`

**When creating a migration:**
- [ ] Read all previous migrations in numeric order

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Follow the latest migration patterns for naming, RLS, and triggers.
- Limits are enforced in the database as well as in Zod.

---

## ✅ Acceptance & Verification Criteria

- [ ] The three fields exist with RLS on, and the cross-doctor check fails as it should
- [x] The docs match the migration

---

## 📝 Notes

**Model:** Grok, high effort. The owner reviews before it is applied.

Own table, not columns on the agreement and not columns on `doctor_settings`. Clearing the profile must not withdraw the agreement or change specialty. Turning Halo Sense off must not clear the profile. Migration `288_liora_profile.sql`. City 80 characters. Languages 8 × 40. Claims 12 × 160. Select-own RLS. No write policy. Applied 21 Nov 2026.

---

## 🔗 Related Tasks

- [`task-lio-11-profile-provider.md`](./task-lio-11-profile-provider.md) — reads and writes these fields
- [Phase 1 records](../../p1-frame/Tasks/task-lio-02-agreement-and-daily-count.md)

---

**Last Updated:** 2026-11-19
**Pattern:** `lio-02`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
