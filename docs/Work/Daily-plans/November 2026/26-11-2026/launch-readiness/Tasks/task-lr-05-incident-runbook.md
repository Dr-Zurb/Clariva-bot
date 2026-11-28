# Task lr-05: Incident runbook

## 📋 Task Overview

A written runbook for a security incident or personal data breach, with the clocks the law sets: CERT-In within 6 hours, the Data Protection Board within 72 hours, affected people without delay. As a data processor, we also tell the doctor (the data fiduciary) at once.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 3 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Create new** — `docs/Reference/engineering/operations/INCIDENT_RUNBOOK.md`

**Current State:**
- ✅ **What exists:** `COMPLIANCE.md` §J sets monitoring and alerting rules. The strategy doc lists the runbook as a gap. The REG doc §6 quotes CERT-In (ii) and DPDP Rule 7.
- ❌ **What's missing:** The runbook, its templates, and one practice run.
- ⚠️ **Notes:** DPDP Rule 7 applies from 13 May 2027; CERT-In applies now. Write both in.

**Scope Guard:**
- Expected files touched: the new runbook, links from `COMPLIANCE.md` §J and the REG doc §6

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6
- [COMPLIANCE.md](../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — §J

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Triggers
- [ ] 1.1 What counts as an incident and a breach. Severity levels

### 2. First hour
- [ ] 2.1 Contain, preserve logs, assign roles, start the timeline

### 3. Reports
- [ ] 3.1 CERT-In within 6 hours: what to send and how
- [ ] 3.2 Doctors (fiduciaries) at once
- [ ] 3.3 From 13 May 2027: the Board within 72 hours, and each affected person without delay, with the Rule 7(1) items

### 4. Templates
- [ ] 4.1 Short templates for each report

### 5. Practice
- [ ] 5.1 One tabletop run with a made-up incident. Record what was missing

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/engineering/operations/INCIDENT_RUNBOOK.md`
- ⚠️ Links from `COMPLIANCE.md` §J and the REG doc §6

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Plain words a stressed founder can follow at 2 a.m.

---

## ✅ Acceptance & Verification Criteria

- [ ] The runbook exists with the three clocks and templates
- [ ] A practice run is recorded

---

## 🔗 Related Tasks

- `lr-02` — the vendor list the runbook calls

---

**Last Updated:** 2026-11-26
**Pattern:** `OPD_SUPPORT_RUNBOOK.md`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
