# Task soc-68: Phase 20 gate

## 📋 Task Overview

Walk the thread on a dummy card as the doctor and as the editor. Confirm the two sides look different, groups and day lines are right, the box types fast, and the draft stays in memory only.

**Program / Phase:** social-assist · Phase 20 (the thread reads like a chat)
**Batch:** [`plan-p20-social-assist-thread-reads-batch.md`](../plan-p20-social-assist-thread-reads-batch.md)
**Execution order:** [`EXECUTION-ORDER-p20-social-assist-thread-reads.md`](./EXECUTION-ORDER-p20-social-assist-thread-reads.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** Phase 19 delivers lines live.
- ❌ **What's missing:** A walk of the look and the box.
- ⚠️ **Notes:** Dummy card only. Do not post. Do not write an email or a password into this file.

**Scope Guard:**
- Do not click Empty bin
- Do not connect Instagram
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy card and its lines. No patient record
- [x] **RLS verified?** Y — no change
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — clear the dummy card’s handoff after the walk

---

## ✅ Task Breakdown

### 1. The look
- [ ] 1.1 On both sides, your lines are on the right and tinted. The other person’s are on the left and grey
- [ ] 1.2 Lines within 5 minutes group. The name sits above, and one time sits under the last line
- [ ] 1.3 A line from yesterday sits under **Yesterday**
- [ ] 1.4 The editor’s header says who they are with
- [ ] 1.5 Light and dark both read well

### 2. The box
- [ ] 2.1 Ten lines sent with the keyboard only
- [ ] 2.2 Shift+Enter starts a new line next to a time chip, and the chip stays
- [ ] 2.3 The counter shows from 450, and Send is off past 500
- [ ] 2.4 A draft survives Draft ↔ Review and closing the sheet, and is gone after a reload
- [ ] 2.5 DevTools → Application shows no draft in local storage or session storage

### 3. Access
- [ ] 3.1 A screen reader hears “New message from” the other person, without the words

### 4. Close
- [ ] 4.1 Clear the dummy card’s handoff
- [ ] 4.2 Mark this task, the batch gate, and the program index with the date of the walk

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, and the program index — the date of the walk, after it passes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-13…17.
- A failed step stays unchecked. Do not mark the gate from the unit tests alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate is checked only after this walk

---

## 🔗 Related Tasks

- [`task-soc-65-bubbles-say-who.md`](./task-soc-65-bubbles-say-who.md)
- [`task-soc-66-day-lines.md`](./task-soc-66-day-lines.md)
- [`task-soc-67-fast-box.md`](./task-soc-67-fast-box.md)

---

**Last Updated:** 2026-11-12
**Pattern:** The phase 19 gate, for the look
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
