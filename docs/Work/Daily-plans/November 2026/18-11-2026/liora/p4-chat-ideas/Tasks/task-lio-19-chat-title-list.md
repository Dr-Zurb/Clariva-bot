# Task lio-19: A longer title list

## 📋 Task Overview

The title route can return as many titles as a chat asks for, up to 20. It still does not create a card. The quick control keeps sending 1 to 5.

**Program / Phase:** liora · Phase 4 (chat ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p4-liora-chat-ideas-batch.md`](../plan-p4-liora-chat-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p4-liora-chat-ideas.md`](./EXECUTION-ORDER-p4-liora-chat-ideas.md)
**Estimated Time:** 3 hours
**Status:** ✅ **CODED** 21 Nov 2026. List tests passed. The live walk is `lio-21`.

**Change Type:**
- [x] **Update existing** — the title route. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** A doctor route that takes a count from 1 to 5, an optional topic line, and titles already in Ideas (`lio-14`).
- ❌ **What's missing:** A count up to 20, and the recent lines of the chat so she can follow "these 10."
- ⚠️ **Notes:** Same model as the panel. One list is one ask.

**Scope Guard:**
- Expected files touched: the title route, its controller, the title skill, tests, and `CONTRACTS.md`
- The route does not create, edit, or delete a social card
- App help's instructions are not changed

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — titles already in Ideas, an optional topic, recent chat lines, and the profile when it can be read
- [x] **RLS verified?** Y — doctor only, same refusal as the other Liora routes
- [x] **Any PHI in logs?** No. Titles, the topic, and chat lines are never logged
- [x] **External API or AI call?** Y — one model call per list
  - [x] **Consent + redaction confirmed?** Y — the existing agreement, the switch, and redaction before the model
- [x] **Retention / deletion impact?** N — the route stores nothing

---

## ✅ Task Breakdown

### 1. The request
- [x] 1.1 A count may be from 1 to 20. The quick control still only sends 1 to 5
- [x] 1.2 Recent chat lines may be sent, using the same bound as an ask. Notes, files, patients, and visit counts are not accepted
- [x] 1.3 When the doctor names a count in the question, that count is the one she aims for. More than 20 comes back as 20
- [x] 1.4 Doctor only. The switch, the agreement, and the daily limit apply as they do on the title route today

### 2. The reply
- [x] 2.1 The reply is the titles, and nothing else. She does not repeat a title already in Ideas
- [x] 2.2 A failed profile read still returns titles, and the audit omits that class
- [x] 2.3 The call counts as one ask. The audit records the skill and the classes, never a title, the topic, or a chat line

### 3. Contract and tests
- [x] 3.1 `CONTRACTS.md` names the new ceiling and the chat lines
- [x] 3.2 A test covers a list longer than 5, a request past 20, a missing profile, and an audit row with no title in it
- [x] 3.3 Staff and editor logins stay refused

---

## 📁 Files to Create/Update

- ⚠️ The Liora title route and its controller
- ⚠️ The title skill
- ⚠️ Tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Zod in the controller. The service holds the count and the profile rule.
- Same OpenAI client and Halo Sense model. Do not call the chart or reply model.
- Do not edit `rules.ts` to name this skill. Do not put this skill on the chat list in a way that takes the Social board away from app help.

---

## ✅ Acceptance & Verification Criteria

- [x] One request can return 10 titles and creates no card
- [x] No title or chat line appears in a log or an audit row

---

## 🔗 Related Tasks

- [`task-lio-14-idea-titles.md`](../../p3-ideas/Tasks/task-lio-14-idea-titles.md) — the route this extends
- [`task-lio-20-add-from-chat.md`](./task-lio-20-add-from-chat.md) — shows the list and adds the cards

---

**Last Updated:** 2026-11-21
**Pattern:** The title route from `lio-14`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
