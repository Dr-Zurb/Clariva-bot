# Task soc-85: The rows

## 📋 Task Overview

A handed card can store the agreed changes. Each row is one line, who added it, an optional pointer to a message, and an optional tick. Folded rows remember which cut they belonged to. Only the doctor and the handed editor can read them. The service role writes them.

**Program / Phase:** social-assist · Phase 25 (the change list)
**Batch:** [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md)
**Execution order:** [`EXECUTION-ORDER-p25-social-assist-changes.md`](./EXECUTION-ORDER-p25-social-assist-changes.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-17. Migration `285` stores the rows. Apply it before the gate.

**Change Type:**
- [x] **Create new** — migration `285`

**Current State:**
- ✅ **What exists:** `social_card_turns` and its read policy from `282`. `editor_can_read_social_card_turn(card_id)` is true for the active editor this Making card is handed to, when that login can cut. Migration `284` is the latest. Clearing the review lines already deletes the card’s turns.
- ❌ **What's missing:** Any stored change list.
- ⚠️ **Notes:** Read `284` before numbering. If `285` is taken, stop. Do not rewrite `282` or `284`.

**Scope Guard:**
- Expected files touched: the migration, its test, `DB_SCHEMA.md`, `RLS_POLICIES.md`
- No routes and no sheet in this task
- No write policy
- Do not log row text. The table holds words the two people typed

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a new table. The text is the agreed change. No names, no phones
- [x] **RLS verified?** Y — a read policy that reuses the `282` function. No write policy. Close review
- [x] **Any PHI in logs?** No. This task adds no logs
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — rows go when the card is deleted. Clearing them with the review lines is `soc-86`

---

## ✅ Task Breakdown

### 1. The table
- [ ] 1.1 Migration `285` adds one row per agreed change: the card, the doctor, the text (1–200 characters, one line), who added it (`doctor` or `editor`), an optional turn on that card, that turn’s time and end when present, an optional frame index `0`–`5`, who ticked it and when (both empty, or both set), the cut number it was folded under (empty while current), and when it was added
- [ ] 1.2 At most 30 rows on a card. The database enforces the cap
- [ ] 1.3 Deleting the card deletes its rows
- [ ] 1.4 A turn pointer, when set, is a turn on the same card. Deleting that turn leaves the row and clears the pointer
- [ ] 1.5 Row-level security is on. One read policy: the doctor who owns the row, or `editor_can_read_social_card_turn(card_id)`
- [ ] 1.6 No insert, update, or delete policy
- [ ] 1.7 The table joins the live publication, the same way `282` added the lines
- [ ] 1.8 The rollback is written in the header, as `282` does

### 2. Docs
- [ ] 2.1 `DB_SCHEMA.md` — the table, the cap, the tick, the cut number, and that writes stay off the client
- [ ] 2.2 `RLS_POLICIES.md` — the read policy, and that there is no write policy

### 3. Verification
- [ ] 3.1 A migration test reads `285`: the table, the cap, the read policy naming the `282` function, no write policy, and the publication

---

## 📁 Files to Create/Update

- ❌ `backend/migrations/285_social_card_changes.sql`
- ❌ `backend/tests/unit/migrations/social-card-changes-migration.test.ts`
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md`
- ⚠️ `docs/Reference/engineering/compliance/RLS_POLICIES.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-24, CH-25, CH-26, CH-27, and CH-29.
- Follow `282` for the publication and the read rule. Do not invent a second editor check.
- The cut number is empty on a current row. This task does not fold anything.

---

## ✅ Acceptance & Verification Criteria

- [ ] A client cannot insert, update, or delete a row
- [ ] The doctor and the handed editor can read the rows
- [ ] Another doctor’s rows are not readable

---

## 🔗 Related Tasks

- [`task-soc-86-change-routes.md`](./task-soc-86-change-routes.md) — the only way to write a row

---

**Last Updated:** 2026-11-17
**Pattern:** Migration `282` for the read rule and the publication. Migration `283` for a table the service role writes.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
