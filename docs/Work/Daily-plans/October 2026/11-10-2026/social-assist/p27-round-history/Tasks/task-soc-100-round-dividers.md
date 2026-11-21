# Task soc-100: Dividers and folded rounds

## 📋 Task Overview

The thread shows a divider for each step and folds older rounds. The change list folds by round the same way.

**Program / Phase:** social-assist · Phase 27 (round history)
**Batch:** [`plan-p27-social-assist-round-history-batch.md`](../plan-p27-social-assist-round-history-batch.md)
**Execution order:** [`EXECUTION-ORDER-p27-social-assist-round-history.md`](./EXECUTION-ORDER-p27-social-assist-round-history.md)
**Estimated Time:** 8 hours
**Status:** ✅ **COMPLETED** 2026-11-18. Dividers render once a timeline exists. Earlier cuts fold. An unread earlier cut stays open. A card with no steps keeps today’s thread.

**Change Type:**
- [ ] **Update existing** — the shared review sheet

**Current State:**
- ✅ **What exists:** `soc-99` when this task starts. The review thread already groups lines by day, marks unread lines, and keeps its place on scroll. A `rounds` wake from phase 26 re-reads the card.
- ❌ **What's missing:** Dividers and folding.
- ⚠️ **Notes:** Lines saved before phase 26 have no cut. They sit above the first divider.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test, and the social card client for the timeline read
- Do not change the message bar
- The thread column does not use a full height inside a stacked column

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N
- [ ] **RLS verified?** N/A
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Dividers
- [ ] 1.1 Steps and lines of this handoff, in time order
- [ ] 1.2 The divider texts from CH-45: a cut with its date, a sent round with its change count, an extra round, a cut nobody requested, and a doctor's file
- [ ] 1.3 Lines with no cut stay above the first divider

### 2. Folding the thread
- [ ] 2.1 Rounds before the current one fold to one line: the round, how many changes, how many messages
- [ ] 2.2 Tap opens that round. The current round stays open
- [ ] 2.3 A folded round that has unread lines opens itself

### 3. Folding the list
- [ ] 3.1 Rows group by round. Older rounds fold to **Round N · X of Y done**
- [ ] 3.2 The current round's rows stay open

### 4. Live
- [ ] 4.1 A `rounds` wake adds the new divider without a reload

### 5. Verification
- [ ] 5.1 Dividers in order, including an extra round and a cut nobody requested
- [ ] 5.2 An older round folds and opens. A round with an unread line starts open
- [ ] 5.3 The change list folds the same way
- [ ] 5.4 Scroll-to-bottom and the message bar tests still pass

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-45 and CH-46.
- Keep CH-18…23. Folding must not jump the scroll away from the latest line.

---

## ✅ Acceptance & Verification Criteria

- [ ] The current round is the only one open, unless an older one has unread lines
- [ ] A new step appears on the other open sheet without a reload

---

## 🔗 Related Tasks

- [`task-soc-99-timeline-routes.md`](./task-soc-99-timeline-routes.md) — the read
- [`task-soc-101-old-times.md`](./task-soc-101-old-times.md) — times inside a folded round

---

**Last Updated:** 2026-11-18
**Pattern:** The day separators already in the thread.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
