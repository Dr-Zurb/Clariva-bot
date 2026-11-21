# Task soc-61: Catch up without the live connection

## 📋 Task Overview

The review sheet catches up even when live misses a wake. It reloads when the window gets focus and when the network comes back, not only when the tab becomes visible. While it is open and visible, it also checks on a slow timer.

**Program / Phase:** social-assist · Phase 19 (every line arrives)
**Batch:** [`plan-p19-social-assist-thread-live-batch.md`](../plan-p19-social-assist-thread-live-batch.md)
**Execution order:** [`EXECUTION-ORDER-p19-social-assist-thread-live.md`](./EXECUTION-ORDER-p19-social-assist-thread-live.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** 2026-11-12. The sheet reloads on focus and when the network returns. A hidden tab does not check. A visible sheet checks every 30 seconds while live is down, and every 2 minutes while it is up.

**Change Type:**
- [x] **Update existing** — the load effect on the review sheet

**Current State:**
- ✅ **What exists:** The sheet reloads on `visibilitychange`. Reloads go through one `pull` with a running and pending guard, so two wakes during one load make one more load. The merge keeps lines by id.
- ❌ **What's missing:** A reload on `focus` and on `online`. A slow check while the sheet is open.
- ⚠️ **Notes:** Depends on the status from `soc-60`. Each check is one list call. `soc-62` makes that call ask only for new lines.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- No change to the server
- No check while the tab is hidden

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — reads only
- [x] **RLS verified?** Y — no change. The list goes through the API as today
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Wakes
- [ ] 1.1 Window `focus` reloads once
- [ ] 1.2 `online` reloads once
- [ ] 1.3 `visibilitychange` to visible still reloads once
- [ ] 1.4 Wakes that land during a load fold into one more load

### 2. The slow check
- [ ] 2.1 While the sheet is open and visible, check every 30 seconds when the status is not `live`
- [ ] 2.2 Check every 2 minutes when the status is `live`
- [ ] 2.3 Stop while the tab is hidden. Start again when it is visible
- [ ] 2.4 Stop when the sheet closes

### 3. Verification
- [ ] 3.1 A test sees one reload on `focus` and one on `online`
- [ ] 3.2 A test with fake timers sees a check at 30 seconds while `off`, and at 2 minutes while `live`
- [ ] 3.3 A test sees no check while hidden
- [ ] 3.4 A test sends two wakes during one load and sees one more load

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-11.
- Reuse the existing `pull` and its guard. Do not add a second loader.
- A line is never lost. At worst it is late by one slow check.

---

## ✅ Acceptance & Verification Criteria

- [ ] With live off on purpose, a line from the other side appears within 30 seconds without a click
- [ ] A hidden tab makes no calls

---

## 🔗 Related Tasks

- [`task-soc-60-live-carries-login.md`](./task-soc-60-live-carries-login.md) — the status this reads
- [`task-soc-62-only-new-lines.md`](./task-soc-62-only-new-lines.md) — makes each check small

---

**Last Updated:** 2026-11-12
**Pattern:** The visibility reload already on the sheet
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
