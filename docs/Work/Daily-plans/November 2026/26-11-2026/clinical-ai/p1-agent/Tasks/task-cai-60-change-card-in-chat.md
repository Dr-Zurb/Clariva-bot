# Task cai-60: The change card inside the reply

## 📋 Task Overview

Show each change set as a card inside the Halo Sense reply that proposed it. The doctor reads, edits, accepts, or rejects each row there. After a decision, the card shrinks to one line with Undo. The pending rows inside the chart stay and always agree with the card.

**Program / Phase:** clinical-ai · Phase 1 (Halo Sense agent in the record) · visit chat rework, planned 28 Nov 2026
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Governing doc:** [`CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md`](../../../../../../../Reference/business/CLINICAL_AI_AND_MEDICAL_DEVICE_REGULATION.md) — §5 rules 3 and 5
**Batch:** [`plan-p1-clinical-ai-agent-batch.md`](../plan-p1-clinical-ai-agent-batch.md) — AG-4, AG-8, AG-9, AG-12, AG-15
**Execution order:** [`EXECUTION-ORDER-p1-clinical-ai-agent.md`](./EXECUTION-ORDER-p1-clinical-ai-agent.md)
**Estimated Time:** 6 hours
**Status:** ✅ CODED 28 Nov 2026. The card is in the reply. The fever set, the metformin change, and the CBC remove were each decided from the card. Auto-apply stayed off in the browser.

**Change Type:**
- [x] **Update existing** — the chat's change controls. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:**
  - `frontend/lib/cockpit/chart-change-store.ts` holds one live change set. Items are pending, edited, accepted, rejected, or stale, with a summary, a notice, and `canUndo`. Accept and reject work on all items or by id. Edit, undo, and discard on Send also exist. Each decision reports section, action, and count through `onDecision`.
  - `frontend/components/clinical-ai/ChartChangeList.tsx` shows the amber pending rows inside each chart section. Each row has an editable value, Accept, and Reject, and the box has Accept all, Reject all, and Undo.
  - `chart-chat-store.ts` turns keep the operations each reply proposed.
  - `chartEditLabel` gives a row's label.
- ❌ **What's missing:** The chat shows only Accept all, Review, Reject all, and Undo, with no list of what is being proposed. The rows can only be read inside the chart, and the sheet covers part of the chart.
- ⚠️ **Notes:** A new reply replaces the live set (`stageChartChanges`). Rows still pending from the earlier reply vanish without a word. The 28 Nov walk fixed "Remove the CBC" labelling and Undo vanishing after Accept all. Do not regress either.

**Scope Guard:**
- No change to the operation schema, the server reply, trace-back (AG-5), the stale check (AG-9), or the audit event shape (AG-12)
- The in-chart pending rows stay (AG-4). This task adds the card and keeps both in sync.
- Expected files touched: `ChartSensePanel.tsx`, a new card component in `frontend/components/clinical-ai/`, `chart-change-store.ts` (only to keep an earlier set's outcome), and tests. ≤ 5 files.

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [COMPLIANCE.md](../../../../../../../Reference/engineering/compliance/COMPLIANCE.md)

---

## 🌍 Global Safety Gate

- [x] **Data touched?** Y — the doctor's draft prescription, through the existing form reducer and autosave only
  - [x] **RLS verified?** N/A — no new read or write path
- [x] **Any PHI in logs?** No. The audit stays section, action, and count, never a value.
- [x] **External API or AI call?** N
- [x] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. The card
- [x] 1.1 The card sits inside the Halo Sense reply that proposed it, under the reply's text
- [x] 1.2 The top line gives the count, for example "3 changes"
- [x] 1.3 Rows are in chart order. Each row shows:
  - [x] 1.3.1 the section in plain words: Complaint, Vitals, Examination, Diagnosis, Test, Medicine, Advice, Follow-up, Referral, Notes
  - [x] 1.3.2 the change: an add, a change shown as old → new, or a remove
  - [x] 1.3.3 ✓ and ✕, each with a screen-reader label that names the row
- [x] 1.4 A row's value can be edited before accept, under the same rules as the in-chart row
- [x] 1.5 **Accept all** is the main button. **Reject all** sits beside it. A **Show in chart** link moves to the first pending row in the chart.
- [x] 1.6 A stale row says "the chart changed" and needs a fresh accept (AG-9)

### 2. After a decision
- [x] 2.1 The card shrinks to one line: "Added 3", "Added 2 · Rejected 1", or "Rejected". **Undo** shows while undo is available (AG-8).
- [x] 2.2 Undo puts the chart back and reopens the card with its rows pending
- [x] 2.3 Store notices show inside the card, for example "This visit is locked." or "These changes no longer fit the chart."
- [x] 2.4 With Auto-apply on and a one-row set, the card shows "Added 1" with Undo straight away

### 3. Earlier cards
- [x] 3.1 Only the newest reply's card has live buttons
- [x] 3.2 An earlier card shows what happened to it: added, rejected, or "Replaced by your next message" for rows still pending when a newer set arrived. No pending row disappears without a word.

### 4. Card and chart agree
- [x] 4.1 A decision in the card shows in the chart's pending rows at once, and the other way round
- [x] 4.2 Both use the same store actions. No second copy of the state.

### 5. Audit
- [x] 5.1 Card decisions go through the existing decision path. Audit rows stay section, action, and count. No new audit event and no value (AG-12).

### 6. Verification
- [x] 6.1 Tests: the card lists rows in chart order with old → new for a change; row accept, reject, and edit; Accept all then Undo; a stale row; a locked visit; an earlier card shows "Replaced by your next message"; a card decision updates the in-chart row
- [x] 6.2 Frontend type-check and lint
- [x] 6.3 Browser, dummy patient only: the fever acceptance sentence, "Change metformin to 500 BD", and "Remove the CBC", each decided from the card. Confirm the chart and autosave.

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/clinical-ai/ChartSensePanel.tsx` — renders the card in replies and drops the interim buttons
- ❌ Change card component in `frontend/components/clinical-ai/` — MISSING
- ⚠️ `frontend/lib/cockpit/chart-change-store.ts` — keep the outcome of a replaced set
- ❌ Tests — MISSING

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Nothing applies until the doctor accepts (REG §5 rule 3, AG-4). Auto-apply stays the only exception, as decided.
- Accepted changes reach the chart only through the form's existing reducer and autosave (AG-3)
- The card shows only what the server returned after trace-back. It adds no value of its own (AG-5, AG-6).
- Audit stays metadata only (AG-12, COMPLIANCE.md)

---

## ✅ Acceptance & Verification Criteria

- [x] Every proposed change can be read and decided inside the chat
- [x] The card and the in-chart rows always agree
- [x] No pending row is dropped silently when a new reply arrives
- [x] Audit rows hold no value
- [x] The tests above pass. The browser check is recorded in Notes with the date.

---

## 📝 Notes

28 Nov 2026, Test Dummy. The fever sentence returned a card of 6 changes, in chart order: two complaints, CBC, Dengue NS1, Paracetamol 650 mg PRN, follow-up 3 days. Accept all from the card wrote them on the chart. The page status read Saved. The card shrank to "Added 6" with Undo, and that line stayed when the next reply arrived. "Remove the CBC" returned one Test row. Accept all removed CBC from the orders and left Dengue NS1, Paracetamol, and the follow-up. The card shrank to "Added 1" with Undo. Auto-apply stayed off in the browser. A store test covers one row applying at once and keeping undo.

Later the same day, "Metformin 500 mg once daily" was accepted from the card (500 mg OD, then Saved). "Change metformin to 500 BD" showed Metformin → Metformin 500 mg BID. Show in chart moved focus to the chart's Accept. Accept all from the card wrote 500 mg BID and the page read Saved. A still-pending "Cough 2 days" card became "Replaced by your next message" when "Headache 1 day" arrived. Reject all on that later card left the chart without cough or headache.

---

## 🔗 Related Tasks

- [`cai-59`](./task-cai-59-visit-chat-conversation.md) — the conversation this card sits in
- `cai-54` — change sets and the in-chart review
- `cai-57` — the gate re-walks this card

---

**Last Updated:** 2026-11-28
**Pattern:** The batch plan's "How it works" sketch, now inside the reply.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
