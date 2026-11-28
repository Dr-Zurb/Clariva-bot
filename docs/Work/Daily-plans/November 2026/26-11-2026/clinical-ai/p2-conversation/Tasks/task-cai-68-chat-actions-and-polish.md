# Task cai-68: Chat actions and panel polish

## 📋 Task Overview

Make the chat do what it says. "Undo that" runs the same Undo as the button. Read-backs and summaries come only from the draft. A medicine the catalogs don't know shows a small *not in catalog* mark. The panel gets the small fixes from the 28 Nov screenshot.

**Program / Phase:** clinical-ai · Phase 2 (Halo Sense that talks)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/clinical-ai/v1.md)
**Batch:** [`plan-p2-clinical-ai-conversation-batch.md`](../plan-p2-clinical-ai-conversation-batch.md) — CV-2, CV-6, AG-8, AG-14, AG-17
**Execution order:** [`EXECUTION-ORDER-p2-clinical-ai-conversation.md`](./EXECUTION-ORDER-p2-clinical-ai-conversation.md)
**Estimated Time:** 5 hours
**Status:** ✅ CODED 28 Nov 2026. Owner review.

**Change Type:**
- [x] **Update existing** — the visit panel and the change card. Follow [CODE_CHANGE_RULES.md](../../../../../../process/CODE_CHANGE_RULES.md)

**Current State:**
- ✅ **What exists:** All in `frontend/components/clinical-ai/`:
  - `ChartSensePanel.tsx` has bubbles, starters, the Auto-apply row, and the dock button.
  - `ChartChangeCard.tsx` shows the change card in a reply.
  - `chart-change-store.ts` has `undoChartChanges` and `canUndo`.
- ❌ **What's missing:**
  - The chat cannot run Undo.
  - Nothing shows that a name is not in a catalog.
  - The Auto-apply switch and its explanation take a full row at the top (screenshot, 28 Nov 2026).
  - Asks left is not shown.
- ⚠️ **Notes:** The model's undo request (`cai-66`) is only a request. The browser decides, because only the browser knows whether Undo is still available.

**Scope Guard:**
- Frontend only, plus contract reading. No new server field beyond what `cai-63`, `cai-64`, and `cai-66` add.
- Expected files touched: `ChartSensePanel.tsx`, `ChartChangeCard.tsx`, `chart-change-store.ts` if needed, and tests

**Reference Documentation:**
- [FRONTEND_STANDARDS.md](../../../../../../../Reference/engineering/development/FRONTEND_STANDARDS.md)
- [FRONTEND_RECIPES.md](../../../../../../../Reference/engineering/development/FRONTEND_RECIPES.md)

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** Y — Undo restores the draft through the existing reducer and autosave
  - [ ] **RLS verified?** N/A — no new read or write path
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** N
- [ ] **Retention / deletion impact?** N

---

## ✅ Task Breakdown

### 1. Undo by chat
- [ ] 1.1 A reply with an undo request runs the same Undo as the button, when Undo is available. The reply's words say what was undone.
- [ ] 1.2 When Undo is not available, the panel adds a short note under the reply: "Nothing to undo." Nothing changes.
- [ ] 1.3 The Undo decision is audited the same way as the button (AG-12)

### 2. Read-back
- [ ] 2.1 A read-back or summary reply shows as words only. It stages no changes, even if the model sent some.

### 3. Not in catalog
- [ ] 3.1 A card row marked *not in catalog* (`cai-64`) shows a small, quiet hint with a screen-reader label. The row can still be accepted.

### 4. Panel polish (screenshot, 28 Nov 2026)
- [ ] 4.1 Auto-apply becomes a compact switch in the panel's top row. Its explanation moves to a tooltip.
- [ ] 4.2 Asks left shows under the message box only when 20 or fewer remain (`cai-63`)
- [ ] 4.3 Replies keep line breaks and short lists, rendered as plain text. No HTML from the model.
- [ ] 4.4 Starter chips stay as decided (AG-17)

### 5. Verification
- [ ] 5.1 Tests:
  - [ ] 5.1.1 Undo by chat when Undo is available, and when it is not
  - [ ] 5.1.2 A read-back stages nothing
  - [ ] 5.1.3 The *not in catalog* hint shows
  - [ ] 5.1.4 Asks left shows at 20 and is hidden at 21
  - [ ] 5.1.5 Model text is not rendered as HTML
- [ ] 5.2 Frontend type-check and lint
- [ ] 5.3 Browser, dummy patient only: "undo that" after Accept all, "undo that" with nothing to undo, "what have I written so far?", and an unknown brand name

---

## 📁 Files to Create/Update

- ⚠️ `frontend/components/clinical-ai/ChartSensePanel.tsx`
- ⚠️ `frontend/components/clinical-ai/ChartChangeCard.tsx`
- ⚠️ `frontend/lib/cockpit/chart-change-store.ts` — only if Undo needs a new entry point
- ⚠️ Tests

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- One Undo path, shared by the button and the chat (AG-8)
- Accessible labels on every new control (FRONTEND_STANDARDS.md)

---

## ✅ Acceptance & Verification Criteria

- [x] "Undo that" and the button behave the same
- [x] Read-backs never change the chart
- [x] The panel matches the polish list

---

## 🔗 Related Tasks

- [`cai-63`](./task-cai-63-visit-allowance.md), [`cai-64`](./task-cai-64-catalog-names-and-trace.md), [`cai-66`](./task-cai-66-model-first-turn.md)
- `cai-59`, `cai-60` — the panel and the card this builds on

---

**Last Updated:** 2026-11-28
**Pattern:** The p1 visit panel and change card.
**Reference:** `process/TASK_MANAGEMENT_GUIDE.md` · `process/PHASED-PLANS-GUIDE.md`
