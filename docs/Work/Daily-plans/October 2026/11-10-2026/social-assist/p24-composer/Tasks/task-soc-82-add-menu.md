# Task soc-82: What you can add

## 📋 Task Overview

Move **This moment**, **From here** / **To here**, **This frame**, and **From Resources** into a **+** on the left of the bar. Remove the three buttons under the player and the dropdown above the box. Hide **+** when it would have nothing to offer.

**Program / Phase:** social-assist · Phase 24 (the message box)
**Batch:** [`plan-p24-social-assist-composer-batch.md`](../plan-p24-social-assist-composer-batch.md)
**Execution order:** [`EXECUTION-ORDER-p24-social-assist-composer.md`](./EXECUTION-ORDER-p24-social-assist-composer.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-17. Revised the same day: the moment, the stretch, and the frame stay under the player. **+** holds a shelf file only, and is hidden when the shelf has none. The dropdown is gone.

**Change Type:**
- [x] **Update existing** — where those actions live on the review sheet

**Current State:**
- ✅ **What exists:** After `soc-81`, the bar holds the words, the frames, and the resource chip. The video actions still sit under the player, and the resource dropdown still sits above the box. Those video actions render only when the file is a video. The dropdown lists photos and videos on the shelf.
- ❌ **What's missing:** One **+** that offers those actions, and the removal of the old controls.
- ⚠️ **Notes:** Opening **+** must not steal the caret from a time chip. The stretch still flips **From here** to **To here**. Choosing a resource still sets the same chip `soc-81` draws.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- Do not remove **Next cut**, **Mark ready**, or the links that open a shelf file
- A photo card does not gain **This moment**, **From here**, or **This frame**
- No server change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — screen only
- [x] **RLS verified?** N/A
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The menu
- [ ] 1.1 **+** sits on the left of the bar. It opens a menu and closes when an item is chosen or the person clicks away
- [ ] 1.2 On a video, the menu offers **This moment**, **From here** (or **To here** while a stretch is open), and **This frame**
- [ ] 1.3 When the shelf has a photo or a video, the menu offers **From Resources** and lists those files. Choosing one fills the chip. Choosing the one already chosen clears it
- [ ] 1.4 **+** is not rendered when the file is not a video and the shelf has no photo or video
- [ ] 1.5 The menu is reachable from the keyboard. Each item has a name a screen reader can read

### 2. Remove the old controls
- [ ] 2.1 The three buttons under the player are gone
- [ ] 2.2 The resource dropdown above the box is gone
- [ ] 2.3 The links that open a shelf file stay

### 3. The same actions
- [ ] 3.1 **This moment** still drops a time chip at the caret
- [ ] 3.2 **From here** then **To here** still marks a stretch on that chip
- [ ] 3.3 **This frame** still adds a frame of this file, up to six, and still refuses a seventh
- [ ] 3.4 A resource chosen here is the resource that sends with the line

### 4. Verification
- [ ] 4.1 A test: a video card’s menu has the three video actions, and the player no longer shows those buttons
- [ ] 4.2 A test: a photo card with an empty shelf has no **+**
- [ ] 4.3 A test: choosing a resource from the menu sets the chip, and choosing it again clears it
- [ ] 4.4 The existing tests for a time chip, a stretch, and a frame still pass

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx` — the menu, and the removal of the old controls
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx` — the menu

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- The menu items call the actions that already exist. Do not add a second way to capture a frame.
- Do not offer a file from the computer.
- Keep the caret when the menu opens, so a time still lands in the sentence.

---

## ✅ Acceptance & Verification Criteria

- [ ] The player is only the player
- [ ] Every former button is in **+**, and missing where it does not apply
- [ ] A sent line still carries the same times, frames, and resource

---

## 🔗 Related Tasks

- [`task-soc-81-composer-bar.md`](./task-soc-81-composer-bar.md)
- [`task-soc-83-paste-picture.md`](./task-soc-83-paste-picture.md)

---

**Last Updated:** 2026-11-17
**Pattern:** The existing video and resource actions, gathered in one menu
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
