# Task cai-24: Risk management

## 📋 Task Overview

A risk procedure in the shape of ISO 14971 and a risk file for clinical AI features: hazards, causes, controls already designed, and residual risk.

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md)
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — `docs/Reference/quality/RISK_MANAGEMENT.md` and a risk file

**Current State:**
- ✅ **What exists:** Design controls in Track A: consent, the mask, pending suggestions, sources, the router, post-checks, the never list, evals.
- ❌ **What's missing:** The procedure and the file.
- ⚠️ **Notes:** Hazards to start with: wrong transcription, omission, invented content, wrong patient, data leak, model drift, over-reliance by the doctor, outage mid-consult.

**Scope Guard:**
- Expected files touched: the procedure, the risk file

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §5

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Procedure
- [ ] 1.1 Identify, estimate, control, verify, review

### 2. File
- [ ] 2.1 Per feature: hazards, controls, residual risk, verification evidence

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/RISK_MANAGEMENT.md`
- ⚠️ `docs/Reference/quality/RISK_FILE_CLINICAL_AI.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Every control points to a real design element or test.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each clinical AI feature has hazards with controls and evidence

---

## 🔗 Related Tasks

- `cai-28`

---

**Last Updated:** 2026-11-26
**Pattern:** Task safety gates.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
