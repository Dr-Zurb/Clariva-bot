# Task soc-98: Phase 26 gate

## 📋 Task Overview

Walk rounds with a dummy doctor, a dummy editor, and a dummy video, through an extra round and a cut that nobody requested.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 1.5 hours
**Status:** ⏳ **PENDING** — code for `soc-94`…`97` is in. The browser walk is not done. Apply migration `286` first. Do not post.

**Change Type:**
- [ ] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `soc-91`…`97` when this gate starts.
- ❌ **What's missing:** A walk on both sheets, the board, and the editor's list.
- ⚠️ **Notes:** Dummy card and dummy files only. Do not post. Do not write an email or a password into this file. Apply migration `286` before the walk. If the servers are down, record that and stop. Do not invent a pass.

**Scope Guard:**
- Do not connect Instagram
- Use a dummy file for each cut
- Clear the dummy handoff after the walk

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — a dummy card, dummy files, and dummy rows. No patient record
- [ ] **RLS verified?** N/A — the policy is from `soc-91`
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — do not post
- [ ] **Retention / deletion impact?** Y — clear the dummy handoff after the walk. The timeline for that card remains until the card is deleted

---

## ✅ Task Breakdown

### 1. Setup
- [ ] 1.1 The editor sets 2 rounds. The doctor's picker shows **Includes 2 rounds**
- [ ] 1.2 Hand the card over. Both sides show **First cut**

### 2. Two included rounds
- [ ] 2.1 The editor uploads Cut 1. Both sides flip to the doctor's review without a reload
- [ ] 2.2 The doctor adds two rows. The editor's open sheet shows **Not sent yet**
- [ ] 2.3 **Send changes**. The rows lock as Round 1. A row the doctor adds after that shows **Added after sending**
- [ ] 2.4 The editor ticks one row and uploads Cut 2. The open row shows **From Round 1**
- [ ] 2.5 Send Round 2. The editor uploads Cut 3

### 3. Extra, and a cut nobody requested
- [ ] 3.1 Add a row and press **Send changes**. The strip asks. Cancel sends nothing. Confirm saves **Round 3 · extra**
- [ ] 3.2 The editor uploads Cut 4, then uploads Cut 5 with no Send. Cut 5 shows as not requested. The round count stays at 3

### 4. Mark ready
- [ ] 4.1 Send once more and confirm the extra. While the editor is cutting, **Mark ready** names the round. Confirm
- [ ] 4.2 The card is Ready. Messages and rows are gone. The timeline for the card still has every step and holds no words

### 5. Close
- [ ] 5.1 The board chip and the editor's list matched each step
- [ ] 5.2 Mark this task, the batch gate, and the program index with the date of the walk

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

- [`task-soc-97-round-status.md`](./task-soc-97-round-status.md) — the last screen this walk checks

---

**Last Updated:** 2026-11-18
**Pattern:** The phase 25 gate. Both sheets, dummy files, no post.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
