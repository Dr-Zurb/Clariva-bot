# Task soc-96: Rounds on the review sheet

## 📋 Task Overview

The shared review sheet shows who has the card and the round, the **Send changes** button, the row labels, the extra-round question, and a question when **Mark ready** is pressed while the editor is still cutting.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 8 hours
**Status:** ✅ **COMPLETED** 2026-11-18. The sheet shows the turn, Send changes, and the one extra question. A card with no round keeps today’s header.

**Change Type:**
- [ ] **Update existing** — the shared review sheet

**Current State:**
- ✅ **What exists:** `soc-93` and `soc-95` when this task starts. The header says **With Priya** or **With the doctor** above the change list. The list and its labels are from phase 25. One **Mark ready** strip covers unread lines and open rows.
- ❌ **What's missing:** The round status, the button, the new labels, and both questions.
- ⚠️ **Notes:** The sheet is shared by the doctor and the editor. Keep the message bar and the scroll rules from CH-18…23. The thread column does not use a full height inside a stacked column.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test, and the social card client for the Send call and the status type
- One confirm strip. Do not add a second
- Do not grow `SocialCardPanel.tsx`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — the write is the route from `soc-93`
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The header
- [ ] 1.1 While the editor has the card, the doctor sees **With Priya · Round 2 of 3** and the editor sees **Your turn · Round 2 of 3**. Before Cut 1, both say **First cut**
- [ ] 1.2 While the doctor has the card, the doctor sees **Your review · Cut 3** and the editor sees **With the doctor · Cut 3**. Small text under it says **2 of 3 rounds used**
- [ ] 1.3 When no number was copied, drop the "of 3". An extra round reads **Round 4 · extra**
- [ ] 1.4 Small text says how long it has been since the last step

### 2. Send changes
- [ ] 2.1 The doctor sees **Send changes · N** at the top of the list, only while the card is with the doctor. N is the count of open rows
- [ ] 2.2 With no open row the button is disabled. After a successful send, those rows show their round

### 3. The extra question
- [ ] 3.1 When the server refuses because the round is past the copied number, the existing strip asks: "This is past the 3 rounds Priya includes. Send anyway?"
- [ ] 3.2 Confirm sends again with the extra flag. Cancel sends nothing

### 4. Row labels
- [ ] 4.1 A draft shows **Not sent yet**. A row added into the round being cut shows **Added after sending**, or **Added to the brief** when that round is 0. An open row from an earlier round shows **From Round N**
- [ ] 4.2 Reword and remove stay available only on a person's own draft rows

### 5. Mark ready while the editor is cutting
- [ ] 5.1 The same strip adds "Priya is still on Round 2." beside unread lines and open rows. There is still one Cancel

### 6. Verification
- [ ] 6.1 Each header, for the doctor and for the editor
- [ ] 6.2 Send is called, and is disabled with no open row
- [ ] 6.3 The extra question: confirm sends with the flag, cancel does not send
- [ ] 6.4 Each row label. Reword is hidden on a sent row
- [ ] 6.5 **Mark ready** while the editor is cutting asks, and Cancel leaves the card in Making
- [ ] 6.6 The existing message bar and scroll tests still pass

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-32, CH-33, CH-34, CH-36, and CH-39.
- The list stays above the messages and does not push the thread off the screen.

---

## ✅ Acceptance & Verification Criteria

- [ ] Both sides always see who has the card
- [ ] An extra round cannot be sent without the question

---

## 🔗 Related Tasks

- [`task-soc-93-send-changes.md`](./task-soc-93-send-changes.md) — the route
- [`task-soc-95-round-live.md`](./task-soc-95-round-live.md) — the wake this sheet already uses

---

**Last Updated:** 2026-11-18
**Pattern:** The unread **Mark ready** strip. The change list from phase 25.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
