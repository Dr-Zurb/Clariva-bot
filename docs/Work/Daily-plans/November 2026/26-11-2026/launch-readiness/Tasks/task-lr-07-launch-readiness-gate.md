# Task lr-07: Launch readiness gate

## 📋 Task Overview

Walk launch readiness on a test doctor with dummy patients. Record what happened. Do not invent a pass.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 1 hour
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** The phase's other tasks, when this gate starts.
- ❌ **What's missing:** The walk and the record.
- ⚠️ **Notes:** This gate is about the launch, not clinical AI. The trademark check is the owner's.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, the product plan status
- Do not change features during the walk. A miss is written down and fixed in a follow-up

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — the feature register and REG rules
- [COMPLIANCE.md](../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor and dummy patients
- [ ] **RLS verified?** Y — a second doctor cannot see the first doctor's patients
- [ ] **Any PHI in logs?** No dummy-patient text in logs, audit, or console
- [ ] **External API or AI call?** Y — the test doctor's own asks
  - [ ] **Consent + redaction confirmed?** Y — dummy patient consent recorded where the phase requires it
- [ ] **Retention / deletion impact?** Dummy data removed before the gate is marked

---

## ✅ Task Breakdown

### 1. Walk
- [ ] 1.1 The branch and pull request exist. No secret is committed
- [ ] 1.2 Render runs the new build. `lio-54` is walked or its misses are written
- [ ] 1.3 `SUBPROCESSORS.md` lists every patient-data vendor with region and terms
- [ ] 1.4 No model default points at a shut-down model
- [ ] 1.5 The incident runbook exists and has been practised
- [ ] 1.6 Live copy makes no clinical-AI claim
- [ ] 1.7 The owner has recorded the trademark check status for "Halo"

### 2. Record
- [ ] 2.1 Mark this task, the batch gate, and the program index with the date
- [ ] 2.2 List open findings (for example, logs outside India) for the owner

---

## 📁 Files to Create/Update

- ⚠️ This task's checkboxes
- ⚠️ The batch plan gate and the program index
- ⚠️ `docs/Work/Product plans/clinical-ai/v1.md` status

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy data only. Never a real patient.
- If a step fails, write the failure and stop. Do not check the gate.

---

## ✅ Acceptance & Verification Criteria

- [ ] The walk matches the batch gate, or each miss is written down
- [ ] Dummy data is gone

---

## 🔗 Related Tasks

- `lr-06` — the last task before this gate

---

**Last Updated:** 2026-11-26
**Pattern:** The Liora phase gates (for example `lio-40`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
