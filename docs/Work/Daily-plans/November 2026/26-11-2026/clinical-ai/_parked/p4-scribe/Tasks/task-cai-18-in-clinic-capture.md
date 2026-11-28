# Task cai-18: In-clinic capture

## 📋 Task Overview

Record the in-person consult in the record with the patient's consent and a visible indicator, then transcribe with the chosen provider.

**Program / Phase:** clinical-ai · Phase 4 (scribe and voice)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md) — SC-4
**Execution order:** [`EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./EXECUTION-ORDER-p4-clinical-ai-scribe.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — in-clinic recording
- [x] **Update existing** — transcription. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Video and voice consults are recorded under recording governance (`recording-*` services, `twilio-recording-rules.ts`, the doctor attestation) and transcribed after they end. Doctors can download transcripts (`frontend/components/consultation/TranscriptDownloadButton.tsx`).
- ❌ **What's missing:** Microphone capture for in-person visits, the indicator, pause and stop, and audio retention.
- ⚠️ **Notes:** Follow recording governance where it applies. The owner decides audio retention.

**Scope Guard:**
- Expected files touched: a capture component, upload and transcription wiring, tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — Consent, Data Lifecycle

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — consult audio
- [ ] **RLS verified?** Y
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — the chosen provider
  - [ ] **Consent + redaction confirmed?** Y — patient consent for recording and transcription
- [ ] **Retention / deletion impact?** Y — audio retention defined

---

## ✅ Task Breakdown

### 1. Capture
- [ ] 1.1 Start, pause, stop. Indicator always visible

### 2. Consent
- [ ] 2.1 Blocked without consent

### 3. Transcribe
- [ ] 3.1 Stored with the visit

### 4. Retention
- [ ] 4.1 As decided. Deletion works

---

## 📁 Files to Create/Update

- ⚠️ A capture component
- ⚠️ Upload and transcription services
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The mic is never on without the indicator.

---

## ✅ Acceptance & Verification Criteria

- [ ] A dummy in-person consult is recorded with consent and transcribed

---

## 🔗 Related Tasks

- `cai-19`

---

**Last Updated:** 2026-11-26
**Pattern:** Video consult recording governance.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
