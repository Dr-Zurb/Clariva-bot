# Task soc-38: A failed send stays and can be retried

## 📋 Task Overview

When Send does not succeed, the instruction stays in the thread as unsent. The doctor can retry it, or put it back in the box. The card does not gain a saved line until Send succeeds, and a retry stores that instruction once.

**Program / Phase:** social-assist · Phase 13 (thread)
**Batch:** [`plan-p13-social-assist-thread-batch.md`](../plan-p13-social-assist-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p13-social-assist-thread.md`](./EXECUTION-ORDER-p13-social-assist-thread.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** — **Completed: 2026-11-05**

**Change Type:**
- [x] **Update existing** — Send already reports “Could not send” and leaves the box filled

**Current State:**
- ✅ **What exists:** `send` in `SocialCardReview` clears the box only after the line is saved. A failure sets an error string. The words, times, frames, and Resource choice remain in the box because it was not cleared. There is no unsent line in the thread.
- ❌ **What's missing:** The failed instruction on the list, a retry, and a discard that puts it back in the box.
- ⚠️ **Notes:** `soc-37` has already turned saved lines into messages. This task adds the unsent one. Frames may already have been uploaded before the save failed. The thread still must not show them as a saved line.

**Scope Guard:**
- Expected files touched: ≤ 2
- Do not store a line that failed
- Do not change the message box controls
- Do not log the instruction

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] ✅ **Data touched?** Y — the same instruction the doctor already sends. It is stored only when Send succeeds.
- [x] ✅ **RLS verified?** Y — no new policy. The existing doctor API writes the line.
- [x] ✅ **Any PHI in logs?** No
- [x] ✅ **External API or AI call?** N
- [x] ✅ **Retention / deletion impact?** N — an unsent line is not a stored message. Leaving the screen may drop it. That is acceptable. Do not write it to the card to keep it.

---

## ✅ Task Breakdown

### 1. Unsent
- [x] ✅ 1.1 A failed send stays on the list as unsent, on the doctor’s side, with the words, the times, and the frames
- [x] ✅ 1.2 The saved thread does not include that line
- [x] ✅ 1.3 The error is on that line, not only a string above the box

### 2. Retry and discard
- [x] ✅ 2.1 Retry sends that same instruction
- [x] ✅ 2.2 One success adds one saved line and removes the unsent one
- [x] ✅ 2.3 A second failure leaves it unsent
- [x] ✅ 2.4 Discard removes it from the list and puts the words, the times, and the frames back in the box
- [x] ✅ 2.5 Send stays off while a send is in flight

### 3. Verification
- [x] ✅ 3.1 A test keeps the line on the list when the save fails, and does not add a saved turn
- [x] ✅ 3.2 A test retries once and then shows one saved line
- [x] ✅ 3.3 A test discards the unsent line and shows those words back in the box

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-4. The unsent line is local. It is not a row.
- Retry must not create two saved lines for one instruction.
- A frame on an unsent line is not a Resource and does not post.

---

## ✅ Acceptance & Verification Criteria

- [x] ✅ Failure leaves one unsent line with retry and discard
- [x] ✅ Success stores one line
- [x] ✅ Discard restores the box
- [x] ✅ Logs do not contain the message text

---

## 🔗 Related Tasks

- [`task-soc-37-sent-lines.md`](./task-soc-37-sent-lines.md) — the list this line sits on
- [`task-soc-39-phase-13-gate.md`](./task-soc-39-phase-13-gate.md) — the walk

---

**Last Updated:** 2026-11-05
**Status:** ✅ COMPLETED — 2026-11-05
