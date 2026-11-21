# Task soc-78: Open sheets follow the card

## 📋 Task Overview

An open sheet that hears a change signal asks the server for the card. A new cut loads on the doctor’s Review, or waits behind **Load** when the box already has times. New words appear on Draft without overwriting a field someone is typing in. When the handoff ends, the editor’s sheet locks and keeps the unsent draft visible.

**Program / Phase:** social-assist · Phase 23 (the card stays in step, optional)
**Batch:** [`plan-p23-social-assist-card-in-step-batch.md`](../plan-p23-social-assist-card-in-step-batch.md)
**Execution order:** [`EXECUTION-ORDER-p23-social-assist-card-in-step.md`](./EXECUTION-ORDER-p23-social-assist-card-in-step.md)
**Estimated Time:** 5 hours
**Status:** ✅ **COMPLETED** 2026-11-13. An empty box loads the new cut. A time in the box waits for Load. A focused field is not overwritten. A missing card locks the editor’s sheet and keeps the draft. Gate `soc-80` is not walked.

**Change Type:**
- [x] **Update existing** — the review sheet, the Draft fields, and the editor’s sheet

**Current State:**
- ✅ **What exists:** Signals (`soc-77`). The watcher pattern (`soc-60`). Review plays the file from the card it loaded. A time in a line belongs to the file that was playing. The editor’s sheet already locks controls a check leaves off (phase 18).
- ❌ **What's missing:** Any reaction to a change made by the other person while the sheet is open.
- ⚠️ **Notes:** `SocialCardPanel.tsx` is already very large. Put the listening in a small hook. Add only the wiring to the panel.

**Scope Guard:**
- Expected files touched: a small hook under `components/dashboard/social/`, `SocialCardReview.tsx`, the Draft wiring and the editor lock in `SocialCardPanel.tsx`, `social-cards.ts`, and their tests
- No merged editing. Last save wins, with the notice
- No server change beyond `soc-77`

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_ARCHITECTURE.md](../../../../../../../Reference/engineering/architecture/FRONTEND_ARCHITECTURE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — reads only
- [x] **RLS verified?** Y — the read policy from `soc-77`
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Listening
- [ ] 1.1 One listener per open sheet hears this card’s signals, with the login set first, as in `soc-60`
- [ ] 1.2 A signal asks the server for the card. The pushed row is not shown

### 2. A new cut
- [ ] 2.1 With no times in the box, the doctor’s Review loads the new file and shows **New cut** on the player
- [ ] 2.2 With times in the box, it shows **New cut · Load**, and loads only when clicked
- [ ] 2.3 The words and frames in the box stay

### 3. New words
- [ ] 3.1 New script or caption appears on Draft
- [ ] 3.2 If the person is typing in that field, it is not overwritten. They see that the other person changed it, with **Load**

### 4. Handoff ended
- [ ] 4.1 A handoff or stage signal that leaves the card not found locks the editor’s sheet: “This card is back with the doctor.”
- [ ] 4.2 Send is off. The unsent draft stays visible so it can be copied
- [ ] 4.3 A thread reload that comes back not found locks it the same way
- [ ] 4.4 The editor can go back to their card list from the notice

### 5. Verification
- [ ] 5.1 A test: a file signal with an empty box loads the new file
- [ ] 5.2 A test: a file signal with a time in the box waits for **Load**
- [ ] 5.3 A test: a words signal does not overwrite a field in focus
- [ ] 5.4 A test: a not-found card locks the editor’s sheet and keeps the draft

---

## 📁 Files to Create/Update

- ❌ A small hook under `frontend/components/dashboard/social/`
- ⚠️ `frontend/components/dashboard/social/SocialCardReview.tsx`
- ⚠️ `frontend/components/dashboard/social/SocialCardPanel.tsx` — wiring only
- ⚠️ `frontend/components/dashboard/social/social-cards.ts`
- ❌ Their tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-29 and CH-30.
- A time belongs to the file that was playing (editor.md). Do not move a draft’s times onto a new cut.

---

## ✅ Acceptance & Verification Criteria

- [ ] The doctor sees the new cut without a refresh
- [ ] The editor knows the card went back before they try to send

---

## 🔗 Related Tasks

- [`task-soc-77-change-signals.md`](./task-soc-77-change-signals.md)
- [Phase 17](../../p17-editor-cut/) — the next cut

---

**Last Updated:** 2026-11-13
**Pattern:** The review sheet’s watcher, for the card
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
