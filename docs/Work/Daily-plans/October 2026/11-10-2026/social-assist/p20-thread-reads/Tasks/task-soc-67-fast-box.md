# Task soc-67: A box that types fast

## 📋 Task Overview

Enter sends and Shift+Enter starts a new line. Enter while an input-method editor (IME) is composing does not send. A counter shows near the 500-character limit, and Send turns off past it. After Send, the cursor goes back to the box. An unsent draft stays with its card, in memory, when the person switches between Draft and Review or closes the sheet.

**Program / Phase:** social-assist · Phase 20 (the thread reads like a chat)
**Batch:** [`plan-p20-social-assist-thread-reads-batch.md`](../plan-p20-social-assist-thread-reads-batch.md)
**Execution order:** [`EXECUTION-ORDER-p20-social-assist-thread-reads.md`](./EXECUTION-ORDER-p20-social-assist-thread-reads.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-12. Enter sends, Shift+Enter starts a line, and a composing Enter does not send. The counter shows the characters left from 450. A draft for that card stays in memory, including its times, Resource pointer, and frames. Frame previews are released when the draft is sent, discarded, or the page reloads.

**Change Type:**
- [x] **Update existing** — the message box on the review sheet

**Current State:**
- ✅ **What exists:** The box is an editable block with time chips inside the sentence. `onBoxKeyDown` handles Backspace only, to remove a chip. Over 500 characters is trimmed by `trimOverflow`. Send waits for a sentence. Up to six frames and one Resource can sit with the words.
- ❌ **What's missing:** Enter to send, a counter, focus after Send, and a draft that survives closing the sheet.
- ⚠️ **Notes:** A draft can name a patient. Keep it in memory only. Do not write it to local storage, session storage, or the server. Text consult’s composer already has an Enter path and a counter threshold (`COMPOSER_COUNTER_DISPLAY_THRESHOLD`, `COMPOSER_HARD_CAP` in `TextConsultRoom.tsx`). Read it before writing. Frames stay in the draft. Their preview links are released on send, discard, or reload. They are not written to storage.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- Time chips, **From here**, **To here**, frames, and the drawing tools stay as they are
- No server change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — the draft stays in memory
- [x] **RLS verified?** N/A — screen only
- [x] **Any PHI in logs?** No. Do not log the draft
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N — the draft is gone on reload

---

## ✅ Task Breakdown

### 1. Keys
- [ ] 1.1 Enter sends when Send would be on
- [ ] 1.2 Enter on an empty box does nothing
- [ ] 1.3 Shift+Enter starts a new line and keeps the chips around it
- [ ] 1.4 Enter while an IME is composing does not send

### 2. Length
- [ ] 2.1 A counter shows from 450 characters, as the characters left
- [ ] 2.2 Send turns off past 500. A paste over 500 is still trimmed, as today

### 3. Focus and draft
- [ ] 3.1 After Send, the cursor is back in the box
- [ ] 3.2 Switching to Draft and back keeps the words, the times, and the Resource pointer
- [ ] 3.3 Closing the sheet and opening the same card keeps them
- [ ] 3.4 Another card has its own draft
- [ ] 3.5 A reload clears every draft
- [ ] 3.6 Keep the frames too if their preview links are released when the draft is sent or discarded. If not, drop the frames and record that here

### 4. Verification
- [ ] 4.1 A test: Enter sends, Shift+Enter does not, Enter while composing does not
- [ ] 4.2 A test: the counter appears at 450 and Send is off past 500
- [ ] 4.3 A test: close and reopen keeps the draft for that card only
- [ ] 4.4 A test: a chip survives Shift+Enter next to it

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-16 and CH-17.
- The server limit is 500. The counter follows it.
- Do not swap the editable block for a text field. Chips sit inside the sentence.

---

## ✅ Acceptance & Verification Criteria

- [ ] A person can write and send ten lines without touching the mouse
- [ ] A draft is never written to storage

---

## 🔗 Related Tasks

- [`task-soc-65-bubbles-say-who.md`](./task-soc-65-bubbles-say-who.md)
- [Phase 13](../../p13-thread/) — the box and the unsent line

---

**Last Updated:** 2026-11-12
**Pattern:** The existing box, with the text consult composer’s Enter path and counter
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
