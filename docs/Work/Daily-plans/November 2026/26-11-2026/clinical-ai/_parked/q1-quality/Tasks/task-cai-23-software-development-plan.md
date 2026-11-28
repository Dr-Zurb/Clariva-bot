# Task cai-23: Software development plan

## 📋 Task Overview

Map how the team builds software (product plans, phases, task files, gates, evals, reviews, tests) onto IEC 62304 activities, and set software safety classes per feature.

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md) — QS-1, QS-2
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — `docs/Reference/quality/SOFTWARE_DEVELOPMENT_PLAN.md`

**Current State:**
- ✅ **What exists:** System T in `docs/Work/process/`. Task templates with acceptance and safety gates. Phase gates with walk records. Eval runners. The REG doc's feature register.
- ❌ **What's missing:** The mapping and the safety classes.
- ⚠️ **Notes:** Where System T has no equivalent (for example, formal requirements traceability), list the gap.

**Scope Guard:**
- Expected files touched: the new plan, a `docs/Reference/quality/README.md`

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §7 step 2

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Map
- [ ] 1.1 Each 62304 activity to where System T does it

### 2. Classes
- [ ] 2.1 Safety class per feature with a reason

### 3. Gaps
- [ ] 3.1 List and propose fixes

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/SOFTWARE_DEVELOPMENT_PLAN.md`
- ⚠️ `docs/Reference/quality/README.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Describe what is real. Mark gaps plainly.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every 62304 activity has a place or a listed gap

---

## 🔗 Related Tasks

- `cai-30`

---

**Last Updated:** 2026-11-26
**Pattern:** `docs/Work/process/` guides.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
