# Task soc-97: Who has the card, everywhere else

## 📋 Task Overview

The doctor's board chip, the handoff picker, and the editor's card list say who has the card, and the picker shows the editor's number.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-18. The board chip, the handoff line, and the editor list show the turn.

**Change Type:**
- [ ] **Update existing** — the board chip, the handoff picker, and the editor's list

**Current State:**
- ✅ **What exists:** `soc-92` and `soc-94` when this task starts. The Making card chip says **With Priya**. **Hand to editor** lists active editors by name. The editor's list shows the title and how many lines are new, with unread cards first.
- ❌ **What's missing:** The round status on those three surfaces, and the editor's number in the picker.
- ⚠️ **Notes:** The **With editor** filter on the board stays a filter. Do not turn it into a count.

**Scope Guard:**
- Expected files touched: the board, the card sheet for the picker text only, the social card client, the editor home and its page, and their tests
- Do not move review UI into the card sheet

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The board
- [ ] 1.1 A handed Making card shows **With Priya · Round 1**, **With Priya · First cut**, or **Your review · Cut 2**, from the status on the card
- [ ] 1.2 A card with no copied number drops the "of N"

### 2. The handoff picker
- [ ] 2.1 Under each editor, **Includes 3 rounds**, or **No rounds set** when the number is empty
- [ ] 2.2 The line is visible before the doctor confirms the handoff

### 3. The editor's list
- [ ] 3.1 Each card shows **First cut**, **Changes sent · Round 2**, or **With the doctor · Cut 2**
- [ ] 3.2 Cards where it is the editor's turn come first, then cards with unread lines, then the rest

### 4. Verification
- [ ] 4.1 The board chip for each of the three states
- [ ] 4.2 The picker shows the number and the empty case
- [ ] 4.3 The editor list shows the status and the new order

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialBoard.tsx`
- ⚠️ `frontend/components/dashboard/social/SocialCardPanel.tsx`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialClient.test.tsx`
- ⚠️ `frontend/components/editor/EditorHome.tsx` and its test
- ⚠️ `frontend/app/editor/page.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-32, CH-35, and CH-43.
- The picker text is the only change on the card sheet.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor sees the editor's number before handing the card over
- [ ] The board and the editor's list agree on who has the card

---

## 🔗 Related Tasks

- [`task-soc-94-editor-rounds.md`](./task-soc-94-editor-rounds.md) — where the number is set
- [`task-soc-96-round-sheet.md`](./task-soc-96-round-sheet.md) — the same words on the review sheet

---

**Last Updated:** 2026-11-18
**Pattern:** The board chip. The editor list's unread order.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
