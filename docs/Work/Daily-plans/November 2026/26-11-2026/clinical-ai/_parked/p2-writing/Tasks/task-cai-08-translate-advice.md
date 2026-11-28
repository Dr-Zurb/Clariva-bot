# Task cai-08: Translate the doctor's advice

## 📋 Task Overview

Translate the advice the doctor wrote into the patient's language, side by side, as a suggestion.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-3, WT-5
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 3 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a translate action

**Current State:**
- ✅ **What exists:** The Plan advice field. The mask (`cai-46`). The patient's language (`cai-49`).
- ❌ **What's missing:** The action and side-by-side view.
- ⚠️ **Notes:** The doctor's advice may contain a name. The mask runs first.

**Scope Guard:**
- Expected files touched: a skill mode, the Plan action, tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked text to the model
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Translate
- [ ] 1.1 Into the patient's language, meaning kept, medical terms marked

### 2. View
- [ ] 2.1 Side by side. Insert replaces or adds, as the doctor chooses

### 3. Evals
- [ ] 3.1 Ten samples checked by the reviewer

---

## 📁 Files to Create/Update

- ⚠️ A translate skill mode
- ⚠️ The Plan action
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No added advice in translation.

---

## ✅ Acceptance & Verification Criteria

- [ ] Translations keep the doctor's meaning and go in only after review

---

## 🔗 Related Tasks

- `cai-07`, `cai-50`

---

**Last Updated:** 2026-11-26
**Pattern:** The writing skill.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
