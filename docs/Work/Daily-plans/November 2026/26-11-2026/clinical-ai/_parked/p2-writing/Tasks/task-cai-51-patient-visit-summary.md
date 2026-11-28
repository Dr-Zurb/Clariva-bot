# Task cai-51: Patient visit summary in their language

## 📋 Task Overview

Turn the existing prescription text summary into a short, plain-language visit summary in the patient's language: what the doctor decided, the medicines and how to take them, tests, follow-up, and advice. The doctor previews it and it goes only with **Send**.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-7
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — the text summary and the Send flow. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `buildPrescriptionTextSummary` and `sendPrescriptionToPatient` (`backend/src/services/notification-service.ts`) send a summary and a 24-hour share link by Instagram DM or email when the doctor presses **Send** (`frontend/components/cockpit/rx/SendRxFinishButton.tsx`).
- ❌ **What's missing:** Plain-language layout, the patient's language, and a preview.
- ⚠️ **Notes:** Mostly assembled from the prescription and the tables in `cai-50`, without AI. Optional AI polish of the advice text is a suggestion the doctor accepts. The summary adds nothing the doctor did not decide.

**Scope Guard:**
- Expected files touched: the summary builder, a preview in the Send flow, tests

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-11
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — only for the optional advice polish, masked
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Content
- [ ] 1.1 Decisions as the doctor wrote them, medicines with translated instructions, tests, follow-up, advice

### 2. Preview
- [ ] 2.1 Shown before **Send**, editable

### 3. Send
- [ ] 3.1 Only through the existing channels on **Send**

### 4. Tests
- [ ] 4.1 Nothing appears that is not in the prescription
- [ ] 4.2 Language follows the patient's preference

---

## 📁 Files to Create/Update

- ⚠️ `notification-service.ts`
- ⚠️ The Send flow components
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No automatic sending.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor previews a summary in the patient's language and it goes only on **Send**

---

## 🔗 Related Tasks

- `cai-50`

---

**Last Updated:** 2026-11-26
**Pattern:** `buildPrescriptionTextSummary`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
