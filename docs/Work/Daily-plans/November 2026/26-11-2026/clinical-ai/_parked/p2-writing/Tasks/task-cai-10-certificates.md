# Task cai-10: Certificates

## 📋 Task Overview

Fitness and medical-leave certificates from templates, filled with the doctor's dates and wording. AI only polishes wording when asked.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-4, WT-5
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 3 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — certificate templates and a view

**Current State:**
- ✅ **What exists:** Letterhead and branding settings, the PDF stack.
- ❌ **What's missing:** Templates and the view.
- ⚠️ **Notes:** A certificate is the doctor's statement. Nothing is inferred.

**Scope Guard:**
- Expected files touched: templates, a view, tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the doctor's entries
- [ ] **RLS verified?** Y
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — only optional wording help, masked
  - [ ] **Consent + redaction confirmed?** Y — when AI is used
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Templates
- [ ] 1.1 Fitness, medical leave

### 2. Wording
- [ ] 2.1 Optional polish as a suggestion

### 3. Output
- [ ] 3.1 PDF with letterhead. The doctor signs

---

## 📁 Files to Create/Update

- ⚠️ Certificate templates
- ⚠️ A view
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No field filled by AI except optional wording.

---

## ✅ Acceptance & Verification Criteria

- [ ] A certificate uses only the doctor's entries

---

## 🔗 Related Tasks

- `cai-09`

---

**Last Updated:** 2026-11-26
**Pattern:** The prescription PDF.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
