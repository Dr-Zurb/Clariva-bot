# Task soc-45: Cards with you lists those cards

## 📋 Task Overview

**Cards with you** lists the Making cards handed to the signed-in editor. Another editor of the same doctor does not see them. A card that only has a typed name is not on the list.

**Program / Phase:** social-assist · Phase 15 (the card they were given)
**Batch:** [`plan-p15-social-assist-editor-card-batch.md`](../plan-p15-social-assist-editor-card-batch.md)
**Execution order:** [`EXECUTION-ORDER-p15-social-assist-editor-card.md`](./EXECUTION-ORDER-p15-social-assist-editor-card.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-06. The list is coded. A signed-in walk is the gate.

**Change Type:**
- [x] **Update existing** — `/editor` already says there is nothing there yet

**Current State:**
- ✅ **What exists:** The empty home, and a session check that signs a suspended or unlinked editor out. Doctor card routes reject this role.
- ❌ **What's missing:** A read of the cards handed to this login, and those titles on the page.
- ⚠️ **Notes:** Do not play the file here. That is `soc-46`. Do not include the note, the caption, or the thread.

**Scope Guard:**
- Expected files touched: one editor read, the home page, and their tests
- Do not open doctor card routes to this role
- Do not add a policy on a patient table. If one is required, stop
- A receptionist still reaches `/desk`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — titles of Making cards handed to this editor
- [x] **RLS verified?** Y — same service-role read as the editor session. No new policy.
- [x] **Any PHI in logs?** No. Do not log the title or the note.
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The read
- [x] 1.1 The signed-in editor can read the Making cards handed to their login
- [x] 1.2 A card handed to someone else, a card that only has a typed name, and a card that is not Making are absent
- [x] 1.3 The read has the title and nothing of the note, the caption, visit counts, or the thread
- [x] 1.4 A suspended or missing link is refused, and the page signs them out

### 2. The page
- [x] 2.1 Each handed card shows its title
- [x] 2.2 With none, the page still says there is nothing there yet
- [x] 2.3 The page has no board, no **Mark ready**, no message box, and no upload

### 3. Verification
- [x] 3.1 A test returns only this editor’s Making cards and omits the note
- [x] 3.2 A test renders the titles, and renders the empty line when the list is empty

---

## 📁 Files to Create/Update

- ⚠️ An editor read beside the existing editor session
- ⚠️ `frontend/components/editor/EditorHome.tsx` and its test
- ⚠️ [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-9 and EL-10.
- The row may lead to the open page `soc-46` adds. This task does not play the file.
- Do not mount the doctor’s board or Review.

---

## ✅ Acceptance & Verification Criteria

- [x] The editor sees only the Making cards handed to them
- [x] The note is not in the read and not on the page
- [x] The empty line remains when nothing has been handed over

---

## 🔗 Related Tasks

- [`task-soc-44-handoff-person.md`](./task-soc-44-handoff-person.md)
- [`task-soc-46-open-card.md`](./task-soc-46-open-card.md)
- [`task-soc-42-empty-home.md`](../../p14-editor-login/Tasks/task-soc-42-empty-home.md)

---

**Last Updated:** 2026-11-06
**Status:** ✅ COMPLETED
