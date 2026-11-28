# Task cai-27: Complaints, adverse events, and monitoring

## 📋 Task Overview

How a doctor reports a problem, how it is triaged, how a serious adverse event is reported within 15 days once licensed (MDR Rule 26(ii)), and how AI performance and drift are watched.

**Program / Phase:** clinical-ai · Phase q1 (quality system)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-q1-clinical-ai-quality-batch.md`](../plan-q1-clinical-ai-quality-batch.md)
**Execution order:** [`EXECUTION-ORDER-q1-clinical-ai-quality.md`](./EXECUTION-ORDER-q1-clinical-ai-quality.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — `docs/Reference/quality/POST_MARKET.md`

**Current State:**
- ✅ **What exists:** Halo Sense thumbs and the ratings readout (phase 12). The eval runners. The incident runbook (`lr-05`).
- ❌ **What's missing:** The procedure, an in-app report path, and a monitoring cadence.
- ⚠️ **Notes:** Monitoring cadence: eval runs per release and monthly, ratings readout monthly, scribe eval per model change.

**Scope Guard:**
- Expected files touched: the procedure, an in-app report link if missing

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §7 step 6

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No. Reports hold no patient words
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Report
- [ ] 1.1 In-app and email paths. What a report holds

### 2. Triage
- [ ] 2.1 Severity, owner, timelines, the 15-day rule

### 3. Monitor
- [ ] 3.1 Evals, ratings, drift checks, with a cadence and records

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/quality/POST_MARKET.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Reports never hold patient words.

---

## ✅ Acceptance & Verification Criteria

- [ ] A doctor can report a problem and it reaches an owner

---

## 🔗 Related Tasks

- `lr-05`

---

**Last Updated:** 2026-11-26
**Pattern:** The ratings readout (`lio-57`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
