# Task cai-28: Intended-use statements

## 📋 Task Overview

For each Track B candidate (AI summary, guideline options, differentials, next tests, dose and interaction checks, the Safety check), write the intended use as the guidance asks. For each Track A feature, write a short statement of why it is not a device.

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md)
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — `docs/Reference/quality/INTENDED_USE.md`

**Current State:**
- ✅ **What exists:** The REG doc feature register. The guidance's intended-use fields (purpose, users, environment, inputs, outputs, output targets, limitations including "the extent to which clinical decision-making responsibility remains with healthcare professionals").
- ❌ **What's missing:** The statements.
- ⚠️ **Notes:** Marketing copy must match these (REG-6).

**Scope Guard:**
- Expected files touched: the new document, the REG doc §4 links

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3, §4

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Track B
- [ ] 1.1 One statement per candidate with every guidance field and a proposed class

### 2. Track A
- [ ] 2.1 One paragraph per feature with the guidance line that keeps it outside

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/INTENDED_USE.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Statements describe what the feature does, not what we hope.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every register row has a statement

---

## 🔗 Related Tasks

- `cai-30`

---

**Last Updated:** 2026-11-26
**Pattern:** The REG doc §4.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
