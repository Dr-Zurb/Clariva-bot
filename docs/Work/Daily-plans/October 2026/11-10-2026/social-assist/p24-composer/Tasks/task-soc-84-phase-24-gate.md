# Task soc-84: Phase 24 gate

## 📋 Task Overview

Walk the new bar with a dummy doctor, a dummy editor, and a dummy video. Confirm the menu, a line with a time and a frame, a pasted picture, and that the thread still follows new lines.

**Program / Phase:** social-assist · Phase 24 (the message box)
**Batch:** [`plan-p24-social-assist-composer-batch.md`](../plan-p24-social-assist-composer-batch.md)
**Execution order:** [`EXECUTION-ORDER-p24-social-assist-composer.md`](./EXECUTION-ORDER-p24-social-assist-composer.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `soc-81`…`83` when this gate starts.
- ❌ **What's missing:** A walk on both sheets.
- ⚠️ **Notes:** Dummy card and dummy files only. Do not post. Do not write an email or a password into this file.

**Scope Guard:**
- Do not connect Instagram
- Do not click **Next cut** unless the walk needs a second file, and then use a dummy file
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy card and dummy files. No patient record
- [x] **RLS verified?** N/A — no new table
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — clear the dummy handoff after the walk

---

## ✅ Task Breakdown

### 1. The doctor, on a video
- [ ] 1.1 The bar is one line. The moment, the stretch, and the frame sit under the player. **+** offers a resource if the shelf has one
- [ ] 1.2 The resource dropdown is gone. **Mark ready** is top right
- [ ] 1.3 A line with words, a time, and a frame sends. The thread moves to that line. Send is off again on an empty bar
- [ ] 1.4 Pasting a picture shows the short line and adds no frame

### 2. The editor
- [ ] 2.1 The same bar, with no **Mark ready**
- [ ] 2.2 A line from the editor arrives on the doctor’s open thread and the view follows it when the doctor is at the bottom

### 3. A photo, or a video with nothing to add
- [ ] 3.1 A photo card does not offer a moment or a frame
- [ ] 3.2 **+** is absent when there is nothing to add

### 4. Close
- [ ] 4.1 Clear the dummy card’s handoff
- [ ] 4.2 Mark this task, the batch gate, and the program index with the date of the walk

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan status, and the program index — the date of the walk only

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy files only. No patient face, no real clinic account.
- Do not post the card.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate in the plan is checked from this walk, not from the unit tests alone
- [ ] The program index names the walk date

---

## 🔗 Related Tasks

- [`task-soc-81-composer-bar.md`](./task-soc-81-composer-bar.md)
- [`task-soc-82-add-menu.md`](./task-soc-82-add-menu.md)
- [`task-soc-83-paste-picture.md`](./task-soc-83-paste-picture.md)

---

**Last Updated:** 2026-11-17
**Pattern:** A walk of the review bar on both sheets
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
