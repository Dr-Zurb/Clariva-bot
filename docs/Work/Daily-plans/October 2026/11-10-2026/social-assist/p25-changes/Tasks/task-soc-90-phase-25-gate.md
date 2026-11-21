# Task soc-90: Phase 25 gate

## 📋 Task Overview

Walk the change list with a dummy doctor, a dummy editor, and a dummy video. Confirm a row from a message, a tick, a new cut, and **Mark ready** with a row still open.

**Program / Phase:** social-assist · Phase 25 (the change list)
**Batch:** [`plan-p25-social-assist-changes-batch.md`](../plan-p25-social-assist-changes-batch.md)
**Execution order:** [`EXECUTION-ORDER-p25-social-assist-changes.md`](./EXECUTION-ORDER-p25-social-assist-changes.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `soc-85`…`89` when this gate starts.
- ❌ **What's missing:** A walk on both sheets.
- ⚠️ **Notes:** Dummy card and dummy files only. Do not post. Do not write an email or a password into this file. Apply migration `285` before the walk.

**Scope Guard:**
- Do not connect Instagram
- Use a dummy file for **Next cut**
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy card, dummy files, and dummy change rows. No patient record
- [x] **RLS verified?** N/A — the policy is from `soc-85`
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — clear the dummy handoff after the walk

---

## ✅ Task Breakdown

### 1. One round
- [ ] 1.1 The doctor adds a row from a message that has a time and a frame. The editor’s open sheet shows it without a reload
- [ ] 1.2 The time seeks the video. The frame opens
- [ ] 1.3 The editor cannot reword that row. The editor can tick it, and the doctor’s sheet shows who ticked it
- [ ] 1.4 The editor adds their own row. The doctor cannot remove it

### 2. The next cut
- [ ] 2.1 **Next cut** with a dummy file folds the ticked row under Cut 1. The open row stays on the current list
- [ ] 2.2 The folded row cannot be ticked again

### 3. Mark ready
- [ ] 3.1 With the open row still there, **Mark ready** asks. Cancel leaves the card in Making
- [ ] 3.2 After that row is ticked, **Mark ready** does not ask about changes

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

- [`task-soc-89-change-rounds.md`](./task-soc-89-change-rounds.md) — the fold this walk checks

---

**Last Updated:** 2026-11-17
**Pattern:** The phase 24 gate. Both sheets, dummy files, no post.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
