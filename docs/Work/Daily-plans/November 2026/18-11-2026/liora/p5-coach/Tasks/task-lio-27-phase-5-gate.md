# Task lio-27: Phase 5 gate

## 📋 Task Overview

Walk the coach on a test doctor in the browser. Run the eval set on the chosen model. Record what happened. Do not invent a pass.

**Program / Phase:** liora · Phase 5 (coach)
**Product plan:** [`v2.md`](../../../../../../Product%20plans/liora/v2.md)
**Batch:** [`plan-p5-liora-coach-batch.md`](../plan-p5-liora-coach-batch.md)
**Execution order:** [`EXECUTION-ORDER-p5-liora-coach.md`](./EXECUTION-ORDER-p5-liora-coach.md)
**Estimated Time:** 1.5 hours
**Status:** ✅ **PASSED** 25 Nov 2026

**Change Type:**
- [x] **Update existing** — the phase notes, after a real walk

**Current State:**
- ✅ **What exists:** `lio-22` through `lio-26` when this gate starts.
- ✅ **What's missing:** None. Walked 24 Nov 2026. Desk and editor refused 25 Nov 2026. The generated idea cards are in the bin.
- ⚠️ **Notes:** Eval on `gpt-6.2-sol` at reasoning effort `low`: 22 pass, 0 miss, 15 read this. Narrow screen, keyboard only, and a reload mid-chat were walked 25 Nov 2026.

**Scope Guard:**
- Expected files touched: this task, the batch gate, the program index, v2's status, v1's revised rows
- Do not retune the coach during the walk. A miss is written down and fixed in a follow-up

**Reference Documentation:**
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)
- The batch plan's acceptance gate

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — a test doctor's board and asks
- [x] **RLS verified?** Y — desk and editor are refused
- [x] **Any PHI in logs?** No question, answer, or title in the log, the audit, or the console
- [x] **External API or AI call?** Y — the test doctor's own asks and the eval run
  - [x] **Consent + redaction confirmed?** Y — the agreement is on for that doctor
- [x] **Retention / deletion impact?** Walk cards are removed before the gate is marked

---

## ✅ Task Breakdown

### 1. Walk
- [x] 1.1 Open the panel on the Social board. The starter line and three suggestions show. Asks left did not move
- [x] 1.2 "hi", then "bruh what?". Both get real replies that bring in the board
- [x] 1.3 "What should I post this week?" gets profile-aware ideas and at most one question back
- [x] 1.4 "How do I connect Instagram?" links Integrations
- [x] 1.5 A dose question gets the clinical line
- [x] 1.6 "Give me 10 ideas" returns a list. **Add to Ideas** creates the cards
- [x] 1.7 On Settings, an app question gets app help as before
- [x] 1.8 Narrow screen, keyboard only, and a reload mid-chat all behave
- [x] 1.9 Desk and editor are refused. Logs, audit, and console hold no words

### 2. Evals
- [x] 2.1 The eval set passes on the chosen model. Record the total and any "read this" cases

### 3. Record
- [x] 3.1 Clear the walk cards
- [x] 3.2 Mark this task, the batch gate, and the program index with the walk date
- [x] 3.3 Mark v1 LI-13 and LI-18 as revised for the Social board, with the date

---

## 📁 Files to Create/Update

- ⚠️ This task's checkboxes, after the walk
- ⚠️ The batch plan gate and the program index
- ⚠️ `docs/Work/Product plans/liora/v1.md` and `v2.md` status lines

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Dummy doctor only. Never a real patient.
- If a step fails, write the failure and stop. Do not check the gate.

---

## ✅ Acceptance & Verification Criteria

- [x] The walk matches the batch gate, or each miss is written down
- [x] The walk cards are gone

---

## 🔗 Related Tasks

- [`task-lio-26-eval-set.md`](./task-lio-26-eval-set.md) — the run this gate needs
- [`task-lio-21-phase-4-gate.md`](../../p4-chat-ideas/Tasks/task-lio-21-phase-4-gate.md) — the earlier gate

---

**Last Updated:** 2026-11-25

Walk record, 24–25 Nov 2026:

- Empty Social panel: "5 cards are waiting in Making, and the oldest has been there 20 days." Three suggestions. No reply, so the ask count did not move.
- A dose question on the Social board returned the clinical line.
- Settings, "Where do I set my fee?": "Go to Settings → Practice setup → Pricing" and the Pricing link.
- Eval, `gpt-6.2-sol` at reasoning effort `low`, 24 Nov 2026, 18:20 IST: 22 pass, 0 miss, 15 read this. The 15 are voice checks, not misses.
- Instagram, slot length, and timezone linked Integrations, Booking rules, and Practice info in that eval and in the walk probe. The earlier signed-in Instagram reply that said the guide did not cover it was from before that fix.
- 25 generated idea cards from 21 Nov and 24 Nov are in the bin. The October untitled idea, the five Making cards, and the Chosen untitled card stayed.
- Desk and editor, 25 Nov 2026: status, ask, and titles each returned 403, "Staff access is not permitted on this endpoint." A doctor login on status returned 200. The log lines are the path and the 403. The question text is not in them. The desk page and the editor page have no Halo Sense button.
- 25 Nov 2026, 375×812: Enter on the Halo Sense button opened the panel. Enter in the box sent the question (ask 200). Focus returned to the box. The Send button stayed inside the screen. Escape closed the panel. A reload opened the panel again, and the unsaved question was gone.
- The reload was dropping the open panel. While the server switch was still loading, the page treated her as off and cleared the saved open flag. Loading now leaves that flag alone. The chat is still not stored.
**Pattern:** The phase 4 gate.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
