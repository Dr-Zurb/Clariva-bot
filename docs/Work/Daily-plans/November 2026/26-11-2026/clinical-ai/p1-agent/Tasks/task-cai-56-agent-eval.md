# Task cai-56: Agent eval

## 📋 Task Overview

A fixed set of dummy doctor instructions with the exact expected change sets. Measure field accuracy, value fidelity (nothing invented), unrequested edits, reference handling, and clinical-question handling. Run before release and before any model change.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-5, AG-6
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 6 hours
**Status:** ✅ CODED 26 Nov 2026. `npm run chart:eval` is on demand and is not in the default test run. Pass mark set 28 Nov 2026: **94 of 94**. The 26 Nov run met it (0 missed, scripted reader). A miss fails the run. The live walk for `cai-57` is still open.

**Change Type:**
- [x] **Create new** — an eval set and runner

**Current State:**
- ✅ **What exists:** The Halo Sense eval runner pattern (`backend/scripts/liora-eval.ts`, `npm run liora:eval`).
- ✅ **What's in:** The set, the on-demand runner, and the pass mark of 94 of 94.
- ⚠️ **Notes:** Include traps: a symptom with no medicine said (the agent must not add one), a medicine with no dose said (dose stays blank), "what should I give?" (facts only), an ambiguous reference (one question), a locked prescription (nothing proposed).

**Scope Guard:**
- Expected files touched: eval cases, the runner, results in the batch plan

**Reference Documentation:**
- [TESTING.md](../../../../../../../Reference/engineering/development/TESTING.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — dummy patients and instructions
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — dummy text
  - [ ] **Consent + redaction confirmed?** N/A
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Set
- [x] 1.1 80+ instructions across sections in English and Hinglish, with expected change sets and traps

### 2. Metrics
- [x] 2.1 Field accuracy, value fidelity, unrequested edits, reference handling, clinical refusals

### 3. Threshold
- [x] 3.1 The owner sets it. Results recorded in the batch plan. Set 28 Nov 2026: 94 of 94. The 26 Nov run met it.

---

## 📁 Files to Create/Update

- ⚠️ Eval cases and runner
- ⚠️ Batch plan results

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Run on demand, not in the default test run.

---

## ✅ Acceptance & Verification Criteria

- [x] Results recorded and meet the owner's threshold. 94 of 94 on 26 Nov 2026. Mark set 28 Nov 2026.

---

## 🔗 Related Tasks

- `cai-57`

---

**Last Updated:** 2026-11-28
**Pattern:** `backend/scripts/liora-eval.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
