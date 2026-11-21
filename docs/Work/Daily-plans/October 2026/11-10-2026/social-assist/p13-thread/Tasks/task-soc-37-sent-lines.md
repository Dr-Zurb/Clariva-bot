# Task soc-37: Saved lines sit as the doctor’s messages

## 📋 Task Overview

The thread lists saved instructions as the doctor’s messages. Each line sits on the doctor’s side, with the time it was saved under it. The words, the times in the sentence, the frames, and a Resource stay inside the line. The box under the list does not change.

**Program / Phase:** social-assist · Phase 13 (thread)
**Batch:** [`plan-p13-social-assist-thread-batch.md`](../plan-p13-social-assist-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p13-social-assist-thread.md`](./EXECUTION-ORDER-p13-social-assist-thread.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** — **Completed: 2026-11-05**

**Change Type:**
- [x] **Update existing** — the Review thread already lists the lines

**Current State:**
- ✅ **What exists:** `SocialCardReview` renders each turn as a block: words, inline times, frame thumbnails, and a Resource name. `createdAt` is already on the turn and is not shown. `soc-36` records that the doctor wrote the line. The box, the time buttons, and the frame editor are in this same component.
- ❌ **What's missing:** A side, a clock, a start position at the latest line, and a way back there after scrolling up. An empty thread has no line of its own.
- ⚠️ **Notes:** Borrow the list behavior from text consult. Do not mount `TextConsultRoom`. Do not grow `SocialCardPanel.tsx`.

**Scope Guard:**
- Expected files touched: ≤ 3
- Do not change the message box, the player, or the drawing tools
- Do not add reactions, pins, replies, edit, delete, or an unread count
- Do not log the instruction

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] ✅ **Data touched?** N — reads lines the doctor already saved
- [x] ✅ **RLS verified?** Y — no new policy
- [x] ✅ **Any PHI in logs?** No
- [x] ✅ **External API or AI call?** N
- [x] ✅ **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The line
- [x] ✅ 1.1 A saved line sits on the doctor’s side
- [x] ✅ 1.2 The time it was saved sits under it, using `createdAt` already on the turn
- [x] ✅ 1.3 The words and the times in the sentence stay inside the line, in the same order as today
- [x] ✅ 1.4 The frames stay inside the line. Opening one after Send is still only to look
- [x] ✅ 1.5 A Resource pointer stays inside the line
- [x] ✅ 1.6 An empty thread says there are no instructions yet

### 2. The list
- [x] ✅ 2.1 Opening Review shows the latest line
- [x] ✅ 2.2 A new line keeps the list on the latest line when the doctor is already there
- [x] ✅ 2.3 Scrolling up does not jump the list. A control returns to the latest line
- [x] ✅ 2.4 “With” the editor’s name stays above the list

### 3. Verification
- [x] ✅ 3.1 A test shows a saved line on the doctor’s side with its saved time
- [x] ✅ 3.2 A test shows a time chip and a frame still inside that line
- [x] ✅ 3.3 A test shows the box still accepts a time and a frame, and Send still waits for a sentence

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-1, CH-2, CH-3, CH-6.
- The clock is the time the line was saved, not a time in the video.
- Stay inside Review. The panel only mounts it.

---

## ✅ Acceptance & Verification Criteria

- [x] ✅ Saved lines read as the doctor’s messages, with the saved time under each one
- [x] ✅ Times, frames, and a Resource still render inside the line
- [x] ✅ The box and the player are unchanged
- [x] ✅ Logs do not contain the message text

---

## 🔗 Related Tasks

- [`task-soc-36-who-wrote-it.md`](./task-soc-36-who-wrote-it.md) — who wrote the line
- [`task-soc-38-failed-send.md`](./task-soc-38-failed-send.md) — the unsent line on this list

---

**Last Updated:** 2026-11-05
**Status:** ✅ COMPLETED — 2026-11-05
