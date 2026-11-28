# Task cai-25: Change control and algorithm change protocol

## 📋 Task Overview

How a change to a registered or licensed module is proposed, assessed, validated, approved, and released, including model changes, and a draft algorithm change protocol (REG-7).

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md)
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — `docs/Reference/quality/CHANGE_CONTROL.md`

**Current State:**
- ✅ **What exists:** Pull requests, task files, eval runs before model changes (Halo Sense). MDR Rule 26(iii) prior approval for major changes. The guidance's ACP contents (data management plan, performance evaluation and monitoring, update procedures).
- ❌ **What's missing:** The procedure and the ACP draft.
- ⚠️ **Notes:** What counts as major versus minor is a consultant question (REG doc §11.1 Q7). Write the draft with that marked open.

**Scope Guard:**
- Expected files touched: the new document

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-7, §7 step 6

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Procedure
- [ ] 1.1 Request, impact, risk review, validation, approval, release, record

### 2. Models
- [ ] 2.1 Model pinning for regulated modules. Eval before any change

### 3. ACP
- [ ] 3.1 Draft with the guidance's sections

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/CHANGE_CONTROL.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Non-regulated features keep their lighter process.

---

## ✅ Acceptance & Verification Criteria

- [ ] A model change to a regulated module has a written path

---

## 🔗 Related Tasks

- `cai-30`

---

**Last Updated:** 2026-11-26
**Pattern:** The Halo Sense eval-before-model-change rule.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
