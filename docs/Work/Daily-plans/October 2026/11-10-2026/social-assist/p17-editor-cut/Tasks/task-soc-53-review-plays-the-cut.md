# Task soc-53: Review plays the new file

## 📋 Task Overview

The editor’s page can choose the next file. After it lands, that page plays it. The doctor’s Review plays it the next time that card is opened. **Mark ready** stays on the doctor’s screen.

**Program / Phase:** social-assist · Phase 17 (the cut comes back)
**Batch:** [`plan-p17-social-assist-editor-cut-batch.md`](../plan-p17-social-assist-editor-cut-batch.md)
**Execution order:** [`EXECUTION-ORDER-p17-social-assist-editor-cut.md`](./EXECUTION-ORDER-p17-social-assist-editor-cut.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-07. The editor’s page can choose the next file and plays it. A refused or failed upload leaves the current file. The doctor’s Review already loads the card’s file the next time that card is opened.

**Change Type:**
- [x] **Update existing** — the editor’s open page, and the player Review already has

**Current State:**
- ✅ **What exists:** The editor’s page plays the current file, lists Resources, and hosts the review box. **Mark ready** is hidden there. The doctor’s Review plays the card’s file and still has **Mark ready**. The doctor’s board already has a control that attaches a file.
- ✅ **What's missing:** Nothing in this task. The signed-in walk is `soc-54`.
- ⚠️ **Notes:** `soc-52` is the write. This task does not add a route. Do not grow the doctor’s card sheet for this control.

**Scope Guard:**
- Expected files touched: the editor’s open page, the shared review player only if the new file has to show there, and their tests
- Do not add **Mark ready**, a caption field, or a post control for the editor
- Do not add a second board or a live subscription
- Do not log the path

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — this task shows a file `soc-52` already stored
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The editor’s page
- [x] 1.1 The editor can choose the next file on the card they were given
- [x] 1.2 A file that is not a JPEG, PNG, WebP, MP4, or MOV is refused before the upload starts
- [x] 1.3 After the file lands, the same page plays it, including when a file was already there
- [x] 1.4 A failed upload leaves the current file in place, and the page says the upload did not land
- [x] 1.5 **Mark ready**, the caption, and Post stay off this page

### 2. The doctor’s Review
- [x] 2.1 The next time the doctor opens that card, Review plays the new file
- [x] 2.2 The card is still in Making on the same board
- [x] 2.3 **Mark ready** is still the doctor’s

### 3. Verification
- [x] 3.1 A test shows the new file on the editor’s page after a successful upload
- [x] 3.2 A test leaves the previous player in place when the upload fails
- [x] 3.3 A test keeps **Mark ready** off the editor’s page and on the doctor’s Review

---

## 📁 Files to Create/Update

- ⚠️ The editor’s open page — the control for the next file
- ⚠️ The doctor’s Review only if the open card must load the replaced file
- ⚠️ Tests for both pages

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-16.
- Reuse the player Review already has. Do not build a second one.
- The control lives on the editor’s page. Do not add it to the doctor’s card sheet.
- No live subscription. The doctor sees the file the next time Review loads the card.

---

## ✅ Acceptance & Verification Criteria

- [x] The editor can put a file on the card and play it on that page
- [x] The doctor’s Review plays that file the next time the card is opened
- [x] **Mark ready** stays the doctor’s

---

## 🔗 Related Tasks

- [`task-soc-52-editor-puts-the-file.md`](./task-soc-52-editor-puts-the-file.md)
- [`task-soc-50-two-sides.md`](../../p16-editor-thread/Tasks/task-soc-50-two-sides.md)
- [`task-soc-54-phase-17-gate.md`](./task-soc-54-phase-17-gate.md)

---

**Last Updated:** 2026-11-07
**Status:** ✅ COMPLETED
