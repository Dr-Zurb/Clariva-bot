# Task cai-36: AI clinical summary (locked)

## 📋 Task Overview

In chart mode, a summary that aggregates the relevant parts of the patient's record for today's visit, with links. Inform only. Locked out of production.

**Program / Phase:** clinical-ai · Phase q2 (Class A candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §3 "aggregating relevant information"
**Batch:** [`plan-q2-clinical-ai-class-a-batch.md`](../plan-q2-clinical-ai-class-a-batch.md) — CA2-1
**Execution order:** [`EXECUTION-ORDER-q2-clinical-ai-class-a.md`](./EXECUTION-ORDER-q2-clinical-ai-class-a.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a locked chart skill

**Current State:**
- ✅ **What exists:** Chart mode and chart facts (`cai-03`), pending suggestions (`cai-04`), ask-the-record search (`cai-12`), the licence lock (`cai-31`).
- ❌ **What's missing:** The summary skill behind its lock.
- ⚠️ **Notes:** It aggregates. It does not judge control, trend, or risk.

**Scope Guard:**
- Staging only. The module stays behind its licence lock (`cai-31`) and never runs in production before registration or licence
- Expected files touched: a chart skill, its module switch, tests, eval cases

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §4
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Data Handling

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — synthetic patients only, in staging
- [ ] **RLS verified?** Y — same doctor scoping as production code
- [ ] **Any PHI in logs?** No. Synthetic data only; nothing logged
- [ ] **External API or AI call?** Y — synthetic text to the model in staging
  - [ ] **Consent + redaction confirmed?** Y — synthetic data needs no patient consent; the mask still runs
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Summary
- [ ] 1.1 Problems, medicines, allergies, recent results, last visit, each linked

### 2. Limits
- [ ] 2.1 No judgement words ("poorly controlled", "worsening"). A server check removes them

### 3. Evals
- [ ] 3.1 On the case library: completeness and link accuracy

---

## 📁 Files to Create/Update

- ⚠️ A chart skill
- ⚠️ Tests and evals

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Built behind the licence lock. No production entry point.
- Synthetic patients only. No real patient data, no doctor demos or training without the test licence (guidance §12.1).
- Decision logic from transparent, cited sources. The language model does language work only (REG-8).

---

## ✅ Acceptance & Verification Criteria

- [ ] Summaries are complete and linked, with no judgement, in staging only

---

## 🔗 Related Tasks

- `cai-38`

---

**Last Updated:** 2026-11-26
**Pattern:** Chart skills from `cai-05`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
