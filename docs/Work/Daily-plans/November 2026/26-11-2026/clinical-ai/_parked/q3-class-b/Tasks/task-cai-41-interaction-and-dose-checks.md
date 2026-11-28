# Task cai-41: Interaction, allergy, and dose checks (locked)

## 📋 Task Overview

The licensed successor to the Safety check: interaction, allergy, duplicate-therapy, and dose flags (including kidney, liver, paediatric, and pregnancy) from the chosen source, each with its basis. Locked out of production.

**Program / Phase:** clinical-ai · Phase q3 (Class B candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "safe and effective use of medicinal products"
**Batch:** [`plan-q3-clinical-ai-class-b-batch.md`](../plan-q3-clinical-ai-class-b-batch.md) — CB-1, CB-2, CB-3
**Execution order:** [`EXECUTION-ORDER-q3-clinical-ai-class-b.md`](./EXECUTION-ORDER-q3-clinical-ai-class-b.md)
**Estimated Time:** 10 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a locked module
- [x] **Update existing** — none in production. The live Safety check is not changed here

**Current State:**
- ✅ **What exists:** `drug-interactions-service.ts` and the Safety chip in `PatientRibbon.tsx`. The prescription form contexts.
- ❌ **What's missing:** The module behind its lock.
- ⚠️ **Notes:** The live check stays as the consultant decides (REG-12). This module may replace it after licensing.

**Scope Guard:**
- Staging only. The module stays behind its licence lock (`cai-31`) and never runs in production before registration or licence
- Expected files touched: a module, its switch, prescription form integration in staging, tests

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-12

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — synthetic patients only, in staging
- [ ] **RLS verified?** Y — same doctor scoping as production code
- [ ] **Any PHI in logs?** No. Synthetic data only; nothing logged
- [ ] **External API or AI call?** Y — synthetic text to the model in staging
  - [ ] **Consent + redaction confirmed?** Y — synthetic data needs no patient consent; the mask still runs
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Rules
- [ ] 1.1 Interactions, allergies, duplicates, dose ranges by age, weight, kidney and liver function, pregnancy

### 2. Basis
- [ ] 2.1 Each flag shows its source entry

### 3. Evals
- [ ] 3.1 Every planted issue in the case library is flagged. False alarms recorded

---

## 📁 Files to Create/Update

- ⚠️ A locked module
- ⚠️ Tests and evals

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Built behind the licence lock. No production entry point.
- Synthetic patients only. No real patient data, no doctor demos or training without the test licence (guidance §12.1).
- Decision logic from transparent, cited sources. The language model does language work only (REG-8).

---

## ✅ Acceptance & Verification Criteria

- [ ] Planted issues are flagged with their basis, in staging only

---

## 🔗 Related Tasks

- `cai-40`

---

**Last Updated:** 2026-11-26
**Pattern:** `drug-interactions-service.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
