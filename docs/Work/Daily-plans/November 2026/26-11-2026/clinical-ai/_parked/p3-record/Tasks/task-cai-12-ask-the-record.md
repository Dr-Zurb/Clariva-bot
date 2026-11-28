# Task cai-12: Ask the record

## 📋 Task Overview

In chart mode, questions about stored facts ("last HbA1c?", "is she on metformin?", "allergies?") are answered by searching the record, with a link to each source.

**Program / Phase:** clinical-ai · Phase 3 (record)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "simple search"
**Batch:** [`plan-p3-clinical-ai-record-batch.md`](../plan-p3-clinical-ai-record-batch.md) — RC-1
**Execution order:** [`EXECUTION-ORDER-p3-clinical-ai-record.md`](./EXECUTION-ORDER-p3-clinical-ai-record.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — the chart skill from `cai-05`

**Current State:**
- ✅ **What exists:** The router (`cai-05`). Chart reads (`patient-chart-service.ts`), prescriptions, lab results, and the patient overview (`patient-overview-service.ts`).
- ❌ **What's missing:** Search over the record and linked answers.
- ⚠️ **Notes:** Simple look-ups may need no model. Use the model only to phrase, masked.

**Scope Guard:**
- Expected files touched: the chart skill, a record search service, tests, evals

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked, only for phrasing
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Search
- [ ] 1.1 Labs, medicines, allergies, conditions, visits, with dates

### 2. Answer
- [ ] 2.1 The fact, its date, a link. No interpretation

### 3. Evals
- [ ] 3.1 20 dummy look-ups with the right source

---

## 📁 Files to Create/Update

- ⚠️ A record search service
- ⚠️ The chart skill
- ⚠️ Tests and evals

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One read path through existing services.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every answer links to its source and interprets nothing

---

## 🔗 Related Tasks

- `cai-05`

---

**Last Updated:** 2026-11-26
**Pattern:** `patient-overview-service.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
