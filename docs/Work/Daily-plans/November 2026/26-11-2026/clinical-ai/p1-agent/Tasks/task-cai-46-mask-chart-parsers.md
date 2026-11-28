# Task cai-46: Mask the chart AI parsers

## 📋 Task Overview

The record's AI parsers send the doctor's typed or dictated text to OpenAI after `redactPhiForAI`, which removes only emails and phone numbers. A patient's name reaches the model. The agent reuses these parsers, so run the Halo Sense mask, with the doctor's own patient names, before these calls.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6 (DPDP Rule 6(1)(a) masking)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 5 hours
**Status:** ✅ CODED 26 Nov 2026. Owner review before merge. The four parsers mask with the doctor's name book, then `redactPhiForAI`. A capturing model double covers 30 dictation lines.

**Change Type:**
- [x] **Update existing** — four parser services and the describe-visit path. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `backend/src/services/complaint-parse-service.ts`, `medicine-parse-service.ts`, `diagnosis-resolver-service.ts`, and `investigation-resolver-service.ts` each call `redactPhiForAI` (`ai-service.ts`). The describe-visit bar (`frontend/components/cockpit/rx/subjective/VisitDescribeBar.tsx`) sends prose through `frontend/lib/cockpit/visit-parse-orchestrator.ts` to them. The Halo Sense mask and the doctor-scoped patient-name reader live under `backend/src/services/liora/` (`lio-28`, `lio-29`).
- ❌ **What's missing:** The mask on these four paths, fixtures for clinical text, and audit counts.
- ⚠️ **Notes:** Medical content must survive: age, sex, conditions, complaint words, drug and brand names. Check that brand names and complaint words are not taken for person names. The shared `redactPhiForAI` and the Instagram bot are unchanged (JP-5).

**Scope Guard:**
- Expected files touched: the four parser services, a shared masking entry point, fixtures, tests
- Parser outputs unchanged except identity removed from model input

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Data Handling
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — clinical text from the doctor
- [ ] **RLS verified?** Y — the patient-name list is the asking doctor's
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — masked text only
  - [ ] **Consent + redaction confirmed?** Y — the mask is the change
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Entry point
- [x] 1.1 One masking step the four parsers call before `redactPhiForAI`, using the existing mask and name reader

### 2. Fixtures
- [x] 2.1 30 dictation-style sentences with dummy names, brand names, and complaint words, English and Hinglish

### 3. Audit
- [x] 3.1 Mask counts by kind, as Halo Sense does

### 4. Tests
- [x] 4.1 A capturing model double proves a dummy name never reaches the model on each parser
- [x] 4.2 Parser outputs unchanged on the fixtures

---

## 📁 Files to Create/Update

- ⚠️ The four parser services
- ⚠️ A shared masking entry point
- ⚠️ Fixtures and tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Reuse the Halo Sense mask. No second masker.
- Never mask a drug name.

---

## ✅ Acceptance & Verification Criteria

- [x] No dummy patient name reaches the model from the record

---

## 🔗 Related Tasks

- `cai-55` — the agent reuses these parsers

---

**Last Updated:** 2026-11-26
**Pattern:** Halo Sense core masking (`lio-31`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
