# Task cai-49: The patient's preferred language

## 📋 Task Overview

Store each patient's preferred language, set it at the desk or in the record, and suggest it from the language the patient used with the Instagram bot. The doctor or desk confirms.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-6, WT-7
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a patient field and its controls
- [x] **Update existing** — the patient overview placeholder. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** No column. `backend/src/services/patient-overview-service.ts` returns `preferred_language: null` with a comment that it is "Phase 2 — neither column exists on `patients` today". The Instagram bot detects reply language per conversation. The desk sets patient details in desk visit prep.
- ❌ **What's missing:** The column, the controls, the suggestion from the bot, and the overview value.
- ⚠️ **Notes:** Start with English, Hindi, and Marathi. Leave room for more. A change of page or setting updates the Halo Sense guide (`backend/src/services/liora/guide/guide.ts`).

**Scope Guard:**
- Expected files touched: a migration, patient services, the record header, the desk form, the overview, the Halo Sense guide, tests, `CONTRACTS.md`

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [RLS_POLICIES.md](../../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [CONTRACTS.md](../../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a patient preference
- [ ] **RLS verified?** Y — doctor-own patients
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — kept and deleted with the patient record

---

## ✅ Task Breakdown

### 1. Field
- [ ] 1.1 `preferred_language` on patients, nullable, from an allowed list. The owner applies the migration

### 2. Set
- [ ] 2.1 In the record header and at the desk

### 3. Suggest
- [ ] 3.1 From the bot conversation's language, shown as a suggestion to confirm

### 4. Overview
- [ ] 4.1 Replace the placeholder

### 5. Tests
- [ ] 5.1 Another doctor cannot read or set it
- [ ] 5.2 The suggestion never saves on its own

---

## 📁 Files to Create/Update

- ⚠️ `backend/migrations/` next free number
- ⚠️ Patient services and controllers
- ⚠️ Record header and desk form
- ⚠️ `patient-overview-service.ts`
- ⚠️ Halo Sense guide
- ⚠️ Tests
- ⚠️ `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Zod in controllers, rules in services.

---

## ✅ Acceptance & Verification Criteria

- [ ] The preferred language is set, confirmed, and shown

---

## 🔗 Related Tasks

- `cai-50`, `cai-51`

---

**Last Updated:** 2026-11-26
**Pattern:** Patient chart fields in `patient-chart-service.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
