# Task cai-40: Drug knowledge source

## 📋 Task Overview

Decide where interaction, allergy, and dose rules come from: a licensed drug database with Indian brand coverage, or a verified build from public sources. Record cost, coverage, update frequency, and whether the vendor carries regulatory status for the function.

**Program / Phase:** clinical-ai · Phase q3 (Class B candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-12, §11.1 Q8
**Batch:** [`plan-q3-clinical-ai-class-b-batch.md`](../plan-q3-clinical-ai-class-b-batch.md) — CB-1, CB-3
**Execution order:** [`EXECUTION-ORDER-q3-clinical-ai-class-b.md`](./EXECUTION-ORDER-q3-clinical-ai-class-b.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a decision record

**Current State:**
- ✅ **What exists:** `drug-master-service.ts` (drug list and brands) and `drug-interactions-service.ts` (the live Safety check). Where its interaction data comes from should be recorded here.
- ❌ **What's missing:** A source decision and contract.
- ⚠️ **Notes:** Ask the consultant whether integrating a licensed database makes Halo Aid the manufacturer of that function (§11.1 Q8).

**Scope Guard:**
- Expected files touched: a decision note in the batch plan, `SUBPROCESSORS.md` if a vendor is chosen

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-12

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Current
- [ ] 1.1 Record where today's Safety check data comes from

### 2. Options
- [ ] 2.1 Two to four candidates: coverage of Indian brands, paediatric and renal dosing, cost, update cadence, regulatory status

### 3. Decide
- [ ] 3.1 The owner chooses. Record why

---

## 📁 Files to Create/Update

- ⚠️ The q3 batch plan (decision)
- ⚠️ `SUBPROCESSORS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No language model as the source of interaction or dose rules.

---

## ✅ Acceptance & Verification Criteria

- [ ] A source is chosen with coverage and terms recorded

---

## 🔗 Related Tasks

- `cai-41`

---

**Last Updated:** 2026-11-26
**Pattern:** `lr-02` vendor register.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
