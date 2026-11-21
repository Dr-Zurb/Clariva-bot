# Task soc-103: Phase 27 gate

## 📋 Task Overview

Walk the history on a dummy card with at least three rounds, one extra round, and one cut nobody requested.

**Program / Phase:** social-assist · Phase 27 (round history)
**Batch:** [`plan-p27-social-assist-round-history-batch.md`](../plan-p27-social-assist-round-history-batch.md)
**Execution order:** [`EXECUTION-ORDER-p27-social-assist-round-history.md`](./EXECUTION-ORDER-p27-social-assist-round-history.md)
**Estimated Time:** 1 hour
**Status:** ⏳ **PENDING** — code for `soc-99`…`102` is in. The browser walk is not done. Apply migration `286` first. Do not post.

**Change Type:**
- [ ] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `soc-99`…`102` when this gate starts. A card that already walked phase 26 can be the dummy, if it is still dummy data.
- ❌ **What's missing:** A walk of the history.
- ⚠️ **Notes:** Dummy data only. Do not post. If the servers are down, record that and stop. Do not invent a pass.

**Scope Guard:**
- Do not connect Instagram
- Do not restore an older cut file
- Clear the dummy handoff after the walk

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — dummy lines, dummy rows, dummy files. No patient record
- [ ] **RLS verified?** N/A — the policy is from `soc-91`
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N — do not post
- [ ] **Retention / deletion impact?** Y — clear the dummy handoff after the walk

---

## ✅ Task Breakdown

### 1. The thread
- [ ] 1.1 Dividers appear in order on both sheets, including the extra round and the cut nobody requested
- [ ] 1.2 A Send adds its divider on the other sheet without a reload
- [ ] 1.3 Older rounds fold. A round with an unread line opens itself

### 2. An old time
- [ ] 2.1 A time from Cut 1 opens its frame, or says that cut is not kept. It does not move the current video

### 3. After Ready
- [ ] 3.1 **Mark ready**. The line on the Ready card matches the walk: cuts, rounds, extras, and days
- [ ] 3.2 The editor cannot see that line

### 4. Close
- [ ] 4.1 Mark this task, the batch gate, and the program index with the date of the walk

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

- [`task-soc-102-ready-summary.md`](./task-soc-102-ready-summary.md) — the line this walk checks

---

**Last Updated:** 2026-11-18
**Pattern:** The phase 26 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
