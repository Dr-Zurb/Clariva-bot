# Task soc-80: Phase 23 gate

## 📋 Task Overview

Walk the card staying in step with a dummy doctor, a dummy editor, and dummy files. Confirm a new cut reaches the doctor, new words reach the other side without overwriting a field, and the editor’s sheet locks when the handoff ends. Walk typing only if `soc-79` was built.

**Program / Phase:** social-assist · Phase 23 (the card stays in step, optional)
**Batch:** [`plan-p23-social-assist-card-in-step-batch.md`](../plan-p23-social-assist-card-in-step-batch.md)
**Execution order:** [`EXECUTION-ORDER-p23-social-assist-card-in-step.md`](./EXECUTION-ORDER-p23-social-assist-card-in-step.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING**

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** Phases 19–22.
- ❌ **What's missing:** A walk of the card following changes.
- ⚠️ **Notes:** Dummy card and dummy files only. Do not post. Do not write an email or a password into this file. Apply migration `284` first.

**Scope Guard:**
- Do not click Empty bin
- Do not connect Instagram
- If the servers are down, record that and stop. Do not invent a pass

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a dummy card, dummy files, and signals. No patient record
- [x] **RLS verified?** Y — the read policy from `284`
- [x] **Any PHI in logs?** No
- [x] **External API or AI call?** N — do not post
- [x] **Retention / deletion impact?** Y — clear the dummy card’s handoff after the walk

---

## ✅ Task Breakdown

### 1. A new cut
- [ ] 1.1 The editor puts up cut 2. The doctor’s open Review, with an empty box, plays cut 2 within 3 seconds and shows **New cut**
- [ ] 1.2 With a time in the doctor’s box, cut 3 waits behind **New cut · Load**. The draft stays

### 2. Words
- [ ] 2.1 The editor saves the script with Write on. The doctor’s open Draft shows it within 3 seconds
- [ ] 2.2 With the doctor typing in that field, it is not overwritten. The notice offers **Load**

### 3. Handoff ended
- [ ] 3.1 The doctor clears the handoff. The editor’s sheet locks within 3 seconds with the notice
- [ ] 3.2 Send is off, and the draft is still visible

### 4. Signals
- [ ] 4.1 The WS frame for a signal has no words and no path
- [ ] 4.2 Another editor of the same doctor does not receive it

### 5. Typing (only if `soc-79` was built)
- [ ] 5.1 “typing…” shows within 1 second and clears 5 seconds after the last key
- [ ] 5.2 The dot shows while the other sheet is open

### 6. Close
- [ ] 6.1 Clear the dummy card’s handoff
- [ ] 6.2 Mark this task, the batch gate, and the program index with the date of the walk

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan gate, and the program index — the date of the walk, after it passes

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-28…31.
- A failed step stays unchecked. Do not mark the gate from the unit tests alone.

---

## ✅ Acceptance & Verification Criteria

- [ ] The batch gate is checked only after this walk
- [ ] Nothing was sent to Instagram

---

## 🔗 Related Tasks

- [`task-soc-77-change-signals.md`](./task-soc-77-change-signals.md)
- [`task-soc-78-sheets-follow.md`](./task-soc-78-sheets-follow.md)
- [`task-soc-79-typing-online.md`](./task-soc-79-typing-online.md)

---

**Last Updated:** 2026-11-12
**Pattern:** The phase 18 gate, for the card
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
