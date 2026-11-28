# Task cai-62: A friendlier reply to small talk

## 📋 Task Overview

"hey", "thanks", and "ok" get a short, friendly line that shows what to type, instead of the same flat sentence every time. The server still answers these itself, without calling the model.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record) · visit chat rework, planned 28 Nov 2026
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — REG-6
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-6, AG-13
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 1 hour
**Status:** ✅ CODED 28 Nov 2026. Eval 94 of 94. Live "hey" and "thanks" matched the new lines.

**Change Type:**
- [x] **Update existing** — the chart skill's local reply. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `backend/src/services/liora/skills/chart-agent.ts` returns "Tell me what to write on this visit." for a message with nothing to document and no other route. It does this locally, with no model call. `backend/scripts/chart-agent-eval.ts` has four `empty-*` cases ("thanks", "ok", "hello", "done") that expect the reply to contain "Tell me what to write".
- ❌ **What's missing:** A greeting and a thank-you get the same flat line. In the 28 Nov screenshot, "hey" and "bruh" got identical replies.
- ⚠️ **Notes:** The pass mark is 94 of 94 (owner, 28 Nov 2026). This task must not add, remove, or change an eval case. Every new line keeps the words "Tell me what to write", so the `empty-*` cases still pass as written.

**Scope Guard:**
- Local replies only. No change to routing, the model prompt, trace-back, or the facts-only reply.
- Expected files touched: `chart-agent.ts` and its unit test. ≤ 2 files.

**Reference Documentation:**
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)
- [CODING_WORKFLOW.md](../../../../../../../Reference/engineering/development/CODING_WORKFLOW.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **Any PHI in logs?** No. The words of the message are not logged (router rule, `cai-05`).
- [x] **External API or AI call?** N — these replies never reach the model
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Lines
- [x] 1.1 A greeting (hi, hey, hello, good morning, and the like) gets: "Hi. Tell me what to write on this visit, like a complaint, a medicine, or a follow-up."
- [x] 1.2 A thank-you or a done (thanks, ok, done, and the like) gets: "Anytime. Tell me what to write next."
- [x] 1.3 Anything else that reaches this line keeps "Tell me what to write on this visit."
- [x] 1.4 No line claims a clinical ability (REG-6)

### 2. Verification
- [x] 2.1 Unit test: greeting, thank-you, and other each get their line, with no model call
- [x] 2.2 `npm run chart:eval` meets 94 of 94, with the case set unchanged. Record the date and result in Notes.
- [x] 2.3 Backend type-check and the chart-agent tests

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/skills/chart-agent.ts`
- ⚠️ `backend/tests/unit/services/chart-agent.test.ts`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Matching is on the server, before any model call, as now
- No message words in logs (COMPLIANCE.md)

---

## ✅ Acceptance & Verification Criteria

- [x] "hey" and "thanks" each get their own friendly line
- [x] The chart eval still meets 94 of 94, with no case changed

---

## 📝 Notes

28 Nov 2026. `npm run chart:eval`: 94 cases, 0 missed. The case set was not changed. Chart-agent unit tests: 9 passed. ESLint on `chart-agent.ts` is clean. On Test Dummy, "hey" returned "Hi. Tell me what to write on this visit, like a complaint, a medicine, or a follow-up." "thanks" returned "Anytime. Tell me what to write next." Whole-backend `tsc` still reports the pre-existing errors in the numbered duplicate files. That run was not treated as a gate for this file.

---

## 🔗 Related Tasks

- `cai-05` — the router that decides what reaches this line
- `cai-56` — the eval and its pass mark

---

**Last Updated:** 2026-11-28
**Pattern:** The existing local lines in `chart-agent.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
