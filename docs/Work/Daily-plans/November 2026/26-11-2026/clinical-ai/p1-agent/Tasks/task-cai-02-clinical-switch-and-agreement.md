# Task cai-02: Clinical switch, agreement, and provider terms

## 📋 Task Overview

A separate clinical AI switch on the server and in the browser, off by default (CA-3). A per-doctor clinical agreement naming the providers and the data they receive. A dated record of each provider's terms for clinical data.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md) — CA-3, CA-8
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6, REG-8, REG-10
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 4 hours
**Status:** ✅ CODED 26 Nov 2026. Switch and agreement are in. Both flags default off. Provider terms are recorded as not confirmed, with no grant date. The owner approved the agreement sentences on 28 Nov 2026. A lawyer has not reviewed them. Reading copy: `docs/Legal/shown/clinical-ai-doctor-agreement.md`. Migration `291` was applied by the owner on 26 Nov 2026.

**Change Type:**
- [x] **Create new** — a switch, an agreement, a terms record

**Current State:**
- ✅ **What exists:** Halo Sense's switch (`LIORA_ENABLED`, `frontend/lib/liora/enabled.ts`) and versioned agreement (`backend/src/services/liora/agreement.ts`, migration `287`). Clinical AI providers today: OpenAI (parsers, lab extraction), Groq (consult transcripts), the browser speech provider (dictation). The vendor register from `lr-02`.
- ❌ **What's missing:** The switch, the clinical agreement, and recorded terms.
- ⚠️ **Notes:** The owner requests zero data retention from OpenAI for clinical data and confirms Groq's terms. Record what is granted, with dates. Turning the switch off withdraws the doctor's clinical agreement.

**Scope Guard:**
- Expected files touched: `config/env.ts`, a browser flag, an agreement service and migration, `SUBPROCESSORS.md`, tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — doctor agreement records
- [x] **RLS verified?** Y — doctor-own
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Terms
- [x] 1.1 OpenAI, Groq, the browser speech provider: retention, training, region, zero-retention status, dated

### 2. Switch
- [x] 2.1 Server setting and browser flag, both off by default. The agent checks both

### 3. Agreement
- [x] 3.1 Names providers, data sent, purposes, retention, and that the doctor stays responsible for clinical decisions
- [x] 3.2 The owner approves. Versioned. Approved 28 Nov 2026. Version stays `2026-11-26`. Reading copy: `docs/Legal/shown/clinical-ai-doctor-agreement.md`

### 4. Tests
- [x] 4.1 Switch off: no agent entry point
- [x] 4.2 No agreement: the agent asks for it
- [x] 4.3 A new version asks again

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/config/env.ts`
- ⚠️ A clinical agreement service and migration
- ⚠️ A browser flag
- ⚠️ `SUBPROCESSORS.md`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- `process.env` only through validated config.

---

## ✅ Acceptance & Verification Criteria

- [x] The agent is off unless both switches are on and the doctor has agreed

---

## 🔗 Related Tasks

- `cai-03`, `cai-52`

---

**Last Updated:** 2026-11-26
**Pattern:** Halo Sense agreement (`lio-02`, `lio-36`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
