# Task soc-69: Read times on the card

## 📋 Task Overview

Each side of a handed card has one read time. Only the server writes it. It only moves forward and never past the newest line. The doctor and the handed editor can read both rows, live. Both turn lists return both read times. Clearing a card’s lines clears its read rows too.

**Program / Phase:** social-assist · Phase 21 (seen and unread)
**Batch:** [`plan-p21-social-assist-thread-seen-batch.md`](../plan-p21-social-assist-thread-seen-batch.md)
**Execution order:** [`EXECUTION-ORDER-p21-social-assist-thread-seen.md`](./EXECUTION-ORDER-p21-social-assist-thread-seen.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-12. Migration `283` adds one read time per side. The server writes it, forward only, never past the newest line. Both turn lists return `reads`. Clearing the lines clears the rows. Migration `283` is applied.

**Change Type:**
- [x] **Create new** — migration `283`, two write routes
- [x] **Update existing** — both turn lists, `clearSocialCardTurns`

**Current State:**
- ✅ **What exists:** `social_card_turns` and its read policy from `282`. `editor_can_read_social_card_turn(card_id)` returns true for the active editor this Making card is handed to, when that login can cut. `clearSocialCardTurns` deletes a card’s lines and frames. Both turn lists return `{ turns }`.
- ❌ **What's missing:** Any read state. The routes to move it. The read times in the list.
- ⚠️ **Notes:** Migration `282` must be applied first. Take `283`. `notified_at` is in this table for phase 22 (`soc-74`). This task does not use it.

**Scope Guard:**
- Expected files touched: `backend/migrations/283_…sql`, a migration test, `social-card-service.ts`, both card controllers and route files, their tests, `CONTRACTS.md`, `DB_SCHEMA.md`, `RLS_POLICIES.md`
- No write policy on the new table
- Do not change `social_card_turns`
- Do not rewrite `282`
- If the read rule needs anything beyond the `282` function, stop and raise it

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [RLS_POLICIES.md](../../../../../../../Reference/engineering/compliance/RLS_POLICIES.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a new table of read times. No words, no names
- [x] **RLS verified?** Y — a read policy that reuses the `282` function. No write policy. Close review
- [x] **Any PHI in logs?** No. Do not log the message or the name
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — rows go when the card is deleted, and when its lines are cleared

---

## ✅ Task Breakdown

### 1. The table
- [ ] 1.1 Migration `283` adds `social_card_reads`: the card, the doctor, the reader (`doctor` or `editor`), the read time, `notified_at` (empty until phase 22), and when it last changed. One row per card per reader
- [ ] 1.2 Deleting the card deletes its rows
- [ ] 1.3 Row-level security is on. One read policy: the doctor who owns the row, or `editor_can_read_social_card_turn(card_id)`
- [ ] 1.4 No insert, update, or delete policy
- [ ] 1.5 The table joins the live publication, the same way `282` added the lines
- [ ] 1.6 The rollback is written in the header, as `282` does

### 2. The routes
- [ ] 2.1 `POST /api/v1/social/cards/:id/read` and `POST /api/v1/editor/cards/:id/read` take `{ at }`, the time of the newest line the person has on screen. Zod in the controller
- [ ] 2.2 The doctor’s route needs the card handed over and in Making. The editor’s route needs the card handed to them and the Cut check. The same checks as the turn lists
- [ ] 2.3 The server stores the earlier of `at` and the newest line on the card
- [ ] 2.4 A time earlier than the stored one changes nothing
- [ ] 2.5 The route that receives the call sets the reader. The body cannot pick it

### 3. The lists and clearing
- [ ] 3.1 Both turn lists also return `reads: { doctor, editor }`, each a time or null
- [ ] 3.2 `clearSocialCardTurns` deletes the card’s read rows too

### 4. Docs
- [ ] 4.1 `DB_SCHEMA.md` — the table, the key, the rule, and that it holds no words
- [ ] 4.2 `RLS_POLICIES.md` — the read policy, and that writes stay on the service role
- [ ] 4.3 `CONTRACTS.md` — both routes, and `reads` on both lists

### 5. Verification
- [ ] 5.1 A migration test reads `283`: the table, the read policy naming the `282` function, no write policy, and the publication
- [ ] 5.2 A service test: forward only, clamped to the newest line
- [ ] 5.3 A service test: another editor’s card is refused, and a card not handed over is refused
- [ ] 5.4 A controller test refuses a bad `at`, and ignores a reader in the body
- [ ] 5.5 A service test: clearing the lines clears the read rows

---

## 📁 Files to Create/Update

- ❌ `backend/migrations/283_social_card_reads.sql`
- ❌ `backend/tests/unit/migrations/social-card-reads-migration.test.ts`
- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/src/controllers/social-card-controller.ts` and `backend/src/controllers/editor-card-controller.ts`
- ⚠️ `backend/src/routes/api/v1/social-cards.ts` and `backend/src/routes/api/v1/editor-cards.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts` and the controller tests
- ⚠️ `docs/Reference/engineering/architecture/DB_SCHEMA.md`
- ⚠️ `docs/Reference/engineering/compliance/RLS_POLICIES.md`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-18 and CH-19.
- The editor’s route mounts like the other editor routes: `allowEditorSession`, `authenticateToken`, `resolveEditorSeat`.
- Use `asyncHandler` and typed errors. No try-catch in the controllers.
- Log the card id and the correlation id only.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each side’s read time moves forward only, and only through the server
- [ ] Only the doctor and the handed editor can read the rows
- [ ] The rows go with the lines

---

## 🔗 Related Tasks

- [`task-soc-70-seen.md`](./task-soc-70-seen.md) — the sheet that moves it
- [`task-soc-71-unread-counts.md`](./task-soc-71-unread-counts.md) — the counts it drives
- [Phase 22](../../p22-thread-alerts/) — the email that reads `notified_at`

---

**Last Updated:** 2026-11-12
**Pattern:** Migration `282` for the read rule and the publication
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
