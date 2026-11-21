# Task soc-101: Old times on old cuts

## 📋 Task Overview

A time in a message from an older cut no longer moves the current video. It opens that message's frame, or says the old cut is not kept.

**Program / Phase:** social-assist · Phase 27 (round history)
**Batch:** [`plan-p27-social-assist-round-history-batch.md`](../plan-p27-social-assist-round-history-batch.md)
**Execution order:** [`EXECUTION-ORDER-p27-social-assist-round-history.md`](./EXECUTION-ORDER-p27-social-assist-round-history.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-18. A time on an older cut opens its saved frame, or says only the latest cut is kept. The current cut still seeks.

**Change Type:**
- [ ] **Update existing** — time chips and change-row times on the review sheet

**Current State:**
- ✅ **What exists:** `soc-100` when this task starts. A time on a line seeks the current file. A line can carry a frame, and tapping it opens that frame. Lines from phase 26 store their cut. Replacing a file deletes the previous one.
- ❌ **What's missing:** A time that knows its cut is gone.
- ⚠️ **Notes:** Do not restore or keep older files.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- A line with no cut keeps today's seek

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N — older files stay deleted

---

## ✅ Task Breakdown

### 1. The current cut
- [ ] 1.1 A time on a line from the current cut still seeks, as it does today
- [ ] 1.2 A line with no stored cut still seeks, as it does today

### 2. An older cut
- [ ] 2.1 A time on a line from an older cut does not seek
- [ ] 2.2 When that line has a frame, tapping the time opens the frame
- [ ] 2.3 When it has no frame, the sheet says **This was Cut 1. Only the latest cut is kept.** The cut number is the line's own
- [ ] 2.4 A change row that points at that line follows the same rule

### 3. Verification
- [ ] 3.1 Current cut seeks. A line with no cut seeks
- [ ] 3.2 An older cut with a frame opens the frame and does not seek
- [ ] 3.3 An older cut with no frame shows the note and does not seek

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-47.
- Do not add a player for a file that has been deleted.

---

## ✅ Acceptance & Verification Criteria

- [ ] An old time never moves the current video
- [ ] The saved frame of that old moment still opens

---

## 🔗 Related Tasks

- [`task-soc-100-round-dividers.md`](./task-soc-100-round-dividers.md) — where the old line sits

---

**Last Updated:** 2026-11-18
**Pattern:** The frame open already on a message.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
