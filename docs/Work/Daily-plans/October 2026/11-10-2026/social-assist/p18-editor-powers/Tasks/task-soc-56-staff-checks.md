# Task soc-56: Staff shows the checks

## 📋 Task Overview

Add editor and Edit on an editor row show **Write**, **Cut**, and **Schedule**. A new editor starts with **Cut** on. The row shows which checks are on. A desk login keeps the desk checks it already has.

**Program / Phase:** social-assist · Phase 18 (what the editor may do)
**Batch:** [`plan-p18-social-assist-editor-powers-batch.md`](../plan-p18-social-assist-editor-powers-batch.md)
**Execution order:** [`EXECUTION-ORDER-p18-social-assist-editor-powers.md`](./EXECUTION-ORDER-p18-social-assist-editor-powers.md)
**Estimated Time:** 3 hours
**Status:** ✅ **COMPLETED** 2026-11-11. Add editor and Edit show Write, Cut, and Schedule. Cut starts on. A desk row keeps its own jobs.

**Change Type:**
- [x] **Update existing** — the Staff page

**Current State:**
- ✅ **What exists:** Add editor asks for an email and a display name. The editor row is a pill that says Editor. Edit is hidden. Suspend and delete are there. Desk rows already use checkboxes for their jobs. The copy under Add editor says they sign in and see Content cards, and that this is not a desk login.
- ❌ **What's missing:** The three checks, Edit on an editor row, and pills for the checks that are on.
- ⚠️ **Notes:** Depends on `soc-55`. Do not show Vitals, Reception, or the other desk jobs on an editor. Do not show these three checks on a desk login.

**Scope Guard:**
- Expected files touched: the Staff page and its test
- Do not change suspend, delete, or the one-time password
- Do not change the receptionist row
- The card is `soc-57` and `soc-58`

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the checks saved by `soc-55`
- [x] **RLS verified?** Y — no new policy. This task only shows the save
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Add editor
- [ ] 1.1 The form shows **Write**, **Cut**, and **Schedule**
- [ ] 1.2 **Cut** starts on
- [ ] 1.3 Saving with all three off is refused, with the same “choose at least one” idea the desk form already uses
- [ ] 1.4 The line that this is not a desk login stays

### 2. The row
- [ ] 2.1 An editor row can be edited
- [ ] 2.2 Edit shows the three checks, and not the desk jobs
- [ ] 2.3 The row shows a pill for each check that is on
- [ ] 2.4 An editor that was saved with an empty list shows **Cut**
- [ ] 2.5 A desk row still shows its own jobs, and does not show these three

### 3. Verification
- [ ] 3.1 A test adds an editor with **Cut** on and sees that pill
- [ ] 3.2 A test refuses a save with every check off
- [ ] 3.3 A test edits an editor and does not offer a desk job

---

## 📁 Files to Create/Update

- ⚠️ The Staff page that already has Add editor
- ⚠️ The Staff page test

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-17 and EL-18.
- Reuse the checkbox pattern the desk form already uses. Do not invent a second staff page.
- The labels are **Write**, **Cut**, and **Schedule**.

---

## ✅ Acceptance & Verification Criteria

- [ ] A doctor can set any non-empty mix on add and on edit
- [ ] An existing editor shows **Cut**
- [ ] A desk login is unchanged

---

## 🔗 Related Tasks

- [`task-soc-55-editor-powers.md`](./task-soc-55-editor-powers.md) — the save this screen calls
- [`task-soc-58-sheet-locks.md`](./task-soc-58-sheet-locks.md) — the card that follows the checks

---

**Last Updated:** 2026-11-11
**Pattern:** The desk checkboxes, on the editor form only
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
