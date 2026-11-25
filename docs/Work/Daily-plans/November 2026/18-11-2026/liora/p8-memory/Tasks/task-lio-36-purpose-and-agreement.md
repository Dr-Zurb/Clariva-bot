# Task lio-36: Purpose, compliance record, and new agreement

## 📋 Task Overview

Before Halo Sense stores anything new, write down why, what, for how long, and how it is deleted. Then change the agreement wording to say that only approved notes are saved, and raise its version so every doctor agrees again.

**Program / Phase:** liora · Phase 8 (memory)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md) — JP-8, JP-9
**Batch:** [`plan-p8-liora-memory-batch.md`](../plan-p8-liora-memory-batch.md) — ME-7, ME-8, ME-9
**Execution order:** [`EXECUTION-ORDER-p8-liora-memory.md`](./EXECUTION-ORDER-p8-liora-memory.md)
**Estimated Time:** 3 hours
**Status:** ✅ **CODED 25 Nov 2026. The owner approved the wording the same day, as written.**

**Change Type:**
- [x] **Update existing** — the agreement on both sides and the compliance doc. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** Agreement version `2026-11-25` on both sides. The copy says a note is saved only when the doctor approves it. `COMPLIANCE.md` names purpose, retention, deletion, and audit. v1 LI-10 is marked revised by JP-9.
- ❌ **What's missing:** none. The owner approved the sentences on 25 Nov 2026, as written.
- ⚠️ **Notes:** The version bump landed with the notes record (`lio-37`) on 25 Nov 2026. A unit test refuses an ask stored on `2026-11-18`. The agreement card was not clicked in the browser. Approval date: 25 Nov 2026.

**Scope Guard:**
- Expected files touched: both agreement files, `COMPLIANCE.md`, v1 LI-10's note, the panel's agreement card if the copy is longer
- No storage in this task

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md) — read in full: External AI, Data Classification, Consent, Data Lifecycle, Export

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — consent records
- [ ] **RLS verified?** Y — unchanged agreement table
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Y — the consent that covers it changes
  - [ ] **Consent + redaction confirmed?** Y — this task is the consent change
- [ ] **Retention / deletion impact?** Y — written here, built in `lio-37`

---

## ✅ Task Breakdown

### 1. The record
- [x] 1.1 In `COMPLIANCE.md`, name memory notes as a stored class: doctor-provided, not PHI by rule, with purpose, retention (until the doctor deletes it, withdraws, or deletes the account), and export
- [x] 1.2 Name the audit events: note saved, edited, deleted, and cleared, as metadata only
- [x] 1.3 Say plainly that the chat is still not saved

### 2. The wording
- [x] 2.1 Draft the new copy: what goes to OpenAI, that names and numbers it recognises are hidden, that only notes the doctor approves are saved, where to see them, and that patient details still should not be typed
- [x] 2.2 The owner approves it. Record the date. Approved 25 Nov 2026, as written
- [x] 2.3 Raise the version on both sides together

### 3. Re-agreement
- [x] 3.1 A doctor on the old version sees the card again and cannot ask until they agree. Test it
- [x] 3.2 Mark v1 LI-10 revised by JP-9, with the date

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/liora/agreement.ts`, `frontend/lib/liora/agreement.ts`
- ⚠️ `docs/Reference/engineering/compliance/COMPLIANCE.md`
- ⚠️ `docs/Work/Product plans/liora/v1.md` LI-10
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Compliance wins over feature convenience. If the record shows a gap, stop and raise it.
- Plain words a busy doctor reads in ten seconds.

---

## ✅ Acceptance & Verification Criteria

- [x] The compliance doc names notes, their purpose, retention, deletion, and audit
- [x] The owner's approval date is recorded. 25 Nov 2026, as written

---

## 🔗 Related Tasks

- [`task-lio-02-agreement-and-daily-count.md`](../../p1-frame/Tasks/task-lio-02-agreement-and-daily-count.md) — the agreement this changes
- [`task-lio-37-notes-record.md`](./task-lio-37-notes-record.md) — ships in the same release

---

**Last Updated:** 2026-11-25
**Pattern:** The phase 1 agreement.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
