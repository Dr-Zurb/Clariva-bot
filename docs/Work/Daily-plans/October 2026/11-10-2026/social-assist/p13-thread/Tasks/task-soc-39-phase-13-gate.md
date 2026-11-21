# Task soc-39: Phase 13 gate

## 📋 Task Overview

A signed-in walk of the doctor’s thread. Dummy title only. Nothing is sent to an editor or to Instagram.

**Program / Phase:** social-assist · Phase 13 (thread)
**Batch:** [`plan-p13-social-assist-thread-batch.md`](../plan-p13-social-assist-thread-batch.md)
**Execution order:** [`EXECUTION-ORDER-p13-social-assist-thread.md`](./EXECUTION-ORDER-p13-social-assist-thread.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — confirm `soc-36` through `soc-38`

**Current State:**
- ✅ **What exists:** The review screen, once `soc-36` through `soc-38` have landed.
- ❌ **What's missing:** One walk, in the browser, by the doctor.
- ⚠️ **Notes:** Do not mark this done from unit tests alone. Do not send a real instruction on a card that is already in use.

**Scope Guard:**
- Expected files touched: ≤ 2 (the batch plan’s gate checkboxes, and this file)
- Do not call Instagram
- Do not log a title, a note, a name, or a message

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — a dummy card in the doctor’s own session
- [ ] **RLS verified?** Y — no new policy
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Walk
- [ ] 1.1 Open Review on a handed Making card with a dummy title
- [ ] 1.2 Send one short instruction that includes a time and, if a file is playing, one frame. The line sits on the doctor’s side with a time under it. The frame opens only to look
- [ ] 1.3 Scroll up, then use the control to return to the latest line
- [ ] 1.4 Confirm the box still takes a time at the cursor and still waits for a sentence
- [ ] 1.5 Clear the dummy draft before leaving. Do not leave an unsent line on a real card

### 2. Record
- [ ] 2.1 Check the gate boxes on the batch plan
- [ ] 2.2 Note any residual in this file. Do not invent a pass

---

## 📁 Files to Create/Update

- ⚠️ [`plan-p13-social-assist-thread-batch.md`](../plan-p13-social-assist-thread-batch.md) — gate checkboxes
- ⚠️ This file — status and the date

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-1 through CH-7.
- Dummy title only. Do not quote a caption or a patient.

---

## ✅ Acceptance & Verification Criteria

- [ ] The walk matches the batch gate
- [ ] Nothing was published
- [ ] The dummy draft is gone

---

## 🔗 Related Tasks

- [`task-soc-36-who-wrote-it.md`](./task-soc-36-who-wrote-it.md)
- [`task-soc-37-sent-lines.md`](./task-soc-37-sent-lines.md)
- [`task-soc-38-failed-send.md`](./task-soc-38-failed-send.md)

---

**Last Updated:** 2026-11-05
**Status:** ⏳ PENDING
