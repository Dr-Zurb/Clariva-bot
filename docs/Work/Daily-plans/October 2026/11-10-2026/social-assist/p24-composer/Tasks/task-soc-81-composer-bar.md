# Task soc-81: One bar

## 📋 Task Overview

Redraw the review box as one rounded bar. Frames and the chosen resource sit inside it, above the words. **Send** becomes a round button on the right. The old buttons under the player and the resource dropdown stay until `soc-82`, so nothing is lost in this task.

**Program / Phase:** social-assist · Phase 24 (the message box)
**Batch:** [`plan-p24-social-assist-composer-batch.md`](../plan-p24-social-assist-composer-batch.md)
**Execution order:** [`EXECUTION-ORDER-p24-social-assist-composer.md`](./EXECUTION-ORDER-p24-social-assist-composer.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-17. The box is one rounded bar. Frames and the chosen resource sit inside it. Send is a round button, off without words.

**Change Type:**
- [x] **Update existing** — the message box on the review sheet

**Current State:**
- ✅ **What exists:** An editable block with a tall empty area, a text **Send**, a frame row above the words, and a resource dropdown above the box. Time chips sit in the sentence. Send is off without words, and past 500 characters. The counter shows the characters left from 450. Enter sends. A draft keeps the words, the times, the resource, and the frames in memory.
- ❌ **What's missing:** One bar that holds the frames, the resource, the words, and Send.
- ⚠️ **Notes:** Do not swap the editable block for a text field. The server still requires words (`socialCardTurnSchema`). A frame or a resource must not turn Send on by itself.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- Do not remove **This moment**, **From here**, **This frame**, or the resource dropdown in this task
- Do not change what a line stores
- The message list stays the scroller. The bar stays put

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — screen only
- [x] **RLS verified?** N/A
- [x] **Any PHI in logs?** No. Do not log the draft
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The bar
- [ ] 1.1 One rounded bar at the bottom of the thread, on the doctor’s sheet and the editor’s sheet
- [ ] 1.2 The writing area starts about one line tall, grows to about five, then scrolls inside itself
- [ ] 1.3 The placeholder stays: “Shorten this, or add a clip”
- [ ] 1.4 **Mark ready** is on the right of the top bar, beside Draft and Review, and only for the doctor

### 2. What rides in the bar
- [ ] 2.1 Frames sit in a row inside the bar, above the words. Each shows its time, opens, seeks, and can be removed, as it does today
- [ ] 2.2 The chosen resource sits in that row as a chip. Removing the chip clears the choice. The dropdown above the box still works until `soc-82`
- [ ] 2.3 Time chips stay inside the sentence. Backspace still removes the chip behind the caret

### 3. Send
- [ ] 3.1 **Send** is a round button on the right. It is off with no words, while a send is in flight, and when the card has gone back to the doctor
- [ ] 3.2 A frame or a resource without words does not enable it
- [ ] 3.3 Enter, Shift+Enter, a composing Enter, and the counter from 450 are unchanged
- [ ] 3.4 After Send, the cursor returns to the bar, and the thread follows the new line

### 4. Verification
- [ ] 4.1 A test: the frame row and the resource chip are inside the bar
- [ ] 4.2 A test: Send stays off when the only payload is a frame or a resource
- [ ] 4.3 The existing composer tests still pass, including the draft and Enter

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx` — the bar
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx` — the bar and the Send rule

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The editable block stays. A time is part of the sentence.
- No new field on the line. No server change.
- Do not log the words, the resource name, or a frame.
- Keep the bar `shrink-0` so a long thread still scrolls above it.

---

## ✅ Acceptance & Verification Criteria

- [ ] Both sides see one bar, with frames and the resource inside it
- [ ] A line still cannot be sent without words
- [ ] Existing review-thread tests pass

---

## 🔗 Related Tasks

- [`task-soc-82-add-menu.md`](./task-soc-82-add-menu.md) — moves the old buttons into **+**
- [Phase 20](../../p20-thread-reads/) — Enter, the counter, and the draft

---

**Last Updated:** 2026-11-17
**Pattern:** The existing box, drawn as one bar
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
