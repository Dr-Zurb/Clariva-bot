# Task soc-58: The sheet locks the control

## 📋 Task Overview

The editor still opens the doctor’s sheet. A check that is off leaves that control on the sheet, looking locked, and doing nothing. **Cut** is the sheet they have today. **Write** unlocks the script. **Schedule** unlocks the phone caption and the time.

**Program / Phase:** social-assist · Phase 18 (what the editor may do)
**Batch:** [`plan-p18-social-assist-editor-powers-batch.md`](../plan-p18-social-assist-editor-powers-batch.md)
**Execution order:** [`EXECUTION-ORDER-p18-social-assist-editor-powers.md`](./EXECUTION-ORDER-p18-social-assist-editor-powers.md)
**Estimated Time:** 4 hours
**Status:** ✅ **COMPLETED** 2026-11-11. The same sheet locks the file, the script, or the time when that check is off. Mark ready and Post stay off the sheet.

**Change Type:**
- [x] **Update existing** — the editor’s use of the doctor’s sheet

**Current State:**
- ✅ **What exists:** The editor’s card mounts the doctor’s sheet. Draft, Resources, and Review are that sheet. **Next cut** is on Review. The note is readable and cannot be edited. Title, format, the shelf’s add and remove, save, **Hand to editor**, **Mark ready**, and **Post** do nothing for the editor. The file, scrap, and frame addresses come from the editor’s own reads.
- ❌ **What's missing:** Locks that follow the three checks, instead of one lock for every editor.
- ⚠️ **Notes:** Depends on `soc-55` for the checks and on `soc-57` for the refusal. A locked control is not the real lock. The API is. Do not load a file address when **Cut** is off.

**Scope Guard:**
- Expected files touched: the editor card page, the sheet’s editor locks, and their tests
- Do not add a second sheet
- Do not show **Mark ready**, **Post**, or **Hand to editor**
- Do not let the editor edit the note
- The Instagram status call stays off this sheet, as it is today

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** N — this task shows locks. The writes are `soc-57`
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No. Do not log the note, the caption, the script, or a file address
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The three sheets
- [ ] 1.1 **Write** on, **Cut** off: the script fields can be edited. The video, the shelf, and the thread show a lock and do not load
- [ ] 1.2 **Cut** only: the sheet matches today. The script, the caption, and the time stay locked. **Next cut** stays
- [ ] 1.3 **Cut** and **Schedule**: the caption and the time can be set. The card is not marked ready from this sheet
- [ ] 1.4 All three: script, cut, caption, and time. **Mark ready** and **Post** stay absent

### 2. A locked control
- [ ] 2.1 A locked control stays visible
- [ ] 2.2 Using it does not call the refused route
- [ ] 2.3 Without **Cut**, the page does not request the file, a scrap, or a frame
- [ ] 2.4 The note stays readable and stays uneditable for every mix

### 3. Verification
- [ ] 3.1 A test with **Cut** only still shows **Next cut** and does not show **Mark ready**
- [ ] 3.2 A test with **Write** only does not request a file address
- [ ] 3.3 A test with **Schedule** can set a time and does not show **Post**

---

## 📁 Files to Create/Update

- ⚠️ The editor card page that already mounts the doctor’s sheet
- ⚠️ The sheet locks that currently treat every editor the same
- ⚠️ The editor card test

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-20 and EL-21.
- One sheet. The thread stays the editor’s routes when **Cut** is on.
- Read the checks from the editor session `soc-55` already returns. Do not trust a checkbox the browser drew.

---

## ✅ Acceptance & Verification Criteria

- [ ] Each mix in the batch plan matches the sheet
- [ ] A locked control does not call the API
- [ ] **Mark ready** and **Post** stay off the sheet

---

## 🔗 Related Tasks

- [`task-soc-56-staff-checks.md`](./task-soc-56-staff-checks.md) — where the doctor sets the checks
- [`task-soc-57-card-refuses.md`](./task-soc-57-card-refuses.md) — the refusal behind the lock

---

**Last Updated:** 2026-11-11
**Pattern:** The doctor’s sheet, with a lock per check
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
