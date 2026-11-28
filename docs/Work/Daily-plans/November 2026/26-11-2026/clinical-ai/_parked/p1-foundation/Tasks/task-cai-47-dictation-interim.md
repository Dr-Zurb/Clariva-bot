# Task cai-47: Dictation: interim decision

## 📋 Task Overview

The mic in the describe-visit bar uses the browser's speech recognition. In Chrome this sends the doctor's spoken words, which often include patient details, to Google's servers, with no recorded terms. Until dictation runs on a provider with recorded terms (`cai-48`), apply the owner's interim decision and record it.

**Program / Phase:** clinical-ai · Phase 1 (foundation)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p1-clinical-ai-foundation-batch.md`](../plan-p1-clinical-ai-foundation-batch.md) — FD-7
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-foundation.md`](./EXECUTION-ORDER-p1-clinical-ai-foundation.md)
**Estimated Time:** 2 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — the dictation hook and the vendor register

**Current State:**
- ✅ **What exists:** `frontend/lib/text/use-speech-recognition.ts` uses `SpeechRecognition` or `webkitSpeechRecognition`, with locales en-IN, en-US, hi-IN, mr-IN. `VisitDescribeBar.tsx` shows the mic where the browser supports it. Typing works everywhere.
- ❌ **What's missing:** A decision, its implementation, and a vendor entry.
- ⚠️ **Notes:** Options for the owner: (a) keep the mic with a one-time notice to the doctor that audio is processed by the browser's provider, plus a per-doctor opt-in; (b) hide the mic until `cai-48`. Record the choice and date.

**Scope Guard:**
- Expected files touched: the dictation hook or bar, a settings flag, `SUBPROCESSORS.md`, tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — dictated audio
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — browser speech provider, per the decision
  - [ ] **Consent + redaction confirmed?** Per the owner's decision
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Decide
- [ ] 1.1 The owner chooses (a) or (b). Record it in the batch plan

### 2. Apply
- [ ] 2.1 Implement the choice. Typing is unaffected

### 3. Record
- [ ] 3.1 Add the browser speech provider to `SUBPROCESSORS.md` with what is known

---

## 📁 Files to Create/Update

- ⚠️ `frontend/lib/text/use-speech-recognition.ts` or `VisitDescribeBar.tsx`
- ⚠️ `docs/Reference/engineering/compliance/SUBPROCESSORS.md`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Do not silently remove a feature doctors use. Tell them in-app if the mic goes away.

---

## ✅ Acceptance & Verification Criteria

- [ ] The interim decision is live and recorded

---

## 🔗 Related Tasks

- `cai-48` — the lasting fix

---

**Last Updated:** 2026-11-26
**Pattern:** Feature flags in `frontend/lib/liora/enabled.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
