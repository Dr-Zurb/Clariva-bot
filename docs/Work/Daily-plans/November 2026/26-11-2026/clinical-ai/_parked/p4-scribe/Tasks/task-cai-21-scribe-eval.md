# Task cai-21: Scribe eval: omissions and inventions

## 📋 Task Overview

Fixed dummy dictations and transcripts with expected notes and prescriptions. Measure what is left out and what is invented. The owner sets the release threshold. Results are quality-system evidence.

**Program / Phase:** clinical-ai · Phase 4 (scribe and voice)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md) — SC-1
**Execution order:** [`EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./EXECUTION-ORDER-p4-clinical-ai-scribe.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — an eval set and runner

**Current State:**
- ✅ **What exists:** The Halo Sense eval runner pattern (`backend/scripts/liora-eval.ts`).
- ❌ **What's missing:** The set, runner, and threshold.
- ⚠️ **Notes:** An invention is anything not supported by the transcript.

**Scope Guard:**
- Expected files touched: eval set, runner, batch plan results

**Reference Documentation:**
- [TESTING.md](../../../../../../../../Reference/engineering/development/TESTING.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — dummy text
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — dummy text
  - [ ] **Consent + redaction confirmed?** N/A
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Set
- [ ] 1.1 30 dummy transcripts and 20 dictations with expected output

### 2. Run
- [ ] 2.1 Omission and invention rates per section

### 3. Threshold
- [ ] 3.1 The owner sets it. Results recorded

---

## 📁 Files to Create/Update

- ⚠️ Eval set and runner
- ⚠️ Batch plan results

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Run on demand, not in the default test run.

---

## ✅ Acceptance & Verification Criteria

- [ ] Rates recorded and meet the threshold

---

## 🔗 Related Tasks

- `cai-29`

---

**Last Updated:** 2026-11-26
**Pattern:** `backend/scripts/liora-eval.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
