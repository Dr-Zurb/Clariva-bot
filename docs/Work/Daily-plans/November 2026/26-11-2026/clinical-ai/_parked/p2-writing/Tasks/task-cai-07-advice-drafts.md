# Task cai-07: Advice drafts by condition and language

## 📋 Task Overview

In the Plan's advice, the doctor picks the condition and the language and gets a draft of general patient advice as a suggestion. An accepted draft can be saved as one of the doctor's note favourites.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-1, WT-2, WT-5
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — an advice skill and a Plan action

**Current State:**
- ✅ **What exists:** The Plan advice field and advice handouts (images and PDFs on the prescription, `frontend/components/cockpit/rx/plan/AdviceHandoutsStrip.tsx`). Note favourites (`backend/src/services/note-favorites-service.ts`) and prescription templates (`rx-template-service.ts`). The writing skill pattern (`backend/src/services/liora/skills/writing.ts`, `never.ts`).
- ❌ **What's missing:** The skill and the action.
- ⚠️ **Notes:** Only condition and language are sent (WT-1). The condition list comes from what the doctor wrote, confirmed by the doctor.

**Scope Guard:**
- Expected files touched: a skill, the Plan action, save-to-favourite, tests, evals

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §4

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — condition and language only
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — condition and language
  - [ ] **Consent + redaction confirmed?** Y — the clinical agreement
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Action
- [ ] 1.1 **Draft advice** in the Plan: condition (doctor-confirmed) and language

### 2. Draft
- [ ] 2.1 Diet, activity, warning signs, when to return. No medicine or dose. **Check this** on medical statements

### 3. Keep
- [ ] 3.1 Accept as a suggestion. Optionally save as a note favourite

### 4. Evals
- [ ] 4.1 Five conditions in three languages. No medicine or dose

---

## 📁 Files to Create/Update

- ⚠️ An advice skill
- ⚠️ The Plan advice section
- ⚠️ Tests and evals

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The skill declares no one-patient class.

---

## ✅ Acceptance & Verification Criteria

- [ ] A Marathi draft for a chosen condition is inserted after review, with no dose

---

## 🔗 Related Tasks

- `cai-08`

---

**Last Updated:** 2026-11-26
**Pattern:** `skills/writing.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
