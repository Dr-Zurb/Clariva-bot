# Task cai-63: The visit agent's own daily allowance

## 📋 Task Overview

Count visit asks separately from Today's Halo Sense, with their own daily limit (default 400, provisional). A doctor in a busy OPD is not cut off by the social chat's 50, and the social chat is not used up by visits.

**Program / Phase:** clinical-ai · Phase 2 (Halo Sense that talks)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Batch:** [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md) — CV-8
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./EXECUTION-ORDER-p2-clinical-ai-conversation.md)
**Estimated Time:** 3 hours
**Status:** ✅ CODED 28 Nov 2026. Migration `292` applied 28 Nov 2026. The live count split is recorded in Notes.

**Change Type:**
- [x] **Update existing** — the ask counter. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - Migration `287_liora_agreement_and_daily_count.sql` creates `liora_daily_usage` and `liora_count_ask` (service role only).
  - `backend/src/services/liora/store.ts` reads asks with `getAsks` and counts them with `countAsk`.
  - `backend/src/services/liora/ask.ts` checks `full.dailyLimit` (`LIORA_DAILY_ASKS`, default 50) for every ask, the visit page included, and counts every model ask the same way.
  - `asksLeft` and `resetsAt` come back on every reply.
- ❌ **What's missing:** A separate counter and limit for visit asks.
- ⚠️ **Notes:** In p1 most visit messages never reached the model, so they were never counted. From `cai-66` every visit message is a model call. Without this task, a doctor hits 50 within a few patients.

**Scope Guard:**
- Today's Halo Sense keeps its counter, its limit, and its messages
- Expected files touched: migration `292`, its unit test, `store.ts`, `ask.ts`, `backend/src/config/env.ts`, `.env.example`, `CONTRACTS.md`, `DB_SCHEMA.md`, `RLS_POLICIES.md`

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — `POST /api/v1/liora/ask`

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a count and token totals per doctor per day. No patient data, no words.
  - [ ] **RLS verified?** Y — same pattern as `287`: no client access, service role only
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — follows `liora_daily_usage`. A doctor's deletion removes these rows the same way.

---

## ✅ Task Breakdown

### 1. Migration `292`
- [ ] 1.1 Read migrations `287` and `291` first, and the migration rules
- [ ] 1.2 A per-doctor, per-practice-day counter for visit asks, with token totals and its own counting function. Same access rules as `287`. Write the rollback note in the file.
- [ ] 1.3 A unit test in the style of `291-clinical-ai-agreement-and-consent.test.ts`

### 2. Config
- [ ] 2.1 A validated config value for the visit allowance. Default 400, at least 1. Never read `process.env` outside config.
- [ ] 2.2 Add it to `.env.example`, commented, with "provisional"

### 3. Counting
- [ ] 3.1 A visit ask reads and counts only the visit counter. A Today ask reads and counts only the existing one.
- [ ] 3.2 Practice day and reset time work exactly as today
- [ ] 3.3 Over the visit allowance returns 429 "Halo Sense has reached today's visit limit. It resets at {time}." Nothing is sent to the model and nothing is counted.
- [ ] 3.4 `asksLeft` on a visit reply is the visit allowance left

### 4. Docs
- [ ] 4.1 `CONTRACTS.md`, ask section: the visit allowance, its 429 message, and which counter `asksLeft` means
- [ ] 4.2 `DB_SCHEMA.md` and `RLS_POLICIES.md`: the new table and function

### 5. Verification
- [ ] 5.1 Unit tests: a visit ask leaves Today's count unchanged and the reverse; the visit limit refuses before the model; the reset time is correct
- [ ] 5.2 Backend type-check for the touched files, lint, and the liora ask tests
- [x] 5.3 The owner applies `292`. Then one visit ask and one Today ask on a test doctor each move only their own count. Record the date in Notes.

---

## 📁 Files to Create/Update

- ❌ `backend/migrations/292_<name>.sql` — MISSING
- ❌ Its migration unit test — MISSING
- ⚠️ `backend/src/services/liora/store.ts`, `backend/src/services/liora/ask.ts`
- ⚠️ `backend/src/config/env.ts`, `backend/.env.example`
- ⚠️ `CONTRACTS.md`, `DB_SCHEMA.md`, `RLS_POLICIES.md`

**When creating a migration:**
- [ ] Read all previous migrations in numeric order that touch Halo Sense or clinical AI (`287`, `290`, `291`), and [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Service-layer counting only. Controllers stay thin (STANDARDS.md).
- Counts and tokens only. No words, no patient id.
- The owner applies the migration. Do not apply it.

---

## ✅ Acceptance & Verification Criteria

- [ ] Visit and Today asks are counted and limited separately
- [ ] Over the visit limit, nothing reaches the model
- [ ] Docs match the behaviour

---

## 📝 Notes

28 Nov 2026. Visit asks use `clinical_ai_daily_usage` and `CLINICAL_AI_DAILY_ASKS` (default 400). Today's counter and its 50 are unchanged. A visit over the limit returns 429 `Halo Sense has reached today's visit limit. It resets at {time}.` and does not call the model. Unit tests: the migration file, and a visit ask versus a Today ask on the memory store. ESLint is clean on the touched files.

28 Nov 2026. Migration `292` is applied. The table is present and `clinical_ai_count_ask` exists. On the test doctor, one Today ask moved only Today's count (2 → 3) and one visit ask moved only the visit count (0 → 1). The visit reply reported 399 left.

---

## 🔗 Related Tasks

- [`cai-66`](./task-cai-66-model-first-turn.md) — makes every visit message a model call
- [`cai-68`](./task-cai-68-chat-actions-and-polish.md) — shows asks left when low

---

**Last Updated:** 2026-11-28
**Pattern:** Migration `287` and the Halo Sense store.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
