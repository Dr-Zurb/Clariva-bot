# Task lr-04: Move off models that shut down

## 📋 Task Overview

OpenAI shuts down `gpt-4o-mini` and the `gpt-4o` snapshots on 14 Jan 2027. Five chart helpers default to `gpt-4o-mini` and lab vision to `gpt-4o`. Choose replacements, check the parameters each new model accepts, and test.

**Program / Phase:** launch-readiness · single batch
**Product plan:** [`v1.md`](../../../../../Product%20plans/clinical-ai/v1.md) — Track 0
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md)
**Batch:** [`plan-launch-readiness-batch.md`](../plan-launch-readiness-batch.md)
**Execution order:** [`EXECUTION-ORDER-launch-readiness.md`](./EXECUTION-ORDER-launch-readiness.md)
**Estimated Time:** 3 hours
**Status:** ⏳ PENDING

**Change Type:**
- [x] **Update existing** — model defaults and settings. Follow [CODE_CHANGE_RULES.md](../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `backend/src/config/openai.ts`: diagnosis, investigation, complaint, medicine, and intent defaults are `gpt-4o-mini`; lab vision is `gpt-4o`; `DEFAULT_OPENAI_MODEL` is `gpt-5.6-luna`. Halo Sense already sends `reasoning_effort` and `max_completion_tokens` for `gpt-6.2-sol`.
- ❌ **What's missing:** Replacement defaults, checked parameters, and tests on the new models.
- ⚠️ **Notes:** OpenAI's deprecation table names `gpt-6-luna` as the replacement for `gpt-4o-mini`. Render may override defaults with settings; check those too. Lab vision stays off (CA-8) whatever its default.

**Scope Guard:**
- Expected files touched: `config/openai.ts`, `config/env.ts` comments, `.env.example`, helper tests
- Prompts unchanged unless a test shows a new model needs it

**Reference Documentation:**
- [STANDARDS.md](../../../../../../Reference/engineering/development/STANDARDS.md) — config only through validated env
- [TESTING.md](../../../../../../Reference/engineering/development/TESTING.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — dummy inputs in tests
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — test calls with dummy text
  - [ ] **Consent + redaction confirmed?** Y — redaction unchanged
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Inventory
- [ ] 1.1 Each helper: its default, any production override, and its call parameters

### 2. Choose
- [ ] 2.1 A replacement per helper (default `gpt-6-luna`) and the parameters it accepts

### 3. Test
- [ ] 3.1 Each helper's tests pass
- [ ] 3.2 A small dummy-input comparison, old versus new, recorded in the notes

### 4. Settings
- [ ] 4.1 Update defaults, `.env.example`, and the deploy notes

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/config/openai.ts`
- ⚠️ `backend/.env.example`
- ⚠️ Helper tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- No model name outside validated config.
- One model call shape per helper.

---

## ✅ Acceptance & Verification Criteria

- [ ] No default points at a model shut down on 14 Jan 2027
- [ ] Helper tests pass

---

## 🔗 Related Tasks

- `lr-03` — deploy with the new defaults

---

**Last Updated:** 2026-11-26
**Pattern:** The Halo Sense call settings from `lio-22`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
