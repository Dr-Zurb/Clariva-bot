# Task soc-86: The routes

## 📋 Task Overview

The doctor and the handed editor can list the changes, add one, reword or remove their own, and tick any current row. The server decides who added it and who ticked it. A row taken from a message copies that message’s time and frame. The list clears with the review lines.

**Program / Phase:** social-assist · Phase 25 (the change list)
**Batch:** [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md)
**Execution order:** [`EXECUTION-ORDER-p25-social-assist-changes.md`](./EXECUTION-ORDER-p25-social-assist-changes.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-17. Both sides list, add, reword, tick, and remove. The words are not logged.

**Change Type:**
- [x] **Create new** — the change routes
- [x] **Update existing** — clearing the review lines also clears the rows

**Current State:**
- ✅ **What exists:** `soc-85` when this task starts. `addEditorCardTurn` requires the card handed to that login and the Cut check. The doctor’s turn route requires Making and `with_editor`. `clearSocialCardTurns` deletes the lines.
- ❌ **What's missing:** Any route for the list.
- ⚠️ **Notes:** Do not fold rows here. That is `soc-89`. Do not draw the sheet.

**Scope Guard:**
- Expected files touched: `social-card-service.ts`, both card controllers, both route files, their tests, `CONTRACTS.md`
- The body cannot name `doctor` or `editor` as the author or the ticker
- A folded row is refused for reword, remove, and tick
- Do not log the text

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the rows from `soc-85`
- [x] **RLS verified?** Y — no new policy. Writes stay on the service role
- [x] **Any PHI in logs?** No. Log the card id and the correlation id only
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** Y — clearing the review lines clears the rows

---

## ✅ Task Breakdown

### 1. The list
- [ ] 1.1 `GET /api/v1/social/cards/:id/changes` and `GET /api/v1/editor/cards/:id/changes` return `{ changes }`
- [ ] 1.2 Each item is `{ id, text, by, turnId, atMs, endMs, stillIndex, doneBy, doneAt, cut, createdAt }`. `by` and `doneBy` are `doctor` or `editor`. `cut` is null while the row is current
- [ ] 1.3 Current rows come first, oldest first. Folded rows follow, grouped by cut, oldest cut first
- [ ] 1.4 The doctor’s route needs Making and `with_editor`. The editor’s route uses the same gate as `addEditorCardTurn`

### 2. Add
- [ ] 2.1 `POST` on those paths takes `{ text, turnId? }`. Zod in the controller. `text` is 1–200 characters and one line
- [ ] 2.2 The route that receives the call sets `by`. A `by` in the body is refused
- [ ] 2.3 When `turnId` is set, it must be a line on this card. The server copies that line’s time, end, and frame index when the line has one frame. The client cannot send the time
- [ ] 2.4 A 31st row is refused
- [ ] 2.5 The response is `{ change }`

### 3. Reword, tick, remove
- [ ] 3.1 `PATCH /api/v1/social/cards/:id/changes/:changeId` and the editor twin take `{ text? }` or `{ done? }`, not both
- [ ] 3.2 `text` rewords the row. Only the person who added it, and only while `cut` is null
- [ ] 3.3 `done: true` sets `doneBy` from the route and `doneAt` to now. `done: false` clears both. Either side, and only while `cut` is null
- [ ] 3.4 `DELETE` on those paths removes the row. Only the person who added it, and only while `cut` is null
- [ ] 3.5 A row on another card, or a card that is not handed, is refused

### 4. Clearing
- [ ] 4.1 `clearSocialCardTurns` deletes the card’s change rows too

### 5. Docs and verification
- [ ] 5.1 `CONTRACTS.md` — both lists, add, patch, delete, the cap, and that the words are not logged
- [ ] 5.2 A service test: the editor can add, the doctor can tick, and the editor cannot reword the doctor’s row
- [ ] 5.3 A service test: a folded row cannot be ticked or removed
- [ ] 5.4 A service test: a 31st row is refused, and a `by` in the body is refused
- [ ] 5.5 A service test: clearing the lines clears the rows
- [ ] 5.6 A service test: another editor’s card is refused

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/src/controllers/social-card-controller.ts` and `backend/src/controllers/editor-card-controller.ts`
- ⚠️ `backend/src/routes/api/v1/social-cards.ts` and `backend/src/routes/api/v1/editor-cards.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts` and the controller tests
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-25, CH-26, and CH-29.
- Controllers validate with Zod, use `asyncHandler`, and throw typed errors. No try-catch in a controller.
- The editor routes mount like the other editor routes: `allowEditorSession`, `authenticateToken`, `resolveEditorSeat`.
- Do not read `process.env`.

---

## ✅ Acceptance & Verification Criteria

- [ ] Both sides read and add through their own routes
- [ ] A person cannot reword or remove the other person’s row
- [ ] Either side can tick a current row
- [ ] The words of a row are not in the audit log

---

## 🔗 Related Tasks

- [`task-soc-85-change-rows.md`](./task-soc-85-change-rows.md) — the table
- [`task-soc-87-change-live.md`](./task-soc-87-change-live.md) — the other sheet hears the write

---

**Last Updated:** 2026-11-17
**Pattern:** The turn routes. The route sets the writer.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
