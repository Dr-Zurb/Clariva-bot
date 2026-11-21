# Task soc-36: A saved line records that the doctor wrote it

## 📋 Task Overview

Every review message records that the doctor wrote it. Lines already on a card count as the doctor’s. The screen can then put that line on the doctor’s side. Nobody else can write a line in this phase.

**Program / Phase:** social-assist · Phase 13 (thread)
**Batch:** [`plan-p13-social-assist-thread-batch.md`](../plan-p13-social-assist-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p13-social-assist-thread.md`](./EXECUTION-ORDER-p13-social-assist-thread.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** — **Completed: 2026-11-05**

**Change Type:**
- [x] **Update existing** — the turn row and the turn the screen already reads

**Current State:**
- ✅ **What exists:** `social_card_turns` from phase 12. The doctor lists and adds lines on a handed Making card. The client turn already has `createdAt`. Leaving Making deletes the lines. Another doctor gets nothing.
- ❌ **What's missing:** A saved line does not say who wrote it.
- ⚠️ **Notes:** Latest migration file inspected 5 Nov 2026 is `276`. `273` through `276` are comments. Do not rewrite `272`. Read the folder and take the next free number.

**Scope Guard:**
- Expected files touched: ≤ 6
- Do not add an editor writer, a login, or a second reader
- Do not change the message box
- Do not log the instruction

**Reference Documentation:**
- [MIGRATIONS_AND_CHANGE.md](../../../../../../../Reference/engineering/development/MIGRATIONS_AND_CHANGE.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] ✅ **Data touched?** Y — who wrote a line the doctor already owns. The text can name a patient, so it stays sensitive. This task does not add a new kind of text.
- [x] ✅ **RLS verified?** Y — the existing doctor-owner policy covers the row. No new policy and no new role. If a new policy is required, stop.
- [x] ✅ **Any PHI in logs?** No
- [x] ✅ **External API or AI call?** N
- [x] ✅ **Retention / deletion impact?** N — deleting the card and leaving Making already remove the lines

---

## ✅ Task Breakdown

### 1. The side
- [x] ✅ 1.1 A new line records that the doctor wrote it
- [x] ✅ 1.2 A line saved before this change reads as the doctor’s, without editing each row by hand
- [x] ✅ 1.3 The turn the screen already loads includes that fact
- [x] ✅ 1.4 A line that claims anyone else wrote it is refused

### 2. Access
- [x] ✅ 2.1 Only that doctor can read the line, as today
- [x] ✅ 2.2 The text is not logged, and the new fact is not a name
- [x] ✅ 2.3 [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) and [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) say the line is the doctor’s

### 3. Verification
- [x] ✅ 3.1 A test saves a line and reads it back as the doctor’s
- [x] ✅ 3.2 A test reads an older line as the doctor’s
- [x] ✅ 3.3 A test refuses a writer who is not the doctor

---

## 📁 Files to Create/Update

- ⚠️ The next migration after `276`. Read the folder first. Do not rewrite `272`.
- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ The social-card service test that already covers turns
- ⚠️ `frontend/components/dashboard/social/social-cards.ts` — the turn the client reads
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- ⚠️ [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-5 and CH-7. ED-9 and ED-10.
- Same owner as the card. Same delete rules as the messages that already exist.
- Do not add a live subscription in this task.

---

## ✅ Acceptance & Verification Criteria

- [x] ✅ A saved line says the doctor wrote it, including lines from before this change
- [x] ✅ The response the Review screen already uses carries that fact
- [x] ✅ No new role and no new policy
- [x] ✅ Logs do not contain the message text

---

## 🔗 Related Tasks

- [`task-soc-37-sent-lines.md`](./task-soc-37-sent-lines.md) — the list that uses this fact
- [Phase 12](../../p12-review/) — the messages this row already stores

---

**Last Updated:** 2026-11-05
**Status:** ✅ COMPLETED — 2026-11-05
