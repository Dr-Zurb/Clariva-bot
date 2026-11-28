# Task cai-14: Record reader for documents

## 📋 Task Overview

Lab report PDFs are already extracted with a verify step. Extend reading to discharge summaries and old prescriptions, mask before the model, gate on consent, and use the suggestion standard with the page shown.

**Program / Phase:** clinical-ai · Phase 3 (record)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "convert, format"
**Batch:** [`plan-p3-clinical-ai-record-batch.md`](../plan-p3-clinical-ai-record-batch.md) — RC-3
**Execution order:** [`EXECUTION-ORDER-p3-clinical-ai-record.md`](./EXECUTION-ORDER-p3-clinical-ai-record.md)
**Estimated Time:** 8 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — lab extraction. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)
- [x] **Create new** — discharge summary and prescription extraction

**Current State:**
- ✅ **What exists:** `backend/src/services/lab-pdf-extract-service.ts` and `lab-pdf-table.ts`. `frontend/components/cockpit/rx/objective/LabExtractVerifyDialog.tsx` and `LabExtractPagePreview.tsx`. Desk-uploaded documents (`DeskVisitDocumentsStrip.tsx`).
- ❌ **What's missing:** Discharge summaries, old prescriptions, masking of extracted text, the consent gate, and the standard.
- ⚠️ **Notes:** Text PDFs can be masked. Scanned PDFs are images and follow RC-4.

**Scope Guard:**
- Expected files touched: extraction services, the verify dialog, an upload entry, tests, eval documents

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Data Handling
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient documents
- [ ] **RLS verified?** Y
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — masked text only
  - [ ] **Consent + redaction confirmed?** Y — patient consent for document reading
- [ ] **Retention / deletion impact?** Y — upload retention defined

---

## ✅ Task Breakdown

### 1. Extend
- [ ] 1.1 Discharge summaries: diagnoses, procedures, medicines at discharge, as written
- [ ] 1.2 Old prescriptions: medicines and advice, as written

### 2. Protect
- [ ] 2.1 Mask before the model. Consent gate

### 3. Review
- [ ] 3.1 Suggestions with page preview. Accepted items enter the record

### 4. Evals
- [ ] 4.1 Ten dummy documents per type with expected values

---

## 📁 Files to Create/Update

- ⚠️ `lab-pdf-extract-service.ts` and new extractors
- ⚠️ `LabExtractVerifyDialog.tsx`
- ⚠️ Tests and eval documents

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Scanned PDFs are refused until RC-4 holds.

---

## ✅ Acceptance & Verification Criteria

- [ ] A dummy discharge summary and prescription become accepted entries with page links

---

## 🔗 Related Tasks

- `cai-15`

---

**Last Updated:** 2026-11-26
**Pattern:** Lab extraction with verify.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
