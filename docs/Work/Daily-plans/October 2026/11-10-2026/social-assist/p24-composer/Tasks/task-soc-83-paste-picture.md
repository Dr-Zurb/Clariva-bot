# Task soc-83: A pasted picture

## 📋 Task Overview

Pasting words still lands in the sentence. Pasting a picture does not attach it. One short line says a frame comes from the video.

**Program / Phase:** social-assist · Phase 24 (the message box)
**Batch:** [`plan-p24-social-assist-composer-batch.md`](../plan-p24-social-assist-composer-batch.md)
**Execution order:** [`EXECUTION-ORDER-p24-social-assist-composer.md`](./EXECUTION-ORDER-p24-social-assist-composer.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** 2026-11-17. A pasted picture is not attached. The bar says a frame comes from the video. Pasted words still land in the sentence.

**Change Type:**
- [x] **Update existing** — paste on the review box

**Current State:**
- ✅ **What exists:** Paste reads plain text only and inserts it at the caret, then trims to 500 characters. A picture on the clipboard is ignored with no explanation.
- ❌ **What's missing:** A line that tells the person a frame comes from the video.
- ⚠️ **Notes:** A pasted picture is not a frame of this file, and the line has nowhere to store it. Do not upload it. Do not add it to Resources.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- Words, including a time chip already in the sentence, stay
- No server change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — a refused paste is not stored
- [x] **RLS verified?** N/A
- [x] **Any PHI in logs?** No. Do not log the clipboard
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Words
- [ ] 1.1 Pasting words still inserts them at the caret and still trims at 500
- [ ] 1.2 A paste that is only a picture does not change the sentence

### 2. The line
- [ ] 2.1 When the paste includes a picture, one short line says a frame comes from the video
- [ ] 2.2 That line clears when the person types or sends
- [ ] 2.3 A paste of words and a picture keeps the words and still shows the line

### 3. Verification
- [ ] 3.1 A test: a picture paste does not add a frame and does not call the still upload
- [ ] 3.2 A test: a words paste is unchanged

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx` — the paste line
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx` — picture paste and words paste

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Do not read the picture’s bytes into a frame.
- Do not log the pasted text.
- The line is on the bar, not a browser alert.

---

## ✅ Acceptance & Verification Criteria

- [ ] A pasted picture never becomes an attachment
- [ ] Pasted words still send

---

## 🔗 Related Tasks

- [`task-soc-82-add-menu.md`](./task-soc-82-add-menu.md) — **This frame** remains the way to add a picture

---

**Last Updated:** 2026-11-17
**Pattern:** The existing words paste, with a refusal for a picture
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
