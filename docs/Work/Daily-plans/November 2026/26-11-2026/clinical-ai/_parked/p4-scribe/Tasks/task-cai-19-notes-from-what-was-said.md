# Task cai-19: Notes from what was said

## 📋 Task Overview

Turn an in-person or video consult transcript into suggestions: complaints with duration, history, findings said aloud, the doctor's stated assessment, plan and advice said. Each links to its transcript moment.

**Program / Phase:** clinical-ai · Phase 4 (scribe and voice)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md) — SC-1, SC-2
**Execution order:** [`EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./EXECUTION-ORDER-p4-clinical-ai-scribe.md)
**Estimated Time:** 8 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a scribe skill

**Current State:**
- ✅ **What exists:** Transcripts from video and voice consults and from `cai-18`. The chart parsers and the describe-visit apply helpers (`frontend/lib/cockpit/visit-parse-apply.ts`). The suggestion standard (`cai-04`). The mask (`cai-46`).
- ❌ **What's missing:** The skill, transcript linking, and the no-inference check.
- ⚠️ **Notes:** The doctor's stated assessment is documented, not suggested.

**Scope Guard:**
- Expected files touched: a scribe skill, a support check, tests, evals

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "documented clinical observations"

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked transcript
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Extract
- [ ] 1.1 Each section with its moment

### 2. Check
- [ ] 2.1 A server check removes any item with no supporting transcript text

### 3. Review
- [ ] 3.1 Suggestions in the right sections, under the standard

---

## 📁 Files to Create/Update

- ⚠️ A scribe skill
- ⚠️ A support check
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No inference. Unsure means left out.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every suggested item has a transcript moment behind it

---

## 🔗 Related Tasks

- `cai-20`, `cai-21`

---

**Last Updated:** 2026-11-26
**Pattern:** `visit-parse-apply.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
