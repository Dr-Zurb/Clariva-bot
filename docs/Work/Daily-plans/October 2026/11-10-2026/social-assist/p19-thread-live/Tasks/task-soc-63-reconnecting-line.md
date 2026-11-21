# Task soc-63: Say when the sheet is reconnecting

## 📋 Task Overview

A quiet line in the thread header says “Reconnecting…” when live has been down for more than 2 seconds. With no network it says the person is offline. When live is up, nothing shows.

**Program / Phase:** social-assist · Phase 19 (every line arrives)
**Batch:** [`plan-p19-social-assist-thread-live-batch.md`](../plan-p19-social-assist-thread-live-batch.md)
**Execution order:** [`EXECUTION-ORDER-p19-social-assist-thread-live.md`](./EXECUTION-ORDER-p19-social-assist-thread-live.md)
**Estimated Time:** 2 hours
**Status:** ✅ **COMPLETED** 2026-11-12. “Reconnecting…” shows after 2 seconds down and clears on its own. Offline has its own line.

**Change Type:**
- [x] **Update existing** — the thread header on the review sheet

**Current State:**
- ✅ **What exists:** The doctor’s thread header says who the card is with. The status from `soc-60` is in state. `TextConsultRoom.tsx` holds its “Reconnecting…” badge back for 1200 ms so it does not flash.
- ❌ **What's missing:** Any sign on the review sheet that live is down.
- ⚠️ **Notes:** Sends go through the API, not the live connection. A failed send already stays unsent with Retry. Do not change that.

**Scope Guard:**
- Expected files touched: `SocialCardReview.tsx` and its test
- No banner across the page and no toast
- The editor’s header text is `soc-65`. This task only adds the status line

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

### 1. The line
- [ ] 1.1 “Reconnecting…” shows when the status has not been `live` for 2 seconds
- [ ] 1.2 “You’re offline. New lines will load when you’re back.” shows while the browser is offline
- [ ] 1.3 Nothing shows while live is up
- [ ] 1.4 The line sits in the header row, so the thread does not jump when it appears
- [ ] 1.5 Screen readers hear the change once. Use a polite live region

### 2. Verification
- [ ] 2.1 A test with status `connecting` for 1 second sees no line
- [ ] 2.2 A test with status `connecting` for 2.5 seconds sees the line
- [ ] 2.3 A test sees the line clear when the status returns to `live`
- [ ] 2.4 A test offline sees the offline line

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/__tests__/SocialCardReview.test.tsx`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-11.
- Muted text, the size of the time under a line. It reads as a note, not an alarm.
- Use the theme tokens. No new color.

---

## ✅ Acceptance & Verification Criteria

- [ ] A short blip shows nothing
- [ ] A real drop shows the line, and it clears on its own

---

## 🔗 Related Tasks

- [`task-soc-60-live-carries-login.md`](./task-soc-60-live-carries-login.md) — the status

---

**Last Updated:** 2026-11-12
**Pattern:** The text consult “Reconnecting…” badge
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
