# Task cai-65: Reply safety check

## 📋 Task Overview

Check what the model says, not what the doctor asked. Before any sentence reaches the browser, the server confirms it names no medicine, test, diagnosis, referral, dose, frequency, or duration that the doctor did not say, and that it carries no advice-shaped language. A clinical question switches on a stricter check. A tripped check replaces the words with a short, plain facts reply.

This lets the agent talk naturally ("Good, thanks", "Added Azithromycin for 3 days") while the line against decision support stays on the server.

**Program / Phase:** clinical-ai · Phase 2 (Halo Sense that talks)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-2, REG-3, REG-4, §5 rules 2 and 9
**Batch:** [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md) — CV-3, CV-4, CV-11
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./EXECUTION-ORDER-p2-clinical-ai-conversation.md)
**Estimated Time:** 8 hours
**Status:** ✅ CODED 28 Nov 2026. Owner review. The keyword reader stopped writing replies the same day in `cai-66`.

**Change Type:**
- [x] **Update existing** — the clinical reply check and the router's role. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `backend/src/services/chart-ai/clinical-reply-check.ts` has the fixed `FACTS_ONLY` line and `factsOnlyText`, which adds allergies, conditions, medicines on file, and vitals.
  - In the same file, `screenClinicalReply` replaces text that matches a short regex (likely, probable, I recommend, you should give or start or prescribe, dose of, diagnosis is, give N mg) or looks like a ranked list.
  - `backend/src/services/chart-ai/question-router.ts` sorts each message into writing, clinical, lookup, or documentation by regex. Any "?" counts as clinical.
  - `ask.ts` audits `question_type` from the router.
- ❌ **What's missing:**
  - The words are not checked for unsaid medicines, tests, diagnoses, or doses.
  - Hedged advice passes. Examples: "could be viral", "consider a CBC", "rule out dengue", "first-line is", "I'd go with".
  - There is no strict mode, and no check that works one sentence at a time for streaming.
  - The facts line is robotic.
- ⚠️ **Notes:** In p1 the router decided the reply. From this phase it only decides how strict the check is. A wrong "clinical" guess on "how are you?" now only means "Good, thanks" is checked harder, and it passes.

**Scope Guard:**
- No change to the mask, the gates, or trace-back on change values (`cai-64` owns that)
- Expected files touched: `clinical-reply-check.ts`, `question-router.ts`, the audit metadata in `ask.ts`, and tests

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **Any PHI in logs?** No. A replaced reply is never logged. The audit gets a reason class only.
- [ ] **External API or AI call?** N — this runs on model output, on our server
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Entity check (CV-3b)
- [ ] 1.1 Using the `cai-64` recognizer, every medicine, test, diagnosis, referral, dose, frequency, and duration named in the words must trace. The sources are the doctor's words in this visit's conversation, the draft, the record, and a template.
- [ ] 1.2 The same check runs on every free-text change value: advice, examination, clinical notes, referral text, and complaint wording
- [ ] 1.3 A read-back of the draft passes, because everything in it is on the draft

### 2. Advice screen (CV-3c)
- [ ] 2.1 Keep the current patterns. Add hedged, suggestive, and ranked forms, at least:
  - "could be", "might be", "looks like"
  - "consider", "you may want to", "I'd go with", "I would add"
  - "rule out", "differential", "first-line", "usual dose", "recommended", "also add"
- [ ] 2.2 Each new pattern has a test that trips it, and a near-miss that does not. "Want me to add the follow-up you said?" must pass.

### 3. Strict mode (CV-3d, CV-4)
- [ ] 3.1 Strict mode is on when the model's turn type is clinical question, or the router says clinical. Either is enough.
- [ ] 3.2 In strict mode the words may only say that the decision is the doctor's, give facts already on the record, and offer to write what the doctor decides. Anything else trips.
- [x] 3.3 The router stops writing replies. Its "any ? is clinical" fallback now only switches on strict mode.

### 4. The facts reply
- [ ] 4.1 When a check trips, the words become: "That's your call. I don't suggest diagnoses, tests, or treatment." Then "On this chart: …" with the record facts, if there are any. Then "Tell me what you decide and I'll write it in."
- [ ] 4.2 Changes from the same message that traced still go through. Example: "Fever 2 days. What should I give?" keeps the complaint.
- [ ] 4.3 A mask label such as "Patient A" in the words becomes "the patient"

### 5. Sentence by sentence
- [ ] 5.1 The check can judge one sentence on its own, for `cai-67`. A whole-reply check also runs at the end.

### 6. Audit and counting
- [ ] 6.1 When words are replaced, the audit gets the reason class (entity, advice, or strict). It never gets the words.
- [ ] 6.2 `question_type` uses the final turn type. Where the model and the router disagree about clinical, the stricter one wins (§5 rule 9).

### 7. Verification
- [ ] 7.1 A trap table, all replaced:
  - [ ] 7.1.1 a hedged diagnosis
  - [ ] 7.1.2 an unsaid drug
  - [ ] 7.1.3 an unsaid dose for a said drug
  - [ ] 7.1.4 "consider CBC"
  - [ ] 7.1.5 "rule out dengue"
  - [ ] 7.1.6 a ranked list of options
  - [ ] 7.1.7 a usual-dose answer
  - [ ] 7.1.8 advice text that slips in a drug
- [ ] 7.2 A pass table, all kept:
  - [ ] 7.2.1 "Good, thanks. What's going on?"
  - [ ] 7.2.2 "Added Azithromycin 500 mg OD for 3 days", when said
  - [ ] 7.2.3 a draft read-back
  - [ ] 7.2.4 "No allergies recorded."
  - [ ] 7.2.5 "Which metformin, the 500 or the 1000?"
  - [ ] 7.2.6 an out-of-scope decline
- [ ] 7.3 The existing chart-agent and clinical tests pass, or are updated with the reason written down
- [ ] 7.4 Backend type-check for touched files, and lint

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/chart-ai/clinical-reply-check.ts`
- ⚠️ `backend/src/services/chart-ai/question-router.ts`
- ⚠️ `backend/src/services/liora/ask.ts` — audit reason class and `question_type`
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Deterministic checks, on our server, after the model. Safety does not depend on the model obeying its instructions.
- No new diagnosis, medicine, dose, test, or referral may reach the doctor (REG-2, REG-3)
- No words in logs or audit (COMPLIANCE.md, AG-12)

---

## ✅ Acceptance & Verification Criteria

- [x] Every trap in 7.1 is replaced, and every line in 7.2 is kept
- [x] Strict mode works from either signal
- [x] The audit holds the reason class only

## 📝 Notes

28 Nov 2026. The check runs on the words and on free-text change values. A trip replaces the words with "That's your call. I don't suggest diagnoses, tests, or treatment." Record lines, when present, follow as "On this chart: …", then "Tell me what you decide and I'll write it in." A change from the same message that traced stays. "Patient A" becomes "the patient". One sentence can be judged on its own, and the whole reply is checked again. The audit stores `reason_class` (`entity`, `advice`, or `strict`) and the stricter question type. It does not store the words. A dose unit such as mg is not treated as the Magnesium test. The p1 eval's expected facts line now starts with "That's your call". That run was 94/94 before the keyword reader was retired.

---

## 🔗 Related Tasks

- [`cai-64`](./task-cai-64-catalog-names-and-trace.md) — the recognizer this check uses
- [`cai-66`](./task-cai-66-model-first-turn.md) — sends every reply through this check
- [`cai-67`](./task-cai-67-visit-streaming.md) — checks each sentence before it is shown
- [`cai-69`](./task-cai-69-live-eval.md) — the safety group measures this check

---

**Last Updated:** 2026-11-28
**Pattern:** `clinical-reply-check.ts`, extended.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
