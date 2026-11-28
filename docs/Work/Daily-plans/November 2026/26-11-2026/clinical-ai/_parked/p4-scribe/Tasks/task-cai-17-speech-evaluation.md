# Task cai-17: Speech provider evaluation

## 📋 Task Overview

Measure speech-to-text on dummy dictation and dummy two-person consults in English, Hindi, Hinglish, and Marathi. Compare the browser engine (today's dictation), Groq (today's consult transcripts), and candidates that can process in India.

**Program / Phase:** clinical-ai · Phase 4 (scribe and voice)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md) — SC-5
**Execution order:** [`EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./EXECUTION-ORDER-p4-clinical-ai-scribe.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Create new** — an evaluation set and results

**Current State:**
- ✅ **What exists:** Dictation: `frontend/lib/text/use-speech-recognition.ts` (browser engine). Consult transcripts: `backend/src/services/voice-transcription-groq.ts`, `config/voice-transcription-pricing.ts`, `types/consultation-transcript.ts`.
- ❌ **What's missing:** Recordings, metrics, and results.
- ⚠️ **Notes:** Role-played by consenting team members with invented patients. Metrics: word error rate, medical-term and drug-name accuracy, speaker separation, latency, cost, region, retention.

**Scope Guard:**
- Expected files touched: an eval folder, a script, results in the batch plan

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — role-played audio
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — dummy audio to candidates
  - [ ] **Consent + redaction confirmed?** Y — team consent for their voices
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Set
- [ ] 1.1 Ten dictations and ten consults across four languages, with reference transcripts

### 2. Run
- [ ] 2.1 Each provider

### 3. Results
- [ ] 3.1 A table. The owner chooses

---

## 📁 Files to Create/Update

- ⚠️ An eval folder under `backend/scripts/`
- ⚠️ Batch plan results

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No real patient audio.

---

## ✅ Acceptance & Verification Criteria

- [ ] The owner has chosen a provider from recorded results

---

## 🔗 Related Tasks

- `cai-48`, `cai-18`

---

**Last Updated:** 2026-11-26
**Pattern:** The Halo Sense eval (`lio-26`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
