# Task soc-66: Day lines

## 📋 Task Overview

A small line sits between days in the thread: **Today**, **Yesterday**, then the weekday and date. The year shows only when it is not this year.

**Program / Phase:** social-assist · Phase 20 (the thread reads like a chat)
**Batch:** [`plan-p20-social-assist-thread-reads-batch.md`](../plan-p20-social-assist-thread-reads-batch.md)
**Execution order:** [`EXECUTION-ORDER-p20-social-assist-thread-reads.md`](./EXECUTION-ORDER-p20-social-assist-thread-reads.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** 2026-11-12. A day line sits above the first group of each day: Today, Yesterday, or a weekday and date. The year shows only in another year. An unsent line counts as today.

**Change Type:**
- [x] **Update existing** — the thread list on the review sheet

**Current State:**
- ✅ **What exists:** Each group has a time from `formatTime` (after `soc-65`).
- ❌ **What's missing:** A day. Lines from two days sit together.
- ⚠️ **Notes:** Use the browser’s time zone, as the times already do.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx`, `review-thread.ts`, and their tests
- The time under a line stays a time

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N
- [x] **RLS verified?** N/A — screen only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The label
- [ ] 1.1 A pure function in `review-thread.ts` turns a time and “now” into **Today**, **Yesterday**, or a weekday and date such as “Tue 10 Nov”
- [ ] 1.2 A date in another year adds the year
- [ ] 1.3 An unsent line counts as today

### 2. The thread
- [ ] 2.1 A day line sits above the first group of each day
- [ ] 2.2 It is muted and centered, and it does not scroll on its own

### 3. Verification
- [ ] 3.1 A test of the label: today, yesterday, last week, last year
- [ ] 3.2 A test across midnight: 23:59 and 00:01 get two day lines
- [ ] 3.3 A sheet test sees one day line per day

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/review-thread.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__/review-thread.test.ts`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-15.
- Reuse the date helpers in `lib/format-date` where they fit. Do not add a date library.

---

## ✅ Acceptance & Verification Criteria

- [ ] A thread that spans two days shows which line belongs to which day

---

## 🔗 Related Tasks

- [`task-soc-65-bubbles-say-who.md`](./task-soc-65-bubbles-say-who.md) — the groups this sits between

---

**Last Updated:** 2026-11-12
**Pattern:** The day line in a messaging app
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
