# Task cai-42: Differential suggestions with sources (locked)

## 📋 Task Overview

From the findings the doctor has recorded, suggest differential diagnoses with the findings for and against each and citations. Locked out of production.

**Program / Phase:** clinical-ai · Phase q3 (Class B candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-8
**Batch:** [`plan-q3-clinical-ai-class-b-batch.md`](../plan-q3-clinical-ai-class-b-batch.md) — CB-2
**Execution order:** [`EXECUTION-ORDER-q3-clinical-ai-class-b.md`](./EXECUTION-ORDER-q3-clinical-ai-class-b.md)
**Estimated Time:** 10 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a locked chart skill

**Current State:**
- ✅ **What exists:** Chart mode, the router (`cai-05`), the source library (`cai-35`).
- ❌ **What's missing:** The skill.
- ⚠️ **Notes:** Whether to rank is a design and classification question for the consultant. Start without a single "most likely" and show basis for each.

**Scope Guard:**
- Staging only. The module stays behind its licence lock (`cai-31`) and never runs in production before registration or licence
- Expected files touched: a chart skill, its switch, tests, evals

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-8, §3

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
- [ ] 1.1 Differentials from recorded findings only, each with supporting and opposing findings and a citation

### 2. Limits
- [ ] 2.1 Red-flag conditions are always shown when their findings are present

### 3. Evals
- [ ] 3.1 On the case library: whether the reference diagnosis appears, red flags never missed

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

- [ ] Each suggestion shows its basis and source, in staging only

---

## 🔗 Related Tasks

- `cai-44`

---

**Last Updated:** 2026-11-26
**Pattern:** Guideline options (`cai-37`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
