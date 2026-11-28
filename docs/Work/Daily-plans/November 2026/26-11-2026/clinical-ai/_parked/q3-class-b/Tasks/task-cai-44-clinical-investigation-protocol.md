# Task cai-44: Test licence and clinical-investigation protocol

## 📋 Task Overview

Prepare the test licence application (MD-12) and draft the clinical-investigation protocol (for MD-22) so a small number of consenting doctors can use the Class B modules with real patients under permission.

**Program / Phase:** clinical-ai · Phase q3 (Class B candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §7 step 4
**Batch:** [`plan-q3-clinical-ai-class-b-batch.md`](../plan-q3-clinical-ai-class-b-batch.md) — CB-4
**Execution order:** [`EXECUTION-ORDER-q3-clinical-ai-class-b.md`](./EXECUTION-ORDER-q3-clinical-ai-class-b.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — application inputs and a protocol draft

**Current State:**
- ✅ **What exists:** The guidance §12.1 (test licence covers "Clinical Investigations or Test or Evaluation or Demonstration or Training") and §12.2 (clinical investigation). The validation plan (`cai-29`).
- ❌ **What's missing:** The inputs and the draft.
- ⚠️ **Notes:** The consultant reviews before filing. Sites are pilot doctors who agree in writing. Patient consent covers the investigation.

**Scope Guard:**
- Expected files touched: documents under `docs/Reference/quality/`

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §7

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Test licence
- [ ] 1.1 Document checklist for MD-12, from the guidance Annexure A

### 2. Protocol
- [ ] 2.1 Sites, consent, endpoints (accuracy, safety, usability), duration, monitoring, stopping rules

### 3. Review
- [ ] 3.1 Send to the consultant. Record changes

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/CLINICAL_INVESTIGATION_PROTOCOL.md`
- ⚠️ `docs/Reference/quality/TEST_LICENCE_CHECKLIST.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Nothing runs with real patients until permission is granted.

---

## ✅ Acceptance & Verification Criteria

- [ ] The consultant has reviewed both documents

---

## 🔗 Related Tasks

- `cai-45`

---

**Last Updated:** 2026-11-26
**Pattern:** The consultant pack (`cai-30`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
