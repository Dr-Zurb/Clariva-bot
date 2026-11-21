# Task soc-46: Open the file and Resources

## 📋 Task Overview

The editor opens one card from **Cards with you**. It plays the file already on that card and shows Resources. It does not show the note, and it has no message box, no upload, and no **Mark ready**.

**Program / Phase:** social-assist · Phase 15 (the card they were given)
**Batch:** [`plan-p15-social-assist-editor-card-batch.md`](../plan-p15-social-assist-editor-card-batch.md)
**Execution order:** [`EXECUTION-ORDER-p15-social-assist-editor-card.md`](./EXECUTION-ORDER-p15-social-assist-editor-card.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-06. Opening the file and Resources is coded. A signed-in walk is the gate.

**Change Type:**
- [x] **Update existing** — the doctor already plays the card file and opens Resources

**Current State:**
- ✅ **What exists:** A signed read for the card file, including a playable copy when the browser cannot play the original. Resources are the scraps on that card, each with a signed read for the doctor. Those doctor routes reject an editor.
- ❌ **What's missing:** The same file and the same shelf, for the editor the card was handed to, on a page under `/editor`.
- ⚠️ **Notes:** Do not build a second uploader or a second transcode path. Do not read the thread.

**Scope Guard:**
- Expected files touched: the editor read for one card, one page under `/editor`, and their tests
- The editor cannot add or remove a Resource
- Do not log file paths
- If a new policy on a patient table is required, stop

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the file and Resources on a card this editor was given
- [x] **RLS verified?** Y — service role, and only when the card is handed to this login. No new policy.
- [x] **Any PHI in logs?** No. Do not log paths, the title, or the note.
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The read
- [x] 1.1 The editor can open a Making card handed to their login
- [x] 1.2 A card handed to someone else, or a card that only has a typed name, is refused
- [x] 1.3 The read plays the file the doctor already plays, video or photo
- [x] 1.4 Resources are the shelf already on the card. The editor can open one. They cannot add or remove one
- [x] 1.5 The read does not include the note, the caption, or the thread

### 2. The page
- [x] 2.1 The page shows the title, the file, and Resources
- [x] 2.2 A card with no file says there is no file yet, and Resources still show
- [x] 2.3 There is no message box, no upload, no caption field, and no **Mark ready**. Phase 16 adds the review box on this page and still hides **Mark ready**
- [x] 2.4 The page stays under the editor home. `/desk`, `/dashboard`, and `/admin` still send them back

### 3. Verification
- [x] 3.1 A test allows this editor and refuses another editor
- [x] 3.2 A test renders the file and Resources, and finds no message box, upload, or **Mark ready**
- [x] 3.3 A test renders the empty-file line

---

## 📁 Files to Create/Update

- ⚠️ The editor read for one handed card, reusing the existing file read
- ⚠️ A page under `/editor` reached from the list in `soc-45`
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-9 and EL-10.
- Do not mount `SocialCardPanel` or Review. Those belong to the doctor.
- Do not write a turn. That is phase 16.
- Do not upload a cut. That is phase 17.

---

## ✅ Acceptance & Verification Criteria

- [x] The editor can play the file and open Resources on a card they were given
- [x] Another editor cannot open it
- [x] The note, the message box, upload, and **Mark ready** are absent

---

## 🔗 Related Tasks

- [`task-soc-45-cards-list.md`](./task-soc-45-cards-list.md)
- [`task-soc-44-handoff-person.md`](./task-soc-44-handoff-person.md)

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
