# Task cai-50: Medicine instructions in the patient's language

## 📋 Task Overview

Print and send medicine instructions in the patient's language beside English. Structured parts use fixed, reviewed tables. Free-text instructions are translated by AI and shown to the doctor before **Send**.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-3, WT-5, WT-6
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 10 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — medicine display, the PDF, the share page, the text summary. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Medicine rows carry `frequency_code`, `dose_qty`, `dose_unit`, `food_timing`, duration, and free-text `instructions` (`backend/src/services/prescription-medicine-rows.ts`). English labels come from `backend/src/utils/medicine-display.ts` (`getFrequencyLegacyLabel`, `getFoodTimingLabel`). The PDF renders with `@react-pdf/renderer` and Helvetica only (`backend/src/templates/prescription-pdf/styles.ts`), which cannot print Devanagari. Patients see the share page `frontend/app/r/[id]/page.tsx` and receive a text summary by Instagram DM or email (`buildPrescriptionTextSummary`, `sendPrescriptionToPatient` in `notification-service.ts`).
- ❌ **What's missing:** Translation tables, a Devanagari-capable font, bilingual layout on three surfaces, and the free-text translation step.
- ⚠️ **Notes:** Tables are reviewed by a native-speaking medical reviewer. Free-text instructions are masked (`cai-46`) before translation.

**Scope Guard:**
- Expected files touched: `medicine-display.ts` and new language tables, PDF templates and fonts, the share page, the text summary, a translation step for free text, tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked free-text instructions only
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Tables
- [ ] 1.1 Hindi and Marathi for every frequency code, food timing, dose unit, and duration phrase
- [ ] 1.2 Reviewer sign-off with date

### 2. Font
- [ ] 2.1 Register a Devanagari-capable font for the PDF. Check line breaks and conjuncts

### 3. Surfaces
- [ ] 3.1 PDF, share page, and text summary show English plus the patient's language

### 4. Free text
- [ ] 4.1 AI translation of `instructions` as a suggestion. The doctor accepts or edits before **Send**. Medical terms marked **Check this**

### 5. Tests
- [ ] 5.1 Golden PDFs for each language
- [ ] 5.2 No AI call for structured fields

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/utils/medicine-display.ts` and language tables
- ⚠️ `backend/src/templates/prescription-pdf/` and a font file
- ⚠️ `frontend/app/r/[id]/page.tsx`
- ⚠️ `notification-service.ts`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Structured fields never go to a model.
- If the language is unset, output stays English.

---

## ✅ Acceptance & Verification Criteria

- [ ] A Hindi-preferring patient's prescription prints correct Hindi instructions beside English

---

## 🔗 Related Tasks

- `cai-49`, `cai-51`

---

**Last Updated:** 2026-11-26
**Pattern:** `medicine-display.ts` labels.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
