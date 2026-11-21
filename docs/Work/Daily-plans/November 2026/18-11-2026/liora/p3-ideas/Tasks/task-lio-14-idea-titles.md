# Task lio-14: Idea titles

## 📋 Task Overview

A doctor route returns a list of idea titles. It uses the Halo Sense model that already exists. It does not create a card.

**Program / Phase:** liora · Phase 3 (ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p3-liora-ideas-batch.md`](../plan-p3-liora-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p3-liora-ideas.md`](./EXECUTION-ORDER-p3-liora-ideas.md)
**Estimated Time:** 3 hours
**Status:** ✅ **CODED** 20 Nov 2026. Unit tests passed. The live walk is `lio-17`.

**Change Type:**
- [x] **Update existing** — one doctor route and one skill. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** The ask route, the agreement, the daily limit, redaction, and the audit (`lio-04`). The profile provider (`lio-11`). The OpenAI client and `OPENAI_LIORA_MODEL` in `backend/src/config/openai.ts`.
- ❌ **What's missing:** A way to ask for a counted list of titles.
- ⚠️ **Notes:** Same account and same model as the panel. No new provider and no new key.

**Scope Guard:**
- Expected files touched: the Liora route, its controller, one skill file, the skill list, tests, and `CONTRACTS.md`
- The route does not create, edit, or delete a social card
- App help is not changed

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — titles already in Ideas, an optional steer line, and the profile when it can be read
- [ ] **RLS verified?** Y — doctor only, same refusal as the other Liora routes
- [ ] **Any PHI in logs?** No. Titles, the steer, and profile values are never logged
- [ ] **External API or AI call?** Y — one model call per request
  - [ ] **Consent + redaction confirmed?** Y — the `lio-04` agreement, the switch, and `redactPhiForAI`
- [ ] **Retention / deletion impact?** N — the route stores nothing

---

## ✅ Task Breakdown

### 1. The request
- [ ] 1.1 The doctor sends a count from 1 to 5, an optional short steer line, and a bounded list of titles already in Ideas
- [ ] 1.2 Notes, files, patients, and visit counts are not accepted
- [ ] 1.3 Doctor only. The server switch applies. No agreement, or an older wording, is refused. Over the daily limit, nothing is sent to the model

### 2. The reply
- [ ] 2.1 The reply is that many titles, and nothing else
- [ ] 2.2 The profile is included only for this skill. A failed profile read still returns titles, and the audit does not list the profile class
- [ ] 2.3 She does not repeat a title that was sent in. She keeps the claims the doctor will not make
- [ ] 2.4 The call counts as one ask. The audit records the skill and the classes handed over, never the titles or the steer

### 3. Contract and tests
- [ ] 3.1 `CONTRACTS.md` names the route and the shape
- [ ] 3.2 A test covers the count, a missing profile, and an audit row with no title in it
- [ ] 3.3 Staff and editor logins are refused

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/routes/api/v1/liora.ts`
- ⚠️ `backend/src/controllers/liora-controller.ts`
- ⚠️ `backend/src/services/liora/` — one skill and the skill list
- ⚠️ Tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Zod in the controller. The service holds the logic. Canonical response helpers (STANDARDS).
- Same OpenAI client and Halo Sense model as `lio-04`. Do not call the chart or reply model.
- Fail closed on the switch, the agreement, and the daily limit. A failed profile read omits that class and continues.

---

## ✅ Acceptance & Verification Criteria

- [x] One request returns the asked count of titles and creates no card
- [x] No title or steer appears in a log or an audit row

---

## 🔗 Related Tasks

- [`task-lio-15-ideas-column.md`](./task-lio-15-ideas-column.md) — turns the titles into cards
- [`task-lio-11-profile-provider.md`](../../p2-profile/Tasks/task-lio-11-profile-provider.md) — the profile this skill may read

---

**Last Updated:** 2026-11-20
**Pattern:** The ask route from `lio-04`. The profile provider from `lio-11`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
