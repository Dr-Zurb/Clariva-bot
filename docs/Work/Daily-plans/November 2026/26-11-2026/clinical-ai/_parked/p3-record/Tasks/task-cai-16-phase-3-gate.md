# Task cai-16: Phase 3 gate

## 📋 Task Overview

Walk phase 3 on a test doctor with dummy patients, in production-like conditions. Record what happened. Do not invent a pass.

**Program / Phase:** clinical-ai · Phase 3 (record)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p3-clinical-ai-record-batch.md`](../plan-p3-clinical-ai-record-batch.md)
**Execution order:** [`EXECUTION-ORDER-p3-clinical-ai-record.md`](./EXECUTION-ORDER-p3-clinical-ai-record.md)
**Estimated Time:** 2 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** The phase's other tasks, when this gate starts.
- ❌ **What's missing:** The walk and the record.
- ⚠️ **Notes:** Dummy patients only. Remove what the walk creates.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, the product plan status
- Do not change features during the walk. A miss is written down and fixed in a follow-up

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — the feature register
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a test doctor and dummy patients
- [ ] **RLS verified?** Y — a second doctor cannot see the first doctor's patients
- [ ] **Any PHI in logs?** No dummy-patient text in logs, audit, or console
- [ ] **External API or AI call?** Y — the test doctor's own use
  - [ ] **Consent + redaction confirmed?** Y — dummy patient consent recorded where required
- [ ] **Retention / deletion impact?** Dummy data removed before the gate is marked

---

## ✅ Task Breakdown

### 1. Walk
- [ ] 1.1 "Last HbA1c?": value, date, link
- [ ] 1.2 "Show BP trend": the existing chart opens
- [ ] 1.3 Dummy discharge summary and old prescription: accepted entries with page links
- [ ] 1.4 Photo reading unavailable unless CA-8 holds

### 2. Record
- [ ] 2.1 Mark this task, the batch gate, the program index, and the product plan with the date
- [ ] 2.2 List misses and follow-ups

---

## 📁 Files to Create/Update

- ⚠️ This task
- ⚠️ The batch plan gate and the program index

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy data only. Never a real patient.
- If a step fails, write the failure and stop.

---

## ✅ Acceptance & Verification Criteria

- [ ] The walk matches the batch gate, or each miss is written down
- [ ] Dummy data is gone

---

## 🔗 Related Tasks

- `cai-15`

---

**Last Updated:** 2026-11-26
**Pattern:** The Liora phase gates (for example `lio-40`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
