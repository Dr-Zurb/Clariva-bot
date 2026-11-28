# Task cai-43: Next-test suggestions (locked)

## 📋 Task Overview

Suggest the next investigations the guideline gives for the doctor's working condition, each with its citation, as pending orders the doctor can accept. Locked out of production.

**Program / Phase:** clinical-ai · Phase q3 (Class B candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q3-clinical-ai-class-b-batch.md`](../plan-q3-clinical-ai-class-b-batch.md) — CB-2
**Execution order:** [`EXECUTION-ORDER-q3-clinical-ai-class-b.md`](./EXECUTION-ORDER-q3-clinical-ai-class-b.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a locked chart skill

**Current State:**
- ✅ **What exists:** The source library (`cai-35`), the investigations parser, pending suggestions (`cai-04`).
- ❌ **What's missing:** The skill.
- ⚠️ **Notes:** Only from the library. No test outside it.

**Scope Guard:**
- Staging only. The module stays behind its licence lock (`cai-31`) and never runs in production before registration or licence
- Expected files touched: a chart skill, its switch, tests, evals

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "guide next diagnostics"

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

### 1. Suggest
- [ ] 1.1 Tests from the guideline entry, with citations, as pending orders

### 2. Evals
- [ ] 2.1 Citation accuracy and no out-of-library tests

---

## 📁 Files to Create/Update

- ⚠️ A chart skill
- ⚠️ Tests and evals

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Built behind the licence lock. No production entry point.
- Synthetic patients only. No real patient data, no doctor demos or training without the test licence (guidance §12.1).
- Decision logic from transparent, cited sources. The language model does language work only (REG-8).

---

## ✅ Acceptance & Verification Criteria

- [ ] Every suggested test traces to a citation, in staging only

---

## 🔗 Related Tasks

- `cai-44`

---

**Last Updated:** 2026-11-26
**Pattern:** Guideline options (`cai-37`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
