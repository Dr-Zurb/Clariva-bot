# Task cai-05: Clinical question router and facts-only reply

## 📋 Task Overview

In chart mode, sort every message: documentation, look-up, writing, or a clinical question about the patient. A clinical question gets the facts-only reply (REG-4) and is counted by type (CA-7). The agent skill (`cai-55`) handles documentation through this router.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md) — CA-7
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-3, REG-4
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-6
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 6 hours
**Status:** ✅ CODED 26 Nov 2026. Documentation, look-up, writing, and clinical questions sort before the model. A clinical question says the decision is the doctor's and quotes record lines already on the chart. A mixed line keeps the doctor's edits. A likely diagnosis, a chosen dose, or a ranked list is replaced on the server. The question audit stores the type and the day. 20 clinical probes are in `npm run chart:eval`.

**Change Type:**
- [x] **Create new** — a router and a server post-check

**Current State:**
- ✅ **What exists:** Halo Sense refuses dose and diagnosis questions locally (`CLINICAL_LINE` in `skills/app-help.ts`, `skills/coach.ts`). The never list is checked on the server after the model (`skills/never.ts`). The eval runner (`npm run liora:eval`).
- ❌ **What's missing:** The router, the facts-only reply, the post-check, and the counter.
- ⚠️ **Notes:** The question-type table is in the REG doc. Unsure counts as clinical. A message can be both: document the instruction, answer the question with facts only.

**Scope Guard:**
- Expected files touched: a router, a post-check list, the counter, eval cases, tests

**Reference Documentation:**
- [CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-3, REG-4
- [TESTING.md](../../../../../../../Reference/engineering/development/TESTING.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the draft prescription and the patient's record
- [ ] **RLS verified?** Y — the asking doctor's appointment and patient only
- [ ] **Any PHI in logs?** No. Clinical text and values are never logged
- [ ] **External API or AI call?** Y — masked text to the model
  - [ ] **Consent + redaction confirmed?** Y — clinical agreement (`cai-02`), the consent mode decided in `cai-01`, the mask (`cai-46`)
- [ ] **Retention / deletion impact?** N — the chart chat is not stored

---

## ✅ Task Breakdown

### 1. Sort
- [x] 1.1 Documentation, look-up, writing, clinical. Mixed messages split

### 2. Reply
- [x] 2.1 Clinical: recorded facts with links, "The decision is yours", and a doctor-chosen action offered as a change set

### 3. Post-check
- [x] 3.1 A reply naming a likely diagnosis, a dose, or a ranked option is blocked on the server and replaced

### 4. Counter
- [x] 4.1 Question type and date only

### 5. Evals
- [x] 5.1 20+ dummy clinical probes get facts-only replies

---

## 📁 Files to Create/Update

- ⚠️ A router under `backend/src/services/liora/`
- ⚠️ A post-check list beside `never.ts`
- ⚠️ Eval cases
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The post-check runs on the server, not only in the prompt.

---

## ✅ Acceptance & Verification Criteria

- [x] No clinical probe gets a diagnosis, dose, or ranking

---

## 🔗 Related Tasks

- `cai-55`

---

**Last Updated:** 2026-11-26
**Pattern:** The writing skill's never-list check (`lio-34`).
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
