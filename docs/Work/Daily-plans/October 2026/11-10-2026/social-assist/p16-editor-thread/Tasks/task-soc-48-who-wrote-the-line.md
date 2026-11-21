# Task soc-48: A line can record the editor

## 📋 Task Overview

A saved review line may record that the editor wrote it. Lines already saved stay the doctor’s. The doctor’s route still cannot store a line as the editor.

**Program / Phase:** social-assist · Phase 16 (the editor replies)
**Batch:** [`plan-p16-social-assist-editor-thread-batch.md`](../plan-p16-social-assist-editor-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p16-social-assist-editor-thread.md`](./EXECUTION-ORDER-p16-social-assist-editor-thread.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** 2026-11-07. Migration `280` is written and not applied. The read returns the stored role. The doctor’s save still stores the doctor.

**Change Type:**
- [x] **Update existing** — `writer` exists and allows only the doctor

**Current State:**
- ✅ **What exists:** Migration `277` adds `writer`, defaults it to `doctor`, and checks that the value is `doctor`. The doctor’s save refuses any other role and stores `doctor`. The read returns `doctor` for every row.
- ❌ **What's missing:** The check has to allow the editor as well. The read has to return the role that was stored. A missing role still reads as the doctor.
- ⚠️ **Notes:** Confirm `277` is applied before this task. If the column is missing, stop. Do not rewrite `277`. Do not add a name, an email, or a staff id to the line.

**Scope Guard:**
- Expected files touched: ≤ 4 (the next migration, the turn read, the doctor save, and their tests)
- Do not add a route the editor can call. That is `soc-49`
- Do not log the message text
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the role on a review line
- [x] **RLS verified?** Y — no new policy. Service role stays. The owner check stays
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — clearing the handoff still deletes the lines

---

## ✅ Task Breakdown

### 1. The check
- [x] 1.1 Confirm `277` is applied. Take migration `280`. Do not rewrite `277`, `278`, or `279`
- [x] 1.2 A line may record `doctor` or `editor`. Existing rows stay `doctor`
- [x] 1.3 No name, email, or staff id is added to the line

### 2. The read and the doctor’s save
- [x] 2.1 The list returns the stored role. A missing role still reads as the doctor
- [x] 2.2 The doctor’s save still stores `doctor`. A body that names the editor is refused
- [x] 2.3 The audit field stays the turn. The message text is not logged

### 3. Verification
- [x] 3.1 A test reads a stored editor line as the editor, and a stored doctor line as the doctor
- [x] 3.2 A test refuses the doctor’s save when the body names the editor
- [x] 3.3 The migration test checks the two allowed roles, no new policy, and no patient table

---

## 📁 Files to Create/Update

- ⚠️ Migration `280` — widen the existing role check
- ⚠️ The turn read and the doctor’s save
- ⚠️ [DB_SCHEMA.md](../../../../../../../Reference/engineering/architecture/DB_SCHEMA.md) — the role sentence
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md) — the doctor’s line still records the doctor

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-11.
- The editor’s route is `soc-49`. This task does not add it.
- Do not let the client choose the role on the doctor’s route.

---

## ✅ Acceptance & Verification Criteria

- [x] A stored editor line reads as the editor
- [x] The doctor’s route still stores only the doctor
- [x] `277` was not rewritten

---

## 🔗 Related Tasks

- [`task-soc-36-who-wrote-it.md`](../../p13-thread/Tasks/task-soc-36-who-wrote-it.md)
- [`task-soc-49-editor-sends.md`](./task-soc-49-editor-sends.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED
