# Task soc-77: Change signals on the card

## 📋 Task Overview

The server writes a small signal when a handed card’s file changes, its script or caption is saved, its handoff changes, or it changes stage. The signal says what kind of change and when. It holds no words and no path. The doctor and the editor it was written for can read it, live. Signals older than a day are deleted.

**Program / Phase:** social-assist · Phase 23 (the card stays in step, optional)
**Batch:** [`plan-p23-social-assist-card-in-step-batch.md`](../plan-p23-social-assist-card-in-step-batch.md)
**Execution order:** [`EXECUTION-ORDER-p23-social-assist-card-in-step.md`](./EXECUTION-ORDER-p23-social-assist-card-in-step.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-13. A handed change writes one signal with a kind and a time. Ending the handoff still names the editor who had it. A failed signal write leaves the change saved. Signals older than a day are deleted by the nudge job. Migration `284` is applied. Gate `soc-80` is not walked.

**Change Type:**
- [x] **Create new** — migration `284`
- [x] **Update existing** — the service functions that change the card, and the nudge job

**Current State:**
- ✅ **What exists:** The file changes in `attachSocialCardFile` and `attachEditorCardFile`. The words change in `updateSocialCard` and `saveEditorCard`. The handoff and the stage change in `updateSocialCard`. The nudge job from `soc-74` runs every 5 minutes.
- ❌ **What's missing:** Any live signal that the card changed.
- ⚠️ **Notes:** After the handoff ends, the `282` function says no for that editor. So the signal row records the editor login it is for when it is written, and the read policy matches that login. Close review this rule.

**Scope Guard:**
- Expected files touched: `backend/migrations/284_…sql`, a migration test, `social-card-service.ts`, the nudge service from `soc-74`, their tests, `DB_SCHEMA.md`, `RLS_POLICIES.md`
- No words, no path, and no title on the signal
- Do not publish `social_cards`
- No write policy

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a new table of change signals. No words, no path
- [x] **RLS verified?** Y — a read policy for the doctor and the editor login written on the row. No write policy. Close review
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — signals are deleted after a day, and with the card

---

## ✅ Task Breakdown

### 1. The table
- [ ] 1.1 Migration `284` adds `social_card_pings`: the card, the doctor, the editor login it is for (or empty), the kind (`file`, `words`, `handoff`, `stage`), and when
- [ ] 1.2 Deleting the card deletes its signals
- [ ] 1.3 Row-level security is on. One read policy: the doctor who owns the row, or the editor login written on the row
- [ ] 1.4 No insert, update, or delete policy
- [ ] 1.5 The table joins the live publication
- [ ] 1.6 The rollback is written in the header

### 2. Writing
- [ ] 2.1 A signal is written after a successful file change, words save, handoff change, or stage change on a card that is or was handed to an editor login
- [ ] 2.2 The editor login written on the row is the one the card was handed to at that moment. For a handoff that just ended, it is the editor who had it
- [ ] 2.3 A failed signal write does not fail the change. It is logged with the card id only

### 3. Clearing
- [ ] 3.1 The nudge job from `soc-74` also deletes signals older than a day
- [ ] 3.2 Do not add a new loop for this

### 4. Docs
- [ ] 4.1 `DB_SCHEMA.md` — the table, and that it holds no words
- [ ] 4.2 `RLS_POLICIES.md` — the read rule and why it does not use the `282` function

### 5. Verification
- [ ] 5.1 A migration test reads `284`: the table, the read policy, no write policy, the publication
- [ ] 5.2 A service test: each kind of change writes one signal
- [ ] 5.3 A service test: ending the handoff writes a signal for the editor who had it
- [ ] 5.4 A service test: a failed signal write still saves the change
- [ ] 5.5 A job test: signals older than a day are deleted

---

## 📁 Files to Create/Update

- ❌ `backend/migrations/284_social_card_pings.sql`
- ❌ `backend/tests/unit/migrations/social-card-pings-migration.test.ts`
- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/src/services/social-card-nudge-service.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts` and the nudge service test
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md`
- ⚠️ `docs/Reference/engineering/compliance/RLS_POLICIES.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-28.
- The signal is a wake. The sheet asks the server for the card (CH-9).
- Writes stay on the service role.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each change on a handed card writes one signal with no words
- [ ] The editor whose handoff ended still gets that signal
- [ ] Nobody else can read it

---

## 🔗 Related Tasks

- [`task-soc-78-sheets-follow.md`](./task-soc-78-sheets-follow.md) — the sheets that use it
- [`task-soc-74-one-email.md`](../../p22-thread-alerts/Tasks/task-soc-74-one-email.md) — the job that clears old signals

---

**Last Updated:** 2026-11-13
**Pattern:** Migration `282` for the publication, with a read rule written on the row
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
