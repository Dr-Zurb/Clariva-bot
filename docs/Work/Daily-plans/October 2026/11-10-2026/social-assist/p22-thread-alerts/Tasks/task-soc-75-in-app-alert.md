# Task soc-75: An alert elsewhere in the app

## 📋 Task Overview

While the doctor is anywhere in the dashboard, a new editor line on a card shows a small alert: the editor replied on that card, with **Open**. The editor gets the same on their pages for a doctor line. No alert when that card’s sheet is already open. The alert never shows the words.

**Program / Phase:** social-assist · Phase 22 (the other person hears about it)
**Batch:** [`plan-p22-social-assist-thread-alerts-batch.md`](../plan-p22-social-assist-thread-alerts-batch.md)
**Execution order:** [`EXECUTION-ORDER-p22-social-assist-thread-alerts.md`](./EXECUTION-ORDER-p22-social-assist-thread-alerts.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-13. A new line from the other side shows one alert with the card title. The open sheet, your own line, and a repeat within a minute stay quiet. Gate `soc-76` is not walked.

**Change Type:**
- [x] **Create new** — one small listener and alert for each layout
- [x] **Update existing** — `app/dashboard/layout.tsx`, `app/editor/layout.tsx`

**Current State:**
- ✅ **What exists:** The watcher pattern that sets the login and joins again (`soc-60`). The read policy lets the doctor read their own lines and the handed editor read that card’s lines (`282`). Unread counts on the lists (`soc-71`). `service-reviews/ActionToast.tsx` draws its own alert.
- ❌ **What's missing:** Anything outside the sheet that hears a new line.
- ⚠️ **Notes:** The pushed row carries the line’s words. Use only the card id and who wrote it. Then ask the server for the card title if the alert needs it.

**Scope Guard:**
- Expected files touched: a small listener and alert under `components/dashboard/social/`, the two layouts, `social-cards.ts` for the watcher, and their tests
- One live connection per tab
- No sound, no browser notification, and no phone push
- Do not show the words

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/FRONTEND_COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — reads only
- [x] **RLS verified?** Y — the read policy from `282`. No change
- [x] **Any PHI in logs?** No. Do not log the pushed row
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Listening
- [ ] 1.1 The doctor’s dashboard listens once for new editor lines on that doctor’s cards
- [ ] 1.2 The editor’s pages listen once for new doctor lines on the cards handed to them
- [ ] 1.3 The login is set before joining, and the channel joins again after an error, as in `soc-60`
- [ ] 1.4 Only the card id and who wrote it are used from the pushed row

### 2. The alert
- [ ] 2.1 It names who replied and the card, with **Open**
- [ ] 2.2 **Open** opens that card’s sheet on Review
- [ ] 2.3 No alert when that card’s sheet is already open
- [ ] 2.4 Several lines on one card within a minute make one alert
- [ ] 2.5 It closes on its own after a few seconds, and can be closed by hand
- [ ] 2.6 Screen readers hear it once, without the words

### 3. Verification
- [ ] 3.1 A test: a new line from the other side on another card shows one alert
- [ ] 3.2 A test: a new line on the open card shows none
- [ ] 3.3 A test: your own line shows none
- [ ] 3.4 A test: the alert text does not contain the line’s words

---

## 📁 Files to Create/Update

- ❌ A listener and alert component under `frontend/components/dashboard/social/`
- ⚠️ `frontend/app/dashboard/layout.tsx`
- ⚠️ `frontend/app/editor/layout.tsx`
- ⚠️ `frontend/components/dashboard/social/social-cards.ts`
- ❌ Their tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-9 and CH-27.
- Reuse the alert pattern in `ActionToast.tsx`. Do not add a toast library.
- The card title is fine inside the app. It never goes in an email.

---

## ✅ Acceptance & Verification Criteria

- [ ] A doctor on the board knows within 2 seconds that the editor replied
- [ ] The alert never shows the words

---

## 🔗 Related Tasks

- [`task-soc-60-live-carries-login.md`](../../p19-thread-live/Tasks/task-soc-60-live-carries-login.md) — the watcher pattern
- [`task-soc-71-unread-counts.md`](../../p21-thread-seen/Tasks/task-soc-71-unread-counts.md) — the counts on the lists

---

**Last Updated:** 2026-11-13
**Pattern:** The review sheet’s watcher, one level up
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
