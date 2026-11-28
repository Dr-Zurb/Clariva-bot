# Task cai-01: Patient AI notice and consent

## 📋 Task Overview

Before AI processes a patient's information, the patient sees an itemised notice and consents (CA-4, DPDP Rule 3). The owner decides whether the agent waits for this, or runs under the doctor's clinical agreement with masking while patient consent rolls out.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md) — CA-4, CA-11
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6, REG-11
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md)
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 6 hours
**Status:** ✅ CODED 26 Nov 2026. Consent mode is **agreement**, recorded in the batch plan. Missing consent does not stop chart parsing. A withdrawal does. Notice languages are **English and Hindi**. The owner approved the sentences on 28 Nov 2026. A lawyer has not reviewed them. Reading copy: `docs/Legal/shown/clinical-ai-patient-notice.md`. Version stays `2026-11-26`. Migration `291` was applied by the owner on 26 Nov 2026.

**Change Type:**
- [x] **Create new** — consent records and one consent check
- [x] **Update existing** — the teleconsult join flow and the record. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Patients consent to video recording in a modal with expiring server requests (`frontend/components/consultation/VideoEscalationButton.tsx`, `DoctorUpgradeInitiationModal.tsx`). The Instagram bot records data consent (`consent-service.ts`). The doctor's recording attestation (migration `210`). The join page `frontend/app/consult/join/page.tsx`. The describe-visit bar and parsers already process patient information without patient AI consent.
- ❌ **What's missing:** A notice, consent records per patient and purpose, withdrawal, one check, and the owner's consent-mode decision.
- ⚠️ **Notes:** **Owner decision (record it):** (a) the agent and existing parsers wait for patient consent, or (b) they run under the doctor's clinical agreement with masking (`cai-46`) while consent rolls out. Do not break doctors' workflow silently.

**Scope Guard:**
- Expected files touched: a migration, a consent service, the join page, a record control, tests, `CONTRACTS.md`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Consent
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — consent records
- [x] **RLS verified?** Y — doctor-own rows, proven by a second-doctor test
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — kept with the patient record. Withdrawal stops processing, it does not erase the doctor's notes

---

## ✅ Task Breakdown

### 1. Decision
- [x] 1.1 The owner chooses (a) or (b). Record it in the batch plan

### 2. Notice
- [x] 2.1 Itemised in English and Hindi. The owner approved the sentences on 28 Nov 2026. A lawyer has not reviewed them. Versioned

### 3. Record and capture
- [x] 3.1 Per patient and purpose. Teleconsult in the join flow. In clinic by link, QR, or the doctor recording verbal consent

### 4. Check
- [x] 4.1 One function every clinical AI path calls. Applies the chosen mode

### 5. Withdrawal
- [x] 5.1 Stops future processing

### 6. Tests
- [x] 6.1 The chosen mode is enforced
- [x] 6.2 Another doctor cannot read consent records

---

## 📁 Files to Create/Update

- ⚠️ `backend/migrations/` next free number
- ⚠️ A consent service
- ⚠️ `frontend/app/consult/join/page.tsx`
- ⚠️ A record control
- ⚠️ Tests
- ⚠️ `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Notice versions live on the server.

---

## ✅ Acceptance & Verification Criteria

- [x] The consent mode is decided, recorded, and enforced

---

## 🔗 Related Tasks

- `cai-03`

---

**Last Updated:** 2026-11-26
**Pattern:** The video-recording consent flow.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
