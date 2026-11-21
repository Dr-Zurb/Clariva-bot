# Task soc-91: The timeline and the round fields

## 📋 Task Overview

Migration `286` adds a timeline of steps per card that survives the handoff, and three fields: the editor's rounds number, the round on a change row, and the cut on a line. Reads follow migration `282`. The server writes.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 6 hours
**Status:** ✅ **COMPLETED** 2026-11-18. Migration `286` is written. Apply it before `soc-92` is exercised against the database.

**Change Type:**
- [x] **Create new** — migration `286`

**Current State:**
- ✅ **What exists:** The editor read check and the live publication from `282`. The change rows, their cut number, and the 30-row cap from `285`. The editor checks from `281`.
- ❌ **What's missing:** Any record that survives the handoff. The editor's number. The round on a row. The cut on a line.
- ⚠️ **Notes:** Read `285` before numbering. If `286` is taken, stop. Do not rewrite `281`, `282`, `284`, or `285`.

**Scope Guard:**
- Expected files touched: the migration, its test, `DB_SCHEMA.md`, `RLS_POLICIES.md`
- No routes and no sheet
- No write policy
- The timeline holds no words, no names, and no file paths

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a new table and three columns. Steps, numbers, roles, times, a staff id. No PHI
- [ ] **RLS verified?** Y — a read policy reusing the `282` check. No write policy. Close review
- [ ] **Any PHI in logs?** No. No logs added
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — the timeline survives the end of a handoff and **Mark ready**. It goes with the card

---

## ✅ Task Breakdown

### 1. The timeline
- [ ] 1.1 One row per step: the card, the doctor, the editor login of that handoff, the handoff number on that card (1, then 2…), the step (`handed`, `cut`, `sent`, `doctor_file`, `ready`, `taken_back`), a number (the cut number on `cut`, the round number on `sent`, empty otherwise), the copied rounds number on `handed` (1–10 or empty), whether a cut was requested (on `cut` only), whether a round was extra (on `sent` only), who did it (`doctor` or `editor`), and when
- [ ] 1.2 The database refuses a second `sent` with the same round in one handoff, and a second `cut` with the same number on a card
- [ ] 1.3 Deleting the card deletes its steps. Nothing else does
- [ ] 1.4 Row-level security is on. One read policy: the doctor who owns the row, or the `282` editor check for that card
- [ ] 1.5 No insert, update, or delete policy
- [ ] 1.6 The table joins the live publication, the same way `282` added the lines

### 2. The fields
- [ ] 2.1 The staff row gains rounds included: empty, or a whole number from 1 to 10, and only on an editor
- [ ] 2.2 A change row gains its round: empty while it is a draft, and `0` for a row in the brief
- [ ] 2.3 A line gains the cut that was on the card when it was saved, empty when that cut is unknown
- [ ] 2.4 Replace the 30-per-card cap: at most 30 rows in one round, drafts counted together, and at most 150 on a card

### 3. Cards already handed
- [ ] 3.1 Each Making card that is already handed when `286` runs gets a `handed` step (handoff 1, no number copied) and, when it has a file, a `cut` step for Cut 1. The header says these are the cards already in use
- [ ] 3.2 Folded rows take their cut number as their round. Current rows stay drafts

### 4. Header and docs
- [ ] 4.1 The migration header states the purpose, the hard rules, and the rollback, as `282` does. The rollback is a document only
- [ ] 4.2 `DB_SCHEMA.md` — the table, the steps, the uniqueness, that it survives **Mark ready**, and that it holds no words. The three columns and the new caps
- [ ] 4.3 `RLS_POLICIES.md` — the read policy, and that there is no write policy

### 5. Verification
- [ ] 5.1 A migration test reads `286`: the table, the step values, both uniqueness rules, the read policy naming the `282` check, no write policy, the publication, the three columns, both caps, and the seed for cards already handed

---

## 📁 Files to Create/Update

- ❌ `backend/migrations/286_social_card_rounds.sql`
- ❌ `backend/tests/unit/migrations/social-card-rounds-migration.test.ts`
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md`
- ⚠️ `docs/Reference/engineering/compliance/RLS_POLICIES.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-31, CH-35, CH-38, CH-40, CH-41, and CH-42.
- Follow `282` for the read rule and the publication. Follow `285` for a table the service role writes.
- Do not invent a second editor check.

---

## ✅ Acceptance & Verification Criteria

- [ ] A client cannot insert, update, or delete a step
- [ ] The doctor and the handed editor can read the steps. Another doctor cannot
- [ ] No column of the timeline can hold free text

---

## 🔗 Related Tasks

- [`task-soc-92-round-steps.md`](./task-soc-92-round-steps.md) — the only way a step is written

---

**Last Updated:** 2026-11-18
**Pattern:** Migration `282` for the read rule and the publication. Migration `285` for caps and a table the service role writes.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
