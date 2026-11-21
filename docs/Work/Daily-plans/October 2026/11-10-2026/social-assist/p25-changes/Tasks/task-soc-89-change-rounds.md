# Task soc-89: The next cut, and Mark ready

## 📋 Task Overview

When the editor’s **Next cut** replaces the file, every row that is already done folds under the cut that just ended. Open rows stay. **Mark ready** asks first while any current row is open, in the same strip as the unread question.

**Program / Phase:** social-assist · Phase 25 (the change list)
**Batch:** [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md)
**Execution order:** [`EXECUTION-ORDER-p25-social-assist-changes.md`](./EXECUTION-ORDER-p25-social-assist-changes.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-17. Next cut folds done rows. Mark ready asks while a current row is open.

**Change Type:**
- [x] **Update existing** — the editor’s file attach, and the doctor’s **Mark ready** strip

**Current State:**
- ✅ **What exists:** `soc-88` when this task starts, so folded rows already render as read-only. `attachEditorCardFile` replaces the file after the Cut check. The first file on a card uses the same function. **Mark ready** sits on the right of the doctor’s Draft / Review bar. The unread strip under it says the editor sent lines you have not read, and offers **Mark ready anyway** and Cancel.
- ❌ **What's missing:** The fold on **Next cut**. The open-row question.
- ⚠️ **Notes:** A doctor replacing the file does not fold the list. The first file on the card does not fold anything, because no cut has ended.

**Scope Guard:**
- Expected files touched: `attachEditorCardFile` and its test, `SocialCardReview.tsx` and its test, `CONTRACTS.md`
- Do not fold on any other file upload
- Do not add a second confirm strip
- Folded rows stay readable. They are not deleted

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — `cut` on rows that are already done
- [x] **RLS verified?** N/A — no new policy
- [x] **Any PHI in logs?** No. Do not log the rows or the file path
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — folded rows stay until the lines are cleared

---

## ✅ Task Breakdown

### 1. The fold
- [ ] 1.1 When `attachEditorCardFile` replaces a file that was already on the card, every current row with a tick is stamped with the cut that just ended
- [ ] 1.2 The first file on the card stamps nothing
- [ ] 1.3 Open rows stay current
- [ ] 1.4 The stamp is part of the same save as the file. A failed upload leaves the rows unstamped
- [ ] 1.5 `CONTRACTS.md` says **Next cut** folds done rows, and a doctor’s file replace does not

### 2. Mark ready
- [ ] 2.1 When the doctor presses **Mark ready** and any current row is open, the existing strip says how many are still open and asks them to mark ready anyway
- [ ] 2.2 If there are also unread lines, the same strip names both. There is still one Cancel
- [ ] 2.3 Cancel leaves the card in Making. Confirm still marks ready
- [ ] 2.4 No open rows and no unread lines marks ready as it does today

### 3. Verification
- [ ] 3.1 A service test: a second file folds the done rows under cut 1 and leaves an open row current
- [ ] 3.2 A service test: the first file folds nothing
- [ ] 3.3 A review test: one open row shows the question, and Cancel does not call mark ready

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts`
- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-27 and CH-28.
- The fold happens on the server, inside the **Next cut** save, so the other sheet hears it from `soc-87`.
- Keep one confirm strip under the top bar.

---

## ✅ Acceptance & Verification Criteria

- [ ] Done rows from the round that just ended are readable and frozen
- [ ] Open rows are still on the current list after **Next cut**
- [ ] **Mark ready** cannot pass an open row without the doctor confirming

---

## 🔗 Related Tasks

- [`task-soc-88-change-list.md`](./task-soc-88-change-list.md) — where folded rows already render
- [`task-soc-90-phase-25-gate.md`](./task-soc-90-phase-25-gate.md) — the walk

---

**Last Updated:** 2026-11-17
**Pattern:** `attachEditorCardFile` for the cut. The unread strip for the question.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
