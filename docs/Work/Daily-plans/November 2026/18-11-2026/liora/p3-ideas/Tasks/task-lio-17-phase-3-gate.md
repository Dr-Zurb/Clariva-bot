# Task lio-17: Phase 3 gate

## 📋 Task Overview

Walk idea titles and the note with the test doctor. Confirm the Social board still answers an app question without the profile.

**Program / Phase:** liora · Phase 3 (ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p3-liora-ideas-batch.md`](../plan-p3-liora-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p3-liora-ideas.md`](./EXECUTION-ORDER-p3-liora-ideas.md)
**Estimated Time:** 1 hour
**Status:** ✅ **PASSED** 21 Nov 2026

**Change Type:**
- [x] **Update existing** — a walk, plus the batch status when it passes

**Current State:**
- ✅ **What exists:** `lio-14`…`16` when this gate starts. Migration `288` applied, so the profile can be read.
- ✅ **What's missing:** None. Walked 21 Nov 2026 on a throwaway doctor. Cards and the login were deleted.
- ⚠️ **Notes:** The doctor moved one card with the column Move control. A pointer drag was not used. Chosen stayed unchanged until that click.

**Scope Guard:**
- Do not turn either switch on in production
- Clear the test cards added in the walk

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — Ideas cards on the test doctor
- [x] **RLS verified?** Y — section 3
- [x] **Any PHI in logs?** No — section 4
- [x] **External API or AI call?** Y — one batch, one refresh, one note
  - [x] **Consent + redaction confirmed?** Y — the test doctor has agreed
- [x] **Retention / deletion impact?** Y — clear the walk's cards at the end

---

## ✅ Task Breakdown

### 1. Titles
- [x] 1.1 Generate a small batch into Ideas. The count matches. Chosen is unchanged
- [x] 1.2 Refresh one card. Undo the ones still in the stack. The refreshed card remains
- [x] 1.3 Reload. The titles remain. Refresh and Undo are gone

### 2. The note
- [x] 2.1 Open one idea and ask for the note. Insert it. The note is on the card after the sheet saves
- [x] 2.2 On the Social board, ask an app question. The audit row does not include the profile class

### 3. Access
- [x] 3.1 The dummy desk login and the dummy editor login are refused on the title route

### 4. No words anywhere
- [x] 4.1 Server logs, audit rows, and the browser console hold no title, steer, or note

### 5. Close
- [x] 5.1 Drag one card to Chosen by hand. That drag is the only way it gets there. Walked with the column Move control on 21 Nov 2026. A pointer drag was not used
- [x] 5.2 Clear the walk's cards. Mark this task, the batch gate, and the program index with the walk date. Revise Social DL-14 to this exception only

---

## 📁 Files to Create/Update

- ⚠️ This task, the batch plan status, and the program index — the walk date and its results only
- ⚠️ Social DL-14 — one sentence, after a real pass

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Test doctor only. No real clinic account. Dummy titles only.

---

## ✅ Acceptance & Verification Criteria

- [x] The batch gate is checked from this walk
- [x] The program index names the walk date

---

## 🔗 Related Tasks

- [`task-lio-15-ideas-column.md`](./task-lio-15-ideas-column.md) — the column this walks
- [`task-lio-16-idea-note.md`](./task-lio-16-idea-note.md) — the note this walks

---

**Last Updated:** 2026-11-21
**Pattern:** `lio-13`.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
