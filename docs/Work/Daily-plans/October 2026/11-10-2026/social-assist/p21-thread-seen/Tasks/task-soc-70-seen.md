# Task soc-70: Seen under your last line

## 📋 Task Overview

The review sheet moves the person’s read time when it is open, the tab is visible, and the thread is at the bottom. Your newest saved line shows **Sent**, then **Seen** with the time once the other side has read it. The change arrives live.

**Program / Phase:** social-assist · Phase 21 (seen and unread)
**Batch:** [`plan-p21-social-assist-thread-seen-batch.md`](../plan-p21-social-assist-thread-seen-batch.md)
**Execution order:** [`EXECUTION-ORDER-p21-social-assist-thread-seen.md`](./EXECUTION-ORDER-p21-social-assist-thread-seen.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-12. The open sheet marks the newest line read when it is visible and at the bottom, at most once every 5 seconds. Your newest saved line shows Sent, then Seen with the time. A read change wakes the sheet. The sheet asks the server.

**Change Type:**
- [x] **Update existing** — the review sheet and the live watcher

**Current State:**
- ✅ **What exists:** The read routes and `reads` on the turn lists (`soc-69`). The watcher carries the login and joins again after an error (`soc-60`). The sheet knows whether it is at the bottom; **Latest** uses that.
- ❌ **What's missing:** A call that moves the read time. **Sent** and **Seen**. A live wake when the other side reads.
- ⚠️ **Notes:** The sheet must not mark anything read while hidden or scrolled up.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx`, `social-cards.ts`, the editor’s load and send wiring in `SocialCardPanel.tsx` only if a call has to be passed through, and their tests
- Only your newest saved line shows the state
- No server change

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the person’s read time, through the API
- [x] **RLS verified?** Y — the read policy from `soc-69`. The client writes through the API only
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Marking read
- [ ] 1.1 When the sheet is open, visible, and at the bottom, it sends the time of the newest line on screen
- [ ] 1.2 At most one call every 5 seconds
- [ ] 1.3 Nothing while hidden or scrolled up
- [ ] 1.4 Scrolling back to the bottom, or the tab becoming visible at the bottom, sends one call
- [ ] 1.5 A failed call is dropped quietly. The next one carries a newer time

### 2. Sent and Seen
- [ ] 2.1 Your newest saved line shows **Sent**
- [ ] 2.2 When the other side’s read time is at or after it, it shows **Seen** and that time
- [ ] 2.3 Unsent lines show nothing new. Retry stays

### 3. Live
- [ ] 3.1 The watcher also wakes the sheet when this card’s read rows change, with the login set first, as in `soc-60`
- [ ] 3.2 The wake asks the server. It does not read the pushed row

### 4. Verification
- [ ] 4.1 A test: visible and at the bottom sends one call. Hidden sends none. Scrolled up sends none
- [ ] 4.2 A test with fake timers: two calls within 5 seconds fold into one
- [ ] 4.3 A test: **Sent** turns into **Seen** when the other side’s time passes your line
- [ ] 4.4 A test: only the newest saved line shows the state

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts` — the two read calls, the watcher
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/watch-turns.test.ts`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-20 and CH-21.
- One watcher per sheet. Listen to the lines and the read rows on the same connection if the library allows it.
- **Sent** and **Seen** use the muted size of the time.

---

## ✅ Acceptance & Verification Criteria

- [ ] The other side’s **Seen** appears within 2 seconds of a read
- [ ] A hidden or scrolled-up sheet never marks a line read

---

## 🔗 Related Tasks

- [`task-soc-69-read-times.md`](./task-soc-69-read-times.md) — the routes
- [`task-soc-72-new-divider.md`](./task-soc-72-new-divider.md) — the divider uses the read time

---

**Last Updated:** 2026-11-12
**Pattern:** The read cursor in `TextConsultRoom.tsx`, on the server instead of the client
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
