# Task soc-88: The list on the sheet

## 📋 Task Overview

The change list sits above the messages. Either side can add a row, take one from a message, reword or remove their own, and tick any current row. A time jumps the playhead. A frame opens that frame. An empty list takes no space.

**Program / Phase:** social-assist · Phase 25 (the change list)
**Batch:** [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md)
**Execution order:** [`EXECUTION-ORDER-p25-social-assist-changes.md`](./EXECUTION-ORDER-p25-social-assist-changes.md)
**Estimated Time:** 6 hours
**Status:** ✅ **COMPLETED** 2026-11-17. The list sits above the messages. An empty list takes no strip.

**Change Type:**
- [x] **Update existing** — the review sheet

**Current State:**
- ✅ **What exists:** `soc-86` and `soc-87` when this task starts. The message list is the scroller (`flex min-h-0 flex-1 flex-col overflow-y-auto`). The bar stays put. A message can carry a time and up to six frames. Opening a frame is the sent-frame dialog.
- ❌ **What's missing:** Anywhere to see or edit the list.
- ⚠️ **Notes:** Folded rows may already exist from a later cut, but this task does not perform the fold. Show a folded row as read-only, under its cut. **Mark ready** is unchanged here.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- Do not change the message bar, Send, or the scroll rules
- Do not grow `SocialCardPanel.tsx`
- The thread column must not use `h-full`

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — through the routes from `soc-86`. No new store
- [x] **RLS verified?** N/A
- [x] **Any PHI in logs?** No. Do not log the row
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The strip
- [ ] 1.1 When the list has rows, a strip above the messages reads “Changes · N of M done”, counting current rows only
- [ ] 1.2 Opening it shows current rows, then folded rows under “Cut 1”, “Cut 2”, and so on
- [ ] 1.3 When the list is empty, the strip is absent. One control on the thread, “Add a change”, opens a one-line field
- [ ] 1.4 The message list remains the scroller. The strip does not scroll away, and it does not shrink the thread to nothing

### 2. Add, from the list or from a message
- [ ] 2.1 The field accepts one line, up to 200 characters. Enter adds it. An empty field does not
- [ ] 2.2 Each message offers “Add to changes”. That copies the message’s words, trimmed to 200 characters and one line, and sends that message’s id
- [ ] 2.3 A current row shows its words, who added it, and the time when it has one
- [ ] 2.4 The time seeks the player. The frame, when the row has one, opens that frame
- [ ] 2.5 A 31st row shows the refusal and leaves the list as it was

### 3. Yours, and done
- [ ] 3.1 Reword and remove appear only on a current row you added
- [ ] 3.2 Either side can tick a current row, or clear the tick. The row shows “Doctor” or “Editor” once ticked
- [ ] 3.3 A folded row has no tick, no reword, and no remove
- [ ] 3.4 A failed save leaves the previous row on screen and says the change was not saved

### 4. Verification
- [ ] 4.1 A review test: adding from the field calls the doctor route with the text and no turn
- [ ] 4.2 A review test: “Add to changes” sends that message’s id
- [ ] 4.3 A review test: the other person’s row has no remove, and its tick calls the tick route
- [ ] 4.4 A review test: an empty list does not render the strip

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-24, CH-25, CH-26, and CH-30.
- The viewer already on the sheet decides which calls to use.
- Keep the 17 Nov scroll: stick to the bottom, and do not follow when the reader has scrolled up.

---

## ✅ Acceptance & Verification Criteria

- [ ] Both sheets can add, tick, and open a frame from a row
- [ ] A person cannot reword or remove the other person’s row from the sheet
- [ ] The thread still follows a new line when the reader is at the bottom

---

## 🔗 Related Tasks

- [`task-soc-87-change-live.md`](./task-soc-87-change-live.md) — the list this renders
- [`task-soc-89-change-rounds.md`](./task-soc-89-change-rounds.md) — the fold, and **Mark ready**

---

**Last Updated:** 2026-11-17
**Pattern:** The review thread. One strip above the scroller.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
