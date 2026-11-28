# Task lr-02: Hosting, vendors, and the data map

## 📋 Task Overview

Write down where every part of Halo Aid runs and which outside vendors receive which data. CERT-In wants logs kept in India, DPDP needs processor contracts, and the regulatory consultant will ask.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 3 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Create new** — `docs/Reference/engineering/compliance/SUBPROCESSORS.md`

**Current State:**
- ✅ **What exists:** The strategy doc lists a subprocessor register as a to-do (§12). `EXTERNAL_SERVICES.md` lists services. The pilot agreement says patient data is stored in India. Known vendors in code: Supabase, Render, OpenAI, Groq (`voice-transcription-groq.ts`), Meta, Twilio, Razorpay, PayPal, Resend.
- ❌ **What's missing:** Actual regions, data classes per vendor, retention and training terms, and contract status in one place.
- ⚠️ **Notes:** Render may not offer an India region. If the API or its logs run outside India, record it as a finding for the owner. Do not move infrastructure in this task.

**Scope Guard:**
- Expected files touched: the new register, a link from `EXTERNAL_SERVICES.md` and the strategy doc §12
- Read-only checks of dashboards and settings

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6 data duties
- [EXTERNAL_SERVICES.md](../../../../../../Reference/engineering/operations/EXTERNAL_SERVICES.md)
- [REGULATORY_AND_LAUNCH_STRATEGY.md](../../../../../../Reference/business/REGULATORY_AND_LAUNCH_STRATEGY.md) — §6 gap 1 and §12

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — a description of data flows, no data
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Each vendor
- [ ] 1.1 Name, what it does, region, data classes sent, purpose
- [ ] 1.2 Retention, training use, zero-retention status, contract (DPA) status, with the date checked

### 2. Logs
- [ ] 2.1 Where API logs, database logs, and audit rows live, and for how long
- [ ] 2.2 Compare with CERT-In (180 days, inside India) and DPDP Rule 6 (one year)

### 3. Write it
- [ ] 3.1 Create `SUBPROCESSORS.md` with one table and a findings list
- [ ] 3.2 Link it from `EXTERNAL_SERVICES.md` and the strategy doc

### 4. Findings
- [ ] 4.1 List each gap for the owner (for example: logs outside India, no DPA, no zero retention)

---

## 📁 Files to Create/Update

- ⚠️ `docs/Reference/engineering/compliance/SUBPROCESSORS.md`
- ⚠️ `docs/Reference/engineering/operations/EXTERNAL_SERVICES.md` (link)
- ⚠️ `docs/Reference/business/REGULATORY_AND_LAUNCH_STRATEGY.md` §12 (tick)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Facts only, each with the date checked. Unknown is written as unknown.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every vendor that receives patient data is listed with region and terms
- [ ] Gaps are listed for the owner

---

## 🔗 Related Tasks

- `cai-02` — records clinical-AI provider terms in this register

---

**Last Updated:** 2026-11-26
**Pattern:** The table style in `EXTERNAL_SERVICES.md`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
