# Task cai-37: Guideline options with citations (locked)

## 📋 Task Overview

For a condition the doctor has written, list the workup and management options the guideline gives, each with its citation. No ranking, no "most likely", no dose. Locked out of production.

**Program / Phase:** clinical-ai · Phase q2 (Class A candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "Inform of options"
**Batch:** [`plan-q2-clinical-ai-class-a-batch.md`](../plan-q2-clinical-ai-class-a-batch.md) — CA2-1, CA2-2
**Execution order:** [`EXECUTION-ORDER-q2-clinical-ai-class-a.md`](./EXECUTION-ORDER-q2-clinical-ai-class-a.md)
**Estimated Time:** 8 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a locked chart skill

**Current State:**
- ✅ **What exists:** The source library (`cai-35`), chart mode, the router (`cai-05`).
- ❌ **What's missing:** The skill.
- ⚠️ **Notes:** Start with non-critical outpatient conditions only. A condition outside the library gets "No guideline in the library for this."

**Scope Guard:**
- Staging only. The module stays behind its licence lock (`cai-31`) and never runs in production before registration or licence
- Expected files touched: a chart skill, its module switch, tests, eval cases

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3, §4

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

### 1. Options
- [ ] 1.1 Retrieve the guideline entry for the doctor-written condition
- [ ] 1.2 List options with citations, in the guideline's own order

### 2. Limits
- [ ] 2.1 A server check blocks ranking language, doses, and anything not in the library entry

### 3. Evals
- [ ] 3.1 On the case library: citation accuracy and no out-of-library content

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

- [ ] Every option shown traces to a library citation

---

## 🔗 Related Tasks

- `cai-38`

---

**Last Updated:** 2026-11-26
**Pattern:** The never-list post-check.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
