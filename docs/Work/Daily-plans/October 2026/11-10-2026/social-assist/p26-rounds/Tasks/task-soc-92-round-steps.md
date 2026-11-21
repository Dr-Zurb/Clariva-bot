# Task soc-92: The steps are written

## 📋 Task Overview

The server writes a timeline step at every turn of the card, numbers cuts from that timeline, stamps each new line with its cut, sorts new rows by whose turn it is, keeps the timeline when the handoff ends, and returns the round status on the card for both sides.

**Program / Phase:** social-assist · Phase 26 (rounds)
**Batch:** [`plan-p26-social-assist-rounds-batch.md`](../plan-p26-social-assist-rounds-batch.md)
**Execution order:** [`EXECUTION-ORDER-p26-social-assist-rounds.md`](./EXECUTION-ORDER-p26-social-assist-rounds.md)
**Estimated Time:** 7 hours
**Status:** ✅ **COMPLETED** 2026-11-18. The server writes the steps. The sheet does not show them yet.

**Change Type:**
- [ ] **Update existing** — the handoff, both file attaches, the review clear, both line saves, row adds, and the card responses

**Current State:**
- ✅ **What exists:** `soc-91` when this task starts. Handing a card over sets the editor and the handoff. Clearing the review deletes lines, frames, reads, and change rows. The editor's file attach replaces the file and then folds done rows, and folds nothing when no row is done. The doctor's file attach is separate. Both sides can add a line. The editor's card and the editor's list already have a response shape.
- ❌ **What's missing:** Every step. A cut number that does not depend on a ticked row. The cut on a line. The round on a new row. The status.
- ⚠️ **Notes:** The clear must keep clearing lines, frames, reads, and rows. It must not touch the timeline.

**Scope Guard:**
- Expected files touched: the social card service and its test, both card controllers only where the response changes, `CONTRACTS.md`
- No new route. **Send changes** is `soc-93`
- No sheet
- Do not log words, a name, or a file path

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- [CONTRACTS.md](../../../../../../../Reference/engineering/architecture/CONTRACTS.md)
- [STANDARDS.md](../../../../../../../Reference/engineering/development/STANDARDS.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — timeline steps, the cut on lines, the round on rows
- [ ] **RLS verified?** N/A — writes stay on the service role. The policy is from `soc-91`
- [ ] **Any PHI in logs?** No. Log field names only
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** Y — the timeline is no longer cleared with the review

---

## ✅ Task Breakdown

### 1. Steps
- [ ] 1.1 Handing a card over writes `handed` with the next handoff number for that card, and copies the editor's rounds number at that moment
- [ ] 1.2 The editor's file writes `cut` with the next cut number for that card. The cut is requested when the card was with the editor, and not requested when it was with the doctor
- [ ] 1.3 A file the doctor uploads during a handoff writes `doctor_file`, with no number
- [ ] 1.4 Ending the handoff writes `ready` when the card moves to Ready, and `taken_back` otherwise
- [ ] 1.5 Saving the same file path again writes no second `cut`

### 2. The fold
- [ ] 2.1 When the editor's file replaces one that was already there, every current row that is ticked is stamped with the number of the cut that just ended, read from the timeline
- [ ] 2.2 A cut with no ticked rows still has its number. Open rows stay current

### 3. Lines and rows
- [ ] 3.1 A new line from either side stores the card's current cut number, or stays empty before Cut 1
- [ ] 3.2 A new row from either side takes the round being cut while the card is with the editor, and `0` before Cut 1. It stays a draft while the card is with the doctor
- [ ] 3.3 A person can reword or remove only their own draft rows. Ticks stay as they are

### 4. Status
- [ ] 4.1 A handed Making card carries, for both sides: who has the card (`doctor` or `editor`), since when, the latest cut number, rounds sent in this handoff, the copied rounds number, and how many of those rounds were extra. A card that is not handed carries none of this
- [ ] 4.2 The editor's list summary carries the same status
- [ ] 4.3 `CONTRACTS.md` names the status and the new row and line fields

### 5. Audit
- [ ] 5.1 A written step is audited as `social_card_round`, with field names only

### 6. Verification
- [ ] 6.1 A handoff copies the editor's number onto the `handed` step
- [ ] 6.2 Three editor files in a row are cuts 1, 2, and 3, including a cut with no ticked rows
- [ ] 6.3 A cut while the card is with the doctor is not requested. A cut while it is with the editor is requested
- [ ] 6.4 A doctor's file during a handoff is `doctor_file` and has no cut number
- [ ] 6.5 **Mark ready** writes `ready`. Taking the card back writes `taken_back`. Both leave the timeline in place and still clear the review
- [ ] 6.6 A new line stores the current cut. A new row takes the round of the side that has the card
- [ ] 6.7 A sent row cannot be reworded. The status on both card responses matches the last step
- [ ] 6.8 Attaching the same path again writes no second cut

---

## 📁 Files to Create/Update

- ⚠️ `backend/src/services/social-card-service.ts`
- ⚠️ `backend/tests/unit/services/social-card-service.test.ts`
- ⚠️ `backend/src/controllers/social-card-controller.ts`
- ⚠️ `backend/src/controllers/editor-card-controller.ts`
- ⚠️ `docs/Reference/engineering/architecture/CONTRACTS.md`

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- CH-32, CH-34, CH-37, CH-38, CH-40, and CH-41.
- Write a step after the save it describes, in the same order the fold uses today. Do not put the step and the file in one new transaction.

---

## ✅ Acceptance & Verification Criteria

- [ ] After **Mark ready**, the card's steps are all there and the review is cleared
- [ ] Cut numbers have no gaps
- [ ] The status matches the last step

---

## 🔗 Related Tasks

- [`task-soc-91-round-timeline.md`](./task-soc-91-round-timeline.md) — the table
- [`task-soc-93-send-changes.md`](./task-soc-93-send-changes.md) — the `sent` step

---

**Last Updated:** 2026-11-18
**Pattern:** The editor file attach and the fold, for the order. The handoff side effect, for writing a step beside a card save.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
