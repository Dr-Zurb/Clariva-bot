# Task cai-29: Validation plan and datasets

## 📋 Task Overview

How each Track B feature will be validated: datasets (synthetic or de-identified, representative of Indian populations), metrics, acceptance criteria, reviewer doctors, bias checks, and the answer we propose for third-party model training data (REG-8).

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md)
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — `docs/Reference/quality/VALIDATION_PLAN.md`

**Current State:**
- ✅ **What exists:** Eval runners and the scribe eval (`cai-21`). The guidance lines on dataset disclosure and applicability to Indian settings.
- ❌ **What's missing:** The plan.
- ⚠️ **Notes:** REG-10: no patient data trains a model. Validation data is synthetic or de-identified with permission.

**Scope Guard:**
- Expected files touched: the new document

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-8, REG-10

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Datasets
- [ ] 1.1 Sources, consent or de-identification, coverage of sub-populations

### 2. Metrics
- [ ] 2.1 Per feature, with acceptance criteria

### 3. Third-party models
- [ ] 3.1 The proposed approach to the dataset-disclosure rule

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/VALIDATION_PLAN.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No real patient data without permission and de-identification.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each Track B feature has a validation plan

---

## 🔗 Related Tasks

- `cai-21`, `cai-30`

---

**Last Updated:** 2026-11-26
**Pattern:** The eval runners.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
