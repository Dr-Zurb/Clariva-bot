# Task lio-47: The coach can answer with titles

## 📋 Task Overview

On the Social board, let the coach decide when a title list is the answer, instead of a phrase rule deciding before she sees the question. Her list is the same `titles` reply the panel already shows, and it follows the same title rules as the route.

**Program / Phase:** liora · Phase 10 (smart ideas)
**Product plan:** [`v3.md`](../../../../../../Product%20plans/liora/v3.md) — CX-6
**Batch:** [`plan-p10-liora-smart-ideas-batch.md`](../plan-p10-liora-smart-ideas-batch.md) — SI-1, SI-2, SI-3, SI-7
**Execution order:** [`EXECUTION-ORDER-p10-liora-smart-ideas.md`](./EXECUTION-ORDER-p10-liora-smart-ideas.md)
**Estimated Time:** 4 hours
**Status:** Coded 25 Nov 2026. A named count stays on the title skill. Every other Social question goes to the coach, who can return a title list.

**Change Type:**
- [x] **Update existing** — routing on the Social board, the coach, and the title rules. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `answer.ts` sends a Social board question to `suggestIdeaTitles` when `questionWantsIdeaTitles` matches and the steer is not clinical. Otherwise `askHaloSense` picks the coach (`skills/coach.ts`, reply kinds `text` and `link`, data classes app, profile, board, notes). `idea-titles.ts` and `skills/idea-titles.ts` hold the title prompt, the count rules (`IDEA_TITLE_COUNT_MAX` 20, quick max 5), the clinical check, and the de-duplication against Ideas. The panel renders `kind: "titles"` with **Add to Ideas**.
- ❌ **What's missing:** The coach returning titles, one shared set of title checks, and routing that lets her choose.
- ⚠️ **Notes:** The coach returns the list herself. `readIdeaTitles` is the one check, so a repeat, a short list, and a count past 20 are handled in one place. One model call is one ask, so nothing has to be un-counted. A question that names a count stays on the title skill, so 10 stays 10 and 30 comes back as 20 with the capped line. "i m out of ideas suggest something" does not name a count, so the coach decides.

**Scope Guard:**
- Expected files touched: `answer.ts`, `skills/coach.ts`, `skills/idea-titles.ts`, `idea-titles.ts`, `rules.ts` if a reply kind is added for the coach, tests, the eval cases, `CONTRACTS.md`
- `POST /liora/idea-titles` and the quick control are unchanged
- The core never names the coach (`rules.ts` stays skill-agnostic)

**Reference Documentation:**
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — Halo Sense
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — AI Safety & Governance
- [Plan p4](../../p4-chat-ideas/plan-p4-liora-chat-ideas-batch.md) — CH-2…CH-5

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — the same classes the coach reads today
- [ ] **RLS verified?** Y — doctor only, unchanged
- [ ] **Any PHI in logs?** No. No title or question in logs or audit
- [ ] **External API or AI call?** Y — counted once per ask
  - [ ] **Consent + redaction confirmed?** Y — the agreement, the mask, and redaction, as now
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Routing
- [ ] 1.1 On the Social board, a question about ideas reaches the coach, not a phrase rule. The clinical check still runs first
- [ ] 1.2 Decide whether the phrase rule stays as a fast path for explicit counts. Write the choice

### 2. The coach's list
- [ ] 2.1 The coach can answer with a short line and a title list, or with one question when that helps more
- [ ] 2.2 The list passes the same checks as the route: count cap, clinical steer, no title already in Ideas

### 3. Counting and audit
- [ ] 3.1 One ask counted, however many model calls it takes
- [ ] 3.2 The audit records the skill and data classes, never a title

### 4. Records and tests
- [ ] 4.1 `CONTRACTS.md` says the coach may return `titles`
- [ ] 4.2 "i m out of ideas suggest something" returns titles or one question, not app help
- [ ] 4.3 "Give me 10 ideas" returns 10. "Give me 30" returns 20 with the capped line
- [ ] 4.4 The quick control route tests pass unchanged

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/answer.ts`, `skills/coach.ts`, `skills/idea-titles.ts`, `idea-titles.ts`
- ⚠️ `backend/src/services/liora/rules.ts` if needed
- ⚠️ Tests, eval cases, `CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One skill file and one registry line per skill. Shared title checks live in one module.
- Zod in the controller. Business rules in services.

---

## ✅ Acceptance & Verification Criteria

- [x] The coach chooses when to list, and every list follows the title rules

---

## 🔗 Related Tasks

- [`task-lio-19-chat-title-list.md`](../../p4-chat-ideas/Tasks/task-lio-19-chat-title-list.md) — the route this shares rules with
- [`task-lio-48-more-continues.md`](./task-lio-48-more-continues.md)

---

**Last Updated:** 2026-11-25
**Pattern:** `skills/coach.ts` and `skills/idea-titles.ts`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
