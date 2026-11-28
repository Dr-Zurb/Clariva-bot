# Task cai-48: Dictation on the chosen provider

## 📋 Task Overview

Replace the browser's speech engine in the describe-visit bar with transcription through our server and the chosen provider, keeping the same locales and the same parse-and-accept flow.

**Program / Phase:** clinical-ai · Phase 4 (scribe and voice)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6
**Batch:** [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md) — SC-4, SC-5
**Execution order:** [`EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./EXECUTION-ORDER-p4-clinical-ai-scribe.md)
**Estimated Time:** 6 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — the dictation hook and the bar. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)
- [x] **Create new** — a server transcription route for dictation

**Current State:**
- ✅ **What exists:** `use-speech-recognition.ts` (browser engine, en-IN, en-US, hi-IN, mr-IN). `VisitDescribeBar.tsx` appends dictation and parses on Enter or Done. The interim decision from `cai-47`.
- ❌ **What's missing:** Audio capture to our server, the provider call, and streaming or chunked results.
- ⚠️ **Notes:** Latency matters: show words as they arrive where the provider allows. Fall back to typing on failure.

**Scope Guard:**
- Expected files touched: the hook, the bar, a backend route and service, tests, `CONTRACTS.md`

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — dictated audio
- [ ] **RLS verified?** Y — doctor-scoped route
- [ ] **Any PHI in logs?** No. Audio and text never logged
- [ ] **External API or AI call?** Y — the chosen provider
  - [ ] **Consent + redaction confirmed?** Y — clinical agreement and the recorded provider terms
- [ ] **Retention / deletion impact?** Y — dictation audio not stored after transcription

---

## ✅ Task Breakdown

### 1. Capture
- [ ] 1.1 Mic audio to the server, with a visible indicator

### 2. Transcribe
- [ ] 2.1 Chosen provider, chosen locale

### 3. Flow
- [ ] 3.1 Same append, parse, and accept as today

### 4. Remove
- [ ] 4.1 The browser engine path is removed or off

---

## 📁 Files to Create/Update

- ⚠️ `frontend/lib/text/use-speech-recognition.ts`
- ⚠️ `VisitDescribeBar.tsx`
- ⚠️ A backend dictation route and service
- ⚠️ Tests
- ⚠️ `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No audio stored after transcription.

---

## ✅ Acceptance & Verification Criteria

- [ ] Dictation works in the four locales on the chosen provider

---

## 🔗 Related Tasks

- `cai-47`

---

**Last Updated:** 2026-11-26
**Pattern:** Groq transcription service.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
