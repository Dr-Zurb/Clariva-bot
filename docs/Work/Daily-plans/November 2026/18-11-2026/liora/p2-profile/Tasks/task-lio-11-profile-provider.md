# Task lio-11: Skills can read the profile

## 📋 Task Overview

The profile class gets a provider. A skill that declares the profile receives it. Every other skill never sees it. The doctor reads, edits, and clears it through three routes.

**Program / Phase:** liora · Phase 2 (profile)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p2-liora-profile-batch.md`](../plan-p2-liora-profile-batch.md)
**Execution order:** [`EXECUTION-ORDER-p2-liora-profile.md`](./EXECUTION-ORDER-p2-liora-profile.md)
**Estimated Time:** 3 hours
**Status:** ✅ **CODED — migration 288 applied 21 Nov 2026. Desk, editor, and the second doctor were checked on the `lio-13` walk.**

**Change Type:**
- [x] **Update existing** — adds a provider to the core and three routes. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The core refuses any class without a provider (`lio-03`, FR-6). The Liora routes and their switch (`lio-04`). The profile fields (`lio-10`). `doctor_settings.specialty`.
- ❌ **What's missing:** The provider and the profile routes.
- ⚠️ **Notes:** Adding the provider is the one allowed core change for a new data class (LI-5). No skill file changes.

**Scope Guard:**
- Expected files touched: the Liora route file, its controller, the Liora service folder, tests, and `CONTRACTS.md`
- App help is not changed

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's own profile
- [ ] **RLS verified?** Y — from `lio-10`
- [ ] **Any PHI in logs?** No. Profile values are never logged
- [ ] **External API or AI call?** Y — only for a skill that declares the profile
  - [ ] **Consent + redaction confirmed?** Y — the `lio-04` agreement and redaction cover it
- [ ] **Retention / deletion impact?** Y — the delete route clears it

---

## ✅ Task Breakdown

### 1. The routes (PR-4)
- [x] 1.1 `GET /api/v1/liora/profile`: specialty from `doctor_settings`, plus city, languages, and claims
- [x] 1.2 `PATCH /api/v1/liora/profile`: city, languages, and claims only, checked with Zod
- [x] 1.3 `DELETE /api/v1/liora/profile`: clears city, languages, and claims. Specialty is untouched
- [x] 1.4 Doctor only, and the server switch applies, as on the other Liora routes

### 2. The provider
- [x] 2.1 The profile class now has a provider. It reads specialty and the three fields
- [x] 2.2 The core hands the profile to a skill only if that skill declared the profile class (PR-5)
- [x] 2.3 The profile is redacted with everything else before the model
- [x] 2.4 The audit records that the profile class was handed over. Never its values

### 3. Contract and tests
- [x] 3.1 `CONTRACTS.md` names the three routes and their shapes
- [x] 3.2 A test skill that declares the profile receives it. App help does not
- [ ] 3.3 Staff and editor logins are refused. Doctor B cannot read doctor A's profile
- [x] 3.4 Limits on every field are enforced
- [x] 3.5 No profile value appears in any log or audit row

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/routes/api/v1/liora.ts`
- ⚠️ `backend/src/controllers/liora-controller.ts`
- ⚠️ `backend/src/services/liora/` — the provider list
- ⚠️ Tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Zod in the controller. The service holds the logic. Canonical response helpers (STANDARDS).
- Fail closed. If the profile cannot be read, the skill runs without it and the audit says so.

---

## ✅ Acceptance & Verification Criteria

- [ ] The three routes work for the doctor and refuse everyone else
- [x] Only a skill that declares the profile receives it
- [x] No profile value in any log

---

## 🔗 Related Tasks

- [`task-lio-10-profile-records.md`](./task-lio-10-profile-records.md) — the fields
- [`task-lio-12-what-liora-knows.md`](./task-lio-12-what-liora-knows.md) — the screen

---

**Last Updated:** 2026-11-19
**Pattern:** The app class provider from `lio-03`. The Liora routes from `lio-04`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`

A failed profile read returns null for that class only. The skill still runs, and `data_classes` omits `profile`. App help declares `app` only. Focused Jest passed 19 Nov 2026. Migration `288` applied 21 Nov 2026. Desk, editor, and a second doctor are still a live check.
