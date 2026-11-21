# Task soc-73: Phase 21 gate

## 📋 Task Overview

Walk seen and unread with a dummy doctor and two dummy editors. Confirm **Seen** arrives live, counts are right, a hidden sheet marks nothing read, and the read rows go with the lines.

**Program / Phase:** social-assist · Phase 21 (seen and unread)
**Batch:** [`plan-p21-social-assist-thread-seen-batch.md`](../plan-p21-social-assist-thread-seen-batch.md)
**Execution order:** [`EXECUTION-ORDER-p21-social-assist-thread-seen.md`](./EXECUTION-ORDER-p21-social-assist-thread-seen.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** Phases 19–20 deliver lines live and show them as a chat.
- ❌ **What's missing:** A walk of read times and counts.
- ⚠️ **Notes:** Dummy cards only. Do not post. Do not write an email or a password into this file. Apply migration `283` first.

**Scope Guard:**
- Do not click Empty bin
- Do not connect Instagram
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — two dummy editors, dummy cards, their lines and read rows. No patient record
- [x] **RLS verified?** Y — the read policy from `283`
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — remove the second dummy editor after the walk. Clear the dummy cards’ handoff

---

## ✅ Task Breakdown

### 1. Access
- [ ] 1.1 Editor A can read the read rows of a card handed to A. Editor B of the same doctor cannot
- [ ] 1.2 An anonymous connection cannot read them

### 2. Seen
- [ ] 2.1 The doctor sends. The line shows **Sent**
- [ ] 2.2 Editor A opens the card at the bottom. The doctor sees **Seen** with the time within 2 seconds
- [ ] 2.3 Editor A scrolled up, or in a hidden tab: no **Seen**

### 3. Counts
- [ ] 3.1 Editor A’s list shows “2 new” after two doctor lines, and that card comes first
- [ ] 3.2 The doctor’s Making card shows “2 new” after two editor lines. The Social link shows a dot
- [ ] 3.3 Opening the card clears the count after a focus or reload

### 4. Divider and Mark ready
- [ ] 4.1 Opening with unread lines lands on “New”
- [ ] 4.2 **Mark ready** with unread editor lines asks once. Cancel leaves the card in Making

### 5. Clearing
- [ ] 5.1 Clearing the handoff removes the card’s read rows with its lines

### 6. Close
- [ ] 6.1 Remove the second dummy editor. Clear the dummy cards’ handoff
- [ ] 6.2 Mark this task, the batch gate, and the program index with the date of the walk

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, and the program index — the date of the walk, after it passes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-18…23.
- A failed step stays unchecked. Do not mark the gate from the unit tests alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate is checked only after this walk
- [ ] Nothing was sent to Instagram

---

## 🔗 Related Tasks

- [`task-soc-69-read-times.md`](./task-soc-69-read-times.md)
- [`task-soc-70-seen.md`](./task-soc-70-seen.md)
- [`task-soc-71-unread-counts.md`](./task-soc-71-unread-counts.md)
- [`task-soc-72-new-divider.md`](./task-soc-72-new-divider.md)

---

**Last Updated:** 2026-11-12
**Pattern:** The phase 18 gate, for read state
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
