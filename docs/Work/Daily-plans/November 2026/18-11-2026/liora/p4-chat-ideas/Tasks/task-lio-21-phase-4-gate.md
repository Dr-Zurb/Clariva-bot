# Task lio-21: Phase 4 gate

## 📋 Task Overview

Walk the quick control and the chat on a test doctor. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 4 (chat ideas)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/liora/v1.md)
**Batch:** [`plan-p4-liora-chat-ideas-batch.md`](../plan-p4-liora-chat-ideas-batch.md)
**Execution order:** [`EXECUTION-ORDER-p4-liora-chat-ideas.md`](./EXECUTION-ORDER-p4-liora-chat-ideas.md)
**Estimated Time:** 1 hour
**Status:** ✅ **PASSED** 21 Nov 2026

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** `lio-18` through `lio-20` when this gate starts.
- ✅ **What's missing:** None. Walked 21 Nov 2026 on a throwaway doctor. Cards and the login were deleted.
- ⚠️ **Notes:** The doctor moved one card with the column Move control. A pointer drag was not used. Chosen stayed unchanged until that click.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, and one sentence in the Social plan
- Do not retune app help during the walk
- Clear the cards the walk created

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- The batch plan's acceptance gate

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — idea cards on the test doctor, deleted at the end
- [x] **RLS verified?** Y — desk and editor are refused on the title route
- [x] **Any PHI in logs?** No title or chat line in the log, the audit, or the browser console
- [x] **External API or AI call?** Y — the test doctor's own asks
  - [x] **Consent + redaction confirmed?** Y — the agreement is on for that doctor
- [x] **Retention / deletion impact?** The walk cards are removed before the gate is marked

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 **Add quick ideas** shows **Topic** and only the counts 1 to 5
- [x] 1.2 On the Social board, ask for 10 titles. The list matches. **Add to Ideas** creates 10 cards in Ideas. Chosen is unchanged
- [x] 1.3 Ask for more than 20. The list stops at 20
- [x] 1.4 Refresh one new card. Undo the rest. The refreshed card remains. Reload: the titles remain, and Refresh and Undo are gone
- [x] 1.5 An app question on the Social board still gets app help. That audit row has no profile class
- [x] 1.6 Desk and editor are refused on the title route
- [x] 1.7 Logs, audit, and the console have no title and no chat line

### 2. Record
- [x] 2.1 Clear the walk cards
- [x] 2.2 Mark this task, the batch gate, and the program index with the walk date
- [x] 2.3 Revise Social's "no AI" line so the exception is titles from the quick control, titles from the chat button, and a note draft on an open idea. Hook, caption, and script stay out

---

## 📁 Files to Create/Update

- ⚠️ This task's checkboxes, after the walk
- ⚠️ The batch plan gate
- ⚠️ The program index
- ⚠️ The Social v1 decision that says no AI

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctor only. Do not use a real patient.
- Do not turn a production switch on.
- If a step fails, write the failure and stop. Do not check the gate.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate, or the miss is written down
- [x] The test doctor's walk cards are gone

---

## 🔗 Related Tasks

- [`task-lio-20-add-from-chat.md`](./task-lio-20-add-from-chat.md) — what this walk exercises
- [`task-lio-17-phase-3-gate.md`](../../p3-ideas/Tasks/task-lio-17-phase-3-gate.md) — the earlier gate, still its own walk

---

**Last Updated:** 2026-11-21
**Pattern:** The phase 3 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
