# Task cai-39: Phase q2 gate

## 📋 Task Overview

Check phase q2 in staging with synthetic patients, and check that production refuses it. Record what happened. Do not invent a pass.

**Program / Phase:** clinical-ai · Phase q2 (Class A candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q2-clinical-ai-class-a-batch.md`](../plan-q2-clinical-ai-class-a-batch.md)
**Execution order:** [`EXECUTION-ORDER-q2-clinical-ai-class-a.md`](./EXECUTION-ORDER-q2-clinical-ai-class-a.md)
**Estimated Time:** 2 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — the phase notes, after a real check

**Current State:**
- ✅ **What exists:** The phase's other tasks, when this gate starts.
- ❌ **What's missing:** The check and the record.
- ⚠️ **Notes:** This gate never turns anything on in production.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, the product plan status

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-2, §5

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

### 1. Check
- [ ] 1.1 In staging: the summary and guideline options behave as the batch gate says
- [ ] 1.2 Validation results are recorded
- [ ] 1.3 In production: both modules are refused at start-up when switched on without numbers
- [ ] 1.4 List what the registration file still needs

### 2. Record
- [ ] 2.1 Mark this task, the batch gate, the program index, and the product plan with the date
- [ ] 2.2 List misses and follow-ups

---

## 📁 Files to Create/Update

- ⚠️ This task
- ⚠️ The batch plan gate and the program index

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- If production can be made to show the module, stop and fix the lock first.

---

## ✅ Acceptance & Verification Criteria

- [ ] The check matches the batch gate, or each miss is written down

---

## 🔗 Related Tasks

- `cai-38`

---

**Last Updated:** 2026-11-26
**Pattern:** The clinical-ai phase gates.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
