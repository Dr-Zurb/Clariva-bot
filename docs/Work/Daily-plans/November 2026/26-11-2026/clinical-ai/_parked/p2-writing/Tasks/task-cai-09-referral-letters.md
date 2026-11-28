# Task cai-09: Referral letters

## 📋 Task Overview

Draft a referral letter from the doctor's stated reason and relevant recorded facts. The model writes with placeholders; the real name and IDs are filled on the doctor's screen.

**Program / Phase:** clinical-ai · Phase 2 (writing and the patient's language)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p2-clinical-ai-writing-batch.md`](../plan-p2-clinical-ai-writing-batch.md) — WT-4, WT-5
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-writing.md`](./EXECUTION-ORDER-p2-clinical-ai-writing.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a referral skill and a letter view

**Current State:**
- ✅ **What exists:** The Referral section in the Plan. The prescription PDF stack (`prescription-pdf-composer.ts`, `templates/prescription-pdf/`). Chart facts from chart mode (`cai-03`).
- ❌ **What's missing:** The skill, placeholder filling, and the letter view.
- ⚠️ **Notes:** The reason for referral is the doctor's own words. The letter adds no opinion.

**Scope Guard:**
- Expected files touched: a skill, a letter view, client-side placeholder filling, tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Data Handling
- [FRONTEND_STANDARDS.md](../../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked facts with placeholders
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Draft
- [ ] 1.1 From the doctor's reason and declared facts, with identity placeholders

### 2. Fill
- [ ] 2.1 Names and IDs filled in the browser. Never sent

### 3. Review
- [ ] 3.1 Suggestion, then print or share as the doctor chooses

### 4. Tests
- [ ] 4.1 The model input never holds the dummy name
- [ ] 4.2 No diagnosis the doctor did not write

---

## 📁 Files to Create/Update

- ⚠️ A referral skill
- ⚠️ A letter view
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Placeholders are filled only on the client.

---

## ✅ Acceptance & Verification Criteria

- [ ] Real name on screen, placeholder in the model input

---

## 🔗 Related Tasks

- `cai-10`

---

**Last Updated:** 2026-11-26
**Pattern:** Mask labels (`lio-28`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
