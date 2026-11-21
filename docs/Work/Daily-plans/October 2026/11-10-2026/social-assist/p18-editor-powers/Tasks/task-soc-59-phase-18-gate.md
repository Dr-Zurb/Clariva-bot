# Task soc-59: Phase 18 gate

## 📋 Task Overview

Walk the three checks on a dummy editor and a dummy card. Confirm the locks, confirm a time does not send, and confirm **Mark ready** is still the doctor’s.

**Program / Phase:** social-assist · Phase 18 (what the editor may do)
**Batch:** [`plan-p18-social-assist-editor-powers-batch.md`](../plan-p18-social-assist-editor-powers-batch.md)
**Execution order:** [`EXECUTION-ORDER-p18-social-assist-editor-powers.md`](./EXECUTION-ORDER-p18-social-assist-editor-powers.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** Phases 14–17 are walked. The editor already opens the doctor’s sheet and can put the next cut on a handed card.
- ❌ **What's missing:** A walk of Write, Cut, and Schedule.
- ⚠️ **Notes:** Dummy card only. Do not post. Do not write an email or a password into this file. Leave the receptionist row alone. Apply the migration from `soc-55` before the walk.

**Scope Guard:**
- Do not click Empty bin
- Do not change the receptionist
- Do not connect Instagram
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy editor’s checks, and a dummy card. No patient record
- [x] **RLS verified?** Y — no new policy
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — remove the dummy editor login after the walk, the way phase 17 removed its dummy editor. Leave the receptionist

---

## ✅ Task Breakdown

### 1. Staff
- [ ] 1.1 Add an editor with **Cut** on. The row shows **Cut**
- [ ] 1.2 Edit that login to **Write** only, then to **Cut** and **Schedule**. Saving with every check off is refused
- [ ] 1.3 The desk login on that page is unchanged

### 2. The card
- [ ] 2.1 **Write** only: the script can be changed. The video does not load
- [ ] 2.2 **Cut** only: **Next cut** works. The script and the time stay locked
- [ ] 2.3 **Schedule** on: a time can be set. The card stays in Making. Nothing is sent
- [ ] 2.4 **Mark ready** and **Post** are absent for every mix

### 3. Close
- [ ] 3.1 Remove the dummy editor. Leave the receptionist
- [ ] 3.2 Mark this task, the batch gate, and the program index with the date of the walk
- [ ] 3.3 Do not write the email or the password here

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, and the program index — the date of the walk, after it passes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- EL-17…21.
- The card is a dummy. The file is not a patient.
- A failed step stays unchecked. Do not mark the gate from the unit tests alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate is checked only after this walk
- [ ] Nothing was sent
- [ ] The receptionist row is still there

---

## 🔗 Related Tasks

- [`task-soc-55-editor-powers.md`](./task-soc-55-editor-powers.md)
- [`task-soc-56-staff-checks.md`](./task-soc-56-staff-checks.md)
- [`task-soc-57-card-refuses.md`](./task-soc-57-card-refuses.md)
- [`task-soc-58-sheet-locks.md`](./task-soc-58-sheet-locks.md)

---

**Last Updated:** 2026-11-11
**Pattern:** The phase 17 gate, for the three checks
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
