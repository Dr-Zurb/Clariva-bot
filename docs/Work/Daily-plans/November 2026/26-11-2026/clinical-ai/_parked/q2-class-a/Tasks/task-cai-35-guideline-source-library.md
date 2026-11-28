# Task cai-35: Guideline source library

## 📋 Task Overview

Choose public, citable Indian clinical guidelines for common outpatient conditions, confirm they may be reused, and store them as a versioned, structured library with citations.

**Program / Phase:** clinical-ai · Phase q2 (Class A candidates, production-locked)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-8
**Batch:** [`plan-q2-clinical-ai-class-a-batch.md`](../plan-q2-clinical-ai-class-a-batch.md) — CA2-2
**Execution order:** [`EXECUTION-ORDER-q2-clinical-ai-class-a.md`](./EXECUTION-ORDER-q2-clinical-ai-class-a.md)
**Estimated Time:** 8 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — a source library and its update procedure

**Current State:**
- ✅ **What exists:** Nothing in the code. The change-control procedure (`cai-25`).
- ❌ **What's missing:** Chosen sources, reuse permission, structure, and versioning.
- ⚠️ **Notes:** Candidates to evaluate: ICMR Standard Treatment Workflows and Ministry of Health standard treatment guidelines. Check each source's reuse terms before storing it.

**Scope Guard:**
- Expected files touched: a source folder, a structure note, an update procedure

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-8

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Choose
- [ ] 1.1 List sources, their coverage, and reuse terms. The owner approves

### 2. Structure
- [ ] 2.1 Condition, options, workup, red flags, each with a citation to the page or section

### 3. Version
- [ ] 3.1 Source updates go through change control

---

## 📁 Files to Create/Update

- ⚠️ A guideline source library
- ⚠️ An update procedure note

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Only sources whose reuse is allowed.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each stored option has a citation and a source version

---

## 🔗 Related Tasks

- `cai-37`

---

**Last Updated:** 2026-11-26
**Pattern:** `cai-25` change control.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
