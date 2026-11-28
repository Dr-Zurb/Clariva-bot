# Task cai-20: Prescription from what the doctor said: harden

## 📋 Task Overview

Dictated text already becomes medicine rows after the doctor accepts. Harden it and extend it to consult transcripts: doses only if spoken, drug-master matching shown, and the same guards as typed rows.

**Program / Phase:** clinical-ai · Phase 4 (scribe and voice)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p4-clinical-ai-scribe-batch.md`](../plan-p4-clinical-ai-scribe-batch.md) — SC-3
**Execution order:** [`EXECUTION-ORDER-p4-clinical-ai-scribe.md`](./EXECUTION-ORDER-p4-clinical-ai-scribe.md)
**Estimated Time:** 5 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — medicine parsing from dictation. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `medicinesFromAiParsed` and `medicineFromVisitPlanItem` (`frontend/lib/cockpit/visit-parse-apply.ts`) via `medicine-parse-service.ts`. `drug-master-service.ts`, `prescription-write-guard.ts`, and the prescription form (`frontend/components/cockpit/rx/RxFormContext.tsx`).
- ❌ **What's missing:** A test-proven "only if spoken" rule, visible match confidence, guard parity, and the transcript path.
- ⚠️ **Notes:** The write guard and the telemedicine medicine-list rules apply to AI-added rows exactly as to typed rows.

**Scope Guard:**
- Expected files touched: the parse and apply path, the form, tests

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-11

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — patient clinical text
- [ ] **RLS verified?** Y — the asking doctor's patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked text
  - [ ] **Consent + redaction confirmed?** Y — patient consent (`cai-01`), clinical agreement (`cai-02`), the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Rule
- [ ] 1.1 Dose, frequency, duration only if spoken. Tests prove it

### 2. Match
- [ ] 2.1 Drug-master match shown, with uncertain matches flagged

### 3. Guards
- [ ] 3.1 Write guard and list rules on AI rows

### 4. Transcripts
- [ ] 4.1 Same path from `cai-19`

---

## 📁 Files to Create/Update

- ⚠️ `visit-parse-apply.ts`
- ⚠️ `medicine-parse-service.ts` wiring
- ⚠️ The prescription form
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Nothing suggested. Only what was said.

---

## ✅ Acceptance & Verification Criteria

- [ ] Unspoken doses stay blank. Guards apply to AI rows

---

## 🔗 Related Tasks

- `cai-19`

---

**Last Updated:** 2026-11-26
**Pattern:** The describe-visit apply path.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
