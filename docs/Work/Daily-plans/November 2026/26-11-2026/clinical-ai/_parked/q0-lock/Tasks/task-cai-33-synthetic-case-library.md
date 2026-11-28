# Task cai-33: Synthetic case library

## 📋 Task Overview

Realistic invented outpatient cases (histories, findings, labs, medicines, documents) to build and validate the regulated modules against. Reviewed by a medically trained reviewer and versioned.

**Program / Phase:** clinical-ai · Phase q0 (licence lock and staging)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-10
**Batch:** [`plan-q0-clinical-ai-lock-batch.md`](../plan-q0-clinical-ai-lock-batch.md) — LK-4
**Execution order:** [`EXECUTION-ORDER-q0-clinical-ai-lock.md`](./EXECUTION-ORDER-q0-clinical-ai-lock.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a case library

**Current State:**
- ✅ **What exists:** Eval sets with dummy data (`backend/scripts/liora-eval.ts`, the scribe eval `cai-21`). The validation plan (`cai-29`).
- ❌ **What's missing:** The library.
- ⚠️ **Notes:** Cover common outpatient conditions, ages including children and older adults, both sexes, pregnancy, kidney and liver impairment, and multi-drug patients. Names and numbers are clearly invented.

**Scope Guard:**
- Expected files touched: a case folder, a schema note, a review record

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-10

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — invented cases
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Cases
- [ ] 1.1 At least 100 cases across the coverage above, each with the expected safe output where known

### 2. Review
- [ ] 2.1 A medically trained reviewer checks plausibility. Record the date and version

### 3. Use
- [ ] 3.1 The staging loader and every q2 and q3 eval read from it

---

## 📁 Files to Create/Update

- ⚠️ A case library under `backend/tests/fixtures/` or `backend/scripts/`
- ⚠️ A review record

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No real patient, even de-identified, without permission (REG-10).

---

## ✅ Acceptance & Verification Criteria

- [ ] The library is reviewed, versioned, and loads into staging

---

## 🔗 Related Tasks

- `cai-29`
- `cai-38`, `cai-45`

---

**Last Updated:** 2026-11-26
**Pattern:** The Halo Sense eval cases.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
