# Task cai-38: Class A validation on synthetic cases

## 📋 Task Overview

Run the validation plan (`cai-29`) for the summary and guideline options on the synthetic case library, with a medically trained reviewer. Record results as registration evidence.

**Program / Phase:** clinical-ai · Phase q2 (Class A candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §7 step 3
**Batch:** [`plan-q2-clinical-ai-class-a-batch.md`](../plan-q2-clinical-ai-class-a-batch.md)
**Execution order:** [`EXECUTION-ORDER-q2-clinical-ai-class-a.md`](./EXECUTION-ORDER-q2-clinical-ai-class-a.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — validation results

**Current State:**
- ✅ **What exists:** The validation plan (`cai-29`), the case library (`cai-33`), eval runners.
- ❌ **What's missing:** The run and the record.
- ⚠️ **Notes:** Results go into the device file. Failures are fixed and re-run, not hidden.

**Scope Guard:**
- Staging only. The module stays behind its licence lock (`cai-31`) and never runs in production before registration or licence

**Reference Documentation:**
- [TESTING.md](../../../../../../../../Reference/engineering/development/TESTING.md)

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

### 1. Run
- [ ] 1.1 Every metric in the plan on the full library

### 2. Review
- [ ] 2.1 Reviewer sign-off with date

### 3. Record
- [ ] 3.1 Results in `docs/Reference/quality/`

---

## 📁 Files to Create/Update

- ⚠️ Validation results under `docs/Reference/quality/`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Built behind the licence lock. No production entry point.
- Synthetic patients only. No real patient data, no doctor demos or training without the test licence (guidance §12.1).
- Decision logic from transparent, cited sources. The language model does language work only (REG-8).

---

## ✅ Acceptance & Verification Criteria

- [ ] Results meet the plan's criteria, or failures are recorded with fixes

---

## 🔗 Related Tasks

- `cai-29`

---

**Last Updated:** 2026-11-26
**Pattern:** The scribe eval (`cai-21`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
