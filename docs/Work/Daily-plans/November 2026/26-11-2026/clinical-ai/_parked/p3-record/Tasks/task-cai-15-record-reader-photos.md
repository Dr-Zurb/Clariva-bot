# Task cai-15: Record reader for photos

## 📋 Task Overview

Turn on photo and scanned-document reading only after the provider's zero retention and the patient notice are recorded (CA-8), with its own switch.

**Program / Phase:** clinical-ai · Phase 3 (record)
**Product plan:** [`v1.md`](../../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-p3-clinical-ai-record-batch.md`](../plan-p3-clinical-ai-record-batch.md) — RC-4
**Execution order:** [`EXECUTION-ORDER-p3-clinical-ai-record.md`](./EXECUTION-ORDER-p3-clinical-ai-record.md)
**Estimated Time:** 4 hours
**Status:** 🅿️ PARKED 26 Nov 2026 — do not start (see `_parked/README.md`)

**Change Type:**
- [x] **Update existing** — lab vision. Follow [CODE_CHANGE_RULES.md](../../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `lab-vision-extract-service.ts`. `OPENAI_LAB_VISION_ENABLED` defaults off because a photo carries the patient's name and cannot be masked (`config/env.ts`).
- ❌ **What's missing:** Recorded conditions, a per-doctor switch, prescriptions and summaries by photo.
- ⚠️ **Notes:** If zero retention is not granted, this task stops and says so.

**Scope Guard:**
- Expected files touched: lab vision, its switch, tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — External AI
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §6

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — identifiable images
- [ ] **RLS verified?** Y
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — unmasked images, only under CA-8
  - [ ] **Consent + redaction confirmed?** Y — consent naming image reading
- [ ] **Retention / deletion impact?** Y — image retention defined

---

## ✅ Task Breakdown

### 1. Conditions
- [ ] 1.1 Zero retention recorded. Notice names image reading

### 2. Switch
- [ ] 2.1 Per-doctor beside the global one

### 3. Extend
- [ ] 3.1 Prescriptions and summaries by photo

---

## 📁 Files to Create/Update

- ⚠️ `lab-vision-extract-service.ts`
- ⚠️ Settings and tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Off unless every condition holds.

---

## ✅ Acceptance & Verification Criteria

- [ ] Photo reading works only when CA-8 holds

---

## 🔗 Related Tasks

- `cai-14`

---

**Last Updated:** 2026-11-26
**Pattern:** `lab-vision-extract-service.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
